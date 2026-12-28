import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { productFixtures } from "./product-fixtures.mjs";
import { key, url } from "./local-stack.mjs";

const { createClient } = createRequire(
  new URL("../../client/package.json", import.meta.url),
)("@supabase/supabase-js");
const fixtures = productFixtures();
async function join(user, topic, isPrivate = true) {
  const client = createClient(url, key, {
    accessToken: async () => user.token,
  });
  await client.realtime.setAuth(user.token);
  const channel = client.channel(topic, {
    config: { private: isPrivate, presence: { enabled: true } },
  }).on("presence", { event: "sync" }, () => {});
  try {
    const state = await new Promise((resolve) =>
      channel.subscribe(resolve, 15000)
    );
    if (state === "SUBSCRIBED") {
      assert.equal(await channel.track({ profileId: user.id }), "ok");
    }
    return state;
  } finally {
    await client.removeChannel(channel);
    client.realtime.disconnect();
  }
}
try {
  const a = await fixtures.user("Alice");
  const b = await fixtures.user("Bob", a.team.invite_code);
  const c = await fixtures.user("Carol");
  const d = await fixtures.user();
  const topic = "team:" + a.team.id;
  assert.equal(await join(b, topic), "SUBSCRIBED");
  assert.equal(await join(c, topic), "CHANNEL_ERROR");
  assert.equal(await join(d, topic), "CHANNEL_ERROR");
  assert.equal(await join(a, topic + ":extra"), "CHANNEL_ERROR");
  assert.equal(await join(a, topic, false), "CHANNEL_ERROR");
  console.log("Private team channel access passed.");
} finally {
  await fixtures.cleanup();
}
