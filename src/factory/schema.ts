/**
 * FROZEN FILE. Domain agents must not edit anything under src/factory/ or scripts/factory-*.
 * A brand is one JSON file: src/brands/<domain>/<slug>.json. See src/factory/briefs/.
 */
export type Domain = string; // domains are declared per family in src/factory/families/<family>/family.json

export type Theme = {
  bg: string; ink: string; mute: string; line: string; card: string;
  accent: string; accentFg: string; navBg: string; navInk: string; heroBg: string; heroInk: string;
  radius: string; font: "sans" | "serif"; caps: boolean; variant: "split" | "center" | "dark";
  /** Real body and heading font stacks (first name is the brand font; woff2 under public/brandfonts/<id>/). */
  fontFamily?: string; headFont?: string; headWeight?: string;
};
/** price is "" when you did not see the real price. v is true ONLY for items whose name and price you saw on a real source listed in assets.sources. */
export type FoodItem = { name: string; price: string; desc: string; image?: string; v: boolean };
export type AssetRef = { what: string; url: string };
export type FoodBrand = {
  id: string; domain: Domain; name: string; country: string; site: string; blurb: string;
  mode: "order" | "reserve" | "shop";
  /** yes = every product and price was seen on a listed source. partial = some. no = brand is real but products are generic placeholders. Never invent. */
  verified: "yes" | "partial" | "no";
  note: string;
  theme: Theme;
  logo: { text: string; image?: string };
  hero: { headline: string; sub: string; cta: string; cta2: string; image?: string };
  promo?: string;
  /** Landing sections in the order this brand's own site shows them. The generator renders exactly these. */
  sections?: { kind: string; variant?: string; title?: string; body?: string; cta?: string; cta2?: string; count?: number; items?: { name?: string; text?: string; label?: string; detail?: string }[] }[];
  categories: { title: string; items: FoodItem[] }[];
  /** Optional: omit (or []) when the brand publishes no store list; nothing is shown then. */
  locations?: { name: string; address: string; hours: string }[];
  /** The real nav labels. go = menu | locations | about | cart | reserve; entries whose screen does not exist are hidden. */
  nav?: { label: string; go: string }[];
  about: { title: string; body: string };
  /** Brand assets (logo, photos) used for display only. Set stripAssets=true to turn them all into placeholders before any sale. */
  assets: { sources: AssetRef[]; missing: string[] };
};
