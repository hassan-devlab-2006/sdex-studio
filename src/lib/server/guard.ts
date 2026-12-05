/** Small in-memory guards for the public API: body size and per-client rate limits. */
const hits = new Map<string, number[]>();

export function clientId(req: Request): string {
  // The LAST x-forwarded-for entry is the one the platform edge added; earlier entries are client-supplied and can be spoofed to dodge rate limits.
  const fwd = req.headers.get("x-forwarded-for");
  if (!fwd) return "local";
  const parts = fwd.split(",").map((s) => s.trim()).filter(Boolean);
  return (parts[parts.length - 1] ?? "local").slice(0, 64);
}
/** True when the client has exceeded `max` events in `windowMs`. Records the event. */
export function limited(bucket: string, req: Request, max: number, windowMs: number): boolean {
  const k = `${bucket}:${clientId(req)}`;
  const now = Date.now();
  const arr = (hits.get(k) ?? []).filter((t) => now - t < windowMs);
  arr.push(now);
  hits.set(k, arr);
  if (hits.size > 5000) for (const [key, v] of hits) if (!v.some((t) => now - t < windowMs)) hits.delete(key);
  return arr.length > max;
}
/** Stable, non-reversible label for this client, for quotas that must outlive a single instance (the store keeps it, never the raw address). */
export function clientFingerprint(req: Request): string {
  return crypto.createHash("sha256").update(`client:${clientId(req)}`).digest("hex").slice(0, 16);
}
/**
 * A budget shared by every caller, for ceilings that must not depend on how many addresses
 * an attacker can come from: one source must not be able to spend a resource that everyone
 * else also needs.
 */
export function limitedShared(bucket: string, max: number, windowMs: number): boolean {
  const k = `shared:${bucket}`;
  const now = Date.now();
  const arr = (hits.get(k) ?? []).filter((t) => now - t < windowMs);
  arr.push(now);
  hits.set(k, arr);
  return arr.length > max;
}
export const CREATE_PER_IP_HOUR = 20;
export const CREATE_GLOBAL_HOUR = 120;
export const CREATE_WS_PER_IP_HOUR = 10;
export const CREATE_WS_GLOBAL_HOUR = 40;
export const SANDBOX_PER_IP_HOUR = 3;
export const SANDBOX_GLOBAL_HOUR = 12;
/**
 * Creating a machine, an environment or a task mints a key and can start a real Vercel
 * sandbox, which costs money. All three take no credential by design (a fresh agent must be
 * able to start), so this hourly budget is what stands between one anonymous caller and
 * unbounded sandbox spend. Deliberately tighter than project creation.
 */
export function sandboxCreateBlocked(req: Request): boolean {
  return limited("create-sandbox", req, SANDBOX_PER_IP_HOUR, 3_600_000) || limitedShared("create-sandbox-global", SANDBOX_GLOBAL_HOUR, 3_600_000);
}
/**
 * Creating a project or workspace needs no credential by design, so the hourly budget is the
 * only thing standing between one anonymous caller and the shared store. Per caller, and
 * across all callers, because a distributed one can spread over addresses.
 */
export function createBlocked(req: Request, kind: "project" | "workspace" = "project"): boolean {
  if (kind === "workspace") return limited("create-ws", req, CREATE_WS_PER_IP_HOUR, 3_600_000) || limitedShared("create-ws-global", CREATE_WS_GLOBAL_HOUR, 3_600_000);
  return limited("create", req, CREATE_PER_IP_HOUR, 3_600_000) || limitedShared("create-global", CREATE_GLOBAL_HOUR, 3_600_000);
}
export const MAX_BODY = MAX_JSON_BODY;
export async function readJson<T>(req: Request): Promise<T | null> {
  return readJsonLimited<T>(req, MAX_BODY);
}

import crypto from "node:crypto";
import { projectFromAccess } from "./oauth";
import { hydrate, getProject, authorize, type ApiProject } from "./store";
import { MAX_JSON_BODY, readJsonLimited } from "./body";

