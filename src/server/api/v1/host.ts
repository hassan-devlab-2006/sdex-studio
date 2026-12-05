import { NextResponse } from "next/server";
import os from "node:os";
import { describeHost, markReviewed, runShell } from "@/lib/server/shell";
import { installToken } from "@/lib/server/install";
import { CORS } from "@/lib/server/oauth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Where this app would run an agent's command, proven with one real command.
 *
 * On a machine of its own the app answers from that machine and runs the check there. On the hosted
 * app there is no user machine to reach, so it says so and runs nothing.
 */
export async function GET(req: Request) {
  const local = !process.env.VERCEL;
  const host = describeHost();
  const hostname = os.hostname();
  if (!local) {
    return NextResponse.json(
      { local, os: host.os, shell: host.shell, hostname, command: null, output: null, ms: 0 },
      { headers: CORS },
    );
  }
  // A command runs here, so the caller has to hold the install token, whatever kind of client it is.
  const token = await installToken();
  const sent = req.headers.get("x-forge-token") ?? "";
  const cookie = (req.headers.get("cookie") ?? "").match(/(?:^|;\s*)forge_token=([^;]+)/)?.[1] ?? "";
  if (sent !== token && decodeURIComponent(cookie) !== token) {
    return NextResponse.json({ error: "missing install token" }, { status: 401, headers: CORS });
  }
  const command = process.platform === "win32" ? "ver" : "uname -srm; hostname";
  const started = Date.now();
  try {
    const r = await runShell(markReviewed(command, "host.check: fixed string"), { cwd: os.homedir(), timeoutMs: 8000 });
    const output = (r.stdout || r.stderr || "").trim().split("\n").slice(0, 3).join(" · ").slice(0, 300);
    return NextResponse.json(
      { local, os: host.os, shell: host.shell, hostname, command, output, exitCode: r.exitCode, ms: Date.now() - started },
      { headers: CORS },
    );
  } catch (e) {
    return NextResponse.json(
      { local, os: host.os, shell: host.shell, hostname, command, output: `check failed: ${(e as Error).message}`, ms: Date.now() - started },
      { headers: CORS },
    );
  }
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS });
}
