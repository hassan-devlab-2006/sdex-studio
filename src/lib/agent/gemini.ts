"use client";

/**
 * The Gemini provider, as the chat sees it.
 *
 * It runs on this side of the wire only as a pipe: the conversation goes to the app's own route and
 * deltas come back. The key is never here - it lives in a server record that only that route reads -
 * so this file cannot leak it into a page, a log or a saved session.
 *
 * The provider is registered when the server says a key is saved. Nothing registers it before that,
 * which is why an unconnected editor behaves exactly as it did before a provider existed.
 */

import { providerRegistry, type ChatRequest, type ModelProvider, type StreamEvent } from "./provider";
import { sessionId } from "@/lib/persist";

type Status = { connected: boolean; provider?: string; model?: string; savedAt?: string };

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

/** Save a key. The server checks it with the provider first and returns the provider's own words when it fails. */
export async function saveKey(key: string): Promise<{ ok: boolean; model?: string; error?: string }> {
  try {
    const res = await fetch("/api/v1/agent/key", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ session: sessionId(), key }),
    });
    const body = (await res.json().catch(() => null)) as { connected?: boolean; model?: string; error?: string } | null;
    if (!res.ok) return { ok: false, error: body?.error ?? `the key could not be saved (${res.status})` };
    return { ok: true, model: body?.model };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "the key could not be saved" };
  }
}

export async function clearKey(): Promise<void> {
  await fetch(`/api/v1/agent/key?session=${encodeURIComponent(sessionId())}`, { method: "DELETE" }).catch(() => null);
}

export function geminiProvider(model: string): ModelProvider {
  return {
    id: "gemini",
    label: "Gemini",
    model,
    async stream(request: ChatRequest, onEvent: (event: StreamEvent) => void) {
      const res = await fetch("/api/v1/agent/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ session: sessionId(), messages: request.messages, context: request.context }),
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
 * Called when the chat pane opens: if this session already has a key, the provider is registered so
 * the pane is live from the first message. Returns the model name, or null when nothing is set.
 */
export async function connectIfSaved(): Promise<string | null> {
  const status = await keyStatus();
  if (!status.connected || !status.model) {
    providerRegistry.set(null);
    return null;
  }
  providerRegistry.set(geminiProvider(status.model));
  return status.model;
}
