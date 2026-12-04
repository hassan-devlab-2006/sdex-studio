import { machineFor, push, saveEnv, type Env } from "./envs";
import { exec, listFiles, readFile, serve, writeFiles } from "./machine";

/**
 * One implementation of the environment's operations, shared by the REST route and the MCP tools,
 * so an agent gets the same hands whichever door it came through. Each op writes its own line
 * into the room's transcript.
 */
export async function runEnvOp(env: Env, who: string, body: Record<string, unknown>): Promise<unknown> {
  const op = String(body.op ?? "");
  const m = await machineFor(env);
  if (op === "exec") {
    const cmd = String(body.cmd ?? "").trim();
    if (!cmd) throw new Error("cmd required");
    if (cmd.length > 4000) throw new Error("cmd too long");
    push(env, { kind: "cmd", by: who, cmd });
    await saveEnv(env);
    const r = await exec(m, cmd);
    const text = (r.stdout + (r.stderr ? `${r.stdout ? "\n" : ""}[stderr]\n${r.stderr}` : "")).slice(0, 8000);
    push(env, { kind: "out", by: who, cmd, exitCode: r.exitCode, ms: r.ms, text });
    await saveEnv(env);
    return { ...r, seq: env.seq };
  }
  if (op === "write") {
    const files = (Array.isArray(body.files) ? body.files : []).slice(0, 60) as { path: string; content: string }[];
    if (!files.length) throw new Error("files required");
    const r = await writeFiles(m, files);
    push(env, { kind: "write", by: who, files: r.written, text: r.written.join(", ") });
    await saveEnv(env);
    return { ...r, seq: env.seq };
  }
  if (op === "read") {
    const r = await readFile(m, String(body.path ?? ""));
    push(env, { kind: "read", by: who, text: `${r.path} (${r.content.length} chars)` });
    await saveEnv(env);
    return { ...r, seq: env.seq };
  }
  if (op === "list") return listFiles(m, String(body.path ?? "."));
  if (op === "serve") {
    const port = Number(body.port ?? 3000) || 3000;
    push(env, { kind: "cmd", by: who, cmd: `serve ${port}` });
    await saveEnv(env);
    const r = await serve(m, port, typeof body.cmd === "string" ? body.cmd : undefined);
    push(env, { kind: "preview", by: who, url: r.url, text: "Workspace server is live." });
    await saveEnv(env);
    return { ...r, seq: env.seq };
  }
  if (op === "say") {
    const text = String(body.text ?? "").slice(0, 4000);
    if (!text) throw new Error("text required");
    push(env, { kind: "agent", by: who, text });
    await saveEnv(env);
    return { seq: env.seq };
  }
  throw new Error("unknown op");
}
