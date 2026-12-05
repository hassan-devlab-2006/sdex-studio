"use client";

import { useEffect, useState } from "react";
import type { ForgeNode, ForgeProject } from "@/lib/ast/types";
import { PACKS, packNode } from "@/lib/ast/mascotPacks";
import { getSessionId } from "@/lib/session";
import { ACTIVITY_EVENT, STATUS_EVENT } from "./LiveAgentBadge";

export type CrewMember = { id: string; name: string; kind: "claude" | "chatgpt" | "other"; mascot: string; mood: "friendly" | "precise" | "playful" | "calm" };
const CREW_EVENT = "forge:crew";
const key = (pid: string) => `forge.${getSessionId()}.crew.${pid}`;
export function readCrew(pid: string): CrewMember[] {
  try { return JSON.parse(window.localStorage.getItem(key(pid)) ?? "[]"); } catch { return []; }
}
function saveCrew(pid: string, list: CrewMember[]) {
  window.localStorage.setItem(key(pid), JSON.stringify(list));
  window.dispatchEvent(new CustomEvent(CREW_EVENT));
}
export function useCrew(pid: string) {
  const [crew, setCrew] = useState<CrewMember[]>([]);
  useEffect(() => {
    const read = () => setCrew(readCrew(pid));
    read();
    window.addEventListener(CREW_EVENT, read);
    return () => window.removeEventListener(CREW_EVENT, read);
  }, [pid]);
  return crew;
}

const MOODS: Record<CrewMember["mood"], { label: string; idle: string }> = {
  friendly: { label: "Friendly", idle: "Hi! Ready when you are." },
  precise: { label: "Precise", idle: "Standing by." },
  playful: { label: "Playful", idle: "Let's build something fun!" },
  calm: { label: "Calm", idle: "Take your time." },
};
const QUICK: Omit<CrewMember, "id">[] = [
  { name: "Claude", kind: "claude", mascot: "dotty-sunrise", mood: "friendly" },
  { name: "ChatGPT", kind: "chatgpt", mascot: "pinchy-lagoon", mood: "precise" },
  { name: "My agent", kind: "other", mascot: "bun-mint", mood: "playful" },
];
const src = (id: string) => `/mascots/${id}.png`;

const KIND_TAG: Record<CrewMember["kind"], string> = { claude: "Anthropic", chatgpt: "OpenAI", other: "Any agent" };

function CrewCard({ c, active, onPick }: { c: CrewMember; active: boolean; onPick: () => void }) {
  const [act, setAct] = useState(false);
  const [line, setLine] = useState(false);
  return (
    <button type="button" onClick={() => { onPick(); setAct(true); setLine(true); setTimeout(() => setAct(false), 800); setTimeout(() => setLine(false), 2600); }} data-testid="crew-card"
      className={`group relative flex flex-col items-center rounded-[var(--radius-lg)] border px-3 pb-3 pt-4 text-center transition ${active ? "border-[var(--text-secondary)] bg-[#1d1d22]" : "border-[color:var(--bg-4)] bg-[var(--bg-2)] hover:border-[#44444e]"}`}>
      <span className="absolute left-2.5 top-2.5 rounded-full border border-[color:var(--line-1)] px-2 py-[1px] text-[9.5px] uppercase tracking-[0.08em] text-[color:var(--fg-3)]">{KIND_TAG[c.kind]}</span>
      <span className={`mt-3 flex h-[88px] w-[88px] items-end justify-center rounded-[18px] bg-[var(--bg-3)] transition group-hover:bg-[var(--bg-4)]`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src(c.mascot)} alt="" draggable={false} className="forge-keep h-[80px] w-[80px] object-contain" style={{ animation: act ? "crewHop .45s ease-in-out 2" : "crewBob 2.8s ease-in-out infinite", transformOrigin: "50% 90%" }} />
      </span>
      <span className="mt-2.5 text-[13.5px] font-semibold text-[color:var(--fg-1)]">{c.name}</span>
      <span className="mt-0.5 text-[length:var(--text-sm)] text-[color:var(--fg-3)]">{MOODS[c.mood].label}</span>
      <span className="mt-2 min-h-[30px] rounded-[var(--radius-md)] bg-[var(--bg-raised)] px-2.5 py-1.5 text-[length:var(--text-sm)] leading-[1.35] text-[color:var(--fg-2)] transition" style={{ opacity: line || active ? 1 : 0.55 }}>{MOODS[c.mood].idle}</span>
    </button>
  );
}

