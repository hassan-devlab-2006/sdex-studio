/**
 * A whole site, not one page.
 *
 * Each archetype is the list of pages a person expects from that kind of business (restaurant: home,
 * menu, about, contact; docs: home, quickstart, reference, changelog), and each page is an ordered list
 * of section-kit sections with its own copy. Nav, footer and every call to action carry the screen id
 * they lead to, so a built site can be walked end to end. scripts/sections-proof.mts fails on a link
 * that points at a page which does not exist.
 *
 * The design direction (type pairing, palette, radius, spacing) comes from the subject too, so two
 * projects cannot share a look.
 */
import { FONTS } from "./fonts";
import { SECTIONS, type Copy, type Ctx, type Design, type PageLink, type SectionName } from "./sections";
import type { ForgeNode } from "./types";

export type SiteInput = { name: string; description?: string; industry?: string; archetype?: string };

type Archetype = "restaurant" | "portfolio" | "agency" | "shop" | "product" | "docs" | "travel" | "gym";

const KEYWORDS: Record<Archetype, string[]> = {
  restaurant: ["restaurant", "kitchen", "bistro", "dining", "menu", "chef", "eatery", "grill", "sushi", "pizza", "cafe", "coffee", "bakery", "bar"],
  portfolio: ["portfolio", "designer", "photographer", "illustrator", "freelance", "personal site", "my work", "case studies", "writer"],
  agency: ["agency", "consultancy", "marketing", "advertising", "branding", "growth", "campaign", "creative studio", "web studio"],
  shop: ["shop", "store", "boutique", "ecommerce", "clothing", "fashion", "skincare", "jewellery", "jewelry", "furniture", "bookshop"],
  product: ["product", "app", "launch", "device", "hardware", "platform", "tool", "software", "saas", "dashboard"],
  docs: ["docs", "documentation", "api", "sdk", "developer", "reference", "guide", "handbook", "changelog"],
  travel: ["travel", "hotel", "hostel", "trip", "tour", "rental", "villa", "resort", "airline", "itinerary", "car hire"],
  gym: ["gym", "fitness", "training", "crossfit", "yoga", "pilates", "personal trainer", "membership"],
};

/**
 * Clean photography only: every frame below was looked at, and any picture with a visible logo,
 * wordmark or product branding is not here. The caption is written from what is in the frame, so a
 * caption can never sit under the wrong picture.
 */
const PHOTOS: Record<Archetype, { src: string; caption: string }[]> = {
  restaurant: [
    { src: "/brandimg/abou_el_sid/02-tehina.webp", caption: "Hummus with olive oil and paprika, bread from the oven" },
    { src: "/brandimg/zaatar_w_zeit/001.webp", caption: "Labneh with olives, olive oil and thyme" },
    { src: "/brandimg/abou_el_sid/04-bessara.webp", caption: "Vine leaves stuffed with rice and herbs" },
    { src: "/brandimg/zaatar_w_zeit/003.webp", caption: "Shakshuka, eggs baked in tomato and pepper" },
    { src: "/brandimg/abou_el_sid/05-kobeba.webp", caption: "Kibbeh, fried bulgur shells, split open to show the pine nuts" },
    { src: "/brandimg/abou_el_sid/03-baba-ghanoug.webp", caption: "Baba ghanoush, aubergine smoked over the flame" },
  ],
  portfolio: [
    { src: "/brandimg/pentagram/01-seeing-red-overdrawn-antalya.webp", caption: "Exhibition wall, two visitors reading the panels" },
    { src: "/brandimg/ogilvy/01-quarter-half.webp", caption: "Shop window, two woven chairs and a red ladder" },
    { src: "/brandimg/ogilvy/04-caution-hot-collab.webp", caption: "Campaign still life, a single chilli on white" },
    { src: "/brandimg/criterion/barry-lyndon.webp", caption: "Film still, candlelight and a wide frame" },
    { src: "/brandimg/criterion/lost-highway.webp", caption: "Film still, a face in close-up" },
    { src: "/brandimg/criterion/trainspotting.webp", caption: "Film still, a figure on a stairwell" },
  ],
  shop: [
    { src: "/brandimg/boohoo/dre01-v-neck-satin-maxi-slip-dress.webp", caption: "Satin slip dress, bias cut, in ochre" },
    { src: "/brandimg/boohoo/dre02-lace-cape-detail-mini-dress.webp", caption: "Lace mini dress with a cape sleeve" },
    { src: "/brandimg/boohoo/dre03-burnout-ruffle-strap-slip-dress.webp", caption: "Burnout slip dress with ruffle straps" },
    { src: "/brandimg/boohoo/dre04-chiffon-godet-hem-mini-dress.webp", caption: "Chiffon dress with a godet hem" },
  ],
  travel: [
    { src: "/brandimg/eurostar/amsterdam-2.webp", caption: "Canal houses at dusk, ten minutes from the door" },
    { src: "/brandimg/eurostar/amsterdam-3.webp", caption: "The old harbour, walked in an afternoon" },
    { src: "/brandimg/hostelworld/generator_amsterdam-1.webp", caption: "The street the house sits on" },
    { src: "/brandimg/hostelworld/astor_victoria-1.webp", caption: "Bunk room, made up with linen and a reading light" },
  ],
  gym: [
    { src: "/brandimg/puregym/01-strength.webp", caption: "The strength floor, before the evening session" },
    { src: "/brandimg/orangetheory/02-strength.webp", caption: "Coached strength work, eight to a session" },
    { src: "/brandimg/crunch/01-group-fitness-classes.webp", caption: "Group conditioning on the rowers" },
    { src: "/brandimg/puregym/04-step.webp", caption: "Steps, bands and a coach watching form" },
  ],
  agency: [
    { src: "/brandimg/ogilvy/01-quarter-half.webp", caption: "Retail display, woven seating on a tiled floor" },
    { src: "/brandimg/pentagram/01-seeing-red-overdrawn-antalya.webp", caption: "Exhibition graphics, installed" },
    { src: "/brandimg/ogilvy/04-caution-hot-collab.webp", caption: "Campaign poster, one object on a red field" },
    { src: "/brandimg/criterion/barry-lyndon.webp", caption: "Film still, used in a launch film" },
  ],
  docs: [],
  product: [],
};

