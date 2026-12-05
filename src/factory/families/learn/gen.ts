import imgdim from "@/factory/imgdim.json";
import type { ForgeNode } from "@/lib/ast/types";
import { n, wt, ic, A, AUTO, lnk, screen, page, field, grad, tile, tableRows, stat, SANS, SERIF, MONO } from "@/lib/ast/templates/kit2";
import type { LearnBrand, LearnItem, LearnKind, LearnPlan } from "./schema";

/**
 * One generator for the learn family: education, SaaS, hosting, gym and marketing sites.
 * A brand JSON becomes a multi-page site with working navigation, tabs, search, billing switch,
 * cart, forms and lesson progress. Every clickable element does something; nothing is a dead link.
 * Payment and sign-in are display only (see note.md): no real charge, no real account.
 */

const W = "1160px";
const cleanDesc = (d: string) => (/verified|approx|typical|estimate|placeholder|see (www|the official)|real (names|details)|menu (and|&) prices from/i.test(d) ? "" : d);
const enc = (v: string) => v.replace(/&/g, "and");
const points = (it: LearnItem) => (it.bullets?.length ? it.bullets : it.meta.split("\u00b7").map((x) => x.trim()).filter(Boolean));
const initials = (s: string) =>
  s.replace(/[^A-Za-z0-9 ]/g, " ").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("");

type KindCfg = { nav: [string, string][]; ctaGo: string; altGo: string; cart: boolean; views: string[] };
const CFG: Record<LearnKind, KindCfg> = {
  education: {
    nav: [["Courses", "catalog"], ["Pricing", "pricing"], ["My learning", "learn"], ["About", "about"]],
    ctaGo: "catalog", altGo: "pricing", cart: false,
    views: ["home", "catalog", "detail", "pricing", "learn", "about", "signup", "done"],
  },
  saas: {
    nav: [["Product", "product"], ["Pricing", "pricing"], ["Docs", "docs"], ["About", "about"]],
    ctaGo: "signup", altGo: "product", cart: false,
    views: ["home", "product", "pricing", "docs", "about", "signup", "done"],
  },
  hosting: {
    nav: [["Pricing", "pricing"], ["Regions", "regions"], ["Docs", "docs"], ["About", "about"]],
    ctaGo: "pricing", altGo: "regions", cart: true,
    views: ["home", "pricing", "regions", "docs", "about", "cart", "signup", "done"],
  },
  gym: {
    nav: [["Classes", "classes"], ["Membership", "pricing"], ["Gyms", "clubs"], ["About", "about"]],
    ctaGo: "classes", altGo: "pricing", cart: true,
    views: ["home", "classes", "detail", "pricing", "clubs", "about", "cart", "signup", "done"],
  },
  marketing: {
    nav: [["Work", "work"], ["Services", "services"], ["About", "about"]],
    ctaGo: "work", altGo: "contact", cart: false,
    views: ["home", "work", "detail", "services", "about", "contact", "done"],
  },
};

