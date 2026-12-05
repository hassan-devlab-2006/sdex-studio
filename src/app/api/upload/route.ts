import { NextResponse } from "next/server";
import { put } from "@/lib/server/storage";
import { randomBytes } from "node:crypto";
import { limited, limitedShared } from "@/lib/server/guard";
import { sniffImage, type ImageExt } from "@/lib/server/imagecheck";

const TYPES: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/gif": "gif" };
const MAX = 4 * 1024 * 1024;

/** Upload one image from the editor. Stored privately and served back through /api/img/{id}. */
export async function POST(req: Request) {
  // Uploading needs no account, so the ceilings are what keep one caller from filling the
  // shared blob storage: per caller per hour and per day, and a daily ceiling for everyone.
  if (limited("upload", req, 60, 3_600_000)) return NextResponse.json({ error: "too many uploads, try later" }, { status: 429 });
  if (limited("upload-day", req, 100, 86_400_000)) return NextResponse.json({ error: "daily upload limit reached, try tomorrow" }, { status: 429 });
  if (limitedShared("upload-global-day", 400, 86_400_000)) return NextResponse.json({ error: "storage busy, try later" }, { status: 429 });
  const declared = Number(req.headers.get("content-length") ?? 0);
  if (Number.isFinite(declared) && declared > MAX) return NextResponse.json({ error: "image must be under 4 MB" }, { status: 413 });
  const type = (req.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  const ext = TYPES[type];
  if (!ext) return NextResponse.json({ error: "png, jpeg, webp or gif only" }, { status: 415 });
  const buf = Buffer.from(await req.arrayBuffer());
  if (buf.length === 0 || buf.length > MAX) return NextResponse.json({ error: "image must be under 4 MB" }, { status: 413 });
  // The declared type is the caller's word; the bytes have to carry the structure too.
  if (!sniffImage(ext as ImageExt, buf)) return NextResponse.json({ error: "file content is not a real image" }, { status: 415 });
  // Reject polyglots: an image that carries markup in its first 64 KB is not a plain image.
  if (/<\s*(script|html|svg|iframe|body)\b/i.test(buf.subarray(0, 65536).toString("latin1"))) return NextResponse.json({ error: "file content is not a real image" }, { status: 415 });
  const id = `${randomBytes(12).toString("base64url")}.${ext}`;
  try {
    await put(`uploads/${id}`, buf, { access: "private", allowOverwrite: false, addRandomSuffix: false, contentType: type });
  } catch { return NextResponse.json({ error: "storage unavailable" }, { status: 503 }); }
  const origin = new URL(req.url).origin;
  return NextResponse.json({ url: `${origin}/api/img/${id}` }, { status: 201 });
}
