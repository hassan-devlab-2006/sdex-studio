import crypto from "node:crypto";
import { installSecretSync } from "./install";
import { storageOn, put } from "./storage";

/** Stateless OAuth 2.1 helpers (authorization code + PKCE, DCR). Tokens are HMAC-signed JSON, nothing is stored. */
const configured = process.env.OAUTH_SECRET ?? process.env.BLOB_READ_WRITE_TOKEN;
const SECRET = (() => {
  if (configured) return crypto.createHash("sha256").update(`sdex-oauth:${configured}`).digest();
  // Never a shared literal: without a configured secret the only safe choice is a per-boot random one (tokens die at restart) - and in production that misconfiguration is fatal.
  if (process.env.VERCEL) throw new Error("OAUTH_SECRET (or BLOB_READ_WRITE_TOKEN) must be set in production");
  // On a machine of its own the installation keeps one secret in .forge-data, so a restart does not log everyone out.
  return crypto.createHash("sha256").update(`sdex-oauth:${installSecretSync()}`).digest();
})();
const b64 = (b: Buffer | string) => Buffer.from(b).toString("base64url");

export function sign(payload: Record<string, unknown>, ttlSec: number): string {
  const body = b64(JSON.stringify({ ...payload, exp: Math.floor(Date.now() / 1000) + ttlSec }));
  return `${body}.${b64(crypto.createHmac("sha256", SECRET).update(body).digest())}`;
}
export function verify<T = Record<string, unknown>>(token: string, type: string): (T & { exp: number }) | null {
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  const good = b64(crypto.createHmac("sha256", SECRET).update(body).digest());
  const a = Buffer.from(sig), c = Buffer.from(good);
  if (a.length !== c.length || !crypto.timingSafeEqual(a, c)) return null;
  try {
    const p = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    if (p.t !== type || typeof p.exp !== "number" || p.exp < Date.now() / 1000) return null;
    return p;
  } catch { return null; }
}
export const AT_PREFIX = "sdxat_";
export const accessToken = (project: string) => AT_PREFIX + sign({ t: "at", p: project }, 3600);
export const refreshToken = (project: string) => "sdxrt_" + sign({ t: "rt", p: project }, 90 * 86400);
export function projectFromAccess(bearer: string): string | null {
  if (!bearer.startsWith(AT_PREFIX)) return null;
  const v = verify<{ p: string }>(bearer.slice(AT_PREFIX.length), "at");
  return v?.p ?? null;
}
/**
 * Authorization codes are bearer secrets: redeeming one twice must not mint a second access
 * token. Codes stay stateless, so this is a short-lived seen-set rather than storage - enough
 * to make a code single-use on this instance; a replay that lands on another instance inside
 * the code's life is the one case it cannot see.
 */
const usedCodes = new Map<string, number>();
const CODE_MEMORY_MS = 10 * 60_000;
/** True the first time a code is redeemed, false on every later attempt. */
export function consumeCode(code: string): boolean {
  const now = Date.now();
  for (const [key, at] of usedCodes) if (now - at > CODE_MEMORY_MS) usedCodes.delete(key);
  const k = crypto.createHash("sha256").update(code).digest("hex").slice(0, 32);
  if (usedCodes.has(k)) return false;
  usedCodes.set(k, now);
  return true;
}

const BLOB_ON = storageOn;
/**
 * Single use across server instances. The in-memory set only sees this instance's
 * redemptions, so a replay spaced far enough apart to land on another instance got through.
 * A create-once blob marker closes that: the write is atomic, so exactly one caller can
 * claim a code. If the store is unreachable the call is allowed rather than failing a real
 * sign-in shut.
 */
export async function consumeCodeOnce(code: string): Promise<boolean> {
  if (!consumeCode(code)) return false;
  if (!BLOB_ON) return true;
  const marker = `oauth-used/${crypto.createHash("sha256").update(code).digest("hex").slice(0, 40)}`;
  try {
    // The storage interface, not the provider directly: a create-once write is a put with allowOverwrite false.
    await put(marker, "1", { access: "private", allowOverwrite: false, addRandomSuffix: false, contentType: "text/plain" });
    return true;
  } catch (e) {
    const msg = String((e as Error)?.message ?? e).toLowerCase();
    if (msg.includes("already exists") || msg.includes("exists")) return false;
    return true;
  }
}

/**
 * The origin used in OAuth discovery documents, issuer fields and WWW-Authenticate headers.
 * x-forwarded-host is client-supplied until the platform rewrites it, so it is never trusted on its own:
 * a spoofed host would poison the discovery document with attacker URLs. Prefer the configured canonical
 * origin; fall back to the request host only for local development.
 */
const CANONICAL_ORIGIN = (() => {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (explicit) return explicit.replace(/\/+$/, "");
  const production = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (production) return `https://${production.replace(/^https?:\/\//, "").replace(/\/+$/, "")}`;
  return "";
})();
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

export function origin(req: Request): string {
  // The Host header is the one the platform routes on; x-forwarded-host is only a fallback when Host is absent.
  const host = (req.headers.get("host") ?? req.headers.get("x-forwarded-host") ?? "").split(",")[0].trim();
  const hostname = host.replace(/:\d+$/, "").toLowerCase();
  const local = LOCAL_HOSTS.has(hostname) || hostname.endsWith(".localhost");
  if (local) {
    const proto = req.headers.get("x-forwarded-proto") ?? "http";
    return `${proto}://${host}`;
  }
  if (CANONICAL_ORIGIN) return CANONICAL_ORIGIN;
  return host ? `https://${host}` : new URL(req.url).origin;
}
export const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "authorization, content-type, mcp-protocol-version, mcp-session-id", "access-control-allow-methods": "GET, POST, OPTIONS" };
export function okRedirect(uri: string): boolean {
  try { const u = new URL(uri); return u.protocol === "https:" || (u.protocol === "http:" && ["localhost", "127.0.0.1"].includes(u.hostname)); } catch { return false; }
}
