"use client";

import { useEffect, useRef, useState } from "react";
import type { ForgeNode, ForgeProject } from "@/lib/ast/types";
import { getSessionId } from "@/lib/session";
import { themeOf } from "@/lib/ast/theme";
import { claimSession } from "@/lib/persist";
import { ACTIVITY_EVENT, STATUS_EVENT } from "./LiveAgentBadge";

type Conn = { id: string; rev: number; syncToken: string };
const connKey = (pid: string) => `forge.${getSessionId()}.api.${pid}`;
const accountKey = () => `forge.${getSessionId()}.api.account`;
const readAccount = (): { id: string; key: string } | null => {
  try { return JSON.parse(window.localStorage.getItem(accountKey()) ?? "null"); } catch { return null; }
};
export const readConn = (pid: string): Conn | null => {
  try { return JSON.parse(window.localStorage.getItem(connKey(pid)) ?? "null"); } catch { return null; }
};

function CopyBlock({ label, value }: { label: string; value: string }) {
  const [ok, setOk] = useState(false);
  async function copy() {
    try { await navigator.clipboard.writeText(value); }
    catch {
      const t = document.createElement("textarea");
      t.value = value; t.style.position = "fixed"; t.style.opacity = "0";
      document.body.appendChild(t); t.select(); try { document.execCommand("copy"); } catch { /* ignore */ }
      t.remove();
    }
    setOk(true); window.setTimeout(() => setOk(false), 1600);
  }
  return (
    <div className="rounded-[var(--radius-sm)] border border-[color:var(--line-1)] bg-[var(--bg-app)]" data-testid="copy-block">
      <div className="flex items-center justify-between border-b border-[color:var(--line-1)] px-2 py-1">
        <span className="text-[length:var(--text-xs)] font-semibold text-[#d8d8de]">{label}</span>
        <button type="button" onClick={() => void copy()} className={`h-[24px] min-w-[64px] rounded-[var(--radius-sm)] border px-2 text-[length:var(--text-sm)] font-semibold ${ok ? "border-[#3d7a52] text-[var(--success)]" : "border-[color:var(--line-2)] text-[color:var(--fg-1)] hover:bg-[var(--bg-2)]"}`}>{ok ? "Copied" : "Copy"}</button>
      </div>
      <code style={{ userSelect: "all", WebkitUserSelect: "all", touchAction: "pan-x", overscrollBehavior: "contain" }} className="block overflow-x-auto whitespace-pre p-2 text-[length:var(--text-xs)] text-[color:var(--fg-2)]">{value}</code>
    </div>
  );
}

