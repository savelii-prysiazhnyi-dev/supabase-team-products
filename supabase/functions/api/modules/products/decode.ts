import { PhotonImage } from "photon";
import { ApiError } from "../../../_shared/errors.ts";

function invalid(): never {
  throw new ApiError(400, "INVALID_INPUT", "Invalid image.", {
    image: [
      "Choose a valid still JPEG, PNG or WebP up to 2 MiB, 4096 px per side and 4,194,304 pixels total.",
    ],
  });
}

function dimensions(width: number, height: number) {
  if (
    !width || !height || width > 4096 || height > 4096 ||
    width * height > 4194304
  ) invalid();
  return { width, height };
}

// Check the actual frame before letting the decoder allocate a pixel buffer.
// Container dimensions alone aren't sufficient for extended WebP.
function header(bytes: Uint8Array, mime: string) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const tag = (i: number) => String.fromCharCode(...bytes.subarray(i, i + 4));
  const length = bytes.length;
  if (
    mime === "image/png" && view.getUint32(0) === 0x89504e47 &&
    view.getUint32(4) === 0x0d0a1a0a && view.getUint32(8) === 13 &&
    tag(12) === "IHDR"
  ) {
    const size = dimensions(view.getUint32(16), view.getUint32(20));
    let pixels = false;
    for (let i = 8; i + 12 <= length;) {
      const chunk = tag(i + 4);
      const n = view.getUint32(i);
      i += 12 + n;
      if (chunk === "acTL" || chunk === "fcTL" || chunk === "fdAT") invalid();
      if (chunk === "IDAT") pixels = true;
      if (chunk === "IEND" && !n && i === length && pixels) {
        return { ext: "png", ...size };
      }
    }
  }
  if (
    mime === "image/jpeg" && view.getUint16(0) === 0xffd8 &&
    view.getUint16(length - 2) === 0xffd9
  ) {
    let size;
    for (let i = 2; i < length - 2;) {
      if (bytes[i++] !== 255) invalid();
      while (bytes[i] === 255) i++;
      const marker = bytes[i++];
      const n = view.getUint16(i);
      if (n < 2 || i + n >= length - 2) invalid();
      if (marker === 0xda && size) return { ext: "jpg", ...size };
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4) {
        if (size || n < 8 || marker > 0xc2) invalid();
        size = dimensions(view.getUint16(i + 5), view.getUint16(i + 3));
      }
      i += n;
    }
  }
  if (
    mime === "image/webp" && tag(0) === "RIFF" &&
    view.getUint32(4, true) === length - 8 && tag(8) === "WEBP"
  ) {
    let canvas;
    let frame;
    for (let i = 12; i < length;) {
      const chunk = tag(i);
      const n = view.getUint32(i + 4, true);
      i += 8;
      if (i + n + (n % 2) > length) invalid();
      if (chunk === "VP8X") {
        if (i !== 20 || n !== 10 || (bytes[i] & 2)) invalid();
        const u24 = (at: number) =>
          view.getUint16(at, true) + bytes[at + 2] * 65536;
        canvas = dimensions(u24(i + 4) + 1, u24(i + 7) + 1);
      } else if (chunk === "VP8L" || chunk === "VP8 ") {
        if (frame) invalid();
        if (chunk === "VP8L") {
          if (n < 5 || bytes[i] !== 47) invalid();
          const bits = view.getUint32(i + 1, true);
          frame = dimensions((bits & 16383) + 1, ((bits >>> 14) & 16383) + 1);
        } else {
          if (n < 10) invalid();
          frame = dimensions(
            view.getUint16(i + 6, true) & 16383,
            view.getUint16(i + 8, true) & 16383,
          );
        }
      } else if (!["ALPH", "EXIF", "ICCP", "XMP "].includes(chunk)) invalid();
      i += n + (n % 2);
    }
    if (
      frame &&
      (!canvas ||
        (canvas.width === frame.width && canvas.height === frame.height))
    ) return { ext: "webp", ...frame };
  }
  return invalid();
}

export async function imageExtension(file: File) {
  if (!file.size || file.size > 2097152) invalid();
  const bytes = new Uint8Array(await file.arrayBuffer());
  try {
    const { ext, width, height } = header(bytes, file.type);
    const image = PhotonImage.new_from_byteslice(bytes);
    try {
      if (image.get_width() !== width || image.get_height() !== height) {
        invalid();
      }
      return ext;
    } finally {
      image.free();
    }
  } catch {
    return invalid();
  }
}
