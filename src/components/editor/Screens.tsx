"use client";

import type { ForgeNode, ForgeProject } from "@/lib/ast/types";
import { Workspace } from "./Workspace";
import { AgentCrew } from "./AgentCrew";
import { ApiConnect, readConn } from "./ApiConnect";
import { useState } from "react";
import { getSessionId } from "@/lib/session";
import { PackManager } from "./PackManager";

const card = "rounded-[var(--radius-lg)] border border-[color:var(--bg-4)] bg-[var(--bg-1)]";
const STEPS: [string, string][] = [
  ["Create an API key", "Press Create API key below. The key is shown once, so copy it. Only its hash is stored."],
  ["Claude Code or Cursor", "The shortest path, and the one that always works. Copy the MCP config (block 5) into .mcp.json (Claude Code) or mcp.json (Cursor). It carries the server URL with this project in it and your key in a header. For the command line: claude mcp add --transport http sdex \u201c<the direct URL from block 3>\u201d --header \u201cAuthorization: Bearer <the key from block 4>\u201d. A bare server URL with no ?project= will be refused, so use the full URL."],
  ["Claude web or desktop", "Customize, Connectors, + Add, Add custom connector. Two ways that both work: paste the Direct URL (block 3) and press Continue, then on Sign-in method pick API key, paste the key from block 4, Send as Authorization: Bearer, and Add. Or paste the Server URL (block 1), pick OAuth on Sign-in method, choose Automatic registration (DCR) as how Claude identifies itself, press Connect, and paste the Connection code (block 2) on the page that opens."],
  ["ChatGPT (web)", "Only for ChatGPT Business and Enterprise workspaces, where an admin creates the connection (personal plans are beta and may not show it). Settings, Connectors, Create: paste the Server URL (block 1), choose OAuth, then paste the Connection code (block 2) on the sign-in page."],
  ["Ask it to build", "Tell the agent: \u201cRead the SDEX Studio docs, then build me a landing page.\u201d You see every change live."],
];

export function AgentsScreen({ project, onInsert, onPull, onClose }: { project: ForgeProject; onInsert: (n: ForgeNode, l: string) => void; onPull: (ast: ForgeNode) => void; onClose: () => void }) {
  return (
    <Workspace testid="screen-agents" title="Agents" subtitle={`Connect an agent to ${project.name}`} onClose={onClose}>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-6">
          <AgentCrew project={project} onInsert={onInsert} />
          <div className={`${card} p-4`}>
            <p className="text-[length:var(--text-sm)] font-semibold text-[color:var(--fg-3)]">How to connect</p>
            <ol className="mt-3 grid gap-2.5">
              {STEPS.map(([t, d], i) => (
                <li key={t} className="flex gap-3 rounded-[11px] border border-[var(--bg-raised)] bg-[#1a1a1e] p-3">
                  <span className="flex h-[26px] w-[26px] flex-none items-center justify-center rounded-full border border-[color:var(--line-2)] bg-[var(--bg-raised)] text-[length:var(--text-sm)] font-semibold text-[color:var(--fg-1)]">{i + 1}</span>
                  <span className="min-w-0"><span className="block text-[length:var(--text-md)] font-medium text-[color:var(--fg-1)]">{t}</span><span className="mt-0.5 block text-[length:var(--text-sm)] leading-[1.55] text-[color:var(--fg-3)]">{d}</span></span>
                </li>
              ))}
            </ol>
          </div>
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          <div className={`${card} p-4`}>
            <p className="mb-3 text-[length:var(--text-sm)] font-semibold text-[color:var(--fg-3)]">Connection for {project.name}</p>
            <ApiConnect project={project} onPull={onPull} />
          </div>
          <a href="/sign-in" className={`${card} flex items-center justify-between px-4 py-3 text-[length:var(--text-md)] font-medium text-[color:var(--fg-1)] hover:border-[color:var(--line-3)]`}>Sign in (simulated)<span className="text-[color:var(--fg-3)]">/sign-in</span></a>
          <a href="/docs" target="_blank" rel="noreferrer" className={`${card} flex items-center justify-between px-4 py-3 text-[length:var(--text-md)] font-medium text-[color:var(--fg-1)] hover:border-[color:var(--line-3)]`}>Open the agent docs<span className="text-[color:var(--fg-3)]">/docs</span></a>
        </div>
      </div>
    </Workspace>
  );
}