/**
 * Per-credential ceilings for connected agents: a per-minute rate and a hard daily cap,
 * keyed by the credential itself (hashed, never stored raw). Every successful call through
 * MCP or the REST API counts once. Env-tunable so the isolation test can prove both caps.
 */
const tokenHits = new Map<string, number[]>();
export const AGENT_RATE_PER_MIN = Math.max(1, Number(process.env.AGENT_RATE_PER_MIN ?? 300));
export const AGENT_DAILY_LIMIT = Math.max(1, Number(process.env.AGENT_DAILY_LIMIT ?? 10000));
export function agentLimited(token: string): "minute" | "day" | null {
  const k = crypto.createHash("sha256").update(token).digest("hex").slice(0, 16);
  const now = Date.now();
  const arr = (tokenHits.get(k) ?? []).filter((t) => now - t < 86_400_000);
  arr.push(now);
  if (tokenHits.size > 10000) for (const [key, v] of tokenHits) if (!v.some((t) => now - t < 86_400_000)) tokenHits.delete(key);
  tokenHits.set(k, arr);
  if (arr.length > AGENT_DAILY_LIMIT) return "day";
  if (arr.filter((t) => now - t < 60_000).length > AGENT_RATE_PER_MIN) return "minute";
  return null;
}
const fails = new Map<string, number[]>();
/**
 * Bearer auth with a brute-force brake: 20 rejected credentials per minute per client, then 429-style null.
 * Only a credential that was actually presented and refused counts. A request that carries none is not a
 * guess: MCP passes the key in the JSON-RPC arguments, so counting those as failures locked out the
 * documented agent flow after 20 calls a minute.
 */
export async function authReq(id: string, req: Request): Promise<{ project: ApiProject | null; blocked: boolean }> {
  const k = clientId(req);
  const now = Date.now();
  const recent = (fails.get(k) ?? []).filter((t) => now - t < 60_000);
  if (recent.length >= 20) return { project: null, blocked: true };
  const presented = Boolean(req.headers.get("authorization")) || new URL(req.url).searchParams.has("key");
  await hydrate(id);
  { const pr = getProject(id); if (pr?.ws) await hydrate(pr.ws); }
  const hdr = req.headers.get("authorization") ?? "";
  const bearer = /^Bearer\s+(\S+)$/.exec(hdr)?.[1] ?? "";
  if (bearer.startsWith("sdxat_")) {
    const pid = projectFromAccess(bearer);
    if (pid && (!id || id === pid)) {
      await hydrate(pid); const pr = getProject(pid);
      if (pr && !pr.trashedAt) return agentLimited(bearer) ? { project: null, blocked: true } : { project: pr, blocked: false };
    }
    recent.push(now); fails.set(k, recent);
    return { project: null, blocked: false };
  }
  const q = new URL(req.url).searchParams.get("key");
  // Chat apps (ChatGPT, Claude) cannot set custom headers on a connector, so the key may also ride in the URL (?key=...).
  const cred = /^Bearer\s+(\S+)$/.exec(req.headers.get("authorization") ?? "")?.[1] ?? q ?? "";
  const project = authorize(id, req.headers.get("authorization") ?? (q ? `Bearer ${q}` : null));
  if (!project && presented) {
    recent.push(now);
    fails.set(k, recent);
    if (fails.size > 5000) for (const [key, v] of fails) if (!v.some((t) => now - t < 60_000)) fails.delete(key);
  } else if (!project && limited("unauth", req, 600, 60_000)) {
    // No credential at all is not a guess, so it must not feed the brute-force brake. A coarse ceiling keeps a
    // credential-less flood from becoming free work for the function.
    return { project: null, blocked: true };
  }
  if (project && cred && agentLimited(cred)) return { project: null, blocked: true };
  return { project, blocked: false };
}
