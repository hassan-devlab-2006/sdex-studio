/**
 * Compose a site out of the parts library instead of cloning one template.
 *
 * A template clone keeps the captured brand's nav, cards and layout, so the best it can be is a
 * well-disguised copy. Here each section is a part kind (nav, cards, media, pricing, tables,
 * comments, forms, footers) with its own piece chosen per project, then the piece is re-coloured to
 * the project's design direction, re-typeset, re-imaged and re-written with copy about the subject.
 * Nothing from the source template survives as a string.
 */
import { classifySubject, brandName, IMAGES, type GenerateInput } from "./generate";
import { FONTS } from "./fonts";
import { configurePartsLoader, loadKind } from "./pieces/index";
import type { ForgeNode } from "./types";

export type Design = {
  display: string;
  body: string;
  bg: string;
  surface: string;
  alt: string;
  text: string;
  muted: string;
  border: string;
  accent: string;
  accentText: string;
  radius: number;
  gap: number;
  dark: boolean;
};

export type ComposeReport = {
  archetype: string;
  brand: string;
  headline: string;
  sections: { role: string; kind: string; piece: string; from: string }[];
  design: { display: string; body: string; accent: string; radius: number; gap: number; dark: boolean };
  h1: number;
  images: number;
  strings: number;
};

const PALETTES: Omit<Design, "display" | "body" | "radius" | "gap">[] = [
  { bg: "#fbf9f6", surface: "#ffffff", alt: "#f2ede6", text: "#1d1a17", muted: "#6b635b", border: "#e3dbd1", accent: "#b4441f", accentText: "#fffaf5", dark: false },
  { bg: "#0e0f12", surface: "#16181d", alt: "#1f2229", text: "#f4f5f7", muted: "#9aa0aa", border: "#2a2e36", accent: "#7c8cff", accentText: "#0b0c10", dark: true },
  { bg: "#f7f9fb", surface: "#ffffff", alt: "#eef3f8", text: "#0f1720", muted: "#5b6b7b", border: "#dde6ef", accent: "#1f6feb", accentText: "#ffffff", dark: false },
  { bg: "#0f1410", surface: "#17201a", alt: "#1f2b22", text: "#f1f5f1", muted: "#9db0a2", border: "#27352c", accent: "#7bd88f", accentText: "#0b120d", dark: true },
  { bg: "#fdfbf7", surface: "#ffffff", alt: "#f5efe4", text: "#201b12", muted: "#7a6c56", border: "#e8dfcd", accent: "#8a6d3b", accentText: "#ffffff", dark: false },
  { bg: "#111014", surface: "#191820", alt: "#221f2b", text: "#f5f3f8", muted: "#a49fb4", border: "#2c2838", accent: "#c084fc", accentText: "#120c1a", dark: true },
  { bg: "#f8f8f6", surface: "#ffffff", alt: "#efefea", text: "#14140f", muted: "#6b6b62", border: "#e0e0d8", accent: "#2f6b4f", accentText: "#ffffff", dark: false },
  { bg: "#0b1016", surface: "#121922", alt: "#1a232e", text: "#eef3f8", muted: "#93a3b4", border: "#22303d", accent: "#38bdf8", accentText: "#04121b", dark: true },
];

const DISPLAY = ["playfair", "impact", "georgia", "narrow", "garamond", "palatino", "times", "trebuchet"];
const BODY = ["inter", "geist", "helvetica", "segoe", "roboto", "system", "verdana", "tahoma"];
const RADII = [0, 4, 10, 16, 24];
const GAPS = [12, 16, 20, 24, 32];

type Copy = { labels: string[]; titles: string[]; bodies: string[] };