export function SettingsScreen({ project, onAgents, onClose, visible }: { project: ForgeProject; onAgents: () => void; onClose: () => void; visible: boolean }) {
  const [, force] = useState(0);
  const conn = typeof window !== "undefined" ? readConn(project.id) : null;
  const btn = "h-[34px] shrink-0 rounded-[var(--radius-md)] border border-[color:var(--line-2)] bg-[var(--bg-2)] px-3.5 text-[length:var(--text-md)] font-medium text-[color:var(--fg-1)] hover:border-[color:var(--line-3)] hover:bg-[var(--bg-raised)]";
  const row = (title: string, desc: string, action: React.ReactNode) => (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--bg-raised)] px-4 py-3.5 first:border-t-0">
      <div className="min-w-0 flex-1"><div className="text-[13.5px] font-medium text-[color:var(--fg-1)]">{title}</div><div className="mt-0.5 text-[length:var(--text-sm)] leading-[1.5] text-[color:var(--fg-3)]">{desc}</div></div>{action}
    </div>
  );
  const sid = typeof window !== "undefined" ? getSessionId() : "";
  const clear = (...suffixes: string[]) => { try { Object.keys(window.localStorage).filter((k) => k.startsWith(`forge.${sid}.`) && suffixes.some((x) => k.includes(`.${x}`))).forEach((k) => window.localStorage.removeItem(k)); } catch { /* ignore */ } window.location.reload(); };
  return (
    <Workspace testid="screen-settings" title="Settings" subtitle="Content downloads, API keys, connections and preferences" onClose={onClose} hidden={!visible}>
      <div className="grid gap-6">
        <div>
          <p className="mb-2 text-[length:var(--text-sm)] font-semibold text-[color:var(--fg-3)]">Agents and API</p>
          <div className={card}>
            {row("API keys", "One key per project. Created in Agents, shown once, stored hashed.", <button type="button" className={btn} onClick={onAgents}>Manage keys</button>)}
            {row("Link your agent", "Claude or ChatGPT through the MCP connector URL, or any agent with the REST API and a Bearer key.", <button type="button" className={btn} onClick={onAgents}>Open agent setup</button>)}
            {row("Connections", conn ? `${project.name} is connected (revision ${conn.rev}).` : `${project.name} has no agent connected yet.`, <button type="button" className={btn} onClick={onAgents}>{conn ? "View connection" : "Connect"}</button>)}
            {row("Agent docs", "Everything an agent needs: REST, MCP, the AST format and examples.", <a className={`${btn} inline-flex items-center`} href="/docs" target="_blank" rel="noreferrer">Open /docs</a>)}
          </div>
        </div>
        <div>
          <p className="mb-2 text-[length:var(--text-sm)] font-semibold text-[color:var(--fg-3)]">Content downloads</p>
          <PackManager />
        </div>
        <div>
          <p className="mb-2 text-[length:var(--text-sm)] font-semibold text-[color:var(--fg-3)]">Preferences</p>
          <div className={card}>
            {row("Show the welcome again", "Replays the quick start and the first-swap hint.", <button type="button" className={btn} onClick={() => { clear("notice", "coach"); force((n) => n + 1); }}>Show</button>)}
            {row("Reset starting projects", "Brings back the two starting projects. Unsaved edits in them are lost.", <button type="button" className={btn} onClick={() => clear("projects")}>Reset</button>)}
          </div>
        </div>
      </div>
    </Workspace>
  );
}
