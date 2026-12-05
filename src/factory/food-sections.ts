import type { ForgeNode } from "@/lib/ast/types";
import { n, wt, ic, A, AUTO, pill, lnk, field, SANS } from "@/lib/ast/templates/kit2";
import type { FoodItem } from "./schema";

/** A landing section as the brand's own site orders it. Data lives in each brand JSON; this file only renders. */
export type Section = { kind: string; variant?: string; title?: string; body?: string; cta?: string; cta2?: string; items?: { name?: string; text?: string; label?: string; detail?: string }[]; count?: number };

export type Ctx = {
  c: any; font: string; W: string; order: boolean;
  img: (u?: string) => string | undefined;
  up: (e?: Record<string, string>) => Record<string, string>;
  dish: (it: FoodItem, big?: boolean) => ForgeNode;
  photo: (it: FoodItem, h: number, big: boolean) => ForgeNode | null;
  clean: (s: string) => string;
  used: Set<string>;
  realLocs: { name: string; address: string; hours: string }[];
};

const isHex = (h?: string) => !!h && /^#[0-9a-fA-F]{6}$/.test(h);
const chan = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));
const lum = (h: string) => { const [r, g, b] = chan(h); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const ratio = (a: string, b: string) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
/** Readable text colour on a background: the preferred colour when it clears 4.5:1, else near-black or white by contrast. */
export const readable = (bg: string, pref?: string) => (!isHex(bg) ? pref ?? "#111111" : pref && isHex(pref) && ratio(pref, bg) >= 4.5 ? pref : ratio("#111111", bg) >= ratio("#ffffff", bg) ? "#111111" : "#ffffff");
/** Palette guard: every text/background pair the generator uses clears contrast, whatever the brand data says. */
export function normTheme(t: any) {
  const c = { ...t };
  c.accentFg = readable(c.accent, c.accentFg);
  const bgs = [c.bg, c.card, c.heroBg].filter(isHex);
  if (isHex(c.mute) && bgs.some((x) => ratio(c.mute, x) < 4.5)) c.mute = readable(c.bg, ratio(c.ink, c.bg) >= 4.5 ? c.ink : undefined);
  c.accentText = bgs.every((x) => ratio(c.accent, x) >= 3) ? c.accent : c.ink;
  return c;
}
/** Button colours that stand out on a given band: brand accent when it contrasts 3:1, else the readable ink inverted. */
const btnOn = (c: any, bg: string) => { const b = isHex(bg) ? bg : c.bg; return ratio(c.accent, b) >= 3 && ratio(c.accentFg, c.accent) >= 4.5 ? { bg: c.accent, fg: c.accentFg } : { bg: readable(b), fg: b }; };
const WIDE = (W: string, pad: string) => ({ width: W, ...AUTO, padding: pad });

/** Section frame: optional eyebrow/title/body/cta above any content. */
function head(ctx: Ctx, s: Section, o: { ink?: string; mute?: string; align?: string; size?: number } = {}) {
  const c = ctx.c, ink = o.ink ?? c.ink, mute = o.mute ?? c.mute;
  return [
    ...(s.title ? [wt(s.title, o.size ?? 32, ink, { fontFamily: ctx.font, fontWeight: "800", letterSpacing: "-0.02em", lineHeight: "1.12", ...ctx.up(), ...(o.align ? { textAlign: o.align, ...AUTO } : {}) })] : []),
    ...(s.body ? [wt(ctx.clean(s.body), 16, mute, { lineHeight: "1.55", ...(o.align ? { textAlign: o.align, width: "620px", ...AUTO } : { width: "620px" }) })] : []),
  ];
}

export function heroSection(ctx: Ctx, b: any, s: Section): ForgeNode {
  const c = ctx.c, inv = s.variant === "dark" || c.variant === "dark";
  const bg = s.variant === "dark" ? c.ink : c.heroBg;
  const ink = readable(bg, s.variant === "dark" ? c.bg : c.heroInk);
  const hb = btnOn(c, bg);
  const center = s.variant === "center" || s.variant === "compact";
  const ownPhoto = (b.categories ?? []).flatMap((k: any) => k.items ?? []).find((i: any) => i.image)?.image;
  const src = ctx.img(b.hero.image) ?? ctx.img(ownPhoto);
  if (src) ctx.used.add(src);
  const art = src ? n("Image", "Hero image", { width: center ? "900px" : "540px", height: center ? "320px" : "420px", flex: "none", objectFit: "cover", borderRadius: c.radius, background: c.line, borderWidth: "0px" }, [], { src, alt: b.name }) : null;
  const copy = n("Stack", "Hero copy", { gap: "16px", width: center ? "100%" : "500px", ...(center ? { alignItems: "center" } : {}) }, [
    ...(s.title || s.body ? [] : []),
    wt(b.hero.headline, s.variant === "banner" ? 66 : center ? 56 : 52, ink, { fontFamily: ctx.font, fontWeight: "800", letterSpacing: "-0.03em", lineHeight: "1.03", ...ctx.up(), ...(center ? { textAlign: "center", width: "860px", ...AUTO } : {}) }),
    wt(ctx.clean(b.hero.sub), 17, ink, { lineHeight: "1.5", opacity: "0.86", ...(center ? { textAlign: "center", width: "600px", ...AUTO } : { width: "460px" }) }),
    n("Row", "ctas", { gap: "12px", paddingTop: "10px", ...(center ? { justifyContent: "center" } : {}) }, [
      pill(b.hero.cta, ctx.order ? "menu" : "reserve", hb.bg, hb.fg, { h: 50, size: 15, radius: c.radius, weight: "700", px: "26px" }),
      ...(ctx.realLocs.length ? [pill(b.hero.cta2, "locations", "transparent", ink, { h: 50, size: 15, radius: c.radius, weight: "700", px: "26px", line: ink })] : []),
    ]),
  ]);
  if (s.variant === "banner") {
    return n("Stack", "Hero", { width: "100%", flex: "none", padding: "74px 60px 64px", background: bg, alignItems: "center", gap: "22px" }, [copy, ...(art ? [art] : [])]);
  }
  if (center || !art) {
    return n("Stack", "Hero", { width: "100%", flex: "none", padding: s.variant === "compact" ? "54px 60px" : "72px 40px 64px", background: bg, alignItems: "center", gap: "22px" }, [copy, ...(art ? [art] : [])]);
  }
  const left = s.variant === "reverse";
  return n("Row", "Hero", { width: "100%", flex: "none", padding: "52px 72px", background: bg, alignItems: "center", justifyContent: "space-between", gap: "40px" }, left ? [art, copy] : [copy, art]);
}

export function stripSection(ctx: Ctx, b: any, s: Section): ForgeNode {
  const c = ctx.c;
  const label = ctx.clean(s.title || b.promo || "");
  if (!label) return n("Box", "none", { height: "0px", flex: "none" });
  const dark = s.variant !== "light";
  return n("Row", "Strip", { width: "100%", height: "38px", flex: "none", background: dark ? c.ink : c.heroBg, alignItems: "center", justifyContent: "center", gap: "14px" }, [
    wt(label, 12.5, dark ? c.bg : c.ink, { fontFamily: SANS, letterSpacing: "0.04em", ...AUTO }),
    ...(s.cta ? [A(wt(s.cta, 12.5, dark ? c.bg : c.ink, { fontWeight: "800", textDecoration: "underline" }), { go: "menu" })] : []),
  ]);
}

export function tilesSection(ctx: Ctx, s: Section): ForgeNode {
  const c = ctx.c;
  const items = s.items ?? [];
  if (s.variant === "pills") {
    return n("Stack", "Tiles", { ...WIDE(ctx.W, "46px 0 10px"), gap: "14px" }, [
      ...head(ctx, s),
      n("Row", "Pills", { gap: "10px", flexWrap: "wrap" }, items.map((it: any) => A(wt(it.name ?? "", 14, c.ink, { height: "42px", lineHeight: "40px", paddingX: "20px", borderRadius: "999px", borderWidth: "1px", borderColor: c.line, background: c.card, fontWeight: "600" }), { go: "menu" }))),
    ]);
  }
  const w = items.length >= 4 ? "268px" : "352px";
  return n("Stack", "Tiles", { ...WIDE(ctx.W, "52px 0 10px"), gap: "16px" }, [
    ...head(ctx, s),
    n("Row", "Tile row", { gap: "14px", flexWrap: "wrap" }, items.map((it: any) => A(n("Stack", it.name ?? "tile", { width: w, flex: "none", padding: "20px", gap: "6px", borderRadius: c.radius, borderWidth: "1px", borderColor: c.line, background: c.card }, [
      wt(it.name ?? "", 18, c.ink, { fontFamily: ctx.font, fontWeight: "700" }),
      ...(it.detail ? [wt(it.detail, 13.5, c.mute, { lineHeight: "1.45" })] : []),
      lnk("See menu \u2192", "menu", c.accentText, 13.5, { fontWeight: "700" }),
    ]), { go: "menu" }))),
  ]);
}

export function cardsSection(ctx: Ctx, b: any, s: Section): ForgeNode {
  const c = ctx.c;
  const all = b.categories.flatMap((k: any) => k.items as FoodItem[]);
  const withPhoto = all.filter((i: FoodItem) => ctx.img(i.image) && !ctx.used.has(ctx.img(i.image)!));
  const pool = withPhoto.length ? withPhoto : all.filter((i: FoodItem) => !ctx.img(i.image));
  const n0 = Math.min(s.count ?? (s.variant === "3-up" ? 3 : s.variant === "6-up" ? 6 : 4), pool.length);
  const start = s.variant === "late" ? Math.max(0, pool.length - n0) : 0;
  const picks = pool.slice(start, start + n0);
  picks.forEach((i: FoodItem) => ctx.img(i.image) && ctx.used.add(ctx.img(i.image)!));
  if (!picks.length) return n("Box", "none", { height: "0px", flex: "none" });
  const w = n0 >= 6 ? "181px" : n0 === 5 ? "219px" : n0 === 3 ? "376px" : "279px";
  const card = (it: FoodItem) => {
    const ph = ctx.photo(it, n0 === 3 ? 210 : 160, n0 === 3);
    const idx = all.indexOf(it);
    return n("Stack", it.name, { width: w, flex: "none", gap: "8px", padding: "12px", borderRadius: c.radius, borderWidth: "1px", borderColor: c.line, background: c.card }, [
      ...(ph ? [A(ph, { go: `item-${idx}` })] : []),
      A(wt(it.name, 15, c.ink, { fontFamily: ctx.font, fontWeight: "700", lineHeight: "1.3" }), { go: `item-${idx}` }),
      ...(it.price ? [wt(it.price, 14, c.ink, { fontWeight: "700" })] : []),
      ...(ctx.clean(it.desc) ? [wt(ctx.clean(it.desc), 12.5, c.mute, { lineHeight: "1.4", minHeight: "32px" })] : []),
      n("Box", "spacer", { flex: "1" }),
      ctx.order
        ? A(wt("Add to order", 12.5, c.accentFg, { height: "34px", lineHeight: "34px", borderRadius: c.radius, background: c.accent, textAlign: "center", fontWeight: "700" }), { cartAdd: `${it.name}|${it.price}|${ctx.img(it.image) ?? ""}` })
        : A(wt("Reserve a table", 12.5, c.ink, { height: "34px", lineHeight: "32px", borderRadius: c.radius, borderWidth: "1px", borderColor: c.ink, textAlign: "center", fontWeight: "700" }), { go: "reserve" }),
    ]);
  };
  return n("Stack", "Cards", { ...WIDE(ctx.W, "52px 0 14px"), gap: "18px" }, [
    ...head(ctx, { ...s, title: s.title ?? b.categories[0]?.title }),
    n("Row", "Card row", { gap: "14px", flexWrap: "wrap", alignItems: "stretch" }, picks.map(card)),
  ]);
}

export function menuTabsSection(ctx: Ctx, b: any, s: Section): ForgeNode {
  const c = ctx.c;
  const tabBase = { height: "36px", lineHeight: "34px", paddingX: "16px", borderRadius: "999px", borderWidth: "1px", borderColor: c.ink, fontWeight: "600" };
  const tabs = n("Row", "Category tabs", { gap: "8px", flexWrap: "wrap", width: "100%" }, b.categories.flatMap((cat: any, i: number) => [
    A(wt(cat.title, 13.5, c.bg, { ...tabBase, background: c.ink }), { showIf: `cat=${i}` }),
    A(wt(cat.title, 13.5, c.ink, { ...tabBase, background: "transparent" }), { showIf: `!cat=${i}`, set: `cat=${i}` }),
  ]));
  return n("Stack", "Menu tabs", { ...WIDE(ctx.W, "48px 0 16px"), gap: "16px" }, [
    ...head(ctx, s),
    tabs,
    ...b.categories.slice(0, 3).map((cat: any, i: number) => A(n("Row", cat.title + " row", { gap: "14px", flexWrap: "wrap", alignItems: "stretch" }, (cat.items as FoodItem[]).filter((it) => !ctx.img(it.image) || !ctx.used.has(ctx.img(it.image)!)).slice(0, 4).map((it) => { if (ctx.img(it.image)) ctx.used.add(ctx.img(it.image)!); return ctx.dish(it); })), { showIf: `cat=${i}` })),
    pill("Open the full menu", "menu", "transparent", c.ink, { h: 44, radius: c.radius, weight: "700", line: c.ink, px: "22px" }),
  ]);
}

export function menuListSection(ctx: Ctx, b: any, s: Section): ForgeNode {
  const c = ctx.c;
  const items = (b.categories.flatMap((k: any) => k.items) as FoodItem[]).slice(0, s.count ?? 10);
  return n("Stack", "Menu list", { ...WIDE(ctx.W, "52px 0 16px"), gap: "14px" }, [
    ...head(ctx, { ...s, title: s.title ?? b.categories[0]?.title }),
    n("Row", "List", { gap: "30px", alignItems: "flex-start", width: "100%" }, [
      n("Stack", "Col A", { flex: "1", gap: "0px" }, items.filter((_, i) => i % 2 === 0).map((it) => n("Row", it.name, { justifyContent: "space-between", gap: "16px", padding: "11px 0", borderBottomWidth: "1px", borderColor: c.line }, [
        wt(it.name, 15, c.ink, { fontFamily: ctx.font, fontWeight: "600" }),
        ...(it.price ? [wt(it.price, 14, c.ink, { fontWeight: "700" })] : []),
      ]))),
      n("Stack", "Col B", { flex: "1", gap: "0px" }, items.filter((_, i) => i % 2 === 1).map((it) => n("Row", it.name, { justifyContent: "space-between", gap: "16px", padding: "11px 0", borderBottomWidth: "1px", borderColor: c.line }, [
        wt(it.name, 15, c.ink, { fontFamily: ctx.font, fontWeight: "600" }),
        ...(it.price ? [wt(it.price, 14, c.ink, { fontWeight: "700" })] : []),
      ]))),
    ]),
    lnk("See the whole menu \u2192", "menu", c.accentText, 14, { fontWeight: "700" }),
  ]);
}

export function featureSection(ctx: Ctx, b: any, s: Section): ForgeNode {
  const c = ctx.c;
  const all = b.categories.flatMap((k: any) => k.items as FoodItem[]);
  if (!s.body) return n("Box", "none", { height: "0px", flex: "none" }); // a heading with nothing under it is never rendered
  const pool = all.filter((i: FoodItem) => ctx.img(i.image) && !ctx.used.has(ctx.img(i.image)!));
  const pick = s.variant === "late" ? pool[pool.length - 1] : pool[s.variant === "mid" ? Math.floor(pool.length / 2) : 0];
  const ph = pick ? ctx.photo(pick, 340, true) : null;
  if (pick) ctx.used.add(ctx.img(pick.image)!);
  const copy = n("Stack", "copy", { flex: "1", minWidth: "240px", gap: "14px", alignItems: "flex-start" }, [
    ...head(ctx, s),
    ...(s.cta ? [pill(s.cta, s.cta2 === "locations" ? "locations" : "about", "transparent", c.ink, { h: 46, radius: c.radius, weight: "700", line: c.ink, px: "24px" })] : []),
  ]);
  if (!ph) return n("Stack", "Feature", { ...WIDE(ctx.W, "52px 0 20px"), gap: "14px", alignItems: "flex-start" }, [copy]);
  if (s.variant === "overlay") {
    return n("Stack", "Feature band", { width: "100%", padding: "64px 72px", background: c.heroBg, gap: "18px", alignItems: "flex-start" }, [
      n("Image", "Feature image", { width: "440px", height: "300px", objectFit: "contain", borderRadius: c.radius, borderWidth: "0px" }, [], { src: ctx.img(pick!.image)!, alt: b.name }),
      copy,
    ]);
  }
  const left = s.variant !== "reverse";
  const phBox = n("Box", "Feature photo", { flex: "1", minWidth: "0px" }, [ph]);
  return n("Row", "Feature", { ...WIDE(ctx.W, "54px 0 20px"), gap: "44px", alignItems: "center" }, left ? [phBox, copy] : [copy, phBox]);
}

export function bandSection(ctx: Ctx, b: any, s: Section): ForgeNode {
  const c = ctx.c;
  const v = s.variant ?? "tint";
  if (!s.body && !s.cta) return n("Box", "none", { height: "0px", flex: "none" }); // heading-only band is dropped
  const bg = v === "dark" ? c.ink : v === "accent" ? c.accent : v === "outline" ? "transparent" : c.heroBg;
  const solid = v === "outline" ? c.bg : bg;
  const ink = readable(solid, v === "dark" ? c.bg : v === "accent" ? c.accentFg : c.ink);
  const mute = ink;
  const bb = btnOn(c, solid);
  return n("Stack", "Band", { width: "100%", flex: "none", padding: "54px 72px", background: bg, gap: "14px", alignItems: v === "center" ? "center" : "flex-start", ...(v === "outline" ? { borderTopWidth: "1px", borderBottomWidth: "1px", borderColor: c.line } : {}) }, [
    ...head(ctx, s, { ink, mute, align: v === "center" ? "center" : undefined }),
    ...(s.cta ? [n("Row", "band cta", { gap: "12px", paddingTop: "6px" }, [
      pill(s.cta, s.cta2 === "locations" ? "locations" : s.cta2 === "reserve" ? "reserve" : "menu", bb.bg, bb.fg, { h: 48, radius: c.radius, weight: "700", px: "26px", line: bb.bg === solid ? ink : undefined }),
    ])] : []),
  ]);
}

export function locationsSection(ctx: Ctx, b: any, s: Section): ForgeNode {
  const c = ctx.c;
  if (!ctx.realLocs.length) return n("Box", "none", { height: "0px", flex: "none" });
  const rows = s.variant !== "grid";
  const list = ctx.realLocs.slice(0, s.count ?? (rows ? 4 : 6));
  return n("Stack", "Locations", { ...WIDE(ctx.W, "52px 0 18px"), gap: "16px" }, [
    ...head(ctx, s),
    rows
      ? n("Stack", "Rows", { width: "100%", gap: "10px" }, list.map((pl: any) => n("Row", pl.name, { gap: "18px", alignItems: "center", padding: "16px 20px", borderRadius: c.radius, borderWidth: "1px", borderColor: c.line, background: c.card }, [
        ic("map-pin", 19, c.accentText),
        n("Stack", "t", { flex: "1", gap: "2px" }, [wt(pl.name, 15.5, c.ink, { fontWeight: "700" }), wt(pl.address, 13, c.mute)]),
        wt(pl.hours, 12.5, c.mute),
        pill(ctx.order ? "Order here" : "Reserve", ctx.order ? "menu" : "reserve", "transparent", c.ink, { h: 36, size: 12.5, radius: c.radius, weight: "700", line: c.line }),
      ])))
      : n("Row", "Grid", { gap: "14px", flexWrap: "wrap" }, list.map((pl: any) => n("Stack", pl.name, { width: "352px", flex: "none", padding: "20px", gap: "6px", borderRadius: c.radius, borderWidth: "1px", borderColor: c.line, background: c.card }, [
        wt(pl.name, 16, c.ink, { fontFamily: ctx.font, fontWeight: "700" }),
        wt(pl.address, 13, c.mute, { lineHeight: "1.45" }),
        wt(pl.hours, 12.5, c.mute),
      ]))),
    lnk("All locations \u2192", "locations", c.accentText, 14, { fontWeight: "700" }),
  ]);
}

export function finderSection(ctx: Ctx, b: any, s: Section): ForgeNode {
  const c = ctx.c;
  if (!ctx.realLocs.length) return n("Box", "none", { height: "0px", flex: "none" });
  return n("Stack", "Finder", { width: "100%", flex: "none", padding: "52px 72px", background: c.heroBg, gap: "14px" }, [
    ...head(ctx, s, { size: 30 }),
    n("Row", "search", { gap: "10px", alignItems: "center", width: "620px" }, [
      field("find", "ZIP or city", "420px", 50, 15, c.ink, c.line, c.card, c.radius),
      pill("Search", "locations", c.accent, c.accentFg, { h: 50, radius: c.radius, weight: "700", px: "26px" }),
    ]),
    n("Row", "quick", { gap: "22px", flexWrap: "wrap" }, ctx.realLocs.slice(0, 3).map((pl: any) => n("Stack", pl.name, { gap: "2px", width: "240px" }, [wt(pl.name, 14, c.ink, { fontWeight: "700" }), wt(pl.address, 12.5, c.mute)]))),
  ]);
}

export function appSection(ctx: Ctx, b: any, s: Section): ForgeNode {
  const c = ctx.c;
  const dark = s.variant !== "light";
  const bg = dark ? c.ink : c.card;
  const ink = dark ? c.bg : c.ink;
  return n("Row", "App", { width: "100%", flex: "none", padding: "44px 72px", background: bg, gap: "40px", alignItems: "center", justifyContent: "space-between" }, [
    n("Stack", "copy", { gap: "10px", flex: "1" }, [
      ...(s.title ? [wt(s.title, 30, ink, { fontFamily: ctx.font, fontWeight: "800", letterSpacing: "-0.02em", ...ctx.up() })] : []),
      ...(s.body ? [wt(ctx.clean(s.body), 15, ink, { lineHeight: "1.5", opacity: "0.8", width: "560px" })] : []),
    ]),
    n("Row", "badges", { gap: "10px" }, [
      A(wt("App Store", 13, ink, { height: "44px", lineHeight: "42px", paddingX: "18px", borderRadius: "10px", borderWidth: "1px", borderColor: dark ? c.bg : c.line, fontWeight: "700", opacity: "0.9" }), { go: "menu" }),
      A(wt("Google Play", 13, ink, { height: "44px", lineHeight: "42px", paddingX: "18px", borderRadius: "10px", borderWidth: "1px", borderColor: dark ? c.bg : c.line, fontWeight: "700", opacity: "0.9" }), { go: "menu" }),
    ]),
  ]);
}

export function quotesSection(ctx: Ctx, s: Section): ForgeNode {
  const c = ctx.c;
  const items = s.items ?? [];
  return n("Stack", "Quotes", { ...WIDE(ctx.W, "52px 0 18px"), gap: "16px" }, [
    ...head(ctx, s),
    n("Row", "quote row", { gap: "16px", alignItems: "stretch" }, items.slice(0, 3).map((q: any) => n("Stack", "quote", { flex: "1", padding: "22px", gap: "10px", borderRadius: c.radius, borderWidth: "1px", borderColor: c.line, background: c.card }, [
      wt("\u201c" + (q.text ?? "") + "\u201d", 15, c.ink, { fontFamily: ctx.font, lineHeight: "1.55" }),
      ...(q.name ? [wt(q.name, 12.5, c.mute, { fontWeight: "700", ...ctx.up() })] : []),
    ]))),
  ]);
}

export function faqSection(ctx: Ctx, s: Section): ForgeNode {
  const c = ctx.c;
  const items = s.items ?? [];
  return n("Stack", "FAQ", { width: "100%", flex: "none", padding: "52px 72px", background: c.heroBg, gap: "12px" }, [
    ...head(ctx, s, { size: 30 }),
    ...items.slice(0, 5).map((q: any) => n("Stack", "q", { width: "820px", gap: "4px", padding: "14px 0", borderBottomWidth: "1px", borderColor: c.line }, [
      wt(q.name ?? "", 16, c.ink, { fontWeight: "700" }),
      wt(ctx.clean(q.text ?? ""), 14, c.mute, { lineHeight: "1.55" }),
    ])),
  ]);
}

export function signupSection(ctx: Ctx, b: any, s: Section): ForgeNode {
  const c = ctx.c;
  return n("Stack", "Signup", { ...WIDE("720px", "54px 0 60px"), gap: "12px", alignItems: "center" }, [
    ...head(ctx, s, { align: "center" }),
    n("Row", "form", { gap: "10px", alignItems: "center" }, [
      field("signup", "Email address", "380px", 48, 14.5, c.ink, c.line, c.card, c.radius),
      pill(s.cta ?? "Sign up", "menu", c.accent, c.accentFg, { h: 48, radius: c.radius, weight: "700", px: "22px" }),
    ]),
  ]);
}

export function socialSection(ctx: Ctx, b: any, s: Section): ForgeNode {
  const c = ctx.c;
  const items = s.items ?? [];
  return n("Stack", "Social", { width: "100%", flex: "none", padding: "34px 72px", gap: "10px", alignItems: "center", borderTopWidth: "1px", borderColor: c.line }, [
    ...(s.title ? [wt(s.title, 13, c.mute, { fontWeight: "700", letterSpacing: "0.12em", ...ctx.up() })] : []),
    n("Row", "links", { gap: "18px", flexWrap: "wrap", justifyContent: "center" }, items.map((it: any) => A(wt(it.name ?? "", 13.5, c.ink, { fontWeight: "600", textDecoration: "underline" }), { go: "home" }))),
  ]);
}

export function closingSection(ctx: Ctx, b: any, s: Section): ForgeNode {
  const c = ctx.c;
  const ci = readable(c.ink, c.bg), cb = btnOn(c, c.ink);
  return n("Stack", "Closing", { width: "100%", flex: "none", padding: "56px 72px", background: c.ink, gap: "18px", alignItems: "center" }, [
    ...head(ctx, s, { ink: ci, mute: ci, align: "center", size: 34 }),
    n("Row", "ctas", { gap: "12px", paddingTop: "4px" }, [
      pill(s.cta ?? (ctx.order ? "Order now" : "Reserve"), ctx.order ? "menu" : "reserve", ci, c.ink, { h: 50, radius: c.radius, weight: "700", px: "28px" }),
      ...(ctx.realLocs.length ? [pill(s.cta2 ?? "Find a location", "locations", "transparent", ci, { h: 50, radius: c.radius, weight: "700", px: "28px", line: ci })] : []),
    ]),
  ]);
}

export function gallerySection(ctx: Ctx, b: any, s: Section): ForgeNode {
  const c = ctx.c;
  const all = b.categories.flatMap((k: any) => k.items as FoodItem[]);
  const pool = all.filter((i: FoodItem) => ctx.img(i.image) && !ctx.used.has(ctx.img(i.image)!)).slice(0, s.count ?? 5);
  if (pool.length < 3) return n("Box", "none", { height: "0px", flex: "none" });
  pool.forEach((i: FoodItem) => ctx.used.add(ctx.img(i.image)!));
  return n("Stack", "Gallery", { ...WIDE(ctx.W, "46px 0 10px"), gap: "14px" }, [
    ...head(ctx, s),
    n("Row", "strip", { gap: "10px" }, pool.map((it: any) => A(n("Image", it.name + " photo", { width: "216px", height: "216px", flex: "none", objectFit: "contain", borderRadius: c.radius, background: c.line, borderWidth: "0px" }, [], { src: ctx.img(it.image)!, alt: it.name }), { go: `item-${all.indexOf(it)}` }))),
  ]);
}

/** Renders the landing page exactly in the order the brand declares in its own JSON. */
export function foodHome(ctx: Ctx, b: any): ForgeNode[] {
  const secs: Section[] = Array.isArray(b.sections) && b.sections.length ? b.sections : [{ kind: "hero", variant: "split" }, { kind: "cards", title: "Menu highlights" }, { kind: "locations", title: "Locations" }];
  const kids = secs.map((s) => {
    switch (s.kind) {
      case "hero": return heroSection(ctx, b, s);
      case "strip": return stripSection(ctx, b, s);
      case "tiles": return tilesSection(ctx, s);
      case "cards": return cardsSection(ctx, b, s);
      case "menu_tabs": return menuTabsSection(ctx, b, s);
      case "menu_list": return menuListSection(ctx, b, s);
      case "feature": return featureSection(ctx, b, s);
      case "band": return bandSection(ctx, b, s);
      case "locations": return locationsSection(ctx, b, s);
      case "finder": return finderSection(ctx, b, s);
      case "app": return appSection(ctx, b, s);
      case "quotes": return quotesSection(ctx, s);
      case "faq": return faqSection(ctx, s);
      case "signup": return signupSection(ctx, b, s);
      case "social": return socialSection(ctx, b, s);
      case "closing": return closingSection(ctx, b, s);
      case "gallery": return gallerySection(ctx, b, s);
      default: return n("Box", "none", { height: "0px", flex: "none" });
    }
  });
  const rendered = kids.filter((k) => k.name !== "none");
  const last = rendered[rendered.length - 1];
  if (last && last.name !== "Closing") last.style = { ...last.style, flex: "1", ...(last.type === "Row" ? { alignItems: "center" } : { justifyContent: "center" }) };
  return kids;
}
