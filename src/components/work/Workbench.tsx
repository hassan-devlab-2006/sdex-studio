"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

type Step = { t: string; kind: string; label: string; cmd?: string; cwd?: string; exitCode?: number; ms?: number; out?: string; files?: string[] };
type MachineRef = { id: string; key: string; name: string };

const STORE = "forge.machines.v1";

function readStore(): MachineRef[] {
  try {
    return JSON.parse(window.localStorage.getItem(STORE) ?? "[]") as MachineRef[];
  } catch {
    return [];
  }
}
function writeStore(list: MachineRef[]) {
  window.localStorage.setItem(STORE, JSON.stringify(list));
}

const KIND_COLOR: Record<string, string> = {
  exec: "#8ab4ff",
  write: "var(--c-green-1)",
  read: "var(--fg-2)",
  list: "var(--fg-2)",
  serve: "#f6c177",
  create: "var(--c-indigo-9)",
  stop: "var(--c-red-7)",
  error: "var(--c-red-7)",
};

export function Workbench() {
  const [list, setList] = useState<MachineRef[]>([]);
  const [active, setActive] = useState<MachineRef | null>(null);
  const [steps, setSteps] = useState<Step[]>([]);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [cmd, setCmd] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [frameKey, setFrameKey] = useState(0);
  const feedRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const l = readStore();
    setList(l);
    if (l[0]) setActive(l[0]);
  }, []);

  const api = useCallback(
    async (path: string, init?: RequestInit & { json?: unknown }) => {
      if (!active) throw new Error("no workspace");
      const { json, ...rest } = init ?? {};
      const res = await fetch(`/api/v1/ws/${active.id}${path}${path.includes("?") ? "&" : "?"}key=${encodeURIComponent(active.key)}`, {
        ...rest,
        headers: { "content-type": "application/json", ...(rest.headers ?? {}) },
        body: json !== undefined ? JSON.stringify(json) : rest.body,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error((data as { error?: string }).error ?? `request failed (${res.status})`);
      return data as Record<string, unknown>;
    },
    [active],
  );

  const load = useCallback(async () => {
    if (!active) return;
    try {
      const d = (await api("")) as { steps?: Step[]; previewUrl?: string | null };
      setSteps(d.steps ?? []);
      setPreviewUrl(d.previewUrl ?? null);
    } catch (e) {
      setErr((e as Error).message);
    }
  }, [active, api]);

  useEffect(() => {
    void load();
  }, [load]);

  // Live feed: the server pushes every step it records, so the transcript is the machine's own record.
  useEffect(() => {
    if (!active) return;
    const es = new EventSource(`/api/v1/ws/${active.id}/events?key=${encodeURIComponent(active.key)}`);
    es.onmessage = (ev) => {
      const msg = JSON.parse(ev.data) as { step?: Step; previewUrl?: string | null };
      if (msg.step) setSteps((prev) => [...prev, msg.step as Step]);
      if (msg.previewUrl) setPreviewUrl(msg.previewUrl);
    };
    return () => es.close();
  }, [active]);

  useEffect(() => {
    if (feedRef.current) feedRef.current.scrollTop = feedRef.current.scrollHeight;
  }, [steps.length]);

  const create = async () => {
    setErr(null);
    try {
      const res = await fetch("/api/v1/ws", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: name || "Untitled workspace" }) });
      const d = (await res.json()) as { id: string; key: string; name: string };
      const ref: MachineRef = { id: d.id, key: d.key, name: d.name };
      const next = [ref, ...readStore()];
      writeStore(next);
      setList(next);
      setActive(ref);
      setName("");
      setSteps([]);
      setPreviewUrl(null);
    } catch (e) {
      setErr((e as Error).message);
    }
  };

  const run = async () => {
    const c = cmd.trim();
    if (!c || busy) return;
    setBusy(true);
    setErr(null);
    setCmd("");
    try {
      await api("/exec", { method: "POST", json: { cmd: c } });
      await load();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const startServer = async () => {
    setBusy(true);
    setErr(null);
    try {
      const d = (await api("/serve", { method: "POST", json: { port: 3000 } })) as { url?: string; log?: string };
      if (d.url) setPreviewUrl(d.url);
      setFrameKey((k) => k + 1);
      await load();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const stop = async () => {
    setBusy(true);
    try {
      await api("/stop", { method: "POST" });
      await load();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const files = useMemo(() => {
    const touched = new Set<string>();
    for (const s of steps) for (const f of s.files ?? []) touched.add(f);
    return [...touched].slice(-12);
  }, [steps]);

  return (
    <div className="flex h-screen flex-col bg-[var(--bg-0)] text-[color:var(--fg-1)]" data-testid="workbench">
      <header className="flex h-[54px] flex-none items-center gap-3 border-b border-[color:var(--bg-3)] px-4">
        <a href="/" className="text-[length:var(--text-md)] text-[color:var(--fg-3)] hover:text-[color:var(--fg-1)]">
          ← Studio
        </a>
        <span className="text-[length:var(--text-xl)] font-semibold">Agent workspace</span>
        <span className="text-[length:var(--text-sm)] text-[color:var(--fg-3)]">real sandbox · real commands · live preview</span>
        <div className="ml-auto flex items-center gap-2">
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="New workspace name" className="h-[30px] w-[200px] rounded-[var(--radius-sm)] border border-[var(--c-neutral-22)] bg-[var(--c-neutral-3)] px-2 text-[length:var(--text-md)] outline-none focus:border-[color:var(--line-3)]" />
          <button type="button" onClick={create} className="h-[30px] rounded-[var(--radius-sm)] bg-[var(--fg-1)] px-3 text-[length:var(--text-md)] font-semibold text-[var(--c-neutral-3)]">
            New workspace
          </button>
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        <aside className="w-[210px] flex-none border-r border-[color:var(--bg-3)] p-2">
          <div className="px-2 pb-2 text-[length:var(--text-sm)] uppercase tracking-[0.08em] text-[var(--c-neutral-32)]">Workspaces</div>
          {list.length === 0 && <div className="px-2 text-[length:var(--text-sm)] text-[color:var(--fg-3)]">None yet. Create one above.</div>}
          {list.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => {
                setActive(m);
                setSteps([]);
                setPreviewUrl(null);
              }}
              className={`mb-1 block w-full truncate rounded-[var(--radius-sm)] px-2 py-[7px] text-left text-[length:var(--text-md)] ${active?.id === m.id ? "bg-[var(--c-neutral-12)] text-[color:var(--fg-1)]" : "text-[color:var(--fg-2)] hover:bg-[var(--c-neutral-7)]"}`}
            >
              {m.name}
            </button>
          ))}
          {active && (
            <div className="mt-3 space-y-1 border-t border-[color:var(--bg-3)] pt-2">
              <button type="button" onClick={startServer} disabled={busy} className="w-full rounded-[var(--radius-sm)] border border-[var(--c-neutral-22)] px-2 py-[7px] text-left text-[length:var(--text-sm)] text-[color:var(--fg-2)] hover:border-[color:var(--line-2)] disabled:opacity-50">
                Start server
              </button>
              <button type="button" onClick={stop} disabled={busy} className="w-full rounded-[var(--radius-sm)] border border-[var(--c-neutral-22)] px-2 py-[7px] text-left text-[length:var(--text-sm)] text-[color:var(--fg-2)] hover:border-[color:var(--line-2)] disabled:opacity-50">
                Stop sandbox
              </button>
            </div>
          )}
          {files.length > 0 && (
            <div className="mt-3 border-t border-[color:var(--bg-3)] pt-2">
              <div className="px-2 pb-1 text-[length:var(--text-sm)] uppercase tracking-[0.08em] text-[var(--c-neutral-32)]">Files touched</div>
              {files.map((f) => (
                <div key={f} className="truncate px-2 py-[3px] text-[length:var(--text-sm)] text-[var(--c-green-1)]">
                  {f}
                </div>
              ))}
            </div>
          )}
        </aside>

        <main className="flex min-w-0 flex-1 flex-col">
          <div className="flex h-[38px] flex-none items-center gap-2 border-b border-[color:var(--bg-3)] px-3">
            <span className="text-[length:var(--text-sm)] text-[color:var(--fg-3)]">Preview</span>
            <input readOnly value={previewUrl ?? "no server yet — press Start server"} className="h-[24px] min-w-0 flex-1 rounded-[var(--radius-sm)] border border-[color:var(--bg-3)] bg-[var(--c-neutral-1)] px-2 text-[length:var(--text-sm)] text-[color:var(--fg-2)] outline-none" />
            <button type="button" onClick={() => setFrameKey((k) => k + 1)} className="h-[24px] rounded-[var(--radius-sm)] border border-[var(--c-neutral-22)] px-2 text-[length:var(--text-sm)] text-[color:var(--fg-2)]">
              Reload
            </button>
            {previewUrl && (
              <a href={previewUrl} target="_blank" rel="noreferrer" className="h-[24px] rounded-[var(--radius-sm)] border border-[var(--c-neutral-22)] px-2 text-[length:var(--text-sm)] leading-[24px] text-[color:var(--fg-2)]">
                Open
              </a>
            )}
          </div>
          <div className="min-h-0 flex-1 bg-[#111114]">
            {previewUrl ? (
              <iframe key={frameKey} src={previewUrl} title="preview" className="h-full w-full border-0 bg-white" />
            ) : (
              <div className="flex h-full items-center justify-center text-[length:var(--text-md)] text-[var(--c-neutral-32)]">The machine&apos;s own server appears here.</div>
            )}
          </div>
          <div className="flex h-[92px] flex-none flex-col border-t border-[color:var(--bg-3)] p-2">
            <div className="mb-1 text-[length:var(--text-sm)] uppercase tracking-[0.08em] text-[var(--c-neutral-32)]">Terminal</div>
            <div className="flex gap-2">
              <input
                value={cmd}
                onChange={(e) => setCmd(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") void run();
                }}
                placeholder="ls -la"
                className="h-[32px] flex-1 rounded-[var(--radius-sm)] border border-[var(--c-neutral-22)] bg-[var(--c-neutral-1)] px-2 font-mono text-[length:var(--text-md)] outline-none focus:border-[color:var(--line-3)]"
              />
              <button type="button" onClick={run} disabled={busy} className="h-[32px] rounded-[var(--radius-sm)] bg-[var(--fg-1)] px-3 text-[length:var(--text-md)] font-semibold text-[var(--c-neutral-3)] disabled:opacity-50">
                {busy ? "Running…" : "Run"}
              </button>
            </div>
          </div>
        </main>

        <section className="flex w-[430px] flex-none flex-col border-l border-[color:var(--bg-3)]">
          <div className="flex h-[38px] flex-none items-center justify-between border-b border-[color:var(--bg-3)] px-3">
            <span className="text-[length:var(--text-sm)] text-[color:var(--fg-3)]">Transcript</span>
            <span className="text-[length:var(--text-sm)] text-[var(--c-neutral-32)]">{steps.length} steps</span>
          </div>
          {err && <div className="border-b border-[#3a2222] bg-[#1d1414] px-3 py-2 text-[length:var(--text-sm)] text-[var(--c-red-7)]">{err}</div>}
          <div ref={feedRef} className="min-h-0 flex-1 overflow-auto px-3 py-2 font-mono text-[length:var(--text-sm)] leading-[1.5]">
            {steps.length === 0 && <div className="font-sans text-[length:var(--text-sm)] text-[var(--c-neutral-32)]">Nothing yet. Run a command, or connect an agent over the API.</div>}
            {steps.map((s, i) => (
              <div key={`${s.t}-${i}`} className="mb-2">
                <div className="flex items-baseline gap-2">
                  <span style={{ color: KIND_COLOR[s.kind] ?? "var(--fg-2)" }}>{s.kind}</span>
                  <span className="text-[var(--c-neutral-32)]">{new Date(s.t).toLocaleTimeString()}</span>
                  {typeof s.exitCode === "number" && <span className={s.exitCode === 0 ? "text-[var(--c-green-1)]" : "text-[var(--c-red-7)]"}>exit {s.exitCode}</span>}
                  {typeof s.ms === "number" && <span className="text-[var(--c-neutral-32)]">{s.ms} ms</span>}
                </div>
                <div className="whitespace-pre-wrap break-words text-[color:var(--fg-1)]">{s.cmd ?? s.label}</div>
                {s.out && <pre className="mt-1 max-h-[220px] overflow-auto whitespace-pre-wrap break-words rounded-[var(--radius-sm)] bg-[var(--c-neutral-1)] p-2 text-[length:var(--text-sm)] text-[var(--c-neutral-37)]">{s.out}</pre>}
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