/** The Agents workspace: every connected agent gets its own character and personality. */
export function AgentCrew({ project, onInsert }: { project: ForgeProject; onInsert: (node: ForgeNode, label: string) => void }) {
  const crew = useCrew(project.id);
  const [sel, setSel] = useState<string | null>(null);
  const add = (m: Omit<CrewMember, "id">) => { const id = `ag_${Date.now().toString(36)}`; saveCrew(project.id, [...crew, { ...m, id }]); setSel(id); };
  const patch = (id: string, p: Partial<CrewMember>) => saveCrew(project.id, crew.map((c) => (c.id === id ? { ...c, ...p } : c)));
  const cur = crew.find((c) => c.id === sel) ?? null;
  const lab = "text-[length:var(--text-sm)] font-semibold uppercase tracking-[0.12em] text-[color:var(--fg-3)]";
  return (
    <div data-testid="agent-crew" className="rounded-[var(--radius-lg)] border border-[color:var(--bg-4)] bg-[var(--bg-1)] p-4">
      <style>{`@keyframes crewBob{0%,100%{transform:translateY(0)}50%{transform:translateY(-4px)}}@keyframes crewHop{0%,100%{transform:translateY(0) scale(1.04,.94)}45%{transform:translateY(-14px) scale(.96,1.05)}}`}</style>
      <p className={lab}>Your agents and their characters</p>
      <p className="mt-1.5 text-[length:var(--text-sm)] leading-[1.55] text-[color:var(--fg-3)]">Each agent has its own character and personality. It sits at the bottom of the editor, hops while the agent is building, and can be dropped into a page.</p>
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {crew.map((c) => <CrewCard key={c.id} c={c} active={sel === c.id} onPick={() => setSel(c.id)} />)}
        {QUICK.filter((q) => !crew.some((c) => c.kind === q.kind && q.kind !== "other")).map((q) => (
          <button type="button" key={q.name} onClick={() => add(q)} data-testid="crew-add" className="flex min-h-[176px] flex-col items-center justify-center gap-2 rounded-[var(--radius-lg)] border border-dashed border-[#32323b] px-3 py-4 text-[length:var(--text-sm)] text-[color:var(--fg-2)] hover:border-[color:var(--fg-4)] hover:text-white">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src(q.mascot)} alt="" draggable={false} className="forge-keep h-[48px] w-[48px] object-contain opacity-80" />
            <span className="font-medium">Add {q.name}</span><span className="text-[length:var(--text-sm)] text-[color:var(--fg-3)]">{MOODS[q.mood].label}</span>
          </button>
        ))}
      </div>
      {cur && (
        <div className="mt-4 flex flex-col gap-3 border-t border-[color:var(--bg-4)] pt-4">
          <div className="flex flex-wrap items-center gap-2">
            <input value={cur.name} onChange={(e) => patch(cur.id, { name: e.target.value.slice(0, 24) })} aria-label="Agent name" className="h-[34px] min-w-[140px] flex-1 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-2)] px-3 text-[length:var(--text-md)] text-white outline-none focus:border-[color:var(--line-3)]" />
            <select value={cur.mood} onChange={(e) => patch(cur.id, { mood: e.target.value as CrewMember["mood"] })} aria-label="Personality" className="h-[34px] rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-2)] px-2.5 text-[length:var(--text-md)] text-white">
              {Object.entries(MOODS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </select>
            <button type="button" onClick={() => { saveCrew(project.id, crew.filter((c) => c.id !== cur.id)); setSel(null); }} className="h-[34px] rounded-[var(--radius-md)] border border-[#3a2226] px-3 text-[length:var(--text-md)] text-[#e58a94] hover:bg-[#2a1a1d]">Remove</button>
          </div>
          <p className={lab}>Pick a character</p>
          <div className="grid grid-cols-6 gap-2 sm:grid-cols-9">
            {PACKS.map((pk) => (
              // eslint-disable-next-line @next/next/no-img-element
              <button type="button" key={pk.id} title={pk.name} onClick={() => patch(cur.id, { mascot: pk.id })} className={`overflow-hidden rounded-[var(--radius-md)] border bg-[var(--bg-3)] ${cur.mascot === pk.id ? "border-[color:var(--fg-1)]" : "border-[color:var(--line-1)] hover:border-[color:var(--line-3)]"}`}><img src={src(pk.id)} alt={pk.name} draggable={false} className="forge-keep block aspect-square w-full object-contain" /></button>
            ))}
          </div>
          <button type="button" onClick={() => { const pk = PACKS.find((p) => p.id === cur.mascot); if (pk) { const n = packNode(pk); onInsert({ ...n, name: cur.name }, cur.name); } }} className="h-[36px] rounded-[var(--radius-md)] border border-[color:var(--line-2)] bg-[var(--fg-1)] text-[length:var(--text-md)] font-semibold text-[color:var(--bg-0)] hover:bg-white">Add {cur.name} to the page as a 3D character</button>
        </div>
      )}
    </div>
  );
}

/** The crew standing above the workspace. Hops and speaks when an agent writes to the project. */
export function CrewBar({ projectId }: { projectId: string }) {
  const crew = useCrew(projectId);
  const [live, setLive] = useState(false);
  const [verb, setVerb] = useState("");
  useEffect(() => {
    const s = (e: Event) => setLive(!!(e as CustomEvent<{ live: boolean }>).detail?.live);
    const a = (e: Event) => { const d = (e as CustomEvent<{ action: string } | null>).detail; setVerb(d ? (d.action === "add" ? "adding a piece" : d.action === "remove" ? "removing a piece" : d.action === "replace" ? "rebuilding the page" : "editing") : ""); };
    window.addEventListener(STATUS_EVENT, s); window.addEventListener(ACTIVITY_EVENT, a);
    return () => { window.removeEventListener(STATUS_EVENT, s); window.removeEventListener(ACTIVITY_EVENT, a); };
  }, []);
  if (!crew.length) return null;
  return (
    <div data-testid="crew-bar" className="pointer-events-none fixed bottom-[52px] left-[350px] z-[45] flex max-w-[60vw] flex-wrap items-center gap-2">
      <style>{`@keyframes crewBob{0%,100%{transform:translateY(0)}50%{transform:translateY(-3px)}}@keyframes crewHop{0%,100%{transform:translateY(0)}40%{transform:translateY(-7px)}}`}</style>
      {crew.map((c, i) => (
        <div key={c.id} className="flex items-center gap-1.5 rounded-full border border-[var(--bg-hover)] bg-[var(--bg-panel)] py-[3px] pe-3 ps-[3px]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src(c.mascot)} alt={c.name} draggable={false} className="forge-keep h-[38px] w-[38px] rounded-full bg-[#282830] object-contain" style={{ animation: `${live ? "crewHop .6s" : "crewBob 2.6s"} ease-in-out ${i * 0.3}s infinite` }} />
          <span className="flex flex-col leading-tight"><span className="text-[length:var(--text-sm)] font-medium text-[color:var(--fg-1)]">{c.name}</span><span className="max-w-[120px] truncate text-[9.5px] text-[#8fb8e8]">{live ? `${verb || "building"}…` : MOODS[c.mood].idle}</span></span>
        </div>
      ))}
    </div>
  );
}
