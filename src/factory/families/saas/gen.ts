import type { ForgeNode } from "../../../lib/ast/types";
import { n, wt, ic, A, AUTO, pill, lnk, screen, page, field, SANS, SERIF, MONO } from "../../../lib/ast/templates/kit2";
import { gridSpec } from "../../grid";
import { normTheme } from "../../food-sections";
import type { SaasBrand, SaasItem, SaasPlan, SaasFeature } from "./schema";

/**
 * SaaS generator. Every visible string comes from the brand JSON (the brand's own site).
 * The generator writes only neutral interface labels (Back, Sign in, form field names).
 * LOCKED: sign in (enable="auth") and any payment (enable="payment"). Nothing else is faked.
 */
const FONTS: Record<string, string> = { sans: SANS, serif: SERIF, mono: MONO, grotesk: "'Helvetica Neue', Helvetica, Arial, sans-serif" };
const W = "1160px";
/** Hedging or placeholder wording never reaches the page. */
const clean = (d?: string) => (!d || /verified|approx|typical|estimate|placeholder|generic|lorem|demo|sample|\bmock\b|unverified/i.test(d) ? "" : d);
const safeId = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 24);

export function saasSite(b: SaasBrand, strip = false): ForgeNode {
  const c = normTheme(b.theme);
  const font = c.fontFamily ?? FONTS[c.font] ?? SANS;
  const img = (u?: string) => (strip ? undefined : u);
  const up = (extra: Record<string, string> = {}) => ({ textTransform: c.caps ? "uppercase" : "none", ...extra });
  const T = (s: string, size: number, color: string, extra: Record<string, string> = {}) => wt(s, size, color, { fontFamily: font, ...extra });
  const H = (s: string, size: number, color = c.ink, extra: Record<string, string> = {}) => T(s, size, color, { fontWeight: c.headWeight ?? "700", ...(c.headFont ? { fontFamily: c.headFont } : {}), letterSpacing: "-0.02em", lineHeight: "1.15", ...up(), ...extra });

  const hasRes = (b.resources ?? []).length > 0;
  const hasLib = (b.categories ?? []).some((d) => d.items.length > 0);
  const hasFaq = (b.faq ?? []).length > 0;
  const hasPlans = (b.plans ?? []).length > 0;
  const hasFeat = (b.features ?? []).length > 0;
  const hasApp = !!b.app && b.app.screens.filter((x) => x.image).length >= 3;
  const hasContact = !!b.contact;
  const live = new Set<string>(["home", "about"]);
  if (hasContact) live.add("contact");
  if (hasApp) live.add("app");
  if (hasFeat) live.add("product"); if (hasPlans) live.add("pricing"); if (hasLib) live.add("templates"); if (hasRes) live.add("resources");
  const links = (b.nav ?? []).filter((l) => live.has(l.go));
  const all: SaasItem[] = b.categories.flatMap((d) => d.items);
  const idx = (it: SaasItem) => all.indexOf(it);
  const deptOf = (it: SaasItem) => b.categories.find((d) => d.items.includes(it))!;
  const L = b.library;
  const hasPrice = b.plans.some((p) => p.price);
  const yearly = !!b.billing && b.plans.some((p) => p.priceYearly);

  const photo = (u: string | undefined, h: number, name: string, bg = c.card) => {
    const s = img(u);
    return s ? n("Image", name + " image", { width: "100%", height: `${h}px`, objectFit: "contain", borderRadius: c.radius, background: bg, borderWidth: "0px" }, [], { src: s, alt: name }) : null;
  };
  const mono = (name: string, size: number) => n("Box", name + " mark", { width: `${size}px`, height: `${size}px`, flex: "none", borderRadius: c.radius, background: c.accent, alignItems: "center", justifyContent: "center", display: "flex" }, [wt(name.slice(0, 1).toUpperCase(), size * 0.5, c.accentFg, { fontWeight: "800", ...AUTO, textAlign: "center" })]);
  const btn = (label: string, go: string, o: { solid?: boolean; h?: number; w?: string; bg?: string; fg?: string; set?: string } = {}) => {
    const solid = o.solid ?? true;
    const p = pill(label, go, solid ? (o.bg ?? c.accent) : "transparent", solid ? (o.fg ?? c.accentFg) : (o.fg ?? c.ink), { h: o.h ?? 46, radius: c.btnRadius ?? c.radius, weight: "700", line: solid ? undefined : (o.fg ?? c.ink), w: o.w, px: "24px" });
    if (o.set) p.props.set = o.set;
    return p;
  };

  /* ---------------- chrome */
  const logoNode = img(b.logo.image)
    ? n("Image", b.name + " logo", { height: "30px", width: "auto", maxWidth: "150px", objectFit: "contain", background: "transparent", borderWidth: "0px", borderRadius: "0px" }, [], { src: b.logo.image!, alt: b.name })
    : T(b.logo.text, 22, c.navInk, { fontWeight: "800", letterSpacing: "-0.02em" });
  const ch = b.chrome ?? {};
  const linkRow = n("Row", "Links", { gap: "24px", marginLeft: ch.centerLogo ? "0px" : "16px", ...(ch.centerLogo ? { flex: "1" } : {}) }, links.filter((l) => l.go !== "home").map((l) => lnk(l.label, l.go, c.navInk, 14.5, { fontFamily: font, fontWeight: "600" })));
  const rightRow = n("Row", "Right", { ...(ch.centerLogo ? { flex: "1", justifyContent: "flex-end" } : { marginLeft: "auto" }), gap: "12px", alignItems: "center" }, [
    lnk("Sign in", "signin", c.navInk, 14.5, { fontFamily: font, fontWeight: "600" }),
    ...(L && hasLib ? [A(n("Row", "Workspace link", { gap: "6px", alignItems: "center" }, [A(wt("Your " + L.label.toLowerCase(), 14, c.navInk, { fontFamily: font, fontWeight: "600" }), { go: "added" }), A(wt("0", 12, c.accentFg, { paddingX: "8px", height: "22px", lineHeight: "22px", borderRadius: "999px", background: c.accent, fontWeight: "700" }), { cartCount: "1" })]), { showIf: "cart" })] : []),
    ...(ch.secondary && live.has(ch.secondary.go) ? [pill(ch.secondary.label, ch.secondary.go, c.card, c.ink, { h: 40, size: 14, radius: c.btnRadius ?? c.radius, weight: "700" })] : []),
    pill(ch.primary ?? b.signup.cta, "signup", c.accent, c.accentFg, { h: 40, size: 14, radius: c.btnRadius ?? c.radius, weight: "700" }),
  ]);
  const navBar = n("Row", "Navigation", { width: "100%", height: "68px", flex: "none", paddingX: "40px", alignItems: "center", gap: "28px", background: c.navBg, borderBottomWidth: "1px", borderColor: c.line }, ch.centerLogo ? [linkRow, A(logoNode, { go: "home" }), rightRow] : [A(logoNode, { go: "home" }), linkRow, rightRow]);
  const an = ch.announce && live.has(ch.announce.go) ? ch.announce : undefined;
  const nav = an ? n("Stack", "Header", { width: "100%", flex: "none" }, [
    n("Row", "Announcement", { width: "100%", height: "40px", flex: "none", alignItems: "center", justifyContent: "center", gap: "10px", background: c.ink }, [
      ...(an.tag ? [T(an.tag, 12, c.ink, { fontWeight: "700", paddingX: "8px", height: "20px", lineHeight: "20px", borderRadius: "999px", background: c.bg })] : []),
      T(an.text, 13.5, c.bg, { fontWeight: "500" }),
      lnk(an.cta, an.go, c.bg, 13.5, { fontWeight: "700", fontFamily: font }),
    ]),
    navBar,
  ]) : navBar;
  const darkPage = (() => { const h = c.bg.replace("#", ""); const v = h.length === 3 ? h.split("").map((x: string) => x + x).join("") : h; const r = parseInt(v.slice(0, 2), 16), gg = parseInt(v.slice(2, 4), 16), bl = parseInt(v.slice(4, 6), 16); return (0.299 * r + 0.587 * gg + 0.114 * bl) < 90; })();
  const footFg = darkPage || b.theme.footBg ? c.ink : c.bg;
  const foot = n("Row", "Footer", { width: "100%", flex: "none", padding: "28px 40px", marginTop: "auto", background: b.theme.footBg ?? (darkPage ? c.card : c.ink), alignItems: "center", gap: "24px", flexWrap: "wrap" }, [
    wt(b.logo.text, 16, footFg, { fontFamily: font, fontWeight: "800" }),
    ...links.filter((l) => l.go !== "home").map((l) => A(wt(l.label, 13, footFg, { opacity: "0.75" }), { go: l.go })),
    A(wt("Sign in", 13, footFg, { opacity: "0.75" }), { go: "signin" }),
  ]);

  /* ---------------- reusable blocks */
  const secHead = (title: string, sub?: string, ctaLabel?: string, ctaGo?: string) =>
    n("Row", "Section head", { width: "100%", alignItems: "flex-end", justifyContent: "space-between", gap: "20px" }, [
      n("Stack", "Head text", { gap: "8px", flex: "1" }, [H(title, 32), ...(sub ? [T(clean(sub), 16, c.mute, { lineHeight: "1.55", maxWidth: "720px" })] : [])]),
      ...(ctaLabel && ctaGo ? [lnk(ctaLabel, ctaGo, c.accentText, 14.5, { fontWeight: "700", fontFamily: font })] : []),
    ]);
  const band = (name: string, kids: ForgeNode[], bg = "transparent") => n("Stack", name, { width: "100%", background: bg, alignItems: "center", flex: "none" }, [n("Stack", name + " inner", { width: W, padding: "56px 0", gap: "24px" }, kids)]);

  const featureCard = (f: SaasFeature, w: number, grow: boolean) => n("Stack", f.title, { width: w + "px", flex: grow ? "auto" : "none", gap: "10px", padding: "20px", borderRadius: c.radius, borderWidth: "1px", borderColor: c.line, background: c.card }, [
    ...(photo(f.image, 150, f.title, c.bg) ? [photo(f.image, 150, f.title, c.bg)!] : []),
    T(f.title, 17, c.ink, { fontWeight: "700" }),
    T(clean(f.body), 14, c.mute, { lineHeight: "1.55" }),
  ]);
  const featureGrid = (list: typeof b.features) => { const g = gridSpec(list.length, { max: 3, prefer: [3, 4], W: 1160 }); return n("Row", "Feature cards", { gap: "16px", flexWrap: "wrap", alignItems: "stretch", width: "100%" }, list.map((f) => featureCard(f, g.w, g.flex === "auto"))); };

  const planCard = (p: SaasPlan, i: number) => {
    const priceNode = (txt: string, show?: string) => A(n("Row", "price " + p.name, { alignItems: "flex-end", gap: "6px", height: "48px", flex: "none" }, [H(txt, /\d/.test(txt) && txt.length < 9 ? 34 : 22, c.ink, { textTransform: "none", whiteSpace: "nowrap" }), ...(p.per && txt ? [T(p.per, 13, c.mute, { paddingBottom: "6px" })] : [])]), show ? { showIf: show } : {});
    const priceRow = !p.price ? [n("Row", "price " + p.name, { alignItems: "flex-end", height: "48px", flex: "none" }, p.per ? [H(p.per, 22, c.ink, { textTransform: "none" })] : [])] : yearly && p.priceYearly ? [priceNode(p.price, "!bill=y"), priceNode(p.priceYearly, "bill=y")] : [priceNode(p.price)];
    const hot = !!p.badge;
    return n("Stack", p.name + " plan", { flex: "1", minWidth: "200px", padding: hot ? "25px 23px" : "26px 24px", gap: "12px", borderRadius: c.radius, borderWidth: hot ? "2px" : "1px", borderColor: hot ? c.accent : c.line, background: c.card }, [
      n("Row", "plan head", { alignItems: "center", gap: "10px", height: Math.max(...b.plans.filter((_, k) => Math.floor(k / 4) === Math.floor(i / 4)).map((q) => q.name.length + (q.badge ? 10 : 0))) > 22 ? "58px" : "30px", flex: "none" }, [T(p.name, 19, c.ink, { fontWeight: "700" }), ...(hot ? [T(p.badge!, 11.5, c.accentFg, { paddingX: "10px", height: "22px", lineHeight: "22px", borderRadius: "999px", background: c.accent, fontWeight: "700" })] : [])]),
      ...priceRow,
      T(clean(p.blurb), 13.5, c.mute, { lineHeight: "1.5", minHeight: `${Math.max(60, Math.ceil(Math.max(...b.plans.filter((_, k) => Math.floor(k / 4) === Math.floor(i / 4)).map((q) => clean(q.blurb).length)) / 27) * 21)}px` }),
      btn(p.cta, "signup", { solid: hot, h: 46, w: "100%", set: `plan=${i}` }),
      n("Stack", "features", { gap: "8px", paddingTop: "6px" }, p.feats.map((f) => n("Row", f, { gap: "8px", alignItems: "flex-start" }, [ic("check", 14, c.accentText), T(f, 13.5, c.ink, { flex: "1", lineHeight: "1.45" })]))),
    ]);
  };
  const billingToggle = () => !yearly ? n("Box", "none", { height: "0px", flex: "none" }) : n("Row", "Billing toggle", { gap: "8px", alignItems: "center" }, [
    A(T(b.billing!.monthly, 14, c.accentFg, { height: "38px", lineHeight: "38px", paddingX: "18px", borderRadius: "999px", background: c.ink, fontWeight: "700" }), { showIf: "!bill=y" }),
    A(T(b.billing!.monthly, 14, c.ink, { height: "38px", lineHeight: "36px", paddingX: "18px", borderRadius: "999px", borderWidth: "1px", borderColor: c.line, fontWeight: "600" }), { showIf: "bill=y", set: "bill=m" }),
    A(T(b.billing!.yearly, 14, c.accentFg, { height: "38px", lineHeight: "38px", paddingX: "18px", borderRadius: "999px", background: c.ink, fontWeight: "700" }), { showIf: "bill=y" }),
    A(T(b.billing!.yearly, 14, c.ink, { height: "38px", lineHeight: "36px", paddingX: "18px", borderRadius: "999px", borderWidth: "1px", borderColor: c.line, fontWeight: "600" }), { showIf: "!bill=y", set: "bill=y" }),
  ]);
  const plansRow = () => n("Row", "Plans", { gap: "16px", alignItems: "stretch", width: "100%", flexWrap: "wrap" }, b.plans.map(planCard));

  const itemCard = (it: SaasItem, w: number, grow: boolean) => n("Stack", it.name, { width: w + "px", flex: grow ? "auto" : "none", gap: "8px", padding: "12px", borderRadius: c.radius, borderWidth: "1px", borderColor: c.line, background: c.card }, [
    ...(photo(it.image, 150, it.name, c.bg) ? [A(photo(it.image, 150, it.name, c.bg)!, { go: `item-${idx(it)}` })] : []),
    A(T(it.name, 15, c.ink, { fontWeight: "700", lineHeight: "1.3" }), { go: `item-${idx(it)}` }),
    T(clean(it.desc), 12.5, c.mute, { lineHeight: "1.45", minHeight: "36px" }),
    n("Box", "spacer", { flex: "1" }),
    n("Row", "card actions", { gap: "8px", alignItems: "center" }, [
      pill("View", `item-${idx(it)}`, "transparent", c.ink, { h: 36, size: 13, radius: c.radius, weight: "700", line: c.line, px: "14px" }),
      A(wt(L.useLabel, 13, c.accentFg, { height: "36px", lineHeight: "36px", paddingX: "14px", borderRadius: c.radius, background: c.accent, textAlign: "center", fontWeight: "700", whiteSpace: "nowrap", flex: "1" }), { cartAdd: `${it.name}|${it.price ?? ""}|${img(it.image) ?? ""}` }),
    ]),
  ]);
  const deptGrid = (items: SaasItem[]) => { const g = gridSpec(items.length); return n("Row", "items", { gap: "16px", flexWrap: "wrap", alignItems: "stretch", width: "100%" }, items.map((it) => itemCard(it, g.w, g.flex === "auto"))); };

  const resCard = (r: typeof b.resources[number], w: number, grow: boolean) => n("Stack", r.title, { width: w + "px", flex: grow ? "auto" : "none", gap: "8px", padding: "14px", borderRadius: c.radius, borderWidth: "1px", borderColor: c.line, background: c.card }, [
    ...(photo(r.image, 160, r.title, c.bg) ? [photo(r.image, 160, r.title, c.bg)!] : []),
    ...(r.kind ? [T(r.kind, 12, c.mute, { fontWeight: "700", ...up({ letterSpacing: "0.08em" }) })] : []),
    T(r.title, 16, c.ink, { fontWeight: "700", lineHeight: "1.3" }),
    T(clean(r.body), 13.5, c.mute, { lineHeight: "1.5" }),
  ]);
  const resGrid = (list: typeof b.resources) => { const g = gridSpec(list.length, { max: 3, prefer: [3, 4] }); return n("Row", "Resource cards", { gap: "16px", flexWrap: "wrap", alignItems: "stretch", width: "100%" }, list.map((r) => resCard(r, g.w, g.flex === "auto"))); };

  const faqList = () => n("Stack", "FAQ", { gap: "10px", width: "100%", maxWidth: "820px" }, b.faq.map((f, i) => n("Stack", f.q, { gap: "8px", padding: "16px 20px", borderRadius: c.radius, borderWidth: "1px", borderColor: c.line, background: c.card }, [
    A(n("Row", "q", { justifyContent: "space-between", alignItems: "center", gap: "12px" }, [T(f.q, 15.5, c.ink, { fontWeight: "700", flex: "1" }), ic("chevron-down", 16, c.mute)]), { toggle: "faq" + i }),
    A(T(clean(f.a), 14.5, c.mute, { lineHeight: "1.6" }), { showIf: "faq" + i }),
  ])));

  const ctaBand = () => n("Stack", "CTA band", { width: "100%", flex: "none", alignItems: "center", background: c.heroBg, padding: "64px 0", gap: "18px" }, [
    H(b.closing?.title ?? b.hero.headline, 34, c.heroInk, { textAlign: "center", maxWidth: "800px", ...AUTO }),
    n("Row", "cta row", { gap: "12px", ...AUTO }, [btn(b.signup.cta, "signup", { bg: c.accent, fg: c.accentFg }), ...(b.hero.cta2 ? [btn(b.hero.cta2, hasFeat ? "product" : "about", { solid: false, fg: c.heroInk })] : [])]),
  ]);

  /* ---------------- home */
  const heroImg = img(b.hero.image) ? n("Image", "Hero image", { width: "560px", height: "390px", flex: "none", objectFit: "contain", background: "transparent", borderWidth: "0px", borderRadius: c.radius }, [], { src: img(b.hero.image)!, alt: b.name }) : null;
  const heroText = (center: boolean, ink: string, mute: string) => n("Stack", "Hero text", { gap: "18px", flex: "1", ...(center ? { alignItems: "center", maxWidth: "820px" } : {}) }, [
    H(b.hero.headline, center ? 56 : 48, ink, { ...(center ? { textAlign: "center" } : {}), lineHeight: "1.08" }),
    T(clean(b.hero.sub), 18, mute, { lineHeight: "1.55", ...(center ? { textAlign: "center" } : {}) }),
    n("Row", "Hero actions", { gap: "12px", paddingTop: "6px", flexWrap: "wrap" }, [btn(b.hero.cta, "signup", { h: 52 }), ...(b.hero.cta2 ? [btn(b.hero.cta2, hasFeat ? "product" : "about", { solid: false, h: 52, fg: ink })] : [])]),
  ]);
  const dark = c.variant === "dark";
  const centered = c.variant === "center" || !heroImg;
  const tint = dark || c.variant === "center";
  const heroBg = tint ? c.heroBg : c.bg;
  const heroInk = tint ? c.heroInk : c.ink;
  const heroMute = tint ? c.heroInk : c.mute;
  const hero = n("Stack", "Hero", { width: "100%", flex: "none", background: heroBg, alignItems: "center" }, [
    centered
      ? n("Stack", "Hero inner", { width: W, padding: "80px 0 64px", gap: "36px", alignItems: "center" }, [heroText(true, heroInk, heroMute), ...(heroImg ? [heroImg] : [])])
      : n("Row", "Hero inner", { width: W, padding: "64px 0", gap: "48px", alignItems: "center" }, [heroText(false, heroInk, heroMute), ...(heroImg ? [heroImg] : [])]),
  ]);
  const order = (b.sections && b.sections.length ? b.sections : ["features", "plans", "library", "resources", "faq", "cta"]);
  const homeBands: ForgeNode[] = [hero];
  order.forEach((s, k) => {
    const alt = k % 2 === 1 ? c.card : "transparent";
    if (s === "features" && hasFeat) homeBands.push(band("Features", [secHead(b.features.length ? (b.homeTitles?.features ?? "What you can do") : "", undefined, "See the product", "product"), featureGrid(b.features.slice(0, 6))], alt));
    if (s === "plans" && hasPlans) homeBands.push(band("Plans", [secHead("Plans", undefined, "Compare plans", "pricing"), billingToggle(), plansRow()], alt));
    if (s === "library" && hasLib) homeBands.push(band("Library", [secHead(L.label, L.intro, "Browse all", "templates"), deptGrid(b.categories[0].items.slice(0, 4))], alt));
    if (s === "resources" && hasRes) homeBands.push(band("Resources", [secHead(b.homeTitles?.resources ?? "Resources", undefined, "More", "resources"), resGrid(b.resources.slice(0, 3))], alt));
    if (s === "statement" && b.statement) homeBands.push(band("Statement", [n("Stack", "Statement text", { width: "100%", alignItems: "center", gap: "10px" }, [H(b.statement.title, 30, c.ink, { textAlign: "center" }), ...(b.statement.body ? [T(clean(b.statement.body), 16, c.mute, { textAlign: "center", maxWidth: "720px", lineHeight: "1.55" })] : [])])], alt));
    if (s === "faq" && hasFaq) homeBands.push(band("FAQ", [secHead("FAQ"), faqList()], alt));
    if (s === "cta") homeBands.push(ctaBand());
  });
  const home = screen("home", { width: "100%" }, homeBands);

  /* ---------------- product page */
  const product = screen("product", { width: "100%" }, [
    band("Product head", [H(links.find((l) => l.go === "product")?.label ?? "Product", 44), T(clean(b.blurb), 18, c.mute, { lineHeight: "1.55", maxWidth: "760px" })]),
    ...b.features.map((f, i) => band(f.title + " row", [n("Row", f.title, { gap: "48px", alignItems: "center", flexDirection: i % 2 ? "row-reverse" : "row" }, [
      n("Stack", "text", { flex: "1", gap: "12px" }, [H(f.title, 28), T(clean(f.body), 16, c.mute, { lineHeight: "1.6" }), btn(b.signup.cta, "signup", { w: "220px" })]),
      ...(photo(f.image, 320, f.title, c.card) ? [n("Box", "visual", { width: "540px", flex: "none" }, [photo(f.image, 320, f.title, c.card)!])] : []),
    ])], i % 2 ? c.card : "transparent")),
    ctaBand(),
  ]);

  /* ---------------- pricing */
  const pricing = screen("pricing", { width: "100%" }, [
    band("Pricing", [H("Plans", 44), billingToggle(), plansRow(), ...(hasFaq ? [secHead("FAQ"), faqList()] : [])]),
    ctaBand(),
  ]);

  /* ---------------- library (templates) */
  const tabBase = { height: "38px", lineHeight: "36px", paddingX: "18px", borderRadius: "999px", borderWidth: "1px", borderColor: c.ink, fontWeight: "600" };
  const tabs = n("Row", "Category tabs", { gap: "10px", flexWrap: "wrap", width: "100%" }, b.categories.flatMap((d, i) => [
    A(wt(d.title, 14, c.bg, { ...tabBase, background: c.ink }), { showIf: `cat=${i}` }),
    A(wt(d.title, 14, c.ink, { ...tabBase, background: "transparent" }), { showIf: `!cat=${i}`, set: `cat=${i}` }),
  ]));
  const templates = screen("templates", { ...AUTO, width: W, padding: "46px 0 60px", gap: "22px" }, [
    H(L.label, 42),
    ...(L.intro ? [T(clean(L.intro), 16, c.mute, { lineHeight: "1.55", maxWidth: "760px" })] : []),
    tabs,
    ...b.categories.map((d, i) => A(n("Stack", d.title + " section", { gap: "16px", width: "100%" }, [
      T(d.title, 22, c.ink, { fontWeight: "700", paddingBottom: "6px", borderBottomWidth: "2px", borderColor: c.accent, width: "100%" }),
      deptGrid(d.items),
    ]), { showIf: `cat=${i}` })),
    n("Row", "Workspace bar", { gap: "14px", alignItems: "center" }, [pill("Review your " + L.label.toLowerCase(), "added", c.ink, c.bg, { h: 46, radius: c.radius, weight: "700" }), A(n("Row", "count", { gap: "6px" }, [A(wt("0", 14, c.mute, { fontWeight: "700" }), { cartCount: "1" }), wt("added", 14, c.mute)]), { showIf: "cart" })]),
  ]);
  const details = all.map((it, i) => {
    const d = deptOf(it); const related = d.items.filter((x) => x !== it).slice(0, 4);
    return screen(`item-${i}`, { ...AUTO, width: W, padding: "40px 0 60px", gap: "24px" }, [
      lnk("\u2190 " + L.label, "templates", c.mute, 14, { fontWeight: "600" }),
      n("Row", "Item detail", { gap: "40px", alignItems: "flex-start" }, [
        ...(photo(it.image, 400, it.name, c.card) ? [n("Box", "Item photo", { width: "520px", flex: "none" }, [photo(it.image, 400, it.name, c.card)!])] : []),
        n("Stack", "Item info", { flex: "1", gap: "14px" }, [
          T(d.title, 13, c.mute, { fontWeight: "700", ...up({ letterSpacing: "0.1em" }) }),
          H(it.name, 36),
          ...(it.price ? [T(it.price, 24, c.ink, { fontWeight: "700" })] : []),
          T(clean(it.desc), 16, c.mute, { lineHeight: "1.6" }),
          n("Row", "Item actions", { gap: "12px", paddingTop: "8px", flexWrap: "wrap" }, [
            A(wt(L.useLabel, 14, c.accentFg, { height: "50px", lineHeight: "50px", paddingX: "28px", borderRadius: c.radius, background: c.accent, textAlign: "center", fontWeight: "700", whiteSpace: "nowrap" }), { cartAdd: `${it.name}|${it.price ?? ""}|${img(it.image) ?? ""}` }),
            pill("Your " + L.label.toLowerCase(), "added", "transparent", c.ink, { h: 50, radius: c.radius, weight: "700", px: "28px", line: c.ink }),
          ]),
        ]),
      ]),
      ...(related.length ? [T("More in " + d.title, 22, c.ink, { fontWeight: "700", paddingTop: "10px" }), n("Row", "Related", { gap: "16px", flexWrap: "wrap", alignItems: "stretch" }, related.map((x) => itemCard(x, 270, false)))] : []),
    ]);
  });

  /* ---------------- workspace (the added items) */
  const workspace = screen("added", { ...AUTO, width: "760px", padding: "56px 0", gap: "14px" }, [
    H("Your " + L.label.toLowerCase(), 36),
    A(n("Stack", "Empty", { gap: "12px" }, [T("Nothing here yet.", 15, c.mute), btn("Browse " + L.label.toLowerCase(), "templates")]), { showIf: "!cart" }),
    A(n("Stack", "Lines", { gap: "10px" }, []), { cartList: "1", cartInk: c.ink, cartLine: c.line, cartAccent: c.ink }),
    A(n("Row", "Actions", { gap: "12px", paddingTop: "8px" }, [btn(b.signup.cta, "signup", { h: 50 }), btn("Add more", "templates", { solid: false, h: 50 })]), { showIf: "cart" }),
  ]);

  /* ---------------- resources */
  const resources = screen("resources", { ...AUTO, width: W, padding: "46px 0 60px", gap: "22px" }, [H("Resources", 42), ...(hasRes ? [resGrid(b.resources)] : [])]);

  /* ---------------- about, contact */
  const about = screen("about", { ...AUTO, width: "780px", padding: "60px 0", gap: "16px" }, [
    H(b.about.title, 40), T(clean(b.about.body), 17, c.mute, { lineHeight: "1.7" }),
    n("Row", "about actions", { gap: "12px" }, [btn(b.signup.cta, "signup"), ...(hasContact ? [btn(b.contact!.cta, "contact", { solid: false })] : [])]),
  ]);
  const sent = (k: string) => A(T("Sent.", 14, c.accentText, { fontWeight: "700" }), { showIf: k });
  const contact = !hasContact ? null : screen("contact", { ...AUTO, width: "620px", padding: "56px 0", gap: "14px" }, [
    H(b.contact!.title, 36), T(clean(b.contact!.body), 16, c.mute, { lineHeight: "1.6" }),
    field("ct-name", "Full name", "100%", 48, 14.5, c.ink, c.line, c.card, c.radius),
    field("ct-email", "Work email", "100%", 48, 14.5, c.ink, c.line, c.card, c.radius),
    field("ct-co", "Company", "100%", 48, 14.5, c.ink, c.line, c.card, c.radius),
    field("ct-msg", "How can we help?", "100%", 96, 14.5, c.ink, c.line, c.card, c.radius),
    A(pill(b.contact!.cta, "done", c.accent, c.accentFg, { h: 50, radius: c.radius, weight: "700", w: "100%" }), { set: "from=contact" }),
  ]);

  /* ---------------- signup */
  const planChips = b.plans.flatMap((p, i) => [
    A(wt(p.name, 13.5, c.accentFg, { height: "40px", lineHeight: "40px", paddingX: "18px", borderRadius: c.radius, background: c.ink, fontWeight: "700" }), { showIf: `plan=${i}` }),
    A(wt(p.name, 13.5, c.ink, { height: "40px", lineHeight: "38px", paddingX: "18px", borderRadius: c.radius, borderWidth: "1px", borderColor: c.line, background: c.card }), { showIf: `!plan=${i}`, set: `plan=${i}` }),
  ]);
  const signup = screen("signup", { ...AUTO, width: "560px", padding: "56px 0", gap: "14px" }, [
    H(b.signup.title, 36),
    ...(hasPlans ? [T("Plan", 13, c.mute, { fontWeight: "700" }), n("Row", "Plan chips", { gap: "10px", flexWrap: "wrap" }, planChips)] : []),
    field("su-name", "Full name", "100%", 48, 14.5, c.ink, c.line, c.card, c.radius),
    field("su-email", "Work email", "100%", 48, 14.5, c.ink, c.line, c.card, c.radius),
    field("su-co", "Company or team name", "100%", 48, 14.5, c.ink, c.line, c.card, c.radius),
    A(n("Stack", "Chosen", { gap: "6px" }, [T("Added to your " + L.label.toLowerCase(), 13, c.mute, { fontWeight: "700" }), A(n("Stack", "Chosen lines", { gap: "6px" }, []), { cartList: "1", cartInk: c.ink, cartLine: c.line, cartAccent: c.ink })]), { showIf: "cart" }),
    n("Stack", "LOCKED payment", { gap: "6px", padding: "16px", borderRadius: c.radius, borderWidth: "2px", borderColor: c.mute, background: c.card, width: "100%" }, [
      n("Row", "lock head", { gap: "8px", alignItems: "center" }, [ic("lock", 15, c.mute), T("Payment is locked", 14, c.ink, { fontWeight: "700" })]),
      T("Enable here: connect a payment provider to bill a paid plan.", 12.5, c.mute),
    ]),
    A(pill(b.signup.cta, "done", c.accent, c.accentFg, { h: 52, radius: c.radius, weight: "700", w: "100%" }), { cartClear: "1", set: "from=signup" }),
    n("Row", "alt", { gap: "6px" }, [T("Have an account?", 13.5, c.mute), lnk("Sign in", "signin", c.accentText, 13.5, { fontWeight: "700" })]),
  ]);
  const signin = screen("signin", { ...AUTO, width: "440px", padding: "70px 0", gap: "14px" }, [
    H("Sign in", 34),
    field("si-email", "Email", "100%", 48, 14.5, c.ink, c.line, c.card, c.radius),
    field("si-pass", "Password", "100%", 48, 14.5, c.ink, c.line, c.card, c.radius),
    A(wt("Sign in", 14.5, c.accentFg, { height: "46px", lineHeight: "46px", borderRadius: c.radius, background: c.accent, textAlign: "center", fontWeight: "700" }), { toggle: "locksign" }),
    A(n("Stack", "LOCKED sign-in", { gap: "6px", padding: "16px", borderRadius: c.radius, borderWidth: "2px", borderColor: c.mute, background: c.card }, [
      n("Row", "lock head", { gap: "8px", alignItems: "center" }, [ic("lock", 15, c.mute), T("Sign-in is locked", 14, c.ink, { fontWeight: "700" })]),
      T("Enable here: connect an auth provider to sign people in.", 12.5, c.mute),
    ]), { showIf: "locksign", enable: "auth" }),
    n("Row", "alt", { gap: "6px" }, [T("New here?", 13.5, c.mute), lnk(b.signup.cta, "signup", c.accentText, 13.5, { fontWeight: "700" })]),
  ]);
  const done = screen("done", { ...AUTO, width: "520px", marginTop: "100px", gap: "14px", alignItems: "center" }, [
    wt("\u2713", 64, c.accent, { ...AUTO }),
    A(H(b.signup.title, 30, c.ink, { textAlign: "center", ...AUTO }), { showIf: "from=signup" }),
    ...(hasContact ? [A(H(b.contact!.title, 30, c.ink, { textAlign: "center", ...AUTO }), { showIf: "from=contact" })] : []),
    pill("Back to home", "home", c.accent, c.accentFg, { h: 46, radius: c.radius, weight: "700" }),
  ]);


  /* ---------------- in-app viewer: the brand's own product screens, sidebar + canvas, every item switches the screen */
  const appScreens = hasApp ? b.app!.screens.filter((x) => x.image) : [];
  const app = !hasApp ? null : screen("app", { width: "100%", flex: "1" }, [
    n("Row", "App shell", { width: "100%", flex: "1", minHeight: "640px", background: c.card }, [
      n("Stack", "App sidebar", { width: "260px", flex: "none", padding: "20px 12px", gap: "4px", background: c.bg, borderRightWidth: "1px", borderColor: c.line }, [
        n("Row", "App brand", { gap: "10px", alignItems: "center", padding: "4px 10px 14px" }, [mono(b.name, 26), T(b.app!.label, 14, c.ink, { fontWeight: "700" })]),
        ...appScreens.flatMap((sc, i) => [
          A(n("Row", sc.name + " active", { gap: "10px", alignItems: "center", paddingX: "12px", height: "38px", borderRadius: c.radius, background: c.line }, [ic("layout", 15, c.ink), T(sc.name, 13.5, c.ink, { fontWeight: "700" })]), { showIf: `scr=${i}` }),
          A(n("Row", sc.name, { gap: "10px", alignItems: "center", paddingX: "12px", height: "38px", borderRadius: c.radius }, [ic("layout", 15, c.mute), T(sc.name, 13.5, c.mute)]), { showIf: `!scr=${i}`, set: `scr=${i}` }),
        ]),
        n("Box", "spacer", { flex: "1" }),
        pill(b.signup.cta, "signup", c.accent, c.accentFg, { h: 40, size: 13.5, radius: c.radius, weight: "700", w: "100%" }),
      ]),
      n("Stack", "App canvas", { flex: "1", padding: "28px 36px", gap: "16px" }, appScreens.map((sc, i) => A(n("Stack", sc.name + " screen", { gap: "14px", width: "100%" }, [
        n("Row", "screen head", { justifyContent: "space-between", alignItems: "center", gap: "16px" }, [
          n("Stack", "screen title", { gap: "4px", flex: "1" }, [H(sc.name, 26), ...(sc.desc ? [T(clean(sc.desc), 14.5, c.mute, { lineHeight: "1.5" })] : [])]),
          n("Row", "screen steps", { gap: "8px" }, [
            ...(i > 0 ? [A(wt("Previous", 13.5, c.ink, { height: "38px", lineHeight: "36px", paddingX: "16px", borderRadius: c.radius, borderWidth: "1px", borderColor: c.line, background: c.bg, fontWeight: "600", textAlign: "center" }), { set: `scr=${i - 1}` })] : []),
            ...(i < appScreens.length - 1 ? [A(wt("Next", 13.5, c.accentFg, { height: "38px", lineHeight: "38px", paddingX: "16px", borderRadius: c.radius, background: c.accent, fontWeight: "700", textAlign: "center" }), { set: `scr=${i + 1}` })] : [pill(b.signup.cta, "signup", c.accent, c.accentFg, { h: 38, size: 13.5, radius: c.radius, weight: "700" })]),
          ]),
        ]),
        n("Image", sc.name + " screen image", { width: "100%", height: "560px", objectFit: "contain", borderRadius: c.radius, background: c.bg, borderWidth: "1px", borderColor: c.line }, [], { src: img(sc.image) ?? "", alt: sc.name }),
      ]), { showIf: `scr=${i}` }))),
    ]),
  ]);

  const views = [home, ...(live.has("product") ? [product] : []), ...(app ? [app] : []), ...(hasPlans ? [pricing] : []), ...(hasLib ? [templates, ...details, workspace] : []), ...(hasRes ? [resources] : []), about, ...(contact ? [contact] : []), signup, signin, done];
  const root = page(b.name, c.bg, "column", [nav, n("Stack", "Content", { flex: "1" }, views), foot], font, "home");
  root.props.init = "cat=0;plan=0;bill=m;scr=0";
  return root;
}
export const build = (b: SaasBrand) => saasSite(b);
