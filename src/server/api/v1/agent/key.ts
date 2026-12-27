import { NextResponse } from "next/server";
import { readJson, limited } from "@/lib/server/guard";
import { validSessionId } from "@/lib/server/sessions";
import { clearAgentKey, normalizeBaseUrl, providerForKey, readAgentKey, writeAgentKey, type AgentProvider } from "@/lib/server/agentKeys";

/**
 * The model key for a session: set it, check it, remove it.
 *
 * GET    /api/v1/agent/key?session=<id>   { connected, provider, model, savedAt } - never the key
 * POST   /api/v1/agent/key                { session, key } - checked against the provider first
 * DELETE /api/v1/agent/key?session=<id>   forget it
 *
 * The key never travels back to the page. It is written to a record of its own, which only the two
 * agent routes read, and the status answer says nothing about its characters.
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const GEMINI = "https://generativelanguage.googleapis.com/v1beta";
const AGNES = "https://apihub.agnes-ai.com/v1";
const MODELS: Record<"gemini" | "agnes", string> = {
  gemini: process.env.GEMINI_MODEL ?? "gemini-2.5-flash",
  agnes: process.env.AGNES_MODEL ?? "agnes-3.0-flash",
};

type Check = { ok: true } | { ok: false; status: number; message: string };

/**
 * Ask the provider whether this key works, so a wrong paste is refused at the door with the
 * provider's own words instead of failing later inside a conversation.
 *
 * Gemini answers a plain models list with the key. Agnes answers that list for anybody, so the only
 * honest check there is a real one-token completion: it either authenticates or it does not.
 */
async function checkKey(key: string, provider: AgentProvider, baseUrl?: string, model?: string): Promise<Check> {
  try {
    if (provider === "custom") {
      // The only honest check of an arbitrary endpoint is a real completion: it proves the URL, the
      // model name and the key together, which is what a turn will need. One token, so it costs
      // nothing on a metered gateway and a fraction of a second on a local one.
      const res = await fetch(`${baseUrl}/chat/completions`, {
        method: "POST",
        headers: { "content-type": "application/json", ...(key ? { authorization: `Bearer ${key}` } : {}) },
        body: JSON.stringify({ model, messages: [{ role: "user", content: "hi" }], max_tokens: 1 }),
        cache: "no-store",
      });
      if (res.ok) return { ok: true };
      const body = (await res.json().catch(() => null)) as { error?: { message?: string } | string; message?: string } | null;
      const detail = typeof body?.error === "string" ? body.error : body?.error?.message ?? body?.message;
      const message = detail ?? `the endpoint refused this model (${res.status})`;
      if (res.status === 401 || res.status === 403) return { ok: false, status: 400, message };
      if (res.status === 404) {
        return { ok: false, status: 400, message: `${message}. The base URL is the address that ends in /v1, and the model has to be one this endpoint serves.` };
      }
      return { ok: false, status: 502, message };
    }
    if (provider === "gemini") {
      const res = await fetch(`${GEMINI}/models?key=${encodeURIComponent(key)}&pageSize=1`, { cache: "no-store" });
      if (res.ok) return { ok: true };
      const body = (await res.json().catch(() => null)) as { error?: { message?: string; status?: string } } | null;
      return { ok: false, status: res.status, message: body?.error?.message ?? `the provider refused the key (${res.status})` };
    }
    const res = await fetch(`${AGNES}/chat/completions`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
      body: JSON.stringify({ model: MODELS.agnes, messages: [{ role: "user", content: "hi" }], max_tokens: 1 }),
      cache: "no-store",
    });
    if (res.ok) return { ok: true };
    const body = (await res.json().catch(() => null)) as { error?: { message?: string; code?: string } } | null;
    const message = body?.error?.message ?? `the provider refused the key (${res.status})`;
    // 401 and 403 are the provider saying the key itself is wrong. Anything else (a busy model, a
    // free-tier rate limit) means the key got in, so it is saved rather than thrown away.
    if (res.status === 401 || res.status === 403) return { ok: false, status: 400, message };
    return { ok: true };
  } catch (error) {
    return { ok: false, status: 502, message: error instanceof Error ? error.message : "the provider could not be reached" };
  }
}

export async function GET(req: Request) {
  const session = new URL(req.url).searchParams.get("session");
  if (!validSessionId(session)) return NextResponse.json({ error: "session id missing or malformed" }, { status: 400 });
  if (limited("agent-key-status", req, 120, 60_000)) return NextResponse.json({ error: "too many checks, wait a minute" }, { status: 429 });
  const saved = await readAgentKey(session);
  if (!saved) return NextResponse.json({ connected: false });
  return NextResponse.json({
    connected: true,
    provider: saved.provider,
    model: saved.model,
    savedAt: saved.savedAt,
    // The address is not a secret: it is what the person typed, and the pane shows it back so they can
    // see which endpoint the next turn will go to.
    ...(saved.baseUrl ? { baseUrl: saved.baseUrl } : {}),
  });
}

export async function POST(req: Request) {
  if (limited("agent-key-set", req, 10, 60_000)) return NextResponse.json({ error: "too many attempts, wait a minute" }, { status: 429 });
  const body = await readJson<Record<string, unknown>>(req);
  const session = body?.session;
  if (!validSessionId(session)) return NextResponse.json({ error: "session id missing or malformed" }, { status: 400 });
  const key = typeof body?.key === "string" ? body.key.trim() : "";
  // A custom endpoint is the one case where the shape of the key cannot name the provider: a local
  // model often takes no key at all, and a gateway takes one of its own. So the person says which.
  if (body?.provider === "custom") {
    const baseUrl = normalizeBaseUrl(body.baseUrl);
    const model = typeof body.model === "string" ? body.model.trim() : "";
    if (!baseUrl) {
      return NextResponse.json({ error: "the base URL has to be an http or https address, and plain http only for this machine" }, { status: 400 });
    }
    if (!model) return NextResponse.json({ error: "the model name is required: it is what the endpoint will be asked for" }, { status: 400 });
    const checkedCustom = await checkKey(key, "custom", baseUrl, model);
    if (!checkedCustom.ok) {
      return NextResponse.json({ error: checkedCustom.message }, { status: checkedCustom.status === 400 ? 400 : 502 });
    }
    const writtenCustom = await writeAgentKey(session, { provider: "custom", model, key, baseUrl, savedAt: new Date().toISOString() });
    if (!writtenCustom.ok) return NextResponse.json({ error: writtenCustom.error ?? "the key could not be stored" }, { status: 503 });
    return NextResponse.json({ connected: true, provider: "custom", model, baseUrl });
  }

  const provider = providerForKey(key);
  if (!provider) {
    return NextResponse.json({ error: "that does not look like a model key: Google AI Studio keys start with AIza, Agnes keys with sk-" }, { status: 400 });
  }

  const checked = await checkKey(key, provider);
  if (!checked.ok) return NextResponse.json({ error: checked.message }, { status: checked.status === 400 || checked.status === 403 ? 400 : 502 });

  const model = MODELS[provider];
  const written = await writeAgentKey(session, { provider, model, key, savedAt: new Date().toISOString() });
  if (!written.ok) return NextResponse.json({ error: written.error ?? "the key could not be stored" }, { status: 503 });
  return NextResponse.json({ connected: true, provider, model });
}

export async function DELETE(req: Request) {
  const session = new URL(req.url).searchParams.get("session");
  if (!validSessionId(session)) return NextResponse.json({ error: "session id missing or malformed" }, { status: 400 });
  await clearAgentKey(session);
  return NextResponse.json({ connected: false });
}
