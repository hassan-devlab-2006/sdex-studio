/**
 * Archetypes as ordered lists of section-kit sections, plus the copy each subject needs.
 * The design direction (type pairing, palette, radius, spacing) comes from the subject too, so two
 * projects cannot share a look.
 */
import { FONTS } from "./fonts";
import { SECTIONS, type Copy, type Ctx, type Design, type SectionName } from "./sections";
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

const IMAGE_POOL: Record<Archetype, string[]> = {
  restaurant: [
    "/brandimg/coco_di_mama/01-truffle-sausage-leek-taleggio-with-basil.webp",
    "/brandimg/coco_di_mama/03-creamy-chicken-thyme-tomato-ragu-grande.webp",
    "/brandimg/abou_el_sid/02-tehina.webp",
    "/brandimg/ask_italian/000.webp",
    "/brandimg/ask_italian/001.webp",
    "/brandimg/ask_italian/002.webp",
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
    "/brandimg/pentagram/01-seeing-red-overdrawn-antalya.webp",
    "/brandimg/pentagram/02-parker-institute.webp",
    "/brandimg/ogilvy/02-ann-alibi-kfc-funeral.webp",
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
    "/brandimg/eurostar/about.webp",
    "/brandimg/eurostar/amsterdam-1.webp",
    "/brandimg/hostelworld/astor_victoria-1.webp",
    "/brandimg/hostelworld/astor_victoria-2.webp",
    "/brandimg/avis/01-full-size-hybrid.webp",
    "/brandimg/avis/02-luxury-elite-ev-long-ran.webp",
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
    { src: "/brandimg/pho_cafe/01-pho-cafe-ph.webp", caption: "A bowl of broth, herbs and rice noodles" },
    { src: "/brandimg/abou_el_sid/03-baba-ghanoug.webp", caption: "Baba ghanoush, aubergine smoked over the flame" },
  ],
  portfolio: [
    { src: "/brandimg/pentagram/01-seeing-red-overdrawn-antalya.webp", caption: "Exhibition wall, two visitors reading the panels" },
    { src: "/brandimg/ogilvy/01-quarter-half.webp", caption: "Editorial spread, two columns and a full-bleed image" },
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
    { src: "/brandimg/ogilvy/01-quarter-half.webp", caption: "Editorial system for a quarterly" },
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
  restaurant: { priceList: "This week's menu", gallery: "From the kitchen", contact: "Find us", cta: "Book the counter", ctaSub: "The counter is kept for walk-ins. Tables are best booked a week ahead." },
  portfolio: { gallery: "Selected work", articles: "Case studies", cta: "Start a project", ctaSub: "Two projects a quarter, so there is room for yours. Tell me what you are making." },
  agency: { features: "What we do", splits: "Recent launches", cta: "Talk to us", ctaSub: "One conversation, then a written plan with a fixed price per phase." },
  shop: { gallery: "New in", priceList: "The collection", cta: "Shop the collection", ctaSub: "Thirty-day returns, and we pay the postage back." },
  product: { features: "What it does", splits: "How it fits your week", pricing: "Plans", faq: "Questions", cta: "Start free", ctaSub: "Free for one person, no card, and export anything you make." },
  docs: { code: "Quickstart", articles: "Guides", faq: "Questions", ctaSub: "One key, one request, one delivery. If it takes longer than five minutes, the docs are wrong." },
  travel: { gallery: "The rooms", priceList: "Rates", contact: "Getting here", cta: "Check dates", ctaSub: "Two nights minimum in season, no minimum out of it. Late checkout on Sundays." },
  gym: { features: "The sessions", pricing: "Membership", cta: "Book a first class", ctaSub: "No contract, eight to a session, and a programme written for you in the first week." },
};

/** Copy per archetype. Every string is written for the subject's own world, not a template's. */
function copyFor(id: Archetype, brand: string, subject: string): Copy {
  const shared = {
    eyebrow: brand,
    legal: `© 2026 ${brand}. All rights reserved.`,
    columns: [
      { title: "Explore", links: ["Home", "About", "Contact"] },
      { title: "More", links: ["Journal", "Careers", "Press"] },
      { title: "Elsewhere", links: ["Instagram", "Newsletter", "Support"] },
    ],
  };
  switch (id) {
    case "restaurant":
      return {
        ...shared,
        headline: `${brand} cooks with the season, over live fire`,
        sub: `${brand} is a ${subject}. The menu follows the market, the room seats forty, and the counter is for walk-ins.`,
        cta: "Book a table",
        cta2: "See the menu",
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
        sub: `Selected projects from ${brand}, a ${subject}: brand systems, editorial layouts, and the odd piece of packaging.`,
        cta: "See the work",
        cta2: "Read the case study",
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
        sub: `Everything for ${brand}, a ${subject}: a five minute quickstart, the full reference, and a changelog we keep current.`,
        cta: "Read the quickstart",
        cta2: "API reference",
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
        sub: `A ${subject} from ${brand}. Cut and finished in one workshop, restocked rather than replaced.`,
        cta: "Shop the collection",
        cta2: "Sizing and care",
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
        sub: `${brand} is a ${subject}: strategists, writers and engineers who take a launch from positioning to the page it lives on.`,
        cta: "Start a project",
        cta2: "See the work",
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
        sub: `${brand} runs ${subject} stays with a real kitchen, a late checkout, and someone who answers the phone.`,
        cta: "Check dates",
        cta2: "See the rooms",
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
        sub: `${brand} is a ${subject} with coached sessions of eight, a written programme, and a coach who knows your name by week two.`,
        cta: "Book a first class",
        cta2: "See the timetable",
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
        sub: `${brand} is a ${subject} that opens straight into the work: no setup wizard, no seat maths, no migration project.`,
        cta: "Start free",
        cta2: "See it work",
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

/** Archetype as an ordered list of sections. */
const COMPOSITION: Record<Archetype, SectionName[]> = {
  restaurant: ["nav", "heroSplit", "proof", "priceList", "gallery", "testimonial", "contact", "footer"],
  portfolio: ["nav", "heroCentered", "gallery", "articles", "testimonial", "cta", "footer"],
  agency: ["nav", "heroSplit", "proof", "features", "splits", "testimonial", "cta", "footer"],
  shop: ["nav", "heroBand", "proof", "gallery", "priceList", "cta", "footer"],
  product: ["nav", "heroSplit", "features", "splits", "pricing", "faq", "cta", "footer"],
  docs: ["nav", "heroCentered", "code", "articles", "faq", "footer"],
  travel: ["nav", "heroBand", "gallery", "priceList", "testimonial", "contact", "footer"],
  gym: ["nav", "heroSplit", "features", "pricing", "testimonial", "cta", "footer"],
};

export type SiteReport = {
  archetype: Archetype;
  brand: string;
  headline: string;
  sections: SectionName[];
  design: { display: string; body: string; accent: string; radius: number; gap: number; dark: boolean };
  h1: number;
  images: number;
  strings: number;
};

export function composeSite(input: SiteInput): { ast: ForgeNode; report: SiteReport } {
  const archetype = classify(input);
  const seed = `${input.name} ${input.description ?? ""}`;
  const brand = brandName(archetype, input.name);
  const subject = input.description?.trim() || `${archetype} project`;
  const d = designFor(seed);
  const copy: Copy = { ...copyFor(archetype, brand, subject), heads: HEADS[archetype] };
  const photos = PHOTOS[archetype];
  const ctx: Ctx = { d, brand, copy, photos, nav: copy.columns[0].links.concat(["Contact"]).slice(0, 4) };

  const ordered = COMPOSITION[archetype].filter((name) => photos.length > 0 || (name !== "gallery" && name !== "articles"));
  const children = ordered.map((name) => SECTIONS[name](ctx));
  const ast: ForgeNode = {
    id: "page_root",
    type: "Page",
    name: brand,
    props: {},
    style: { display: "flex", flexDirection: "column", alignItems: "stretch", width: "100%", minHeight: "100%", background: d.bg, color: d.text, fontFamily: d.body },
    children,
  };

  let h1 = 0;
  let images = 0;
  let strings = 0;
  const walk = (n: ForgeNode) => {
    if (n.type === "Heading" && n.props.level === "h1") h1 += 1;
    if (n.props.text) strings += 1;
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
      headline: copy.headline,
      sections: COMPOSITION[archetype],
      design: { display: d.display, body: d.body, accent: d.accent, radius: d.radius, gap: d.gap, dark: d.dark },
      h1,
      images,
      strings,
    },
  };
}
