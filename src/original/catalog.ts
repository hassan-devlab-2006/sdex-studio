import type { ForgeNode } from "@/lib/ast/types";
import lumenly from "./templates/lumenly.tree.json";

/**
 * The templates the Microsoft Store build ships.
 *
 * Everything here is original work: fictional brands, our own marks and imagery, openly
 * licensed fonts, and copy written for the template. Nothing in this folder is derived from
 * another company's site, logo, photography or mascot, which is what Store policy 11.2 asks
 * for and what the brand library under src/brands cannot offer.
 *
 * The web deployment keeps the brand library. Only the Store build reads this folder.
 */
export type OriginalMeta = {
  id: string;
  name: string;
  category: string;
  categoryLabel: string;
  blurb: string;
  archetype: "workspace" | "dashboard" | "landing" | "gallery" | "menu" | "settings" | "playground" | "trace";
};

export const ORIGINAL_CATALOG: OriginalMeta[] = [
  {
    id: "lumenly_week",
    name: "Lumenly",
    category: "saas",
    categoryLabel: "SaaS admin",
    blurb: "Weekly review landing page: hero, three feature cards, two plans, FAQ, footer. Warm off-white palette, deep green accent.",
    archetype: "landing",
  },
];

export const ORIGINAL_TREES: Record<string, ForgeNode> = {
  lumenly_week: lumenly as unknown as ForgeNode,
};
