import { ELEMENT_GROUPS } from "../element-styles";
import type { PieceKind } from "./primitives";
import { chatKind } from "./chat";
import { settingsKind, sidebarItemKind, sidebarKind } from "./panels";
import { headersKind, searchKind, tabsKind, toolbarsKind } from "./chrome";
import { authKind, filtersKind, formsKind } from "./forms";
import { dashboardsKind, pricingKind, tablesKind } from "./data";
import { emptyKind, modalsKind, notificationsKind, onboardingKind } from "./feedback";
import { commentsKind, mediaKind, profileKind } from "./people";

/**
 * The piece library, as one browsable panel: a kind, then its siblings.
 *
 * The nine element kinds that shipped first (buttons, cards, inputs, labels, navigation, blocks,
 * fields, feedback, overlays) are the same definitions the palette already used — they are carried
 * across here rather than rewritten, so nothing that worked stops working. Everything else is new
 * and built from the same registered element types, so every piece inserts, takes children, drags
 * and exports with no special case.
 */

const ELEMENT_BLURBS: Record<string, string> = {
  buttons: "Solid, outline, ghost, pill and icon buttons.",
  cards: "Flat, bordered, stat, media and pricing cards.",
  inputs: "Text fields, search, textarea and labelled fields.",
  badges: "Status labels, counts and dots.",
  navigation: "Bars, breadcrumbs and nav rows.",
  blocks: "Testimonials, stats and grouped content blocks.",
  fields: "Checkboxes, toggles, radios, sliders and codes.",
  feedback: "Banners, progress and loading placeholders.",
  overlays: "Modal, menu, tooltip and drawer.",
};

/** The original nine kinds, exposed through the same shape as the new ones. */
const elementKinds: PieceKind[] = ELEMENT_GROUPS.map((group) => ({
  id: `elements-${group.id}`,
  name: group.name,
  blurb: ELEMENT_BLURBS[group.id] ?? `${group.name} in several styles.`,
  variants: group.items.map((item) => ({ id: item.id, name: item.name, build: item.build })),
}));

const order = ["buttons", "inputs", "labels", "cards", "fields", "navigation", "blocks", "feedback", "overlays"];
const sortedElements = [...elementKinds].sort((a, b) => order.indexOf(a.id.replace("elements-", "")) - order.indexOf(b.id.replace("elements-", "")));

/** One panel, kinds in the order a person builds a screen in. */
export const PIECE_KINDS: PieceKind[] = [
  chatKind,
  settingsKind,
  sidebarKind,
  sidebarItemKind,
  headersKind,
  toolbarsKind,
  formsKind,
  tabsKind,
  tablesKind,
  dashboardsKind,
  searchKind,
  filtersKind,
  pricingKind,
  mediaKind,
  commentsKind,
  notificationsKind,
  modalsKind,
  emptyKind,
  onboardingKind,
  profileKind,
  authKind,
  ...sortedElements,
];

export const PIECE_COUNT = PIECE_KINDS.reduce((total, kind) => total + kind.variants.length, 0);

export const PIECE_KIND_COUNT = PIECE_KINDS.length;

export function kindById(kindId: string): PieceKind | undefined {
  return PIECE_KINDS.find((kind) => kind.id === kindId);
}

/** Every variant in the library, flattened, for search and for tests. */
export function allPieces(): { kind: PieceKind; variant: PieceKind["variants"][number] }[] {
  return PIECE_KINDS.flatMap((kind) => kind.variants.map((variant) => ({ kind, variant })));
}

export function pieceById(id: string): { kind: PieceKind; variant: PieceKind["variants"][number] } | undefined {
  return allPieces().find((entry) => entry.variant.id === id);
}

/** Case-insensitive search over kind names and piece names: the panel's search box uses this. */
export function searchPieces(query: string): PieceKind[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return PIECE_KINDS;
  return PIECE_KINDS.map((kind) => {
    if (kind.name.toLowerCase().includes(needle)) return kind;
    const variants = kind.variants.filter((variant) => variant.name.toLowerCase().includes(needle));
    return variants.length ? { ...kind, variants } : null;
  }).filter((kind): kind is PieceKind => Boolean(kind));
}

export type { PieceKind, PieceVariant } from "./primitives";
