import { authorizeMachine, getMachine, hydrateMachine } from "@/lib/server/machine";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * Live transcript for one machine, as Server-Sent Events.
 * The stream re-reads the durable record and pushes every step the caller has not seen yet,
 * so the UI shows exactly what happened in the machine, in order, with timings.
 */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const url = new URL(req.url);
  await hydrateMachine(id);
  const m = authorizeMachine(id, req.headers.get("authorization"), url.searchParams.get("key"));
  if (!m) return new Response("unknown machine or bad key", { status: 401 });
  let sent = Math.max(0, Number(url.searchParams.get("from") ?? "0") || 0);
  const enc = new TextEncoder();
  const started = Date.now();
  const stream = new ReadableStream({
    async start(controller) {
      const push = (obj: unknown) => controller.enqueue(enc.encode(`data: ${JSON.stringify(obj)}\n\n`));
      const tick = async () => {
        await hydrateMachine(id);
        const cur = getMachine(id);
        if (!cur) return false;
        const steps = cur.steps;
        while (sent < steps.length) {
          push({ step: steps[sent], index: sent });
          sent += 1;
        }
        push({ heartbeat: true, previewUrl: cur.previewUrl ?? null, steps: steps.length });
        return true;
      };
      try {
        push({ ready: true, from: sent });
        while (Date.now() - started < 45_000) {
          const alive = await tick();
          if (!alive) break;
          await new Promise((r) => setTimeout(r, 900));
        }
      } catch {
        /* client went away */
      } finally {
        controller.close();
      }
    },
  });
  return new Response(stream, {
    headers: {
      "content-type": "text/event-stream; charset=utf-8",
      "cache-control": "no-store, no-transform",
      connection: "keep-alive",
    },
  });
}
