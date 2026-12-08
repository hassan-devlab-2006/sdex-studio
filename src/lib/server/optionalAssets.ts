import fs from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import { packAssetFile, type PackCategory } from "./assetPacks";

const PREFIX_CATEGORY: Record<string, PackCategory> = {
  brandimg: "images",
  brandlogos: "company",
  brandfonts: "company",
  characters: "characters",
  mascots: "characters",
  emoji: "characters",
};
const MIME: Record<string, string> = {
  avif: "image/avif", gif: "image/gif", jpeg: "image/jpeg", jpg: "image/jpeg", json: "application/json",
  otf: "font/otf", png: "image/png", svg: "image/svg+xml", ttf: "font/ttf", webp: "image/webp",
  woff: "font/woff", woff2: "font/woff2",
};

function inside(root: string, candidate: string): boolean {
  return candidate.startsWith(`${root}${path.sep}`);
}

/** Serve one path from a local source tree or the user's installed optional content pack. */
export function serveOptionalAsset(prefix: string, parts: string[]): Response {
  const category = PREFIX_CATEGORY[prefix];
  if (!category || !parts.length || parts.some((part) => !part || part === "." || part === ".." || /[\\/\0]/.test(part))) {
    return new Response("not found", { status: 404 });
  }

  const member = `${prefix}/${parts.join("/")}`;
  const publicRoot = path.resolve(process.cwd(), "public", prefix);
  const local = path.resolve(publicRoot, ...parts);
  let file: string | null = null;
  if (inside(publicRoot, local)) {
    try {
      const realRoot = fs.realpathSync(publicRoot);
      const realFile = fs.realpathSync(local);
      if (inside(realRoot, realFile) && fs.statSync(realFile).isFile()) file = realFile;
    } catch { /* this asset is not present in the app's lean public tree */ }
  }
  file ??= packAssetFile(category, member);
  if (!file) return new Response("not found", { status: 404 });

  const ext = path.extname(file).slice(1).toLowerCase();
  const body = Readable.toWeb(fs.createReadStream(file)) as ReadableStream;
  return new Response(body, {
    headers: {
      "content-type": MIME[ext] ?? "application/octet-stream",
      "cache-control": "public, max-age=86400",
      "x-content-type-options": "nosniff",
      "content-security-policy": "default-src 'none'",
    },
  });
}
