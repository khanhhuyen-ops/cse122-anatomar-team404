const maxSize = 150 * 1024 * 1024;
const uuid = "[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}";
const uuidPattern = new RegExp(`^${uuid}$`);
const keyPattern = new RegExp(
  `^resources/(glb|usdz|pdf|image|video)/[0-9]{4}-(0[1-9]|1[0-2])/${uuid}\\.(glb|usdz|pdf|png|jpe?g|webp|mp4)$`,
);

const formats = {
  glb: { type: "glb", mime: "model/gltf-binary" },
  usdz: { type: "usdz", mime: "model/vnd.usdz+zip" },
  pdf: { type: "pdf", mime: "application/pdf" },
  png: { type: "image", mime: "image/png" },
  jpg: { type: "image", mime: "image/jpeg" },
  jpeg: { type: "image", mime: "image/jpeg" },
  webp: { type: "image", mime: "image/webp" },
  mp4: { type: "video", mime: "video/mp4" },
} as const;

export type Upload = (typeof formats)[keyof typeof formats] & { ext: string; size: number };

export const isUuid = (value: unknown): value is string => typeof value === "string" && uuidPattern.test(value);
export const isObjectKey = (value: unknown): value is string =>
  typeof value === "string" && keyPattern.test(value);

export function allowedUpload(value: unknown, slot: "file" | "thumbnail"): Upload {
  if (!value || typeof value !== "object") throw new Error("Thiếu dữ liệu tệp.");
  const { name, size, mime } = value as Record<string, unknown>;
  const ext = typeof name === "string" && name.length <= 240
    ? /\.([a-z0-9]+)$/i.exec(name)?.[1]?.toLowerCase()
    : undefined;
  const format = ext && Object.hasOwn(formats, ext) ? formats[ext as keyof typeof formats] : null;
  if (!ext || !format || (slot === "thumbnail" && format.type !== "image") || mime !== format.mime) {
    throw new Error("Định dạng hoặc MIME của tệp không được hỗ trợ.");
  }
  const limit = slot === "thumbnail" ? 10 * 1024 * 1024 : maxSize;
  if (typeof size !== "number" || !Number.isSafeInteger(size) || size < 1 || size > limit) {
    throw new Error(`Dung lượng tệp phải nhỏ hơn hoặc bằng ${limit / 1024 ** 2} MiB.`);
  }
  return { ext, size, ...format };
}

export function validateMagic(mime: string, bytes?: Uint8Array): boolean {
  if (!bytes) return false;
  const ascii = new TextDecoder().decode(bytes);
  const prefix = (...expected: number[]) => expected.every((byte, i) => bytes[i] === byte);
  switch (mime) {
    case "model/gltf-binary":
      return bytes.length >= 12 && ascii.startsWith("glTF") && bytes[4] === 2 && !bytes[5] && !bytes[6] &&
        !bytes[7];
    case "model/vnd.usdz+zip": {
      // USDZ is an uncompressed ZIP with a USD asset as the first entry.
      if (bytes.length < 30 || !prefix(0x50, 0x4b, 3, 4) || bytes[8] || bytes[9]) return false;
      const nameLength = bytes[26] | (bytes[27] << 8);
      if (!nameLength || nameLength > bytes.length - 30) return false;
      return /\.(usd|usda|usdc)$/i.test(new TextDecoder().decode(bytes.subarray(30, 30 + nameLength)));
    }
    case "application/pdf":
      return ascii.startsWith("%PDF-");
    case "image/png":
      return prefix(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a);
    case "image/jpeg":
      return prefix(0xff, 0xd8, 0xff);
    case "image/webp":
      return ascii.startsWith("RIFF") && ascii.slice(8, 12) === "WEBP";
    case "video/mp4":
      return ascii.slice(4, 8) === "ftyp";
    default:
      return false;
  }
}
