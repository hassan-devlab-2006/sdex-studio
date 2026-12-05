import crypto from "node:crypto";
import { put, get } from "@vercel/blob";
import { createMachineRecord, hydrateMachine, getMachine, type Machine } from "./machine";

/**
 * Environments: the room a person and their agents share.
 *
 * An environment is a real Linux workspace plus one transcript. A person types; a connected
 * agent claims the turn, runs real commands in the workspace, and every line it produces lands
 * in the same transcript. Agents attach with their own token, from a laptop or from outside.
 * Everything on the screens is counted from these records: no figure is written by hand.
 */

export type Ev = {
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

export type Turn = {
  id: string;
  text: string;
  status: "waiting" | "running" | "done" | "failed";
  createdAt: string;
  agent?: string;
  claimedAt?: string;
  doneAt?: string;
  summary?: string;
};

export type Agent = {
  id: string;
  name: string;
  tokenHash: string;
  attachedAt: string;
  lastSeenAt: string;
  turns: number;
};

export type Env = {
  id: string;
  name: string;
  keyHash: string;
  machineId: string;
  machineKey: string;
  createdAt: string;
  updatedAt: string;
  seq: number;
  events: Ev[];
  turns: Turn[];
  agents: Agent[];
  projectId?: string;
  projectUrl?: string;
};

const BLOB_ON = Boolean(process.env.BLOB_READ_WRITE_TOKEN);
const mem = new Map<string, Env>();
const MAX_EVENTS = 900;
const MAX_TURNS = 200;

const hash = (s: string) => crypto.createHash("sha256").update(s).digest("hex");
export const newEnvId = () => `env_${crypto.randomBytes(8).toString("base64url")}`;
export const newEnvKey = () => `ekey_${crypto.randomBytes(24).toString("base64url")}`;
export const newAgentToken = () => `ag_${crypto.randomBytes(24).toString("base64url")}`;
export const newTurnId = () => `turn_${crypto.randomBytes(6).toString("base64url")}`;

export async function saveEnv(e: Env): Promise<void> {
  e.updatedAt = new Date().toISOString();
  if (e.events.length > MAX_EVENTS) e.events = e.events.slice(-MAX_EVENTS);
  if (e.turns.length > MAX_TURNS) e.turns = e.turns.slice(-MAX_TURNS);
  mem.set(e.id, e);
  if (BLOB_ON) {
    try {
      await put(`envs/${e.id}.json`, JSON.stringify(e), { access: "private", allowOverwrite: true, addRandomSuffix: false });
    } catch {
      /* the memory copy still serves this instance */
    }
  }
}

const seen = new Map<string, number>();
export async function hydrateEnv(id: string): Promise<void> {
  if (!/^env_[A-Za-z0-9_-]{4,40}$/.test(id)) return;
  const now = Date.now();
  if (now - (seen.get(id) ?? 0) < 700) return;
  if (!BLOB_ON) return;
  try {
    const r = await get(`envs/${id}.json`, { access: "private", useCache: false });
    seen.set(id, now);
    if (!r || r.statusCode !== 200) return;
    const e = JSON.parse(await new Response(r.stream).text()) as Env;
    mem.set(id, e);
  } catch {
    /* keep what we have */
  }
}

export async function getEnv(id: string): Promise<Env | null> {
  await hydrateEnv(id);
  return mem.get(id) ?? null;
}

export async function createEnv(name: string): Promise<{ env: Env; key: string }> {
  const { machine, key: machineKey } = createMachineRecord(name || "environment");
  const key = newEnvKey();
  const now = new Date().toISOString();
  const env: Env = {
    id: newEnvId(),
    name: (name || "Untitled environment").trim().slice(0, 80),
    keyHash: hash(key),
    machineId: machine.id,
    machineKey,
    createdAt: now,
    updatedAt: now,
    seq: 0,
    events: [],
    turns: [],
    agents: [],
  };
  push(env, { kind: "status", by: "platform", text: `Environment created. Workspace ${machine.id} is ready for the first command.` });
  await saveEnv(env);
  return { env, key };
}

export function push(e: Env, ev: Omit<Ev, "seq" | "t">): Ev {
  e.seq += 1;
  const full: Ev = { seq: e.seq, t: new Date().toISOString(), ...ev };
  e.events.push(full);
  return full;
}

/** Owner key or an attached agent token. */
/** Constant-time comparison of two hashes: === leaks length and prefix timing. */
function sameHash(a: string, b: string): boolean {
  const x = Buffer.from(String(a ?? ""), "utf8");
  const y = Buffer.from(String(b ?? ""), "utf8");
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

export async function authorizeEnv(id: string, bearer: string | null, query: string | null): Promise<{ env: Env; as: "owner" } | { env: Env; as: Agent } | null> {
  const env = await getEnv(id);
  if (!env) return null;
  const raw = bearer?.startsWith("Bearer ") ? bearer.slice(7).trim() : (query ?? "").trim();
  if (!raw) return null;
  if (sameHash(hash(raw), env.keyHash)) return { env, as: "owner" };
  const h = hash(raw);
  const agent = env.agents.find((a) => sameHash(a.tokenHash, h));
  if (agent) {
    agent.lastSeenAt = new Date().toISOString();
    return { env, as: agent };
  }
  return null;
}

export async function attachAgent(env: Env, name: string): Promise<{ agent: Agent; token: string }> {
  const token = newAgentToken();
  const now = new Date().toISOString();
  const agent: Agent = {
    id: `agt_${crypto.randomBytes(4).toString("base64url")}`,
    name: (name || "agent").trim().slice(0, 40),
    tokenHash: hash(token),
    attachedAt: now,
    lastSeenAt: now,
    turns: 0,
  };
  env.agents.push(agent);
  push(env, { kind: "status", by: "platform", text: `${agent.name} attached from outside. It can claim turns and run commands here.` });
  await saveEnv(env);
  return { agent, token };
}

export async function claimTurn(env: Env, agent: Agent): Promise<Turn | null> {
  const waiting = env.turns.filter((t) => t.status === "waiting").sort((a, b) => a.createdAt.localeCompare(b.createdAt))[0];
  if (!waiting) return null;
  waiting.status = "running";
  waiting.agent = agent.name;
  waiting.claimedAt = new Date().toISOString();
  agent.turns += 1;
  agent.lastSeenAt = new Date().toISOString();
  push(env, { kind: "status", by: "platform", text: `${agent.name} picked up the turn.` });
  await saveEnv(env);
  return waiting;
}

export async function machineFor(env: Env): Promise<Machine> {
  await hydrateMachine(env.machineId);
  const m = getMachine(env.machineId);
  if (!m) throw new Error("environment workspace is not on this instance yet, try again");
  return m;
}

export type EnvStats = { turns: number; done: number; commands: number; files: number; agents: number; messages: number; previews: number };

/** Counted from the record. Every number on a screen comes from here. */
export function envStats(e: Env): EnvStats {
  return {
    turns: e.turns.length,
    done: e.turns.filter((t) => t.status === "done").length,
    commands: e.events.filter((x) => x.kind === "cmd").length,
    files: new Set(e.events.filter((x) => x.kind === "write").flatMap((x) => x.files ?? [])).size,
    agents: e.agents.length,
    messages: e.events.filter((x) => x.kind === "say").length,
    previews: e.events.filter((x) => x.kind === "preview").length,
  };
}
