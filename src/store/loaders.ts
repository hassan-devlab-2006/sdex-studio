import type { ForgeNode } from "../types";
import { CATALOG_META } from "./catalog-meta.gen";
import { ORIGINAL_TREES } from "@/original/catalog";

/**
 * Store build loader. Same three exports the editor uses, backed only by src/original.
 *
 * The web build's loader resolves "ref", "ai2:", "des", "brand3" and "factory:" entries, which
 * means it imports the modules that recreate real brands' sites. None of that is reachable here,
 * so those modules can be dropped from the Store tree and cannot end up in the installer.
 */
type BuildFn = () => ForgeNode;

const cache = new Map<string, Promise<BuildFn | null>>();
const META_BY_ID = new Map(CATALOG_META.map((m) => [m.id, m]));

async function resolve(src: string, id: string): Promise<BuildFn | null> {
  if (src !== "original") return null;
  const tree = ORIGINAL_TREES[id];
  return tree ? () => tree : null;
}

export function loadTemplateBuild(id: string): Promise<BuildFn | null> {
  let hit = cache.get(id);
  if (!hit) {
    const meta = META_BY_ID.get(id);
    hit = meta ? resolve(meta.src, id) : Promise.resolve(null);
    cache.set(id, hit);
  }
  return hit;
}

/** Node ids have to be unique inside a template. Same rule as the web build. */
export function uniqueIds(root: ForgeNode): ForgeNode {
  const seen = new Set<string>();
  const walk = (node: ForgeNode): ForgeNode => {
    let id = node.id;
    if (seen.has(id)) {
      let n = 2;
      while (seen.has(`${node.id}_${n}`)) n += 1;
      id = `${node.id}_${n}`;
    }
    seen.add(id);
    const children = node.children.map(walk);
    return id === node.id && children.every((child, i) => child === node.children[i]) ? node : { ...node, id, children };
  };
  return walk(root);
}

export async function buildCatalogTemplate(id: string): Promise<ForgeNode | null> {
  const build = await loadTemplateBuild(id);
  return build ? uniqueIds(build()) : null;
}
