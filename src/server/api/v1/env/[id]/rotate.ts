import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { authorizeEnv, newEnvKey, push, saveEnv } from "@/lib/server/envs";
import { CORS } from "@/lib/server/oauth";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * Rotate an environment's owner key and drop every agent token on it.
 * The old key stops working the moment this returns: that is the whole point of a rotation.
 * POST with the current owner key → {key} (shown once).
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const url = new URL(req.url);
  const auth = await authorizeEnv(id, req.headers.get("authorization"), url.searchParams.get("key"));
  if (!auth || auth.as !== "owner") return NextResponse.json({ error: "owner key required" }, { status: 401, headers: CORS });
  const env = auth.env;
  const key = newEnvKey();
  env.keyHash = crypto.createHash("sha256").update(key).digest("hex");
  const dropped = env.agents.length;
  env.agents = [];
  push(env, { kind: "status", by: "platform", text: `Owner key rotated. ${dropped} agent token${dropped === 1 ? "" : "s"} revoked; every agent has to attach again.` });
  await saveEnv(env);
  return NextResponse.json({ envId: env.id, key, revokedAgents: dropped, how: "The previous key and every agent token no longer work. Store this key now: it is shown once." }, { headers: CORS });
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS });
}
