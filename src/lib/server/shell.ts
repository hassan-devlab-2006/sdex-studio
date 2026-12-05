import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import { openSync } from "node:fs";
import path from "node:path";

/**
 * Running things on the machine the app is installed on.
 *
 * Three ways, chosen by what is being run, not by what happens to be installed:
 *  - a fixed program with its arguments goes through spawn with no shell, so an argument is never
 *    read as a command;
 *  - a command string someone typed goes through one shell for that platform (pwsh, else Windows
 *    PowerShell, else cmd on Windows; sh elsewhere);
 *  - a server keeps running and is killed as a tree, because killing npm does not kill what it
 *    started.
 *
 * The Windows details are the ones that bite: npm, npx, pnpm and yarn are .cmd shims, and spawning a
 * .cmd without a shell throws EINVAL (CVE-2024-27980), so they are resolved to the shim and started
 * through a shell that is told to hand the arguments over verbatim.
 */

const OUT_CAP = 24000;
const cap = (text: string) => (text.length > OUT_CAP ? `${text.slice(0, OUT_CAP)}\n… (${text.length - OUT_CAP} more characters)` : text);

export type RunResult = { exitCode: number; stdout: string; stderr: string; ms: number };

/** npm and friends are .cmd on Windows; anything else is used as given. */
export function resolveProgram(name: string, platform: NodeJS.Platform = process.platform): string {
  if (platform !== "win32") return name;
  const shims: Record<string, string> = { npm: "npm.cmd", npx: "npx.cmd", pnpm: "pnpm.cmd", yarn: "yarn.cmd" };
  return shims[name] ?? name;
}

/**
 * A path inside the workspace, or a refusal. Both separators are handled, so a Windows machine
 * refuses "..\\.." the same way a Linux one refuses "../..".
 */
export function safeJoin(root: string, rel: string, api: Pick<typeof path, "resolve" | "relative" | "isAbsolute"> = path): string {
  const trimmed = String(rel ?? "").replace(/^[\\/]+/, "");
  const abs = api.resolve(root, trimmed);
  const back = api.relative(root, abs);
  if (back.startsWith("..") || api.isAbsolute(back)) throw new Error("path escapes the workspace");
  return abs;
}

export type ShellChoice = { program: string; args: (cmd: string) => string[]; label: string };

let cachedShell: ShellChoice | null = null;

function hasProgram(name: string): boolean {
  try {
    return spawnSync("where", [name], { windowsHide: true, encoding: "utf8" }).status === 0;
  } catch {
    return false;
  }
}

/** The shell a typed command runs in, and the flags that keep it non-interactive and its output readable. */
export function hostShell(): ShellChoice {
  if (cachedShell) return cachedShell;
  if (process.platform !== "win32") {
    cachedShell = { program: "/bin/sh", args: (cmd) => ["-lc", cmd], label: "sh" };
    return cachedShell;
  }
  const powershellArgs = (cmd: string) => ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-Command", `[Console]::OutputEncoding=[Text.Encoding]::UTF8; $OutputEncoding=[Text.Encoding]::UTF8; ${cmd}`];
  if (hasProgram("pwsh")) {
    cachedShell = { program: "pwsh", args: powershellArgs, label: "pwsh" };
    return cachedShell;
  }
  if (hasProgram("powershell")) {
    cachedShell = { program: "powershell.exe", args: powershellArgs, label: "Windows PowerShell" };
    return cachedShell;
  }
  // The last resort: a bare Windows install always has cmd. chcp keeps UTF-8 output readable.
  cachedShell = { program: process.env.ComSpec ?? "cmd.exe", args: (cmd) => ["/d", "/s", "/c", `chcp 65001>nul & ${cmd}`], label: "cmd" };
  return cachedShell;
}

export function describeHost(): { os: string; shell: string } {
  const names: Record<string, string> = { win32: "Windows", darwin: "macOS", linux: "Linux" };
  return { os: names[process.platform] ?? process.platform, shell: hostShell().label };
}

/** Kill a process and everything it started. On Windows that needs taskkill /T; elsewhere the group. */
export function killTree(pid: number): void {
  if (!pid) return;
  if (process.platform === "win32") {
    try {
      spawn("taskkill", ["/pid", String(pid), "/T", "/F"], { windowsHide: true, stdio: "ignore" });
    } catch {
      // the process is already gone
    }
    return;
  }
  try {
    process.kill(-pid, "SIGKILL");
  } catch {
    try {
      process.kill(pid, "SIGKILL");
    } catch {
      // already gone
    }
  }
}

function collect(child: ChildProcess, started: number, timeoutMs: number): Promise<RunResult> {
  return new Promise((resolve) => {
    let stdout = "";
    let stderr = "";
    let done = false;
    const finish = (exitCode: number) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      resolve({ exitCode, stdout: cap(stdout), stderr: cap(stderr), ms: Date.now() - started });
    };
    const timer = setTimeout(() => {
      if (child.pid) killTree(child.pid);
      stderr += `\n[timed out after ${Math.round(timeoutMs / 1000)}s]`;
      finish(124);
    }, timeoutMs);
    child.stdout?.on("data", (chunk: Buffer) => {
      if (stdout.length < OUT_CAP * 2) stdout += chunk.toString("utf8");
    });
    child.stderr?.on("data", (chunk: Buffer) => {
      if (stderr.length < OUT_CAP * 2) stderr += chunk.toString("utf8");
    });
    child.on("error", (error: Error) => {
      stderr += `\n${error.message}`;
      finish(127);
    });
    child.on("close", (code: number | null) => finish(code ?? 0));
  });
}

/** A fixed program with an argument array: no shell, nothing to escape. */
export function runArgv(argv: string[], opts: { cwd: string; timeoutMs?: number; env?: NodeJS.ProcessEnv }): Promise<RunResult> {
  const [program, ...args] = argv;
  const started = Date.now();
  const child = spawn(resolveProgram(program), args, {
    cwd: opts.cwd,
    env: { ...process.env, ...opts.env },
    shell: false,
    windowsHide: true,
    detached: process.platform !== "win32",
    stdio: ["ignore", "pipe", "pipe"],
  });
  return collect(child, started, opts.timeoutMs ?? 120000);
}

/** A command string: one shell for this platform, non-interactive, output as UTF-8. */
export function runShell(cmd: string, opts: { cwd: string; timeoutMs?: number; env?: NodeJS.ProcessEnv }): Promise<RunResult> {
  const shell = hostShell();
  const started = Date.now();
  const child = spawn(shell.program, shell.args(cmd), {
    cwd: opts.cwd,
    env: { ...process.env, ...opts.env },
    shell: false,
    windowsHide: true,
    detached: process.platform !== "win32",
    stdio: ["ignore", "pipe", "pipe"],
  });
  return collect(child, started, opts.timeoutMs ?? 120000);
}

/** Start a long-running program (a dev server), send its output to a log file, and hand back its pid. */
export function startDetached(argv: string[], opts: { cwd: string; logFile: string; env?: Record<string, string> }): { pid: number } {
  const [program, ...args] = argv;
  const fd = openSync(opts.logFile, "a");
  const child = spawn(resolveProgram(program), args, {
    cwd: opts.cwd,
    env: { ...process.env, ...opts.env },
    shell: false,
    windowsHide: true,
    detached: true,
    stdio: ["ignore", fd, fd],
  });
  child.unref();
  return { pid: child.pid ?? 0 };
}
