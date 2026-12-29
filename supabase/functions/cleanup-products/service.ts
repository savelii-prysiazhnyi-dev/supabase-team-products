import { privilegedClient } from "../_shared/auth.ts";
import { logger } from "../_shared/logger.ts";
import { canRetire } from "../_shared/retire.ts";
import type { Database } from "../_shared/database.types.ts";

type Client = ReturnType<typeof privilegedClient>;
type Candidate =
  Database["public"]["Functions"]["cleanup_batch"]["Returns"][number];

async function exists(client: Client, path: string) {
  const { data } = await client.rpc("product_image_exists", {
    object_path: path,
  }).throwOnError();
  return data !== false;
}

async function processItem(client: Client, item: Candidate) {
  const { queue, item_id, image_path: path, event_time, cutoff } = item;
  if (queue === "objects") {
    if (!path || !await canRetire(client, path)) return "skipped";
  } else if (queue !== "products") throw new Error("Unknown queue");

  if (path && await exists(client, path)) {
    const { error } = await client.storage.from("product-images").remove([
      path,
    ]);
    if (error) throw error;
    if (await exists(client, path)) return "failed";
  }
  if (queue === "objects") return "removed";

  // Deleted products are immutable. Match the original deletion instant as
  // well as the ID in case the creator has since reused a purged UUID.
  const query = client.from("products").delete().eq("id", item_id)
    .eq("status", "deleted").eq("deleted_at", event_time).lt(
      "deleted_at",
      cutoff,
    );
  if (path) query.eq("image_path", path);
  else query.is("image_path", null);
  const { data } = await query.select("id").throwOnError();
  return data.length ? "purged" : "skipped";
}

export async function cleanup(makeClient = privilegedClient) {
  const counts = { purged: 0, removed: 0, skipped: 0, failed: 0 };
  const { data } = await makeClient(AbortSignal.timeout(5000)).rpc(
    "cleanup_batch",
  ).throwOnError();
  const products = data.filter((item) => item.queue === "products").length;
  const objects = data.length - products;
  if (products >= 25 || objects >= 25) logger.cleanupBacklog(products, objects);
  // One batch per invocation, at most ten waves of five. Give each item a
  // shared deadline across its Storage calls and conditional DB mutation.
  for (let i = 0; i < data.length; i += 5) {
    await Promise.all(
      data.slice(i, i + 5).map(async (item) => {
        try {
          const result = await processItem(
            makeClient(AbortSignal.timeout(4000)),
            item,
          );
          counts[result]++;
        } catch {
          counts.failed++;
        }
      }),
    );
  }
  return counts;
}
