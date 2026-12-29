import assert from "node:assert/strict";
import { admin, key, request, url } from "./local-stack.mjs";
import { png, productFixtures } from "./product-fixtures.mjs";

const fixtures = productFixtures();
const base = "/functions/v1/api/products";
const id = crypto.randomUUID();
const draft = { id, title: " Headphones ", description: "Wireless" };
const image = new File([png], "sample.png", { type: "image/png" });
async function write(user, fields, create = false) {
  const body = new FormData();
  for (const [k, v] of Object.entries(fields)) {
    if (k === "image" && v instanceof File) {
      const ticket = await request(base + "/" + (create ? fields.id : id) + "/uploads", user.token, {extension:"png"});
      assert.equal(ticket.status,200);
      const upload = await fetch(url + "/storage/v1/object/product-images/" + ticket.body.path, {
        method:"POST",headers:{apikey:key,Authorization:"Bearer "+user.token,"Content-Type":v.type},body:v,
      });
      assert.ok(upload.ok);
      body.set("imagePath",ticket.body.path);
    } else body.append(k,v);
  }
  const res = await fetch(url + base + (create ? "" : "/" + id), {
    method: create ? "POST" : "PATCH",
    headers: { apikey: key, Authorization: "Bearer " + user.token },
    body,
  });
  return { status: res.status, body: await res.json() };
}

