"use client";

import type { ForgeNode, ForgeProject } from "@/lib/ast/types";
import { Workspace } from "./Workspace";
import { AgentCrew } from "./AgentCrew";
import { ApiConnect, readConn } from "./ApiConnect";
import { useState } from "react";
import { getSessionId } from "@/lib/session";

const card = "rounded-[14px] border border-[#26262c] bg-[#161618]";
const STEPS: [string, string][] = [
  ["Create an API key", "Press Create API key below. The key is shown once, so copy it. Only its hash is stored."],
  ["Claude", "Customize, Connectors, Add custom connector. Paste the Server URL (block 1), press Connect, and when the sign-in page opens paste the Connection code (block 2)."],
  ["ChatGPT (web)", "Settings, Connectors, Developer mode, Create. Paste the Server URL (block 1), choose OAuth, then paste the Connection code (block 2) on the sign-in page."],
  ["Ask it to build", "Tell the agent: \u201cRead the SDEX Studio docs, then build me a landing page.\u201d You see every change live."],
];

export function AgentsScreen({ project, onInsert, onPull, onClose }: { project: ForgeProject; onInsert: (n: ForgeNode, l: string) => void; onPull: (ast: ForgeNode) => void; onClose: () => void }) {
  return (
    <Workspace testid="screen-agents" title="Agents" subtitle={`Connect an agent to ${project.name}`} onClose={onClose}>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-6">
          <AgentCrew project={project} onInsert={onInsert} />
          <div className={`${card} p-4`}>
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#8e8e9a]">How to connect</p>
            <ol className="mt-3 grid gap-2.5">
              {STEPS.map(([t, d], i) => (
                <li key={t} className="flex gap-3 rounded-[11px] border border-[#25252b] bg-[#1a1a1e] p-3">
                  <span className="flex h-[26px] w-[26px] flex-none items-center justify-center rounded-full border border-[#3a3a44] bg-[#222228] text-[12px] font-semibold text-[#ededf1]">{i + 1}</span>
                  <span className="min-w-0"><span className="block text-[13px] font-medium text-[#f2f2f4]">{t}</span><span className="mt-0.5 block text-[12px] leading-[1.55] text-[#9a9aa6]">{d}</span></span>
                </li>
              ))}
            </ol>
          </div>
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          <div className={`${card} p-4`}>
            <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#8e8e9a]">Connection for {project.name}</p>
            <ApiConnect project={project} onPull={onPull} />
          </div>
          <a href="/sign-in" className={`${card} flex items-center justify-between px-4 py-3 text-[13px] font-medium text-[#ededf1] hover:border-[#4a4a56]`}>Sign in (simulated)<span className="text-[#8e8e9a]">/sign-in</span></a>
          <a href="/docs" target="_blank" rel="noreferrer" className={`${card} flex items-center justify-between px-4 py-3 text-[13px] font-medium text-[#ededf1] hover:border-[#4a4a56]`}>Open the agent docs<span className="text-[#8e8e9a]">/docs</span></a>
        </div>
      </div>
    </Workspace>
  );
}

export function SettingsScreen({ project, onAgents, onClose }: { project: ForgeProject; onAgents: () => void; onClose: () => void }) {
  const [, force] = useState(0);
  const conn = typeof window !== "undefined" ? readConn(project.id) : null;
  const btn = "h-[34px] shrink-0 rounded-[9px] border border-[#2e2e36] bg-[#1c1c20] px-3.5 text-[12.5px] font-medium text-[#e6e6ec] hover:border-[#4a4a56] hover:bg-[#25252b]";
  const row = (title: string, desc: string, action: React.ReactNode) => (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#222228] px-4 py-3.5 first:border-t-0">
      <div className="min-w-0 flex-1"><div className="text-[13.5px] font-medium text-[#f2f2f4]">{title}</div><div className="mt-0.5 text-[12px] leading-[1.5] text-[#8e8e9a]">{desc}</div></div>{action}
    </div>
  );
  const sid = typeof window !== "undefined" ? getSessionId() : "";
  const clear = (...suffixes: string[]) => { try { Object.keys(window.localStorage).filter((k) => k.startsWith(`forge.${sid}.`) && suffixes.some((x) => k.includes(`.${x}`))).forEach((k) => window.localStorage.removeItem(k)); } catch { /* ignore */ } window.location.reload(); };
  return (
    <Workspace testid="screen-settings" title="Settings" subtitle="API keys, connections, agent linking and preferences" onClose={onClose}>
      <div className="grid gap-6">
        <div>
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#8e8e9a]">Agents and API</p>
          <div className={card}>
            {row("API keys", "One key per project. Created in Agents, shown once, stored hashed.", <button type="button" className={btn} onClick={onAgents}>Manage keys</button>)}
            {row("Link your agent", "Claude or ChatGPT through the MCP connector URL, or any agent with the REST API and a Bearer key.", <button type="button" className={btn} onClick={onAgents}>Open agent setup</button>)}
            {row("Connections", conn ? `${project.name} is connected (revision ${conn.rev}).` : `${project.name} has no agent connected yet.`, <button type="button" className={btn} onClick={onAgents}>{conn ? "View connection" : "Connect"}</button>)}
            {row("Agent docs", "Everything an agent needs: REST, MCP, the AST format and examples.", <a className={`${btn} inline-flex items-center`} href="/docs" target="_blank" rel="noreferrer">Open /docs</a>)}
          </div>
        </div>
        <div>
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#8e8e9a]">Preferences</p>
          <div className={card}>
            {row("Show the welcome again", "Replays the quick start and the first-swap hint.", <button type="button" className={btn} onClick={() => { clear("notice", "coach"); force((n) => n + 1); }}>Show</button>)}
            {row("Reset starting projects", "Brings back the two starting projects. Unsaved edits in them are lost.", <button type="button" className={btn} onClick={() => clear("projects")}>Reset</button>)}
          </div>
        </div>
      </div>
    </Workspace>
  );
}
