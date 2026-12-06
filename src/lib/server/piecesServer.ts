import fs from "node:fs/promises";
import path from "node:path";
import { GENERATED_KINDS, PIECE_TOTAL, type GeneratedPiece } from "@/lib/ast/pieces/gen";
import type { ForgeNode } from "@/lib/ast/types";

/**
 * The 4,119-piece parts library, read on the server.
 *
 * The editor has always had these pieces; they are one JSON file per kind under public/parts and
 * the browser fetches a kind when it is opened. An agent driving the app needs the same library,
 * so this reads the same files: from disk when the process has them (the desktop app and a local
 * server), and over HTTP from the deployment when it does not (a serverless function does not get
 * public/ on its disk).
 */

const cache = new Map<string, GeneratedPiece[]>();

const origin = () => process.env.SDEX_ORIGIN || (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "");

async function readKind(kind: string): Promise<GeneratedPiece[]> {
  const hit = cache.get(kind);
  if (hit) return hit;
  let rows: GeneratedPiece[] = [];
  try {
    rows = JSON.parse(await fs.readFile(path.join(process.cwd(), "public", "parts", `${kind}.json`), "utf8")) as GeneratedPiece[];
  } catch {
    /* no disk copy: ask the deployment below */
  }
  if (!rows.length) {
    const base = origin();
    if (base) {
      try {
        const r = await fetch(`${base}/parts/${kind}.json`, { cache: "no-store" });
        if (r.ok) rows = (await r.json()) as GeneratedPiece[];
      } catch {
        /* unreachable: reported as an empty kind, never as a fake piece */
      }
    }
  }
  if (rows.length) cache.set(kind, rows);
  return rows;
}

export const pieceKinds = () => ({
  total: PIECE_TOTAL,
  kinds: GENERATED_KINDS.map((k) => ({ id: k.id, name: k.name, blurb: k.blurb, count: k.count })),
  how: "list_pieces {kind} lists one kind's pieces; add_piece {pieceId} puts one on the page. A kind id comes from this list.",
});

/** One kind's pieces, without their trees: id, name, the template it was cut from and its size. */
export async function listPieces(kind: string, query = "", limit = 60, offset = 0) {
  const id = String(kind ?? "").trim();
  const meta = GENERATED_KINDS.find((k) => k.id === id);
  if (!meta) return { error: `unknown kind "${id}". Kinds: ${GENERATED_KINDS.map((k) => k.id).join(", ")}` };
  const rows = await readKind(id);
  if (!rows.length) return { error: `the pieces for "${id}" could not be read on this server` };
  const q = query.toLowerCase().trim();
  const matched = q ? rows.filter((p) => `${p.name} ${p.trail} ${p.from}`.toLowerCase().includes(q)) : rows;
  const lim = Math.min(Math.max(Number(limit) || 60, 1), 200);
  const off = Math.max(Number(offset) || 0, 0);
  return {
    kind: id,
    name: meta.name,
    total: matched.length,
    offset: off,
    limit: lim,
    returned: matched.slice(off, off + lim).length,
    nextOffset: off + lim < matched.length ? off + lim : null,
    pieces: matched.slice(off, off + lim).map((p) => ({ pieceId: p.id, name: p.name, from: p.from, trail: p.trail, nodes: p.nodes })),
  };
}

/** Resolve one piece to its tree. By id (`nav-12`), or by kind + name / index. */
export async function buildPiece(a: { pieceId?: unknown; id?: unknown; kind?: unknown; name?: unknown; index?: unknown }): Promise<{ ok: true; piece: GeneratedPiece; tree: ForgeNode } | { ok: false; error: string }> {
  const rawId = typeof a.pieceId === "string" ? a.pieceId : typeof a.id === "string" ? a.id : "";
  if (rawId) {
    const kind = rawId.replace(/-\d+$/, "");
    const rows = await readKind(kind);
    const hit = rows.find((p) => p.id === rawId);
    if (hit) return { ok: true, piece: hit, tree: JSON.parse(hit.tree) as ForgeNode };
    return { ok: false, error: `no piece with id "${rawId}". Call list_pieces {kind} for real ids.` };
  }
  const kind = typeof a.kind === "string" ? a.kind : "";
  if (!kind) return { ok: false, error: "name a piece: pieceId from list_pieces, or kind with name or index" };
  const rows = await readKind(kind);
  if (!rows.length) return { ok: false, error: `the pieces for "${kind}" could not be read on this server` };
  const idx = typeof a.index === "number" ? a.index : /^\d+$/.test(String(a.name ?? "")) ? Number(a.name) : -1;
  const hit = idx >= 0 ? rows[idx] : rows.find((p) => p.name.toLowerCase() === String(a.name ?? "").toLowerCase()) ?? rows.find((p) => p.name.toLowerCase().includes(String(a.name ?? "").toLowerCase()));
  if (!hit) return { ok: false, error: `no piece named "${String(a.name ?? "")}" in ${kind}` };
  return { ok: true, piece: hit, tree: JSON.parse(hit.tree) as ForgeNode };
}
