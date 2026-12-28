"use client";

import { useEffect, useState } from "react";
import { ensureWorkspace, loadWorkspace, serverRestore, serverTrash, type TrashItem, type Workspace } from "@/lib/trashStore";
import { useDirection } from "@/lib/editor/direction";

type Sec = "home" | "mine" | "trash" | "plans" | "settings";

const P: Record<string, React.ReactNode> = {
  toggle: <><rect x="3.5" y="4.5" width="17" height="15" rx="2.5" /><path d="M14.5 4.5v15" /></>,
  home: <><path d="M4 11.2 12 4l8 7.2" /><path d="M6 10v9.5h4.2v-5h3.6v5H18V10" /></>,
  mine: <><path d="M3.5 7.5A1.5 1.5 0 0 1 5 6h4l2 2.2h8A1.5 1.5 0 0 1 20.5 9.7v7.8A1.5 1.5 0 0 1 19 19H5a1.5 1.5 0 0 1-1.5-1.5Z" /></>,
  plans: <><rect x="3" y="5.5" width="18" height="13" rx="2.2" /><path d="M3 10h18M6.5 15h3.5" /></>,
  settings: <><circle cx="12" cy="12" r="3.1" /><path d="M12 3.6v2.1M12 18.3v2.1M3.6 12h2.1M18.3 12h2.1M6.1 6.1l1.5 1.5M16.4 16.4l1.5 1.5M17.9 6.1l-1.5 1.5M7.6 16.4l-1.5 1.5" /></>,
  key: <><circle cx="8" cy="15" r="3.6" /><path d="M10.6 12.4 19 4m-3 3 2.4 2.4M13.5 9.5 16 12" /></>,
  link: <><path d="M10 14a3.5 3.5 0 0 0 5 0l3-3a3.5 3.5 0 0 0-5-5l-1 1" /><path d="M14 10a3.5 3.5 0 0 0-5 0l-3 3a3.5 3.5 0 0 0 5 5l1-1" /></>,
  plug: <><path d="M9 3.5v4M15 3.5v4M6.5 7.5h11V12a5.5 5.5 0 0 1-11 0Z" /><path d="M12 17.5v3" /></>,
  agent: <><rect x="5" y="7.5" width="14" height="11" rx="3" /><path d="M12 7.5V4.5M9.5 12.5h.01M14.5 12.5h.01M9.5 15.5h5" /></>,
  trash: <><path d="M4.5 7h15M9.5 7V4.8h5V7M6.5 7l.8 12.2h9.4L17.5 7M10 11v5M14 11v5" /></>,
  chev: <path d="m9 6 6 6-6 6" />,
  close: <path d="M6 6l12 12M18 6 6 18" />,
};
const Ic = ({ n, s = 18 }: { n: string; s?: number }) => (
  <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{P[n]}</svg>
);

type Props = {
  projects: { id: string; name: string }[];
  onHome: (tab: "project" | "template") => void;
  onOpenProject: (id: string) => void;
  onPricing: () => void;
  onAgents: () => void;
  onSettings: () => void;
  trash: TrashItem[];
  onRestore: (id: string) => void;
  onServerRestored: () => void;
};

