"use client";

import { useEffect, useRef, useState } from "react";
import { CAPABILITIES, NOTICE_VERSION } from "@/lib/capabilities";
import { getSessionId, projectsKey } from "@/lib/session";
import { PetIcon, STATUS_EVENT, type AgentStatus } from "./LiveAgentBadge";

const noticeKey = () => `forge.${getSessionId()}.notice.${NOTICE_VERSION}`;
const TONE: Record<string, string> = { real: "#22c55e", simulated: "#e6c36a", "display-only": "#e6c36a", "not-connected": "var(--fg-3)" };
const LABEL: Record<string, string> = { real: "Real", simulated: "Simulated", "display-only": "Display only", "not-connected": "Not connected" };

/** Top bar status: tells users and anyone watching whether an agent is connected. */
export function AgentStatusPill({ onOpen }: { onOpen: () => void }) {
  const [st, setSt] = useState<AgentStatus>({ connected: false, live: false });
  useEffect(() => {
    const on = (e: Event) => setSt((e as CustomEvent<AgentStatus>).detail);
    window.addEventListener(STATUS_EVENT, on);
    return () => window.removeEventListener(STATUS_EVENT, on);
  }, []);
  const color = st.live ? "#22c55e" : st.connected ? "#86efac" : "var(--fg-3)";
  const text = st.live ? "Live Agent working" : st.connected ? "Agent connected" : "No agent connected";
  return (
    <button type="button" onClick={onOpen} title="No AI model is connected until you add your own agent key. Click for details." data-testid="agent-status" className="flex h-[28px] items-center gap-1.5 rounded-full border border-[color:var(--line-1)] bg-[var(--bg-2)] px-2.5 text-[length:var(--text-sm)] text-[color:var(--fg-2)] hover:border-[color:var(--line-2)]">
      {st.connected || st.live ? <PetIcon state={st.live ? "work" : "idle"} /> : <span className="h-[7px] w-[7px] rounded-full" style={{ background: color }} />}
      {text}
    </button>
  );
}

function Modal({ children, onClose, wide, label }: { children: React.ReactNode; onClose?: () => void; wide?: boolean; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.focus();
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose?.(); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/70 p-6" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose?.(); }}>
      <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={label} className={`flex max-h-[88vh] w-full flex-col overflow-hidden rounded-[var(--radius-lg)] border border-[color:var(--bg-4)] bg-[var(--bg-2)] text-[color:var(--fg-1)] shadow-[0_30px_90px_rgba(0,0,0,.65)] outline-none ${wide ? "max-w-[860px]" : "max-w-[520px]"}`}>
        {children}
      </div>
    </div>
  );
}

function CapRows() {
  return (
    <div className="divide-y divide-[#25252a] rounded-[var(--radius-md)] border border-[color:var(--line-1)]">
      {CAPABILITIES.map((c) => (
        <div key={c.id} className="flex items-start gap-3 px-3 py-2">
          <span className="mt-[2px] w-[92px] flex-none text-[length:var(--text-sm)] font-semibold uppercase tracking-[0.06em]" style={{ color: TONE[c.status] }}>{LABEL[c.status]}</span>
          <p className="text-[length:var(--text-sm)] leading-[1.5] text-[color:var(--fg-2)]">{c.summary}</p>
        </div>
      ))}
    </div>
  );
}

