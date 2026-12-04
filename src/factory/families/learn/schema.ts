/**
 * Brand record for the "learn" family: education, SaaS, hosting, gym and marketing sites.
 * One brand = one JSON file: src/brands-learn/<id>.json. See brief.md.
 *
 * `v` is true ONLY for an entry whose name and its listed details (price when the brand sells it,
 * otherwise duration/format/specs) were read on a real source listed in assets.sources.
 * `verified` is the brand-level summary: yes = every item and plan is v, partial = some, no = none.
 * Never invent a course, a plan, a price, a spec, a URL or a quote.
 */

export type LearnKind = "education" | "saas" | "hosting" | "gym" | "marketing";
export const KIND_LABELS: Record<LearnKind, string> = {
  education: "Education",
  saas: "SaaS product",
  hosting: "Hosting & cloud",
  gym: "Gym & fitness",
  marketing: "Marketing & agency",
};

export type LearnTheme = {
  bg: string; ink: string; mute: string; line: string; card: string;
  accent: string; accentFg: string; accentText?: string; navBg: string; navInk: string; heroBg: string; heroInk: string;
  radius: string; font: "sans" | "serif"; fontFamily?: string; headFont?: string; headWeight?: string; logoFont?: string; logoWeight?: string; caps: boolean; variant: "split" | "center" | "dark";
};

/** A course, a cloud plan, a class, a service or a case study. `kind` is the group/tab it belongs to. */
export type LearnItem = {
  name: string;
  kind: string;
  /** One line of real detail: duration and size for a course, specs for a server plan, schedule for a class. */
  meta: string;
  desc: string;
  /** Real price when the brand sells this on its own. "" when it is included in a plan. */
  price: string;
  /** Real curriculum or included features, one per line. Optional. */
  bullets?: string[];
  image?: string;
  v: boolean;
};

export type LearnPlan = {
  name: string;
  /** Real price for the default billing period. "" only when the brand publishes no price. */
  price: string;
  per: string;
  /** Real price for the other billing period, shown when the page is switched to monthly. Optional. */
  monthly?: string;
  monthlyPer?: string;
  blurb: string;
  feats: string[];
  hot?: boolean;
  badge?: string;
  cta: string;
  v: boolean;
};

export type AssetRef = { what: string; url: string };

export type LearnBrand = {
  /** The company's real nav labels; a label with no screen is hidden. */
  featuresTitle?: string;
  nav?: { label: string; go: string }[];
  id: string;
  kind: LearnKind;
  name: string;
  country: string;
  site: string;
  blurb: string;
  verified: "yes" | "partial" | "no";
  /** Where the data came from and what is missing. Data only, never rendered. */
  note: string;
  theme: LearnTheme;
  logo: { text: string; image?: string };
  hero: { headline: string; sub: string; cta: string; cta2: string; image?: string; ctaGo?: string; cta2Go?: string };
  promo?: string;
  /** Width divided by height of the brand's item screenshots. Cards frame every image at this ratio. */
  imageAspect?: number;
  /** Real customer or learner names shown as a proof strip. Only names the site itself claims. */
  proof?: { title: string; names: string[] };
  stats: { label: string; value: string; sub?: string }[];
  features: { title: string; body: string; icon: string }[];
  items: LearnItem[];
  itemLabels: { list: string; one: string; cta: string };
  /** Tab labels; each must equal an item.kind, in the order they should appear. */
  groups: string[];
  plans: LearnPlan[];
  /** Labels for the billing switch, e.g. annual ("Billed annually") and monthly. */
  billing?: { annual: string; monthly: string; note: string };
  /** Plan comparison table: first column is the feature name, the rest match plan names. */
  matrix?: { head: string[]; rows: string[][] };
  faq: { q: string; a: string }[];
  testimonials?: { quote: string; who: string; role: string }[];
  regions?: { code: string; city: string; country: string; slug?: string }[];
  schedule?: { day: string; rows: { time: string; name: string; coach: string; spots: string; price?: string }[] }[];
  docs?: { title: string; steps: string[]; code?: string };
  locations?: { name: string; address: string; hours: string }[];
  about: { title: string; body: string };
  assets: { sources: AssetRef[]; missing: string[] };
};
