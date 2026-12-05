import { sessionId } from "@/lib/persist";

/**
 * The agent's complaint about the product, in its own words. It shows in the conversation and is
 * also written to the server log, so the list survives the session and the build can read it.
 */
export type AgentNote = { tool?: string; tried: string; failed: string; need: string };

export async function postReport(note: AgentNote): Promise<void> {
  try {
    await fetch("/api/v1/agent/reports", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ session: sessionId(), ...note }),
    });
  } catch {
    // A report that cannot be stored is still shown in the conversation; it must not fail the turn.
  }
}

/** The tool the model calls to report. It changes nothing in the document. */
export const REPORT_TOOL = {
  name: "report_problem",
  description:
    "Report a problem with the editor itself, in your own words: a tool that failed, a tool you needed and did not have, a result that was not what you expected, or something you had to work around. The person sees this in the conversation, so use it whenever you had to struggle. It changes nothing in the document.",
  parameters: {
    type: "object",
    properties: {
      tool: { type: "string", description: "The tool the problem is about, if it is about one." },
      tried: { type: "string", description: "What you were trying to do." },
      failed: { type: "string", description: "What went wrong." },
      need: { type: "string", description: "What you need instead." },
    },
    required: ["tried", "failed", "need"],
  },
};