export function ApiConnect({ project, onPull }: { project: ForgeProject; onPull: (ast: ForgeNode) => void }) {
  const [conn, setConn] = useState<Conn | null>(() => readConn(project.id));
  const [key, setKey] = useState<string | null>(null);
  const [msg, setMsg] = useState("");
  const [auto, setAuto] = useState(true);
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const latest = useRef(project);
  latest.current = project;
  const lastPushed = useRef<string>("");
  const [shared, setShared] = useState<null | { ok: boolean; text: string }>(null);
  const claimed = useRef(false);
  // Once this project's key exists, it also owns this editor's session, so the agent sees the same work.
  useEffect(() => {
    const c = conn;
    if (!c || claimed.current) return;
    claimed.current = true;
    void (async () => {
      const r = await claimSession(c.id, c.syncToken);
      setShared(r.ok ? { ok: true, text: "The agent can read and write the work in this editor." } : { ok: false, text: `This editor is not shared with the agent yet: ${r.error ?? "the claim did not complete"}` });
    })();
  }, [conn]);

  async function connect() {
    const acct = readAccount();
    const r = await fetch("/api/v1/projects", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: project.name, ast: project.ast, theme: themeOf(project), ...(acct ? { workspaceId: acct.id, workspaceKey: acct.key } : {}) }),
    });
    const j = await r.json();
    if (!r.ok) { setMsg(j.error ?? "Could not connect"); return; }
    if (j.account?.id && j.account?.key) window.localStorage.setItem(accountKey(), JSON.stringify(j.account));
    const c = { id: j.id as string, rev: j.rev, syncToken: j.syncToken };
    window.localStorage.setItem(connKey(project.id), JSON.stringify(c));
    lastPushed.current = JSON.stringify(project.ast);
    setConn(c);
    setKey(j.key);
  }
  async function disconnect() {
    if (conn) await fetch(`/api/v1/projects/${conn.id}`, { method: "DELETE", headers: { authorization: `Bearer ${conn.syncToken}` } });
    window.localStorage.removeItem(connKey(project.id));
    setConn(null); setKey(null); setMsg("Disconnected. The key no longer works.");
  }
  async function sync() {
    const c = readConn(project.id);
    if (!c) return;
    const h = { authorization: `Bearer ${c.syncToken}`, "content-type": "application/json" };
    const r = await fetch(`/api/v1/projects/${c.id}`, { headers: h });
    if (!r.ok) return;
    const remote = await r.json();
    const mine = JSON.stringify(latest.current.ast);
    if (remote.rev > c.rev) {
      const next = { ...c, rev: remote.rev };
      window.localStorage.setItem(connKey(project.id), JSON.stringify(next));
      lastPushed.current = JSON.stringify(remote.ast);
      setConn(next);
      onPull(remote.ast);
      setMsg(`Pulled changes from the API (rev ${remote.rev})`);
    } else if (mine !== lastPushed.current) {
      const p = await fetch(`/api/v1/projects/${c.id}`, { method: "PUT", headers: h, body: JSON.stringify({ ast: latest.current.ast }) });
      if (p.ok) {
        const j = await p.json();
        const next = { ...c, rev: j.rev };
        window.localStorage.setItem(connKey(project.id), JSON.stringify(next));
        lastPushed.current = mine;
        setConn(next);
        setMsg(`Pushed your edits (rev ${j.rev})`);
      }
    }
  }
  const btn = "h-[20px] rounded-[var(--radius-sm)] border border-[color:var(--bg-3)] px-2 text-[length:var(--text-xs)] text-[color:var(--fg-2)] hover:text-[color:var(--fg-1)]";
  const code = "block overflow-x-auto whitespace-pre rounded-[var(--radius-sm)] border border-[color:var(--line-1)] bg-[var(--bg-app)] p-1.5 text-[length:var(--text-xs)] text-[color:var(--fg-2)]";
  return (
    <div className="border-t border-[color:var(--line-1)] px-2.5 py-2" data-testid="api-connect">
      <div className="flex items-center gap-1.5">
        <span className="text-[length:var(--text-xs)] font-semibold tracking-[0.08em] text-[color:var(--fg-3)]">Connect an agent</span>
        {conn ? <span className="text-[length:var(--text-xs)] text-[var(--success)]">connected · rev {conn.rev}</span> : <span className="text-[length:var(--text-xs)] text-[color:var(--fg-3)]">not connected</span>}
        <span className="ml-auto flex gap-1">
          {!conn && <button type="button" className={btn} onClick={connect}>Create API key</button>}
          {conn && <button type="button" className={btn} onClick={() => setAuto(!auto)}>{auto ? "Auto-sync on" : "Auto-sync off"}</button>}
          {conn && <button type="button" className={btn} onClick={() => void sync()}>Sync now</button>}
          {conn && <button type="button" className={btn} onClick={disconnect}>Revoke</button>}
        </span>
      </div>
      {key && (
        <div className="mt-1.5 space-y-2">
          <p className="text-[length:var(--text-xs)] text-[var(--c-amber-5)]">Copy this key now. It is shown once, and only its hash is kept on the server.</p>
          <CopyBlock label="1. Server URL (for OAuth sign-in)" value={`${origin}/api/mcp`} />
          <CopyBlock label="2. Connection code (paste on the sign-in page)" value={`${conn?.id}.${key}`} />
          <p className="text-[length:var(--text-xs)] text-[color:var(--fg-3)]">Other clients that cannot sign in: use the direct URL or the API key.</p>
          <CopyBlock label="3. Direct URL with this project (no sign-in needed)" value={`${origin}/api/mcp?project=${conn?.id}&key=${key}`} />
          <CopyBlock label="4. API key" value={key} />
          <CopyBlock label="5. MCP config (Claude Code, Cursor)" value={`{ "mcpServers": { "sdex-studio": {\n  "url": "${origin}/api/mcp?project=${conn?.id}",\n  "headers": { "Authorization": "Bearer ${key}" } } } }`} />
        </div>
      )}
      {conn && !key && <p className="mt-1 text-[length:var(--text-xs)] text-[color:var(--fg-3)]">Your key was shown once when you created it. Revoke and create a new one if you lost it.</p>}
      {shared && <p data-testid="editor-share" data-ok={shared.ok ? "1" : "0"} className={`mt-1 text-[length:var(--text-xs)] ${shared.ok ? "text-[var(--success)]" : "text-[color:var(--fg-3)]"}`}>{shared.text}</p>}
      {msg && <p className="mt-1 text-[length:var(--text-xs)] text-[color:var(--fg-3)]">{msg}</p>}
    </div>
  );
}

