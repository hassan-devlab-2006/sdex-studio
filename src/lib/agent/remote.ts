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
import { providerBody } from "./wire";
import { systemPrompt, WRITE_NAMES } from "./system";

export type ProviderId = "gemini" | "agnes" | "custom";

/** What each provider is called in the header and in the connect block. */
export const PROVIDERS: Record<ProviderId, { label: string; keyHint: string; where: string }> = {
  gemini: { label: "Gemini", keyHint: "AIza…", where: "a key from Google AI Studio, free tier" },
  agnes: { label: "Agnes", keyHint: "sk-…", where: "a key from Agnes AI" },
  custom: { label: "Custom", keyHint: "sk-… or empty", where: "Ollama, LM Studio or any OpenAI-compatible endpoint" },
};

export type Status = { connected: boolean; provider?: ProviderId; model?: string; savedAt?: string; baseUrl?: string };

/** The desktop shell's bridge, when this page is running inside it. */
type DesktopAgent = {
  keyStatus: () => Promise<Status>;
  saveKey: (payload: { key: string; provider?: ProviderId; model?: string; baseUrl?: string }) => Promise<{ ok: boolean; provider?: ProviderId; model?: string; baseUrl?: string; error?: string }>;
  clearKey: () => Promise<{ ok: boolean }>;
  stream: (payload: { id: string; body: unknown }) => Promise<{ ok: boolean; error?: string }>;
  cancel: (id: string) => Promise<{ ok: boolean }>;
  onStream: (handler: (payload: { id: string; frame: StreamEvent }) => void) => () => void;
};

/**
 * Direct mode is decided here and nowhere else: if the shell's bridge is present, the main process
 * holds the key and calls the provider itself. In a browser there is no bridge, so the route is used.
 */
export function desktopAgent(): DesktopAgent | null {
  if (typeof window === "undefined") return null;
  const bridge = (window as unknown as { forgeDesktop?: { agent?: DesktopAgent } }).forgeDesktop;
  return bridge && bridge.agent ? bridge.agent : null;
}

/** What the server says about this session's key. */
export async function keyStatus(): Promise<Status> {
  const direct = desktopAgent();
  if (direct) {
    try {
      return await direct.keyStatus();
    } catch {
      return { connected: false };
    }
  }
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
  const direct = desktopAgent();
  if (direct) {
    try {
      return await direct.saveKey({ key, ...(options?.provider ? { provider: options.provider } : {}), ...(options?.baseUrl ? { baseUrl: options.baseUrl } : {}), ...(options?.model ? { model: options.model } : {}) });
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : "the key could not be saved" };
    }
  }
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
  const direct = desktopAgent();
  if (direct) {
    await direct.clearKey().catch(() => null);
    return;
  }
  await fetch(`/api/v1/agent/key?session=${encodeURIComponent(sessionId())}`, { method: "DELETE" }).catch(() => null);
}

/**
 * One provider over the shell's bridge: the main process holds the key and calls the provider, so the
 * turn never enters the local server. The body is built with the same code the route uses, so the two
 * paths ask the provider the same question - only the address and the key live on different sides.
 */
export function desktopProvider(id: ProviderId, model: string): ModelProvider {
  return {
    id: `direct-${id}`,
    label: PROVIDERS[id].label,
    model,
    async stream(request: ChatRequest, onEvent: (event: StreamEvent) => void) {
      const agent = desktopAgent();
      if (!agent) {
        onEvent({ type: "error", message: "the desktop bridge is not there, so the direct path cannot run" });
        return;
      }
      const turns = request.messages.slice(-24);
      const tools = request.tools ?? [];
      const system = systemPrompt(request.context, tools.length > 0, tools.some((tool) => WRITE_NAMES.has(tool.name)));
      const body = providerBody({
        provider: id,
        model,
        system,
        turns,
        tools,
        shot: typeof request.context?.screenshot === "string" ? request.context.screenshot : "",
        // Agnes keeps its proven ceiling; a local endpoint gets room for a full tool call.
        maxTokens: id === "custom" ? 8192 : 1024,
      });
      const requestId = `turn_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
      let settle: () => void = () => {};
      const finished = new Promise<void>((resolve) => {
        settle = resolve;
      });
      const off = agent.onStream(({ id: incoming, frame }) => {
        if (incoming !== requestId) return;
        onEvent(frame);
        if (frame.type === "done" || frame.type === "error") settle();
      });
      const onAbort = () => {
        void agent.cancel(requestId);
        settle();
      };
      request.signal?.addEventListener("abort", onAbort, { once: true });
      try {
        const started = await agent.stream({ id: requestId, body });
        if (!started.ok) {
          onEvent({ type: "error", message: started.error ?? "the turn could not be sent" });
          onEvent({ type: "done" });
          return;
        }
        await finished;
      } finally {
        request.signal?.removeEventListener("abort", onAbort);
        off();
      }
    },
  };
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
  // Direct mode when the shell is there: the key is on this machine and so is the provider call.
  providerRegistry.set(desktopAgent() ? desktopProvider(status.provider, status.model) : serverProvider(status.provider, status.model));
  return {
    provider: status.provider,
    label: PROVIDERS[status.provider].label,
    model: status.model,
    ...(status.baseUrl ? { baseUrl: status.baseUrl } : {}),
  };
}
