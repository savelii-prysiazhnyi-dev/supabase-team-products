import type { privilegedClient } from "./auth.ts";

// Use separate statements. After waiting for a competing ticket consumption,
// the reference check needs a new snapshot that sees the winning commit.
export async function canRetire(
  admin: ReturnType<typeof privilegedClient>,
  path: string,
) {
  await admin.from("product_image_uploads").delete().eq("path", path)
    .throwOnError();
  const { data } = await admin.from("products").select("id").eq(
    "image_path",
    path,
  ).maybeSingle().throwOnError();
  return data === null;
}