export function RightRail({ projects, onHome, onOpenProject, onPricing, onAgents, onSettings, trash, onRestore, onServerRestored }: Props) {
  const [dir, setDirection] = useDirection();
  const [open, setOpen] = useState(false);
  const [sec, setSec] = useState<Sec | null>(null);
  const [sub, setSub] = useState<string | null>("keys");
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("keydown", k);
    return () => document.removeEventListener("keydown", k);
  }, [open]);

  const [ws, setWs] = useState<Workspace | null>(null);
  const [srv, setSrv] = useState<{ id: string; name: string; deletedAt: string }[]>([]);
  const [code, setCode] = useState<string | null>(null);
  const [msg, setMsg] = useState("");
  useEffect(() => { setWs(loadWorkspace()); }, []);
  const refreshSrv = (w: Workspace | null) => { if (w) serverTrash(w).then(setSrv).catch(() => setSrv([])); };
  useEffect(() => { if (open && sec === "trash") refreshSrv(ws); }, [open, sec, ws]);
  const makeWs = async () => { try { const w = await ensureWorkspace(); setWs(w); setCode(`${w.id}.${w.key}`); setMsg(""); } catch { setMsg("Could not create the code. Try again."); } };
  const copy = async () => { if (!code) return; try { await navigator.clipboard.writeText(code); setMsg("Copied"); } catch { setMsg("Select the code and copy it"); } };
  const restoreSrv = async (id: string) => { if (ws && (await serverRestore(ws, id))) { refreshSrv(ws); onServerRestored(); } };
  const go = (s: Sec) => { setSec(s); setOpen(true); };
  // The window frame has no right rail; the account menu opens this drawer by event.
  useEffect(() => {
    const h = (e: Event) => { const s = (e as CustomEvent<Sec>).detail; if (s) { setSec(s); setOpen(true); } };
    window.addEventListener("sdex-open-menu", h);
    return () => window.removeEventListener("sdex-open-menu", h);
  }, []);
  const rail = (s: Sec, n: string, label: string) => (
    <button type="button" key={s} data-testid={`rr-${s}`} onClick={() => (open && sec === s ? setOpen(false) : go(s))} aria-label={label} title={label}
      className={`flex h-[40px] w-[40px] items-center justify-center rounded-[11px] transition ${open && sec === s ? "bg-[var(--bg-4)] text-white" : "text-[color:var(--fg-3)] hover:bg-[var(--bg-panel)] hover:text-white"}`}><Ic n={n} /></button>
  );
  const head = (s: Sec, n: string, title: string, hint: string) => (
    <button type="button" onClick={() => setSec(sec === s ? null : s)} aria-expanded={sec === s} className="flex w-full items-center gap-3 px-4 py-3 text-start hover:bg-[#1f1f23]">
      <span className="flex h-[34px] w-[34px] flex-none items-center justify-center rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-2)] text-[var(--text-primary)]"><Ic n={n} s={17} /></span>
      <span className="min-w-0 flex-1"><span className="block text-[13.5px] font-medium text-[color:var(--fg-1)]">{title}</span><span className="block truncate text-[length:var(--text-sm)] text-[color:var(--fg-3)]">{hint}</span></span>
      <span className={`text-[color:var(--fg-3)] transition-transform ${sec === s ? "rotate-90" : ""}`}><Ic n="chev" s={15} /></span>
    </button>
  );
  const btn = "mt-2.5 h-[34px] rounded-[var(--radius-md)] border border-[color:var(--line-2)] bg-[var(--bg-3)] px-3 text-[length:var(--text-md)] font-medium text-[color:var(--fg-1)] hover:border-[color:var(--line-3)] hover:bg-[var(--bg-4)]";
  const run = (f: () => void) => () => { setOpen(false); f(); };
  const subRow = (id: string, n: string, title: string, desc: string, label: string, f: () => void) => (
    <div key={id} className="rounded-[11px] border border-[color:var(--bg-4)] bg-[var(--bg-2)]">
      <button type="button" onClick={() => setSub(sub === id ? null : id)} aria-expanded={sub === id} className="flex w-full items-center gap-2.5 px-3 py-2.5 text-start">
        <span className="text-[color:var(--fg-2)]"><Ic n={n} s={16} /></span>
        <span className="flex-1 text-[length:var(--text-md)] font-medium text-[color:var(--fg-1)]">{title}</span>
        <span className={`text-[color:var(--fg-3)] transition-transform ${sub === id ? "rotate-90" : ""}`}><Ic n="chev" s={14} /></span>
      </button>
      {sub === id && <div className="px-3 pb-3"><p className="text-[length:var(--text-sm)] leading-relaxed text-[color:var(--fg-3)]">{desc}</p><button type="button" onClick={run(f)} className={btn}>{label}</button></div>}
    </div>
  );

  return (
    <>
      <nav aria-label="Account and workspace" data-testid="right-rail" className="hidden fixed inset-y-0 end-0 z-[75] flex w-[52px] flex-col items-center gap-1.5 border-s border-[color:var(--bg-4)] bg-[var(--bg-1)] py-3">
        <button type="button" data-testid="rr-toggle" onClick={() => setOpen((v) => !v)} aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} title="Menu"
          className={`mb-2 flex h-[40px] w-[40px] items-center justify-center rounded-[11px] transition ${open ? "bg-[var(--bg-4)] text-white" : "text-[color:var(--fg-2)] hover:bg-[var(--bg-panel)] hover:text-white"}`}><Ic n="toggle" /></button>
        {rail("home", "home", "Home")}
        {rail("mine", "mine", "My projects")}
        {rail("trash", "trash", "Trash")}
        {rail("plans", "plans", "Subscriptions")}
        <span className="flex-1" />
        {/* The shell's reading direction. The page being built keeps its own. */}
        <button
          type="button"
          data-testid="rr-direction"
          onClick={() => setDirection(dir === "rtl" ? "ltr" : "rtl")}
          aria-label={dir === "rtl" ? "Switch the app to left to right" : "Switch the app to right to left"}
          title={dir === "rtl" ? "RTL - click for LTR" : "LTR - click for RTL"}
          className="mb-1 flex h-[32px] w-[40px] items-center justify-center rounded-[9px] text-[length:var(--text-xs)] font-semibold text-[color:var(--fg-2)] hover:bg-[var(--bg-panel)] hover:text-white"
        >
          {dir === "rtl" ? "RTL" : "LTR"}
        </button>
        {rail("settings", "settings", "Settings")}
      </nav>
      <aside data-testid="rr-drawer" aria-hidden={!open} inert={!open}
        className={`fixed inset-y-0 end-0 z-[74] flex w-[min(360px,100vw)] flex-col border-s border-[var(--border)] bg-[var(--bg-2)] shadow-[-20px_0_50px_rgba(0,0,0,0.4)] transition-transform duration-[var(--motion-panel)] ${open ? "translate-x-0" : "translate-x-[calc(100%+60px)] rtl:-translate-x-[calc(100%+60px)]"}`}>
        <div className="flex flex-none items-center justify-between border-b border-[color:var(--bg-4)] px-4 py-3.5">
          <p className="text-[length:var(--text-xl)] font-semibold text-[color:var(--fg-1)]">Menu</p>
          <button type="button" onClick={() => setOpen(false)} aria-label="Close menu" className="flex h-[28px] w-[28px] items-center justify-center rounded-[var(--radius-md)] text-[color:var(--fg-3)] hover:bg-[var(--bg-4)] hover:text-white"><Ic n="close" s={15} /></button>
        </div>
        <div className="min-h-0 flex-1 divide-y divide-[var(--bg-raised)] overflow-y-auto">
          <section>
            {head("home", "home", "Home", "All platform projects and templates")}
            {sec === "home" && (
              <div className="px-4 pb-4 pl-[62px]"><p className="text-[length:var(--text-sm)] leading-relaxed text-[color:var(--fg-3)]">The home screen: every template, mascot, icon and font, plus your projects.</p>
                <div className="flex gap-2"><button type="button" onClick={run(() => onHome("project"))} className={btn}>Open home</button><button type="button" onClick={run(() => onHome("template"))} className={btn}>Browse templates</button></div></div>
            )}
          </section>
          <section>
            {head("mine", "mine", "My projects", `${projects.length} in this browser`)}
            {sec === "mine" && (
              <div className="grid gap-1.5 px-4 pb-4 pl-[62px]">
                {projects.length === 0 && <p className="text-[length:var(--text-sm)] leading-relaxed text-[color:var(--fg-3)]">Nothing yet. Start from a template and it shows up here.</p>}
                {projects.map((p) => (
                  <button type="button" key={p.id} onClick={run(() => onOpenProject(p.id))} className="flex items-center gap-2 rounded-[var(--radius-md)] border border-[color:var(--bg-4)] bg-[var(--bg-2)] px-3 py-2 text-start text-[length:var(--text-md)] text-[color:var(--fg-1)] hover:border-[color:var(--line-3)]"><span className="h-[6px] w-[6px] flex-none rounded-full bg-[var(--fg-3)]" /><span className="min-w-0 flex-1 truncate">{p.name}</span></button>
                ))}
              </div>
            )}
          </section>
          <section>
            {head("trash", "trash", "Trash", `${trash.length + srv.length} deleted, nothing is erased`)}
            {sec === "trash" && (
              <div data-testid="trash-list" className="grid gap-1.5 px-4 pb-4 pl-[62px]">
                {trash.length + srv.length === 0 && <p className="text-[length:var(--text-sm)] leading-relaxed text-[color:var(--fg-3)]">Empty. A deleted project shows up here and comes back with one tap.</p>}
                {trash.map((t) => (
                  <div key={t.project.id} className="flex items-center gap-2 rounded-[var(--radius-md)] border border-[color:var(--bg-4)] bg-[var(--bg-2)] px-3 py-2"><span className="min-w-0 flex-1"><span className="block truncate text-[length:var(--text-md)] text-[color:var(--fg-1)]">{t.project.name}</span><span className="block text-[length:var(--text-sm)] text-[color:var(--fg-3)]">{new Date(t.deletedAt).toLocaleString()}</span></span><button type="button" data-testid="trash-restore" onClick={() => onRestore(t.project.id)} className="h-[28px] rounded-[var(--radius-md)] border border-[color:var(--line-2)] bg-[var(--bg-3)] px-2.5 text-[length:var(--text-sm)] text-[color:var(--fg-1)] hover:bg-[var(--bg-4)]">Restore</button></div>
                ))}
                {srv.map((t) => (
                  <div key={t.id} className="flex items-center gap-2 rounded-[var(--radius-md)] border border-[color:var(--bg-4)] bg-[var(--bg-2)] px-3 py-2"><span className="min-w-0 flex-1"><span className="block truncate text-[length:var(--text-md)] text-[color:var(--fg-1)]">{t.name}</span><span className="block text-[length:var(--text-sm)] text-[color:var(--fg-3)]">Deleted by an agent, {new Date(t.deletedAt).toLocaleString()}</span></span><button type="button" data-testid="trash-restore-server" onClick={() => restoreSrv(t.id)} className="h-[28px] rounded-[var(--radius-md)] border border-[color:var(--line-2)] bg-[var(--bg-3)] px-2.5 text-[length:var(--text-sm)] text-[color:var(--fg-1)] hover:bg-[var(--bg-4)]">Restore</button></div>
                ))}
              </div>
            )}
          </section>
          <section>
            {head("plans", "plans", "Subscriptions", "Free, Pro and Business")}
            {sec === "plans" && (
              <div className="px-4 pb-4 pl-[62px]">
                {[["Free", "$0", "1 project, full editor"], ["Pro", "$8 / month", "Unlimited projects, export, API and MCP"], ["Business", "Custom", "Teams, roles, private libraries"]].map(([n, pr, d]) => (
                  <div key={n} className="mb-1.5 flex items-start justify-between gap-3 rounded-[var(--radius-md)] border border-[color:var(--bg-4)] bg-[var(--bg-2)] px-3 py-2"><div><div className="text-[length:var(--text-md)] font-medium text-[color:var(--fg-1)]">{n}</div><div className="text-[length:var(--text-sm)] text-[color:var(--fg-3)]">{d}</div></div><div className="flex-none text-[length:var(--text-md)] text-[var(--text-primary)]">{pr}</div></div>
                ))}
                <button type="button" onClick={run(onPricing)} className={btn}>See all plans</button>
              </div>
            )}
          </section>
          <section>
            {head("settings", "settings", "Settings", "API keys, connections, agent linking")}
            {sec === "settings" && (
              <div className="grid gap-2 px-4 pb-4 pl-[62px]">
                <div className="rounded-[11px] border border-[color:var(--bg-4)] bg-[var(--bg-2)] px-3 py-2.5">
                  <p className="text-[length:var(--text-md)] font-medium text-[color:var(--fg-1)]">Account connection code</p>
                  <p className="mt-1 text-[length:var(--text-sm)] leading-relaxed text-[color:var(--fg-3)]">One code that lets your agent do everything you can do in your account: open, create, edit, delete (to Trash) and restore projects. It cannot reach anyone else's account.</p>
                  {code ? (<><input readOnly value={code} data-testid="ws-code" onFocus={(e) => e.currentTarget.select()} className="mt-2 w-full rounded-[var(--radius-md)] border border-[color:var(--line-2)] bg-[#121214] px-2 py-1.5 text-[length:var(--text-sm)] text-[color:var(--fg-1)]" /><button type="button" onClick={copy} className={btn}>Copy code</button></>) : ws ? (<><p className="mt-2 text-[length:var(--text-sm)] text-[color:var(--fg-3)]">Your account code is set up in this browser.</p><button type="button" onClick={() => setCode(`${ws.id}.${ws.key}`)} className={btn}>Show code</button></>) : (<button type="button" data-testid="ws-create" onClick={makeWs} className={btn}>Create my account code</button>)}
                  {msg && <p className="mt-1.5 text-[length:var(--text-sm)] text-[color:var(--fg-3)]">{msg}</p>}
                </div>
                {subRow("keys", "key", "API keys", "Create a key for a project in the Agents tab. It is shown once and stored hashed. One key per project.", "Open API keys", onAgents)}
                {subRow("link", "agent", "Link your agent", "Claude or ChatGPT: add the MCP connector URL shown in the Agents tab. Other agents: send the key as a Bearer token to the REST API.", "Open agent setup", onAgents)}
                {subRow("conn", "plug", "Connections", "See which agent is connected to the current project and what it last changed.", "Open connections", onAgents)}
                {subRow("pref", "settings", "Preferences", "Language, theme and editor options.", "Open settings", onSettings)}
                <a href="/docs" target="_blank" rel="noreferrer" className="flex items-center gap-2 rounded-[11px] border border-[color:var(--bg-4)] bg-[var(--bg-2)] px-3 py-2.5 text-[length:var(--text-md)] font-medium text-[color:var(--fg-1)] hover:border-[color:var(--line-3)]"><Ic n="link" s={16} /><span className="flex-1">Agent docs</span><span className="text-[length:var(--text-sm)] text-[color:var(--fg-3)]">/docs</span></a>
              </div>
            )}
          </section>
        </div>
      </aside>
    </>
  );
}
