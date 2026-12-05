import fs from "node:fs";
import path from "node:path";
import { get, put } from "@vercel/blob";

/**
 * What the agent says it needed. The model reports through a tool whenever a call failed, a tool it
 * wanted did not exist, a result was not what it expected, or it had to work around something.
 *
 * These are the agent's own words about the product, so they are kept after the session ends: one
 * file per session, newest last, readable by whoever is fixing the editor.
 */

export type AgentReport = {
  id: string;
  at: string;
  session: string;
  /** The tool the complaint is about, when it is about one. */
  tool?: string;
  /** What the agent was trying to do. */
  tried: string;
  /** What went wrong. */
  failed: string;
  /** What it needs instead. */
  need: string;
};

const DIR = path.join(process.env.VERCEL ? "/tmp" : process.cwd(), ".forge-data", "reports");
const BLOB_ON = Boolean(process.env.BLOB_READ_WRITE_TOKEN);
const KEY = (session: string) => `reports/${session}.json`;

function readLocal(session: string): AgentReport[] {
  try {
    const parsed = JSON.parse(fs.readFileSync(path.join(DIR, `${session}.json`), "utf8")) as unknown;
    return Array.isArray(parsed) ? (parsed as AgentReport[]) : [];
  } catch {
    return [];
  }
}

function writeLocal(session: string, rows: AgentReport[]) {
  fs.mkdirSync(DIR, { recursive: true });
  const file = path.join(DIR, `${session}.json`);
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(rows, null, 1));
  fs.renameSync(tmp, file);
}

/** Every report for a session, oldest first. */
export async function listReports(session: string): Promise<AgentReport[]> {
  if (BLOB_ON) {
    try {
      const found = await get(KEY(session), { access: "private", useCache: false });
      if (!found || found.statusCode !== 200) return [];
      const text = await new Response(found.stream).text();
      const parsed = JSON.parse(text) as unknown;
      return Array.isArray(parsed) ? (parsed as AgentReport[]) : [];
    } catch {
      return [];
    }
  }
  return readLocal(session);
}

/** Add one report and hand back the whole list, so the pane can show it without a second read. */
export async function appendReport(report: AgentReport): Promise<AgentReport[]> {
  const rows = [...(await listReports(report.session)), report].slice(-200);
  if (BLOB_ON) {
    await put(KEY(report.session), JSON.stringify(rows), {
      access: "private",
      allowOverwrite: true,
      addRandomSuffix: false,
      contentType: "application/json",
    });
  } else {
    writeLocal(report.session, rows);
  }
  return rows;
}
