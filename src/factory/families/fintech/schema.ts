/**
 * FINTECH family schema (banks and payments).
 *
 * One brand JSON turns into a multi-page interface: the company's marketing
 * pages plus a working demo of its app. Verification wording lives only in
 * `note` and `assets` (data), never in rendered text.
 */

export type FintechKind = "wallet" | "bank" | "card" | "payments";

export type Link = { label: string; go: string };
/** A home band. Title and sub are the brand's own words from its site. */
export type FintechSection = {
  kind: "products" | "stats" | "cards" | "security" | "text" | "cta";
  title: string;
  sub?: string;
  link?: Link;
  count?: number;
  image?: string;
  /** Layout variant for this band: products list|cols2, stats inline|cards, cards feature, security list|split. */
  style?: string;
  source: string;
};

export type FintechTheme = {
  bg: string;
  ink: string;
  mute: string;
  line: string;
  card: string;
  accent: string;
  accentFg: string;
  navBg: string;
  navInk: string;
  heroBg: string;
  heroInk: string;
  /** App surfaces. Omit to derive from the site surfaces. */
  appBg?: string;
  appCard?: string;
  appInk?: string;
  appMute?: string;
  appLine?: string;
  /** Two colours for the card art gradient. */
  cardArt: [string, string];
  radius: string;
  font: "sans" | "grotesk" | "serif" | "mono";
  caps: boolean;
  variant: "split" | "center" | "dark";
};

/** A product or account. price is the real headline price ("Free", "7 GBP") or "" when you did not see one. */
export type FintechProduct = {
  name: string;
  tagline?: string;
  link?: Link;
  blurb: string;
  price: string;
  features: string[];
  icon?: string;
  v: boolean;
};

export type FintechCard = {
  name: string;
  network: string;
  blurb: string;
  fee: string;
  features: string[];
  image?: string;
  v: boolean;
};

export type FintechFee = { label: string; value: string; note?: string; v: boolean };
export type FintechFeeGroup = { title: string; items: FintechFee[] };

export type FintechStat = { label: string; value: string };
export type FintechPoint = { title: string; body: string; icon?: string };
export type FintechFaq = { q: string; a: string };
export type FintechBranch = { name: string; address: string; hours: string };
export type AssetRef = { what: string; url: string };

export type FintechBrand = {
  id: string;
  family: "fintech";
  kind: FintechKind;
  name: string;
  country: string;
  site: string;
  blurb: string;
  /** yes = every product and price was seen on a listed source. partial = some. no = brand is real but products are generic. */
  verified: "yes" | "partial" | "no";
  note: string;
  theme: FintechTheme;
  /** Home page section order, so no two brands read the same. Keys: hero, products, app, stats, security, cta. */
  /** Language of every visible string. */
  lang: string;
  nav: Link[];
  navCta?: Link;
  footer: { title: string; links: { label: string; go?: string }[] }[];
  sections: FintechSection[];
  /** Inner-page layouts. security: cards (default) | split numbered list. pricing: tables (default) | compare plan columns. */
  pageStyle?: { security?: "cards" | "split" | "grid"; pricing?: "tables" | "compare" };
  pages: Record<"products" | "pricing" | "cards" | "security" | "company" | "help", { title: string; sub: string }>;
  logo: { text: string; image?: string };
  hero: { shape?: "split" | "imageLeft" | "center" | "wide"; headline: string; sub?: string; cta: Link; cta2?: Link; eyebrow?: string; image?: string };
  promo?: string;
  products: FintechProduct[];
  cards: FintechCard[];
  fees: FintechFeeGroup[];
  security: { title: string; body: string; points: FintechPoint[] };
  faq: FintechFaq[];
  stats: FintechStat[];
  about: { title: string; body: string; mission?: string };
  assets: { sources: AssetRef[]; missing: string[] };
};
