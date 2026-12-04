/**
 * Developer-tools generator: one DevBrand JSON -> multi-page site/app.
 * Pages: home, features, products (department tabs + item pages), pricing, docs (sidebar, search, next),
 * projects (search, detail, toggle actions), download (platform tabs), contact form, about, cart,
 * checkout (LOCKED), sign-in and sign-up (LOCKED), done pages.
 * LOCKED parts: payment and sign-in/sign-up only. Search the node names "LOCKED" to enable them.
 */
import type { ForgeNode } from "@/lib/ast/types";
import { FONTS } from "@/lib/ast/fonts";
import { n, wt, ic, A, pill, lnk, screen, page, field, SANS, SERIF, MONO, AUTO } from "@/lib/ast/templates/kit2";
import type { DevBrand, Item } from "./schema";

const HEDGE = /approx|estimat|placeholder|lorem|dummy|not real|for demo|sample data|typical(ly)?|unverified|verified/i;
const clean = (s?: string) => (s && !HEDGE.test(s) ? s : "");
const isHex = (h?: string) => !!h && /^#[0-9a-fA-F]{6}$/.test(h);
const lum = (h: string) => { const v = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
const ratio = (a: string, b: string) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const readable = (bg: string, pref?: string) => (!isHex(bg) ? pref ?? "#111111" : pref && isHex(pref) && ratio(pref, bg) >= 4.5 ? pref : ratio("#111111", bg) >= ratio("#ffffff", bg) ? "#111111" : "#ffffff");
function normTheme(t: any) {
  const c = { ...t };
  c.accentFg = readable(c.accent, c.accentFg);
  const bgs = [c.bg, c.card, c.heroBg].filter(isHex);
  if (bgs.some((x) => ratio(c.mute, x) < 4.5)) c.mute = readable(c.bg, ratio(c.ink, c.bg) >= 4.5 ? c.ink : undefined);
  c.accentText = bgs.every((x) => ratio(c.accent, x) >= 3) ? c.accent : c.ink;
  c.heroInk = readable(c.heroBg, c.heroInk); c.navInk = readable(c.navBg, c.navInk);
  return c;
}
const fontOf = (f: string) => (f === "serif" ? SERIF : f === "mono" ? MONO : f === "sans" || !f ? SANS : FONTS.find((x) => x.id === f)?.stack ?? SANS);

export function devSite(b: DevBrand, strip = false): ForgeNode {
  const c = normTheme(b.theme);
  const font = b.theme.fontFamily || fontOf(c.font);
  const headFont = b.theme.headFont || font; const headW = b.theme.headWeight;
  const W = "1160px";
  const img = (u?: string) => (strip ? undefined : u);
  const cats = b.categories ?? [];
  const all: Item[] = cats.flatMap((k) => k.items);
  const idx = (it: Item) => all.indexOf(it);
  const hasPrice = (s?: string) => !!s && /\d/.test(s);
  const hasDocs = !!b.docs?.sections?.length, hasProj = !!b.projects?.items?.length, hasDl = !!b.download?.items?.length;
  const hasPlans = (b.plans ?? []).length > 0, hasFeat = (b.features ?? []).length > 0, hasContact = !!b.contact;
  const anyBuy = all.some((i) => hasPrice(i.price)) || (b.plans ?? []).some((p) => p.buy);
  // Cart appears in the nav only when the brand's own site nav has one.
  const navCart = anyBuy && (b.nav ?? []).some((l: { label?: string }) => /^(cart|basket|bag|trolley)$/i.test((l.label ?? '').trim()));
  const PAGES: Record<string, boolean> = { features: hasFeat, products: all.length > 0, pricing: hasPlans, docs: hasDocs, projects: hasProj, download: hasDl, contact: hasContact, about: true, home: true };
  const nav = (b.nav ?? []).filter((l) => PAGES[l.page]);
  const t = (s: string, size: number, color: string, x: Record<string, string> = {}) => wt(s, size, color, { fontFamily: size >= 26 ? headFont : font, ...(size >= 26 && headW ? { fontWeight: headW } : {}), ...x });

  const logo = (color: string, size = 18) =>
    img(b.logo.image)
      ? n("Image", b.name + " logo", { width: b.logo.wide ? `${Math.round((size + 12) * (b.logo.ratio ?? 4))}px` : `${size + 10}px`, height: `${size + 12}px`, objectFit: "contain", background: "transparent", borderWidth: "0px", borderRadius: "0px" }, [], { src: img(b.logo.image)!, alt: b.name })
      : t(b.logo.text, size + 2, color, { fontWeight: b.theme.logoFont ? "600" : "800", letterSpacing: "-0.02em", whiteSpace: "nowrap", ...(b.theme.logoFont ? { fontFamily: b.theme.logoFont } : {}) });
  const showName = !(img(b.logo.image) && b.logo.wide);
  const brandMark = (color: string, size = 18) => n("Row", "brand", { gap: "10px", alignItems: "center", flex: "none" }, [logo(color, size), ...(img(b.logo.image) && !b.logo.wide ? [t(b.name, size, color, { fontWeight: "800", letterSpacing: "-0.02em", whiteSpace: "nowrap", ...(b.theme.logoFont ? { fontFamily: b.theme.logoFont, fontWeight: "600" } : {}) })] : [])]);

  /** Sharp, unclipped picture: whole image shown (contain) in a fixed frame, no text on top of it. */
  const pic = (src: string | undefined, name: string, w: string, h: number, r = c.radius) =>
    img(src) ? n("Image", name, { width: w, height: `${h}px`, flex: "none", objectFit: "contain", borderRadius: r, background: c.card, borderWidth: "1px", borderColor: c.line }, [], { src: img(src)!, alt: name }) : null;
  const mono = (name: string, w: string, h: number) => n("Row", name + " mark", { width: w, height: `${h}px`, flex: "none", borderRadius: c.radius, background: c.card, borderWidth: "1px", borderColor: c.line, alignItems: "center", justifyContent: "center" }, [t(name.replace(/[^A-Za-z0-9 ]/g, "").split(" ").map((x) => x[0]).join("").slice(0, 2).toUpperCase() || name.slice(0, 1), Math.round(h / 3), c.mute, { fontWeight: "800", lineHeight: "1", textAlign: "center" })]);
  const buttonL = (label: string, h = 44, extra: Record<string, string> = {}) => ({ h, size: 14, radius: c.radius, weight: "700", ...extra, label });

  /* ---------------- chrome ---------------- */
  const topbar = (active: string) =>
    n("Row", "Top navigation", { width: "100%", height: "68px", flex: "none", paddingX: "40px", alignItems: "center", gap: "26px", background: c.navBg, borderBottomWidth: "1px", borderColor: c.line }, [
      A(brandMark(c.navInk), { go: "home" }),
      n("Row", "Links", { gap: "22px", marginLeft: "12px", alignItems: "center" }, nav.map((l) => lnk(l.label, l.page, l.page === active ? c.navInk : c.mute === c.navInk ? c.navInk : c.navInk, 14.5, { fontFamily: font, fontWeight: l.page === active ? "800" : "500", whiteSpace: "nowrap" }))),
      n("Row", "Right", { marginLeft: "auto", gap: "12px", alignItems: "center" }, [
        ...(navCart ? [n("Row", "Cart link", { gap: "6px", alignItems: "center" }, [...(active === "cart" ? [t("Cart", 14, c.navInk, { fontWeight: "800" })] : [A(t("Cart", 14, c.navInk, { fontWeight: "600" }), { go: "cart" })]), A(wt("0", 12, c.accentFg, { paddingX: "8px", height: "22px", lineHeight: "22px", borderRadius: "999px", background: c.accent, fontWeight: "700" }), { cartCount: "1", showIf: "cart" })])] : []),
        lnk(b.auth.login, "login", c.navInk, 14.5, { fontFamily: font, fontWeight: "600", whiteSpace: "nowrap" }),
        ...((b.auth.signupPage && PAGES[b.auth.signupPage] ? b.auth.signupPage : "signup") === active ? [] : [pill(b.auth.signup, b.auth.signupPage && PAGES[b.auth.signupPage] ? b.auth.signupPage : "signup", b.theme.navButton === "invert" ? c.navInk : c.accent, b.theme.navButton === "invert" ? c.navBg : c.accentFg, { h: 40, size: 14, radius: c.radius, weight: "700" })]),
      ]),
    ]);
  const footerFor = (active: string) => n("Row", "Footer", { width: "100%", flex: "none", padding: "30px 40px", marginTop: "auto", background: c.navBg, borderTopWidth: "1px", borderColor: c.line, alignItems: "center", gap: "26px", flexWrap: "wrap" }, [
    brandMark(c.navInk, 15),
    ...nav.filter((l) => l.page !== active).map((l) => lnk(l.label, l.page, c.navInk, 13, { fontFamily: font, opacity: "0.8" })),
    ...(hasContact && active !== "contact" ? [lnk(b.contact!.title, "contact", c.navInk, 13, { fontFamily: font, opacity: "0.8" })] : []),
    t(b.site.replace(/^https?:\/\//, "").replace(/\/$/, ""), 12.5, c.navInk, { marginLeft: "auto", opacity: "0.7" }),
  ]);
  const wrap = (view: string, kids: ForgeNode[], extra: Record<string, string> = {}) =>
    screen(view, { width: "100%", minHeight: "100%", background: c.bg, fontFamily: font }, [topbar(view), n("Stack", view + " body", { flex: "1", width: "100%", alignItems: "center", ...extra }, kids), footerFor(view)]);
  const col = (kids: ForgeNode[], gap = "22px", pad = "48px 0 64px", w = W) => n("Stack", "Content", { width: w, flex: "none", gap, padding: pad }, kids);
  const h1 = (s: string) => t(s, 40, c.ink, { fontWeight: "800", letterSpacing: "-0.03em", lineHeight: "1.1" });
  const h2 = (s: string) => t(s, 28, c.ink, { fontWeight: "800", letterSpacing: "-0.02em", lineHeight: "1.15" });

  /* ---------------- items ---------------- */
  const cartSpec = (it: Item) => `${it.name}|${it.price}|${img(it.image) ?? ""}`;
  let imgH = 170;
  const card = (it: Item, w: string, flex: "none" | "auto" = "none") => {
    const p = pic(it.image, it.name + " photo", "100%", imgH);
    return n("Stack", it.name, { width: w, flex, gap: "10px", padding: "16px", borderRadius: c.radius, borderWidth: "1px", borderColor: c.line, background: c.bg }, [
      ...(p ? [A(p, { go: `item-${idx(it)}` })] : []),
      A(t(it.name, 16, c.ink, { fontWeight: "800", lineHeight: "1.25" }), { go: `item-${idx(it)}` }),
      ...(hasPrice(it.price) ? [t(it.price, 14, c.ink, { fontWeight: "700" })] : []),
      t(clean(it.desc), 13, c.mute, { lineHeight: "1.5", minHeight: "58px" }),
      n("Box", "spacer", { flex: "1" }),
      n("Row", "Card actions", { gap: "8px", alignItems: "center" }, hasPrice(it.price) ? [
        A(wt("Add to cart", 13, c.accentFg, { flex: "1", height: "38px", lineHeight: "38px", borderRadius: c.radius, background: c.accent, textAlign: "center", fontWeight: "700", whiteSpace: "nowrap" }), { cartAdd: cartSpec(it) }),
        A(wt("Details", 13, c.ink, { flex: "1", height: "38px", lineHeight: "36px", borderRadius: c.radius, borderWidth: "1px", borderColor: c.ink, textAlign: "center", fontWeight: "700", whiteSpace: "nowrap" }), { go: `item-${idx(it)}` }),
      ] : [A(wt(it.cta || "Learn more", 13, c.ink, { flex: "1", height: "38px", lineHeight: "36px", borderRadius: c.radius, borderWidth: "1px", borderColor: c.ink, textAlign: "center", fontWeight: "700", whiteSpace: "nowrap" }), { go: `item-${idx(it)}` })]),
    ]);
  };
  const cols = (cnt: number) => (cnt >= 4 && cnt % 4 === 0 ? 4 : cnt % 3 === 0 ? 3 : cnt === 5 ? 5 : cnt >= 4 ? 4 : cnt);
  const cardGrid = (items: Item[]) => {
    const withImg = items.filter((x) => x.image).length > items.length / 2;
    imgH = withImg ? 230 : 170;
    const k = withImg ? Math.min(3, items.length) : Math.max(1, Math.min(4, items.length >= 4 ? cols(items.length) : items.length || 1)); const g = 16;
    const w = Math.floor((1160 - (k - 1) * g) / k) - 1;
    return n("Row", "Items", { gap: g + "px", flexWrap: "wrap", alignItems: "stretch", width: "100%" }, items.map((it) => card(it, w + "px", "none")));
  };

  /* ---------------- plans ---------------- */
  const planCard = (pl: DevBrand["plans"][number], w: string) => {
    const lead = (pl.buy && hasPrice(pl.price))
      ? A(wt(pl.cta, 14, pl.hot ? c.accentFg : c.ink, { height: "44px", lineHeight: pl.hot ? "44px" : "42px", borderRadius: c.radius, background: pl.hot ? c.accent : "transparent", borderWidth: "1px", borderColor: pl.hot ? c.accent : c.ink, textAlign: "center", fontWeight: "700", width: "100%", whiteSpace: "nowrap" }), { cartAdd: `${b.name} ${pl.name}|${pl.price}|` })
      : pill(pl.cta, "signup", pl.hot ? c.accent : "transparent", pl.hot ? c.accentFg : c.ink, { h: 44, line: pl.hot ? c.accent : c.ink, w: "100%", radius: c.radius, weight: "700", size: 14 });
    return n("Stack", pl.name, { width: w, flex: "none", padding: "26px 24px", gap: "12px", borderRadius: c.radius, borderWidth: "2px", borderColor: pl.hot ? c.accent : c.line, background: c.card }, [
      t(pl.name, 19, c.ink, { fontWeight: "800" }),
      n("Row", "price", { alignItems: "flex-end", gap: "6px", height: "50px", flex: "none" }, [t(pl.price, 36, c.ink, { fontWeight: "800", letterSpacing: "-0.02em", lineHeight: "1" }), t(pl.per, 13, c.mute, { paddingBottom: "4px" })]),
      t(clean(pl.blurb), 13.5, c.mute, { lineHeight: "1.45", height: "60px" }),
      lead,
      n("Stack", "Included", { gap: "8px", paddingTop: "6px" }, pl.feats.map((f) => t("\u2713  " + clean(f), 13.5, c.ink, { lineHeight: "1.45" }))),
    ]);
  };
  const planRow = () => {
    const k = Math.min(4, b.plans.length || 1); const g = 16; const w = Math.floor((1160 - (k - 1) * g) / k) - 1;
    return n("Row", "Plans", { gap: g + "px", alignItems: "stretch", flexWrap: "wrap", width: "100%" }, b.plans.map((pl) => planCard(pl, w + "px")));
  };

  /* ---------------- features ---------------- */
  const featRow = (f: DevBrand["features"][number], i: number) => {
    const p = pic(f.image, f.title + " image", "560px", 340);
    const txt = n("Stack", f.title, { flex: "1", gap: "12px", justifyContent: "center" }, [h2(f.title), t(clean(f.body), 16, c.mute, { lineHeight: "1.6" })]);
    return n("Row", f.title + " row", { gap: "48px", alignItems: "center", width: "100%" }, p ? (i % 2 ? [p, txt] : [txt, p]) : [txt]);
  };

  /* ---------------- home ---------------- */
  const homeHero = (() => {
    const src = img(b.hero.image);
    const dark = c.variant === "dark";
    const copy = n("Stack", "Hero copy", { gap: "18px", width: src && c.variant !== "center" ? "520px" : "820px", flex: "none", alignItems: src && c.variant !== "center" ? "flex-start" : "center" }, [
      t(clean(b.hero.headline), src && c.variant !== "center" ? 46 : 54, c.heroInk, { fontWeight: "800", letterSpacing: "-0.03em", lineHeight: "1.06", ...(src && c.variant !== "center" ? {} : { textAlign: "center" }) }),
      t(clean(b.hero.sub), 18, c.heroInk, { lineHeight: "1.5", opacity: "0.88", ...(src && c.variant !== "center" ? {} : { textAlign: "center", width: "640px" }) }),
      n("Row", "Hero actions", { gap: "12px", paddingTop: "8px" }, [
        pill(b.hero.cta, PAGES[b.hero.ctaPage ?? ""] || ["signup", "login"].includes(b.hero.ctaPage ?? "") ? b.hero.ctaPage! : "signup", c.accent, c.accentFg, { h: 52, size: 15, radius: c.radius, weight: "700", px: "26px" }),
        ...(b.hero.cta2 ? [pill(b.hero.cta2, PAGES[b.hero.cta2Page ?? ""] ? b.hero.cta2Page! : "features", "transparent", c.heroInk, { h: 52, size: 15, radius: c.radius, weight: "700", px: "26px", line: c.heroInk })] : []),
      ]),
    ]);
    const art = src ? n("Image", "Hero image", { width: c.variant === "center" ? "900px" : "560px", height: c.variant === "center" ? "460px" : "400px", flex: "none", objectFit: "contain", background: "transparent", borderRadius: c.radius, borderWidth: "0px" }, [], { src, alt: b.name }) : null;
    void dark;
    if (!art) return n("Stack", "Hero", { width: "100%", flex: "none", padding: "84px 40px 76px", background: c.heroBg, alignItems: "center", gap: "24px" }, [copy]);
    if (c.variant === "center") return n("Stack", "Hero", { width: "100%", flex: "none", padding: "76px 40px 60px", background: c.heroBg, alignItems: "center", gap: "34px" }, [copy, art]);
    return n("Row", "Hero", { width: "100%", flex: "none", padding: "64px 80px", background: c.heroBg, alignItems: "center", justifyContent: "space-between", gap: "40px" }, [copy, art]);
  })();

  const section = (kids: ForgeNode[], bg = "transparent") => n("Stack", "Section", { width: "100%", flex: "none", alignItems: "center", background: bg, padding: "58px 0" }, [n("Stack", "Section inner", { width: W, flex: "none", gap: "26px" }, kids)]);
  const order = b.home?.order ?? ["products", "features", "plans", "projects"];
  const homeSections: ForgeNode[] = [];
  for (const k of order) {
    if (k === "products" && all.length) {
      cats.slice(0, 2).forEach((cat, ci) => {
        const show = cat.items.slice(0, 4);
        homeSections.push(section([
          n("Row", cat.title + " head", { alignItems: "flex-end", justifyContent: "space-between", width: "100%" }, [h2(ci === 0 && b.home?.productsTitle ? b.home.productsTitle : cat.title), lnk("See all", "products", c.accentText, 14.5, { fontWeight: "700" })]),
          cardGrid(show),
        ], ci % 2 ? c.card : "transparent"));
      });
    }
    if (k === "features" && hasFeat) homeSections.push(section([...(b.home?.featuresTitle ? [h2(b.home.featuresTitle)] : []), ...b.features.slice(0, 3).map(featRow), lnk("All features", "features", c.accentText, 14.5, { fontWeight: "700" })], c.card));
    if (k === "plans" && hasPlans) homeSections.push(section([h2(b.home?.plansTitle || "Pricing"), planRow()]));
    if (k === "projects" && hasProj) homeSections.push(section([n("Row", "Projects head", { alignItems: "flex-end", justifyContent: "space-between", width: "100%" }, [h2(b.home?.projectsTitle || b.projects!.title), lnk("See all", "projects", c.accentText, 14.5, { fontWeight: "700" })]), n("Row", "Project cards", { gap: "16px", alignItems: "stretch" }, b.projects!.items.slice(0, 4).map((p, i) => projCard(p, i, "277px", false)))]));
  }
  if (b.home?.closingTitle) homeSections.push(n("Stack", "Closing", { width: "100%", flex: "none", padding: "64px 40px", background: c.heroBg, alignItems: "center", gap: "18px" }, [t(b.home.closingTitle, 34, c.heroInk, { fontWeight: "800", letterSpacing: "-0.02em", textAlign: "center", ...AUTO }), pill(b.home.closingCta || b.hero.cta, "signup", c.accent, c.accentFg, { h: 50, radius: c.radius, weight: "700", px: "28px" })]));

  /* ---------------- projects ---------------- */
  function projCard(p: NonNullable<DevBrand["projects"]>["items"][number], i: number, w: string, search: boolean) {
    const node = n("Stack", p.name, { width: w, flex: "none", gap: "8px", padding: "16px", borderRadius: c.radius, borderWidth: "1px", borderColor: c.line, background: c.card }, [
      ...(pic(p.image, p.name + " image", "100%", 120) ? [A(pic(p.image, p.name + " image", "100%", 120)!, { go: `proj-${i}` })] : []),
      A(t(p.name, 15.5, c.accentText, { fontWeight: "800", lineHeight: "1.3" }), { go: `proj-${i}` }),
      t(clean(p.desc), 13, c.mute, { lineHeight: "1.5", minHeight: "58px" }),
      n("Box", "spacer", { flex: "1" }),
      n("Row", "meta", { gap: "6px", flexWrap: "wrap" }, (p.meta ?? []).map((m) => t(m, 11.5, c.ink, { paddingX: "9px", height: "22px", lineHeight: "22px", borderRadius: "999px", background: c.bg, borderWidth: "1px", borderColor: c.line, whiteSpace: "nowrap" }))),
    ]);
    return search ? A(node, { searchKey: "q" }) : node;
  }
  const projectsScreen = hasProj ? wrap("projects", [col([
    h1(b.projects!.title),
    field("q", b.projects!.searchLabel || "Search", "460px", 44, 14, c.ink, c.line, c.card, c.radius),
    n("Row", "Project cards", { gap: "16px", flexWrap: "wrap", alignItems: "stretch", width: "100%" }, b.projects!.items.map((p, i) => projCard(p, i, "277px", true))),
  ])]) : null;
  const projDetails = hasProj ? b.projects!.items.map((p, i) => wrap(`proj-${i}`, [col([
    lnk("\u2190 " + b.projects!.title, "projects", c.mute, 14, { fontWeight: "600" }),
    n("Row", "Project head", { gap: "32px", alignItems: "flex-start" }, [
      ...(pic(p.image, p.name + " image", "460px", 320) ? [pic(p.image, p.name + " image", "460px", 320)!] : []),
      n("Stack", "Project info", { flex: "1", gap: "14px" }, [
        h1(p.name), t(clean(p.desc), 17, c.mute, { lineHeight: "1.6" }),
        n("Row", "meta", { gap: "8px", flexWrap: "wrap" }, (p.meta ?? []).map((m) => t(m, 12.5, c.ink, { paddingX: "12px", height: "26px", lineHeight: "26px", borderRadius: "999px", background: c.card, borderWidth: "1px", borderColor: c.line }))),
        n("Row", "Project actions", { gap: "10px", paddingTop: "6px", flexWrap: "wrap" }, (b.projects!.actions ?? []).flatMap((a, j) => [
          A(wt(a.label, 14, c.ink, { height: "42px", lineHeight: "40px", paddingX: "22px", borderRadius: c.radius, borderWidth: "1px", borderColor: c.ink, fontWeight: "700", whiteSpace: "nowrap" }), { showIf: `!pa-${i}-${j}`, set: `pa-${i}-${j}=1` }),
          A(wt(a.on, 14, c.accentFg, { height: "42px", lineHeight: "42px", paddingX: "22px", borderRadius: c.radius, background: c.accent, fontWeight: "700", whiteSpace: "nowrap" }), { showIf: `pa-${i}-${j}`, set: `pa-${i}-${j}=` }),
        ])),
      ]),
    ]),
  ])])) : [];

  /* ---------------- docs ---------------- */
  const flat = hasDocs ? b.docs!.sections.flatMap((s, si) => s.pages.map((pg) => ({ s: s.title, si, pg }))) : [];
  const docsScreen = hasDocs ? wrap("docs", [n("Row", "Docs layout", { width: W, flex: "none", gap: "36px", padding: "36px 0 64px", alignItems: "flex-start" }, [
    n("Stack", "Docs sidebar", { width: "270px", flex: "none", gap: "6px" }, [
      field("q", b.docs!.searchLabel || "Search docs", "100%", 40, 13.5, c.ink, c.line, c.card, c.radius),
      ...b.docs!.sections.flatMap((s) => [
        t(s.title, 12, c.mute, { fontWeight: "800", paddingTop: "14px", letterSpacing: "0.06em", textTransform: "uppercase" }),
        ...s.pages.map((pg) => { const k = flat.findIndex((f) => f.pg === pg); return n("Stack", pg.title, { gap: "0px" }, [
          A(t(pg.title, 14, c.accentText, { fontWeight: "800", paddingX: "10px", height: "34px", lineHeight: "34px", borderRadius: "8px", background: c.card }), { showIf: `doc=${k}`, searchKey: "q" }),
          A(t(pg.title, 14, c.ink, { fontWeight: "500", paddingX: "10px", height: "34px", lineHeight: "34px" }), { showIf: `!doc=${k}`, set: `doc=${k}`, searchKey: "q" }),
        ]); }),
      ]),
    ]),
    n("Stack", "Docs article", { flex: "1", gap: "0px" }, flat.map((f, k) => A(n("Stack", f.pg.title + " article", { gap: "16px", width: "100%" }, [
      t(f.s, 13, c.mute, { fontWeight: "700" }),
      h1(f.pg.title),
      ...f.pg.body.map((para) => t(clean(para), 16, c.ink, { lineHeight: "1.7" })),
      ...(f.pg.code ? [n("Box", "Code block", { width: "100%", padding: "16px 18px", borderRadius: c.radius, background: c.ink, borderWidth: "0px" }, [wt(f.pg.code, 13.5, c.bg, { fontFamily: MONO, lineHeight: "1.6", whiteSpace: "pre-wrap" })])] : []),
      ...(k + 1 < flat.length ? [A(wt("Next: " + flat[k + 1].pg.title + " \u2192", 14, c.accentText, { fontWeight: "800", paddingTop: "10px" }), { set: `doc=${k + 1}` })] : [pill("Back to " + (b.docs!.title || "docs"), "home", "transparent", c.ink, { h: 42, line: c.ink, radius: c.radius, weight: "700", w: "180px" })]),
    ]), { showIf: `doc=${k}` }))),
  ])]) : null;

  /* ---------------- products ---------------- */
  const tabBase = { height: "38px", lineHeight: "36px", paddingX: "18px", borderRadius: "999px", borderWidth: "1px", borderColor: c.ink, fontWeight: "700", whiteSpace: "nowrap" };
  const productsScreen = all.length ? wrap("products", [col([
    h1(b.home?.productsTitle || "Products"),
    n("Row", "Department tabs", { gap: "10px", flexWrap: "wrap", width: "100%" }, cats.flatMap((cat, i) => [
      A(wt(cat.title, 14, c.bg, { ...tabBase, background: c.ink }), { showIf: `cat=${i}` }),
      A(wt(cat.title, 14, c.ink, { ...tabBase, background: "transparent" }), { showIf: `!cat=${i}`, set: `cat=${i}` }),
    ])),
    ...cats.map((cat, i) => A(n("Stack", cat.title + " section", { gap: "16px", width: "100%" }, [
      ...(cat.blurb ? [t(clean(cat.blurb), 16, c.mute, { lineHeight: "1.55" })] : []),
      cardGrid(cat.items),
    ]), { showIf: `cat=${i}` })),
    ...(anyBuy ? [n("Row", "Cart bar", { gap: "14px", alignItems: "center" }, [pill("View cart", "cart", c.ink, c.bg, { h: 46, radius: c.radius, weight: "700" }), A(n("Row", "count", { gap: "6px" }, [A(wt("0", 14, c.mute, { fontWeight: "700" }), { cartCount: "1" }), t("in your cart", 14, c.mute)]), { showIf: "cart" })])] : []),
  ])]) : null;
  const itemScreens = all.map((it, i) => {
    const cat = cats.find((k) => k.items.includes(it))!;
    const rel = cat.items.filter((x) => x !== it).slice(0, 4);
    const p = pic(it.image, it.name + " photo", "560px", 440);
    const buy = hasPrice(it.price);
    return wrap(`item-${i}`, [col([
      lnk("\u2190 " + (b.home?.productsTitle || "Products"), "products", c.mute, 14, { fontWeight: "600" }),
      n("Row", "Item detail", { gap: "44px", alignItems: "flex-start" }, [
        ...(p ? [p] : []),
        n("Stack", "Item info", { flex: "1", gap: "14px" }, [
          t(cat.title, 13, c.mute, { fontWeight: "700", letterSpacing: "0.08em", textTransform: "uppercase" }),
          h1(it.name),
          ...(buy ? [t(it.price, 26, c.ink, { fontWeight: "800" })] : []),
          t(clean(it.desc), 16, c.mute, { lineHeight: "1.65" }),
          ...((it.specs ?? []).length ? [n("Row", "Specs", { gap: "10px", flexWrap: "wrap" }, it.specs!.map((s) => n("Stack", s.label, { gap: "2px", padding: "10px 14px", borderRadius: c.radius, borderWidth: "1px", borderColor: c.line, background: c.card, maxWidth: "100%" }, [t(s.label, 11.5, c.mute, { fontWeight: "700" }), t(s.value, 13.5, c.ink, { fontWeight: "600", whiteSpace: "normal", lineHeight: "1.4" })])))] : []),
          n("Row", "Item actions", { gap: "12px", paddingTop: "8px", flexWrap: "wrap" }, buy ? [
            A(wt("Add to cart", 14, c.accentFg, { height: "50px", lineHeight: "50px", paddingX: "28px", borderRadius: c.radius, background: c.accent, textAlign: "center", fontWeight: "700", whiteSpace: "nowrap" }), { cartAdd: cartSpec(it) }),
            pill("View cart", "cart", "transparent", c.ink, { h: 50, radius: c.radius, weight: "700", px: "28px", line: c.ink }),
          ] : [pill(it.cta || b.hero.cta, "signup", c.accent, c.accentFg, { h: 50, radius: c.radius, weight: "700", px: "28px" }), ...(hasPlans ? [pill("See pricing", "pricing", "transparent", c.ink, { h: 50, radius: c.radius, weight: "700", px: "28px", line: c.ink })] : [])]),
        ]),
      ]),
      ...(rel.length ? [h2("More in " + cat.title), cardGrid(rel)] : []),
    ])]);
  });

  /* ---------------- cart, checkout (LOCKED), auth (LOCKED), done ---------------- */
  const cart = wrap("cart", [col([
    h1("Your cart"),
    A(n("Stack", "Empty", { gap: "12px" }, [t("Your cart is empty.", 15, c.mute), ...(all.length ? [pill("Browse " + (b.home?.productsTitle || "products"), "products", c.accent, c.accentFg, { h: 46, radius: c.radius, weight: "700" })] : [pill("See pricing", "pricing", c.accent, c.accentFg, { h: 46, radius: c.radius, weight: "700" })])]), { showIf: "!cart" }),
    A(n("Stack", "Cart lines", { gap: "10px" }, []), { cartList: "1", cartInk: c.ink, cartLine: c.line, cartAccent: c.ink }),
    A(n("Stack", "Cart footer", { gap: "12px" }, [
      n("Row", "Totals", { justifyContent: "space-between", paddingTop: "10px" }, [t("Subtotal", 16, c.mute), A(wt("0.00", 18, c.ink, { fontWeight: "800" }), { cartTotal: "1" })]),
      n("Row", "Actions", { gap: "12px" }, [pill("Checkout", "checkout", c.accent, c.accentFg, { h: 50, radius: c.radius, weight: "700", px: "30px" }), pill("Keep browsing", all.length ? "products" : "pricing", "transparent", c.ink, { h: 50, radius: c.radius, line: c.ink, weight: "700" })]),
    ]), { showIf: "cart" }),
  ], "14px", "56px 0", "720px")]);
  /** LOCKED: payment. Card fields are display-only inputs. ENABLE PAYMENT HERE: connect the Pay button to a payment provider. */
  const checkout = wrap("checkout", [col([
    h1("Checkout"),
    n("Stack", "LOCKED Payment form (enable payment here)", { gap: "12px", width: "100%" }, [
      field("co-name", "Name on card", "100%", 48, 14.5, c.ink, c.line, c.card, c.radius),
      field("co-email", "Email address", "100%", 48, 14.5, c.ink, c.line, c.card, c.radius),
      field("co-card", "Card number", "100%", 48, 14.5, c.ink, c.line, c.card, c.radius),
      n("Row", "Card row", { gap: "12px", width: "100%" }, [field("co-exp", "MM / YY", "50%", 48, 14.5, c.ink, c.line, c.card, c.radius), field("co-cvc", "CVC", "50%", 48, 14.5, c.ink, c.line, c.card, c.radius)]),
      n("Row", "Totals", { justifyContent: "space-between" }, [t("Total", 16, c.mute), A(wt("0.00", 18, c.ink, { fontWeight: "800" }), { cartTotal: "1" })]),
      A(pill("Pay", "done", c.accent, c.accentFg, { h: 50, radius: c.radius, weight: "700", w: "100%" }), { cartClear: "1" }),
    ]),
  ], "14px", "56px 0", "620px")]);
  const authCard = (view: string, title: string, other: string, otherLabel: string, fieldsList: [string, string][], cta: string) => screen(view, { width: "100%", minHeight: "100%", background: c.bg, fontFamily: font, alignItems: "center" }, [
    n("Stack", `LOCKED ${view === "login" ? "Sign-in" : "Sign-up"} form (enable auth here)`, { width: "420px", marginTop: "90px", padding: "34px", gap: "14px", borderRadius: c.radius, background: c.card, borderWidth: "1px", borderColor: c.line, alignSelf: "center" }, [
      n("Stack", "brand", { gap: "8px", alignItems: "center" }, [A(brandMark(c.ink, 20), { go: "home" }), t(title, 22, c.ink, { fontWeight: "800" })]),
      ...fieldsList.map(([fk, ph]) => field(fk, ph, "100%", 46, 14.5, c.ink, c.line, c.bg, c.radius)),
      pill(cta, "home", c.accent, c.accentFg, { h: 46, radius: c.radius, weight: "700", w: "100%" }),
      lnk(otherLabel, other, c.accentText, 13.5, { fontWeight: "700", textAlign: "center" }),
    ]),
  ]);
  const login = authCard("login", b.auth.login, "signup", b.auth.signup, [["lg-email", "Email address"], ["lg-pass", "Password"]], b.auth.login);
  const signup = authCard("signup", b.auth.signup, "login", b.auth.login, [["su-name", "Name"], ["su-email", "Email address"], ["su-pass", "Password"]], b.auth.signup);
  const done = wrap("done", [n("Stack", "Done", { width: "520px", flex: "none", marginTop: "90px", gap: "14px", alignItems: "center" }, [
    ic("check", 44, c.accentText), t("Thank you.", 32, c.ink, { fontWeight: "800", textAlign: "center", ...AUTO }), pill("Back to home", "home", c.accent, c.accentFg, { h: 46, radius: c.radius, weight: "700" }),
  ])]);
  const dlDone = wrap("dl-done", [n("Stack", "Download started", { width: "560px", flex: "none", marginTop: "90px", gap: "14px", alignItems: "center" }, [
    ic("download", 44, c.accentText), t("Your download is starting.", 30, c.ink, { fontWeight: "800", textAlign: "center", ...AUTO }),
    ...(hasDocs ? [pill(b.docs!.title || "Docs", "docs", c.accent, c.accentFg, { h: 46, radius: c.radius, weight: "700" })] : [pill("Back to home", "home", c.accent, c.accentFg, { h: 46, radius: c.radius, weight: "700" })]),
  ])]);

  /* ---------------- other pages ---------------- */
  const features = hasFeat ? wrap("features", [col([h1(b.home?.featuresTitle || "Features"), ...b.features.map(featRow), pill(b.hero.cta, "signup", c.accent, c.accentFg, { h: 50, radius: c.radius, weight: "700", px: "28px" })], "52px", "52px 0 70px")]) : null;
  const pricing = hasPlans ? wrap("pricing", [col([h1(b.home?.plansTitle || "Pricing"), planRow()], "26px")]) : null;
  const download = hasDl ? wrap("download", [col([
    h1(b.download!.title),
    n("Row", "Platform tabs", { gap: "10px", flexWrap: "wrap" }, b.download!.items.flatMap((d, i) => [
      A(wt(d.platform, 14, c.bg, { ...tabBase, background: c.ink }), { showIf: `dl=${i}` }),
      A(wt(d.platform, 14, c.ink, { ...tabBase, background: "transparent" }), { showIf: `!dl=${i}`, set: `dl=${i}` }),
    ])),
    ...b.download!.items.map((d, i) => A(n("Stack", d.platform + " panel", { width: "100%", padding: "28px", gap: "12px", borderRadius: c.radius, background: c.card, borderWidth: "1px", borderColor: c.line, alignItems: "flex-start" }, [
      t(d.platform, 22, c.ink, { fontWeight: "800" }), t(clean(d.note), 15, c.mute, { lineHeight: "1.6", width: "720px" }), pill(d.cta, "dl-done", c.accent, c.accentFg, { h: 48, radius: c.radius, weight: "700", px: "26px" }),
    ]), { showIf: `dl=${i}` })),
  ])]) : null;
  const contact = hasContact ? wrap("contact", [col([
    h1(b.contact!.title), ...(b.contact!.body ? [t(clean(b.contact!.body), 16, c.mute, { lineHeight: "1.6" })] : []),
    field("ct-name", "Name", "100%", 48, 14.5, c.ink, c.line, c.card, c.radius), field("ct-email", "Work email", "100%", 48, 14.5, c.ink, c.line, c.card, c.radius), field("ct-msg", "Message", "100%", 48, 14.5, c.ink, c.line, c.card, c.radius),
    pill(b.contact!.submit, "done", c.accent, c.accentFg, { h: 50, radius: c.radius, weight: "700", w: "100%" }),
  ], "14px", "56px 0", "620px")]) : null;
  const about = wrap("about", [col([h1(b.about.title), t(clean(b.about.body), 17, c.mute, { lineHeight: "1.7", width: "760px" }), pill(b.hero.cta, "signup", c.accent, c.accentFg, { h: 48, radius: c.radius, weight: "700", px: "26px" })], "16px", "60px 0", "760px")]);
  const home = screen("home", { width: "100%", minHeight: "100%", background: c.bg, fontFamily: font }, [topbar("home"), n("Stack", "Home body", { flex: "1", width: "100%", alignItems: "center" }, [homeHero, ...homeSections]), footerFor("home")]);

  const views = [home, ...(features ? [features] : []), ...(productsScreen ? [productsScreen] : []), ...itemScreens, ...(pricing ? [pricing] : []), ...(docsScreen ? [docsScreen] : []), ...(projectsScreen ? [projectsScreen] : []), ...projDetails, ...(download ? [download, dlDone] : []), ...(contact ? [contact] : []), about, cart, checkout, login, signup, done];
  const root = page(b.name, c.bg, "column", views, font, "home");
  root.props.init = "cat=0;doc=0;dl=0";
  return root;
}

export function validateDevBrand(b: DevBrand): string[] {
  const errs: string[] = [];
  (b.categories ?? []).forEach((k) => { if ((k.items ?? []).length < 4) errs.push(`department "${k.title}" has fewer than 4 items`); });
  const vis = JSON.stringify({ ...b, note: undefined, assets: undefined });
  if (/\bapprox|unverified|placeholder/i.test(vis)) errs.push("hedging wording in visible data");
  if (/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(vis)) errs.push("emoji in data");
  return errs;
}
export const build = devSite;
