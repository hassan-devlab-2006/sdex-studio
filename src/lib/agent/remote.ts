"use client";

/**
 * The providers the chat can be connected to, as the chat sees them.
 *
 * Every one of them runs the same way: the conversation goes to the app's own route and deltas come
 * back. The key is never here - it lives in a server record that only those routes read - so this
 * file cannot leak it into a page, a log or a saved session.
 *
 * Adding a provider is one line in `PROVIDERS` plus the branch that speaks its wire format on the
 * server. Nothing in the pane changes, because the pane only knows `ModelProvider`.
 */

import { providerRegistry, type ChatRequest, type ModelProvider, type StreamEvent } from "./provider";
import { sessionId } from "@/lib/persist";

export type ProviderId = "gemini" | "agnes" | "custom";

/** What each provider is called in the header and in the connect block. */
export const PROVIDERS: Record<ProviderId, { label: string; keyHint: string; where: string }> = {
  gemini: { label: "Gemini", keyHint: "AIza…", where: "a key from Google AI Studio, free tier" },
  agnes: { label: "Agnes", keyHint: "sk-…", where: "a key from Agnes AI" },
  custom: { label: "Custom", keyHint: "sk-… or empty", where: "Ollama, LM Studio or any OpenAI-compatible endpoint" },
};

export type Status = { connected: boolean; provider?: ProviderId; model?: string; savedAt?: string; baseUrl?: string };

/** What the server says about this session's key. */
export async function keyStatus(): Promise<Status> {
  try {
    const res = await fetch(`/api/v1/agent/key?session=${encodeURIComponent(sessionId())}`, { cache: "no-store" });
    if (!res.ok) return { connected: false };
    return (await res.json()) as Status;
  } catch {
    return { connected: false };
  }
}

/** Save a key. The server works out which provider it belongs to and checks it before storing it. */
export async function saveKey(
  key: string,
  options?: { provider?: ProviderId; baseUrl?: string; model?: string },
): Promise<{ ok: boolean; provider?: ProviderId; model?: string; baseUrl?: string; error?: string }> {
  try {
    const res = await fetch("/api/v1/agent/key", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ session: sessionId(), key, ...(options?.provider ? { provider: options.provider } : {}), ...(options?.baseUrl ? { baseUrl: options.baseUrl } : {}), ...(options?.model ? { model: options.model } : {}) }),
    });
    const body = (await res.json().catch(() => null)) as { connected?: boolean; provider?: ProviderId; model?: string; baseUrl?: string; error?: string } | null;
    if (!res.ok) return { ok: false, error: body?.error ?? `the key could not be saved (${res.status})` };
    return { ok: true, provider: body?.provider, model: body?.model, baseUrl: body?.baseUrl };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "the key could not be saved" };
  }
}

export async function clearKey(): Promise<void> {
  await fetch(`/api/v1/agent/key?session=${encodeURIComponent(sessionId())}`, { method: "DELETE" }).catch(() => null);
}

/** One provider over the app's own chat route. The wire format is the server's business. */
export function serverProvider(id: ProviderId, model: string): ModelProvider {
  return {
    id,
    label: PROVIDERS[id].label,
    model,
    async stream(request: ChatRequest, onEvent: (event: StreamEvent) => void) {
      const res = await fetch("/api/v1/agent/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ session: sessionId(), messages: request.messages, context: request.context, tools: request.tools }),
        signal: request.signal,
      }).catch(() => null);

      if (!res) {
        onEvent({ type: "error", message: "the app could not reach its own server" });
        return;
      }
      if (!res.ok || !res.body) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        onEvent({ type: "error", message: body?.error ?? `the turn was refused (${res.status})` });
        onEvent({ type: "done" });
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const frames = buffer.split("\n\n");
        buffer = frames.pop() ?? "";
        for (const frame of frames) {
          const line = frame.split("\n").find((l) => l.startsWith("data:"));
          if (!line) continue;
          try {
            onEvent(JSON.parse(line.slice(5).trim()) as StreamEvent);
          } catch {
            /* a frame that is not ours is not worth breaking the turn over */
          }
        }
      }
    },
  };
}

/**
 * Called when the chat pane opens: if this session already has a key, that provider is registered so
 * the pane is live from the first message. Returns what is connected, or null when nothing is.
 */
export async function connectIfSaved(): Promise<{ provider: ProviderId; label: string; model: string; baseUrl?: string } | null> {
  const status = await keyStatus();
  if (!status.connected || !status.model || !status.provider) {
    providerRegistry.set(null);
    return null;
  }
  providerRegistry.set(serverProvider(status.provider, status.model));
  return {
    provider: status.provider,
    label: PROVIDERS[status.provider].label,
    model: status.model,
    ...(status.baseUrl ? { baseUrl: status.baseUrl } : {}),
  };
}
