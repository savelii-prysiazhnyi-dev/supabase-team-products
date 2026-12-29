import { ApiError } from "../../../_shared/errors.ts";
import { canRetire } from "../../../_shared/retire.ts";
import { logger } from "../../../_shared/logger.ts";
import { type AuthEnv, privilegedClient } from "../../../_shared/auth.ts";

type Client = AuthEnv["Variables"]["client"];
const bucket = "product-images";

export async function authorizeUpload(
  userId: string,
  teamId: string,
  id: string,
  extension: "jpg" | "png" | "webp",
) {
  id = id.toLowerCase();
  const path = teamId + "/" + id + "/" + crypto.randomUUID() + "." +
    extension;
  const admin = privilegedClient();
  const { data } = await admin.rpc("reserve_product_image", {
    p_team_id: teamId,
    p_product_id: id,
    p_uploader: userId,
    p_path: path,
  }).throwOnError();
  if (!data) {
    throw new ApiError(
      429,
      "UPLOAD_LIMIT",
      "Image upload quota reached. Try again after outstanding uploads are cleaned up or the daily quota resets.",
    );
  }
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
    if (!await canRetire(admin, path)) return;
    const { error } = await admin.storage.from(bucket).remove([path]);
    if (error) throw error;
  } catch {
    logger.cleanupDeferred();
  }
}
