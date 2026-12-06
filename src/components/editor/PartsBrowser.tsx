"use client";

import { useEffect, useMemo, useState } from "react";
import type { ForgeNode } from "@/lib/ast/types";
import { PIECE_COUNT, PIECE_KINDS, loadKind, type PieceKind, type PieceVariant } from "@/lib/ast/pieces";
import { TEMPLATE_CATALOG } from "@/lib/ast/templates/catalog";
import { PreviewFrame, type PreviewHandlers } from "./Preview";

/**
 * The parts library, for the home screen.
 *
 * The editor has had all 4,119 pieces for a while, but only behind a project: a person with no
 * projects could not see any of them. This is the same library with no project in front of it. A
 * kind opens its pieces, and a piece starts a project with that piece already on the canvas, which
 * is what a new person actually wants: not a whole site, one good block to build on.
 *
 * Kinds load one file at a time (`/parts/<kind>.json`), so opening this page costs one small
 * request and only the kind somebody opens is paid for.
 */

const NOOP: PreviewHandlers = { selectedId: null, onSelect: () => {}, onNodeDragStart: () => {}, onNodeDragOver: () => {}, onNodeDrop: () => {}, onDragEnd: () => {} };

const TEMPLATE_NAME = new Map(TEMPLATE_CATALOG.map((t) => [t.id, t.name]));
const templateName = (id: string) => TEMPLATE_NAME.get(id) ?? id;

/** A piece at the top of its own layout, scaled into a card. */
function PieceThumb({ node, width = 288, height = 118 }: { node: ForgeNode; width?: number; height?: number }) {
  const own = Number.parseFloat(String(node.style.width ?? "")) || 320;
  const scale = Math.min(1, width / own);
  const box = useMemo<ForgeNode>(
    () => ({ ...node, style: { ...node.style, flex: "none", margin: "0", alignSelf: "flex-start" } }),
    [node],
  );
  return (
    <div className="pointer-events-none overflow-hidden" style={{ width, height }}>
      <div style={{ width: width / scale, height: height / scale, transform: `scale(${scale})`, transformOrigin: "top left" }}>
        <div style={{ width: "max-content", minWidth: width / scale }}>
          <PreviewFrame node={box} handlers={NOOP} />
        </div>
      </div>
    </div>
  );
}

/**
 * One piece. The tree is parsed once per card, not once per render: a kind can hold hundreds of
 * pieces and every keystroke in the search box redraws the grid.
 */
function PartCard({ piece, onStart }: { piece: PieceVariant; onStart: (item: { kind: "piece"; name: string; node: ForgeNode }) => void }) {
  const node = useMemo(() => piece.build(), [piece]);
  return (
    <button
      type="button"
      data-testid="part-card"
      onClick={() => onStart({ kind: "piece", name: piece.name, node })}
      className="group flex cursor-pointer flex-col overflow-hidden rounded-[var(--radius-lg)] bg-[var(--bg-raised)] text-left outline-none transition hover:border-[color:var(--line-3)] focus-visible:ring-1 focus-visible:ring-[var(--fg-4)]"
      title={`${piece.trail} · ${piece.nodes} blocks · from ${templateName(piece.from)}`}
    >
      <span className="block w-full overflow-hidden border-b border-[color:var(--bg-3)]">
        <PieceThumb node={node} />
      </span>
      <span className="flex items-start gap-2 px-2.5 py-2">
        <span className="min-w-0">
          <span className="block truncate text-[length:var(--text-md)] font-medium text-[color:var(--fg-1)]">{piece.name}</span>
          <span className="block truncate text-[length:var(--text-sm)] text-[color:var(--fg-3)]">{templateName(piece.from)} · {piece.nodes} blocks</span>
        </span>
        <span className="ml-auto mt-0.5 flex-none rounded-full border border-[color:var(--line-1)] px-2 py-[2px] text-[length:var(--text-xs)] text-[color:var(--fg-2)] opacity-0 transition group-hover:opacity-100">Start</span>
      </span>
    </button>
  );
}

const PAGE = 36;

