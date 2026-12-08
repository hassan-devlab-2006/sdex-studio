import { NextResponse } from "next/server";
import { allPackStatuses, PACK_CATEGORIES, startPackDownload } from "@/lib/server/assetPacks";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "no-store" };

/** Read every optional category's real install and transfer state. */
export async function GET() {
  return NextResponse.json({ packs: allPackStatuses() }, { headers });
}

/** Start or resume exactly one category; existing verified parts are retained. */
export async function POST(req: Request) {
  let body: { category?: unknown };
  try { body = await req.json() as { category?: unknown }; }
  catch { return NextResponse.json({ error: "send a JSON object with a category" }, { status: 400, headers }); }
  if (typeof body.category !== "string" || !PACK_CATEGORIES.includes(body.category as (typeof PACK_CATEGORIES)[number])) {
    return NextResponse.json({ error: "unknown pack category" }, { status: 400, headers });
  }
  const status = startPackDownload(body.category);
  if (!status) return NextResponse.json({ error: "could not start this pack" }, { status: 500, headers });
  return NextResponse.json(status, { headers });
}
