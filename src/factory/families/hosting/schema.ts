/** Hosting family brand record. Data only: the generator renders exactly what is here, nothing else. */
export type HostTheme = {
  bg: string; ink: string; mute: string; line: string; card: string;
  accent: string; accentFg: string; navBg: string; navInk: string; heroBg: string; heroInk: string;
  radius: string;
  /** The site's real font family name (single word, e.g. "Inter"), used first in the stack with a system fallback. */
  fontFamily?: string;
  /** The site's real heading font family (computed on h1/h2) and weight, when different from the body font. */
  headFont?: string; headWeight?: string;
  font: "sans" | "serif"; caps: boolean; variant: "split" | "center" | "dark";
};
export type HostSpec = { k: string; v: string };
/** One plan, server, product or service. price is "" unless the real site publishes it; v is true only for price/name seen on a listed source. */
export type HostItem = {
  name: string; price: string; per?: string; desc: string;
  specs?: HostSpec[]; features?: string[];
  /** Only a badge the real site shows, in its own word. */
  badge?: string;
  /** Label of the real call to action, when the site names one. */
  cta?: string;
  image?: string; v: boolean;
};
export type HostDept = { title: string; blurb?: string; image?: string; items: HostItem[] };
/** Route targets: dept-N (department N, from 0), domains, regions, support, about, signin, cart. */
export type HostNav = { label: string; go: string };
export type HostBrand = {
  id: string; domain: string; name: string; country: string; site: string; blurb: string;
  verified: "yes" | "partial" | "no"; note: string;
  theme: HostTheme;
  logo: { text: string; image?: string };
  nav: HostNav[];
  hero: { headline: string; sub: string; cta: string; ctaGo?: string; cta2?: string; cta2Go?: string; image?: string; imageW?: number; imageH?: number };
  promo?: string;
  departments: HostDept[];
  /** Real TLD price list (only when the brand's site publishes one). */
  domains?: { title: string; sub?: string; cta?: string; tlds: { tld: string; price: string; per?: string }[] };
  /** Home page feature blocks in the order the real front page shows them. */
  sections?: { title: string; body?: string; items?: { title: string; text?: string }[] }[];
  regions?: { title?: string; items: { name: string; place: string }[] };
  support?: { title: string; blurb?: string; faq?: { q: string; a: string }[] };
  about: { title: string; body: string };
  assets: { sources: { what: string; url: string }[]; missing: string[] };
};