/** First-run welcome. Accept dismisses it for good (remembered per session). */
const coachKey = () => `forge.${getSessionId()}.coach.v1`;
export function NoticeGate({ onGuide }: { onGuide: () => void }) {
  const [open, setOpen] = useState(false);
  useEffect(() => { try { if (!window.localStorage.getItem(noticeKey())) setOpen(true); } catch { setOpen(true); } }, []);
  if (!open) return null;
  const accept = () => { try { window.localStorage.setItem(noticeKey(), new Date().toISOString()); } catch { /* private mode: it shows again next load */ } setOpen(false); window.dispatchEvent(new Event("forge:welcome-done")); };
  const steps: [string, string][] = [
    ["Pick or open a project", "The home feed shows your projects and every template, mascot, element, icon and font. Click any card to open it. The SDEX Studio logo takes you back."],
    ["Click any part to edit it", "A small popup appears on the part: rename it, change its text, color and font, or move it. Move one element, or the whole group it sits in. You can also drag one element onto the other to swap them."],
    ["Save when you want to", "Nothing is saved automatically. Press Save changes (or Ctrl+S). If you leave with unsaved changes, it asks you first."],
    ["Export when you are happy", "Export gives you real React, TypeScript and Tailwind files."],
  ];
  return (
    <Modal label="Welcome to SDEX Studio">
      <div className="overflow-y-auto p-6">
        <h2 className="text-[19px] font-semibold tracking-[-0.01em]">Welcome to SDEX Studio</h2>
        <p className="mt-1.5 text-[length:var(--text-md)] leading-[1.55] text-[color:var(--fg-3)]">Build screens by dragging and swapping, with no code on screen. Here is the quick start.</p>
        <ol className="mt-4 space-y-3">
          {steps.map(([t, d], i) => (
            <li key={t} className="flex gap-3">
              <span className="mt-[1px] flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full border border-[#34343d] text-[length:var(--text-sm)] text-[color:var(--fg-2)]">{i + 1}</span>
              <span className="text-[length:var(--text-md)] leading-[1.5] text-[color:var(--fg-3)]"><b className="font-medium text-[color:var(--fg-1)]">{t}.</b> {d}</span>
            </li>
          ))}
        </ol>
        <div className="mt-6 flex items-center gap-3">
          <button type="button" onClick={accept} autoFocus className="h-9 rounded-[var(--radius-md)] bg-[var(--fg-1)] px-5 text-[length:var(--text-md)] font-semibold text-[color:var(--bg-2)] hover:bg-white">Start building</button>
          <button type="button" onClick={() => { accept(); onGuide(); }} className="h-9 rounded-[var(--radius-md)] border border-[color:var(--bg-4)] px-4 text-[length:var(--text-md)] text-[color:var(--fg-2)] hover:border-[color:var(--line-2)]">Read the full guide</button>
        </div>
      </div>
    </Modal>
  );
}

/** One small, dismissible hint shown right after the welcome. Docked in the bottom bar, never over the canvas. */
export function FirstRunCoach({ inline = false }: { inline?: boolean } = {}) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const show = () => { try { if (!window.localStorage.getItem(coachKey())) setOpen(true); } catch { /* ignore */ } };
    try { if (window.localStorage.getItem(noticeKey())) show(); } catch { /* ignore */ }
    window.addEventListener("forge:welcome-done", show);
    return () => window.removeEventListener("forge:welcome-done", show);
  }, []);
  if (!open) return null;
  const close = () => { try { window.localStorage.setItem(coachKey(), "1"); } catch { /* ignore */ } setOpen(false); };
  if (inline) {
    return (
      <span data-testid="first-run-coach" className="flex min-w-0 items-center gap-2 rounded-[var(--radius-sm)] border border-[color:var(--bg-3)] bg-[#17171a] py-1 pl-2 pr-1">
        <span className="truncate text-[length:var(--text-sm)] text-[color:var(--fg-3)]">
          <b className="font-medium text-[color:var(--fg-2)]">Try a swap:</b> drag an element onto another in the other preview.
        </span>
        <button type="button" onClick={close} className="flex-none rounded-[var(--radius-sm)] px-1.5 text-[length:var(--text-xs)] text-[color:var(--fg-3)] hover:text-[color:var(--fg-1)]">Got it</button>
      </span>
    );
  }
  return (
    <div data-testid="first-run-coach-float" className="fixed bottom-3 left-1/2 z-40 flex w-max max-w-[94vw] -translate-x-1/2 items-center gap-3 rounded-full border border-[#2a2a33] bg-[var(--bg-3)] py-1.5 pl-4 pr-1.5 shadow-[0_10px_30px_rgba(0,0,0,.5)]">
      <span className="text-[length:var(--text-sm)] text-[color:var(--fg-2)]"><b className="font-medium text-[color:var(--fg-1)]">Try a swap:</b> drag an element from the top preview onto one in the bottom preview. Click an element to edit its text.</span>
      <button type="button" onClick={close} className="h-[26px] rounded-full bg-[var(--fg-1)] px-3.5 text-[length:var(--text-sm)] font-semibold text-[color:var(--bg-2)] hover:bg-white">Got it</button>
    </div>
  );
}

const SECTIONS = ["What SDEX Studio is", "Who it is for", "Agents and models", "Real vs simulated", "How it works"] as const;

