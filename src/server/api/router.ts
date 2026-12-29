import type { NextRequest } from "next/server";

/**
 * One handler for the whole API.
 *
 * Every route that used to be its own file is now a module here, found by its pattern. The reason is
 * practical: a serverless host counts each route file as a function and stops at twelve, while the
 * product itself is a standalone Next server inside the desktop app, where the number of routes is
 * nobody's business. Folding them into one entry keeps the same URLs and the same handlers.
 */

import * as m0 from "./health";
import * as m1 from "./img/[id]";
import * as m2 from "./mcp";
import * as m3 from "./upload";
import * as m4 from "./v1/agent/chat";
import * as m5 from "./v1/agent/key";
import * as m6 from "./v1/agent/reports";
import * as m7 from "./v1/capabilities";
import * as m8 from "./v1/components";
import * as m9 from "./v1/docs";
import * as m10 from "./v1/env/[id]/act";
import * as m11 from "./v1/env/[id]/attach";
import * as m12 from "./v1/env/[id]/messages";
import * as m13 from "./v1/env/[id]/report";
import * as m14 from "./v1/env/[id]/rotate";
import * as m15 from "./v1/env/[id]";
import * as m16 from "./v1/env/[id]/turns";
import * as m17 from "./v1/env";
import * as m18 from "./v1/health";
import * as m19 from "./v1/import";
import * as m20 from "./v1/projects/[id]/activity";
import * as m21 from "./v1/projects/[id]/export";
import * as m22 from "./v1/projects/[id]/kit";
import * as m23 from "./v1/projects/[id]/nodes/[nodeId]";
import * as m24 from "./v1/projects/[id]/nodes";
import * as m25 from "./v1/projects/[id]/ops";
import * as m26 from "./v1/projects/[id]/preview";
import * as m27 from "./v1/projects/[id]";
import * as m28 from "./v1/projects/[id]/share/rotate";
import * as m29 from "./v1/projects";
import * as m30 from "./v1/sync/claim";
import * as m31 from "./v1/sync";
import * as m32 from "./v1/tasks/[id]/report";
import * as m33 from "./v1/tasks";
import * as m34 from "./v1/workspaces/[id]/adopt";
import * as m35 from "./v1/workspaces/[id]/projects/[pid]";
import * as m36 from "./v1/workspaces/[id]/projects";
import * as m37 from "./v1/workspaces/[id]/trash";
import * as m38 from "./v1/workspaces";
import * as m39 from "./v1/ws/[id]/events";
import * as m40 from "./v1/ws/[id]/exec";
import * as m41 from "./v1/ws/[id]/files";
import * as m42 from "./v1/ws/[id]";
import * as m43 from "./v1/ws/[id]/serve";
import * as m44 from "./v1/ws/[id]/stop";
import * as m45 from "./v1/ws";
import * as m46 from "./v1/host";
import * as m47 from "./v1/pack";
import * as m48 from "./v1/pack/templates";
import * as m49 from "./v1/project-previews/[id]";
import * as mLinked from "./v1/linked";

type Route = {
  pattern: string;
  params: string[];
  module: Record<string, unknown>;
};

