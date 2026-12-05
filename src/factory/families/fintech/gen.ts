import type { ForgeNode } from "../../../lib/ast/types";
import { n, wt, ic, A, AUTO, pill, lnk, screen, page, SANS, SERIF, MONO } from "../../../lib/ast/templates/kit2";
import type { FintechBrand, FintechProduct, FintechCard, FintechFeeGroup, FintechSection } from "./schema";

/**
 * Every visible sentence in this file comes from the brand JSON, and every string in the
 * brand JSON comes from that brand's own site. Nothing here writes marketing copy.
 */

const FONTS: Record<string, string> = {
  sans: SANS,
  grotesk: "'Helvetica Neue', Helvetica, Arial, sans-serif, 'Noto Color Emoji'",
  serif: SERIF,
  mono: MONO,
};

function mix(a: string, b: string, t: number) {
  const pa = a.replace("#", ""), pb = b.replace("#", "");
  const ch = (i: number) => Math.round(parseInt(pa.slice(i, i + 2), 16) * (1 - t) + parseInt(pb.slice(i, i + 2), 16) * t);
  return "#" + [0, 2, 4].map((i) => ch(i).toString(16).padStart(2, "0")).join("");
}

function rgba(hex: string, a: number) {
  const h = hex.replace("#", "");
  const r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), bl = parseInt(h.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${bl}, ${a})`;
}

function palette(b: FintechBrand) {
  const t = b.theme;
  const dark = t.variant === "dark";
  return {
    ...t,
    deep: mix(t.accent, t.ink, 0.64),
    font: FONTS[t.font] ?? SANS,
  };
}
type P = ReturnType<typeof palette>;

const txt = (p: P) => (s: string, size: number, color: string, extra: Record<string, string> = {}) => wt(s, size, color, { fontFamily: p.font, ...extra });

const W = "1160px";
const richProducts = (b: FintechBrand) => b.products.filter((x) => x.blurb || x.features.length);
const richCards = (b: FintechBrand) => b.cards.filter((x) => x.blurb || x.features.length);
const goodPoints = (b: FintechBrand) => b.security.points.filter((x) => x.body);
/** Views that have real content. Links to any other view are dropped. */
function liveViews(b: FintechBrand): Set<string> {
  const v = new Set<string>(["home"]);
  if (richProducts(b).length) v.add("products");
  if (b.fees.length) v.add("pricing");
  if (richCards(b).length) v.add("cards");
  if (goodPoints(b).length >= 2) v.add("security");
  if (b.about.body || b.about.mission) v.add("company");
  if (b.faq.length) v.add("help");
  return v;
}

/* ------------------------------------------------------------------ chrome */

function logoMark(b: FintechBrand, size = 32) {
  return n("Image", b.name + " logo", { height: `${size}px`, width: "auto", maxWidth: "170px", objectFit: "contain", background: "transparent", borderWidth: "0px", borderRadius: "0px" }, [], { src: b.logo.image!, alt: b.name });
}

function logoLockup(b: FintechBrand) {
  return n("Row", "Logo", { gap: "10px", alignItems: "center", flex: "none" }, [logoMark(b)]);
}

function siteNav(b: FintechBrand, p: P) {
  const T = txt(p);
  return n("Row", "Site navigation", { width: "100%", height: "78px", flex: "none", paddingX: "40px", gap: "30px", alignItems: "center", background: p.navBg, borderBottomWidth: "1px", borderColor: p.line }, [
    A(logoLockup(b), { go: "home" }),
    n("Row", "Links", { gap: "22px", alignItems: "center" }, b.nav.map((l) => lnk(l.label, l.go!, p.navInk, 14.5, { fontWeight: "500", opacity: "0.92" }))),
    n("Row", "Right", { marginLeft: "auto", gap: "16px", alignItems: "center" }, [
      ...(b.navCta ? [pill(b.navCta.label, b.navCta.go, p.accent, p.accentFg, { h: 42, size: 14, radius: p.radius, weight: "700", px: "20px" })] : []),
    ]),
  ]);
}

function siteFooter(b: FintechBrand, p: P) {
  const T = txt(p);
  return n("Stack", "Footer", { width: "100%", flex: "none", padding: "52px 40px 28px", background: p.bg, borderTopWidth: "1px", borderColor: p.line, gap: "30px", alignItems: "center" }, [
    n("Row", "Footer columns", { width: W, ...AUTO, gap: "40px", alignItems: "flex-start" }, [
      n("Stack", "Brand", { width: "300px", gap: "12px", flex: "none" }, [logoLockup(b)]),
      ...b.footer.map((col) =>
        n("Stack", col.title, { gap: "9px", flex: "1" }, [
          T(col.title, 12, p.mute, { fontWeight: "700", letterSpacing: "0.08em", textTransform: "uppercase" }),
          ...col.links.map((l) => (l.go ? lnk(l.label, l.go, p.ink, 13.5) : T(l.label, 13.5, p.ink))),
        ])),
    ]),
    n("Row", "Legal", { width: W, ...AUTO, gap: "16px", alignItems: "center", paddingTop: "18px", borderTopWidth: "1px", borderColor: p.line }, [T(b.name, 12, p.mute)]),
  ]);
}

/* --------------------------------------------------------------- sections */

function pageHead(b: FintechBrand, p: P, title: string, sub: string) {
  const T = txt(p);
  return n("Stack", "Page head", { width: "100%", padding: "64px 40px 56px", background: p.heroBg, alignItems: "center" }, [
    n("Row", "Head inner", { width: W, ...AUTO, gap: "44px", alignItems: "center" }, [
      n("Stack", "Copy", { flex: "1", gap: "14px" }, [
        T(title, 44, p.heroInk, { fontWeight: "800", letterSpacing: "-0.03em", lineHeight: "1.05", textTransform: p.caps ? "uppercase" : "none" }),
        ...(sub ? [T(sub, 16.5, p.heroInk, { opacity: "0.82", lineHeight: "1.55", width: "720px" })] : []),
      ]),
    ]),
  ]);
}

function sectionHead(p: P, title: string, sub: string, link?: { label: string; go: string }) {
  const T = txt(p);
  return n("Row", "Section head", { width: "100%", justifyContent: "space-between", alignItems: "flex-end", gap: "30px" }, [
    n("Stack", "Copy", { gap: "8px", flex: "1" }, [
      T(title, 34, p.ink, { fontWeight: "800", letterSpacing: "-0.025em", lineHeight: "1.1", textTransform: p.caps ? "uppercase" : "none" }),
      ...(sub ? [T(sub, 15.5, p.mute, { lineHeight: "1.55", width: "720px" })] : []),
    ]),
    ...(link ? [lnk(link.label, link.go, p.ink, 14, { fontWeight: "700" })] : []),
  ]);
}

function productCard(b: FintechBrand, p: P, item: FintechProduct) {
  const T = txt(p);
  return n("Stack", item.name, { flex: "1", gap: "10px", padding: "24px", borderRadius: p.radius, borderWidth: "1px", borderColor: p.line, background: p.card, alignItems: "flex-start" }, [
    n("Row", "Top", { width: "100%", justifyContent: "space-between", alignItems: "center" }, [
      T(item.name, 17, p.ink, { fontWeight: "700" }),
      ...(item.price ? [T(item.price, 14, p.ink, { fontWeight: "700" })] : []),
    ]),
    ...(item.blurb ? [T(item.blurb, 13.5, p.mute, { lineHeight: "1.55" })] : []),
    ...(item.features.length
      ? [n("Stack", "Features", { gap: "7px", width: "100%", paddingTop: "4px" }, item.features.slice(0, 5).map((f) =>
          n("Row", "Feature", { gap: "9px", alignItems: "flex-start" }, [ic("check", 14, p.deep), T(f, 13, p.ink, { lineHeight: "1.45", flex: "1" })])))]
      : []),
    ...(item.link ? [lnk(item.link.label, item.link.go, p.deep, 13, { fontWeight: "700" })] : []),
  ]);
}

function cardRow(b: FintechBrand, p: P, card: FintechCard) {
  const T = txt(p);
  const h = Math.round((200 * 188) / 298);
  return n("Row", card.name, { gap: "26px", alignItems: "center", padding: "22px", borderRadius: p.radius, borderWidth: "1px", borderColor: p.line, background: p.card, width: "100%" }, [
    n("Box", "Card image", { width: "200px", height: `${h}px`, flex: "none", overflow: "hidden", borderRadius: "10px" }, [
      n("Image", "Card photo", { width: "100%", height: "100%", objectFit: "contain", borderWidth: "0px" }, [], { src: card.image!, alt: card.name }),
    ]),
    n("Stack", "Copy", { flex: "1", gap: "6px" }, [
      T(card.name, 18, p.ink, { fontWeight: "700" }),
      ...(card.blurb ? [T(card.blurb, 13.5, p.mute, { lineHeight: "1.5" })] : []),
      ...(card.features.length ? [T(card.features.join("  \u00b7  "), 12.5, p.mute)] : []),
    ]),
    n("Stack", "Price", { gap: "6px", alignItems: "flex-end", flex: "none" }, [
      T(card.fee, 15, p.ink, { fontWeight: "700" }),
      T(card.network, 12, p.mute),
    ]),
  ]);
}

function feeTable(group: FintechFeeGroup, p: P) {
  const T = txt(p);
  return n("Stack", group.title, { width: "100%", gap: "2px", padding: "22px 24px", borderRadius: p.radius, borderWidth: "1px", borderColor: p.line, background: p.card }, [
    T(group.title, 17, p.ink, { fontWeight: "700", paddingBottom: "8px" }),
    ...group.items.map((f) =>
      n("Row", f.label, { width: "100%", justifyContent: "space-between", alignItems: "baseline", gap: "24px", paddingY: "10px", borderTopWidth: "1px", borderColor: p.line }, [
        n("Stack", "Label", { gap: "2px", flex: "1" }, [T(f.label, 14, p.ink), ...(f.note ? [T(f.note, 12, p.mute)] : [])]),
        T(f.value, 14, p.ink, { fontWeight: "700", flex: "none" }),
      ])),
  ]);
}

/** One home-page band. Its copy is the brand's; the renderer only decides the shape. */
function bandLive(b: FintechBrand, s: FintechSection): boolean {
  if (s.kind === "products") return richProducts(b).length >= 2;
  if (s.kind === "cards") return richCards(b).length >= 1;
  if (s.kind === "security") return goodPoints(b).length >= 2;
  if (s.kind === "stats") return b.stats.length >= 3;
  if (s.kind === "text") return !!(s.sub || s.image);
  return true;
}

function band(b: FintechBrand, p: P, s: FintechSection): ForgeNode {
  const T = txt(p);
  if (s.kind === "products" && s.style === "list") {
    return n("Stack", "Products list band", { width: "100%", padding: "56px 40px", alignItems: "center", background: p.bg }, [
      n("Stack", "Inner", { width: W, ...AUTO, gap: "26px" }, [
        sectionHead(p, s.title, s.sub ?? "", s.link),
        n("Stack", "Rows", { width: "100%" }, richProducts(b).slice(0, s.count ?? 4).map((item) =>
          n("Row", item.name, { width: "100%", gap: "30px", alignItems: "flex-start", paddingY: "22px", borderTopWidth: "1px", borderColor: p.line }, [
            T(item.name, 20, p.ink, { fontWeight: "800", width: "240px", flex: "none" }),
            n("Stack", "Copy", { flex: "1", gap: "8px" }, [
              ...(item.blurb ? [T(item.blurb, 15, p.mute, { lineHeight: "1.55" })] : []),
              ...(item.features.length ? [T(item.features.join("  \u00b7  "), 13, p.ink, { lineHeight: "1.5" })] : []),
            ]),
            T(item.price || " ", 15, p.ink, { fontWeight: "700", width: "130px", flex: "none", textAlign: "right" }),
          ]))),
      ]),
    ]);
  }
  if (s.kind === "products" && s.style === "cols2") {
    const list = richProducts(b).slice(0, s.count ?? 4);
    const rows: FintechProduct[][] = [];
    for (let i = 0; i < list.length; i += 2) rows.push(list.slice(i, i + 2));
    return n("Stack", "Products tiles band", { width: "100%", padding: "56px 40px", alignItems: "center", background: p.card }, [
      n("Stack", "Inner", { width: W, ...AUTO, gap: "26px" }, [
        sectionHead(p, s.title, s.sub ?? "", s.link),
        ...rows.map((row) => n("Row", "Pair", { gap: "18px", width: "100%", alignItems: "stretch" }, row.map((item) => productCard(b, p, item)))),
      ]),
    ]);
  }
  if (s.kind === "products") {
    return n("Stack", "Products band", { width: "100%", padding: "56px 40px", alignItems: "center", background: p.bg }, [
      n("Stack", "Inner", { width: W, ...AUTO, gap: "34px" }, [
        sectionHead(p, s.title, s.sub ?? "", s.link),
        n("Row", "Cards", { gap: "18px", alignItems: "stretch", width: "100%" }, richProducts(b).slice(0, s.count ?? 3).map((item) => productCard(b, p, item))),
      ]),
    ]);
  }
  if (s.kind === "stats" && s.style === "inline") {
    return n("Stack", "Stats inline", { width: "100%", padding: "44px 40px", alignItems: "center", background: p.bg, gap: "22px" }, [
      ...(s.title ? [T(s.title, 26, p.ink, { fontWeight: "800", letterSpacing: "-0.02em", textAlign: "center" })] : []),
      n("Row", "Stats", { width: W, ...AUTO, alignItems: "stretch", gap: "20px" }, b.stats.map((st) =>
        n("Stack", "Stat " + st.label, { flex: "1", gap: "6px", paddingTop: "14px", borderTopWidth: "3px", borderColor: p.accent }, [
          T(st.value, 36, p.ink, { fontWeight: "800", letterSpacing: "-0.02em" }),
          T(st.label, 13, p.mute, { lineHeight: "1.45" }),
        ]))),
    ]);
  }
  if (s.kind === "stats" && s.style === "cards") {
    return n("Stack", "Stats cards", { width: "100%", padding: "48px 40px", alignItems: "center", background: p.card, gap: "22px" }, [
      ...(s.title ? [T(s.title, 28, p.ink, { fontWeight: "800", letterSpacing: "-0.02em", textAlign: "center" })] : []),
      n("Row", "Stats", { width: W, ...AUTO, alignItems: "stretch", gap: "16px" }, b.stats.map((st) =>
        n("Stack", "Stat " + st.label, { flex: "1", gap: "6px", padding: "22px", borderRadius: p.radius, background: p.bg, borderWidth: "1px", borderColor: p.line }, [
          T(st.value, 30, p.deep, { fontWeight: "800" }),
          T(st.label, 13, p.mute, { lineHeight: "1.45" }),
        ]))),
    ]);
  }
  if (s.kind === "stats") {
    return n("Stack", "Stats band", { width: "100%", padding: "56px 40px", background: p.ink, alignItems: "center", gap: "24px" }, [
      ...(s.title ? [T(s.title, 30, p.bg, { fontWeight: "800", letterSpacing: "-0.02em", textAlign: "center" })] : []),
      n("Row", "Stats", { width: W, ...AUTO, alignItems: "stretch" }, b.stats.map((st, i) =>
        n("Stack", "Stat " + st.label, { flex: "1", gap: "6px", paddingX: "26px", borderLeftWidth: i === 0 ? "0px" : "1px", borderColor: rgba(p.bg, 0.18) }, [
          T(st.value, 34, p.bg, { fontWeight: "800", letterSpacing: "-0.02em" }),
          T(st.label, 13, p.bg, { opacity: "0.8", lineHeight: "1.45" }),
        ]))),
    ]);
  }
  if (s.kind === "cards" && s.style === "feature") {
    const c = richCards(b)[0];
    return n("Stack", "Card feature band", { width: "100%", padding: "56px 40px", alignItems: "center", background: p.card }, [
      n("Row", "Inner", { width: W, ...AUTO, gap: "56px", alignItems: "center" }, [
        n("Box", "Card image", { width: "460px", height: "300px", flex: "none", borderRadius: p.radius, overflow: "hidden", background: p.bg }, [
          n("Image", "Card photo", { width: "100%", height: "100%", objectFit: "contain", borderWidth: "0px" }, [], { src: c.image!, alt: c.name }),
        ]),
        n("Stack", "Copy", { flex: "1", gap: "14px" }, [
          T(s.title, 32, p.ink, { fontWeight: "800", letterSpacing: "-0.025em", lineHeight: "1.1" }),
          ...(s.sub ? [T(s.sub, 15, p.mute, { lineHeight: "1.6" })] : []),
          T(c.name, 18, p.ink, { fontWeight: "700" }),
          ...(c.blurb ? [T(c.blurb, 14.5, p.mute, { lineHeight: "1.55" })] : []),
          ...c.features.map((f) => n("Row", "Feature", { gap: "9px", alignItems: "flex-start" }, [ic("check", 14, p.deep), T(f, 13.5, p.ink, { flex: "1" })])),
          T(c.fee, 16, p.ink, { fontWeight: "800" }),
          ...(s.link ? [lnk(s.link.label, s.link.go, p.deep, 14, { fontWeight: "700" })] : []),
        ]),
      ]),
    ]);
  }
  if (s.kind === "cards") {
    return n("Stack", "Cards band", { width: "100%", padding: "56px 40px", alignItems: "center", background: p.bg }, [
      n("Stack", "Inner", { width: W, ...AUTO, gap: "22px" }, [sectionHead(p, s.title, s.sub ?? "", s.link), ...richCards(b).map((c) => cardRow(b, p, c))]),
    ]);
  }
  if (s.kind === "security" && (s.style === "list" || s.style === "split")) {
    const pts = goodPoints(b).map((point, i) =>
      n("Row", point.title, { width: "100%", gap: "24px", alignItems: "flex-start", paddingY: "18px", borderTopWidth: "1px", borderColor: p.line }, [
        T(String(i + 1).padStart(2, "0"), 14, p.deep, { fontWeight: "800", width: "34px", flex: "none" }),
        T(point.title, 17, p.ink, { fontWeight: "700", width: "300px", flex: "none" }),
        T(point.body, 14, p.mute, { lineHeight: "1.6", flex: "1" }),
      ]));
    return n("Stack", "Security list band", { width: "100%", padding: "52px 40px", alignItems: "center", background: p.bg }, [
      n("Row", "Inner", { width: W, ...AUTO, gap: s.style === "split" ? "50px" : "0px", alignItems: "flex-start", ...(s.style === "split" ? {} : { flexDirection: "column" }) }, [
        n("Stack", "Head", { gap: "10px", ...(s.style === "split" ? { width: "340px", flex: "none" } : { width: "100%", paddingBottom: "14px" }) }, [
          T(s.title, 32, p.ink, { fontWeight: "800", letterSpacing: "-0.025em", lineHeight: "1.1" }),
          ...(s.sub ? [T(s.sub, 15, p.mute, { lineHeight: "1.55" })] : []),
          ...(s.link ? [lnk(s.link.label, s.link.go, p.deep, 14, { fontWeight: "700" })] : []),
        ]),
        n("Stack", "Points", { flex: "1", width: "100%" }, pts),
      ]),
    ]);
  }
  if (s.kind === "security") {
    return n("Stack", "Security band", { width: "100%", padding: "52px 40px", alignItems: "center", background: p.card }, [
      n("Stack", "Inner", { width: W, ...AUTO, gap: "30px" }, [
        sectionHead(p, s.title, s.sub ?? "", s.link),
        n("Row", "Points", { gap: "18px", alignItems: "stretch", width: "100%" }, goodPoints(b).map((point) =>
          n("Stack", point.title, { flex: "1", gap: "10px", padding: "24px", borderRadius: p.radius, borderWidth: "1px", borderColor: p.line, background: p.bg }, [
            ic(point.icon || "shield", 24, p.deep),
            T(point.title, 16.5, p.ink, { fontWeight: "700" }),
            ...(point.body ? [T(point.body, 13.5, p.mute, { lineHeight: "1.55" })] : []),
          ]))),
      ]),
    ]);
  }
  if (s.kind === "text") {
    const visual = s.image
      ? [n("Box", "Photo frame", { width: "440px", height: "320px", flex: "none", borderRadius: p.radius, overflow: "hidden", background: p.line }, [
          n("Image", "Photo", { width: "100%", height: "100%", objectFit: "cover", borderWidth: "0px" }, [], { src: s.image, alt: b.name }),
        ])]
      : [];
    return n("Stack", "Text band", { width: "100%", padding: "52px 40px", alignItems: "center", background: p.bg }, [
      n("Row", "Inner", { width: W, ...AUTO, gap: "50px", alignItems: "center" }, [
        n("Stack", "Copy", { flex: "1", gap: "16px" }, [
          T(s.title, 34, p.ink, { fontWeight: "800", letterSpacing: "-0.025em", lineHeight: "1.12" }),
          ...(s.sub ? [T(s.sub, 15.5, p.mute, { lineHeight: "1.6", width: "620px" })] : []),
          ...(s.link ? [lnk(s.link.label, s.link.go, p.deep, 14, { fontWeight: "700" })] : []),
        ]),
        ...visual,
      ]),
    ]);
  }
  return n("Stack", "CTA band", { width: "100%", padding: "64px 40px", background: p.accent, alignItems: "center", gap: "16px" }, [
    T(s.title, 36, p.accentFg, { fontWeight: "800", letterSpacing: "-0.025em", textAlign: "center" }),
    ...(s.sub ? [T(s.sub, 15.5, p.accentFg, { opacity: "0.9", textAlign: "center" })] : []),
    ...(s.link ? [pill(s.link.label, s.link.go, p.accentFg, p.accent, { h: 52, size: 15, radius: p.radius, weight: "700", px: "28px" })] : []),
  ]);
}

/* ---------------------------------------------------------------- screens */

function heroBand(b: FintechBrand, p: P): ForgeNode {
  const T = txt(p);
  const shape = b.hero.shape ?? (p.variant === "center" ? "center" : "split");
  const centered = shape === "center" || shape === "wide";
  const copy = n("Stack", "Hero copy", { flex: "1", gap: "20px", ...(centered ? { alignItems: "center", width: "100%" } : { width: "620px", flex: "none" }) }, [
    ...(b.hero.eyebrow ? [n("Row", "Eyebrow", { gap: "9px", alignItems: "center", padding: "7px 15px 7px 9px", borderRadius: "999px", background: rgba(p.heroInk, 0.07), alignSelf: centered ? "center" : "flex-start" }, [
      n("Box", "Dot", { width: "7px", height: "7px", borderRadius: "999px", background: p.accent }),
      T(b.hero.eyebrow, 12.5, p.heroInk, { fontWeight: "600" }),
    ])] : []),
    T(b.hero.headline, centered ? 60 : 56, p.heroInk, { fontWeight: "800", letterSpacing: "-0.035em", lineHeight: "1.03", textTransform: p.caps ? "uppercase" : "none", ...(centered ? { textAlign: "center", width: "900px" } : { width: "620px" }) }),
    ...(b.hero.sub ? [T(b.hero.sub, 18, p.heroInk, { lineHeight: "1.55", opacity: "0.86", ...(centered ? { textAlign: "center", width: "700px" } : { width: "540px" }) })] : []),
    n("Row", "CTAs", { gap: "12px", alignItems: "center", paddingTop: "6px", ...(centered ? { justifyContent: "center" } : {}) }, [
      pill(b.hero.cta.label, b.hero.cta.go, p.accent, p.accentFg, { h: 52, size: 15, radius: p.radius, weight: "700", px: "26px" }),
      ...(b.hero.cta2 ? [pill(b.hero.cta2.label, b.hero.cta2.go, "transparent", p.heroInk, { h: 52, size: 15, radius: p.radius, weight: "700", px: "24px", line: rgba(p.heroInk, 0.35) })] : []),
    ]),
  ]);
  const wide = shape === "wide";
  const visual = b.hero.image
    ? [n("Box", "Photo frame", { width: wide ? W : "440px", height: wide ? "380px" : "500px", flex: "none", borderRadius: p.radius, overflow: "hidden", background: p.line }, [
        n("Image", "Photo", { width: "100%", height: "100%", objectFit: "cover", borderWidth: "0px" }, [], { src: b.hero.image, alt: b.name }),
      ])]
    : [];
  return centered
    ? n("Stack", "Hero", { width: "100%", background: p.heroBg, padding: "72px 40px 56px", alignItems: "center", gap: "34px" }, [copy, ...visual])
    : n("Stack", "Hero", { width: "100%", background: p.heroBg, padding: "72px 40px 64px", alignItems: "center" }, [
        n("Row", "Hero inner", { width: W, ...AUTO, gap: "50px", alignItems: "center" }, shape === "imageLeft" ? [...visual, copy] : [copy, ...visual]),
      ]);
}

function homeScreen(b: FintechBrand, p: P): ForgeNode {
  return screen("home", { width: "100%", background: p.bg, gap: "0px" }, [siteNav(b, p), heroBand(b, p), ...b.sections.filter((s) => bandLive(b, s)).map((s) => band(b, p, s)), siteFooter(b, p)]);
}

function productsScreen(b: FintechBrand, p: P): ForgeNode {
  return screen("products", { width: "100%", background: p.bg, gap: "0px" }, [
    siteNav(b, p),
    pageHead(b, p, b.pages.products.title, b.pages.products.sub),
    n("Stack", "Body", { width: W, ...AUTO, padding: "56px 0px 80px", gap: "20px" }, richProducts(b).map((item) =>
      n("Stack", item.name, { width: "100%", gap: "10px", padding: "26px", borderRadius: p.radius, borderWidth: "1px", borderColor: p.line, background: p.card }, [
        n("Row", "Top", { width: "100%", justifyContent: "space-between", alignItems: "baseline" }, [txt(p)(item.name, 22, p.ink, { fontWeight: "800" }), ...(item.price ? [txt(p)(item.price, 16, p.ink, { fontWeight: "700" })] : [])]),
        ...(item.blurb ? [txt(p)(item.blurb, 15, p.mute, { lineHeight: "1.6", width: "820px" })] : []),
        ...(item.features.length
          ? [n("Row", "Features", { gap: "26px", flexWrap: "wrap", paddingTop: "6px" }, item.features.map((f) => n("Row", "Feature", { gap: "8px", alignItems: "center" }, [ic("check", 14, p.deep), txt(p)(f, 13.5, p.ink)])))]
          : []),
        ...(item.link ? [lnk(item.link.label, item.link.go, p.deep, 13.5, { fontWeight: "700" })] : []),
      ]))),
    siteFooter(b, p),
  ]);
}

function comparePlans(b: FintechBrand, p: P) {
  const T = txt(p);
  const plans = richProducts(b);
  return n("Row", "Plan columns", { width: W, ...AUTO, padding: "56px 0px 80px", gap: "16px", alignItems: "stretch" }, plans.map((item) =>
    n("Stack", item.name, { flex: "1", gap: "14px", padding: "26px 22px", borderRadius: p.radius, borderWidth: "1px", borderColor: p.line, background: p.card }, [
      T(item.name, 22, p.ink, { fontWeight: "800" }),
      ...(item.price ? [T(item.price, 18, p.ink, { fontWeight: "700" })] : []),
      ...(item.blurb ? [T(item.blurb, 13.5, p.mute, { lineHeight: "1.5" })] : []),
      pill(b.navCta?.label ?? b.hero.cta.label, b.hero.cta.go, p.accent, p.accentFg, { h: 44, size: 14, radius: p.radius, weight: "700", px: "20px" }),
      n("Box", "Rule", { width: "100%", height: "1px", background: p.line }),
      ...item.features.map((f) => n("Row", "Feature", { gap: "10px", alignItems: "flex-start", width: "100%" }, [ic("check", 14, p.deep), T(f, 13.5, p.ink, { lineHeight: "1.45", flex: "1" })])),
    ])));
}

function pricingScreen(b: FintechBrand, p: P): ForgeNode {
  return screen("pricing", { width: "100%", background: p.bg, gap: "0px" }, [
    siteNav(b, p),
    pageHead(b, p, b.pages.pricing.title, b.pages.pricing.sub),
    ...(b.pageStyle?.pricing === "compare"
      ? [comparePlans(b, p)]
      : [n("Stack", "Body", { width: W, ...AUTO, padding: "56px 0px 80px", gap: "18px" }, b.fees.map((group) => feeTable(group, p)))]),
    siteFooter(b, p),
  ]);
}

function cardsScreen(b: FintechBrand, p: P): ForgeNode {
  return screen("cards", { width: "100%", background: p.bg, gap: "0px" }, [
    siteNav(b, p),
    pageHead(b, p, b.pages.cards.title, b.pages.cards.sub),
    n("Stack", "Body", { width: W, ...AUTO, padding: "56px 0px 80px", gap: "22px" }, richCards(b).map((c) => cardRow(b, p, c))),
    siteFooter(b, p),
  ]);
}

function securitySplit(b: FintechBrand, p: P) {
  const T = txt(p);
  return n("Row", "Body", { width: W, ...AUTO, padding: "56px 0px 80px", gap: "60px", alignItems: "flex-start" }, [
    n("Stack", "Head", { width: "340px", flex: "none", gap: "10px" }, [T(b.security.title, 30, p.ink, { fontWeight: "800", letterSpacing: "-0.025em", lineHeight: "1.1" })]),
    n("Stack", "Points", { flex: "1", width: "100%" }, goodPoints(b).map((point, i) =>
      n("Row", point.title, { width: "100%", gap: "24px", alignItems: "flex-start", paddingY: "22px", borderTopWidth: "1px", borderColor: p.line }, [
        T(String(i + 1).padStart(2, "0"), 14, p.deep, { fontWeight: "800", width: "34px", flex: "none" }),
        T(point.title, 18, p.ink, { fontWeight: "700", width: "240px", flex: "none" }),
        T(point.body, 14.5, p.mute, { lineHeight: "1.65", flex: "1" }),
      ]))),
  ]);
}

function securityGrid(b: FintechBrand, p: P) {
  const T = txt(p);
  const pts = goodPoints(b);
  const rows: typeof pts[] = [];
  for (let i = 0; i < pts.length; i += 2) rows.push(pts.slice(i, i + 2));
  return n("Stack", "Body", { width: W, ...AUTO, padding: "56px 0px 80px", gap: "20px" }, rows.map((r) =>
    n("Row", "Row", { width: "100%", gap: "20px", alignItems: "stretch" }, r.map((point) =>
      n("Stack", point.title, { flex: "1", gap: "12px", padding: "32px", borderRadius: p.radius, background: p.card }, [
        T(point.title, 22, p.ink, { fontWeight: "800", letterSpacing: "-0.02em" }),
        T(point.body, 15, p.mute, { lineHeight: "1.65" }),
      ])))));
}

function securityScreen(b: FintechBrand, p: P): ForgeNode {
  const T = txt(p);
  return screen("security", { width: "100%", background: p.bg, gap: "0px" }, [
    siteNav(b, p),
    pageHead(b, p, b.pages.security.title, b.pages.security.sub),
    ...(b.pageStyle?.security === "split" ? [securitySplit(b, p)] : b.pageStyle?.security === "grid" ? [securityGrid(b, p)] : [n("Stack", "Body", { width: W, ...AUTO, padding: "56px 0px 80px", gap: "18px" }, goodPoints(b).map((point) =>
      n("Row", point.title, { gap: "20px", alignItems: "flex-start", padding: "26px", borderRadius: p.radius, borderWidth: "1px", borderColor: p.line, background: p.card, width: "100%" }, [
        ic(point.icon || "shield", 26, p.deep),
        n("Stack", "Copy", { flex: "1", gap: "6px" }, [T(point.title, 18, p.ink, { fontWeight: "700" }), ...(point.body ? [T(point.body, 14, p.mute, { lineHeight: "1.6", width: "820px" })] : [])]),
      ])))]),
    siteFooter(b, p),
  ]);
}

function companyScreen(b: FintechBrand, p: P): ForgeNode {
  const T = txt(p);
  return screen("company", { width: "100%", background: p.bg, gap: "0px" }, [
    siteNav(b, p),
    pageHead(b, p, b.pages.company.title, b.pages.company.sub),
    n("Stack", "Body", { width: W, ...AUTO, padding: "56px 0px 80px", gap: "26px" }, [
      ...(b.about.body || b.about.mission ? [n("Stack", "Copy", { gap: "14px", width: "820px" }, [...(b.about.body ? [T(b.about.body, 16, p.ink, { lineHeight: "1.7" })] : []), ...(b.about.mission ? [T(b.about.mission, 18, p.deep, { fontWeight: "700", lineHeight: "1.5" })] : [])])] : []),
      n("Row", "Stats", { gap: "18px", width: "100%", alignItems: "stretch" }, b.stats.map((st) =>
        n("Stack", "Stat", { flex: "1", gap: "6px", padding: "22px", borderRadius: p.radius, borderWidth: "1px", borderColor: p.line, background: p.card }, [
          T(st.value, 28, p.ink, { fontWeight: "800" }),
          T(st.label, 13, p.mute),
        ]))),
    ]),
    siteFooter(b, p),
  ]);
}

function helpScreen(b: FintechBrand, p: P): ForgeNode {
  const T = txt(p);
  return screen("help", { width: "100%", background: p.bg, gap: "0px" }, [
    siteNav(b, p),
    pageHead(b, p, b.pages.help.title, b.pages.help.sub),
    n("Stack", "Body", { width: "900px", ...AUTO, padding: "56px 0px 80px", gap: "14px" }, b.faq.map((f, i) =>
      n("Stack", "Q" + i, { width: "100%", gap: "8px", padding: "22px 24px", borderRadius: p.radius, borderWidth: "1px", borderColor: p.line, background: p.card }, [
        T(f.q, 16, p.ink, { fontWeight: "700" }),
        T(f.a, 14, p.mute, { lineHeight: "1.65" }),
      ]))),
    siteFooter(b, p),
  ]);
}

/* ------------------------------------------------------------------- root */

/** One brand JSON -> one multi-page interface. */
export function fintechSite(rawBrand: FintechBrand): ForgeNode {
  const live = liveViews(rawBrand);
  const keep = <T extends { go?: string }>(l: T[]) => l.filter((x) => !x.go || live.has(x.go));
  const strip = <T extends { go?: string }>(l: T): T => (l.go && !live.has(l.go) ? { ...l, go: undefined } : l);
  const b: FintechBrand = {
    ...rawBrand,
    nav: keep(rawBrand.nav),
    navCta: rawBrand.navCta && live.has(rawBrand.navCta.go) ? rawBrand.navCta : undefined,
    footer: rawBrand.footer.map((c) => ({ ...c, links: c.links.map(strip) })),
    hero: { ...rawBrand.hero, cta2: rawBrand.hero.cta2 && live.has(rawBrand.hero.cta2.go) ? rawBrand.hero.cta2 : undefined, cta: live.has(rawBrand.hero.cta.go) ? rawBrand.hero.cta : { ...rawBrand.hero.cta, go: "home" } },
    sections: rawBrand.sections.map((x) => (x.link && !live.has(x.link.go) ? { ...x, link: undefined } : x)),
  };
  const p = palette(b);
  const screens: ForgeNode[] = [homeScreen(b, p), productsScreen(b, p), pricingScreen(b, p), cardsScreen(b, p), securityScreen(b, p), companyScreen(b, p), ...(b.faq.length ? [helpScreen(b, p)] : [])];
  void live;
  const root = page(b.name, p.bg, "column", [n("Stack", "Content", { flex: "1", width: "100%" }, screens)], p.font, "home");
  return root;
}

/** Registry wiring: families expose build(b). */
export const build = fintechSite;