const COPY: Record<string, Copy> = {
  restaurant: {
    labels: ["Menu", "Book a table", "The room", "Wine list", "Private dining", "Find us", "Open tonight", "Reserve"],
    titles: ["Charred hispi cabbage", "Day-boat sea bass", "Wood-fired flatbread", "Burnt honey tart", "Smoked aubergine", "Lamb shoulder for two"],
    bodies: [
      "Cooked over oak and served the moment it leaves the fire.",
      "The menu follows the market, so it changes most weeks.",
      "Small plates meant for the middle of the table.",
      "Walk in for lunch, book ahead for the counter.",
    ],
  },
  portfolio: {
    labels: ["Work", "About", "Process", "Contact", "Available for work", "Selected", "Say hello", "Read the case study"],
    titles: ["Identity for a north London bakery", "Editorial system for a quarterly", "Packaging for a small roastery", "Wayfinding for a concert hall", "Type specimen and website", "Signage for a bookshop"],
    bodies: [
      "A brand system built to hold up on a shopfront and a phone screen.",
      "Six weeks from first sketch to printed proofs.",
      "Drawn by hand, finished on the grid.",
      "Every project starts with the words, not the logo.",
    ],
  },
  agency: {
    labels: ["Work", "Services", "Team", "Contact", "Start a project", "Case studies", "Our process", "Get in touch"],
    titles: ["Positioning and launch for a fintech", "Brand system for a regional rail operator", "Campaign and site for a museum reopening", "Naming and identity for a climate fund", "Retail identity for a coffee group", "Product marketing for a developer tool"],
    bodies: [
      "Strategy, identity and the site that carries it, from one team.",
      "We write the words before we draw the logo.",
      "Six to twelve weeks, one launch, no handover cliff.",
      "Small senior team, no account layer in between.",
    ],
  },
  shop: {
    labels: ["New in", "Shop all", "Sizing", "Care", "Delivery", "Returns", "Add to bag", "Back in stock"],
    titles: ["Linen shirt in oat", "Wide-leg trouser in ink", "Merino crew in moss", "Canvas tote in natural", "Cotton overshirt in clay", "Wool scarf in charcoal"],
    bodies: [
      "Cut and finished in one workshop, in runs of a hundred.",
      "Washed twice so it arrives soft and stays that way.",
      "Free returns for thirty days, no questions.",
      "We restock the same pieces rather than replace them.",
    ],
  },
  product: {
    labels: ["Product", "Pricing", "Docs", "Sign in", "Start free", "See it work", "Book a demo", "Changelog"],
    titles: ["Everything in one window", "Fast on a slow connection", "Works with what you already use", "Permissions you can explain", "Export anything", "Search that understands names"],
    bodies: [
      "Opens straight into the work, with no setup wizard.",
      "Keyboard first, and every action is reversible.",
      "Your data stays yours, per person and per project.",
      "The first hour is free, and so is the second.",
    ],
  },
  docs: {
    labels: ["Guides", "API reference", "Quickstart", "Changelog", "Status", "Authentication", "Webhooks", "Errors"],
    titles: ["Send your first webhook", "Verify a signature", "Retry and backoff", "Idempotency keys", "Batch deliveries", "Replay a failed event"],
    bodies: [
      "Copy the snippet, paste your key, and you have a delivery in a minute.",
      "Every endpoint returns the same error shape, so one handler covers them all.",
      "Signatures are HMAC-SHA256 over the raw body with a timestamp header.",
      "Retries back off for six hours before the event is dropped.",
    ],
  },
  travel: {
    labels: ["Stays", "Trips", "Journal", "Book", "Check dates", "Rooms", "Getting here", "House rules"],
    titles: ["The harbour room", "Garden suite with a terrace", "Loft for four", "The long weekend", "Winter by the water", "Late summer rates"],
    bodies: [
      "A short walk from the water, with a kitchen you can actually cook in.",
      "Late checkout on Sundays, and someone who answers the phone.",
      "Rates include breakfast and the boat if the weather holds.",
      "Two nights minimum in season, no minimum out of it.",
    ],
  },
  gym: {
    labels: ["Classes", "Coaches", "Membership", "Timetable", "Book a class", "First month", "Strength", "Conditioning"],
    titles: ["Strength in small groups", "Conditioning, coached", "Beginner barbell course", "Open gym hours", "Six-week base block", "Mobility on Sundays"],
    bodies: [
      "Eight to a session, so a coach can actually watch you lift.",
      "A written programme that changes every month.",
      "Start where you are, and the plan follows.",
      "No contracts, cancel with a week's notice.",
    ],
  },
};

