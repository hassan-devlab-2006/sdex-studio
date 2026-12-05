import { NextResponse } from "next/server";
import { capabilitiesDoc } from "@/lib/capabilities";

/** Public on purpose: an agent can read this before it has a key. */
export function GET() {
  return NextResponse.json(capabilitiesDoc());
}
