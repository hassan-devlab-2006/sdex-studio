import type { NextRequest } from "next/server";
import { dispatch } from "@/server/api/router";

/**
 * The API's single entry point. See src/server/api/router.ts for why there is one file and not forty.
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const handle = (req: NextRequest, ctx: { params: Promise<{ path?: string[] }> }) => dispatch(req, ctx);

export const GET = handle;
export const POST = handle;
export const PUT = handle;
export const PATCH = handle;
export const DELETE = handle;
export const HEAD = handle;
export const OPTIONS = handle;