export function GuidePanel({ onClose }: { onClose: () => void }) {
  const [sec, setSec] = useState<number>(0);
  const body = useRef<HTMLDivElement>(null);
  const refs = useRef<(HTMLElement | null)[]>([]);
  const go = (i: number) => { setSec(i); refs.current[i]?.scrollIntoView({ behavior: "smooth", block: "start" }); };
  const h = "text-[length:var(--text-2xl)] font-semibold tracking-[-0.01em] text-[color:var(--fg-1)]";
  const p = "mt-2 text-[length:var(--text-md)] leading-[1.65] text-[color:var(--fg-2)]";
  const card = "rounded-[var(--radius-md)] border border-[color:var(--line-1)] bg-[var(--bg-2)] p-3.5";
  const audiences: [string, string][] = [
    ["Developers", "Compose a UI visually, then export real React, TypeScript and Tailwind files. Start from a template that already matches a product you know, change what you need, and run the result in your own repo."],
    ["Companies with agents", "Point your own agents at a project through MCP or REST. They create and update screens in the same tree your team sees, and your team can edit the result by hand."],
    ["Everyday users", "Drag, swap and edit. No code appears in the editor. Drag one element onto another to swap them, or switch to copy or move."],
    ["Restaurant owners", "Start from a restaurant template with menu, booking and gallery layouts. Replace the content, rearrange sections, and export a site your developer can host."],
    ["Designers and founders", "Try a layout in minutes, compare two versions in the stacked previews, and hand over working code instead of a mock-up."],
    ["Agencies and teams", "Keep one project per client with its own key, history and export. Hand clients a site they can run without SDEX Studio."],
  ];
  return (
    <Modal label="SDEX Studio guide" onClose={onClose} wide>
      <div className="flex items-center justify-between border-b border-[#25252a] px-6 py-3.5">
        <div>
          <h2 className="text-[17px] font-semibold tracking-[-0.01em]">SDEX Studio guide</h2>
          <p className="text-[length:var(--text-sm)] text-[color:var(--fg-3)]">What it is, who it is for, and what is real today.</p>
        </div>
        <button type="button" onClick={onClose} aria-label="Close guide" className="h-8 rounded-[var(--radius-sm)] border border-[color:var(--bg-4)] px-3 text-[length:var(--text-sm)] text-[color:var(--fg-2)] hover:border-[color:var(--line-2)]">Close</button>
      </div>
      <div className="flex min-h-0 flex-1">
        <nav aria-label="Guide sections" className="w-[190px] flex-none border-r border-[#25252a] p-3">
          {SECTIONS.map((s, i) => (
            <button type="button" key={s} onClick={() => go(i)} className={`mb-0.5 block w-full rounded-[var(--radius-sm)] px-2.5 py-1.5 text-left text-[length:var(--text-sm)] ${sec === i ? "bg-[#25252a] text-[color:var(--fg-1)]" : "text-[color:var(--fg-3)] hover:text-[color:var(--fg-1)]"}`}>{i + 1}. {s}</button>
          ))}
        </nav>
        <div ref={body} className="min-w-0 flex-1 space-y-9 overflow-y-auto px-7 py-6">
          <section ref={(el) => { refs.current[0] = el; }}>
            <h3 className={h}>What SDEX Studio is</h3>
            <p className={p}>SDEX Studio is an agent-first visual UI builder. You build interfaces by dragging, swapping and editing real elements. Behind the canvas is a plain JSON tree, so people and AI agents work on the same thing, and every project exports as real React, TypeScript and Tailwind code.</p>
            <div className="mt-3 grid grid-cols-2 gap-2.5">
              {[["Visual first", "Compose without writing code. Code appears only when you export."], ["One tree for people and agents", "The editor, the REST API and MCP all read and write the same project."], ["Real exports", "Multi-screen projects export as Next.js apps with real routes and links."], ["Fast starts", "60 templates recreate the look of real products, ready to edit."]].map(([t, d]) => (
                <div key={t} className={card}><div className="text-[length:var(--text-md)] font-semibold text-[color:var(--fg-1)]">{t}</div><p className="mt-1 text-[length:var(--text-sm)] leading-[1.5] text-[color:var(--fg-3)]">{d}</p></div>
              ))}
            </div>
            <p className={p}>The value: you skip the blank page and the hand-off. A layout that takes a day to rebuild in code takes minutes here, and an agent can do the repetitive parts while you direct.</p>
          </section>

          <section ref={(el) => { refs.current[1] = el; }}>
            <h3 className={h}>Who it is for</h3>
            <div className="mt-3 grid grid-cols-2 gap-2.5">
              {audiences.map(([t, d]) => (<div key={t} className={card}><div className="text-[length:var(--text-md)] font-semibold text-[color:var(--fg-1)]">{t}</div><p className="mt-1 text-[length:var(--text-sm)] leading-[1.5] text-[color:var(--fg-3)]">{d}</p></div>))}
            </div>
          </section>

          <section ref={(el) => { refs.current[2] = el; }}>
            <h3 className={h}>Agents and models are welcome</h3>
            <p className={p}>SDEX Studio is built to work with agents and models, including yours. Open a project, choose <b className="text-[color:var(--fg-1)]">API + MCP</b> and create a key. Each key belongs to one project, is stored only as a hash, and is shown once. Connect any agent or model that speaks MCP or REST with that key.</p>
            <ul className={`${p} list-disc space-y-1 pl-5`}>
              <li>MCP at <code className="rounded bg-[var(--bg-3)] px-1 text-[color:var(--fg-2)]">/api/mcp?project=ID</code>. Tools: describe_capabilities, list_components, get_project, add_node, update_node, remove_node, replace_project, export_code.</li>
              <li>REST under <code className="rounded bg-[var(--bg-3)] px-1 text-[color:var(--fg-2)]">/api/v1</code>, including a public <code className="rounded bg-[var(--bg-3)] px-1 text-[color:var(--fg-2)]">/api/v1/capabilities</code> that tells an agent what is real and what is simulated before it starts.</li>
              <li>While an agent writes, a green <b className="text-[#bbf7d0]">Live Agent</b> badge appears on the element it is working on, follows it, and disappears when the agent is idle.</li>
              <li>SDEX Studio does not ship a model. The status chip in the top bar reads <i>No agent connected</i> until you connect your own.</li>
            </ul>
          </section>

          <section ref={(el) => { refs.current[3] = el; }}>
            <h3 className={h}>What is real, and what is simulated</h3>
            <p className={`${p} mb-3`}>Plain list, so you know what you are looking at. The same list is served to agents.</p>
            <CapRows />
          </section>

          <section ref={(el) => { refs.current[4] = el; }}>
            <h3 className={h}>How it works</h3>
            <ul className={`${p} list-disc space-y-1.5 pl-5`}>
              <li><b className="text-[color:var(--fg-1)]">Sessions.</b> Each browser session has its own projects, stored in that browser. Another visitor never sees yours. API projects live on this server under their own key.</li>
              <li><b className="text-[color:var(--fg-1)]">Editing.</b> Select to edit in the right panel. Drag an element onto another to swap by default; copy and move are available. Two stacked previews let you drag between projects.</li>
              <li><b className="text-[color:var(--fg-1)]">Export.</b> Open Export for React, TypeScript and Tailwind files. Projects with several screens export as a Next.js app with real routes.</li>
              <li><b className="text-[color:var(--fg-1)]">Characters.</b> Add a 3D character, drag to rotate it 360 degrees, change its type, expression, colors and animation.</li>
              <li><b className="text-[color:var(--fg-1)]">Live Agent badge.</b> A pulsing green marker shows where an API or MCP agent is writing right now.</li>
            </ul>
          </section>
        </div>
      </div>
    </Modal>
  );
}

