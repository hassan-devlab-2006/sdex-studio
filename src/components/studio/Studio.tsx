"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

type Ev = {
  seq: number;
  t: string;
  kind: "say" | "agent" | "cmd" | "out" | "write" | "read" | "preview" | "status" | "error";
  by: string;
  text?: string;
  cmd?: string;
  exitCode?: number;
  ms?: number;
  url?: string;
  files?: string[];
};
type Turn = { id: string; text: string; status: "waiting" | "running" | "done" | "failed"; agent: string | null; createdAt: string; doneAt: string | null; summary: string | null };
type Agent = { id: string; name: string; attachedAt: string; lastSeenAt: string; turns: number };
type Stats = { turns: number; done: number; commands: number; files: number; agents: number; messages: number; previews: number };
type Room = { id: string; name: string; machineId: string; seq: number; events: Ev[]; turns: Turn[]; agents: Agent[]; stats: Stats; projectUrl: string | null };
type Conn = { id: string; key: string; name: string };

const ORIGIN = typeof window === "undefined" ? "https://sdex-studio.vercel.app" : window.location.origin;
const STORE = "sdex.studio.env";

const mono = "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";

function ago(iso: string): string {
  const s = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 1000));
  if (s < 10) return "just now";
  if (s < 60) return `${s}s ago`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m ago`;
  return `${Math.round(m / 60)}h ago`;
}

function Dot({ live }: { live: boolean }) {
  return <span className="inline-block h-[6px] w-[6px] rounded-full" style={{ background: live ? "var(--c-teal-1)" : "var(--c-neutral-28)", boxShadow: live ? "0 0 0 3px rgba(55,211,153,.12)" : undefined }} />;
}

function Cmd({ e }: { e: Ev }) {
  return (
    <div className="group overflow-hidden rounded-[var(--radius-md)] border border-[#1D1D24] bg-[#0B0B0F]">
      <div className="flex items-center gap-2 border-b border-[var(--c-blue-8)] px-3 py-2">
        <span style={{ fontFamily: mono }} className="text-[length:var(--text-sm)] text-[color:var(--fg-4)]">$</span>
        <code style={{ fontFamily: mono }} className="flex-1 truncate text-[length:var(--text-md)] text-[var(--c-neutral-44)]">{e.cmd}</code>
        {typeof e.exitCode === "number" && (
          <span style={{ fontFamily: mono }} className={`rounded px-1.5 py-[1px] text-[length:var(--text-sm)] ${e.exitCode === 0 ? "bg-[var(--c-teal-0)] text-[var(--c-teal-2)]" : "bg-[var(--c-red-1)] text-[#F2777A]"}`}>exit {e.exitCode}</span>
        )}
        {typeof e.ms === "number" && <span style={{ fontFamily: mono }} className="text-[length:var(--text-sm)] text-[#4C4C57]">{e.ms}ms</span>}
      </div>
    </div>
  );
}

function Out({ e }: { e: Ev }) {
  const empty = !e.text?.trim();
  return (
    <div className="overflow-hidden rounded-[var(--radius-md)] border border-[var(--c-blue-8)] bg-[var(--c-blue-0)]">
      <pre style={{ fontFamily: mono }} className="max-h-[320px] overflow-auto whitespace-pre-wrap break-words px-3 py-2.5 text-[length:var(--text-sm)] leading-[1.55] text-[var(--c-neutral-37)]">
        {empty ? "(no output)" : e.text}
      </pre>
    </div>
  );
}

function Line({ e }: { e: Ev }) {
  if (e.kind === "say")
    return (
      <div className="flex justify-end">
        <div className="max-w-[86%] rounded-[var(--radius-lg)] border border-[var(--c-neutral-20)] bg-[#131318] px-3.5 py-2.5 text-[length:var(--text-xl)] leading-[1.6] text-[color:var(--fg-1)] whitespace-pre-wrap">{e.text}</div>
      </div>
    );
  if (e.kind === "agent")
    return (
      <div className="flex gap-3">
        <div className="mt-[3px] flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--c-neutral-20)] bg-[var(--c-neutral-5)] text-[length:var(--text-xs)] font-semibold text-[var(--c-neutral-40)]">
          {e.by.slice(0, 2).toUpperCase()}
        </div>
        <div className="min-w-0 flex-1">
          <div className="mb-1 text-[length:var(--text-sm)] font-medium text-[color:var(--fg-3)]">{e.by}</div>
          <div className="whitespace-pre-wrap text-[length:var(--text-xl)] leading-[1.62] text-[#E4E4EA]">{e.text}</div>
        </div>
      </div>
    );
  if (e.kind === "cmd") return <Cmd e={e} />;
  if (e.kind === "out") return <Out e={e} />;
  if (e.kind === "write")
    return (
      <div className="flex items-center gap-2 text-[length:var(--text-sm)] text-[color:var(--fg-3)]">
        <span className="rounded border border-[var(--c-neutral-14)] bg-[var(--c-blue-4)] px-1.5 py-[1px] text-[length:var(--text-sm)] uppercase tracking-wide text-[var(--c-neutral-31)]">write</span>
        <code style={{ fontFamily: mono }} className="truncate text-[var(--c-neutral-39)]">{(e.files ?? []).join(", ")}</code>
      </div>
    );
  if (e.kind === "read")
    return (
      <div className="flex items-center gap-2 text-[length:var(--text-sm)] text-[color:var(--fg-3)]">
        <span className="rounded border border-[var(--c-neutral-14)] bg-[var(--c-blue-4)] px-1.5 py-[1px] text-[length:var(--text-sm)] uppercase tracking-wide text-[var(--c-neutral-31)]">read</span>
        <code style={{ fontFamily: mono }} className="truncate text-[var(--c-neutral-39)]">{e.text}</code>
      </div>
    );
  if (e.kind === "preview")
    return (
      <a href={e.url} target="_blank" rel="noreferrer" className="flex items-center gap-3 rounded-[var(--radius-md)] border border-[#1E2A24] bg-[#0B1210] px-3 py-2.5 transition-colors hover:border-[#2A4438]">
        <span className="flex h-[26px] w-[26px] items-center justify-center rounded-[var(--radius-sm)] bg-[var(--c-teal-0)] text-[var(--c-teal-2)]">↗</span>
        <span className="min-w-0 flex-1">
          <span className="block text-[length:var(--text-sm)] text-[#7FBFA3]">Live preview</span>
          <span style={{ fontFamily: mono }} className="block truncate text-[length:var(--text-sm)] text-[var(--c-neutral-44)]">{e.url}</span>
        </span>
        <span className="text-[length:var(--text-sm)] text-[#5F7F6E]">open</span>
      </a>
    );
  if (e.kind === "error")
    return <div className="rounded-[var(--radius-md)] border border-[var(--c-red-1)] bg-[var(--c-red-0)] px-3 py-2 text-[length:var(--text-md)] leading-[1.55] text-[var(--c-red-9)]">{e.text}</div>;
  return (
    <div className="flex items-center gap-2 py-[1px] text-[length:var(--text-sm)] text-[var(--ink-faint)]">
      <Dot live={false} />
      <span className="truncate">{e.text}</span>
    </div>
  );
}

export function Studio() {
  const [conn, setConn] = useState<Conn | null>(null);
  const [room, setRoom] = useState<Room | null>(null);
  const [events, setEvents] = useState<Ev[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [attachCmd, setAttachCmd] = useState<string | null>(null);
  const [attachName, setAttachName] = useState("codex");
  const [files, setFiles] = useState<{ name: string; type: string; size?: number }[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const seq = useRef(0);
  const scroller = useRef<HTMLDivElement | null>(null);
  const pinned = useRef(true);

  // First visit: a real environment, made on the spot. The key stays in this browser.
  useEffect(() => {
    let dead = false;
    (async () => {
      const raw = localStorage.getItem(STORE);
      if (raw) {
        try {
          const c = JSON.parse(raw) as Conn;
          if (c.id && c.key) {
            const r = await fetch(`/api/v1/env/${c.id}?after=0&key=${encodeURIComponent(c.key)}`);
            if (r.ok) {
              setConn(c);
              return;
            }
          }
        } catch {
          /* make a new one */
        }
      }
      const r = await fetch("/api/v1/env", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: "My environment" }) });
      const j = (await r.json()) as { id: string; key: string; name: string };
      if (dead) return;
      const c = { id: j.id, key: j.key, name: j.name };
      localStorage.setItem(STORE, JSON.stringify(c));
      setConn(c);
    })();
    return () => {
      dead = true;
    };
  }, []);

  const pull = useCallback(async () => {
    if (!conn) return;
    try {
      const r = await fetch(`/api/v1/env/${conn.id}?after=${seq.current}&key=${encodeURIComponent(conn.key)}`);
      if (!r.ok) return;
      const j = (await r.json()) as Room;
      setRoom(j);
      seq.current = j.seq;
      if (j.events.length) {
        setEvents((prev) => {
          const seen = new Set(prev.map((e) => e.seq));
          return [...prev, ...j.events.filter((e) => !seen.has(e.seq))].sort((a, b) => a.seq - b.seq);
        });
      }
    } catch {
      /* next tick */
    }
  }, [conn]);

  useEffect(() => {
    if (!conn) return;
    void pull();
    // A pane at rest must cost nothing. Pull when the person comes back to the tab; the finished-turn
    // effect below refreshes after real work.
    const onVisible = () => { if (document.visibilityState === "visible") void pull(); };
    window.addEventListener("focus", onVisible);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener("focus", onVisible);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [conn, pull]);

  /**
   * Adaptive polling: a 2s pull runs only while a turn is actually running AND the tab is visible.
   * A ten minute run watched end to end is ~300 reads. A finished run or a hidden tab stops the timer,
   * so at rest this pane costs zero.
   */
  const runningTurnId = (room?.turns ?? []).find((t) => t.status === "running")?.id ?? null;
  useEffect(() => {
    if (!conn || !runningTurnId) return;
    let timer: ReturnType<typeof setInterval> | null = null;
    const stopTimer = () => {
      if (timer) {
        clearInterval(timer);
        timer = null;
      }
    };
    const start = () => {
      if (timer || document.visibilityState !== "visible") return;
      timer = setInterval(() => { void pull(); }, 2000);
    };
    const onVis = () => {
      if (document.visibilityState === "visible") {
        void pull();
        start();
      } else {
        stopTimer();
      }
    };
    start();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      stopTimer();
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [conn, pull, runningTurnId]);

  // After each finished turn, refresh the file list: the workspace really changed.
  const doneCount = room?.stats.done ?? 0;
  useEffect(() => {
    if (!conn || !doneCount) return;
    void refreshFiles();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doneCount, conn?.id]);

  useEffect(() => {
    const el = scroller.current;
    if (el && pinned.current) el.scrollTop = el.scrollHeight;
  }, [events.length]);

  async function refreshFiles() {
    if (!conn) return;
    try {
      const r = await fetch(`/api/v1/env/${conn.id}/act?key=${encodeURIComponent(conn.key)}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ op: "list" }),
      });
      const j = (await r.json()) as { entries?: { name: string; type: string; size?: number }[] };
      if (j.entries) setFiles(j.entries.filter((e) => e.name && !e.name.includes("node_modules")));
    } catch {
      /* the panel keeps what it had */
    }
  }

  async function send() {
    const text = draft.trim();
    if (!text || !conn || busy) return;
    setBusy(true);
    setError(null);
    pinned.current = true;
    try {
      const r = await fetch(`/api/v1/env/${conn.id}/messages?key=${encodeURIComponent(conn.key)}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text }),
      });
      if (!r.ok) {
        const j = (await r.json()) as { error?: string };
        setError(j.error ?? "could not send");
      } else {
        setDraft("");
        await pull();
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function attach() {
    if (!conn) return;
    setError(null);
    const r = await fetch(`/api/v1/env/${conn.id}/attach?key=${encodeURIComponent(conn.key)}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: attachName || "agent" }),
    });
    const j = (await r.json()) as { token?: string; name?: string; error?: string };
    if (!j.token) {
      setError(j.error ?? "could not attach");
      return;
    }
    setAttachCmd(`curl -sS ${ORIGIN}/agent.mjs -o agent.mjs && node agent.mjs --env ${conn.id} --token ${j.token} --name ${j.name}`);
    await pull();
  }

  const waiting = (room?.turns ?? []).filter((t) => t.status === "waiting").length;
  const running = (room?.turns ?? []).find((t) => t.status === "running");
  const agents = room?.agents ?? [];
  const live = agents.filter((a) => Date.now() - Date.parse(a.lastSeenAt) < 120000).length;
  const lastPreview = useMemo(() => [...events].reverse().find((e) => e.kind === "preview")?.url ?? null, [events]);
  const showIntro = events.filter((e) => e.kind === "say").length === 0;

  return (
    <div className="flex h-[100dvh] w-full overflow-hidden bg-[var(--c-neutral-0)] text-[var(--c-neutral-46)]" style={{ fontFamily: 'ui-sans-serif, -apple-system, "Segoe UI", Inter, sans-serif' }}>
      {/* rail */}
      <aside className="hidden w-[236px] shrink-0 flex-col border-r border-[var(--c-neutral-8)] bg-[var(--c-blue-1)] md:flex">
        <div className="flex items-center gap-2.5 px-4 py-3.5">
          <div className="flex h-[26px] w-[26px] items-center justify-center rounded-[var(--radius-sm)] bg-[var(--c-neutral-46)] text-[length:var(--text-md)] font-bold text-[var(--c-neutral-0)]">S</div>
          <div className="leading-tight">
            <div className="text-[length:var(--text-md)] font-semibold tracking-[-0.01em] text-[#E8E8EE]">SDEX Studio</div>
            <div className="text-[length:var(--text-sm)] text-[var(--ink-faint)]">Environments</div>
          </div>
        </div>
        <div className="px-2.5">
          <div className="flex items-center justify-between px-2 py-2 text-[length:var(--text-sm)] font-medium uppercase tracking-[0.08em] text-[color:var(--fg-4)]">
            <span>Rooms</span>
            <span>{room ? 1 : 0}</span>
          </div>
          <div className="flex items-center gap-2 rounded-[var(--radius-md)] border border-[var(--c-neutral-16)] bg-[var(--c-neutral-2)] px-2.5 py-2">
            <span className="h-[6px] w-[6px] shrink-0 rounded-full bg-[var(--c-teal-1)]" />
            <span className="min-w-0 flex-1 truncate text-[length:var(--text-md)] text-[var(--c-neutral-45)]">{conn?.name ?? "…"}</span>
            {waiting > 0 && <span style={{ fontFamily: mono }} className="rounded bg-[#2A2110] px-1 text-[length:var(--text-xs)] text-[#E0B65C]">{waiting}</span>}
          </div>
        </div>
        <div className="mt-auto space-y-2 px-4 pb-4">
          <div className="rounded-[var(--radius-md)] border border-[var(--c-neutral-8)] bg-[var(--c-blue-3)] px-2.5 py-2">
            <div className="mb-1.5 text-[length:var(--text-xs)] uppercase tracking-[0.08em] text-[color:var(--fg-4)]">This room</div>
            <div className="grid grid-cols-2 gap-y-1 text-[length:var(--text-sm)]">
              <span className="text-[var(--ink-faint)]">turns</span>
              <span style={{ fontFamily: mono }} className="text-right text-[color:var(--fg-2)]">{room?.stats.turns ?? 0}</span>
              <span className="text-[var(--ink-faint)]">commands</span>
              <span style={{ fontFamily: mono }} className="text-right text-[color:var(--fg-2)]">{room?.stats.commands ?? 0}</span>
              <span className="text-[var(--ink-faint)]">files</span>
              <span style={{ fontFamily: mono }} className="text-right text-[color:var(--fg-2)]">{room?.stats.files ?? 0}</span>
              <span className="text-[var(--ink-faint)]">agents</span>
              <span style={{ fontFamily: mono }} className="text-right text-[color:var(--fg-2)]">{agents.length}</span>
            </div>
          </div>
          <div className="text-[length:var(--text-sm)] leading-relaxed text-[var(--c-neutral-27)]">Every figure here is counted from this room&apos;s record.</div>
        </div>
      </aside>

      {/* chat */}
      <main className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-[52px] shrink-0 items-center gap-3 border-b border-[var(--c-neutral-8)] px-5">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="truncate text-[13.5px] font-semibold tracking-[-0.01em]">{conn?.name ?? "Environment"}</span>
              <span style={{ fontFamily: mono }} className="hidden rounded border border-[#20202A] bg-[var(--c-blue-4)] px-1.5 py-[1px] text-[length:var(--text-sm)] text-[var(--ink-faint)] sm:inline">{room?.machineId ?? ""}</span>
            </div>
            <div className="flex items-center gap-1.5 text-[length:var(--text-sm)] text-[var(--ink-faint)]">
              <Dot live={live > 0} />
              {live > 0 ? `${live} agent${live > 1 ? "s" : ""} connected` : agents.length ? `${agents.length} attached, idle` : "no agent attached"}
              {running ? <span className="text-[var(--c-amber-0)]">· {running.agent} working</span> : waiting ? <span className="text-[var(--c-amber-0)]">· {waiting} turn waiting</span> : null}
            </div>
          </div>
          <div className="ml-auto flex items-center gap-2">
            {lastPreview && (
              <a href={lastPreview} target="_blank" rel="noreferrer" className="hidden rounded-[var(--radius-sm)] border border-[var(--c-neutral-16)] bg-[var(--c-neutral-2)] px-2.5 py-1.5 text-[length:var(--text-sm)] text-[color:var(--fg-2)] transition-colors hover:border-[#33333F] sm:block">Preview</a>
            )}
            <button onClick={() => void attach()} className="rounded-[var(--radius-sm)] bg-[var(--c-neutral-46)] px-3 py-1.5 text-[length:var(--text-sm)] font-medium text-[var(--c-neutral-0)] transition-opacity hover:opacity-90">Connect agent</button>
          </div>
        </header>

        <div
          ref={scroller}
          onScroll={() => {
            const el = scroller.current;
            if (el) pinned.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
          }}
          className="min-h-0 flex-1 overflow-y-auto"
        >
          <div className="mx-auto w-full max-w-[760px] px-5 py-6">
            {showIntro && (
              <div className="mb-6 rounded-[var(--radius-lg)] border border-[#1A1A21] bg-[var(--c-blue-3)] p-5">
                <h1 className="text-[length:var(--text-xl)] font-semibold tracking-[-0.01em] text-[var(--c-neutral-46)]">This room is a real machine.</h1>
                <p className="mt-1.5 text-[length:var(--text-md)] leading-[1.6] text-[color:var(--fg-3)]">
                  Type what you want built. An agent that connects here runs the commands in this workspace, and every command and its output lands in this thread as it happens. The workspace is a Linux sandbox, not a mock.
                </p>
                <div className="mt-4 grid gap-2 sm:grid-cols-2">
                  <button onClick={() => setDraft("Create a small landing page for a coffee roaster, serve it, and give me the link.")} className="rounded-[var(--radius-md)] border border-[var(--c-neutral-13)] bg-[var(--c-blue-2)] px-3 py-2 text-left text-[length:var(--text-md)] leading-snug text-[var(--c-neutral-39)] transition-colors hover:border-[var(--c-blue-10)]">Create a small landing page, serve it, give me the link</button>
                  <button onClick={() => setDraft("List what is in the workspace and tell me what you find.")} className="rounded-[var(--radius-md)] border border-[var(--c-neutral-13)] bg-[var(--c-blue-2)] px-3 py-2 text-left text-[length:var(--text-md)] leading-snug text-[var(--c-neutral-39)] transition-colors hover:border-[var(--c-blue-10)]">List the workspace and tell me what you find</button>
                </div>
              </div>
            )}
            <div className="space-y-2.5">
              {events.map((e) => (
                <Line key={e.seq} e={e} />
              ))}
            </div>
            {running && (
              <div className="mt-3 flex items-center gap-2 text-[length:var(--text-sm)] text-[var(--c-neutral-31)]">
                <span className="h-[6px] w-[6px] animate-pulse rounded-full bg-[var(--c-amber-0)]" />
                {running.agent} is working in the workspace
              </div>
            )}
          </div>
        </div>

        <div className="shrink-0 border-t border-[var(--c-neutral-8)] bg-[var(--c-neutral-0)] px-5 py-3">
          <div className="mx-auto w-full max-w-[760px]">
            {error && <div className="mb-2 rounded-[var(--radius-md)] border border-[var(--c-red-1)] bg-[var(--c-red-0)] px-3 py-1.5 text-[length:var(--text-sm)] text-[var(--c-red-9)]">{error}</div>}
            <div className="rounded-[var(--radius-lg)] border border-[var(--c-neutral-16)] bg-[var(--c-blue-4)] transition-colors focus-within:border-[var(--c-neutral-23)]">
              <textarea
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void send();
                  }
                }}
                rows={2}
                placeholder={agents.length ? "Tell the agent what to build…" : "Tell the agent what to build… (connect one first, it takes one command)"}
                className="max-h-[200px] w-full resize-none bg-transparent px-3.5 py-3 text-[13.5px] leading-[1.6] text-[var(--c-neutral-46)] outline-none placeholder:text-[var(--c-neutral-28)]"
              />
              <div className="flex items-center gap-2 px-2.5 pb-2">
                <span className="text-[length:var(--text-sm)] text-[var(--c-neutral-28)]">Enter to send · Shift+Enter for a new line</span>
                <button
                  onClick={() => void send()}
                  disabled={!draft.trim() || busy}
                  className="ml-auto rounded-[var(--radius-sm)] bg-[var(--c-neutral-46)] px-3 py-1.5 text-[length:var(--text-sm)] font-medium text-[var(--c-neutral-0)] transition-opacity disabled:opacity-30"
                >
                  Send
                </button>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* environment panel */}
      <aside className="hidden w-[318px] shrink-0 flex-col overflow-y-auto border-l border-[var(--c-neutral-8)] bg-[var(--c-blue-1)] lg:flex">
        <div className="border-b border-[var(--c-neutral-8)] px-4 py-3">
          <div className="text-[length:var(--text-sm)] font-medium uppercase tracking-[0.08em] text-[color:var(--fg-4)]">Environment</div>
          <div className="mt-2 flex items-center justify-between">
            <span className="text-[length:var(--text-md)] text-[color:var(--fg-2)]">Workspace</span>
            <span style={{ fontFamily: mono }} className="text-[length:var(--text-sm)] text-[var(--ink-faint)]">{room?.machineId?.slice(0, 12) ?? "…"}</span>
          </div>
          <div className="mt-1 flex items-center justify-between">
            <span className="text-[length:var(--text-md)] text-[color:var(--fg-2)]">Server</span>
            {lastPreview ? (
              <a href={lastPreview} target="_blank" rel="noreferrer" style={{ fontFamily: mono }} className="max-w-[170px] truncate text-[length:var(--text-sm)] text-[var(--c-teal-2)]">{lastPreview.replace(/^https?:\/\//, "")}</a>
            ) : (
              <span className="text-[length:var(--text-sm)] text-[color:var(--fg-4)]">not started</span>
            )}
          </div>
        </div>

        <div className="border-b border-[var(--c-neutral-8)] px-4 py-3">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[length:var(--text-sm)] font-medium uppercase tracking-[0.08em] text-[color:var(--fg-4)]">Agents</span>
            <span style={{ fontFamily: mono }} className="text-[length:var(--text-sm)] text-[var(--ink-faint)]">{agents.length}</span>
          </div>
          <div className="space-y-1.5">
            {agents.length === 0 && <div className="text-[length:var(--text-sm)] leading-snug text-[color:var(--fg-4)]">None yet. Connect one below; it can be on your machine or outside.</div>}
            {agents.map((a) => (
              <div key={a.id} className="flex items-center gap-2 rounded-[var(--radius-sm)] border border-[var(--c-neutral-8)] bg-[var(--c-blue-3)] px-2 py-1.5">
                <Dot live={Date.now() - Date.parse(a.lastSeenAt) < 120000} />
                <span className="min-w-0 flex-1 truncate text-[length:var(--text-sm)] text-[color:var(--fg-2)]">{a.name}</span>
                <span style={{ fontFamily: mono }} className="text-[length:var(--text-sm)] text-[color:var(--fg-4)]">{a.turns}t</span>
                <span className="text-[length:var(--text-sm)] text-[var(--c-neutral-27)]">{ago(a.lastSeenAt)}</span>
              </div>
            ))}
          </div>
          <div className="mt-3 flex gap-1.5">
            <input
              value={attachName}
              onChange={(e) => setAttachName(e.target.value)}
              placeholder="agent name"
              className="min-w-0 flex-1 rounded-[var(--radius-sm)] border border-[var(--c-neutral-16)] bg-[var(--c-blue-4)] px-2 py-1.5 text-[length:var(--text-sm)] text-[var(--c-neutral-45)] outline-none focus:border-[var(--c-neutral-23)]"
            />
            <button onClick={() => void attach()} className="rounded-[var(--radius-sm)] border border-[var(--c-blue-10)] bg-[var(--c-neutral-5)] px-2.5 py-1.5 text-[length:var(--text-sm)] text-[var(--c-neutral-45)] hover:border-[color:var(--line-2)]">Get token</button>
          </div>
          {attachCmd && (
            <div className="mt-2 rounded-[var(--radius-md)] border border-[var(--c-neutral-13)] bg-[var(--c-blue-0)] p-2">
              <div className="mb-1 text-[length:var(--text-sm)] text-[color:var(--fg-4)]">Run this once. It attaches that agent to this room.</div>
              <code style={{ fontFamily: mono }} className="block break-all text-[length:var(--text-sm)] leading-[1.5] text-[#9AA9A2]">{attachCmd}</code>
              <button onClick={() => void navigator.clipboard.writeText(attachCmd)} className="mt-1.5 rounded border border-[var(--c-blue-10)] px-1.5 py-[2px] text-[length:var(--text-sm)] text-[var(--c-neutral-39)] hover:border-[color:var(--line-2)]">Copy</button>
            </div>
          )}
        </div>

        <div className="px-4 py-3">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[length:var(--text-sm)] font-medium uppercase tracking-[0.08em] text-[color:var(--fg-4)]">Files</span>
            <button onClick={() => void refreshFiles()} className="text-[length:var(--text-sm)] text-[var(--c-neutral-31)] hover:text-[var(--c-neutral-39)]">refresh</button>
          </div>
          {files === null ? (
            <div className="text-[length:var(--text-sm)] leading-snug text-[color:var(--fg-4)]">Read from the workspace when a turn finishes.</div>
          ) : files.length === 0 ? (
            <div className="text-[length:var(--text-sm)] text-[color:var(--fg-4)]">Empty workspace.</div>
          ) : (
            <div className="space-y-[3px]">
              {files.slice(0, 40).map((f) => (
                <div key={f.name} className="flex items-center gap-1.5">
                  <span className="text-[length:var(--text-xs)] text-[var(--c-neutral-27)]">{f.type === "dir" ? "▸" : "·"}</span>
                  <code style={{ fontFamily: mono }} className="min-w-0 flex-1 truncate text-[length:var(--text-sm)] text-[var(--c-neutral-37)]">{f.name}</code>
                  {f.type === "file" && <span style={{ fontFamily: mono }} className="text-[length:var(--text-xs)] text-[var(--c-neutral-27)]">{f.size}</span>}
                </div>
              ))}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
