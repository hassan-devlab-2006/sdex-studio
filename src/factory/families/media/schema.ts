/**
 * MEDIA family (streaming video and music) - canonical content schema.
 * One brand = one JSON file in brands/media/. gen.ts consumes ONLY these types.
 * Follows the pattern of src/factory/schema.ts (food family). FROZEN once used by the integrator.
 */
export type MediaKind = "music" | "video";
export type MediaMode = "subscribe" | "store";

export type Theme = {
  bg: string; ink: string; mute: string; line: string; card: string;
  accent: string; accentFg: string; navBg: string; navInk: string;
  heroBg: string; heroInk: string; radius: number;
  font: "sans" | "serif"; caps: boolean;
  fontFamily?: string;           // font contract: body stack, REAL family name first, then close open match, then system fallbacks
  headFont?: string;             // heading stack (defaults to fontFamily)
  headWeight?: string;           // heading weight (defaults to "800")
  variant: "split" | "center" | "dark";
};

export type Track = { name: string; dur: string; v: boolean };

export type Title = {
  id: string;                    // slug, also used as the select flag value
  name: string;                  // album / film / series title
  artist: string;                // artist (music) or director (video)
  year: string;
  meta: string;                  // "13 songs, 1 hr 14 min" or "2023 / 125 min / Drama"
  kind: "album" | "playlist" | "film" | "series";
  typeLabel?: string;             // override for the Type row label, e.g. "Customer story"
  desc: string;                  // real blurb from the brand's site, "" when none was seen
  price?: string;                // store mode only: "14.99" (number only), from the brand's site
  image?: string;                // local cached cover/poster path
  poster?: string;               // optional second real image (tall art) for cards and the title-page card
  tracks: Track[];               // [] for films
  line?: string;                 // copyright or rights line, when the brand shows one
  v: boolean;
};

export type Rail = { title: string; refs: string[] }; // refs are Title ids

export type Plan = {
  id: string;                    // slug, used as the plan flag value
  name: string;
  price: string;                 // "12.99" (number only)
  per: string;                   // "/month", "per month after trial"
  blurb: string;
  feats: string[];               // real feature bullets from the brand's site
  cta: string;
  hot?: boolean;
  v: boolean;
};

export type Feature = { title: string; body: string };

export type MediaBrand = {
  id: string;                    // slug
  domain: "media";
  kind: MediaKind;
  mode: MediaMode;
  name: string;
  country: string;
  site: string;                  // homepage URL (source of record)
  blurb: string;                 // real line from the site
  verified: string;              // YYYY-MM-DD the data was checked against the live site
  note: string;                  // one line: what was verified and where
  theme: Theme;
  nav?: { label: string; go: string }[]; // the brand's REAL nav labels; entries whose screen the family does not render are hidden, never faked
  logo: { text: string; image?: string };
  hero: { headline: string; sub: string; cta: string; cta2: string; image?: string; focus?: string };
  promo?: string;                // real promo line, e.g. trial offer
  rails: Rail[];
  titles: Title[];
  plans: Plan[];
  features: Feature[];           // real feature rows from the site
  about: { title: string; body: string };
  assets: { sources: { label: string; url: string; local?: string }[]; missing: string[] };
};