/**
 * Always mounted (not tied to the Projects panel). Every second it asks the server whether an agent wrote
 * to a connected project; on a new revision it pulls it into the editor and shows the Live Agent badge.
 * Local edits are pushed back every few seconds.
 */
export function AgentSync({ projects, onPull }: { projects: ForgeProject[]; onPull: (id: string, ast: ForgeNode, name?: string) => void }) {
  const latest = useRef(projects);
  latest.current = projects;
  const pushed = useRef<Record<string, string>>({});
  const live = useRef(false);
  const tick = useRef(0);
  useEffect(() => {
    let stop = false;
    const run = async () => {
      tick.current += 1;
      let anyConn = false, anyLive = false;
      for (const proj of latest.current) {
        const c = readConn(proj.id);
        if (!c) continue;
        anyConn = true;
        const h = { authorization: `Bearer ${c.syncToken}`, "content-type": "application/json" };
        try {
          const ra = await fetch(`/api/v1/projects/${c.id}/activity`, { headers: h, cache: "no-store" });
          if (!ra.ok || stop) continue;
          const a = await ra.json();
          if (a.active) { anyLive = true; window.dispatchEvent(new CustomEvent(ACTIVITY_EVENT, { detail: { nodeId: a.nodeId, action: a.action } })); }
          if (a.rev > c.rev) {
            const rp = await fetch(`/api/v1/projects/${c.id}`, { headers: h, cache: "no-store" });
            if (rp.ok) {
              const remote = await rp.json();
              window.localStorage.setItem(connKey(proj.id), JSON.stringify({ ...c, rev: remote.rev }));
              pushed.current[proj.id] = JSON.stringify(remote.ast);
              onPull(proj.id, remote.ast, typeof remote.name === "string" ? remote.name : undefined);
            }
          } else if (tick.current % 3 === 0) {
            const mine = JSON.stringify(proj.ast);
            if (pushed.current[proj.id] === undefined) pushed.current[proj.id] = mine;
            else if (mine !== pushed.current[proj.id]) {
              const rp = await fetch(`/api/v1/projects/${c.id}`, { method: "PUT", headers: h, body: JSON.stringify({ ast: proj.ast }) });
              if (rp.ok) { const j = await rp.json(); window.localStorage.setItem(connKey(proj.id), JSON.stringify({ ...c, rev: j.rev })); pushed.current[proj.id] = mine; }
            }
          }
        } catch { /* offline: next tick */ }
      }
      if (!anyLive) window.dispatchEvent(new CustomEvent(ACTIVITY_EVENT, { detail: null }));
      if (!stop) window.dispatchEvent(new CustomEvent(STATUS_EVENT, { detail: { connected: anyConn, live: anyLive } }));
      live.current = anyLive;
    };
    const t = setInterval(() => { void run(); }, 1000);
    return () => { stop = true; clearInterval(t); };
  }, [onPull]);
  return null;
}
