import type { ForgeNode } from "../types";
import { GENERATED_KINDS, PIECE_TOTAL, type GeneratedPiece } from "./gen";

/**
 * The parts library, built from the real templates rather than drawn by hand.
 *
 * Every piece is a sub-tree lifted unchanged from one of the catalogue's templates: the chat shell
 * from the template that has a chat, the nav from the one that has that nav. `from` names the
 * template it came from and `trail` the path inside it, so a piece can always be traced back.
 *
 * Pieces live one module per kind under ./gen and load on demand: the panel shows every kind and its
 * count immediately, and only pays for the pieces of the kind you open.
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

export type KindMeta = { id: string; name: string; blurb: string; count: number };

export type PieceKind = KindMeta & { variants: PieceVariant[] };

/** Every kind with its count, in the order a person builds a screen in. No pieces loaded. */
export const PIECE_KINDS: KindMeta[] = GENERATED_KINDS.map(({ id, name, blurb, count }) => ({ id, name, blurb, count }));

export const PIECE_COUNT = PIECE_TOTAL;

export const PIECE_KIND_COUNT = PIECE_KINDS.length;

const toVariant = (piece: GeneratedPiece): PieceVariant => ({
  id: piece.id,
  name: piece.name,
  from: piece.from,
  trail: piece.trail,
  nodes: piece.nodes,
  build: () => JSON.parse(piece.tree) as ForgeNode,
});

const loaded = new Map<string, Promise<PieceKind>>();

export type PartsLoader = (kindId: string) => Promise<GeneratedPiece[]>;

/** The browser fetches a kind's file from the app it is already running in; tests read it from disk. */
let loader: PartsLoader = async (kindId) => {
  const response = await fetch(`/parts/${kindId}.json`);
  if (!response.ok) throw new Error(`parts/${kindId}: ${response.status}`);
  return (await response.json()) as GeneratedPiece[];
};

export function configurePartsLoader(next: PartsLoader): void {
  loader = next;
  loaded.clear();
}

/** Load one kind's pieces, once. */
export function loadKind(kindId: string): Promise<PieceKind> {
  const hit = loaded.get(kindId);
  if (hit) return hit;
  const meta = PIECE_KINDS.find((kind) => kind.id === kindId);
  if (!meta) return Promise.reject(new Error(`no kind ${kindId}`));
  const promise = loader(kindId).then((pieces) => ({ ...meta, variants: pieces.map(toVariant) }));
  loaded.set(kindId, promise);
  return promise;
}

/** Every kind with its pieces: for tests, the audit and the render sheets. */
export async function loadAllKinds(): Promise<PieceKind[]> {
  return Promise.all(PIECE_KINDS.map((kind) => loadKind(kind.id)));
}

export function kindMeta(kindId: string): KindMeta | undefined {
  return PIECE_KINDS.find((kind) => kind.id === kindId);
}

/** Search kinds by name and blurb. Piece names are searched once a kind is open. */
export function searchKinds(query: string): KindMeta[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return PIECE_KINDS;
  return PIECE_KINDS.filter((kind) => `${kind.name} ${kind.blurb}`.toLowerCase().includes(needle));
}