export function learnSite(b: LearnBrand, strip = false): ForgeNode {
  const c = b.theme;
  const font = c.fontFamily ?? (c.font === "serif" ? SERIF : SANS);
  const uiFont = c.fontFamily ?? SANS;
  const headFont = c.headFont ?? font;
  const headW = c.headWeight ?? "800";
  const cfg0 = CFG[b.kind];
  const hidden = new Set<string>();
  if (!b.plans.length && b.kind !== "hosting") hidden.add("pricing");
  if (!b.docs?.steps?.length) hidden.add("docs");
  if (!b.regions?.length) hidden.add("regions");
  if (!b.locations?.length) hidden.add("clubs");
  const at = c.accentText ?? c.accent;
  const navGos = new Set([...cfg0.nav.map(([, g]) => g), "signup"]);
  const navList: [string, string][] = b.nav
    ? b.nav.filter((x) => navGos.has(x.go) && !hidden.has(x.go)).map((x) => [x.label, x.go] as [string, string])
    : cfg0.nav.filter(([, g]) => !hidden.has(g)).map(([l, g]) => (b.kind === "gym" && g === "classes" ? [b.itemLabels.list, g] as [string, string] : [l, g] as [string, string]));
  const cfg = { ...cfg0, nav: navList };
  const cart = cfg.cart && (b.nav ?? []).some((l) => /^(cart|basket|bag|trolley)$/i.test(l.label.trim()));
  const altGo = hidden.has(cfg.altGo) ? "signup" : cfg.altGo;
  const img = (u?: string) => (strip ? undefined : u);
  const up = (extra: Record<string, string> = {}) => ({ textTransform: c.caps ? "uppercase" : "none", ...extra });
  const P = { ink: c.ink, mute: c.mute, line: c.line, bg: c.bg, card: c.card, accent: c.accent, accentFg: c.accentFg, font };

  /** A button: any combination of go / set / toggle / cartAdd / cartClear / showIf through props. */
  const btn = (
    label: string, bg: string, fg: string, props: Record<string, string>,
    o: { h?: number; size?: number; line?: string; w?: string; weight?: string; px?: string } = {},
  ) => {
    const h = o.h ?? 44;
    return A(wt(label, o.size ?? 14, fg, {
      height: `${h}px`, lineHeight: `${h - (o.line ? 2 : 0)}px`, paddingX: o.px ?? "20px", borderRadius: c.radius,
      background: bg, borderWidth: o.line ? "1px" : "0px", borderColor: o.line ?? "transparent",
      textAlign: "center", fontWeight: o.weight ?? "700", whiteSpace: "nowrap", ...(o.w ? { width: o.w } : {}),
    }), props);
  };
  const chip = (label: string, key: string, val: string, on: boolean) =>
    A(wt(label, 13.5, on ? c.accentFg : c.ink, {
      height: "38px", lineHeight: "36px", paddingX: "16px", borderRadius: "999px",
      borderWidth: "1px", borderColor: on ? c.accent : c.line, background: on ? c.accent : "transparent", fontWeight: "600",
    }), { set: `${key}=${enc(val)}` });
  const h2 = (text: string, size = 30) => wt(text, size, c.ink, { fontFamily: headFont, fontWeight: headW, letterSpacing: "-0.02em", ...up() });
  const band = (name: string, kids: ForgeNode[], extra: Record<string, string> = {}) =>
    n("Stack", name, { ...AUTO, width: W, padding: "64px 0", gap: "20px", ...extra }, kids);
  /** A real photo when the brand has one, and nothing at all when it does not: a card without a photo is a
   *  text card, never an empty frame that reads as a failed image. */
  const cover = (it: LearnItem, h: string) =>
    img(it.image)
      ? n("Image", it.name + " cover", { width: "100%", height: h, objectFit: "cover", borderRadius: "10px", background: c.line, borderWidth: "0px" }, [], { src: it.image!, alt: it.name })
      : n("Box", "no cover", { width: "0px", height: "0px" });

  /* ------------------------------------------------------------------ chrome */

  const mark = img(b.logo.image)
    ? n("Image", b.name + " logo", { height: "30px", width: "auto", maxWidth: "150px", objectFit: "contain", background: "transparent", borderWidth: "0px", borderRadius: "0px" }, [], { src: b.logo.image!, alt: b.name })
    : wt(b.logo.text, 20, c.navInk, { fontFamily: c.logoFont ?? font, fontWeight: c.logoWeight ?? "800", letterSpacing: c.logoFont ? "0em" : c.caps ? "0.12em" : "-0.02em", ...up() });

  const cartLink = cart
    ? A(n("Row", "Cart link", { gap: "7px", alignItems: "center" }, [
      ic("cart", 16, c.navInk),
      wt("Cart", 14, c.navInk, { fontFamily: uiFont, fontWeight: "600" }),
      A(wt("0", 11, c.accentFg, { paddingX: "7px", height: "20px", lineHeight: "20px", borderRadius: "999px", background: c.accent, fontWeight: "700" }), { cartCount: "1", showIf: "cart" }),
    ]), { go: "cart" })
    : n("Box", "Spacer", { width: "0px" });

  const nav = n("Row", "Top navigation", {
    width: "100%", height: "68px", flex: "none", paddingX: "40px", gap: "28px", alignItems: "center",
    background: c.navBg, borderBottomWidth: "1px", borderColor: c.line,
  }, [
    A(mark, { go: "home" }),
    n("Row", "Links", { gap: "24px", marginLeft: "18px", alignItems: "center" }, cfg.nav.map(([l, g]) =>
      lnk(l, g, c.navInk, 14.5, { fontFamily: uiFont, fontWeight: "600", ...up({ letterSpacing: c.caps ? "0.08em" : "0em" }) }))),
    n("Row", "Right", { marginLeft: "auto", gap: "16px", alignItems: "center" }, [
      ...(cart ? [cartLink] : []),
      ...(b.kind === "marketing" ? [] : [lnk(b.kind === "saas" || b.kind === "hosting" ? "Log in" : "Sign in", "signup", c.navInk, 14, { fontFamily: uiFont, fontWeight: "600" })]),
      btn(b.hero.cta, c.accent, c.accentFg, { go: b.hero.ctaGo ?? cfg.ctaGo }, { h: 40, size: 14, px: "20px" }),
    ]),
  ]);

  const lum = (h: string) => { const v = [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16) / 255); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
  const darkSite = lum(c.bg) < 0.25;
  const footBg = darkSite ? c.card : c.ink;
  const footFg = darkSite ? c.ink : c.bg;
  const foot = n("Stack", "Footer", { width: "100%", flex: "none", padding: "34px 40px", marginTop: "auto", background: footBg, gap: "16px" }, [
    n("Row", "Footer top", { width: "100%", alignItems: "flex-start", gap: "60px" }, [
      n("Stack", "brand", { gap: "6px", width: "300px" }, [
        wt(b.logo.text, 17, footFg, { fontFamily: c.logoFont ?? font, fontWeight: c.logoWeight ?? "800" }),
        wt(b.blurb, 12.5, footFg, { opacity: "0.65", lineHeight: "1.5" }),
      ]),
      n("Row", "Footer links", { gap: "48px", alignItems: "flex-start" }, [
        n("Stack", "pages", { gap: "6px" }, [wt(b.itemLabels.list, 12, footFg, { opacity: "0.5", fontWeight: "700", ...up({ letterSpacing: "0.08em" }) }), ...cfg.nav.slice(0, 3).map(([l, g]) => lnk(l, g, footFg, 12.5, { opacity: "0.8" }))]),
        n("Stack", "company", { gap: "6px" }, [wt("Company", 12, footFg, { opacity: "0.5", fontWeight: "700", ...up({ letterSpacing: "0.08em" }) }), lnk("About", "about", footFg, 12.5, { opacity: "0.8" }), b.kind === "marketing" ? lnk("Contact", "contact", footFg, 12.5, { opacity: "0.8" }) : lnk("Sign up", "signup", footFg, 12.5, { opacity: "0.8" }), ...((b.plans.length || b.kind === "hosting") ? [lnk("Pricing", "pricing", footFg, 12.5, { opacity: "0.8" })] : [])]),
      ]),
    ]),
  ]);

  /* ------------------------------------------------------------------ sections */

  const dim = (imgdim as Record<string, number[]>)[b.hero.image ?? ""];
  const heroH = dim ? `${Math.max(300, Math.min(520, Math.round(600 * dim[1] / dim[0])))}px` : "440px";
  const heroArt = img(b.hero.image)
    ? n("Image", "Hero image", { width: "600px", height: heroH, flex: "none", objectFit: "cover", borderRadius: c.radius, background: c.line, borderWidth: "0px" }, [], { src: b.hero.image!, alt: b.name })
    : null; // no brand hero photo: text-led hero on the brand colour, never a neutral tile

  const inv = c.variant === "dark" || c.accent === c.heroBg;
  const center = c.variant === "center" || !heroArt;
  const heroCopy = n("Stack", "Hero copy", { gap: "18px", ...(center ? { alignItems: "center", width: "100%" } : { width: "500px" }) }, [
    ...(b.promo ? [wt(b.promo, 12.5, c.accent, { fontWeight: "700", ...up({ letterSpacing: "0.1em" }) })] : []),
    wt(b.hero.headline, center ? 60 : 54, c.heroInk, { fontFamily: headFont, fontWeight: headW, letterSpacing: "-0.03em", lineHeight: "1.05", ...up(), ...(center ? { textAlign: "center", width: "860px", ...AUTO } : {}) }),
    wt(b.hero.sub, 17, c.heroInk, { lineHeight: "1.55", opacity: "0.86", ...(center ? { textAlign: "center", width: "640px", ...AUTO } : {}) }),
    n("Row", "Hero actions", { gap: "12px", paddingTop: "8px", ...(center ? { justifyContent: "center" } : {}) }, [
      btn(b.hero.cta, inv ? c.heroInk : c.accent, inv ? c.heroBg : c.accentFg, { go: b.hero.ctaGo ?? cfg.ctaGo }, { h: 50, size: 15, px: "26px" }),
      btn(b.hero.cta2, "transparent", c.heroInk, { go: b.hero.cta2Go ?? altGo }, { h: 50, size: 15, px: "26px", line: c.heroInk }),
    ]),
  ]);
  const hero = center
    ? n("Stack", "Hero", { width: "100%", flex: "none", padding: "78px 40px 64px", background: c.heroBg, alignItems: "center", gap: "26px" }, [heroCopy, ...(heroArt ? [heroArt] : [])])
    : n("Row", "Hero", { width: "100%", flex: "none", padding: "60px 80px", background: c.heroBg, alignItems: "center", justifyContent: "space-between", gap: "40px" }, [heroCopy, ...(heroArt ? [heroArt] : [])]);

  const proof = b.proof
    ? n("Row", "Proof strip", { ...AUTO, width: W, padding: "30px 0", gap: "22px", alignItems: "center", borderBottomWidth: "1px", borderColor: c.line }, [
      wt(b.proof.title, 12.5, c.mute, { fontWeight: "700", ...up({ letterSpacing: "0.08em" }) }),
      ...b.proof.names.map((nm) => wt(nm, 15, c.ink, { fontWeight: "600", opacity: "0.75" })),
    ])
    : n("Box", "none", { height: "0px", flex: "none" });

  const statsRow = b.stats.length
    ? n("Row", "Stats", { gap: "16px", width: "100%" }, b.stats.slice(0, 4).map((s) => stat(s.label, s.value, s.sub ?? "", P)))
    : n("Box", "none", { height: "0px" });

  /** Column width so a grid fills its rows: 3 or 4 columns when the count divides, else 2, else 3 with a stretched last row. */
  const colsFor = (k: number) => (k % 3 === 0 ? 3 : k % 4 === 0 ? 4 : k % 2 === 0 ? 2 : 3);
  const colW = (k: number) => { const cc = Math.min(colsFor(k), Math.max(k, 1)); return Math.floor((1160 - 16 * (cc - 1)) / cc) - 1; };
  const featureGrid = n("Row", "Features", { gap: "16px", flexWrap: "wrap", width: "100%", alignItems: "stretch" }, b.features.map((f) =>
    n("Stack", f.title, { width: colW(b.features.length) + "px", flex: "1 1 " + colW(b.features.length) + "px", padding: "22px", gap: "8px", borderRadius: c.radius, borderWidth: "1px", borderColor: c.line, background: c.card }, [
      ic(f.icon, 20, at),
      wt(f.title, 16.5, c.ink, { fontFamily: font, fontWeight: "700" }),
      wt(f.body, 14, c.mute, { lineHeight: "1.55" }),
    ])));

  const testimonialRow = b.testimonials?.length
    ? n("Row", "Testimonials", { gap: "16px", width: "100%", alignItems: "flex-start" }, b.testimonials.slice(0, 3).map((t) =>
      n("Stack", t.who, { flex: "1", padding: "22px", gap: "12px", borderRadius: c.radius, borderWidth: "1px", borderColor: c.line, background: c.card }, [
        wt("\u201C" + t.quote + "\u201D", 15, c.ink, { lineHeight: "1.55", fontFamily: font }),
        n("Stack", "who", { gap: "2px" }, [wt(t.who, 13.5, c.ink, { fontWeight: "700" }), wt(t.role, 12, c.mute)]),
      ])))
    : n("Box", "none", { height: "0px" });

  const faqBlock = (limit = 99) => n("Stack", "FAQ", { gap: "10px", width: "100%" }, b.faq.slice(0, limit).map((f, i) =>
    n("Stack", f.q, { width: "100%", borderRadius: "12px", borderWidth: "1px", borderColor: c.line, background: c.card, overflow: "hidden" }, [
      A(n("Row", "Question", { paddingX: "18px", height: "56px", alignItems: "center", justifyContent: "space-between", gap: "16px", cursor: "pointer" }, [
        wt(f.q, 15, c.ink, { fontWeight: "600", fontFamily: font }),
        wt("+", 18, c.mute, { lineHeight: "1" }),
      ]), { toggle: `faq${i}` }),
      A(wt(f.a, 14, c.mute, { paddingX: "18px", paddingBottom: "18px", lineHeight: "1.6" }), { showIf: `faq${i}` }),
    ])));

  const ctaBand = n("Stack", "CTA band", { width: "100%", padding: "56px 40px", gap: "16px", alignItems: "center", background: c.ink }, [
    wt(b.hero.headline, 34, c.bg, { fontFamily: font, fontWeight: "800", textAlign: "center", ...AUTO, letterSpacing: "-0.02em", width: "720px" }),
    btn(b.hero.cta, c.accent === c.ink ? c.bg : c.accent, c.accent === c.ink ? c.ink : c.accentFg, { go: b.hero.ctaGo ?? cfg.ctaGo }, { h: 48, size: 15, px: "28px" }),
  ]);

  /* ------------------------------------------------------------------ items */

  const itemAction = (it: LearnItem, i: number): ForgeNode => {
    if (b.kind === "education" || b.kind === "marketing" || (b.kind === "gym" && !it.price)) {
      return btn(b.itemLabels.cta, "transparent", c.ink, { go: "detail", set: `c=${i}` }, { h: 40, size: 13, w: "100%", line: c.ink });
    }
    if (it.price) return btn("Add to cart", c.accent, c.accentFg, { cartAdd: `${it.name}|${it.price}|${img(it.image) ?? ""}` }, { h: 40, size: 13, w: "100%" });
    return btn(b.itemLabels.cta, "transparent", c.ink, { go: cfg.ctaGo }, { h: 40, size: 13, w: "100%", line: c.ink });
  };

  const itemCard = (it: LearnItem, i: number, cnt: number = b.items.length) => A(n("Stack", it.name, {
    width: colW(cnt) + "px", flex: "1 1 " + colW(cnt) + "px", gap: "8px", padding: "14px", borderRadius: c.radius,
    borderWidth: "1px", borderColor: c.line, background: c.card,
  }, [
    ...(img(it.image) ? [cover(it, b.imageAspect ? Math.round((colW(cnt) - 28) / b.imageAspect) + "px" : Math.round((colW(cnt) - 28) * (colW(cnt) > 500 ? 0.5 : 0.56)) + "px")] : []),
    n("Row", "kind row", { justifyContent: "space-between", alignItems: "center", gap: "8px" }, [
      ...(b.groups.length > 1 ? [wt(it.kind, 11.5, at, { fontWeight: "700", ...up({ letterSpacing: "0.06em" }) })] : [n("Box", "none", { height: "0px" })]),
      ...(it.price ? [wt(it.price, 14, c.ink, { fontWeight: "700" })] : []),
    ]),
    wt(it.name, 17, c.ink, { fontFamily: font, fontWeight: "700", lineHeight: "1.3" }),
    ...(it.meta && it.meta !== it.kind ? [wt(it.meta, 12.5, c.mute)] : []),
    wt(cleanDesc(it.desc), 13.5, c.mute, { lineHeight: "1.5", minHeight: "60px" }),
    n("Box", "grow", { flex: "1", minHeight: "0px" }),
    itemAction(it, i),
  ]), { searchKey: "q" });

  const tabs = (key: string, current: string, values: string[]) => n("Row", "Tabs", { gap: "10px", flexWrap: "wrap", width: "100%" }, values.flatMap((v) => [
    A(chip(v, key, v, true), { showIf: `${key}=${enc(v)}` }),
    A(chip(v, key, v, false), { showIf: `!${key}=${enc(v)}` }),
  ]));

  const itemGrid = (list: LearnItem[], offset = 0) => n("Row", "Cards", { gap: "16px", flexWrap: "wrap", width: "100%", alignItems: "stretch" }, list.map((it, k) => itemCard(it, offset + k, list.length)));

  /** Every item in one block, plus one block per group, so the tabs can filter without repeating markup rules. */
  const catalogBody = () => {
    const groups = b.groups.length ? b.groups : Array.from(new Set(b.items.map((i) => i.kind)));
    return n("Stack", "Catalog body", { gap: "20px", width: "100%" }, [
      ...(groups.length > 1 ? [tabs("g", groups[0], ["All", ...groups])] : []),
      ...(groups.length > 1 ? [A(itemGrid(b.items), { showIf: "g=All" })] : [itemGrid(b.items)]),
      ...(groups.length > 1 ? groups : []).map((g) => A(itemGrid(b.items.map((it, i) => ({ it, i })).filter((x) => x.it.kind === g).map((x) => x.it), 0), { showIf: `g=${enc(g)}` })),
    ]);
  };

  const searchBar = n("Row", "Search row", { gap: "14px", width: "100%", alignItems: "center" }, [
    field("q", "Search " + b.itemLabels.list.toLowerCase(), "460px", 46, 15, c.ink, c.line, c.card, c.radius),
    wt(b.items.length + " " + b.itemLabels.list.toLowerCase(), 13, c.mute),
  ]);

  const catalog = screen(b.kind === "marketing" ? "work" : "catalog", { ...AUTO, width: W, padding: "46px 0 70px", gap: "22px" }, [
    h2(b.itemLabels.list, 40),
    searchBar,
    catalogBody(),
  ]);

  /* ------------------------------------------------------------------ detail */

  const lessonRow = (key: string, text: string, note: string) => n("Row", text, {
    width: "100%", minHeight: "54px", paddingX: "16px", paddingY: "10px", borderRadius: "10px",
    borderWidth: "1px", borderColor: c.line, background: c.card, gap: "12px", alignItems: "center",
  }, [
    ic("check", 15, at),
    n("Stack", "lesson text", { gap: "2px", flex: "1" }, [wt(text, 14, c.ink, { fontWeight: "600" }), ...(note ? [wt(note, 12, c.mute)] : [])]),
    A(wt("Mark complete", 12.5, c.mute, { paddingX: "12px", height: "30px", lineHeight: "30px", borderRadius: "999px", borderWidth: "1px", borderColor: c.line }), { toggle: key, showIf: `!${key}` }),
    A(wt("Completed", 12.5, c.accentFg, { paddingX: "12px", height: "30px", lineHeight: "30px", borderRadius: "999px", background: c.accent, fontWeight: "700" }), { toggle: key, showIf: key }),
  ]);

  const detail = screen("detail", { ...AUTO, width: W, padding: "44px 0 70px", gap: "20px" }, [
    lnk("\u2190 Back to " + b.itemLabels.list, b.kind === "marketing" ? "work" : b.kind === "gym" ? "classes" : "catalog", c.mute, 13.5),
    ...b.items.map((it, i) => A(n("Stack", it.name + " detail", { gap: "18px", width: "100%" }, [
      n("Row", "detail head", { gap: "12px", alignItems: "center" }, [
        wt(it.kind, 12, at, { fontWeight: "700", ...up({ letterSpacing: "0.08em" }) }),
        ...(it.meta && it.meta !== it.kind ? [wt(it.meta, 13, c.mute)] : []),
        ...(it.price ? [wt(it.price, 13.5, c.ink, { fontWeight: "700", marginLeft: "auto" })] : []),
      ]),
      wt(it.name, 42, c.ink, { fontFamily: font, fontWeight: "800", letterSpacing: "-0.03em", ...up() }),
      n("Row", "detail body", { gap: "36px", alignItems: "flex-start", width: "100%" }, [
        n("Stack", "copy", { gap: "14px", width: "620px" }, [
          ...(img(it.image) ? [cover(it, "220px")] : []),
          wt(cleanDesc(it.desc), 15.5, c.mute, { lineHeight: "1.65" }),
          ...((points(it).length && (b.kind !== "marketing" || it.bullets?.length)) ? [wt(it.bullets?.length ? (b.kind === "marketing" ? "What we did" : "What you cover") : "What's included", 15, c.ink, { fontWeight: "700", paddingTop: "6px" })] : []),
          ...((b.kind === "marketing" && !it.bullets?.length) ? [] : points(it)).map((x, j) => lessonRow(`l${i}_${j}`, x, it.bullets?.length ? (b.kind === "marketing" ? "Deliverable" : "Lesson") : "")),
        ]),
        ...(b.kind === "marketing" ? [n("Stack", "contact box", { flex: "1", padding: "22px", gap: "12px", borderRadius: c.radius, borderWidth: "1px", borderColor: c.line, background: c.card }, [
          wt(it.kind, 22, c.ink, { fontWeight: "800", letterSpacing: "-0.02em" }),
          btn(b.hero.cta2, c.accent, c.accentFg, { go: "contact" }, { h: 46, w: "100%" }),
          btn("All " + b.itemLabels.list.toLowerCase(), "transparent", c.ink, { go: "work" }, { h: 44, w: "100%", line: c.line }),
        ])] : [n("Stack", "buy box", { flex: "1", padding: "22px", gap: "12px", borderRadius: c.radius, borderWidth: "1px", borderColor: c.line, background: c.card }, [
          wt(it.price || it.kind, it.price ? 30 : 22, c.ink, { fontWeight: "800", letterSpacing: "-0.02em" }),
          wt(it.price ? "Billed once." : b.plans.length ? "Every " + b.itemLabels.one.toLowerCase() + " is included in the plans." : it.meta, 12.5, c.mute, { lineHeight: "1.5" }),
          it.price
            ? btn("Add to cart", c.accent, c.accentFg, { cartAdd: `${it.name}|${it.price}|${img(it.image) ?? ""}` }, { h: 46, w: "100%" })
            : b.kind === "gym" && b.plans.length
              ? btn(b.hero.cta2, c.accent, c.accentFg, { go: "pricing" }, { h: 46, w: "100%" })
              : btn(b.hero.cta, c.accent, c.accentFg, { go: "signup", set: `c=${i}` }, { h: 46, w: "100%" }),
          ...((b.kind !== "gym" && (b.plans.length || b.kind === "hosting")) ? [btn("See pricing", "transparent", c.ink, { go: "pricing" }, { h: 44, w: "100%", line: c.line })] : []),
        ])]),
      ]),
    ]), { showIf: `c=${i}` })),
  ]);

  /* ------------------------------------------------------------------ pricing */

  const planPrice = (pl: LearnPlan) => {
    const annual = n("Row", "price", { alignItems: "flex-end", gap: "6px" }, [
      wt(pl.price, 38, c.ink, { fontWeight: "800", letterSpacing: "-0.02em" }),
      wt(pl.per, 12.5, c.mute, { paddingBottom: "8px" }),
    ]);
    const monthly = n("Row", "price monthly", { alignItems: "flex-end", gap: "6px" }, [
      wt(pl.monthly ?? pl.price, 38, c.ink, { fontWeight: "800", letterSpacing: "-0.02em" }),
      wt(pl.monthlyPer ?? "/mo", 12.5, c.mute, { paddingBottom: "8px" }),
    ]);
    if (!b.billing || !pl.monthly) return annual;
    return n("Stack", "price wrap", { gap: "2px" }, [A(annual, { showIf: "bill=annual" }), A(monthly, { showIf: "bill=monthly" })]);
  };

  const planW = Math.floor((1160 - 16 * (Math.max(b.plans.length, 1) - 1)) / Math.max(b.plans.length, 1)) - 1;
  const blurbLines = Math.max(2, ...b.plans.map((pl) => Math.ceil((pl.blurb || "").length * 7.4 / (planW - (b.plans.length >= 5 ? 32 : 48)))));
  const planCard = (pl: LearnPlan) => n("Stack", pl.name, {
    width: planW + "px", flex: "none", padding: b.plans.length >= 5 ? "24px 16px" : "26px 24px", gap: "10px", borderRadius: c.radius,
    borderWidth: pl.hot ? "2px" : "1px", borderColor: pl.hot ? c.accent : c.line, background: c.card,
  }, [
    n("Row", "plan head", { justifyContent: "space-between", alignItems: "center", gap: "10px" }, [
      wt(pl.name, 19, c.ink, { fontFamily: font, fontWeight: "700" }),
      pl.hot ? wt(pl.badge || "Popular", 11, c.accentFg, { paddingX: "10px", height: "22px", lineHeight: "22px", borderRadius: "999px", background: c.accent, fontWeight: "700" }) : n("Box", "sp", { width: "0px" }),
    ]),
    n("Stack", "price block", { minHeight: "66px", justifyContent: "flex-end" }, [planPrice(pl)]),
    wt(pl.blurb, 13.5, c.mute, { lineHeight: "1.45", minHeight: `${Math.round(blurbLines * 19.6)}px` }),
    (cart && pl.price)
      ? btn(pl.cta, pl.hot ? c.accent : "transparent", pl.hot ? c.accentFg : c.ink, { cartAdd: `${pl.name} plan|${pl.price}|` }, { h: 44, size: b.plans.length >= 5 ? 12 : 14, px: b.plans.length >= 5 ? "4px" : undefined, w: "100%", line: pl.hot ? undefined : c.line })
      : btn(pl.cta, pl.hot ? c.accent : "transparent", pl.hot ? c.accentFg : c.ink, { go: "signup", set: `plan=${pl.name}` }, { h: 44, size: b.plans.length >= 5 ? 12 : 14, px: b.plans.length >= 5 ? "4px" : undefined, w: "100%", line: pl.hot ? undefined : c.line }),
    ...pl.feats.map((f) => wt("\u2713  " + f, 13.5, c.ink, { lineHeight: "1.5" })),
  ]);

  const billingSwitch = b.billing
    ? n("Row", "Billing switch", { gap: "10px", alignItems: "center", ...AUTO }, [
      A(n("Row", "switch", { gap: "4px", padding: "4px", borderRadius: "999px", borderWidth: "1px", borderColor: c.line, background: c.card }, [
        A(wt(b.billing.annual, 12.5, c.accentFg, { paddingX: "16px", height: "32px", lineHeight: "32px", borderRadius: "999px", background: c.accent, fontWeight: "700" }), { set: "bill=annual", showIf: "bill=annual" }),
        A(wt(b.billing.annual, 12.5, c.ink, { paddingX: "16px", height: "32px", lineHeight: "32px", borderRadius: "999px", fontWeight: "600" }), { set: "bill=annual", showIf: "bill=monthly" }),
        A(wt(b.billing.monthly, 12.5, c.accentFg, { paddingX: "16px", height: "32px", lineHeight: "32px", borderRadius: "999px", background: c.accent, fontWeight: "700" }), { set: "bill=monthly", showIf: "bill=monthly" }),
        A(wt(b.billing.monthly, 12.5, c.ink, { paddingX: "16px", height: "32px", lineHeight: "32px", borderRadius: "999px", fontWeight: "600" }), { set: "bill=monthly", showIf: "bill=annual" }),
      ]), {}),
      wt(b.billing.note, 12.5, c.mute),
    ])
    : n("Box", "none", { height: "0px" });

  const pricingKids: ForgeNode[] = [
    h2(b.kind === "hosting" || b.kind === "education" ? "Pricing" : b.kind === "gym" ? "Membership options" : "Plans", 40),
  ];
  if (b.billing && b.plans.length) pricingKids.push(billingSwitch);
  if (b.plans.length) pricingKids.push(n("Row", "Plans", { gap: "16px", alignItems: "stretch", width: "100%" }, b.plans.map(planCard)));
  if (b.matrix) pricingKids.push(n("Stack", "Compare", { gap: "12px", width: "100%", paddingTop: "18px" }, [
    wt("Compare plans", 20, c.ink, { fontFamily: font, fontWeight: "700" }),
    tableRows(b.matrix.head, b.matrix.rows, ["300px", "240px", "240px", "240px", "240px"].slice(0, b.matrix.head.length), P, 13),
  ]));
  if (cart && b.kind === "hosting" && b.items.some((i) => i.price)) pricingKids.push(n("Stack", "Sizes", { gap: "18px", width: "100%", paddingTop: b.plans.length ? "20px" : "0px" }, [
    wt(b.itemLabels.list, 24, c.ink, { fontFamily: font, fontWeight: "700" }),
    catalogBody(),
  ]));
  const pricing = screen("pricing", { ...AUTO, width: W, padding: "50px 0 70px", gap: "22px" }, pricingKids);

  /* ------------------------------------------------------------------ cart, signup, done */

  const cartScreen = screen("cart", { ...AUTO, width: "760px", padding: "54px 0", gap: "14px" }, [
    h2("Your cart", 34),
    A(n("Stack", "Empty", { gap: "12px" }, [
      wt("Nothing here yet. Add a plan from the pricing page.", 15, c.mute),
      btn("See pricing", c.accent, c.accentFg, { go: "pricing" }, { h: 44, w: "220px" }),
    ]), { showIf: "!cart" }),
    A(n("Stack", "Cart lines", { gap: "10px", width: "100%" }, []), { cartList: "1", cartInk: c.ink, cartLine: c.line, cartAccent: c.accent }),
    A(n("Stack", "Cart footer", { gap: "12px", width: "100%" }, [
      n("Row", "Total row", { justifyContent: "space-between", paddingTop: "10px", width: "100%" }, [wt("Total", 16, c.mute), A(wt("0.00", 20, c.ink, { fontWeight: "800" }), { cartTotal: "1" })]),
      ...(b.kind === "hosting" ? [wt("Billed monthly with a monthly cap.", 12.5, c.mute)] : []),
      n("Row", "Cart actions", { gap: "12px" }, [
        // ENABLE HERE: real payment. Wire this button to a payment provider and the owner's approval;
        // today it only clears the cart and opens the done page.
        A(btn("Checkout", c.accent, c.accentFg, {}, { h: 48, px: "28px" }), { go: "done", cartClear: "1" }),
        btn("Keep browsing", "transparent", c.ink, { go: "pricing" }, { h: 48, line: c.line }),
      ]),
    ]), { showIf: "cart" }),
  ]);

  const signup = screen("signup", { ...AUTO, width: "560px", padding: "54px 0 70px", gap: "14px" }, [
    h2(b.kind === "gym" ? "Join " + b.name : b.kind === "education" ? "Create your account" : "Start your account", 34),
    ...b.plans.map((pl) => A(n("Row", "chosen plan", { gap: "10px", alignItems: "center", paddingX: "14px", height: "44px", borderRadius: "10px", borderWidth: "1px", borderColor: c.accent, background: c.card, width: "100%" }, [
      ic("check", 15, at),
      wt("Selected plan: " + pl.name + " \u00b7 " + pl.price + " " + pl.per, 13.5, c.ink, { fontWeight: "600" }),
    ]), { showIf: `plan=${pl.name}` })),
    ...b.items.slice(0, 6).map((it, i) => A(wt(b.itemLabels.one + ": " + it.name, 13, at, { fontWeight: "600" }), { showIf: `c=${i}` })),
    field("su-name", "Full name", "100%", 48, 14.5, c.ink, c.line, c.card, c.radius),
    field("su-email", "Email address", "100%", 48, 14.5, c.ink, c.line, c.card, c.radius),
    field("su-pass", "Password", "100%", 48, 14.5, c.ink, c.line, c.card, c.radius),
    // ENABLE HERE: real sign-in. Wire this to an auth provider; today it only opens the done page.
    btn("Create account", c.accent, c.accentFg, { go: "done" }, { h: 50, w: "100%" }),
  ]);

  const done = screen("done", { ...AUTO, width: "560px", marginTop: "90px", gap: "14px", alignItems: "center" }, [
    wt("\u2713", 60, at, { ...AUTO }),
    wt(cart ? "Order placed." : "You're all set.", 32, c.ink, { fontFamily: font, fontWeight: "800", textAlign: "center", ...AUTO }),
    wt(cart ? "Your plan is in the cart and the order is complete." : "Your account is ready.", 14, c.mute, { textAlign: "center", ...AUTO, width: "420px", lineHeight: "1.55" }),
    n("Row", "done actions", { gap: "12px" }, [
      btn("Back to home", c.accent, c.accentFg, { go: "home" }, { h: 46, px: "24px" }),
      btn(b.itemLabels.list, "transparent", c.ink, { go: b.kind === "marketing" ? "work" : b.kind === "hosting" ? "pricing" : cfg.ctaGo }, { h: 46, px: "24px", line: c.line }),
    ]),
  ]);

  /* ------------------------------------------------------------------ about, contact */

  const about = screen("about", { ...AUTO, width: "820px", padding: "56px 0 60px", gap: "18px" }, [
    h2(b.about.title, 40),
    wt(b.about.body, 16.5, c.mute, { lineHeight: "1.7" }),
    ...(b.stats.length ? [n("Box", "divider", { width: "100%", height: "1px", background: c.line }), statsRow] : []),
    n("Stack", "About features", { gap: "12px", width: "100%" }, b.features.map((f) => n("Row", f.title, { gap: "12px", alignItems: "flex-start", width: "100%" }, [
      ic(f.icon, 18, at),
      n("Stack", "t", { gap: "2px", flex: "1" }, [wt(f.title, 15, c.ink, { fontWeight: "700" }), wt(f.body, 13.5, c.mute, { lineHeight: "1.55" })]),
    ]))),
    btn(b.hero.cta, c.accent, c.accentFg, { go: b.hero.ctaGo ?? cfg.ctaGo }, { h: 46, w: "240px" }),
  ]);

  const contact = screen("contact", { ...AUTO, width: "640px", padding: "54px 0 70px", gap: "14px" }, [
    h2("Get in touch", 34),
    field("ct-name", "Name", "100%", 48, 14.5, c.ink, c.line, c.card, c.radius),
    field("ct-email", "Work email", "100%", 48, 14.5, c.ink, c.line, c.card, c.radius),
    field("ct-company", "Company", "100%", 48, 14.5, c.ink, c.line, c.card, c.radius),
    field("ct-brief", "What are we building?", "100%", 48, 14.5, c.ink, c.line, c.card, c.radius),
    btn("Send request", c.accent, c.accentFg, { go: "done" }, { h: 50, w: "100%" }),
  ]);

  /* ------------------------------------------------------------------ kind extras */

  const learnDash = screen("learn", { ...AUTO, width: W, padding: "46px 0 70px", gap: "20px" }, [
    h2("My learning", 38),
    wt("Courses you started. Mark lessons complete as you go; the state stays while the page is open.", 14.5, c.mute),
    n("Row", "Summary", { gap: "16px", width: "100%" }, [
      stat("Courses in progress", String(Math.min(3, b.items.length)), "", P),
      stat("Lessons available", String(b.items.slice(0, 3).reduce((a, it) => a + points(it).length, 0)), "", P),
      stat("Plan", b.plans[0]?.name ?? "Basic", "", P),
    ]),
    n("Stack", "Enrolled", { gap: "14px", width: "100%" }, b.items.slice(0, 3).map((it, i) =>
      n("Stack", it.name, { gap: "10px", padding: "20px", borderRadius: c.radius, borderWidth: "1px", borderColor: c.line, background: c.card, width: "100%" }, [
        n("Row", "head", { justifyContent: "space-between", alignItems: "center", gap: "12px" }, [
          n("Stack", "t", { gap: "2px" }, [wt(it.name, 17, c.ink, { fontFamily: font, fontWeight: "700" }), wt(it.meta, 12.5, c.mute)]),
          A(wt("Open \u2192", 13, at, { fontWeight: "700" }), { go: "detail", set: `c=${i}` }),
        ]),
        ...points(it).slice(0, 4).map((x, j) => lessonRow(`l${i}_${j}`, x, it.bullets?.length ? "Lesson" : "")),
      ]))),
  ]);

  const product = screen("product", { ...AUTO, width: W, padding: "46px 0 70px", gap: "22px" }, [
    h2(b.itemLabels.list, 40),
    itemGrid(b.items),
  ]);

  const docs = screen("docs", { ...AUTO, width: "860px", padding: "46px 0 70px", gap: "18px" }, [
    h2(b.docs?.title ?? "Quickstart", 38),
    ...(b.docs?.steps ?? []).map((s, i) => n("Row", s, { gap: "14px", alignItems: "flex-start", width: "100%" }, [
      wt(String(i + 1), 13, c.accentFg, { width: "26px", height: "26px", lineHeight: "26px", borderRadius: "999px", background: c.accent, textAlign: "center", fontWeight: "700", flex: "none" }),
      wt(s, 14.5, c.ink, { lineHeight: "1.6", flex: "1" }),
    ])),
    b.docs?.code
      ? n("Stack", "Code block", { width: "100%", padding: "18px", gap: "6px", borderRadius: "12px", background: c.ink }, b.docs.code.split("\n").map((line) =>
        wt(line.replace(/ /g, "\u00a0"), 12.5, c.bg, { fontFamily: MONO, lineHeight: "1.7", opacity: "0.92" })))
      : n("Box", "none", { height: "0px" }),
    btn("Read the full documentation", c.accent, c.accentFg, { go: "signup" }, { h: 46, w: "300px" }),
  ]);

  const regions = screen("regions", { ...AUTO, width: W, padding: "46px 0 70px", gap: "18px" }, [
    h2("Regions", 40),
        tableRows(["Region", "Location", "Reference"], (b.regions ?? []).map((r) => [r.code, r.country && r.country !== r.city ? r.city + ", " + r.country : r.city, r.slug ?? ""]), ["30%", "45%", "25%"], P, 13.5),
    wt((b.regions?.length ?? 0) + " regions", 12.5, c.mute),
    btn("Open pricing", c.accent, c.accentFg, { go: "pricing" }, { h: 46, w: "220px" }),
  ]);

  const classes = screen("classes", { ...AUTO, width: W, padding: "46px 0 70px", gap: "20px" }, [
    h2(b.schedule?.length ? "Class schedule" : b.itemLabels.list, 40),
    ...(b.schedule?.length ? [wt("Pick a day, book a class. A booking lands in the cart with its price.", 15, c.mute)] : [itemGrid(b.items)]),
    ...(b.schedule ?? []).slice(0, 1).map((d) => tabs("day", d.day, (b.schedule ?? []).map((x) => x.day))),
    ...(b.schedule ?? []).map((d) => A(n("Stack", d.day + " classes", { gap: "10px", width: "100%" }, d.rows.map((r) =>
      n("Row", r.name, { width: "100%", paddingX: "18px", minHeight: "64px", gap: "16px", alignItems: "center", borderRadius: "12px", borderWidth: "1px", borderColor: c.line, background: c.card }, [
        wt(r.time, 14, c.ink, { fontWeight: "700", width: "90px" }),
        n("Stack", "t", { gap: "2px", flex: "1" }, [wt(r.name, 15.5, c.ink, { fontWeight: "600" }), wt(r.coach + " \u00b7 " + r.spots, 12.5, c.mute)]),
        r.price ? btn("Book \u00b7 " + r.price, c.accent, c.accentFg, { cartAdd: `${d.day} ${r.time} ${r.name}|${r.price}|` }, { h: 38, size: 13 }) : btn("Book", "transparent", c.ink, { go: "signup" }, { h: 38, size: 13, line: c.line }),
      ]))), { showIf: `day=${d.day}` })),
  ]);

  const clubs = screen("clubs", { ...AUTO, width: W, padding: "46px 0 70px", gap: "16px" }, [
    h2(b.kind === "gym" ? "Gyms" : "Clubs", 40),
    ...(b.locations ?? []).map((l) => n("Row", l.name, { gap: "18px", alignItems: "center", padding: "18px 20px", borderRadius: c.radius, borderWidth: "1px", borderColor: c.line, background: c.card, width: "100%" }, [
      n("Stack", "t", { gap: "2px", flex: "1" }, [wt(l.name, 16, c.ink, { fontWeight: "700" }), wt(l.address, 13.5, c.mute)]),
      wt(l.hours, 13, c.mute),
      btn("Join", c.accent, c.accentFg, { go: "pricing" }, { h: 38, size: 13 }),
    ])),
  ]);

  const services = screen("services", { ...AUTO, width: W, padding: "46px 0 70px", gap: "22px" }, [
    h2("Services", 40),
    n("Row", "service cards", { gap: "16px", width: "100%", flexWrap: "wrap" }, b.features.map((f, i) => n("Stack", f.title, { width: "362px", flex: "none", padding: "24px", gap: "10px", borderRadius: c.radius, borderWidth: "1px", borderColor: c.line, background: c.card }, [
      wt("0" + (i + 1), 12, at, { fontWeight: "700" }),
      ic(f.icon, 20, at),
      wt(f.title, 17, c.ink, { fontFamily: font, fontWeight: "700" }),
      wt(f.body, 14, c.mute, { lineHeight: "1.6" }),
      btn("Talk to us", "transparent", c.ink, { go: "contact" }, { h: 40, size: 13, w: "100%", line: c.line }),
    ]))),
    wt("Selected work", 22, c.ink, { fontFamily: font, fontWeight: "700", paddingTop: "10px" }),
    itemGrid(b.items.slice(0, 3)),
  ]);

  /* ------------------------------------------------------------------ home */

  const home = screen("home", {}, [
    hero,
    proof,
    band("Features", [
      ...(b.featuresTitle ? [h2(b.featuresTitle, 30)] : b.kind === "gym" ? [] : [h2("Features", 30)]),
      featureGrid,
    ], b.kind === "gym" ? { padding: "48px 0 8px" } : {}),
    ...(b.stats.length ? [band("Stats", [statsRow], { padding: "10px 0 50px" })] : []),
    band(b.itemLabels.list, [
      n("Row", "section head", { justifyContent: "space-between", alignItems: "flex-end", width: "100%" }, [
        n("Stack", "t", { gap: "6px" }, [h2(b.itemLabels.list, 30)]),
        A(wt("See all \u2192", 14, at, { fontWeight: "700" }), { go: b.kind === "marketing" ? "work" : b.kind === "hosting" ? "pricing" : cfg.ctaGo }),
      ]),
      itemGrid(b.items.slice(0, 3)),
    ]),
    b.testimonials?.length ? band("Testimonials", [testimonialRow]) : n("Box", "none", { height: "0px" }),
    ...(b.faq.length ? [band("FAQ", [h2("Frequently asked questions", 28), faqBlock(4)])] : []),
    ctaBand,
  ]);

  /* ------------------------------------------------------------------ assemble */

  const screens: Record<string, ForgeNode> = {
    home,
    catalog,
    work: catalog,
    detail,
    pricing,
    cart: cartScreen,
    signup,
    done,
    about,
    contact,
    learn: learnDash,
    product,
    docs,
    regions,
    classes,
    clubs,
    services,
  };
  const noServices = b.kind === "marketing" && !!b.nav && !b.nav.some((x) => x.go === "services");
  const used = cfg.views.filter((v) => screens[v] && !(v === "services" && noServices)).map((v) => screens[v]);

  const root = page(b.name, c.bg, "column", [
    nav,
    n("Stack", "Content", { flex: "1" }, used),
    foot,
  ], SANS, "home");
  root.props.init = ["bill=annual", "g=All", "day=" + ((b.schedule?.[0]?.day) ?? ""), "c=0", "plan=" + (b.plans[0]?.name ?? "")].join(";");
  return root;
}

/** Registry wiring: families expose build(b). */
export const build = learnSite;
