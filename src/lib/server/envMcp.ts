import { attachAgent, authorizeEnv, claimTurn, createEnv, envStats, push, saveEnv } from "./envs";
import { runEnvOp } from "./envOps";

/**
 * The same room, through the MCP door. An agent that already speaks MCP (Codex, Claude Code, any
 * client) attaches with one command and gets the same turns and the same hands as the REST route.
 */
export async function runEnvTool(name: string, a: Record<string, unknown>): Promise<{ ok: boolean; data: unknown }> {
  const envId = String(a.envId ?? "");
  const token = String(a.token ?? "");
  if (name === "env_create") {
    const { env, key } = await createEnv(String(a.name ?? ""));
    return { ok: true, data: { envId: env.id, envKey: key, name: env.name, machineId: env.machineId, next: "Mint an agent token with env_attach, then the agent claims turns with env_turns." } };
  }
  const auth = await authorizeEnv(envId, `Bearer ${token}`, null);
  if (!auth) return { ok: false, data: "envId/token not valid" };
  const env = auth.env;
  if (name === "env_attach") {
    if (auth.as === "owner") {
      const { agent, token: t } = await attachAgent(env, String(a.name ?? "agent"));
      return { ok: true, data: { agentId: agent.id, name: agent.name, token: t, how: "That token is for that agent only. It claims turns with env_turns, works with env_act, and closes with env_report." } };
    }
    return { ok: false, data: "the owner key mints agent tokens" };
  }
  if (name === "env_state") {
    const after = Number(a.after ?? 0) || 0;
    return { ok: true, data: { envId: env.id, name: env.name, machineId: env.machineId, seq: env.seq, stats: envStats(env), agents: env.agents.map((x) => ({ name: x.name, turns: x.turns, lastSeenAt: x.lastSeenAt })), turns: env.turns.slice(-10).map((t) => ({ id: t.id, text: t.text, status: t.status, agent: t.agent ?? null })), events: env.events.filter((e) => e.seq > after) } };
  }
  if (name === "env_turns") {
    if (auth.as === "owner") return { ok: false, data: "attach an agent to claim turns" };
    const turn = await claimTurn(env, auth.as);
    return { ok: true, data: turn ? { turn: { id: turn.id, text: turn.text }, machineId: env.machineId, next: "Do the work with env_act, then close with env_report." } : { turn: null, note: "nothing waiting" } };
  }
  if (name === "env_act") {
    const who = auth.as === "owner" ? "you" : auth.as.name;
    try {
      return { ok: true, data: await runEnvOp(env, who, a) };
    } catch (e) {
      const msg = (e as Error).message;
      push(env, { kind: "error", by: who, text: msg });
      await saveEnv(env);
      return { ok: false, data: msg };
    }
  }
  if (name === "env_report") {
    if (auth.as === "owner") return { ok: false, data: "attach an agent to report" };
    const turn = env.turns.find((t) => t.id === String(a.turnId ?? ""));
    if (!turn) return { ok: false, data: "unknown turnId" };
    turn.status = String(a.status ?? "done") === "failed" ? "failed" : "done";
    turn.doneAt = new Date().toISOString();
    turn.summary = String(a.summary ?? "").slice(0, 4000);
    if (turn.summary) push(env, { kind: "agent", by: auth.as.name, text: turn.summary });
    push(env, { kind: "status", by: "platform", text: `${auth.as.name} finished the turn.` });
    await saveEnv(env);
    return { ok: true, data: { turnId: turn.id, status: turn.status, seq: env.seq } };
  }
  return { ok: false, data: "unknown env tool" };
}
