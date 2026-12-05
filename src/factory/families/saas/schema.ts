/**
 * SAAS family schema (project management, notes, CRM, email, design).
 * One brand JSON becomes a multi-page marketing site plus a working "start a workspace" flow.
 * Verification wording lives only in `note` and `assets` (data), never in rendered text.
 */
export type SaasKind = "projects" | "notes" | "crm" | "email" | "design" | "docs" | "chat";

export type SaasTheme = {
  bg: string; ink: string; mute: string; line: string; card: string;
  accent: string; accentFg: string; navBg: string; navInk: string; heroBg: string; heroInk: string;
  radius: string; font: "sans" | "serif" | "grotesk" | "mono"; caps: boolean; variant: "split" | "center" | "dark";
  /** Body font stack. The real family name comes first, then the open fallback. */
  fontFamily?: string;
  /** Heading font stack and weight when the site's headings differ from its body. */
  headFont?: string;
  headWeight?: string;
  /** Button corner radius when the site's buttons differ from its cards (for example 100px pills). */
  btnRadius?: string;
  /** Footer background when the real footer is not the dark default (text then uses the page ink). */
  footBg?: string;
};
export type NavLink = { label: string; go: "home" | "product" | "pricing" | "templates" | "resources" | "about" | "contact" | "app" };
/** A product capability. Words come from the brand's own site. image is the brand's own product screenshot. */
export type SaasFeature = { title: string; body: string; image?: string; v: boolean };
/** price is "" when the site publishes none (the card then shows only the brand's own CTA). priceYearly only if the site shows a separate yearly price. */
export type SaasPlan = { name: string; price: string; priceYearly?: string; per: string; blurb: string; feats: string[]; cta: string; badge?: string; v: boolean };
export type SaasItem = { name: string; desc: string; image?: string; price?: string; v: boolean };
/** A department of the library the brand itself shows (templates, integrations, product lines). At least 4 items each. */
export type SaasCategory = { title: string; items: SaasItem[] };
export type SaasResource = { title: string; body: string; image?: string; kind?: string };
/** Header details copied from the live site: announcement bar, centred logo, secondary and primary header buttons. */
export type SaasChrome = { announce?: { tag?: string; text: string; cta: string; go: NavLink["go"] }; centerLogo?: boolean; secondary?: { label: string; go: NavLink["go"] }; primary?: string };
export type SaasBrand = {
  id: string; family: "saas"; domain: string; kind: SaasKind; name: string; country: string; site: string; blurb: string;
  verified: "yes" | "partial" | "no"; note: string;
  theme: SaasTheme;
  chrome?: SaasChrome;
  logo: { text: string; image?: string };
  nav: NavLink[];
  hero: { headline: string; sub: string; cta: string; cta2?: string; image?: string };
  /** The brand's own word for the item library ("Templates", "Integrations", "Apps"). */
  library: { label: string; singular: string; useLabel: string; intro?: string };
  features: SaasFeature[];
  plans: SaasPlan[];
  /** Only set when the site shows a monthly/yearly choice. */
  billing?: { monthly: string; yearly: string };
  categories: SaasCategory[];
  resources: SaasResource[];
  /** Real product screens the brand shows on its own site, in the brand's own words. Needs 3 or more. Builds the in-app screen viewer (route "app"). */
  app?: { label: string; screens: { name: string; desc?: string; image: string }[] };
  faq: { q: string; a: string }[];
  about: { title: string; body: string };
  contact?: { title: string; body: string; cta: string };
  signup: { title: string; cta: string };
  /** Home band order. Allowed: features, plans, library, resources, faq, cta. */
  /** A one-line statement band the brand shows on its home page (for example its customers line). */
  statement?: { title: string; body?: string };
  /** Headline of the closing call-to-action band when the site words it differently from its hero. */
  closing?: { title: string };
  /** Section headings on the home page when the site words them differently from the defaults. */
  homeTitles?: { features?: string; resources?: string };
  sections?: string[];
  assets: { sources: { what: string; url: string }[]; missing: string[] };
};
