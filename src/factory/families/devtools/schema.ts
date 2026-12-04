/**
 * Developer-tools family schema: code hosting, CI, docs, API and editor products.
 * One brand = one JSON file in src/brands/devtools/<id>.json (see brand.schema.json).
 * Family-owned file. Shared files are untouched.
 *
 * Honesty model: verified yes = every name, price and copy line was seen on a source in assets.sources.
 * partial = some. no = brand is real but copy is generic. v (per item/feature/plan) is true ONLY for what was seen.
 * Price is "" unless the site publishes one. Notes and sources are data only, never rendered.
 */
export type DevKind = "host" | "ci" | "docs" | "api" | "editor" | "platform";
export const DEV_KIND_LABELS: Record<DevKind, string> = { host: "Code hosting", ci: "CI and delivery", docs: "Docs", api: "API", editor: "Editor and IDE", platform: "Developer platform" };

export type Theme = {
  bg: string; ink: string; mute: string; line: string; card: string;
  accent: string; accentFg: string; navBg: string; navInk: string; heroBg: string; heroInk: string;
  radius: string;
  /** sans | serif | mono, or a FONTS id from src/lib/ast/fonts.ts (inter, geist, segoe, system, roboto, helvetica, georgia ...). */
  font: string;
  /** Data only: the brand's real typeface name (for the record, never rendered). */
  fontNote?: string;
  /** Real body family first, then an open fallback, e.g. "Lato, system-ui, sans-serif". */
  fontFamily?: string;
  /** Heading family and weight (same stack rules). */
  headFont?: string; headWeight?: string;
  /** Optional family for the brand name next to the logo mark. */
  logoFont?: string;
  /** "invert": the nav sign-up button uses the nav ink as fill and the nav background as text (dark navs with a light button). */
  navButton?: string;
  caps: boolean; variant: "split" | "center" | "dark";
};
export type Spec = { label: string; value: string };
/** One product, plan add-on, download or tool. price only if the site publishes it. */
export type Item = { name: string; price: string; desc: string; image?: string; specs?: Spec[]; cta?: string; v: boolean };
export type Department = { title: string; blurb?: string; items: Item[] };
export type Feature = { title: string; body: string; image?: string; v: boolean };
export type Plan = { name: string; price: string; per: string; blurb: string; feats: string[]; cta: string; hot?: boolean; /** true: the button adds the plan to the cart (flat licence or fixed fee) */ buy?: boolean; v: boolean };
export type DocPage = { title: string; body: string[]; code?: string };
export type DocSection = { title: string; pages: DocPage[] };
export type Project = { name: string; desc: string; meta?: string[]; image?: string; v: boolean };
export type Download = { platform: string; note: string; cta: string; v: boolean };
export type AssetRef = { what: string; url: string };

export type DevBrand = {
  id: string; domain: "devtools"; name: string; country: string; site: string; blurb: string;
  kind: DevKind;
  verified: "yes" | "partial" | "no";
  note: string;
  theme: Theme;
  logo: { text: string; image?: string; wide?: boolean; ratio?: number };
  hero: { headline: string; sub: string; cta: string; cta2: string; ctaPage?: string; cta2Page?: string; image?: string };
  /** Top navigation labels the real site uses, mapped to generator pages: features, products, pricing, docs, projects, download, contact, about. */
  nav: { label: string; page: string; go?: string }[];
  /** Sign-in and sign-up labels as the real site words them. */
  auth: { login: string; signup: string; /** page the sign-up button opens when the real site's button goes elsewhere (for example Buy opens pricing) */ signupPage?: string };
  home?: { order?: ("products" | "features" | "plans" | "projects")[]; productsTitle?: string; featuresTitle?: string; plansTitle?: string; projectsTitle?: string; closingTitle?: string; closingCta?: string };
  categories: Department[];
  features: Feature[];
  plans: Plan[];
  docs?: { title: string; intro?: string; searchLabel?: string; sections: DocSection[] };
  projects?: { title: string; searchLabel?: string; actions?: { label: string; on: string }[]; items: Project[] };
  download?: { title: string; items: Download[] };
  contact?: { title: string; body?: string; submit: string };
  about: { title: string; body: string };
  assets: { sources: AssetRef[]; missing: string[] };
};