/** Small, real settings: replay the welcome, or reset the starting projects. */
export function SettingsPanel({ onClose }: { onClose: () => void }) {
  const row = "flex items-center justify-between gap-4 rounded-[var(--radius-md)] border border-[color:var(--line-1)] bg-[var(--bg-2)] p-3.5";
  const btn = "h-[30px] shrink-0 rounded-[var(--radius-sm)] border border-[#2a2a33] px-3 text-[length:var(--text-sm)] text-[color:var(--fg-2)] hover:border-[color:var(--line-2)]";
  return (
    <Modal label="Settings" onClose={onClose}>
      <div className="p-6">
        <div className="flex items-center justify-between"><h2 className="text-[17px] font-semibold tracking-[-0.01em]">Settings</h2><button type="button" onClick={onClose} className={btn}>Close</button></div>
        <div className="mt-4 space-y-2.5">
          <div className={row}><div><div className="text-[length:var(--text-md)] font-medium text-[color:var(--fg-1)]">Show the welcome again</div><div className="mt-0.5 text-[length:var(--text-sm)] text-[color:var(--fg-3)]">Replays the quick start and the first-swap hint.</div></div>
            <button type="button" className={btn} onClick={() => { try { window.localStorage.removeItem(noticeKey()); window.localStorage.removeItem(coachKey()); } catch { /* ignore */ } window.location.reload(); }}>Show</button></div>
          <div className={row}><div><div className="text-[length:var(--text-md)] font-medium text-[color:var(--fg-1)]">Reset starting projects</div><div className="mt-0.5 text-[length:var(--text-sm)] text-[color:var(--fg-3)]">Brings back the two starting projects. Your unsaved edits in this browser are removed.</div></div>
            <button type="button" className={btn} onClick={() => { try { window.localStorage.removeItem(projectsKey()); } catch { /* ignore */ } window.location.reload(); }}>Reset</button></div>
        </div>
      </div>
    </Modal>
  );
}
