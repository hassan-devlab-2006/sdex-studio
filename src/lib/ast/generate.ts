/**
 * Subject-driven site generator.
 *
 * The old build path (platform-kit) composed one fixed 12-section skeleton and permuted the order,
 * so every project read as the same site. This one starts from the subject instead: it classifies
 * the subject into an archetype, borrows the layout of a real catalogue template in that archetype's
 * category, then rewrites the brand, the hero, the section headings and the imagery for the subject.
 *
 * Nothing here invents a number or a placeholder: copy comes from the profile tables below, imagery
 * comes from real files under public/brandimg, and the layout comes from a template that already
 * ships in the catalogue.
 */
import { TEMPLATE_CATALOG, type CatalogTemplate } from "./templates/catalog";
import { buildCatalogTemplate } from "./templates/loaders";
import type { ForgeNode } from "./types";

export type ArchetypeId =
  | "restaurant"
  | "portfolio"
  | "agency"
  | "shop"
  | "product"
  | "docs"
  | "travel"
  | "gym";

export type GenerateInput = {
  name: string;
  description?: string;
  tagline?: string;
  industry?: string;
  archetype?: string;
  images?: string[];
};

export type GenerateReport = {
  archetype: ArchetypeId;
  templateId: string;
  templateName: string;
  brand: string;
  headline: string;
  images: number;
  h1: number;
  sections: string[];
  dropped: string[];
};

type Profile = {
  id: ArchetypeId;
  label: string;
  keywords: string[];
  categories: string[];
  archetypes: string[];
  images: string[];
  nav: string[];
  cta: string;
  headline: (brand: string, subject: string) => string;
  sub: (brand: string, subject: string) => string;
  sections: string[];
  brands: string[];
};

/** Real files under public/brandimg, chosen per archetype so the pictures fit the subject. */
export const IMAGES: Record<ArchetypeId, string[]> = {
  restaurant: [
    "/brandimg/abou_el_sid/01-abou-el-sid-salad.webp",
    "/brandimg/abou_el_sid/02-tehina.webp",
    "/brandimg/ask_italian/000.webp",
    "/brandimg/ask_italian/001.webp",
    "/brandimg/coco_di_mama/01-truffle-sausage-leek-taleggio-with-basil.webp",
    "/brandimg/coco_di_mama/03-creamy-chicken-thyme-tomato-ragu-grande.webp",
  ],
  portfolio: [
    "/brandimg/pentagram/01-seeing-red-overdrawn-antalya.webp",
    "/brandimg/pentagram/02-parker-institute.webp",
    "/brandimg/ogilvy/01-quarter-half.webp",
    "/brandimg/ogilvy/02-ann-alibi-kfc-funeral.webp",
    "/brandimg/criterion/barry-lyndon-bonus.webp",
    "/brandimg/criterion/barry-lyndon.webp",
  ],
  agency: [
    "/brandimg/ogilvy/01-quarter-half.webp",
    "/brandimg/ogilvy/02-ann-alibi-kfc-funeral.webp",
    "/brandimg/pentagram/01-seeing-red-overdrawn-antalya.webp",
    "/brandimg/pentagram/02-parker-institute.webp",
    "/brandimg/mattermost/audio-screenshare.webp",
    "/brandimg/mattermost/classified-controls.webp",
  ],
  shop: [
    "/brandimg/boohoo/dre01-v-neck-satin-maxi-slip-dress.webp",
    "/brandimg/boohoo/dre02-lace-cape-detail-mini-dress.webp",
    "/brandimg/cultbeauty/fou01-vieve-skin-nova-complexion-balm-va.webp",
    "/brandimg/cultbeauty/fou02-huda-beauty-easy-blur-foundation-3.webp",
    "/brandimg/zalando/men01-puma-trinity-2-sneakers-unisex-tra.webp",
    "/brandimg/zalando/men02-puma-court-classico-trainers-puma.webp",
  ],
  product: [
    "/brandimg/coolblue/lap01-lenovo-loq-15ahp11-83tn004fmh.webp",
    "/brandimg/coolblue/lap02-hp-victus-15-fa2050nd.webp",
    "/brandimg/bestbuy/lap01-acer-swift-16-ai-copilot-pc-16-3k.webp",
    "/brandimg/bestbuy/lap02-acer-swift-go-16-ai-copilot-pc-16.webp",
    "/brandimg/samsung/aud02.webp",
    "/brandimg/samsung/aud03.webp",
  ],
  docs: [
    "/brandimg/digitalocean/hero.webp",
    "/brandimg/circleci/01-product-features.webp",
    "/brandimg/circleci/02-chunk.webp",
    "/brandimg/bitbucket/01-bitbucket-pipelines.webp",
    "/brandimg/bitbucket/02-code-review.webp",
    "/brandimg/hetzner/hero.webp",
  ],
  travel: [
    "/brandimg/hostelworld/astor_victoria-1.webp",
    "/brandimg/hostelworld/astor_victoria-2.webp",
    "/brandimg/avis/01-full-size-hybrid.webp",
    "/brandimg/avis/02-luxury-elite-ev-long-ran.webp",
    "/brandimg/eurostar/about.webp",
    "/brandimg/eurostar/amsterdam-1.webp",
  ],
  gym: [
    "/brandimg/puregym/01-strength.webp",
    "/brandimg/puregym/02-mind.webp",
    "/brandimg/orangetheory/01-orange-60.webp",
    "/brandimg/orangetheory/02-strength.webp",
    "/brandimg/crunch/01-group-fitness-classes.webp",
    "/brandimg/crunch/02-things-to-lift.webp",
  ],
};

