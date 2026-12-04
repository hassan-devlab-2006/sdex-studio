import type { ForgeNode } from "@/lib/ast/types";
import { FAMILIES } from "./families/registry.gen";
import HIDDEN from "./hidden-brands.json";

/** Brands with no real photos of their own are hidden from the library until their photos arrive (reversible). */
const HIDDEN_SET = new Set<string>(HIDDEN as string[]);

export type FactoryTemplate = { id: string; name: string; domain: string; domainLabel: string; blurb: string; build: () => ForgeNode };
/** Every family (src/factory/families/<family>/) contributes its brands as library templates. Wired by scripts/factory-families.ts. */
export const FACTORY_TEMPLATES: FactoryTemplate[] = FAMILIES.flatMap((f) =>
  Object.entries(f.brands).flatMap(([domain, list]) =>
    list.filter((b: any) => !HIDDEN_SET.has(b.id)).map((b: any) => ({ id: "brand_" + b.id, name: b.name as string, domain, domainLabel: f.domains[domain], blurb: b.blurb as string, build: () => f.build(b) }))));
export const FACTORY_BRANDS: any[] = FAMILIES.flatMap((f) => Object.values(f.brands).flat());