const PALETTES: Omit<Design, "display" | "body" | "radius" | "gap">[] = [
  { bg: "#fbf9f6", surface: "#ffffff", alt: "#f4efe8", text: "#1d1a17", muted: "#6b635b", border: "#e5ddd2", accent: "#b4441f", accentText: "#fffaf5", dark: false },
  { bg: "#0e0f12", surface: "#16181d", alt: "#1f2229", text: "#f4f5f7", muted: "#9aa0aa", border: "#2a2e36", accent: "#8b96ff", accentText: "#0b0c10", dark: true },
  { bg: "#f7f9fb", surface: "#ffffff", alt: "#eef3f8", text: "#0f1720", muted: "#5b6b7b", border: "#dde6ef", accent: "#1f6feb", accentText: "#ffffff", dark: false },
  { bg: "#0f1410", surface: "#17201a", alt: "#1f2b22", text: "#f1f5f1", muted: "#9db0a2", border: "#27352c", accent: "#7bd88f", accentText: "#0b120d", dark: true },
  { bg: "#fdfbf7", surface: "#ffffff", alt: "#f6f0e5", text: "#201b12", muted: "#7a6c56", border: "#e8dfcd", accent: "#8a6d3b", accentText: "#ffffff", dark: false },
  { bg: "#111014", surface: "#191820", alt: "#221f2b", text: "#f5f3f8", muted: "#a49fb4", border: "#2c2838", accent: "#c084fc", accentText: "#120c1a", dark: true },
  { bg: "#f8f8f6", surface: "#ffffff", alt: "#efefea", text: "#14140f", muted: "#6b6b62", border: "#e0e0d8", accent: "#2f6b4f", accentText: "#ffffff", dark: false },
  { bg: "#0b1016", surface: "#121922", alt: "#1a232e", text: "#eef3f8", muted: "#93a3b4", border: "#22303d", accent: "#38bdf8", accentText: "#04121b", dark: true },
];

const DISPLAY = ["playfair", "impact", "georgia", "narrow", "garamond", "palatino", "times", "trebuchet"];
const BODY = ["inter", "geist", "helvetica", "segoe", "roboto", "system", "verdana", "tahoma"];
const RADII = [0, 4, 10, 16, 24];
const GAPS = [16, 20, 24, 32];

const hash = (s: string): number => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
};
const pick = <T,>(seed: string, arr: T[]): T => arr[hash(seed) % arr.length];
const stack = (id: string) => FONTS.find((f) => f.id === id)?.stack ?? "Inter, system-ui, sans-serif";

export function designFor(seed: string): Design {
  const pal = pick(seed + "palette", PALETTES);
  return { ...pal, display: stack(pick(seed + "display", DISPLAY)), body: stack(pick(seed + "body", BODY)), radius: pick(seed + "radius", RADII), gap: pick(seed + "gap", GAPS) };
}

export function classify(input: SiteInput): Archetype {
  const asked = `${input.industry ?? ""} ${input.archetype ?? ""}`.toLowerCase();
  const text = `${input.name} ${input.description ?? ""}`.toLowerCase();
  for (const [id, words] of Object.entries(KEYWORDS) as [Archetype, string[]][]) {
    if (asked.includes(id)) return id;
  }
  let best: { id: Archetype; score: number } | null = null;
  for (const [id, words] of Object.entries(KEYWORDS) as [Archetype, string[]][]) {
    let score = 0;
    for (const w of words) if (text.includes(w)) score += w.length > 6 ? 3 : 2;
    if (score && (!best || score > best.score)) best = { id, score };
  }
  return best ? best.id : "product";
}

const BRANDS: Record<Archetype, string[]> = {
  restaurant: ["Ember & Salt", "Casa Verdana", "The Long Table", "Nine Lanterns", "Hollow Oak", "Saffron Row"],
  portfolio: ["Marta Vidal", "Owen Rask", "Studio Feld", "Halcyon Type", "Nadia Reyes", "Paper & Pike"],
  agency: ["Northbound", "Field & Form", "Kite Studio", "Third Rail", "Common Ground", "Vantage Row"],
  shop: ["Rowan & Co", "Atelier Nine", "Maison Rive", "The Fold", "Low Tide Goods", "Bram Studio"],
  product: ["Cadence", "Plainwork", "Halcyon", "Northlight", "Tempo", "Sable"],
  docs: ["Relay", "Deepfield", "Portico", "Basecase", "Lattice", "Meridian"],
  travel: ["Saltmarsh", "Casa Loma", "The Drift", "Meridian Stays", "Lantern House", "Blue Mile"],
  gym: ["Ironwood", "Field House", "The Foundry", "Northline", "Anchor Athletics", "Kiln"],
};

const brandName = (archetype: Archetype, subject: string): string => {
  // The name the project was created with is the brand. The pool is only a fallback for a name that
  // cannot be used, because a project called Relay must come out as Relay every time.
  const given = subject.replace(/\s+/g, " ").trim();
  if (given && given.length <= 40 && /[\p{L}\p{N}]/u.test(given)) {
    return given === given.toLowerCase() ? given.replace(/(^|\s)(\p{L})/gu, (_m, sp, ch) => sp + ch.toUpperCase()) : given;
  }
  const pool = BRANDS[archetype];
  return pool[hash(subject + archetype) % pool.length];
};

/** One heading per section, so a page never repeats the same title three times. */
const HEADS: Record<Archetype, Record<string, string>> = {
  restaurant: { priceList: "This week's menu", gallery: "From the kitchen", contact: "Find us", cta: "Book the counter", ctaSub: "Tuesday to Sunday, six until eleven. Book a week ahead and the back room is yours." },
  portfolio: { gallery: "Selected work", articles: "Case studies", cta: "Start a project", ctaSub: "Two projects a quarter, so there is room for yours. Tell me what you are making." },
  agency: { features: "What we do", splits: "Recent launches", articles: "Case studies", cta: "Talk to us", ctaSub: "One conversation, then a written plan with a fixed price per phase." },
  shop: { gallery: "In the workshop", priceList: "The collection", cta: "Shop the collection", ctaSub: "Thirty-day returns, and we pay the postage back." },
  product: { features: "What it does", splits: "How it fits your week", pricing: "Plans", faq: "Questions", cta: "Start free", ctaSub: "Free for one person, no card, and export anything you make." },
  docs: { code: "Quickstart", articles: "Guides", faq: "Questions", endpoints: "Reference", entries: "Releases", cta: "Send your first event", ctaSub: "One key, one request, one delivery. If it takes longer than five minutes, the docs are wrong." },
  travel: { gallery: "The rooms", priceList: "Rates", contact: "Getting here", cta: "Check dates", ctaSub: "Two nights minimum in season, no minimum out of it. Late checkout on Sundays." },
  gym: { features: "The sessions", pricing: "Membership", contact: "Find us", cta: "Book a first class", ctaSub: "No contract, eight to a session, and a programme written for you in the first week." },
};

