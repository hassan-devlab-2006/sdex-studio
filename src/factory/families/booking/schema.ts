/**
 * Booking family: travel, hotels and real estate.
 * One brand is one JSON file (see brands/<id>.json). The generator in gen.ts turns it
 * into a multi-page interface: search, results, detail, booking form, confirmation.
 *
 * Verified data only. A field is `v: true` only when its name and price were seen on a
 * source listed in assets.sources. Verification wording lives in the data (note, assets),
 * never in the rendered page.
 */

export type Family = "booking";
export type Kind = "hotel" | "flight" | "stay" | "property";

export type Theme = {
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
  radius: string;
  /** Body font stack, real family name first, e.g. "Lora, system-ui, sans-serif". */
  fontFamily: string;
  /** Heading font stack (the site's display face), real family name first. */
  headFont?: string;
  /** Weight for headings, 400 to 800. */
  headWeight?: number;
  caps: boolean;
  variant: "split" | "center" | "dark";
};

export type AssetRef = { what: string; url: string };

/** A top navigation item. view must be one of the generated routes. */
export type NavLink = { label: string; go: string };

/** One field of the search bar. bind is the runtime key the field writes to. */
export type SearchField = { label: string; placeholder: string; bind: string };

/** A filter chip on the results page. Cards that lack the flag carry it in Listing.lacks. */
export type Filter = { label: string; flag: string };

export type Listing = {
  id: string;
  name: string;
  /** Short place label under the name, e.g. "Leicester Square". */
  area: string;
  address: string;
  phone?: string;
  checkIn?: string;
  checkOut?: string;
  rating: string;
  reviews: string;
  /** "" when no price was seen: the page then shows the "see rates" action. */
  price: string;
  per: string;
  tags: string[];
  /** Flags of features this listing does not have, so a filter can hide it. */
  lacks: string[];
  about: string;
  policy: string;
  image?: string;
  images?: string[];
  badge?: string;
  v: boolean;
};

/** A room, fare bundle, unit or viewing slot. */
export type Unit = {
  id: string;
  name: string;
  desc: string;
  price: string;
  per: string;
  feats: string[];
  image?: string;
  v: boolean;
};

/** A priced add-on the guest can put in the basket (breakfast, parking, extra bag). */
export type Extra = { name: string; price: string; desc: string; image?: string; v: boolean };

export type Offer = { title: string; body: string; price?: string; cta: string; go: string };

export type Fact = { label: string; value: string };

export type Place = { id: string; name: string; address: string; meta: string };

export type Faq = { q: string; a: string };

export type BookingBrand = {
  id: string;
  family: Family;
  kind: Kind;
  name: string;
  country: string;
  site: string;
  blurb: string;
  /** yes = every listing, unit and price seen on a listed source. partial = some. no = brand real, products generic. */
  verified: "yes" | "partial" | "no";
  note: string;
  theme: Theme;
  logo: { text: string; image?: string };
  nav: NavLink[];
  promo?: string;
  hero: { eyebrow?: string; headline: string; sub: string; cta: string; cta2: string; image?: string };
  /** Order of the home sections after the hero. Each key once; a brand's own order. */
  homeSections?: ("search" | "listings" | "offers" | "story")[];
  /** Kind-specific button copy. Defaults suit hotels; property brands use their own words. */
  labels?: { stayTitle?: string; hotelLabel?: string; unitLabel?: string; unitHint?: string; stayLabel?: string; arriveLabel?: string; arriveTitle?: string; guestTitle?: string; addonsLabel?: string; emptyBasket?: string; addonsTotal?: string; placesLabel?: string; nightsLabel?: string; guestsLabel?: string; noun?: string; placeCta?: string; continueCta?: string };
  search: { title: string; fields: SearchField[]; places: string[]; nights: string[]; guests: string[]; cta: string };
  filters: Filter[];
  listings: { title: string; sub: string; items: Listing[] };
  units: { title: string; sub: string; items: Unit[] };
  extras: { title: string; sub: string; items: Extra[] };
  book: { title: string; sub: string; arrivals: string[]; fields: { label: string; placeholder: string; bind: string }[]; note: string };
  done: { title: string; sub: string };
  offers: { title: string; items: Offer[] };
  places: { title: string; items: Place[] };
  help: { title: string; items: Faq[] };
  about: { title: string; body: string; points: string[]; image?: string };
  account: { title: string; sub: string };
  assets: { sources: AssetRef[]; missing: string[] };
};