const ROUTES: Route[] = [
  { pattern: "health", params: [], module: m0 },
  { pattern: "img/:id", params: ["id"], module: m1 },
  { pattern: "mcp", params: [], module: m2 },
  { pattern: "upload", params: [], module: m3 },
  { pattern: "v1/agent/chat", params: [], module: m4 },
  { pattern: "v1/agent/key", params: [], module: m5 },
  { pattern: "v1/agent/reports", params: [], module: m6 },
  { pattern: "v1/capabilities", params: [], module: m7 },
  { pattern: "v1/components", params: [], module: m8 },
  { pattern: "v1/docs", params: [], module: m9 },
  { pattern: "v1/env/:id/act", params: ["id"], module: m10 },
  { pattern: "v1/env/:id/attach", params: ["id"], module: m11 },
  { pattern: "v1/env/:id/messages", params: ["id"], module: m12 },
  { pattern: "v1/env/:id/report", params: ["id"], module: m13 },
  { pattern: "v1/env/:id/rotate", params: ["id"], module: m14 },
  { pattern: "v1/env/:id", params: ["id"], module: m15 },
  { pattern: "v1/env/:id/turns", params: ["id"], module: m16 },
  { pattern: "v1/env", params: [], module: m17 },
  { pattern: "v1/health", params: [], module: m18 },
  { pattern: "v1/host", params: [], module: m46 },
  { pattern: "v1/pack", params: [], module: m47 },
  { pattern: "v1/pack/templates", params: [], module: m48 },
  { pattern: "v1/import", params: [], module: m19 },
  { pattern: "v1/projects/:id/activity", params: ["id"], module: m20 },
  { pattern: "v1/projects/:id/export", params: ["id"], module: m21 },
  { pattern: "v1/projects/:id/kit", params: ["id"], module: m22 },
  { pattern: "v1/projects/:id/nodes/:nodeId", params: ["id", "nodeId"], module: m23 },
  { pattern: "v1/projects/:id/nodes", params: ["id"], module: m24 },
  { pattern: "v1/projects/:id/ops", params: ["id"], module: m25 },
  { pattern: "v1/projects/:id/preview", params: ["id"], module: m26 },
  { pattern: "v1/projects/:id", params: ["id"], module: m27 },
  { pattern: "v1/projects/:id/share/rotate", params: ["id"], module: m28 },
  { pattern: "v1/projects", params: [], module: m29 },
  { pattern: "v1/sync/claim", params: [], module: m30 },
  { pattern: "v1/sync", params: [], module: m31 },
  { pattern: "v1/tasks/:id/report", params: ["id"], module: m32 },
  { pattern: "v1/tasks", params: [], module: m33 },
  { pattern: "v1/workspaces/:id/adopt", params: ["id"], module: m34 },
  { pattern: "v1/workspaces/:id/projects/:pid", params: ["id", "pid"], module: m35 },
  { pattern: "v1/workspaces/:id/projects", params: ["id"], module: m36 },
  { pattern: "v1/workspaces/:id/trash", params: ["id"], module: m37 },
  { pattern: "v1/workspaces", params: [], module: m38 },
  { pattern: "v1/ws/:id/events", params: ["id"], module: m39 },
  { pattern: "v1/ws/:id/exec", params: ["id"], module: m40 },
  { pattern: "v1/ws/:id/files", params: ["id"], module: m41 },
  { pattern: "v1/ws/:id", params: ["id"], module: m42 },
  { pattern: "v1/ws/:id/serve", params: ["id"], module: m43 },
  { pattern: "v1/ws/:id/stop", params: ["id"], module: m44 },
  { pattern: "v1/ws", params: [], module: m45 },
  { pattern: "v1/project-previews/:id", params: ["id"], module: m49 },
  { pattern: "v1/linked", params: [], module: mLinked },
];

const METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"] as const;

function match(segments: string[]): { route: Route; params: Record<string, string> } | null {
  for (const route of ROUTES) {
    const parts = route.pattern.split("/");
    if (parts.length !== segments.length) continue;
    const params: Record<string, string> = {};
    let ok = true;
    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];
      if (part.startsWith(":")) {
        params[part.slice(1)] = decodeURIComponent(segments[i]);
        continue;
      }
      if (part !== segments[i]) {
        ok = false;
        break;
      }
    }
    if (ok) return { route, params };
  }
  return null;
}

export async function dispatch(req: NextRequest, ctx: { params: Promise<{ path?: string[] }> }): Promise<Response> {
  const { path: segments = [] } = await ctx.params;
  const found = match(segments);
  if (!found) return Response.json({ error: "no such endpoint" }, { status: 404 });
  const method = req.method.toUpperCase();
  const handler = found.route.module[method];
  if (typeof handler !== "function") {
    const allowed = METHODS.filter((name) => typeof found.route.module[name] === "function");
    return Response.json({ error: "method not allowed" }, { status: 405, headers: { Allow: allowed.join(", ") } });
  }
  return (handler as (req: NextRequest, ctx: { params: Promise<Record<string, string>> }) => Promise<Response>)(req, { params: Promise.resolve(found.params) });
}