/** Copy per archetype. Every string is written for the subject's own world, not a template's. */
/** "a" or "an" in front of a phrase that has no article of its own. */
const an = (s: string): string => `${/^[aeiou]/i.test(s) ? "an" : "a"} ${s}`;
const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
/** A description that already opens with an article gives it up, so the template's own article is the only one. */
const bareSubject = (s: string, archetype?: Archetype): string => {
  let out = s.trim().replace(/^(a|an|the)\s+/i, "");
  // A description often names the artefact ("portfolio of a designer", "documentation for an API",
  // "website for a bakery"). The copy already knows what kind of page it is, so the subject is the thing
  // the page is about: the designer, the API, the bakery.
  out = out.replace(/^(?:personal\s+|online\s+)?(?:website|web\s?site|site|landing\s+page|homepage|web\s+page)\s+(?:for|of)\s+/i, "");
  if (archetype === "portfolio") out = out.replace(/^(?:online\s+|personal\s+)?(?:portfolio|work)(?:\s+(?:site|website))?\s+(?:of|for)\s+/i, "");
  if (archetype === "docs") out = out.replace(/^(?:(?:developer|api|product|technical)\s+)?(?:documentation|docs|reference|guide|handbook)(?:\s+(?:site|website))?\s+(?:of|for)\s+/i, "");
  return out.replace(/^(a|an|the)\s+/i, "").trim();
};
/** The same word twice in a row ("is a a", "the the") is never intended: collapse it in every string. */
export const collapseRepeats = (s: string): string => s.replace(/\b([A-Za-z']+)(\s+\1\b)+/gi, "$1");

function copyFor(id: Archetype, brand: string, subject: string): Copy {
  const shared = {
    eyebrow: brand,
    legal: `© 2026 ${brand}. All rights reserved.`,
  };
  switch (id) {
    case "restaurant":
      return {
        ...shared,
        headline: `${brand} cooks with the season, over live fire`,
        sub: `${brand} is ${an(subject)}. The menu follows the market, the room seats forty, and the counter is for walk-ins.`,
        cta: "Book a table",
        cta2: "See the menu",
        ctaTo: "contact",
        cta2To: "menu",
        items: [
          { title: "This week's menu", body: "Five courses, written each Tuesday around what the boats bring in.", meta: "£58" },
          { title: "Charred hispi cabbage", body: "Blackened over oak, dressed with brown butter and toasted seeds.", meta: "£14" },
          { title: "Day-boat sea bass", body: "Whole fish, salt-baked, with lemon and a sharp herb oil.", meta: "£26" },
          { title: "Wood-fired flatbread", body: "Straight from the oven, with whipped cod roe and pickles.", meta: "£9" },
          { title: "Burnt honey tart", body: "Set custard, honey from the coast road, a little sea salt.", meta: "£8" },
        ],
        quotes: [{ quote: "The kind of cooking that makes you cancel whatever you had planned after dinner.", name: "Nadia R.", role: "Regular since opening" }],
        faq: [
          { q: "Do you take walk-ins?", a: "The counter is kept for walk-ins every night. Tables are best booked a week ahead." },
          { q: "Can you cook around an allergy?", a: "Tell us when you book and the kitchen will write the course around it." },
          { q: "Is there a private room?", a: "The back room seats fourteen and comes with its own menu." },
        ],
        tiers: [],
        proof: ["Wood fired", "Day-boat fish", "Forty covers", "Open Tuesday to Sunday"],
        contact: ["14 Sharia el Corniche, Hurghada", "Tuesday to Sunday, 18:00 to 23:00", "hello@saltside.example"],
        code: [],
      };
    case "portfolio":
      return {
        ...shared,
        headline: `${brand} designs identities that hold up at any size`,
        sub: `${brand} is ${an(subject)}. Selected projects: brand systems, editorial layouts, and the odd piece of packaging.`,
        cta: "See the work",
        cta2: "Read the case study",
        ctaTo: "work",
        cta2To: "work",
        items: [
          { title: "Selected work", body: "Six projects from the last three years, each one shipped.", meta: "2023 to 2026" },
          { title: "Identity for a bakery", body: "A wordmark drawn by hand, a palette taken from the flour and the crust, and signage that survives the rain.", meta: "Brand system" },
          { title: "Editorial system", body: "A quarterly that had four designers and no rules; now it has a grid and two typefaces.", meta: "Editorial" },
          { title: "Packaging for a roastery", body: "Six SKUs, one die, printed two colours to keep the cost down.", meta: "Packaging" },
        ],
        quotes: [{ quote: "She asked better questions than our board did, and the identity has not needed a redesign since.", name: "Owen Rask", role: "Founder, Northline" }],
        faq: [
          { q: "How long does a project take?", a: "Identity work runs six to ten weeks. Editorial systems take longer, usually a quarter." },
          { q: "Do you work with in-house teams?", a: "Often. The usual shape is a system they can run without me afterwards." },
          { q: "What do you need to start?", a: "A conversation about the words, then whatever exists already." },
        ],
        tiers: [],
        proof: ["Brand systems", "Editorial", "Packaging", "Signage"],
        contact: ["Studio hours, Monday to Thursday", "Available for work from March", "studio@feld.example"],
        code: [],
      };
    case "docs":
      return {
        ...shared,
        headline: `${brand} documentation: install, ship, then forget about it`,
        sub: `Everything for ${brand}, ${an(subject)}: a five minute quickstart, the full reference, and a changelog we keep current.`,
        cta: "Read the quickstart",
        cta2: "API reference",
        ctaTo: "quickstart",
        cta2To: "reference",
        items: [
          { title: "Quickstart", body: "One key, one request, one delivery. If it takes longer than five minutes, the docs are wrong.", meta: "5 min" },
          { title: "Verify a signature", body: "Every delivery is signed with HMAC-SHA256 over the raw body and a timestamp header.", meta: "Security" },
          { title: "Retry and backoff", body: "Failures retry for six hours with jitter, then the event is dropped and shown in the log.", meta: "Reliability" },
          { title: "Replay an event", body: "Any delivery from the last thirty days can be replayed to the same endpoint.", meta: "Tools" },
        ],
        quotes: [{ quote: "We replaced three hundred lines of retry logic with one endpoint and a signature check.", name: "Mariam A.", role: "Platform engineer" }],
        faq: [
          { q: "Which languages have a client?", a: "Node, Python, Go and Ruby, and the HTTP API is the same underneath all four." },
          { q: "How do I rotate a key?", a: "Create the new key, deploy it, then revoke the old one. Both work for a day." },
          { q: "Is there a sandbox?", a: "Yes. Test keys deliver to a sandbox endpoint and never touch production data." },
        ],
        tiers: [],
        proof: ["REST and webhooks", "Node, Python, Go, Ruby", "Sandbox keys", "Changelog weekly"],
        contact: [],
        code: [
          "curl https://api.relay.example/v1/events \\",
          "  -H 'Authorization: Bearer $RELAY_KEY' \\",
          "  -H 'Content-Type: application/json' \\",
          "  -d '{\"type\":\"invoice.paid\",\"data\":{\"id\":\"in_1042\"}}'",
          "",
          "# 202 Accepted  delivery queued in 38ms",
        ],
      };
    case "shop":
      return {
        ...shared,
        headline: `${brand}: made in small runs, kept for years`,
        sub: `${cap(an(subject))} from ${brand}. Cut and finished in one workshop, restocked rather than replaced.`,
        cta: "Shop the collection",
        cta2: "Sizing and care",
        ctaTo: "shop",
        cta2To: "about",
        items: [
          { title: "New in", body: "Linen, cotton and one wool coat, in runs of a hundred.", meta: "12 pieces" },
          { title: "Linen shirt", body: "Washed twice so it arrives soft. Oat, ink, and a green that reads grey indoors.", meta: "£85" },
          { title: "Wide-leg trouser", body: "A high waist and a straight leg, cut long so you can take it up.", meta: "£110" },
          { title: "Merino crew", body: "Fine gauge, fully fashioned, no shoulder seam to rub.", meta: "£120" },
        ],
        quotes: [{ quote: "Four years in and the shirt has outlasted two of the ones I bought since.", name: "Amina K.", role: "Customer since 2022" }],
        faq: [
          { q: "How does the sizing run?", a: "True to size, with a relaxed shoulder. Measurements are on every product page." },
          { q: "What is the returns window?", a: "Thirty days, unworn, and we pay the return postage." },
          { q: "Do you restock?", a: "The same pieces return each season in the same fabrics where we can get them." },
        ],
        tiers: [],
        proof: ["Made in one workshop", "Natural fibres", "Thirty-day returns", "Restocked, not replaced"],
        contact: [],
        code: [],
      };
    case "agency":
      return {
        ...shared,
        headline: `${brand} builds the brand, then the thing that ships it`,
        sub: `${brand} is ${an(subject)}: strategists, writers and engineers who take a launch from positioning to the page it lives on.`,
        cta: "Start a project",
        cta2: "See the work",
        ctaTo: "contact",
        cta2To: "work",
        items: [
          { title: "What we do", body: "Positioning, identity, and the site that carries both into the world.", meta: "Strategy to launch" },
          { title: "Positioning and launch", body: "A fintech with three audiences and one story; we found the story and shipped the site in nine weeks.", meta: "Case study" },
          { title: "Brand system for a rail operator", body: "Signage, timetable, and an app that reads the same at a platform edge as on a phone.", meta: "Case study" },
          { title: "Campaign and site for a museum", body: "A reopening campaign that had to work on a bus side and a phone screen at once.", meta: "Case study" },
        ],
        quotes: [{ quote: "They wrote the words before they drew anything, which is why the identity still makes sense two years on.", name: "Youssef H.", role: "CMO, Northbound client" }],
        faq: [
          { q: "How do you price work?", a: "Fixed price per phase, agreed before it starts. No hourly billing." },
          { q: "Who actually does the work?", a: "The people in the first meeting. There is no account layer." },
          { q: "How long is a launch?", a: "Six to twelve weeks, depending on how much already exists." },
        ],
        tiers: [],
        proof: ["Strategy", "Identity", "Web", "Campaign"],
        contact: ["Studio: 9 Greek Street, London", "New business: hello@northbound.example", "Monday to Friday, 9 to 6"],
        code: [],
      };
    case "travel":
      return {
        ...shared,
        headline: `${brand} puts you a short walk from the water`,
        sub: `${brand} is ${an(subject)}, with a real kitchen, a late checkout, and someone who answers the phone.`,
        cta: "Check dates",
        cta2: "See the rooms",
        ctaTo: "contact",
        cta2To: "rooms",
        items: [
          { title: "The rooms", body: "Nine rooms, three of them with a terrace, all with a kitchen you can cook in.", meta: "9 rooms" },
          { title: "The harbour room", body: "A wide bed, a window that opens, and the noise of the boats at six.", meta: "From £140" },
          { title: "Garden suite", body: "Two rooms and a terrace under the fig tree, at the back where it is quiet.", meta: "From £210" },
          { title: "Loft for four", body: "The top floor, a long table, and the best light in the building.", meta: "From £260" },
        ],
        quotes: [{ quote: "We came for two nights and stayed five. The kitchen and the quiet did it.", name: "Marta V.", role: "Guest, September" }],
        faq: [
          { q: "What time is checkout?", a: "Eleven, or two on Sundays if you ask the day before." },
          { q: "Is breakfast included?", a: "Yes, and it is cooked to order between eight and ten." },
          { q: "Do you take dogs?", a: "In the garden rooms, yes, for a small cleaning fee." },
        ],
        tiers: [],
        proof: ["Nine rooms", "Kitchens", "Late checkout Sundays", "Two nights minimum in season"],
        contact: ["Harbour Road, Hurghada", "Reception, 8:00 to 22:00", "stay@saltmarsh.example"],
        code: [],
      };
    case "gym":
      return {
        ...shared,
        headline: `${brand} trains small groups, on a plan that changes monthly`,
        sub: `${brand} is ${an(subject)} with coached sessions of eight, a written programme, and a coach who knows your name by week two.`,
        cta: "Book a first class",
        cta2: "See the timetable",
        ctaTo: "contact",
        cta2To: "membership",
        items: [
          { title: "The sessions", body: "Eight to a session, so a coach can watch you lift and correct it.", meta: "45 minutes" },
          { title: "Strength in small groups", body: "Squat, press, pull, carry. Progressive, written down, reviewed monthly.", meta: "Strength" },
          { title: "Conditioning, coached", body: "Short intervals on rower and bike, scaled to the person, not the room.", meta: "Conditioning" },
          { title: "Beginner barbell course", body: "Four weeks, twice a week, and you leave knowing how to train alone.", meta: "Course" },
        ],
        quotes: [{ quote: "First gym where someone wrote down what I did last week and built on it.", name: "Tarek S.", role: "Member, 14 months" }],
        faq: [
          { q: "Do I need experience?", a: "No. The beginner course exists for exactly that, and every session is scaled." },
          { q: "Is there a contract?", a: "No. Monthly, cancel with a week's notice." },
          { q: "How busy is it?", a: "Sessions are capped at eight, so it is never a queue for a rack." },
        ],
        tiers: [
          { name: "Two a week", note: "Two coached sessions", features: ["Any class type", "Programme written for you", "Open gym access"] },
          { name: "Unlimited", note: "Every session, every week", features: ["Any class type", "Monthly review", "Open gym access"] },
          { name: "Course", note: "Four week beginner block", features: ["Eight coached sessions", "Written programme", "Open gym access"] },
        ],
        proof: ["Small groups of eight", "Coached every session", "No contracts", "Beginner courses"],
        contact: ["Unit 4, Industrial Road", "Weekdays 6:00 to 21:00", "train@ironwood.example"],
        code: [],
      };
    case "product":
    default:
      return {
        ...shared,
        headline: `${brand} does one job, and does it without a manual`,
        sub: `${brand} is ${an(subject)} that opens straight into the work: no setup wizard, no seat maths, no migration project.`,
        cta: "Start free",
        cta2: "See it work",
        ctaTo: "pricing",
        cta2To: "about",
        items: [
          { title: "What it does", body: "One window, one keyboard path through the work, and nothing you have to configure first.", meta: "Product" },
          { title: "Fast on a slow connection", body: "The first screen is under fifty kilobytes, and every action works offline.", meta: "Speed" },
          { title: "Permissions you can explain", body: "Roles map to what people actually do, not to a matrix of checkboxes.", meta: "Teams" },
          { title: "Export anything", body: "Markdown, JSON, or a folder of files. Nothing is held hostage.", meta: "Data" },
        ],
        quotes: [{ quote: "We stopped keeping a spreadsheet beside it in the second week, which is the whole review.", name: "Mariam A.", role: "Ops lead" }],
        faq: [
          { q: "Is there a free plan?", a: "Yes, for one person and unlimited projects, with no card." },
          { q: "Can I import what I have?", a: "Markdown, CSV and Notion exports import directly; anything else goes through the API." },
          { q: "Where is the data stored?", a: "In the EU by default, and you can pick the region on the team settings page." },
        ],
        tiers: [
          { name: "Solo", note: "For one person", features: ["Unlimited projects", "Export anything", "Community support"] },
          { name: "Team", note: "For up to twenty", features: ["Shared workspace", "Roles and audit log", "Priority support"] },
          { name: "Studio", note: "For agencies", features: ["Client workspaces", "Custom domain", "Onboarding call"] },
        ],
        proof: ["Under 50KB first screen", "Offline capable", "EU data", "Export anything"],
        contact: [],
        code: [],
      };
  }
}

/** The pages a person expects from this kind of site, in the order the nav shows them. */
type PageSpec = { id: string; label: string; sections: SectionName[] };

const PAGES: Record<Archetype, PageSpec[]> = {
  restaurant: [
    { id: "home", label: "Home", sections: ["heroSplit", "proof", "priceList", "gallery", "testimonial", "cta"] },
    { id: "menu", label: "Menu", sections: ["pageHead", "priceList", "gallery", "faq", "cta"] },
    { id: "about", label: "About", sections: ["pageHead", "story", "proof", "testimonial"] },
    { id: "contact", label: "Contact", sections: ["pageHead", "contact", "faq", "cta"] },
  ],
  portfolio: [
    { id: "home", label: "Home", sections: ["heroCentered", "gallery", "testimonial", "cta"] },
    { id: "work", label: "Work", sections: ["pageHead", "gallery", "articles"] },
    { id: "about", label: "About", sections: ["pageHead", "story", "proof", "testimonial"] },
    { id: "contact", label: "Contact", sections: ["pageHead", "contact", "faq"] },
  ],
  agency: [
    { id: "home", label: "Home", sections: ["heroSplit", "proof", "features", "splits", "testimonial", "cta"] },
    { id: "work", label: "Work", sections: ["pageHead", "articles", "testimonial", "cta"] },
    { id: "about", label: "About", sections: ["pageHead", "story", "proof", "features"] },
    { id: "contact", label: "Contact", sections: ["pageHead", "contact", "faq", "cta"] },
  ],
  shop: [
    { id: "home", label: "Home", sections: ["heroBand", "proof", "priceList", "cta"] },
    { id: "shop", label: "Shop", sections: ["pageHead", "gallery", "priceList", "cta"] },
    { id: "about", label: "About", sections: ["pageHead", "story", "proof", "testimonial"] },
    { id: "contact", label: "Contact", sections: ["pageHead", "contact", "faq", "cta"] },
  ],
  product: [
    { id: "home", label: "Home", sections: ["heroSplit", "features", "splits", "pricing", "faq", "cta"] },
    { id: "pricing", label: "Pricing", sections: ["pageHead", "pricing", "faq"] },
    { id: "about", label: "About", sections: ["pageHead", "story", "proof", "testimonial"] },
    { id: "contact", label: "Contact", sections: ["pageHead", "contact", "faq", "cta"] },
  ],
  docs: [
    { id: "home", label: "Home", sections: ["heroCentered", "code", "endpoints", "faq", "cta"] },
    { id: "quickstart", label: "Quickstart", sections: ["pageHead", "code", "features", "faq"] },
    { id: "reference", label: "Reference", sections: ["pageHead", "endpoints", "faq"] },
    { id: "changelog", label: "Changelog", sections: ["pageHead", "entries", "cta"] },
  ],
  travel: [
    { id: "home", label: "Home", sections: ["heroBand", "proof", "priceList", "testimonial", "cta"] },
    { id: "rooms", label: "Rooms", sections: ["pageHead", "gallery", "priceList"] },
    { id: "about", label: "About", sections: ["pageHead", "story", "proof", "testimonial"] },
    { id: "contact", label: "Contact", sections: ["pageHead", "contact", "faq", "cta"] },
  ],
  gym: [
    { id: "home", label: "Home", sections: ["heroSplit", "features", "pricing", "testimonial", "cta"] },
    { id: "membership", label: "Membership", sections: ["pageHead", "pricing", "faq"] },
    { id: "about", label: "About", sections: ["pageHead", "story", "proof", "testimonial"] },
    { id: "contact", label: "Contact", sections: ["pageHead", "contact", "faq", "cta"] },
  ],
};

type PageOverride = Partial<Copy> & { title?: string; sub?: string; body?: string };

/** The words that belong to one page: its own title, its own sentence, and its own answers. */
const PAGE_COPY: Record<Archetype, Record<string, PageOverride>> = {
  restaurant: {
    menu: {
      title: "The menu, written every Tuesday",
      sub: "Five courses that follow the boats and the market. Prices are for the plate, and service is included.",
      heads: { priceList: "On the menu this week", gallery: "Dishes this week", faq: "Before you book" },
      faq: [
        { q: "Can I see the menu before I book?", a: "This page is the menu. It changes on Tuesdays, and the kitchen sends it to anyone with a booking the day before." },
        { q: "Is there a vegetarian course?", a: "Two of the five are vegetarian every week, and the kitchen will build a full menu around one if you say so when booking." },
      ],
    },
    about: {
      title: "Two cooks, one fire, forty seats",
      sub: "The kitchen is open from four in the afternoon and the fire is lit an hour before that.",
      body:
        "The room was a chandlery until 2023. We kept the shutters, took out the shelving, and put the fire where the counter used to be, so the first thing you see from the street is someone cooking.\n\nThe menu is written on Tuesday because that is when the boats come in. If the catch is thin we cook vegetables and say so on the board; nothing is bought in to fill a gap. Forty covers is what two cooks can send properly, and the counter is kept for people who decide on the night.",
      heads: { story: "How it started" },
    },
    contact: {
      title: "Find us on the Corniche",
      sub: "Five minutes from the marina, with the fire in the window and a back room for fourteen.",
      body: "Walk in and take a stool at the counter, or book a table a week ahead. The back room comes with its own menu.",
      heads: { contact: "Where we are", faq: "Getting here" },
      faq: [
        { q: "Is there parking?", a: "The side street behind the kitchen is free after six. The tram stops two minutes away at the Corniche." },
        { q: "How do I change a booking?", a: "Reply to the confirmation or call after four. We hold tables for fifteen minutes, then the counter gets them." },
      ],
    },
  },
  portfolio: {
    work: {
      title: "Work",
      sub: "Six projects from the last three years, each one shipped and still in use. Photographs of the pieces in the world, not mockups.",
      heads: { gallery: "Selected work", articles: "Case studies" },
    },
    about: {
      title: "A studio of one, with a bench of regulars",
      sub: "Twelve years of brand and editorial work, mostly for people who make things.",
      body:
        "I draw a wordmark before I write a line of a rationale, because if the mark needs explaining the words will not save it. The work is identities, editorial systems and the occasional piece of packaging, usually for studios of two to twenty people.\n\nEverything is made to be handed over. You get the files, the grid, the typefaces and a short written rulebook, so the next person can keep it alive without calling me. That is the part clients say they did not expect, and it is the part I care most about.",
      heads: { story: "How I work" },
    },
    contact: {
      title: "Tell me what you are making",
      sub: "Two projects a quarter. Send the shape of the thing and the deadline you are working to.",
      body: "Write with what you are making and when it is needed, and you get an answer either way inside two days.",
      heads: { contact: "Where to find me", faq: "Working together" },
      faq: [
        { q: "What does a project cost?", a: "Identity work starts at £9,000. An editorial system is quoted per issue count, after a look at what exists." },
        { q: "Do you take small jobs?", a: "Yes, if it is one clear piece: a wordmark, a cover series, a set of templates." },
      ],
    },
  },
  agency: {
    work: {
      title: "Recent launches",
      sub: "Four projects, the problem each one had, and what shipped. The names are the clients' own.",
      heads: { articles: "Case studies" },
    },
    about: {
      title: "Small on purpose",
      sub: "Six people, one room, and no account layer between you and the work.",
      body:
        "We started because launches kept failing in the same place: the strategy was written by one company, the identity drawn by a second, and the site built by a third, and nobody owned the sentence the customer reads.\n\nSo we do all three. Positioning first, in writing, then the identity, then the site it lives on. Six to twelve weeks per launch, fixed price per phase, and the people in the first meeting are the people doing the work.",
      heads: { story: "How we work", features: "What we do" },
    },
    contact: {
      title: "Start with one conversation",
      sub: "Tell us what is launching and when. If we are not the right studio we will say so in the first call.",
      body: "One call, then a written plan with a fixed price per phase, whether or not you go ahead.",
      heads: { contact: "Where we are", faq: "Working together" },
      faq: [
        { q: "What is the smallest project?", a: "A positioning sprint: two weeks, one workshop, and a written argument you can hand to any designer." },
        { q: "Do you work with our team?", a: "Usually. The last three launches ran with an in-house designer and writer on our side of the table." },
      ],
    },
  },
  shop: {
    shop: {
      title: "The collection",
      sub: "Twelve pieces in runs of a hundred. Everything here is cut, sewn and finished in one workshop.",
      heads: { gallery: "In the workshop", priceList: "Everything in the collection" },
    },
    about: {
      title: "One workshop, two machinists",
      sub: "The same four fabrics every season, in the same four shapes, restocked while the cloth lasts.",
      body:
        "We keep the shapes because they work, and change the cloth because that is the interesting part. Linen in summer, a heavy cotton in spring, one wool coat that we make forty of and then stop.\n\nNothing is cut until the order exists, which is why a piece can take ten days. The two machinists have been here since the first season, and the measurements on each product page are theirs.",
      heads: { story: "How it is made" },
    },
    contact: {
      title: "Ask us anything",
      sub: "Sizing, repairs, a piece you saw last season: one person answers all of it, usually the same day.",
      body: "Send a photograph and a measurement and the answer comes back the same day, usually with a size.",
      heads: { contact: "Where we are", faq: "Orders and returns" },
      faq: [
        { q: "Can you repair something I bought?", a: "Yes. Send it back and we will mend it for the cost of the postage, however long ago you bought it." },
        { q: "How long does delivery take?", a: "Ten days from order, because nothing is cut until you order it. We send tracking the day it ships." },
      ],
    },
  },
  product: {
    pricing: {
      title: "One price per person",
      sub: "Monthly or yearly, both include everything. No seat maths, no feature gates on the work itself.",
      heads: { pricing: "What it costs", faq: "Billing questions" },
      faq: [
        { q: "Can I change plan later?", a: "Any time, and the difference is prorated to the day. Downgrades take effect at the end of the period." },
        { q: "Do you invoice?", a: "Yes, with a purchase order number on the invoice, for any plan billed yearly." },
      ],
    },
    about: {
      title: "Built by two people who kept a spreadsheet beside it",
      sub: "The product exists because the tool we were using needed a second tool to be usable.",
      body:
        "We were running a small studio and spending an hour a week keeping a spreadsheet in step with a project tool. The tool had the data, the spreadsheet had the truth, and neither would admit it.\n\nSo we built the one window we wanted: everything in the order you do it, one keyboard path through, and an export that gives you the files. Two people, no funding, and a rule that a feature has to remove work rather than add a setting.",
      heads: { story: "Why it exists" },
    },
    contact: {
      title: "Talk to a person",
      sub: "Support is answered by the two of us, usually within a few hours on a weekday.",
      body: "A real person, on a weekday, usually inside a few hours. No ticket queue and no tiers of support.",
      heads: { contact: "How to reach us", faq: "Before you write" },
      faq: [
        { q: "Is there a demo?", a: "There is a sample workspace you can open without an account, and we will walk you through it on a call if you ask." },
        { q: "Do you offer a discount?", a: "For students and for registered non-profits, yes. Write from the address you want the account on." },
      ],
    },
  },
  docs: {
    // The home page is the only docs page with no entry of its own copy, so its hero sub was being
    // printed again as the code section's intro and its headline again in the CTA band.
    home: {
      sub: "A webhook delivery API in one request: an event in, a signed delivery out, and a log that says what happened to it.",
      body: "One POST, one signature, one delivery. Everything below is the same call, seen from three angles.",
      heads: { code: "The whole call", endpoints: "What you can call", faq: "Before you start" },
      items: [
        { title: "POST /v1/events", body: "Accept an event and queue it for delivery. Idempotent on the id you send.", meta: "Writes an event" },
        { title: "GET /v1/deliveries/:id", body: "The status of one delivery: attempts, response codes and the last body returned.", meta: "Reads one delivery" },
        { title: "POST /v1/deliveries/:id/replay", body: "Send the same payload again, to the same endpoint, with a fresh signature.", meta: "Replays a delivery" },
      ],
    },
    quickstart: {
      title: "Quickstart",
      sub: "One key, one request, one delivery. Five minutes, and the first event is on your endpoint.",
      body: "Three steps, five minutes, and a delivery you can watch arrive in the log.",
      heads: { code: "Send your first event", features: "What happens after the request", faq: "First-run problems" },
      code: [
        "curl https://api.relay.example/v1/events \\",
        "  -H 'Authorization: Bearer $RELAY_KEY' \\",
        "  -H 'Content-Type: application/json' \\",
        "  -d '{\"type\":\"invoice.paid\",\"data\":{\"id\":\"in_1042\"}}'",
        "",
        "# 202 Accepted  delivery queued in 38ms",
        "# then, on your endpoint:",
        "# POST /hooks/relay  { type: invoice.paid, id: in_1042 }",
      ],
      items: [
        { title: "Create a key", body: "One key per environment. Test keys deliver to the sandbox and never touch production.", meta: "Step one" },
        { title: "Point at your endpoint", body: "Any HTTPS URL that answers 2xx within five seconds. Localhost works through the tunnel.", meta: "Step two" },
        { title: "Verify the signature", body: "HMAC-SHA256 over the raw body and the timestamp header, compared in constant time.", meta: "Step three" },
      ],
      faq: [
        { q: "The request returns 401", a: "The key is missing the environment prefix. Test keys start sk_test, live keys sk_live." },
        { q: "Nothing arrives at my endpoint", a: "Check the delivery log first: a 4xx there means the endpoint answered, and the body says why." },
      ],
    },
    reference: {
      title: "API reference",
      sub: "Four calls, one signature, and the error codes you will actually see in the first week.",
      body: "Every endpoint, the fields it takes, and the codes that come back when something is wrong.",
      heads: { endpoints: "Endpoints", faq: "Error codes" },
      items: [
        { title: "POST /v1/events", body: "Accept an event and queue it for delivery. Idempotent on the id you send.", meta: "Writes an event" },
        { title: "GET /v1/deliveries/:id", body: "The status of one delivery: attempts, response codes and the last body returned.", meta: "Reads one delivery" },
        { title: "POST /v1/deliveries/:id/replay", body: "Send the same payload again, to the same endpoint, with a fresh signature.", meta: "Replays a delivery" },
        { title: "GET /v1/endpoints", body: "Every endpoint on the account, with its signing secret and last failure.", meta: "Lists endpoints" },
        { title: "DELETE /v1/keys/:id", body: "Revoke a key. Deliveries signed with it stop being accepted within a minute.", meta: "Revokes a key" },
      ],
      faq: [
        { q: "What does 409 mean here?", a: "A duplicate id. The original event stands and nothing new is queued; the body carries the existing delivery id." },
        { q: "How long do signatures stay valid?", a: "Five minutes. Anything older is rejected, which is what stops a captured request being replayed." },
      ],
      code: [
        "HTTP/1.1 202 Accepted",
        "content-type: application/json",
        "",
        "{",
        "  \"id\": \"evt_1042\",",
        "  \"delivery\": \"dlv_88f1\",",
        "  \"queued_in_ms\": 38",
        "}",
      ],
    },
    changelog: {
      title: "Changelog",
      sub: "Every change to the API, newest first. Breaking changes get six months of overlap and their own note.",
      body: "Newest first. Breaking changes get six months of overlap and a note of their own.",
      heads: { entries: "Releases" },
      items: [
        { title: "Replay by id, without a payload", body: "Replays no longer need the original body: the delivery id is enough, and the signature is regenerated.", meta: "2026-11-24" },
        { title: "Signing secret rotation", body: "Two secrets can be active at once for a day, so a rotation never drops a delivery.", meta: "2026-10-30" },
        { title: "Delivery log keeps 30 days", body: "Was seven. Replays work for the whole window, and the export follows it.", meta: "2026-09-15" },
        { title: "Sandbox keys", body: "Test keys now deliver to a sandbox endpoint that answers for you, so a first run needs no server.", meta: "2026-08-02" },
      ],
    },
  },
  travel: {
    rooms: {
      title: "Nine rooms, three with a terrace",
      sub: "Every room has a kitchen you can cook in, a window that opens, and linen changed every third day.",
      heads: { gallery: "The rooms", priceList: "Rates" },
    },
    about: {
      title: "A house that used to be a chandlery",
      sub: "We took the building in 2021 and spent a year on the roof before we touched a room.",
      body:
        "The shop downstairs sold rope and lamps until the harbour moved. We kept the beams, the stone floor and the shutters, and put the kitchen where the counter was, so breakfast happens in the room the boats were provisioned from.\n\nNine rooms is what fits without adding a floor. Breakfast is cooked to order, the coffee is from a roaster two streets away, and there is always someone at the desk who can tell you which beach is quiet on a Friday.",
      heads: { story: "The building" },
    },
    contact: {
      title: "Getting here, and getting in",
      sub: "The airport is twenty minutes by taxi. Reception is staffed from eight until ten, and the door code works after that.",
      body: "Twenty minutes from the airport, reception until ten, and the door code works after that.",
      heads: { contact: "Where we are", faq: "Before you arrive" },
      faq: [
        { q: "Can I arrive late?", a: "Yes. Tell us the flight number and the desk leaves a code and a key in the box by the door." },
        { q: "Is there somewhere to park?", a: "Two spaces in the courtyard, first come. The harbour car park is a four minute walk and costs less." },
      ],
    },
  },
  gym: {
    membership: {
      title: "Membership",
      sub: "Monthly, cancel with a week's notice. Sessions are capped at eight, so the price buys attention rather than access.",
      heads: { pricing: "What it costs", faq: "Questions about joining" },
      faq: [
        { q: "Can I pause a membership?", a: "Twice a year, for up to a month each time, and the programme waits for you." },
        { q: "Do you have showers?", a: "Four, two of them accessible, and towels are included in every plan." },
      ],
    },
    about: {
      title: "A room, eight people, one coach",
      sub: "The gym opened with one rack and a rower, and it still runs on the same idea: watch the person, write it down.",
      body:
        "Every session has a coach on the floor and a plan on the wall. You do the same four movements for six weeks, then the plan changes, and the change is written for you rather than for the room.\n\nThat is why sessions are capped at eight. It is also why there are no screens: the feedback comes from a person who watched the rep, not from a number on a wall.",
      heads: { story: "How it runs" },
    },
    contact: {
      title: "Where we are",
      sub: "Unit 4 on Industrial Road, behind the timber yard. Bikes go in the yard; there are two racks inside.",
      body: "Unit 4 on Industrial Road, behind the timber yard, with two racks inside for bikes.",
      heads: { contact: "Find us", faq: "Before your first session" },
      faq: [
        { q: "What do I bring?", a: "Trainers with a flat sole and water. Everything else, including chalk and belts, is here." },
        { q: "Do I need to book?", a: "Yes, from a week ahead. First sessions are booked by message so a coach can ask about injuries." },
      ],
    },
  },
};

/** How many photographs a section reads, so no page shows the same frame twice. */
/**
 * A section can need a particular kind of photograph. "How I work" on a portfolio About page is about the
 * work, so it takes the editorial spread rather than whatever frame the page cursor happens to reach (that
 * was a film still of a face in close-up).
 */
const SECTION_PHOTO: Partial<Record<Archetype, Partial<Record<SectionName, number>>>> = {
  portfolio: { story: 1 },
};

const FRAMES: Partial<Record<SectionName, number>> = {
  heroSplit: 1,
  heroCentered: 1,
  heroBand: 2,
  gallery: 3,
  articles: 3,
  splits: 2,
  story: 1,
};

export type SiteReport = {
  archetype: Archetype;
  brand: string;
  headline: string;
  pages: { id: string; label: string }[];
  sections: SectionName[];
  design: { display: string; body: string; accent: string; radius: number; gap: number; dark: boolean };
  h1: number;
  images: number;
  strings: number;
  links: number;
};

export function composeSite(input: SiteInput): { ast: ForgeNode; report: SiteReport } {
  const archetype = classify(input);
  const seed = `${input.name} ${input.description ?? ""}`;
  const brand = brandName(archetype, input.name);
  const subject = bareSubject(input.description?.trim() || `${archetype} project`, archetype);
  const d = designFor(seed);
  // The archetype's own section headings belong to the base copy; without them every section falls back
  // to its generic heading ("Selected work" on a restaurant page).
  const base: Copy = { ...copyFor(archetype, brand, subject), heads: HEADS[archetype] };
  const pages = PAGES[archetype];
  const links: PageLink[] = pages.map((p) => ({ id: p.id, label: p.label }));
  const photos = PHOTOS[archetype];

  const children: ForgeNode[] = [SECTIONS.nav({ d, brand, copy: base, photos, pages: links })];
  pages.forEach((page, pi) => {
    const over = PAGE_COPY[archetype][page.id] ?? {};
    // A page that opens with its own head already prints the page sub under the h1. The sections below
    // take their intro from the page body when one is written, and from the archetype's own sentence
    // otherwise, so the same paragraph never appears twice on one page.
    const head = page.sections[0] === "pageHead";
    const copy: Copy = {
      ...base,
      ...over,
      sub: head ? over.body ?? base.sub : over.sub ?? base.sub,
      heads: { ...base.heads, ...(over.heads ?? {}) },
      pageTitle: over.title ?? page.label,
      pageSub: over.sub ?? base.sub,
      pageBody: over.body ?? "",
    };
    // Each page starts its photographs at a different frame, and each section moves the cursor on, so
    // a hero picture can never come back as the first tile of the gallery underneath it.
    let cursor = photos.length ? (pi * 2) % photos.length : 0;
    for (const name of page.sections) {
      const frames = FRAMES[name] ?? 0;
      const prefer = SECTION_PHOTO[archetype]?.[name];
      const window = prefer !== undefined && photos[prefer]
        ? [photos[prefer]]
        : photos.length && frames ? Array.from({ length: Math.min(frames, photos.length) }, (_, k) => photos[(cursor + k) % photos.length]) : [];
      cursor = photos.length ? (cursor + frames) % photos.length : 0;
      const node = SECTIONS[name]({ d, brand, copy, photos: window, pages: links });
      node.props = { ...node.props, view: page.id };
      children.push(node);
    }
  });
  children.push(SECTIONS.footer({ d, brand, copy: base, photos, pages: links }));

  const ast: ForgeNode = {
    id: "page_root",
    type: "Page",
    name: brand,
    props: { view0: "home", n: "home", view: "home" },
    style: { display: "flex", flexDirection: "column", alignItems: "stretch", width: "100%", minHeight: "100%", background: d.bg, color: d.text, fontFamily: d.body },
    children,
  };

  const tidy = (n: ForgeNode) => {
    for (const k of ["text", "alt"] as const) {
      const v = n.props[k];
      if (typeof v === "string") n.props[k] = collapseRepeats(v);
    }
    n.children.forEach(tidy);
  };
  tidy(ast);

  let h1 = 0;
  let images = 0;
  let strings = 0;
  let linkCount = 0;
  const walk = (n: ForgeNode) => {
    if (n.type === "Heading" && n.props.level === "h1") h1 += 1;
    if (n.props.text) strings += 1;
    if (n.props.go) linkCount += 1;
    for (const v of [...Object.values(n.props), ...Object.values(n.style)]) {
      if (typeof v === "string" && /\/brandimg\//.test(v)) images += 1;
    }
    n.children.forEach(walk);
  };
  walk(ast);

  return {
    ast,
    report: {
      archetype,
      brand,
      headline: base.headline,
      pages: links,
      sections: pages[0].sections,
      design: { display: d.display, body: d.body, accent: d.accent, radius: d.radius, gap: d.gap, dark: d.dark },
      h1,
      images,
      strings,
      links: linkCount,
    },
  };
}
