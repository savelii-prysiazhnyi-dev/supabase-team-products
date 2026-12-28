import { logger } from "../../../_shared/logger.ts";
import { type AuthEnv, privilegedClient } from "../../../_shared/auth.ts";
import { ApiError } from "../../../_shared/errors.ts";

type Client = AuthEnv["Variables"]["client"];
const bucket = "product-images";

export async function imageExtension(file: File) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const view = new DataView(bytes.buffer);
  const match = (at: number, ...pattern: number[]) =>
    pattern.every((b, i) => bytes[at + i] === b);
  if (
    file.type === "image/png" && bytes.length >= 57 &&
    match(0, 137, 80, 78, 71, 13, 10, 26, 10) &&
    match(8, 0, 0, 0, 13, 73, 72, 68, 82) && view.getUint32(16) &&
    view.getUint32(20) &&
    match(bytes.length - 12, 0, 0, 0, 0, 73, 69, 78, 68, 174, 66, 96, 130)
  ) return "png";
  if (
    file.type === "image/jpeg" && bytes.length >= 32 &&
    match(0, 255, 216, 255) && match(bytes.length - 2, 255, 217) &&
    bytes.some((b, i) => b === 255 && bytes[i + 1] === 218)
  ) return "jpg";
  if (
    file.type === "image/webp" && bytes.length >= 26 &&
    match(0, 82, 73, 70, 70) && view.getUint32(4, true) === bytes.length - 8 &&
    match(8, 87, 69, 66, 80, 86, 80, 56) && [32, 76, 88].includes(bytes[15])
  ) return "webp";
  throw new ApiError(400, "INVALID_INPUT", "Invalid image.", {
    image: ["Choose a valid JPEG, PNG or WebP image."],
  });
}

export async function uploadImage(
  client: Client,
  teamId: string,
  id: string,
  file: File,
) {
  const path = teamId + "/" + id + "/" + crypto.randomUUID() + "." +
    await imageExtension(file);
  const { error } = await client.storage.from(bucket).upload(path, file, {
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
