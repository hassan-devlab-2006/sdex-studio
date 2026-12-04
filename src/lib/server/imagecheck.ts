/**
 * Image sniffing for uploads.
 *
 * The content type is whatever the caller claims and the first bytes are easy to fake, so
 * check the structure each format must have at its start instead of a magic prefix alone.
 * Uploads are served back as images with nosniff, and this keeps anything that is not
 * actually one of the four accepted formats out of the store.
 */

export type ImageExt = "png" | "jpg" | "webp" | "gif";

const at = (b: Uint8Array, offset: number, s: string) => {
  if (b.length < offset + s.length) return false;
  for (let i = 0; i < s.length; i += 1) if (b[offset + i] !== s.charCodeAt(i)) return false;
  return true;
};

/** True when `buf` really starts like the format `ext` names. */
export function sniffImage(ext: ImageExt, buf: Uint8Array): boolean {
  switch (ext) {
    case "png":
      // 8-byte signature, then the IHDR chunk that every PNG must open with.
      return buf.length >= 33 && buf[0] === 0x89 && at(buf, 1, "PNG") && at(buf, 12, "IHDR");
    case "jpg": {
      // SOI, then a real segment marker (APPn, DQT or a frame header).
      if (buf.length < 128 || buf[0] !== 0xff || buf[1] !== 0xd8 || buf[2] !== 0xff) return false;
      const marker = buf[3];
      return (marker >= 0xe0 && marker <= 0xef) || marker === 0xdb || marker === 0xc0 || marker === 0xc2;
    }
    case "gif":
      return buf.length >= 32 && (at(buf, 0, "GIF87a") || at(buf, 0, "GIF89a"));
    case "webp":
      return buf.length >= 32 && at(buf, 0, "RIFF") && at(buf, 8, "WEBP");
  }
}