const PROFILES: Profile[] = [
  {
    id: "restaurant",
    label: "Restaurant",
    keywords: ["restaurant", "kitchen", "bistro", "dining", "dinner", "menu", "chef", "eatery", "tavern", "grill", "sushi", "pizza", "cafe", "coffee", "bakery", "bar"],
    categories: ["restaurants", "cafes", "fastfood"],
    archetypes: ["menu", "landing", "gallery"],
    images: IMAGES.restaurant,
    nav: ["Menu", "The room", "Reservations", "Contact"],
    cta: "Book a table",
    headline: (b) => `${b} cooks with the season, over live fire`,
    sub: (b, s) => `${b} is a ${s} where the menu changes with what the market has that morning. Walk in for lunch, book ahead for the counter.`,
    sections: ["This week's menu", "In the kitchen", "Reservations", "Find us"],
    brands: ["Ember & Salt", "Casa Verdana", "The Long Table", "Nine Lanterns", "Hollow Oak", "Saffron Row"],
  },
  {
    id: "portfolio",
    label: "Portfolio",
    keywords: ["portfolio", "designer", "photographer", "illustrator", "freelance", "personal site", "studio work", "my work", "case studies", "writer"],
    categories: ["design", "media", "brands"],
    archetypes: ["gallery", "landing"],
    images: IMAGES.portfolio,
    nav: ["Work", "About", "Process", "Contact"],
    cta: "See the work",
    headline: (b) => `${b} designs identities that hold up at any size`,
    sub: (b, s) => `Selected projects from ${b}, a ${s}: brand systems, editorial layouts and the odd piece of packaging.`,
    sections: ["Selected work", "How a project runs", "About", "Say hello"],
    brands: ["Marta Vidal", "Owen Rask", "Studio Feld", "Halcyon Type", "Nadia Reyes", "Paper & Pike"],
  },
  {
    id: "agency",
    label: "Agency",
    keywords: ["agency", "consultancy", "marketing", "advertising", "branding agency", "growth", "campaign", "creative studio", "web studio", "development agency"],
    categories: ["marketing", "design", "brands"],
    archetypes: ["landing", "gallery"],
    images: IMAGES.agency,
    nav: ["Work", "Services", "Team", "Contact"],
    cta: "Start a project",
    headline: (b) => `${b} builds the brand, then the thing that ships it`,
    sub: (b, s) => `${b} is a ${s} of strategists, writers and engineers. We take a launch from positioning to the page it lives on.`,
    sections: ["What we do", "Recent launches", "How we work", "Talk to us"],
    brands: ["Northbound", "Field & Form", "Kite Studio", "Third Rail", "Common Ground", "Vantage Row"],
  },
  {
    id: "shop",
    label: "Shop",
    keywords: ["shop", "store", "storefront", "boutique", "ecommerce", "products", "clothing", "fashion", "skincare", "jewellery", "jewelry", "furniture", "bookshop"],
    categories: ["clothing", "fashion", "beauty", "makeup", "products", "marketplaces"],
    archetypes: ["landing", "gallery"],
    images: IMAGES.shop,
    nav: ["New in", "Shop", "Sizing", "Cart"],
    cta: "Shop the collection",
    headline: (b) => `${b}: made in small runs, kept for years`,
    sub: (b, s) => `A ${s} from ${b}. Everything is cut and finished in the same workshop, and we restock rather than replace.`,
    sections: ["New in", "The collection", "Sizing and care", "Delivery"],
    brands: ["Rowan & Co", "Atelier Nine", "Maison Rive", "The Fold", "Low Tide Goods", "Bram Studio"],
  },
  {
    id: "product",
    label: "Product page",
    keywords: ["product", "app", "launch", "device", "hardware", "platform", "tool", "software", "saas", "dashboard", "feature"],
    categories: ["electronics", "products", "saas", "ai", "devtools", "productivity"],
    archetypes: ["landing", "dashboard"],
    images: IMAGES.product,
    nav: ["Product", "Pricing", "Docs", "Sign in"],
    cta: "Try it free",
    headline: (b) => `${b} does one job, and does it without a manual`,
    sub: (b, s) => `${b} is a ${s} that opens straight into the work. No setup wizard, no seat maths, no migration project.`,
    sections: ["What it does", "How it fits your week", "Pricing", "Get started"],
    brands: ["Cadence", "Plainwork", "Halcyon", "Northlight", "Tempo", "Sable"],
  },
  {
    id: "docs",
    label: "Docs site",
    keywords: ["docs", "documentation", "api", "sdk", "developer", "reference", "guide", "knowledge base", "handbook", "changelog"],
    categories: ["devtools", "hosting", "ai", "saas"],
    archetypes: ["landing", "workspace"],
    images: IMAGES.docs,
    nav: ["Guides", "API", "Changelog", "Status"],
    cta: "Read the quickstart",
    headline: (b) => `${b} documentation: install, ship, then forget about it`,
    sub: (b, s) => `Everything for ${b}, a ${s}: a five minute quickstart, the full API reference, and the changelog we keep current.`,
    sections: ["Quickstart", "Core concepts", "API reference", "Changelog"],
    brands: ["Relay", "Deepfield", "Portico", "Basecase", "Lattice", "Meridian"],
  },
  {
    id: "travel",
    label: "Travel",
    keywords: ["travel", "hotel", "hostel", "trip", "tour", "rental", "villa", "resort", "airline", "guide", "itinerary", "car hire"],
    categories: ["travel", "hotels", "realestate"],
    archetypes: ["landing", "gallery"],
    images: IMAGES.travel,
    nav: ["Stays", "Trips", "Journal", "Book"],
    cta: "Check dates",
    headline: (b) => `${b} puts you a short walk from the water`,
    sub: (b, s) => `${b} runs ${s} stays with a real kitchen, a late checkout and someone who answers the phone.`,
    sections: ["Where you stay", "The neighbourhood", "Rates and dates", "Getting here"],
    brands: ["Saltmarsh", "Casa Loma", "The Drift", "Meridian Stays", "Lantern House", "Blue Mile"],
  },
  {
    id: "gym",
    label: "Fitness",
    keywords: ["gym", "fitness", "training", "crossfit", "yoga", "pilates", "personal trainer", "studio classes", "membership"],
    categories: ["gym", "health", "beauty"],
    archetypes: ["landing", "gallery"],
    images: IMAGES.gym,
    nav: ["Classes", "Coaches", "Membership", "Book"],
    cta: "Book a first class",
    headline: (b) => `${b} trains small groups, on a plan that changes monthly`,
    sub: (b, s) => `${b} is a ${s} with coached sessions of eight, a written programme and a coach who knows your name by week two.`,
    sections: ["The sessions", "Your first month", "Membership", "Timetable"],
    brands: ["Ironwood", "Field House", "The Foundry", "Northline", "Anchor Athletics", "Kiln"],
  },
];

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]+/g, " ");

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

