import fs from "node:fs";
import path from "node:path";
import { get, put, del, storageOn } from "@/lib/server/storage";
import { dataRoot } from "./dataDir";

/**
 * The model key for one editor session, held on the server and nowhere else.
 *
 * It is deliberately not a field on the session record: that record is handed back to whoever holds
 * the session id, so a key stored there would be a key in the browser. This is a separate record
 * that only the two agent routes read. No route returns it, in whole or in part: the status route
 * answers "connected" and when it was saved, and that is all a page can learn.
 */

export type AgentProvider = "gemini" | "agnes" | "custom";

export type AgentKey = {
  /** Which provider this key is for. One per session for now. */
  provider: AgentProvider;
  /** The model this key will be used with, so the pane can name it without guessing. */
  model: string;
  key: string;
  savedAt: string;
  /**
   * The base URL for an OpenAI-compatible endpoint: Ollama, LM Studio, vLLM, or a hosted gateway.
   * Absent for the two providers whose address is fixed here.
   */
  baseUrl?: string;
};

const DIR = path.join(dataRoot(), "agent-keys");
const BLOB_ON = storageOn;

/** Gemini keys are a fixed, recognizable shape. A pasted sentence is refused before it is stored. */
export function looksLikeGeminiKey(raw: unknown): raw is string {
  return typeof raw === "string" && /^AIza[0-9A-Za-z_-]{30,50}$/.test(raw.trim());
}

/** Agnes keys are `sk-` and a long token. Same idea: shape first, then the provider's own answer. */
export function looksLikeAgnesKey(raw: unknown): raw is string {
  return typeof raw === "string" && /^sk-[A-Za-z0-9_-]{24,}$/.test(raw.trim());
}

/**
 * An OpenAI-compatible base URL, normalized. The person types the address the client library would
 * take: `http://localhost:11434/v1`, not a full path to a completion. Loopback is allowed over plain
 * HTTP because a model running on this machine has no certificate to present and never leaves it.
 */
export function normalizeBaseUrl(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim().replace(/\/+$/, "");
  if (!trimmed) return null;
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  if (url.protocol === "http:") {
    const local = ["localhost", "127.0.0.1", "[::1]", "0.0.0.0", "host.docker.internal"].includes(url.hostname);
    if (!local) return null;
  }
  return url.toString().replace(/\/+$/, "");
}

/**
 * Which provider a pasted key belongs to, from its shape alone. Both providers we speak are
 * recognizable, so a person pastes one key into one field and the app works the rest out.
 */
export function providerForKey(raw: unknown): Exclude<AgentProvider, "custom"> | null {
  if (looksLikeGeminiKey(raw)) return "gemini";
  if (looksLikeAgnesKey(raw)) return "agnes";
  return null;
}

function fileFor(sessionId: string) {
  return path.join(DIR, `${sessionId}.json`);
}

function readLocal(sessionId: string): AgentKey | null {
  try {
    return JSON.parse(fs.readFileSync(fileFor(sessionId), "utf8")) as AgentKey;
  } catch {
    return null;
  }
}

function writeLocal(sessionId: string, value: AgentKey) {
  try {
    fs.mkdirSync(DIR, { recursive: true });
    fs.writeFileSync(fileFor(sessionId), JSON.stringify(value));
  } catch {
    /* the blob is the durable copy */
  }
}

export async function readAgentKey(sessionId: string): Promise<AgentKey | null> {
  if (BLOB_ON) {
    try {
      const r = await get(`agent-keys/${sessionId}.json`, { access: "private", useCache: false });
      if (r && r.statusCode === 200) {
        const value = JSON.parse(await new Response(r.stream).text()) as AgentKey;
        writeLocal(sessionId, value);
        return value;
      }
      return null;
    } catch {
      /* fall through to the local copy */
    }
  }
  return readLocal(sessionId);
}

export async function writeAgentKey(sessionId: string, value: AgentKey): Promise<{ ok: boolean; error?: string }> {
  writeLocal(sessionId, value);
  if (!BLOB_ON) return { ok: true };
  try {
    await put(`agent-keys/${sessionId}.json`, JSON.stringify(value), { access: "private", allowOverwrite: true, addRandomSuffix: false, contentType: "application/json" });
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "the store refused the write" };
  }
}

export async function clearAgentKey(sessionId: string): Promise<void> {
  try {
    fs.rmSync(fileFor(sessionId), { force: true });
  } catch {
    /* nothing to remove locally */
  }
  if (BLOB_ON) {
    try {
      await del(`agent-keys/${sessionId}.json`);
    } catch {
      /* already gone */
    }
  }
}
