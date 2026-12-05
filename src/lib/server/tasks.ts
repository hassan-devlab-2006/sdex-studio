import crypto from "node:crypto";
import { list, put, get } from "@vercel/blob";
import { createMachineRecord, type Machine } from "./machine";

/**
 * Tasks: the hand-off between a person and an outside agent.
 * A person types a task; the platform gives it a real workspace; a connected agent claims it,
 * does the work in that workspace, and reports what it did. The record is the proof.
 */
export type TaskStep = { t: string; kind: string; label: string; cmd?: string; exitCode?: number; ms?: number; out?: string };
export type Task = {
  id: string;
  text: string;
  status: "open" | "claimed" | "done" | "failed";
  createdAt: string;
  updatedAt: string;
  claimedAt?: string;
  agent?: string;
  /** Hashed client that posted the task. Only this client may list it. */
  owner?: string;
  /** Random token handed to the creator at create. Whoever holds it may claim this task from anywhere. */
  claimToken?: string;
  /** Hashed client that claimed it, so a claimer can see what it took. */
  claimFingerprint?: string;
  machineId: string;
  machineKey: string;
  summary?: string;
  steps?: TaskStep[];
  previewUrl?: string;
};

const BLOB_ON = Boolean(process.env.BLOB_READ_WRITE_TOKEN);
const mem = new Map<string, Task>();

export const newTaskId = () => `t_${crypto.randomBytes(6).toString("base64url")}`;

export async function createTask(text: string, name?: string, owner?: string): Promise<Task> {
  const { machine, key } = createMachineRecord(name ?? text.slice(0, 40));
  const now = new Date().toISOString();
  const task: Task = {
    id: newTaskId(),
    text: text.trim().slice(0, 2000),
    status: "open",
    createdAt: now,
    updatedAt: now,
    claimToken: `tclaim_${crypto.randomBytes(18).toString("base64url")}`,
    machineId: machine.id,
    machineKey: key,
    owner,
  };
  await saveTask(task);
  return task;
}

export async function saveTask(t: Task): Promise<void> {
  t.updatedAt = new Date().toISOString();
  mem.set(t.id, t);
  if (BLOB_ON) {
    try {
      await put(`tasks/${t.id}.json`, JSON.stringify(t), { access: "private", allowOverwrite: true, addRandomSuffix: false });
    } catch {
      /* keep the memory copy */
    }
  }
}

export async function getTask(id: string): Promise<Task | null> {
  if (mem.has(id)) return mem.get(id) ?? null;
  if (!BLOB_ON) return null;
  try {
    const r = await get(`tasks/${id}.json`, { access: "private", useCache: false });
    if (!r || r.statusCode !== 200) return null;
    const t = JSON.parse(await new Response(r.stream).text()) as Task;
    mem.set(t.id, t);
    return t;
  } catch {
    return null;
  }
}

export async function listTasks(): Promise<Task[]> {
  const out = new Map<string, Task>(mem);
  if (BLOB_ON) {
    try {
      const r = await list({ prefix: "tasks/" });
      for (const b of r.blobs.slice(-200)) {
        const id = b.pathname.replace(/^tasks\//, "").replace(/\.json$/, "");
        if (out.has(id)) continue;
        const t = await getTask(id);
        if (t) out.set(id, t);
      }
    } catch {
      /* memory only */
    }
  }
  return [...out.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/** Claim the oldest open task for an agent. Returns null when there is nothing waiting. */
export async function claimTask(agent: string, claimFingerprint?: string, claimToken?: string): Promise<Task | null> {
  const all = await listTasks();
  // Claimable by the client that posted it, or by whoever was handed its claim token.
  const mine = all.filter((t) => ownedBy(t, claimFingerprint ?? "") || (Boolean(claimToken) && sameKey(claimToken ?? "", t.claimToken ?? "")));
  const open = mine.filter((t) => t.status === "open").sort((a, b) => a.createdAt.localeCompare(b.createdAt))[0];
  if (!open) return null;
  open.status = "claimed";
  open.agent = agent.slice(0, 60) || "outside agent";
  open.claimedAt = new Date().toISOString();
  open.claimFingerprint = claimFingerprint;
  await saveTask(open);
  return open;
}

/** Numbers for the screens: everything is counted from the task records, nothing is made up. */
export async function taskStats(owner?: string): Promise<{ total: number; open: number; claimed: number; done: number; failed: number; medianMs: number | null; steps: number }> {
  const all = (await listTasks()).filter((t) => !owner || ownedBy(t, owner) || t.claimFingerprint === owner);
  const done = all.filter((t) => t.status === "done");
  const durations = done.map((t) => Date.parse(t.updatedAt) - Date.parse(t.claimedAt ?? t.createdAt)).filter((n) => n > 0).sort((a, b) => a - b);
  const medianMs = durations.length ? durations[Math.floor(durations.length / 2)] : null;
  const steps = all.reduce((n, t) => n + (t.steps?.length ?? 0), 0);
  return {
    total: all.length,
    open: all.filter((t) => t.status === "open").length,
    claimed: all.filter((t) => t.status === "claimed").length,
    done: done.length,
    failed: all.filter((t) => t.status === "failed").length,
    medianMs,
    steps,
  };
}

export type { Machine };

/** True when this client posted the task: the owner may always read it and report on it. */
export function ownedBy(t: Task, owner: string): boolean {
  return Boolean(owner) && t.owner === owner;
}

/**
 * Constant-time comparison of a presented key with the task's own machine key.
 * Both sides are hashed first so the buffers are always the same length.
 */
export function sameKey(a: string, b: string): boolean {
  const x = crypto.createHash("sha256").update(String(a ?? "")).digest();
  const y = crypto.createHash("sha256").update(String(b ?? "")).digest();
  return crypto.timingSafeEqual(x, y);
}
