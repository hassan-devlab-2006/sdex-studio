/**
 * Shop family schema: supermarkets, makeup/beauty, clothing, marketplaces, electronics, cars.
 * A brand is one JSON file (see samples/ and brief.md). Never invent facts, prices,
 * products, logos or URLs: every product field must come from a source in assets.sources.
 */
export type ShopDomain = "supermarket" | "beauty" | "fashion" | "marketplace" | "electronics" | "automotive";
export const SHOP_DOMAIN_LABELS: Record<ShopDomain, string> = {
  supermarket: "Supermarket",
  beauty: "Makeup & beauty",
  fashion: "Clothing",
  marketplace: "Marketplace",
  electronics: "Electronics",
  automotive: "Cars",
};

export type ShopTheme = {
  bg: string; ink: string; mute: string; line: string; card: string;
  accent: string; accentFg: string; navBg: string; navInk: string; heroBg: string; heroInk: string;
  /** Badge colour for discounts/deals, from the brand's real UI. */
  deal: string;
  /** Success/in-stock colour, from the brand's real UI. */
  stock: string;
  /** The brand site's computed CSS font-family (first family) and the woff2 files it serves, copied to public/brandfonts/<id>/. */
  fontFamily?: string; headFont?: string; headWeight?: string; fontFallback?: string; fontFiles?: { file: string; weight: number }[];
  radius: string; font: "sans" | "serif"; caps: boolean; variant: "split" | "center" | "dark";
};

/**
 * price is "" when you did not see the real price. oldPrice/discount/rating/ratingCount
 * are included only when seen on a listed source. specs are real key/value rows from the
 * product page. url is the real product page URL. v is true ONLY for products whose name
 * and price you saw on a real source listed in assets.sources.
 */
export type ShopProduct = {
  name: string; brand?: string; price: string; oldPrice?: string; discount?: string;
  rating?: string; ratingCount?: string; desc: string; image?: string;
  /** Extra photos of the same product from its page (shown under the main photo). */
  images?: string[];
  specs?: [string, string][]; url?: string; v: boolean;
};
/** icon is an icon id from src/lib/ast/icons.ts (search, cart, phone, tag, cpu, ...). */
export type ShopDepartment = { title: string; icon?: string; products: ShopProduct[] };
export type ShopStore = { name: string; address: string; detail: string };
export type AssetRef = { what: string; url: string };

export type ShopBrand = {
  /** The brand site's real nav labels and the screen each opens (labels without a screen are omitted). */
  nav?: { label: string; go: string }[];
  id: string; domain: ShopDomain; name: string; country: string; site: string; blurb: string;
  /** ISO-style currency code prefix seen on the site, e.g. "EGP". Display only. */
  currency: string;
  /** yes = every product and price was seen on a listed source. partial = some. no = brand is real but products are generic placeholders. Never invent. */
  verified: "yes" | "partial" | "no";
  note: string;
  theme: ShopTheme;
  logo: { text: string; image?: string };
  hero: { headline: string; sub: string; cta: string; cta2: string; image?: string };
  promo?: string;
  /** Optional UI label overrides for non-English sites (keys: shop, about, signIn, cart, viewProduct, addToCart, buyNow, shopByDept, featured, shopAll, viewCart, itemsInCart, backToResults, moreAbout). */
  labels?: Record<string, string>;
  departments: ShopDepartment[];
  /** cities are delivery-city choices shown in the checkout form. */
  checkout: { cities: string[] };
  stores: ShopStore[];
  about: { title: string; body: string };
  /** Brand assets (logo, photos) used for display only. Set stripAssets=true to turn them all into placeholders before any sale. */
  assets: { sources: AssetRef[]; missing: string[] };
};