export function PartsBrowser({ onStart }: { onStart: (item: { kind: "piece"; name: string; node: ForgeNode }) => void }) {
  const [openKindId, setOpenKindId] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [kinds, setKinds] = useState<Record<string, PieceKind>>({});
  const [shown, setShown] = useState(PAGE);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!openKindId || kinds[openKindId]) return;
    let live = true;
    void loadKind(openKindId)
      .then((kind) => { if (live) setKinds((cur) => ({ ...cur, [kind.id]: kind })); })
      .catch(() => { if (live) setError("That kind of part did not load. Try another one."); });
    return () => { live = false; };
  }, [openKindId, kinds]);

  const meta = openKindId ? PIECE_KINDS.find((k) => k.id === openKindId) : null;
  const loaded = openKindId ? kinds[openKindId] : undefined;
  const needle = q.trim().toLowerCase();

  const pieces = useMemo(() => {
    if (!loaded) return [];
    if (!needle) return loaded.variants;
    return loaded.variants.filter((v) => `${v.name} ${templateName(v.from)} ${v.trail}`.toLowerCase().includes(needle));
  }, [loaded, needle]);

  if (!openKindId) {
    return (
      <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-8">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" data-testid="parts-kinds">
          {PIECE_KINDS.map((kind) => (
            <button
              key={kind.id}
              type="button"
              data-testid={`parts-kind-${kind.id}`}
              onClick={() => { setOpenKindId(kind.id); setQ(""); setShown(PAGE); setError(""); }}
              className="group flex flex-col items-start gap-1.5 rounded-[var(--radius-lg)] border border-[color:var(--line-1)] bg-[var(--bg-2)] p-4 text-left transition hover:border-[color:var(--line-3)] hover:bg-[var(--bg-raised)]"
            >
              <span className="flex w-full items-baseline gap-2">
                <span className="truncate text-[length:var(--text-lg)] font-medium text-[color:var(--fg-1)]">{kind.name}</span>
                <span className="ml-auto flex-none rounded-full bg-[var(--bg-4)] px-2 py-[1px] text-[length:var(--text-xs)] text-[color:var(--fg-3)]">{kind.count}</span>
              </span>
              <span className="text-[length:var(--text-sm)] leading-snug text-[color:var(--fg-3)]">{kind.blurb}</span>
              <span className="mt-1 text-[length:var(--text-xs)] text-[color:var(--fg-4)] opacity-0 transition group-hover:opacity-100">Open {kind.count} pieces</span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex-none px-5">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => { setOpenKindId(null); setQ(""); setError(""); }}
            className="flex h-[28px] items-center gap-1.5 rounded-[var(--radius-md)] border border-[color:var(--line-2)] px-2.5 text-[length:var(--text-sm)] text-[color:var(--fg-2)] hover:text-[color:var(--fg-1)]"
          >
            ← All parts
          </button>
          <span className="text-[length:var(--text-lg)] font-medium text-[color:var(--fg-1)]">{meta?.name}</span>
          <span className="rounded-full bg-[var(--bg-4)] px-2 py-[1px] text-[length:var(--text-xs)] text-[color:var(--fg-3)]">{meta?.count}</span>
          <span className="hidden text-[length:var(--text-sm)] text-[color:var(--fg-3)] md:inline">{meta?.blurb}</span>
        </div>
        <div className="mb-3 flex h-[36px] w-full max-w-[420px] items-center rounded-full bg-[var(--bg-raised)] px-4">
          <input
            value={q}
            onChange={(e) => { setQ(e.target.value); setShown(PAGE); }}
            placeholder={`Search ${meta?.count ?? 0} ${(meta?.name ?? "parts").toLowerCase()}`}
            aria-label="Search this kind of part"
            className="w-full bg-transparent text-[length:var(--text-md)] text-[color:var(--fg-2)] outline-none placeholder:text-[color:var(--fg-3)]"
          />
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-8">
        {error && <p className="mb-3 text-[length:var(--text-md)] text-[#f2a0a4]">{error}</p>}
        {!loaded && !error && <p className="mt-10 text-center text-[length:var(--text-md)] text-[color:var(--fg-3)]">Loading {meta?.count} pieces…</p>}
        {loaded && pieces.length === 0 && (
          <p className="mt-10 text-center text-[length:var(--text-md)] text-[color:var(--fg-3)]">Nothing matches “{q}”. Try a different word.</p>
        )}
        {loaded && pieces.length > 0 && (
          <>
            <div className="grid gap-x-4 gap-y-5" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(288px, 1fr))" }}>
              {pieces.slice(0, shown).map((piece) => (
                <PartCard key={piece.id} piece={piece} onStart={onStart} />
              ))}
            </div>
            {pieces.length > shown && (
              <div className="mt-5 flex justify-center">
                <button
                  type="button"
                  onClick={() => setShown((n) => n + PAGE * 2)}
                  className="h-[34px] rounded-[var(--radius-md)] border border-[color:var(--line-2)] px-4 text-[length:var(--text-md)] text-[color:var(--fg-2)] hover:bg-[var(--bg-2)]"
                >
                  Show more ({pieces.length - shown} left)
                </button>
              </div>
            )}
          </>
        )}
        <p className="mt-6 text-center text-[length:var(--text-sm)] text-[color:var(--fg-4)]">{PIECE_COUNT.toLocaleString()} parts, cut from the real product interfaces in the library.</p>
      </div>
    </div>
  );
}