/** Sections per archetype, as part kinds, in the order a page reads. */
const GRAMMAR: Record<string, { role: string; kind: string }[]> = {
  restaurant: [{ role: "Menu", kind: "cards" }, { role: "The room", kind: "media" }, { role: "Book", kind: "forms" }],
  portfolio: [{ role: "Selected work", kind: "media" }, { role: "What I do", kind: "cards" }, { role: "Kind words", kind: "comments" }],
  agency: [{ role: "What we do", kind: "cards" }, { role: "Clients", kind: "comments" }, { role: "Contact", kind: "forms" }],
  shop: [{ role: "New in", kind: "media" }, { role: "Collections", kind: "cards" }, { role: "Delivery", kind: "tables" }],
  product: [{ role: "What it does", kind: "cards" }, { role: "Pricing", kind: "pricing" }, { role: "What people say", kind: "comments" }],
  docs: [{ role: "Quickstart", kind: "cards" }, { role: "Reference", kind: "tables" }, { role: "Sections", kind: "tabs" }],
  travel: [{ role: "Rooms", kind: "media" }, { role: "Rates", kind: "tables" }, { role: "Book", kind: "forms" }],
  gym: [{ role: "Sessions", kind: "cards" }, { role: "Membership", kind: "pricing" }, { role: "Members", kind: "comments" }],
};

const hash = (s: string): number => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
};

const pick = <T,>(seed: string, arr: T[]): T => arr[hash(seed) % arr.length];
const fontStack = (id: string) => FONTS.find((f) => f.id === id)?.stack ?? "Inter, system-ui, sans-serif";

/** One design direction per project: type pairing, palette, radius and spacing from the subject. */
export function designFor(seed: string): Design {
  const pal = pick(seed + "palette", PALETTES);
  const display = pick(seed + "display", DISPLAY);
  const body = pick(seed + "body", BODY);
  return {
    ...pal,
    display: fontStack(display),
    body: fontStack(body),
    radius: pick(seed + "radius", RADII),
    gap: pick(seed + "gap", GAPS),
  };
}

