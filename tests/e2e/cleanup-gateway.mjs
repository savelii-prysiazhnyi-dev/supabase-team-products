// This test runs real Cron, mutates fixture timestamps and purges the whole
// eligible backlog. Only run on the named, disposable, empty local stack.
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";
import { admin, request, url } from "./local-stack.mjs";
import { png, productFixtures } from "./product-fixtures.mjs";

assert.equal(url, "http://127.0.0.1:56321");
const db = [
  "exec",
  "-i",
  "supabase_db_teamproducts-phase6",
  "psql",
  "-U",
  "postgres",
  "-v",
  "ON_ERROR_STOP=1",
  "-qAt",
];
const sql = (input) =>
  execFileSync("docker", db, { input, encoding: "utf8" }).trim();
const job = "from cron.job where jobname='cleanup-products'";
assert.equal(sql("select count(*) from public.products"), "0");
assert.equal(sql("select count(*) from storage.objects"), "0");
assert.equal(sql("select active " + job), "f");
assert.equal(
  sql(
    "select count(*) from vault.secrets where name in ('cleanup_url','cleanup_token')",
  ),
  "2",
);
assert.equal(
  sql(
    "select decrypted_secret='http://kong:8000/functions/v1/cleanup-products' from vault.decrypted_secrets where name='cleanup_url'",
  ),
  "t",
);
const fixtures = productFixtures();
const pause = () =>
  sql(
    "select cron.alter_job(jobid,schedule:='0 3 * * *',active:=false) " + job,
  );
const latest = () =>
  Number(sql("select coalesce(max(id),0) from net._http_response"));
async function result(id) {
  for (let i = 0; i < 80; i++) {
    const raw = sql(
      "select json_build_array(status_code,content) from net._http_response where id=" +
        id,
    );
    if (raw) {
      const [status, body] = JSON.parse(raw);
      return { status, counts: JSON.parse(body) };
    }
    await delay(150);
  }
  assert.fail("No pg_net response");
}
const invoke = () =>
  result(Number(sql("select private.invoke_product_cleanup()")));
const exists = (path) =>
  sql("select public.product_image_exists('" + path + "')") === "t";
let tx;
try {
  const a = await fixtures.user("Cleanup");
  const endpoint = "/functions/v1/cleanup-products";
  assert.equal((await request(endpoint, a.token, {})).status, 401);
  assert.equal((await fetch(url + endpoint, { method: "POST" })).status, 401);
  assert.equal(
    (await fetch(url + endpoint, {
      method: "POST",
      headers: {
        "X-Cleanup-Id": crypto.randomUUID(),
        "X-Cleanup-Signature": "a".repeat(64),
      },
    })).status,
    401,
  );
  assert.equal(
    (await request("/rest/v1/rpc/cleanup_batch", a.token, {})).status,
    403,
  );

  async function upload(id, stale = true) {
    const path = a.team.id + "/" + id + "/" + crypto.randomUUID() + ".png";
    const response = await fetch(
      url + "/storage/v1/object/product-images/" + path,
      {
        method: "POST",
        body: png,
        headers: {
          apikey: admin,
          Authorization: "Bearer " + admin,
          "Content-Type": "image/png",
        },
      },
    );
    assert.ok(response.ok);
    // Backdate only fixture metadata. All object writes/removals use Storage.
    if (stale) {
      sql(
        "update storage.objects set created_at=now()-interval '2 days' where name='" +
          path + "'",
      );
    }
    return path;
  }
  const ticket = (path) =>
    sql(
      "insert into public.product_image_uploads(path,uploader) values ('" +
        path + "','" + a.id + "')",
    );
  async function product(status, age, image = true) {
    const id = crypto.randomUUID();
    const path = image ? await upload(id) : null;
    if (path) ticket(path);
    sql(`begin;
      set local request.jwt.claim.sub = '${a.id}';
      insert into public.products(id,team_id,created_by,title,description,status,deleted_at,image_path)
      values ('${id}','${a.team.id}','${a.id}','test','fixture','${status}',
        ${age ? "now()-interval '" + age + " days'" : "null"},${
      path ? "'" + path + "'" : "null"
    });
      commit;`);
    return { id, path };
  }
  const blocked = await product("deleted", 16);
  const retained = await product("deleted", 13);
  const active = await product("active");
  await product("deleted", 15, false);
  const old = await upload(crypto.randomUUID());
  const recent = await upload(crypto.randomUUID(), false);
  const draft = await product("draft", 0, false);
  const race = await upload(draft.id);
  ticket(race);
  sql(`create table private.cleanup_blocker(id uuid references public.products);
    insert into private.cleanup_blocker values ('${blocked.id}')`);

  // Run the actual installed command on an accelerated schedule.
  const before = latest();
  sql("select cron.alter_job(jobid,schedule:='4 seconds',active:=true) " + job);
  const first = await result(before + 1);
  pause();
  assert.equal(
    sql(
      "select status from cron.job_run_details where jobid=(select jobid " +
        job + ") order by runid desc limit 1",
    ),
    "succeeded",
  );
  assert.equal(first.status, 503);
  assert.equal(first.counts.failed, 1);
  assert.equal(first.counts.purged, 1);
  assert.ok(!exists(blocked.path) && !exists(old) && !exists(race));
  assert.equal(
    sql("select count(*) from public.products where id='" + blocked.id + "'"),
    "1",
  );
  sql("drop table private.cleanup_blocker");
  const retry = await invoke();
  assert.equal(retry.status, 200);
  assert.equal(retry.counts.purged, 1);

  // Hold a real uncommitted attachment while the worker selects an orphan.
  const winning = await upload(draft.id);
  ticket(winning);
  tx = spawn("docker", db);
  tx.stdin.write(`begin;
    set local role authenticated;
    set local request.jwt.claim.sub = '${a.id}';
    update public.products set image_path='${winning}',version=2 where id='${draft.id}';
    select 'held';\n`);
  assert.equal(String((await once(tx.stdout, "data"))[0]).trim(), "held");
  const pending = invoke();
  let waiting = false;
  for (let i = 0; i < 20 && !waiting; i++) {
    await delay(60);
    waiting = sql(
      "select exists(select 1 from pg_stat_activity where wait_event_type='Lock' and query like '%product_image_uploads%')",
    ) === "t";
  }
  tx.stdin.end("commit;\n");
  const outcome = await pending;
  assert.ok(waiting);
  assert.equal(outcome.counts.skipped, 1);
  assert.equal(
    sql("select image_path from public.products where id='" + draft.id + "'"),
    winning,
  );
  await product("deleted", 17);
  const overlap = await Promise.all([invoke(), invoke()]);
  assert.equal(overlap.reduce((n, r) => n + r.counts.purged, 0), 1);
  for (const run of overlap) assert.equal(run.status, 200);
  for (const path of [winning, retained.path, active.path, recent]) {
    assert.ok(exists(path));
  }
  assert.equal(sql("select count(*) from public.products"), "3");
  console.log(
    "Cron dispatch, partial failure, recovery and concurrent attachment passed.",
  );
} finally {
  tx?.stdin.end();
  pause();
  sql("drop table if exists private.cleanup_blocker");
  await fixtures.cleanup();
}
