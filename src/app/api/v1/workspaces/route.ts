import { NextResponse } from "next/server";
import { createBlocked, clientFingerprint } from "@/lib/server/guard";
import { createWorkspace } from "@/lib/server/store";
import { createError } from "@/app/api/v1/projects/route";

/** Create a workspace: the account container. Its key controls every project inside it and nothing outside it. */
export async function POST(req: Request) {
  if (createBlocked(req, "workspace")) return NextResponse.json({ error: "too many workspaces created, try later" }, { status: 429, headers: { "retry-after": "600" } });
  try {
    const { workspace, key } = await createWorkspace(clientFingerprint(req));
    return NextResponse.json({ id: workspace.id, key, connectionCode: `${workspace.id}.${key}`, note: "Full control of this whole account, and nothing outside it. Shown once." }, { status: 201 });
  } catch (e) {
    return createError(e);
  }
}