try {
  const a = await fixtures.user("Alice");
  const b = await fixtures.user("Bob", a.team.invite_code);
  const c = await fixtures.user("Carol");
  const d = await fixtures.user();
  assert.equal((await request(base, d.token)).status, 403);
  assert.equal((await request(base + "?page=0", a.token)).status, 400);
  assert.equal(
    (await write(a, { ...draft, team_id: c.team.id }, true)).status,
    400,
  );
  const preflight = await fetch(url + base + "/" + id, {
    method: "OPTIONS",
    headers: {
      Origin: "http://localhost:5173",
      "Access-Control-Request-Method": "PATCH",
      "Access-Control-Request-Headers": "authorization,content-type,apikey",
    },
  });
  assert.ok(preflight.ok);
  assert.match(
    preflight.headers.get("access-control-allow-methods") ?? "",
    /PATCH/i,
  );
  const created = await write(a, draft, true);
  assert.equal(created.status, 200, JSON.stringify(created.body));
  assert.equal(created.body.imageUrl, null);
  assert.equal(created.body.title, "Headphones");
  const retry = await write(a, { ...draft, title: "Retry" }, true);
  assert.equal(retry.body.title, "Headphones");
  assert.equal(retry.body.replayed, true);
  assert.equal((await request(base, b.token)).body.total, 1);
  assert.equal((await request(base, c.token)).body.total, 0);
  const path = base + "/" + id;
  assert.deepEqual(
    await request(path, c.token),
    await request(base + "/" + crypto.randomUUID(), c.token),
  );
  assert.equal(
    (await write(c, { expectedVersion: 1, title: "Other" })).status,
    404,
  );
  const untrusted = a.team.id + "/" + id + "/" + crypto.randomUUID() + ".png";
  const direct = await fetch(url + "/storage/v1/object/product-images/" + untrusted, {
    method: "POST",
    headers: { apikey: key, Authorization: "Bearer " + a.token, "Content-Type": "image/png" },
    body: png,
  });
  assert.ok([400, 403].includes(direct.status));
  assert.equal((await request("/rest/v1/product_image_uploads", a.token,
    { path: untrusted, uploader: a.id })).status, 403);
  assert.equal((await request("/rest/v1/products?id=eq." + id, a.token,
    { image_path: untrusted, version: 2 }, "PATCH")).status, 400);
  const ticket = await request(base + "/" + id + "/uploads", a.token, {extension:"png"});
  assert.equal(ticket.status,200);
  for (const user of [b,c,d]) {
    const forbidden = await fetch(url + "/storage/v1/object/product-images/" + ticket.body.path, {
      method:"POST",headers:{apikey:key,Authorization:"Bearer "+user.token,"Content-Type":"image/png"},body:png,
    });
    assert.ok(!forbidden.ok);
  }
  for (const [type,bytes] of [["text/html",Buffer.from("<html>")],["image/png",Buffer.alloc(2*1024*1024+1)]]) {
    const forbidden = await fetch(url + "/storage/v1/object/product-images/" + ticket.body.path, {
      method:"POST",headers:{apikey:key,Authorization:"Bearer "+a.token,"Content-Type":type},body:bytes,
    });
    assert.ok(!forbidden.ok);
  }
  const added = await write(b, { expectedVersion: 1, image });
  assert.equal(added.status, 200, JSON.stringify(added.body));
  assert.equal(added.body.created_by, a.id);
  assert.ok(added.body.imageUrl);
  assert.deepEqual(
    Buffer.from(await (await fetch(url + added.body.imageUrl)).arrayBuffer()),
    png,
  );
  const object =
    (await request("/rest/v1/products?id=eq." + id, a.token)).body[0]
      .image_path;
  const denied = await request(
    "/storage/v1/object/sign/product-images/" + object,
    c.token,
    { expiresIn: 60 },
  );
  assert.ok(denied.status >= 400);
  assert.equal(
    (await write(b, { expectedVersion: 2, removeImage: true, image })).status,
    400,
  );
  const failed = await write(a,{expectedVersion:2,title:"Rejected",imagePath:untrusted});
  assert.equal(failed.status,400);
  const preserved = await request(path, a.token);
  assert.equal(preserved.body.version, 2);
  assert.equal(preserved.body.title, "Headphones");
  assert.deepEqual(
    Buffer.from(
      await (await fetch(url + preserved.body.imageUrl)).arrayBuffer(),
    ),
    png,
  );
  const changes = await Promise.all(
    [a, b].map((u) => write(u, { expectedVersion: 2, title: "New", image })),
  );
  assert.deepEqual(changes.map((r) => r.status).sort(), [200, 409]);
  const latest = (await request(path, b.token)).body;
  assert.equal(latest.version, 3);
  assert.equal((await fetch(url + latest.imageUrl)).status, 200);
  const objects = await request(
    "/storage/v1/object/list/product-images",
    admin,
    { prefix: a.team.id + "/" + id + "/" },
  );
  assert.ok(objects.body.some(file => file.name === (latest.imageUrl.split("?")[0].split("/").at(-1))));
  assert.equal(
    (await write(a, { expectedVersion: 3, removeImage: true })).body.hasImage,
    false,
  );
  const another = { ...draft, id: crypto.randomUUID(), image };
  const attempts = await Promise.all([
    write(a, another, true),
    write(a, another, true),
  ]);
  assert.ok(attempts.every((r) => r.status === 200 && r.body.hasImage));
  assert.equal((await request(base, b.token)).body.total, 2);
  // Batch inserts share a timestamp. The UUID tie breaker must order both pages.
  const rows = Array.from(
    { length: 11 },
    () => ({
      id: crypto.randomUUID(),
      title: "Tied",
      description: "Paging",
      team_id: a.team.id,
      created_by: a.id,
    }),
  );
  assert.equal((await request("/rest/v1/products", a.token, rows)).status, 201);
  assert.deepEqual((await request(base + "?page=99", b.token)).body, {
    items: [],
    total: 13,
  });
  const ids = [];
  for (const page of [1, 2]) {
    const result = await request(base + "?pageSize=10&page=" + page, b.token);
    assert.equal(result.body.total, 13);
    ids.push(...result.body.items.map((row) => row.id));
  }
  assert.deepEqual(
    ids.slice(0, 11),
    rows.map((row) => row.id).sort().reverse(),
  );
  assert.equal(new Set(ids).size, 13);
  const filter = "?status=draft&q=Tied%20paging&creator=" + a.id +
    "&from=2020-01-01T00:00:00Z&before=2100-01-01T00:00:00Z&sort=oldest";
  const filtered = await request(base + filter, b.token);
  assert.deepEqual(
    filtered.body.items.map((row) => row.id),
    ids.slice(0, 11).reverse(),
  );
  assert.deepEqual((await request(base + filter + "&page=99", b.token)).body, {
    items: [],
    total: 11,
  });
  assert.equal(
    (await request(path + "/publish", c.token, { expectedVersion: 4 })).status,
    404,
  );
  assert.equal(
    (await request(path + "/delete", b.token, { expectedVersion: 3 })).status,
    409,
  );
  const publish = await request(path + "/publish", b.token, {
    expectedVersion: 4,
  });
  assert.equal(publish.body.status, "active");
  assert.equal(
    (await write(a, { title: "Locked", expectedVersion: 5 })).status,
    409,
  );
  const deleted = await request(path + "/delete", a.token, {
    expectedVersion: 5,
  });
  assert.ok(deleted.body.deleted_at);
  assert.equal(
    (await request(base + "?status=deleted&q=wireless", b.token)).body.total,
    1,
  );
  assert.equal((await request(base, b.token)).body.total, 12);
  const race = await Promise.all(
    ["publish", "delete"].map((action) =>
      request(base + "/" + another.id + "/" + action, b.token, {
        expectedVersion: 1,
      })
    ),
  );
  assert.deepEqual(race.map((r) => r.status).sort(), [200, 409]);
  console.log(
    "Product gateway passed, including isolation, images, duplicate creates and conflicting edits.",
  );
} finally {
  await fixtures.cleanup();
}
