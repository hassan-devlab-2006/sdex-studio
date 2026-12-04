/**
 * Mobility family: automotive, property/real estate, marketplaces and car rental / travel.
 * One brand is one JSON file in brands/<id>.json. gen.ts turns it into a multi page interface.
 * Rules: real brands only, nothing invented. A price is "" unless the real site publishes it.
 * `v` is true only when the item's name (and price, if any) was seen on a source in assets.sources.
 * Verification wording lives in the data (note, assets), never in the rendered page.
 */
export type Domain = "autos" | "homes" | "classifieds" | "trips";
export type Mode = "buy" | "rent" | "classified" | "book";

export type Theme = {
  bg: string; ink: string; mute: string; line: string; card: string;
  accent: string; accentFg: string; navBg: string; navInk: string; heroBg: string; heroInk: string;
  radius: string;
  /** A single-word CSS font family (or a short stack) the real site uses, e.g. "Arial". */
  font: string;
  /** Full CSS stack: the real family first, then an open stand-in, then system fallbacks. Used for all text. */
  fontFamily: string;
  /** Optional separate heading family and weight. */
  headFont?: string;
  headWeight?: string;
  /** Open (OFL) font files shipped unmodified under public/brandfonts/<id>/. */
  linkInk?: string;
  fontFiles?: { family: string; weight: string; file: string }[];
  caps: boolean;
  variant: "split" | "center" | "dark";
};
export type AssetRef = { what: string; url: string };
export type Spec = { label: string; value: string };

export type Item = {
  name: string;
  /** Short line under the name as the real site shows it: location, trim, vehicle class, route. */
  sub: string;
  /** "" unless the real site publishes a price for this item. */
  price: string;
  per: string;
  desc: string;
  /** Spec rows exactly as the real site words them (mileage, bedrooms, seats). Empty array when none were seen. */
  specs: Spec[];
  image?: string;
  images?: string[];
  /** Only a badge the real site shows, in its own word. */
  badge?: string;
  /** Tags used by the brand's filter chips (see filters[].match). */
  tags?: string[];
  v: boolean;
};

export type MobilityBrand = {
  id: string;
  family: "mobility";
  domain: Domain;
  mode: Mode;
  name: string;
  country: string;
  site: string;
  blurb: string;
  verified: "yes" | "partial" | "no";
  note: string;
  theme: Theme;
  logo: { text: string; image?: string };
  /** Top navigation. go is one of: browse, saved, places, help, about, enquire. cat optionally opens a department. */
  nav: { label: string; go: "browse" | "saved" | "places" | "help" | "about" | "enquire"; cat?: number }[];
  promo?: string;
  hero: { eyebrow?: string; headline: string; sub: string; cta: string; cta2: string; image?: string };
  /** The search panel: department chips write the department, the button opens browse on it. */
  search: { title: string; cta: string; chipsLabel: string };
  /** Chips on the browse page that hide items lacking the matching tag. */
  filters: { label: string; match: string }[];
  /** At least 4 items per department. */
  departments: { title: string; sub: string; items: Item[] }[];
  services: { title: string; items: { title: string; body: string; cta: string; go: "browse" | "places" | "enquire" | "help" | "about" }[] };
  places: { title: string; items: { name: string; address: string; meta: string }[] };
  faq: { title: string; items: { q: string; a: string }[] };
  enquiry: { title: string; sub: string; cta: string; fields: { label: string; placeholder: string; bind: string }[]; note: string };
  done: { title: string; sub: string };
  about: { title: string; body: string; points: string[]; image?: string };
  labels: {
    noun: string; saveCta: string; savedCta: string; enquireCta: string; savedTitle: string; emptySaved: string;
    photoFit?: "contain" | "cover"; ui?: Record<string, string>; browseTitle: string; specsTitle: string; descTitle: string;
  };
  assets: { sources: AssetRef[]; missing: string[] };
};
