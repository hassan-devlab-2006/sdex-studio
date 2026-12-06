import { NextResponse } from "next/server";
import { packStatus, startPackDownload } from "@/lib/server/pack";

export const dynamic = "force-dynamic";

/**
 * The template pack: what is installed, and the switch that installs it.
 *
 * GET answers with the state the button draws itself from, including a run in progress, so a second
 * window sees the same progress rather than starting a second download. POST starts the run and
 * answers at once; the download continues on the server, and the page polls GET while it does.
 */
export async function GET() {
  return NextResponse.json(packStatus(), { headers: { "Cache-Control": "no-store" } });
}

export async function POST() {
  return NextResponse.json(startPackDownload(), { headers: { "Cache-Control": "no-store" } });
}
