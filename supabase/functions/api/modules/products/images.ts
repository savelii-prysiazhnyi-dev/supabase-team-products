import { logger } from "../../../_shared/logger.ts";
import { type AuthEnv, privilegedClient } from "../../../_shared/auth.ts";
import { imageExtension } from "./decode.ts";

type Client = AuthEnv["Variables"]["client"];
const bucket = "product-images";

export async function uploadImage(
  userId: string,
  teamId: string,
  id: string,
  file: File,
) {
  const path = teamId + "/" + id + "/" + crypto.randomUUID() + "." +
    await imageExtension(file);
  const admin = privilegedClient();
  await admin.from("product_image_uploads").insert({ path, uploader: userId })
    .throwOnError();
  const { error } = await admin.storage.from(bucket).upload(path, file, {
    upsert: false,
    contentType: file.type,
  });
  if (error) throw error;
  return path;
}

export async function signImages(client: Client, paths: string[]) {
  const urls = new Map<string, string>();
  if (!paths.length) return urls;
  try {
    const { data, error } = await client.storage.from(bucket).createSignedUrls(
      paths,
      600,
    );
    if (error) throw error;
    for (const item of data ?? []) {
      if (
        item.error || !item.path || !item.signedUrl ||
        !paths.includes(item.path)
      ) continue;
      const url = URL.parse(item.signedUrl);
      if (url?.pathname.startsWith("/storage/v1/")) {
        urls.set(item.path, url.pathname + url.search);
      }
    }
  } catch {
    // Report thrown, returned and per-object failures together below.
  }
  const failed = paths.filter((path) => !urls.has(path)).length;
  if (failed) logger.signingFailed(failed);
  return urls;
}

// Only server-generated, retired or rejected paths may enter this function.
// A failed cleanup is safe for the maintenance sweep to retry.
export async function removeUnused(path: string, getClient = privilegedClient) {
  try {
    const admin = getClient();
    await admin.from("product_image_uploads").delete().eq("path", path)
      .throwOnError();
    const { data } = await admin.from("products").select("id").eq(
      "image_path",
      path,
    ).maybeSingle().throwOnError();
    if (data) return;
    const { error } = await admin.storage.from(bucket).remove([path]);
    if (error) throw error;
  } catch {
    logger.cleanupDeferred();
  }
}
