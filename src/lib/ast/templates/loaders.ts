import type { ForgeNode } from "../types";
import { CATALOG_META } from "./catalog-meta.gen";
import { FAMILY_GENS, DOMAIN_BRANDS } from "@/factory/loaders.gen";

type BuildFn = () => ForgeNode;

const cache = new Map<string, Promise<BuildFn | null>>();
const META_BY_ID = new Map(CATALOG_META.map((m) => [m.id, m]));

async function resolve(src: string, id: string): Promise<BuildFn | null> {
  if (src === "ref") {
    const [m, r, rm] = await Promise.all([import("./composer"), import("./retrofit"), import("./retro-meta")]);
    const ref = m.REFERENCE_BUILDERS.find((x) => x.id === id);
    if (!ref) return null;
    const retro = (rm.RETRO as Record<string, unknown>)[id];
    return retro ? () => r.retrofit(ref.build(), retro as Parameters<typeof r.retrofit>[1]) : ref.build;
  }
  if (src.startsWith("ai2:")) {
    const m = await import("./ai2");
    const b = (m as unknown as Record<string, BuildFn>)[src.slice(4)];
    return b ?? null;
  }
  if (src === "des") {
    const m = await import("./design3");
    const d = m.DESIGN_BUILDS.find((x) => x.id === id);
    return d ? d.build : null;
  }
  if (src === "brand3") {
    const m = await import("./brands");
    const d = m.BRAND_BUILDS.find((x) => x.id === id);
    return d ? d.build : null;
  }
  if (src.startsWith("factory:")) {
    const [, family, domain, brandId] = src.split(":");
    const genLoader = FAMILY_GENS[family];
    const domLoader = DOMAIN_BRANDS[domain];
    if (!genLoader || !domLoader) return null;
    const [gen, mod] = await Promise.all([genLoader(), domLoader()]);
    const list = Object.values(mod)[0] as { id: string }[];
    const brand = list.find((b) => b.id === brandId);
    if (!brand) return null;
    return () => gen.build(brand);
  }
  return null;
}

/** Loads a template's build function on demand, cached per template id. */
export function loadTemplateBuild(id: string): Promise<BuildFn | null> {
  let hit = cache.get(id);
  if (!hit) {
    const meta = META_BY_ID.get(id);
    hit = meta ? resolve(meta.src, id) : Promise.resolve(null);
    cache.set(id, hit);
  }
  return hit;
}

/** Builds the template tree on demand. */
export async function buildCatalogTemplate(id: string): Promise<ForgeNode | null> {
  const build = await loadTemplateBuild(id);
  return build ? build() : null;
}