const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;
const luminance = (hex: string): number => {
  const h = hex.length === 4 ? "#" + hex[1] + hex[1] + hex[2] + hex[2] + hex[3] + hex[3] : hex;
  const r = parseInt(h.slice(1, 3), 16) / 255;
  const g = parseInt(h.slice(3, 5), 16) / 255;
  const b = parseInt(h.slice(5, 7), 16) / 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** Repaints a piece into the project's palette: backgrounds, text, borders, accent. */
function repaint(node: ForgeNode, design: Design) {
  for (const [key, raw] of Object.entries(node.style)) {
    const value = String(raw);
    if (!HEX.test(value)) continue;
    const k = key.toLowerCase();
    if (k.includes("border")) node.style[key] = design.border;
    else if (k.includes("background") || k === "backgroundcolor" || k === "fill") {
      node.style[key] = luminance(value) > 0.5 ? design.surface : design.alt;
    } else if (k.includes("color")) node.style[key] = luminance(value) > 0.55 ? design.muted : design.text;
  }
}

const SYMBOL = /^[\s\p{P}\p{S}]+$/u;

/** Rewrites every string in a piece with copy about the subject, so nothing of the source survives. */
function retext(node: ForgeNode, copy: Copy, counters: { label: number; title: number; body: number }, design: Design, isHeading = false) {
  const text = String(node.props.text ?? "");
  if (text && !SYMBOL.test(text)) {
    if (isHeading || node.type === "Heading" || text.length > 40) {
      node.props.text = copy.bodies[counters.body++ % copy.bodies.length];
    } else if (text.length > 14) {
      node.props.text = copy.titles[counters.title++ % copy.titles.length];
    } else {
      node.props.text = copy.labels[counters.label++ % copy.labels.length];
    }
  }
  if (node.type === "Heading") node.props.level = "h2";
  const size = parseFloat(String(node.style.fontSize ?? "0")) || 0;
  if (node.type === "Heading" || node.type === "Text") {
    node.style.fontFamily = size >= 26 ? design.display : design.body;
  }
  if (node.style.borderRadius && /^[0-9.]+px$/.test(String(node.style.borderRadius))) {
    node.style.borderRadius = `${design.radius}px`;
  }
}

function fillImages(node: ForgeNode, images: string[], counter: { i: number }) {
  for (const [key, raw] of Object.entries(node.props)) {
    const value = String(raw);
    if (/^\/(brandimg|brandlogos|mascots|characters|emoji)\//.test(value) || (node.type === "Image" && key === "src")) {
      node.props[key] = images[counter.i++ % images.length];
    }
  }
}

let seq = 0;
const nid = (tag: string) => `cmp_${tag}_${(seq += 1)}`;

function text(content: string, style: Record<string, string>): ForgeNode {
  return { id: nid("t"), type: "Text", name: content.slice(0, 22), props: { text: content }, style, children: [] };
}

function hero(design: Design, headline: string, sub: string, cta: string, eyebrow: string, image: string): ForgeNode {
  const button: ForgeNode = {
    id: nid("btn"),
    type: "Box",
    name: "Primary",
    props: {},
    style: {
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      padding: "14px 22px",
      backgroundColor: design.accent,
      borderRadius: `${design.radius}px`,
    },
    children: [text(cta, { color: design.accentText, fontSize: "15px", fontWeight: "600", fontFamily: design.body })],
  };
  const column: ForgeNode = {
    id: nid("col"),
    type: "Stack",
    name: "Hero copy",
    props: {},
    style: { display: "flex", flexDirection: "column", gap: "20px", flex: "1 1 0", minWidth: "0" },
    children: [
      text(eyebrow, { color: design.accent, fontSize: "13px", fontWeight: "600", letterSpacing: "0.08em", textTransform: "uppercase", fontFamily: design.body }),
      { id: nid("h1"), type: "Heading", name: "Title", props: { text: headline, level: "h1" }, style: { fontFamily: design.display, fontSize: "56px", lineHeight: "1.04", letterSpacing: "-0.02em", color: design.text, fontWeight: "600" }, children: [] },
      text(sub, { fontFamily: design.body, fontSize: "18px", lineHeight: "1.5", color: design.muted, maxWidth: "540px" }),
      { id: nid("ctarow"), type: "Row", name: "Actions", props: {}, style: { display: "flex", flexDirection: "row", alignItems: "center", gap: "12px", marginTop: "8px" }, children: [button] },
    ],
  };
  const picture: ForgeNode = {
    id: nid("pic"),
    type: "Image",
    name: "Hero image",
    props: { src: image, alt: "" },
    style: { flex: "1 1 0", width: "100%", height: "440px", objectFit: "cover", borderRadius: `${design.radius}px` },
    children: [],
  };
  return {
    id: nid("hero"),
    type: "Row",
    name: "Hero",
    props: {},
    style: {
      display: "flex",
      flexDirection: "row",
      alignItems: "center",
      gap: `${design.gap * 2}px`,
      padding: "72px 56px",
      backgroundColor: design.bg,
    },
    children: [column, picture],
  };
}

function sectionTitle(role: string, design: Design): ForgeNode {
  return {
    id: nid("sechead"),
    type: "Stack",
    name: "Section head",
    props: {},
    style: { display: "flex", flexDirection: "column", gap: "8px", padding: "0 56px" },
    children: [
      { id: nid("h2"), type: "Heading", name: "Section", props: { text: role, level: "h2" }, style: { fontFamily: design.display, fontSize: "32px", lineHeight: "1.12", color: design.text, fontWeight: "600" } , children: [] },
    ],
  };
}

export function setPartsBase(base: string) {
  configurePartsLoader(async (kindId) => {
    const response = await fetch(`${base}/parts/${kindId}.json`);
    if (!response.ok) throw new Error(`parts/${kindId}: ${response.status}`);
    return (await response.json()) as never;
  });
}

export async function composeFromParts(input: GenerateInput): Promise<{ ast: ForgeNode; report: ComposeReport } | null> {
  const profile = classifySubject(input);
  const seed = `${input.name} ${input.description ?? ""}`;
  const brand = brandName(profile, input.name);
  const subject = input.description?.trim() || `${profile.label.toLowerCase()} project`;
  const design = designFor(seed);
  const images = input.images?.length ? input.images : IMAGES[profile.id];
  const copy = COPY[profile.id] ?? COPY.product;
  const counters = { label: 0, title: 0, body: 0 };
  const imageCounter = { i: 0 };

  const sections: ComposeReport["sections"] = [];
  const children: ForgeNode[] = [];

  // Nav
  try {
    const kind = await loadKind("nav");
    const variant = pick(seed + "nav", kind.variants);
    const tree = variant.build();
    const walk = (n: ForgeNode) => {
      retext(n, copy, counters, design);
      repaint(n, design);
      n.children.forEach(walk);
    };
    walk(tree);
    tree.name = "Nav";
    children.push(tree);
    sections.push({ role: "Nav", kind: "nav", piece: variant.name, from: variant.from });
  } catch {
    /* no nav kind: the hero carries the brand */
  }

  children.push(hero(design, profile.headline(brand, subject), profile.sub(brand, subject), profile.cta, brand, images[0]));

  const grammar = GRAMMAR[profile.id] ?? GRAMMAR.product;
  for (const step of grammar) {
    try {
      const kind = await loadKind(step.kind);
      if (!kind.variants.length) continue;
      const variant = pick(seed + step.role, kind.variants);
      const tree = variant.build();
      const walk = (n: ForgeNode) => {
        retext(n, copy, counters, design);
        fillImages(n, images, imageCounter);
        repaint(n, design);
        n.children.forEach(walk);
      };
      walk(tree);
      const wrapper: ForgeNode = {
        id: nid("sec"),
        type: "Stack",
        name: step.role,
        props: {},
        style: { display: "flex", flexDirection: "column", gap: `${design.gap}px`, padding: "48px 0", backgroundColor: design.bg },
        children: [sectionTitle(step.role, design), tree],
      };
      children.push(wrapper);
      sections.push({ role: step.role, kind: step.kind, piece: variant.name, from: variant.from });
    } catch {
      /* a kind that will not load does not stop the page */
    }
  }

  // Footer
  try {
    const kind = await loadKind("footers");
    const variant = pick(seed + "footer", kind.variants);
    const tree = variant.build();
    const walk = (n: ForgeNode) => {
      retext(n, copy, counters, design);
      repaint(n, design);
      n.children.forEach(walk);
    };
    walk(tree);
    tree.name = "Footer";
    children.push(tree);
    sections.push({ role: "Footer", kind: "footers", piece: variant.name, from: variant.from });
  } catch {
    /* no footer kind */
  }

  const ast: ForgeNode = {
    id: nid("page"),
    type: "Page",
    name: brand,
    props: {},
    style: { display: "flex", flexDirection: "column", width: "100%", minHeight: "100%", backgroundColor: design.bg, color: design.text, fontFamily: design.body },
    children,
  };

  let h1 = 0;
  let imageCount = 0;
  let strings = 0;
  const audit = (n: ForgeNode) => {
    if (n.type === "Heading" && n.props.level === "h1") h1 += 1;
    if (n.props.text) strings += 1;
    for (const v of [...Object.values(n.props), ...Object.values(n.style)]) {
      if (typeof v === "string" && /\/brandimg\//.test(v)) imageCount += 1;
    }
    n.children.forEach(audit);
  };
  audit(ast);

  return {
    ast,
    report: {
      archetype: profile.id,
      brand,
      headline: profile.headline(brand, subject),
      sections,
      design: { display: design.display, body: design.body, accent: design.accent, radius: design.radius, gap: design.gap, dark: design.dark },
      h1,
      images: imageCount,
      strings,
    },
  };
}
