import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import { existsSync, openSync, realpathSync, readFileSync, readlinkSync } from "node:fs";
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
 * .cmd without a shell throws EINVAL (CVE-2024-27980), so they are resolved to the shim's full path
 * and started through cmd.exe with a fixed argument vector. Every argument is checked against the
 * characters cmd.exe treats as syntax and refused if it has one, so nothing is ever interpolated
 * into a command line as code.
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

/** A root that belongs to Windows, whatever machine this is running on. */
function windowsShaped(root: string): boolean {
  const value = String(root ?? "");
  return /^[A-Za-z]:[\\/]/.test(value) || value.startsWith("\\\\") || value.includes("\\");
}

/**
 * A path inside the workspace, or a refusal. Both separators are handled, so a Windows machine
 * refuses "..\\.." the same way a Linux one refuses "../..".
 *
 * The check is also made on real paths: a symlink (or junction) inside the workspace that points
 * outside it is refused, for existing paths and for new files below an existing link. Pass
 * realpath = null to skip that step, which only makes sense for tests with a foreign path module.
 */
export function safeJoin(
  root: string,
  rel: string,
  api?: Pick<typeof path, "resolve" | "relative" | "isAbsolute" | "dirname">,
  realpath?: ((p: string) => string) | null,
): string {
  // The workspace root decides the separator rules, not the machine the app happens to run on:
  // a container path ("/work/m_abc") is posix even when the host is Windows, and a Windows path
  // ("C:\\work\\m_abc") is win32 even in a test that runs elsewhere.
  const win = windowsShaped(root);
  const mod = api ?? (win ? path.win32 : path.posix);
  const check = realpath === undefined ? (mod === path.win32 ? null : realpathSync) : realpath;
  const trimmed = String(rel ?? "").replace(/^[\\/]+/, "");
  const abs = mod.resolve(root, trimmed);
  const outside = (back: string) => back === ".." || back.startsWith("..\\") || back.startsWith("../") || mod.isAbsolute(back);
  if (outside(mod.relative(root, abs))) throw new Error("path escapes the workspace");
  if (check) {
    // The target may not exist yet: resolve its deepest existing ancestor and put the rest back.
    const real = (p: string): string => {
      let head = p;
      const tail: string[] = [];
      for (;;) {
        try {
          const resolved = check(head);
          return tail.length ? mod.resolve(resolved, ...tail.reverse()) : resolved;
        } catch (error) {
          const code = (error as NodeJS.ErrnoException)?.code;
          if (code !== "ENOENT" && code !== "ENOTDIR") throw new Error("path cannot be verified inside the workspace");
          const up = mod.dirname(head);
          if (up === head) return p;
          tail.push(head.slice(up.length).replace(/^[\\/]+/, ""));
          head = up;
        }
      }
    };
    if (outside(mod.relative(real(root), real(abs)))) throw new Error("path escapes the workspace");
  }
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

// cmd.exe reads these as syntax even inside quotes (% and ! expand, " ends the quote) or outside them.
const CMD_UNSAFE = /[\r\n\0"%^&|<>!`]/;

function findOnPath(file: string, env: NodeJS.ProcessEnv, exists: (p: string) => boolean): string | null {
  const dirs = (env.Path ?? env.PATH ?? "").split(";").filter(Boolean);
  for (const dir of dirs) {
    const candidate = `${dir.replace(/[\\/]+$/, "")}\\${file}`;
    if (exists(candidate)) return candidate;
  }
  return null;
}

export type Launch = { file: string; args: string[]; verbatim: boolean };

export type DetachedProcess = { pid: number; startToken: string | null };

/** A process start token prevents a stale preview PID from targeting a later, unrelated process. */
export function processStartToken(pid: number): string | null {
  if (!pid) return null;
  if (process.platform === "linux") {
    try {
      const stat = readFileSync(`/proc/${pid}/stat`, "utf8");
      const fields = stat.slice(stat.lastIndexOf(")") + 1).trim().split(/\s+/);
      return fields[19] ?? null; // Linux stat field 22: start time since boot.
    } catch { return null; }
  }
  if (process.platform === "win32") {
    try {
      const result = spawnSync("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", `$p=Get-CimInstance Win32_Process -Filter 'ProcessId = ${Math.trunc(pid)}'; if($p){[int64]$p.CreationDate.ToUniversalTime().Ticks}`], { windowsHide: true, encoding: "utf8", timeout: 3000 });
      const token = result.stdout.trim();
      return result.status === 0 && /^\d+$/.test(token) ? token : null;
    } catch { return null; }
  }
  try {
    const result = spawnSync("ps", ["-o", "lstart=", "-p", String(pid)], { encoding: "utf8", timeout: 3000 });
    const token = result.stdout.trim();
    return result.status === 0 && token ? token : null;
  } catch { return null; }
}

function processGroupId(pid: number): number | null {
  if (process.platform === "linux") {
    try {
      const stat = readFileSync(`/proc/${pid}/stat`, "utf8");
      const fields = stat.slice(stat.lastIndexOf(")") + 1).trim().split(/\s+/);
      const value = Number(fields[2]); // Linux stat field 5: process group ID.
      return Number.isInteger(value) ? value : null;
    } catch { return null; }
  }
  if (process.platform !== "win32") {
    try {
      const result = spawnSync("ps", ["-o", "pgid=", "-p", String(pid)], { encoding: "utf8", timeout: 3000 });
      const value = Number(result.stdout.trim());
      return result.status === 0 && Number.isInteger(value) ? value : null;
    } catch { return null; }
  }
  return null;
}

/** True only while the recorded process instance still owns its detached group and preview folder. */
export function isManagedProcessRunning(child: DetachedProcess, expectedCwd: string): boolean {
  if (!child.pid || !child.startToken || processStartToken(child.pid) !== child.startToken) return false;
  if (process.platform === "win32") return true;
  if (processGroupId(child.pid) !== child.pid) return false;
  if (process.platform === "linux") {
    try {
      const cwd = realpathSync(readlinkSync(`/proc/${child.pid}/cwd`));
      const root = realpathSync(expectedCwd);
      return cwd === root || cwd.startsWith(`${root}${path.sep}`);
    } catch { return false; }
  }
  return true;
}

/** Terminate only the detached process group whose identity and working directory were recorded. */
export function killManagedTree(child: DetachedProcess, expectedCwd: string): boolean {
  if (!isManagedProcessRunning(child, expectedCwd)) return false;
  killTree(child.pid);
  return true;
}

/**
 * What to hand to spawn for a fixed program and its arguments. Anywhere but Windows, or for a
 * program that is not a .cmd shim, that is the program itself. For npm, npx, pnpm and yarn on
 * Windows it is cmd.exe with the shim's full path and the arguments, each checked and quoted.
 */
export function launchFor(
  program: string,
  args: string[],
  platform: NodeJS.Platform = process.platform,
  env: NodeJS.ProcessEnv = process.env,
  exists: (p: string) => boolean = existsSync,
): Launch {
  const resolved = resolveProgram(program, platform);
  if (platform !== "win32" || resolved === program) return { file: resolved, args, verbatim: false };
  const shim = findOnPath(resolved, env, exists);
  if (!shim) throw new Error(`${program} was not found on PATH`);
  for (const part of [shim, ...args]) {
    if (CMD_UNSAFE.test(part)) throw new Error(`refused: an argument for ${program} contains a character cmd.exe would read as syntax`);
  }
  const quote = (part: string) => (part === "" || /[\s,;=()]/.test(part) ? `"${part}"` : part);
  // A trailing backslash would escape the closing quote of its own argument.
  if (args.some((a) => a.endsWith("\\") && quote(a) !== a)) throw new Error(`refused: an argument for ${program} ends in a backslash`);
  const line = [`"${shim}"`, ...args.map(quote)].join(" ");
  return { file: env.ComSpec ?? "cmd.exe", args: ["/d", "/s", "/c", `"${line}"`], verbatim: true };
}

/** A fixed program with an argument array: no shell, nothing to escape. */
export function runArgv(argv: string[], opts: { cwd: string; timeoutMs?: number; env?: NodeJS.ProcessEnv }): Promise<RunResult> {
  const [program, ...args] = argv;
  const started = Date.now();
  const launch = launchFor(program, args);
  const child = spawn(launch.file, launch.args, {
    cwd: opts.cwd,
    env: { ...process.env, ...opts.env },
    shell: false,
    windowsVerbatimArguments: launch.verbatim,
    windowsHide: true,
    detached: process.platform !== "win32",
    stdio: ["ignore", "pipe", "pipe"],
  });
  return collect(child, started, opts.timeoutMs ?? 120000);
}

/**
 * A command that has been through the review path (the person approved it, or it is a fixed string
 * written in our own code). The only way to get one is markReviewed, and runShell checks the
 * registry, so a plain object or string made up elsewhere is refused.
 */
export type ReviewedCommand = { readonly command: string; readonly source: string };
const reviewedRegistry = new WeakSet<object>();

/** Call this at the point where a command has actually been reviewed, and say where in `source`. */
export function markReviewed(command: string, source: string): ReviewedCommand {
  if (typeof command !== "string" || !command.trim() || command.includes("\0")) throw new Error("not a runnable command");
  const token: ReviewedCommand = Object.freeze({ command, source });
  reviewedRegistry.add(token);
  return token;
}

/**
 * A command string: one shell for this platform, non-interactive, output as UTF-8.
 *
 * ASSUMPTION: the string is run as shell code, so anything that reaches here can do anything the
 * user can. It must only ever be a command that came through the review path. runShell therefore
 * accepts a ReviewedCommand, never a bare string, and refuses anything markReviewed did not make.
 * Fixed programs with arguments belong in runArgv, which has no shell.
 */
export function runShell(reviewed: ReviewedCommand, opts: { cwd: string; timeoutMs?: number; env?: NodeJS.ProcessEnv }): Promise<RunResult> {
  if (!reviewed || typeof reviewed !== "object" || !reviewedRegistry.has(reviewed)) {
    throw new Error("runShell only runs commands that went through the review path");
  }
  const cmd = reviewed.command;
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

/** Start a long-running program (a dev server), send its output to a log file, and record its identity. */
export function startDetached(argv: string[], opts: { cwd: string; logFile: string; env?: Record<string, string> }): DetachedProcess {
  const [program, ...args] = argv;
  const fd = openSync(opts.logFile, "a");
  const launch = launchFor(program, args);
  const child = spawn(launch.file, launch.args, {
    cwd: opts.cwd,
    env: { ...process.env, ...opts.env },
    shell: false,
    windowsVerbatimArguments: launch.verbatim,
    windowsHide: true,
    detached: true,
    stdio: ["ignore", fd, fd],
  });
  child.unref();
  const pid = child.pid ?? 0;
  return { pid, startToken: processStartToken(pid) };
}
