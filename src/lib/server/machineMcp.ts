import { authorizeMachine, createMachineRecord, exec, getMachine, hydrateMachine, listFiles, readFile, serve, writeFiles } from "./machine";
import { describeHost } from "./shell";

/**
 * MCP surface for agent machines: the same operations the workspace UI has, for an agent with no UI.
 * Every tool takes machineId + machineKey, so a fresh agent can create a machine and keep working.
 */
export function machineTools() {
  const host = describeHost();
  const auth = {
    machineId: { type: "string", description: "Id returned by machine_create." },
    machineKey: { type: "string", description: "Key returned by machine_create. Shown once." },
  };
  const req = ["machineId", "machineKey"];
  return [
    {
      name: "machine_create",
      description: `Create a real workspace (${host.os}, commands run in ${host.shell}) and get its id and key. Then run commands, write files, start its server and look at the result. No project key needed.`,
      inputSchema: { type: "object", properties: { name: { type: "string" } } },
    },
    {
      name: "machine_exec",
      description: `Run one real command in the workspace and get its exit code, stdout and stderr. It runs in ${host.shell} on ${host.os}: npm install, git, builds and tests all work, and a shell builtin that only exists in bash does not. Prefer the file tools over cat, ls and mkdir. Long builds are fine; call it again to check.`,
      inputSchema: { type: "object", properties: { ...auth, cmd: { type: "string" }, cwd: { type: "string", description: "Optional directory, defaults to the workspace root." } }, required: [...req, "cmd"] },
    },
    {
      name: "machine_write",
      description: "Write files into the workspace. files = [{path, content}], paths relative to the workspace root. Creates directories as needed.",
      inputSchema: { type: "object", properties: { ...auth, files: { type: "array", items: { type: "object", properties: { path: { type: "string" }, content: { type: "string" } } } } }, required: [...req, "files"] },
    },
    {
      name: "machine_read",
      description: "Read a file from the workspace, or list a directory (pass list instead of path).",
      inputSchema: { type: "object", properties: { ...auth, path: { type: "string" }, list: { type: "string", description: "Directory to list, for example . or src." } } },
    },
    {
      name: "machine_serve",
      description: "Start the workspace's own server (npm run dev, or python http.server when there is no package.json) and get its public https URL. That URL is the live result: open it, screenshot it, hand it over.",
      inputSchema: { type: "object", properties: { ...auth, port: { type: "number", description: "Defaults to 3000." }, cmd: { type: "string", description: "Optional custom start command." } } },
    },
    {
      name: "machine_preview",
      description: "Get the workspace's public preview URL again, and whether the server answers.",
      inputSchema: { type: "object", properties: { ...auth } },
    },
    {
      name: "machine_transcript",
      description: "Everything that actually happened in this workspace: commands run, files written, exit codes, timings and output tails. Use it to report what you did instead of describing it.",
      inputSchema: { type: "object", properties: { ...auth } },
    },
  ];
}

export async function runMachineTool(name: string, a: Record<string, unknown>): Promise<{ ok: boolean; data: unknown }> {
  if (name === "machine_create") {
    const { machine, key } = createMachineRecord(String(a.name ?? ""));
    return { ok: true, data: { machineId: machine.id, machineKey: key, name: machine.name, host: { os: describeHost().os, shell: describeHost().shell, workspace: machine.dir }, how: "Pass machineId and machineKey on every other machine_ tool. Store the key now: it is shown once." } };
  }
  const id = String(a.machineId ?? "");
  await hydrateMachine(id);
  const m = authorizeMachine(id, `Bearer ${String(a.machineKey ?? "")}`, null);
  if (!m) return { ok: false, data: "machineId/machineKey not valid" };
  try {
    switch (name) {
      case "machine_exec": {
        const cmd = String(a.cmd ?? "").trim();
        if (!cmd) return { ok: false, data: "cmd required" };
        return { ok: true, data: await exec(m, cmd, { cwd: typeof a.cwd === "string" ? a.cwd : undefined }) };
      }
      case "machine_write": {
        const files = ((a.files ?? []) as { path: string; content: string }[]).slice(0, 60);
        if (!files.length) return { ok: false, data: "files required" };
        return { ok: true, data: await writeFiles(m, files) };
      }
      case "machine_read": {
        if (typeof a.list === "string") return { ok: true, data: await listFiles(m, a.list) };
        const path = String(a.path ?? "");
        if (!path) return { ok: false, data: "path or list required" };
        return { ok: true, data: await readFile(m, path) };
      }
      case "machine_serve": {
        const r = await serve(m, Number(a.port ?? 3000), typeof a.cmd === "string" ? a.cmd : undefined);
        return { ok: true, data: r };
      }
      case "machine_preview": {
        const probe = await exec(m, `curl -s -o /dev/null -w '%{http_code}' -m 5 ${m.previewUrl ?? "http://127.0.0.1:3000/"} || true`);
        return { ok: true, data: { url: m.previewUrl ?? null, http: probe.stdout.trim() } };
      }
      case "machine_transcript": {
        const cur = getMachine(m.id) ?? m;
        return { ok: true, data: { id: cur.id, name: cur.name, previewUrl: cur.previewUrl ?? null, steps: cur.steps.slice(-200) } };
      }
      default:
        return { ok: false, data: "unknown machine tool" };
    }
  } catch (e) {
    return { ok: false, data: `machine error: ${(e as Error).message}` };
  }
}
