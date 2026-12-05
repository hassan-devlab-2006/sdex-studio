import { NextResponse } from "next/server";
import { describeComponents } from "@/lib/server/api";

export function GET() {
  return NextResponse.json({ components: describeComponents(), capabilities: "/api/v1/capabilities" });
}
