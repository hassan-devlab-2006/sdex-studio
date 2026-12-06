import type { ForgeNode, ForgeProject } from "../types";
import { ICON_MAP } from "../icons";
import { extractFrom, fixIcons, reid, unplace, type Candidate, type KindRule } from "./rules";

/**
 * Parts cut out of the user's own projects, kept in this browser.
 *
 * Same rules as the shipped library: a part is a real sub-tree of the project it came from, matched
 * by the same walk and the same fingerprinting. Nothing is uploaded and nothing leaves the machine:
 * the trees are written to localStorage under one key, so a saved part is still there after a
 * restart and can be dropped into any other project.
 */
export type SavedPart = {
  id: string;
  kindId: string;
  kindName: string;
  name: string;
  /** Project id the part was cut from. */
  from: string;
  fromName: string;
  trail: string;
  nodes: number;
  savedAt: number;
  tree: string;
};

const KEY = "forge.userParts.v1";
const LIMIT = 150;

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

const defaultStore = (): Store | null => (typeof window === "undefined" ? null : window.localStorage);

export function loadSavedParts(store: Store | null = defaultStore()): SavedPart[] {
  if (!store) return [];
  try {
    const raw = store.getItem(KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((part): part is SavedPart => Boolean(part) && typeof (part as SavedPart).tree === "string");
  } catch {
    return [];
  }
}

export type SaveResult = { ok: true; part: SavedPart; parts: SavedPart[] } | { ok: false; reason: "full" | "duplicate" | "unavailable"; parts: SavedPart[] };

/** Save a part the panel cut out of a project. The same design saved twice is a duplicate, not a second row. */
export function savePart(input: { rule: KindRule; candidate: Candidate; project: ForgeProject }, store: Store | null = defaultStore()): SaveResult {
  const parts = loadSavedParts(store);
  if (!store) return { ok: false, reason: "unavailable", parts };
  const known = new Set(Object.keys(ICON_MAP));
  const tree = JSON.stringify(reid(unplace(fixIcons(input.candidate.node, known)), `u${Date.now().toString(36)}`));
  const duplicate = parts.find((part) => part.kindId === input.rule.id && part.from === input.project.id && part.trail === input.candidate.trail);
  if (duplicate) return { ok: false, reason: "duplicate", parts };
  if (parts.length >= LIMIT) return { ok: false, reason: "full", parts };
  const part: SavedPart = {
    id: `saved-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e4).toString(36)}`,
    kindId: input.rule.id,
    kindName: input.rule.name,
    name: input.candidate.node.name.trim(),
    from: input.project.id,
    fromName: input.project.name,
    trail: input.candidate.trail,
    nodes: input.candidate.nodes,
    savedAt: Date.now(),
    tree,
  };
  const next = [part, ...parts];
  try {
    store.setItem(KEY, JSON.stringify(next));
  } catch {
    return { ok: false, reason: "full", parts };
  }
  return { ok: true, part, parts: next };
}

export function deletePart(id: string, store: Store | null = defaultStore()): SavedPart[] {
  const next = loadSavedParts(store).filter((part) => part.id !== id);
  try {
    store?.setItem(KEY, JSON.stringify(next));
  } catch {
    /* a failed write leaves the old list, which is the safe outcome */
  }
  return next;
}

export function savedPartNode(part: SavedPart): ForgeNode {
  return JSON.parse(part.tree) as ForgeNode;
}

export type ProjectParts = { rule: KindRule; pieces: Candidate[]; ms: number; scanned: number };

/** Cut a project into candidate parts, and time it so the panel can say what it cost. */
export function extractProjectParts(project: ForgeProject, cap = 6): ProjectParts[] {
  const started = typeof performance !== "undefined" ? performance.now() : Date.now();
  const found = extractFrom(project.ast, project.id, project.name, cap);
  const ms = (typeof performance !== "undefined" ? performance.now() : Date.now()) - started;
  return found.map((entry) => ({ ...entry, ms, scanned: count(project.ast) }));
}

const count = (node: ForgeNode): number => 1 + node.children.reduce((total, child) => total + count(child), 0);
