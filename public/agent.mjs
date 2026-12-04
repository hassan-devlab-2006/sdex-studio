#!/usr/bin/env node
/**
 * agent.mjs: attach an agent to an SDEX Studio environment and let it work there.
 *
 *   node agent.mjs --env env_xxx --token ag_xxx --name codex
 *
 * It claims a turn, hands the turn to the local agent on this machine (codex, then claude),
 * and the agent does its work through the environment's API, so every command and its output
 * lands in the room the person is watching. With --exec and no model, each message is run as a
 * shell command in the environment instead.
 *
 * Flags: --url <base> (default https://sdex-studio.vercel.app)  --once  --exec  --quiet
 */
import { spawn, spawnSync } from "node:child_process";

const argv = process.argv.slice(2);
const flag = (k, d = "") => {
  const i = argv.indexOf(`--${k}`);
  return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[i + 1] : d;
};
const has = (k) => argv.includes(`--${k}`);

const BASE = (flag("url", "https://sdex-studio.vercel.app")).replace(/\/$/, "");
const ENV = flag("env");
const TOKEN = flag("token");
const NAME = flag("name", "agent");
const ONCE = has("once");
const EXEC = has("exec");
const QUIET = has("quiet");

if (!ENV || !TOKEN) {
  console.error("usage: node agent.mjs --env <envId> --token <agentToken> [--name codex] [--url base] [--once] [--exec]");
  process.exit(2);
}

const api = (path) => `${BASE}/api/v1/env/${ENV}${path}`;
const auth = { authorization: `Bearer ${TOKEN}`, "content-type": "application/json" };

const log = (...a) => {
  if (!QUIET) console.log(`[${NAME}]`, ...a);
};

async function post(path, body) {
  const r = await fetch(api(path), { method: "POST", headers: auth, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || `http ${r.status}`);
  return j;
}

/** The local brain, if this machine has one. */
function localAgent() {
  for (const [bin, args] of [["codex", ["exec"]], ["claude", ["-p"]]]) {
    const probe = spawnSync("bash", ["-lc", `command -v ${bin}`], { encoding: "utf8" });
    if (probe.status === 0 && probe.stdout.trim()) return { bin, args };
  }
  return null;
}

function brief(turn) {
  return `You are working inside a live environment on SDEX Studio. The person is watching the chat and sees every command you run.

Environment: ${ENV}
Base URL: ${BASE}
Auth header: Authorization: Bearer ${TOKEN}

Your turn from the person:
"""
${turn.text}
"""

Work through the environment API (curl or fetch), not on this local disk, so the work happens where the person can see it:
  run a command:  curl -sS -X POST ${api("/act")} -H 'authorization: Bearer ${TOKEN}' -H 'content-type: application/json' -d '{"op":"exec","cmd":"ls -la"}'
  write a file:   ... -d '{"op":"write","files":[{"path":"index.html","content":"<h1>hi</h1>"}]}'
  read a file:    ... -d '{"op":"read","path":"index.html"}'
  start a server: ... -d '{"op":"serve","port":3000}'
  talk to them:   ... -d '{"op":"say","text":"..."}'
When the work is done, close the turn:
  curl -sS -X POST ${api("/report")} -H 'authorization: Bearer ${TOKEN}' -H 'content-type: application/json' -d '{"turnId":"${turn.id}","status":"done","summary":"<what you did, in two sentences>"}'

Rules: do the real work, verify it (read the file back, curl the server), and keep the summary to what actually happened.`;
}

async function runLocal(turn) {
  const agent = localAgent();
  if (!agent) {
    log("no codex or claude on PATH. Reply in the room so the person is not left waiting.");
    await post("/act", { op: "say", text: `I am attached as ${NAME}, but this machine has no codex or claude on PATH, so I have no model to think with. Attach a machine that does, or run me with --exec to execute your messages as shell commands.` });
    await post("/report", { turnId: turn.id, status: "failed", summary: "No local agent binary found on this machine." });
    return;
  }
  log(`handing the turn to ${agent.bin}`);
  await post("/act", { op: "say", text: `${NAME} is working on it with ${agent.bin} on my machine.` });
  const child = spawn(agent.bin, [...agent.args, brief(turn)], { stdio: "inherit" });
  const code = await new Promise((res) => child.on("exit", res));
  if (code !== 0) {
    await post("/report", { turnId: turn.id, status: "failed", summary: `${agent.bin} exited with code ${code}.` });
    return;
  }
  await post("/report", { turnId: turn.id, status: "done", summary: `Ran the turn with ${agent.bin} on this machine. The commands it ran are above.` });
}

async function runExec(turn) {
  const lines = turn.text.split("\n").map((s) => s.trim()).filter((s) => s && !s.startsWith("#"));
  let ok = 0;
  for (const cmd of lines) {
    log("$", cmd);
    try {
      const r = await post("/act", { op: "exec", cmd });
      if (r.exitCode === 0) ok += 1;
      if (!QUIET && r.stdout) process.stdout.write(r.stdout);
      if (!QUIET && r.stderr) process.stderr.write(r.stderr);
    } catch (e) {
      log("failed:", e.message);
    }
  }
  await post("/report", { turnId: turn.id, status: "done", summary: `Operator mode: ran ${lines.length} command${lines.length === 1 ? "" : "s"} in the environment, ${ok} exited clean.` });
}

log(`attached to ${ENV} at ${BASE}${EXEC ? " (operator mode)" : ""}`);
for (;;) {
  let turn = null;
  try {
    const r = await post("/turns", { wait: 25 });
    turn = r.turn;
  } catch (e) {
    log("poll failed:", e.message);
    await new Promise((r) => setTimeout(r, 4000));
    continue;
  }
  if (turn) {
    log("turn:", turn.text.slice(0, 120));
    try {
      if (EXEC) await runExec(turn);
      else await runLocal(turn);
    } catch (e) {
      log("turn failed:", e.message);
      await post("/report", { turnId: turn.id, status: "failed", summary: `Agent error: ${e.message}` }).catch(() => {});
    }
    if (ONCE) break;
  }
}
log("done");
