import type { ForgeNode } from "../types";
import { GENERATED_KINDS, GENERATED_PIECES } from "./pieces.gen";

/**
 * The parts library, built from the real templates rather than drawn by hand.
 *
 * Every piece is a sub-tree lifted unchanged from one of the catalogue's templates: the chat
 * shell from the template that has a chat, the nav from the one that has that nav. `from` names
 * the template it came from and `trail` the path inside it, so a piece can always be traced back.
 * The trees themselves live in pieces.gen.ts, produced by scripts/build-pieces.mts.
 */
export type PieceVariant = {
  id: string;
  name: string;
  /** Template id the piece was cut from. */
  from: string;
  /** Path inside that template, e.g. "Home screen / Sidebar". */
  trail: string;
  nodes: number;
  build: () => ForgeNode;
};

export type PieceKind = { id: string; name: string; blurb: string; variants: PieceVariant[] };

/** One panel, kinds in the order a person builds a screen in. */
export const PIECE_KINDS: PieceKind[] = GENERATED_KINDS.map((kind) => ({
  id: kind.id,
  name: kind.name,
  blurb: kind.blurb,
  variants: GENERATED_PIECES.filter((piece) => piece.kind === kind.id).map((piece) => ({
    id: piece.id,
    name: piece.name,
    from: piece.from,
    trail: piece.trail,
    nodes: piece.nodes,
    build: () => JSON.parse(piece.tree) as ForgeNode,
  })),
}));

export const PIECE_COUNT = GENERATED_PIECES.length;

export const PIECE_KIND_COUNT = PIECE_KINDS.length;

export function kindById(kindId: string): PieceKind | undefined {
  return PIECE_KINDS.find((kind) => kind.id === kindId);
}

/** Every variant in the library, flattened, for search and for tests. */
export function allPieces(): { kind: PieceKind; variant: PieceVariant }[] {
  return PIECE_KINDS.flatMap((kind) => kind.variants.map((variant) => ({ kind, variant })));
}

export function pieceById(id: string): { kind: PieceKind; variant: PieceVariant } | undefined {
  return allPieces().find((entry) => entry.variant.id === id);
}

/** Case-insensitive search over kind names, piece names and the template a piece came from. */
export function searchPieces(query: string): PieceKind[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return PIECE_KINDS;
  return PIECE_KINDS.map((kind) => {
    if (kind.name.toLowerCase().includes(needle)) return kind;
    const variants = kind.variants.filter((variant) =>
      variant.name.toLowerCase().includes(needle) || variant.from.toLowerCase().includes(needle),
    );
    return variants.length ? { ...kind, variants } : null;
  }).filter((kind): kind is PieceKind => Boolean(kind));
}