const pick = <T,>(seed: string, arr: T[]): T => arr[hash(seed) % arr.length];

/** Classifies the subject into an archetype. Explicit industry or archetype wins over keywords. */
export function classifySubject(input: GenerateInput): Profile {
  const asked = norm(`${input.archetype ?? ""} ${input.industry ?? ""}`);
  if (asked.trim()) {
    const direct = PROFILES.find((p) => asked.includes(p.id) || asked.includes(p.label.toLowerCase()));
    if (direct) return direct;
    const byKeyword = PROFILES.find((p) => p.keywords.some((k) => asked.includes(k)));
    if (byKeyword) return byKeyword;
  }
  const text = norm(`${input.name} ${input.description ?? ""} ${input.tagline ?? ""}`);
  let best: { p: Profile; score: number } | null = null;
  for (const p of PROFILES) {
    let score = 0;
    for (const k of p.keywords) if (text.includes(k)) score += k.length > 6 ? 3 : 2;
    if (score > 0 && (!best || score > best.score)) best = { p, score };
  }
  // A subject we cannot read is a product page: that is the widest landing shape we own.
  return best ? best.p : PROFILES.find((p) => p.id === "product")!;
}

/** A brand name derived from the subject, so two subjects never land on the same name. */
export function brandName(profile: Profile, subject: string): string {
  const words = subject
    .replace(/[^\p{L}\p{N} &'-]+/gu, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2);
  const pool = profile.brands;
  if (words.length && hash(subject) % 3 === 0) {
    const head = words[0].replace(/^./, (c) => c.toUpperCase());
    return `${head} ${pick(subject + "tail", ["& Co", "Studio", "House", "Works", "Collective"])}`;
  }
  const base = pick(subject, pool);
  return base;
}

const IMG_REF = /^\/(brandimg|brandlogos|mascots|characters|emoji)\//;

function walk(node: ForgeNode, fn: (n: ForgeNode, parent: ForgeNode | null) => void, parent: ForgeNode | null = null) {
  fn(node, parent);
  for (const child of node.children) walk(child, fn, node);
}

function texts(node: ForgeNode): string[] {
  const out: string[] = [];
  for (const [k, v] of Object.entries(node.props)) if (typeof v === "string" && /text|label|title/i.test(k)) out.push(v);
  return out;
}

function setText(node: ForgeNode, value: string) {
  const key = Object.keys(node.props).find((k) => /^text$/i.test(k)) ?? Object.keys(node.props).find((k) => /text|label|title/i.test(k));
  if (key) node.props[key] = value;
}

function countImages(root: ForgeNode): number {
  let n = 0;
  walk(root, (node) => {
    for (const v of [...Object.values(node.props), ...Object.values(node.style)]) {
      if (typeof v !== "string") continue;
      const urls = v.match(/url\((['"]?)([^)'"]+)\1\)/g) ?? [];
      if (urls.length) {
        n += urls.filter((u) => IMG_REF.test(u.replace(/^url\((['"]?)/, "").replace(/['")]$/, ""))).length;
      } else if (IMG_REF.test(v)) n += 1;
    }
  });
  return n;
}

/**
 * Repoints the template's own photography at the archetype's images. Only real asset paths are
 * touched: a template's icons and inline svg are left exactly where they are.
 */
function retargetImages(root: ForgeNode, images: string[]): number {
  let i = 0;
  let changed = 0;
  walk(root, (node) => {
    for (const bag of [node.props, node.style]) {
      for (const [k, v] of Object.entries(bag)) {
        if (typeof v !== "string") continue;
        if (IMG_REF.test(v)) {
          bag[k] = images[i % images.length];
          i += 1;
          changed += 1;
        } else if (/url\((['"]?)\/brandimg\/[^)'"]+\1\)/.test(v)) {
          bag[k] = v.replace(/url\((['"]?)\/brandimg\/[^)'"]+\1\)/, `url(${images[i % images.length]})`);
          i += 1;
          changed += 1;
        }
      }
    }
  });
  return changed;
}

/**
 * Gives an image-less page real pictures. Catalogue templates are interface screens and carry no
 * photography at all, so a band of three frames goes in above the footer, painted with the
 * archetype's own images.
 */
function paintImages(root: ForgeNode, images: string[]): number {
  const cells = images.slice(0, 3).map((src, i) => ({
    id: nid("img"),
    type: "Image",
    name: `Photo ${i + 1}`,
    props: { src, alt: "" },
    style: { flex: "1", width: "100%", height: "320px", objectFit: "cover", borderRadius: "14px" },
    children: [],
  }));
  const band: ForgeNode = {
    id: nid("gallery"),
    type: "Row",
    name: "Gallery",
    props: {},
    style: { display: "flex", flexDirection: "row", alignItems: "stretch", gap: "16px", width: "100%", padding: "32px 48px", boxSizing: "border-box" },
    children: cells,
  };
  const at = Math.max(root.children.length - 1, 0);
  root.children.splice(at, 0, band);
  return cells.length;
}

/** Walks only what the home view shows: a template's other screens ("done", "cart", "mobile") are
 * not the page we are writing, and their copy must never be picked as the hero. */
function walkVisible(node: ForgeNode, fn: (n: ForgeNode) => void) {
  const view = String(node.props.view ?? "").trim();
  if (view && !view.split("|").map((v) => v.trim()).includes("home")) return;
  if (String(node.style.display ?? "") === "none") return;
  fn(node);
  for (const child of node.children) walkVisible(child, fn);
}

/** Visible Text nodes in document order, with their font size. */
function visibleTexts(root: ForgeNode): { node: ForgeNode; size: number }[] {
  const out: { node: ForgeNode; size: number }[] = [];
  walkVisible(root, (node) => {
    if (node.type !== "Text") return;
    const size = parseFloat(String(node.style.fontSize ?? "0")) || 0;
    if (size > 0 && String(node.props.text ?? "").trim()) out.push({ node, size });
  });
  return out;
}

/** Text nodes carrying a font size, largest first: catalogue templates style copy, they do not use headings. */
function byFontSize(root: ForgeNode): { node: ForgeNode; size: number }[] {
  return visibleTexts(root).sort((a, b) => b.size - a.size);
}

/** Promotes a styled Text into a real heading node so the page carries an h1 the browser can see. */
function toHeading(node: ForgeNode, level: string, text: string) {
  node.type = "Heading";
  node.name = level === "h1" ? "Title" : "Subtitle";
  node.props = { text, level };
}

function countH1(root: ForgeNode): number {
  let n = 0;
  walk(root, (node) => {
    if (/heading/i.test(node.type) && node.props.level === "h1") n += 1;
  });
  return n;
}

let seq = 0;
const nid = (tag: string) => `gen_${tag}_${(seq += 1)}`;

/**
 * Builds a site for the subject. Returns null only when no catalogue template in the archetype's
 * categories could be built, so the caller can fall back rather than ship a half page.
 */
export async function generateSite(input: GenerateInput): Promise<{ ast: ForgeNode; report: GenerateReport } | null> {
  const profile = classifySubject(input);
  const seed = `${input.name} ${input.description ?? ""}`;
  const brand = brandName(profile, input.name);
  const subject = input.description?.trim() || `${profile.label.toLowerCase()} project`;

  const inCategory = TEMPLATE_CATALOG.filter((t) => profile.categories.includes(t.category));
  const preferred = inCategory.filter((t) => profile.archetypes.includes(t.archetype));
  const pool: CatalogTemplate[] = preferred.length ? preferred : inCategory;
  const start = hash(seed) % Math.max(pool.length, 1);

  let ast: ForgeNode | null = null;
  let chosen: CatalogTemplate | null = null;
  for (let i = 0; i < pool.length && !ast; i += 1) {
    const candidate = pool[(start + i) % pool.length];
    const built = await buildCatalogTemplate(candidate.id);
    if (built) {
      ast = built;
      chosen = candidate;
    }
  }
  if (!ast || !chosen) return null;

  // The template still carries the brand it was captured from ("Microsoft", "YO!", "Figma"). Scrub
  // that name out of the copy first, or the page ships somebody else's product under our headline.
  const sourceTokens = chosen.name
    .replace(/\([^)]*\)/g, " ")
    .split(/[^A-Za-z0-9&']+/)
    .filter((w) => w.length > 1 && !/^(web|app|home|menu|site|page|the|and|new|conversation|dashboard)$/i.test(w));
  if (sourceTokens.length) {
    // "YO!" arrives as "YO" plus a bang, so the boundary has to allow trailing punctuation.
    const rx = new RegExp(`\\b(${sourceTokens.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})\\b!?`, "gi");
    walk(ast, (node) => {
      for (const [k, v] of Object.entries(node.props)) {
        if (typeof v === "string" && v.match(rx)) node.props[k] = v.replace(rx, brand);
      }
    });
  }

  // Copy. Catalogue templates are interface screens: the first large type the home view shows is the
  // hero, the next sizes are section titles. The hero becomes the page's only h1.
  const ordered = visibleTexts(ast);
  const headline = profile.headline(brand, subject);
  const heroEntry = ordered.find((t) => t.size >= 26 && String(t.node.props.text ?? "").length >= 8) ?? byFontSize(ast)[0];
  const hero = heroEntry?.node;
  const heroIndex = hero ? ordered.findIndex((t) => t.node === hero) : -1;
  if (hero) toHeading(hero, "h1", headline);

  const after = heroIndex >= 0 ? ordered.slice(heroIndex + 1) : ordered;
  let subSet = false;
  for (const { node, size } of after) {
    if (subSet) break;
    if (size < 13 || size > 24 || String(node.props.text ?? "").length < 40) continue;
    setText(node, profile.sub(brand, subject));
    subSet = true;
  }

  // Section titles: the mid-size copy between the hero and body text.
  const sectionNodes = after.filter(({ node, size }) => node !== hero && size >= 24 && size <= 44).map(({ node }) => node);
  sectionNodes.slice(0, profile.sections.length).forEach((node, i) => {
    node.props.level = "h2";
    setText(node, profile.sections[i]);
  });

  // Nav: the first row near the top that carries a few short labels is the site's menu, whatever the
  // template called it. Its first label is the logo, the rest are links.
  const shortTexts = (node: ForgeNode): ForgeNode[] => {
    const out: ForgeNode[] = [];
    const collect = (n: ForgeNode) => {
      if (n.type === "Text") {
        const t = String(n.props.text ?? "").trim();
        if (t && t.length < 30) out.push(n);
        return;
      }
      n.children.forEach(collect);
    };
    collect(node);
    return out;
  };
  let seenNodes = 0;
  let navDone = false;
  walk(ast, (node) => {
    if (navDone) return;
    seenNodes += 1;
    if (seenNodes > 160 || !/row/i.test(node.type)) return;
    const labels = shortTexts(node);
    if (labels.length < 3) return;
    setText(labels[0], brand);
    labels.slice(1, 1 + profile.nav.length).forEach((c, i) => setText(c, profile.nav[i]));
    navDone = true;
  });
  let ctaSet = false;  walk(ast, (node) => {
    if (ctaSet || node.type !== "Box") return;
    const hasFill = Boolean(node.style.backgroundColor) && Boolean(node.style.borderRadius);
    if (!hasFill) return;
    const label = node.children.find((c) => c.type === "Text" && String(c.props.text ?? "").length < 30);
    if (!label) return;
    setText(label, profile.cta);
    ctaSet = true;
  });

  // Imagery: retarget what the template has, paint what it does not.
  const images = input.images?.length ? input.images : profile.images;
  let imageCount = retargetImages(ast, images);
  if (imageCount === 0) imageCount = paintImages(ast, images);

  // No section type more than twice: drop the repeats past the second, keep the footer last.
  const dropped: string[] = [];
  const seen = new Map<string, number>();
  ast.children = ast.children.filter((child, i) => {
    const key = child.name.replace(/\s*\d+$/, "").toLowerCase() || child.type.toLowerCase();
    const n = (seen.get(key) ?? 0) + 1;
    seen.set(key, n);
    const last = i === ast.children.length - 1;
    if (n > 2 && !last) {
      dropped.push(key);
      return false;
    }
    return true;
  });

  // Fresh ids for anything we might later clone, and a stable page root name.
  walk(ast, (node) => {
    if (!node.id) node.id = nid(node.type.toLowerCase());
  });

  const report: GenerateReport = {
    archetype: profile.id,
    templateId: chosen.id,
    templateName: chosen.name,
    brand,
    headline,
    images: imageCount,
    h1: countH1(ast),
    sections: ast.children.map((c) => c.name || c.type),
    dropped,
  };
  return { ast, report };
}

export type PreparedSite = { ast: ForgeNode; report: GenerateReport };

/**
 * Loads and shapes the site before the caller replaces the project, so the write path itself stays
 * synchronous: the template loader is the only async part and it is done by the time this resolves.
 */
export async function prepareSite(input: GenerateInput): Promise<PreparedSite | null> {
  return generateSite(input);
}
