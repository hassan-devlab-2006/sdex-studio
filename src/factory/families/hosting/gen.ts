import { gridSpec } from "@/factory/grid";
import type { ForgeNode } from "../../../lib/ast/types";
import { n, wt, ic, A, AUTO, pill, lnk, screen, page, field, SANS, SERIF } from "../../../lib/ast/templates/kit2";
import type { HostBrand, HostItem, HostTheme } from "./schema";

/**
 * Hosting family generator: web hosting, cloud, domains, deploy platforms.
 * Pages: home, one page per department (plan cards), one detail page per item (spec rows, features),
 * domains (live filter over the real TLD list), regions, support (form + FAQ), about, cart, checkout, sign in, done.
 * LOCKED: payment (checkout) and sign in only, each marked enable="payment" / enable="auth".
 */
const lum = (h: string) => { const x = (h || "#000000").replace("#", ""); const v = [0, 2, 4].map((i) => parseInt(x.slice(i, i + 2), 16) / 255).map((q) => (q <= 0.03928 ? q / 12.92 : ((q + 0.055) / 1.055) ** 2.4)); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
const ratio = (a: string, b: string) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);
const fix = (fg: string, bg: string) => (ratio(fg, bg) >= 3 ? fg : ratio("#ffffff", bg) >= ratio("#111111", bg) ? "#ffffff" : "#111111");
/** Text lines needed for a string at a size in a box width (rough average glyph width). */
const lines = (s: string, size: number, w: number, k = 0.56) => Math.max(1, Math.ceil((s.length * size * k) / Math.max(40, w)));
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-");

export function hostingSite(b: HostBrand, strip = false): ForgeNode {
  const t: HostTheme = { ...b.theme };
  t.accentFg = fix(t.accentFg, t.accent);
  t.heroInk = fix(t.heroInk, t.heroBg);
  t.navInk = fix(t.navInk, t.navBg);
  const c = t;
  const fam = c.fontFamily ? `${c.fontFamily}, ${c.font === "serif" ? SERIF : SANS}` : c.font === "serif" ? SERIF : SANS;
  const W = 1160;
  const img = (u?: string) => (strip ? undefined : u);
  const up = (extra: Record<string, string> = {}) => ({ textTransform: c.caps ? "uppercase" : "none", ...extra });
  const D = b.departments;
  const flat: { it: HostItem; d: number; i: number }[] = [];
  D.forEach((d, di) => d.items.forEach((it) => flat.push({ it, d: di, i: flat.length })));
  const idxOf = (it: HostItem) => flat.findIndex((f) => f.it === it);
  const hasDomains = !!b.domains?.tlds?.length;
  const hasRegions = !!b.regions?.items?.length;
  const views = new Set<string>(["home", "cart", "checkout", "signin", "support", "about", "done", ...D.map((_, i) => `dept-${i}`), ...flat.map((f) => `item-${f.i}`), ...(hasDomains ? ["domains"] : []), ...(hasRegions ? ["regions"] : [])]);
  const go = (g: string | undefined, fb: string) => (g && views.has(g) ? g : fb);
  const famH = c.headFont ? `${c.headFont}, ${c.font === "serif" ? SERIF : SANS}` : fam;
  const HW = c.headWeight ?? "800";
  const H = (txt: string, size: number, extra: Record<string, string> = {}) => wt(txt, size, c.ink, { fontFamily: famH, fontWeight: HW, letterSpacing: "-0.02em", lineHeight: "1.15", ...up(), ...extra });
  const P = (txt: string, size: number, color = c.mute, extra: Record<string, string> = {}) => wt(txt, size, color, { lineHeight: "1.55", fontFamily: fam, ...extra });
  const btn = (label: string, g: string, bg: string, fg: string, o: { h?: number; w?: string; line?: string; px?: string; set?: string; cart?: string } = {}) => {
    const h = o.h ?? 44;
    const node = wt(label, 14, fg, { height: `${h}px`, lineHeight: `${h - (o.line ? 2 : 0)}px`, paddingX: o.px ?? "22px", borderRadius: c.radius, background: bg, borderWidth: o.line ? "1px" : "0px", borderColor: o.line ?? "transparent", textAlign: "center", fontWeight: "700", whiteSpace: "nowrap", fontFamily: fam, ...(o.w ? { width: o.w } : {}) });
    return A(node, { ...(g ? { go: g } : {}), ...(o.set ? { set: o.set } : {}), ...(o.cart ? { cartAdd: o.cart } : {}) });
  };
  const cartSpec = (it: HostItem) => `${it.name}|${it.price}|${img(it.image) ?? ""}`;

  /* ---------- chrome ---------- */
  const logo = img(b.logo.image)
    ? n("Image", b.name + " logo", { height: "34px", width: "auto", maxWidth: "170px", objectFit: "contain", background: "transparent", borderWidth: "0px", borderRadius: "0px" }, [], { src: b.logo.image!, alt: b.name })
    : wt(b.logo.text, 22, c.navInk, { fontFamily: fam, fontWeight: "800", letterSpacing: "-0.02em" });
  const navItems = b.nav.filter((l) => views.has(l.go));
  // Cart appears in the nav only when the brand's own site nav has one.
  const hasCart = b.nav.some((l) => /cart|basket|bag/i.test(l.label));
  const nav = n("Row", "Navigation", { width: "100%", height: "70px", flex: "none", paddingX: "40px", alignItems: "center", gap: "28px", background: c.navBg, borderBottomWidth: "1px", borderColor: c.line }, [
    A(logo, { go: "home" }),
    n("Row", "Links", { gap: "24px", marginLeft: "16px", alignItems: "center", flexWrap: "wrap" }, navItems.map((l) => lnk(l.label, l.go, c.navInk, 14.5, { fontFamily: fam, fontWeight: "600", whiteSpace: "nowrap" }))),
    n("Row", "Right", { marginLeft: "auto", gap: "14px", alignItems: "center" }, [
      ...(hasCart ? [A(n("Row", "Cart link", { gap: "8px", alignItems: "center" }, [wt("Cart", 14, c.navInk, { fontFamily: fam, fontWeight: "600" }), A(wt("0", 12, c.accentFg, { paddingX: "8px", height: "22px", lineHeight: "22px", borderRadius: "999px", background: c.accent, fontWeight: "700" }), { cartCount: "1", showIf: "cart" })]), { go: "cart" })] : []),
      lnk("Sign in", "signin", c.navInk, 14, { fontFamily: fam, fontWeight: "600", whiteSpace: "nowrap" }),
      btn(b.hero.cta, go(b.hero.ctaGo, "dept-0"), c.accent, c.accentFg, { h: 40 }),
    ]),
  ]);
  const promo = b.promo ? n("Row", "Promo", { width: "100%", height: "36px", flex: "none", background: c.accent, alignItems: "center", justifyContent: "center" }, [wt(b.promo, 13, c.accentFg, { fontFamily: fam, fontWeight: "600", ...AUTO })]) : n("Box", "none", { height: "0px", flex: "none" });
  const FB = lum(c.heroBg) < 0.25 ? c.heroBg : lum(c.ink) < 0.25 ? c.ink : "#111111";
  const footLinks: [string, string][] = [["Products", "dept-0"], ...(hasDomains ? [["Domains", "domains"] as [string, string]] : []), ...(hasRegions ? [["Locations", "regions"] as [string, string]] : []), ["Support", "support"], ["About", "about"], ["Sign in", "signin"]];
  const foot = n("Row", "Footer", { width: "100%", flex: "none", padding: "28px 40px", marginTop: "auto", background: FB, alignItems: "center", gap: "26px", flexWrap: "wrap" }, [
    wt(b.name, 16, fix("#ffffff", FB), { fontFamily: fam, fontWeight: "800" }),
    ...footLinks.map(([l, g]) => lnk(l, g, fix("#ffffff", FB), 13, { opacity: "0.85" })),
  ]);

  /* ---------- plan card ---------- */
  const card = (it: HostItem, pool: HostItem[], w: number, grow: boolean) => {
    const inner = w - 44;
    const nameL = Math.max(...pool.map((p) => lines(p.name, 18, inner, 0.68)));
    const descL = Math.max(...pool.map((p) => lines(p.desc, 13.5, inner * 0.93)), 1);
    const priced = !!it.price;
    const perL = Math.max(...pool.map((p) => (p.price && p.per ? lines(p.per, 12.5, inner, 0.62) : 0)));
    const anyPrice = pool.some((p) => !!p.price);
    const anyBadge = pool.some((p) => p.badge);
    const k = idxOf(it);
    return n("Stack", it.name, { width: `${w}px`, flex: grow ? "auto" : "none", padding: "22px", gap: "10px", borderRadius: c.radius, borderWidth: "1px", borderColor: c.line, background: c.card }, [
      ...(anyBadge ? [it.badge ? wt(it.badge, 11.5, c.accentFg, { alignSelf: "flex-start", height: "22px", lineHeight: "22px", paddingX: "10px", borderRadius: "999px", background: c.accent, fontWeight: "700", ...up() }) : n("Box", "badge gap", { height: "22px", flex: "none" })] : []),
      A(wt(it.name, 18, c.ink, { fontFamily: fam, fontWeight: "800", lineHeight: "1.25", minHeight: `${Math.round(nameL * 18 * 1.25)}px` }), { go: `item-${k}` }),
      n("Stack", "Price", { gap: "2px", flex: "none", height: `${anyPrice ? 36 + perL * 18 : 0}px` }, priced ? [wt(it.price, 30, c.ink, { fontFamily: fam, fontWeight: "800", letterSpacing: "-0.02em", lineHeight: "1.1", whiteSpace: "nowrap" }), ...(it.per ? [wt(it.per, 12.5, c.mute, { lineHeight: "1.4" })] : [])] : []),
      wt(it.desc, 13.5, c.mute, { lineHeight: "1.45", minHeight: `${Math.round(descL * 13.5 * 1.45)}px`, fontFamily: fam }),
      priced ? btn(it.cta ?? "Add to cart", "", c.accent, c.accentFg, { w: "100%", cart: cartSpec(it) }) : btn(it.cta ?? "View details", `item-${k}`, c.accent, c.accentFg, { w: "100%" }),
      lnk("Details", `item-${k}`, c.ink, 13.5, { fontWeight: "700", textAlign: "center", width: "100%", textDecoration: "underline" }),
      n("Stack", "Features", { gap: "6px", paddingTop: "6px", borderTopWidth: "1px", borderColor: c.line }, (it.features ?? []).slice(0, 6).map((f) => n("Row", f, { gap: "8px", alignItems: "flex-start" }, [wt("\u2713", 13, c.accent, { fontWeight: "800", flex: "none" }), wt(f, 13, c.ink, { lineHeight: "1.4", flex: "1" })]))),
    ]);
  };
  const grid = (d: number, items: HostItem[]) => { const g = gridSpec(items.length); return n("Row", "Plans", { gap: "16px", flexWrap: "wrap", alignItems: "stretch", width: "100%" }, items.map((it) => card(it, items, g.w, false))); };

  /* ---------- home ---------- */
  const heroImg = img(b.hero.image) && !(b.hero.imageW && b.hero.imageH && b.hero.imageW / b.hero.imageH > 2) ? n("Image", "Hero image", { width: "520px", height: "380px", flex: "none", objectFit: "contain", background: "transparent", borderRadius: c.radius, borderWidth: "0px" }, [], { src: b.hero.image!, alt: b.name }) : null;
  const dark = c.variant === "dark";
  const heroText = n("Stack", "Hero text", { flex: "1", gap: "18px", alignItems: c.variant === "center" ? "center" : "flex-start", justifyContent: "center" }, [
    wt(b.hero.headline, 52, c.heroInk, { fontFamily: famH, fontWeight: HW, letterSpacing: "-0.03em", lineHeight: "1.08", textAlign: c.variant === "center" ? "center" : "left", ...up() }),
    wt(b.hero.sub, 18, c.heroInk, { opacity: "0.82", lineHeight: "1.55", textAlign: c.variant === "center" ? "center" : "left", fontFamily: fam }),
    n("Row", "Hero actions", { gap: "12px", paddingTop: "6px" }, [
      btn(b.hero.cta, go(b.hero.ctaGo, "dept-0"), c.accent, c.accentFg, { h: 52, px: "30px" }),
      ...(b.hero.cta2 ? [btn(b.hero.cta2, go(b.hero.cta2Go, hasDomains ? "domains" : "about"), "transparent", c.heroInk, { h: 52, px: "30px", line: c.heroInk })] : []),
    ]),
  ]);
  const wide = !!(b.hero.imageW && b.hero.imageH && b.hero.imageW / b.hero.imageH > 2);
  const wideImg = wide && img(b.hero.image) ? n("Image", "Hero banner", { width: `${W}px`, height: `${Math.round((W * b.hero.imageH!) / b.hero.imageW!)}px`, flex: "none", objectFit: "contain", background: "transparent", borderRadius: c.radius, borderWidth: "0px" }, [], { src: b.hero.image!, alt: b.name }) : null;
  const hero = n("Row", "Hero", { width: "100%", flex: "none", background: c.heroBg, paddingX: "40px", paddingY: "56px", justifyContent: "center" }, [
    wideImg
      ? n("Stack", "Hero inner", { width: `${W}px`, gap: "36px", alignItems: "center" }, [heroText, wideImg])
      : n("Row", "Hero inner", { width: `${W}px`, gap: "48px", alignItems: "center", justifyContent: "center" }, c.variant === "center" || !heroImg ? [heroText] : [heroText, heroImg]),
  ]);
  const deptTiles = n("Row", "Departments", { gap: "16px", flexWrap: "wrap", alignItems: "stretch", width: "100%" }, (() => { const g = gridSpec(D.length, { max: 4 }); return D.map((d, i) => A(n("Stack", d.title, { width: `${g.w}px`, flex: "none", gap: "10px", padding: "16px", borderRadius: c.radius, borderWidth: "1px", borderColor: c.line, background: c.card }, [
    ...(img(d.image) ? [n("Image", d.title + " image", { width: "100%", height: "150px", objectFit: "contain", background: c.card, borderWidth: "0px", borderRadius: c.radius }, [], { src: d.image!, alt: d.title })] : []),
    wt(d.title, 18, c.ink, { fontFamily: fam, fontWeight: "800", lineHeight: "1.25" }),
    wt(d.blurb ?? "", 13.5, c.mute, { lineHeight: "1.45", minHeight: `${Math.round(Math.max(...D.map((x) => lines(x.blurb ?? "", 13.5, g.w - 34))) * 13.5 * 1.45)}px` }),
    n("Box", "spacer", { flex: "1" }),
    wt(`View ${d.title}`, 13.5, c.accent === c.bg ? c.ink : fix(c.accent, c.bg), { fontWeight: "700" }),
  ]), { go: `dept-${i}` })); })());
  const featured = flat.filter((f) => f.d === 0).slice(0, 4).map((f) => f.it);
  const secs = (b.sections ?? []).map((s) => n("Stack", s.title, { width: "100%", gap: "16px" }, [
    H(s.title, 28),
    ...(s.body ? [P(s.body, 16)] : []),
    ...(s.items?.length ? [n("Row", s.title + " items", { gap: "16px", flexWrap: "wrap", alignItems: "stretch" }, (() => { const g = gridSpec(s.items!.length, { max: 3, prefer: [3, 4] }); return s.items!.map((x) => n("Stack", x.title, { width: `${g.w}px`, flex: "none", gap: "8px", padding: "20px", borderRadius: c.radius, borderWidth: "1px", borderColor: c.line, background: c.card }, [wt(x.title, 16, c.ink, { fontFamily: fam, fontWeight: "700", lineHeight: "1.3" }), ...(x.text ? [P(x.text, 14)] : [])])); })())] : []),
  ]));
  const domainStrip = hasDomains ? n("Row", "Domain search", { width: "100%", gap: "14px", alignItems: "center", padding: "22px 24px", borderRadius: c.radius, background: c.card, borderWidth: "1px", borderColor: c.line, flexWrap: "wrap" }, [
    H(b.domains!.title, 22, { flex: "none" }),
    field("dq", "Search extensions", "360px", 46, 14.5, c.ink, c.line, "#ffffff", c.radius),
    btn(b.domains!.cta ?? "Search", "domains", c.accent, c.accentFg, { h: 46 }),
  ]) : null;
  const home = screen("home", { ...AUTO, width: `${W}px`, padding: "0px", gap: "0px" }, []);
  home.children = [
    n("Stack", "Home body", { width: "100%", gap: "40px", paddingY: "48px" }, [
      H(D.length > 1 ? "Products" : D[0].title, 30),
      deptTiles,
      ...(domainStrip ? [domainStrip] : []),
      ...(featured.length ? [H(D[0].title, 28), grid(0, featured), btn(`All ${D[0].title}`, "dept-0", "transparent", c.ink, { h: 46, line: c.ink, w: "220px" })] : []),
      ...secs,
    ]),
  ];
  const homeWrap = A(n("Stack", "home screen", { flex: "1", width: "100%", alignItems: "center" }, [hero, home.children[0] && n("Box", "wrap", { width: `${W}px` }, [home.children[0]])]), { view: "home" });

  /* ---------- department pages ---------- */
  const deptViews = D.map((d, i) => screen(`dept-${i}`, { ...AUTO, width: `${W}px`, padding: "44px 0 64px", gap: "20px" }, [
    n("Row", "Crumbs", { gap: "8px" }, [lnk("Home", "home", c.mute, 13.5), wt("/", 13.5, c.mute), wt(d.title, 13.5, c.ink, { fontWeight: "600" })]),
    n("Row", "Dept head", { gap: "32px", alignItems: "center", width: "100%" }, [
      n("Stack", "Dept text", { flex: "1", gap: "10px" }, [H(d.title, 40), ...(d.blurb ? [P(d.blurb, 16)] : [])]),
      ...(img(d.image) ? [n("Image", d.title + " image", { width: "280px", height: "170px", flex: "none", objectFit: "contain", background: "transparent", borderWidth: "0px", borderRadius: c.radius }, [], { src: d.image!, alt: d.title })] : []),
    ]),
    ...(D.length > 1 ? [n("Row", "Dept tabs", { gap: "10px", flexWrap: "wrap" }, D.map((x, j) => lnk(x.title, `dept-${j}`, j === i ? c.accentFg : c.ink, 14, { height: "38px", lineHeight: "36px", paddingX: "18px", borderRadius: "999px", borderWidth: "1px", borderColor: j === i ? c.accent : c.line, background: j === i ? c.accent : "transparent", fontWeight: "600" })))] : []),
    grid(i, d.items),
    n("Row", "Cart bar", { gap: "14px", alignItems: "center", paddingTop: "10px" }, [btn("View cart", "cart", c.ink, fix("#ffffff", c.ink), { h: 46 }), A(n("Row", "count", { gap: "6px" }, [A(wt("0", 14, c.mute, { fontWeight: "700" }), { cartCount: "1" }), wt("items in your cart", 14, c.mute)]), { showIf: "cart" })]),
  ]));

  /* ---------- detail pages ---------- */
  const details = flat.map(({ it, d, i }) => {
    const dep = D[d];
    const related = dep.items.filter((x) => x !== it).slice(0, 4);
    const priced = !!it.price;
    return screen(`item-${i}`, { ...AUTO, width: `${W}px`, padding: "40px 0 64px", gap: "26px" }, [
      n("Row", "Crumbs", { gap: "8px" }, [lnk("Home", "home", c.mute, 13.5), wt("/", 13.5, c.mute), lnk(dep.title, `dept-${d}`, c.mute, 13.5), wt("/", 13.5, c.mute), wt(it.name, 13.5, c.ink, { fontWeight: "600" })]),
      n("Row", "Item detail", { gap: "44px", alignItems: "flex-start", width: "100%" }, [
        ...(img(it.image) ? [n("Box", "Item photo", { width: "460px", flex: "none" }, [n("Image", it.name + " photo", { width: "100%", height: "360px", objectFit: "contain", background: c.card, borderRadius: c.radius, borderWidth: "1px", borderColor: c.line }, [], { src: it.image!, alt: it.name })])] : []),
        n("Stack", "Item info", { flex: "1", gap: "14px" }, [
          wt(dep.title, 13, c.mute, { fontWeight: "700", ...up({ letterSpacing: "0.1em" }) }),
          H(it.name, 38),
          ...(it.badge ? [wt(it.badge, 12, c.accentFg, { alignSelf: "flex-start", height: "24px", lineHeight: "24px", paddingX: "12px", borderRadius: "999px", background: c.accent, fontWeight: "700", ...up() })] : []),
          ...(priced ? [n("Row", "Price", { alignItems: "flex-end", gap: "8px" }, [wt(it.price, 34, c.ink, { fontFamily: fam, fontWeight: "800", letterSpacing: "-0.02em", whiteSpace: "nowrap" }), ...(it.per ? [wt(it.per, 15, c.mute, { paddingBottom: "5px" })] : [])])] : []),
          P(it.desc, 16),
          n("Row", "Item actions", { gap: "12px", paddingTop: "6px", flexWrap: "wrap" }, priced ? [
            btn(it.cta ?? "Add to cart", "", c.accent, c.accentFg, { h: 50, px: "30px", cart: cartSpec(it) }),
            btn("View cart", "cart", "transparent", c.ink, { h: 50, px: "28px", line: c.ink }),
          ] : [btn(it.cta ?? "Get started", "signin", c.accent, c.accentFg, { h: 50, px: "30px" }), btn(`Back to ${dep.title}`, `dept-${d}`, "transparent", c.ink, { h: 50, px: "28px", line: c.ink })]),
        ]),
      ]),
      ...((it.specs ?? []).length ? [n("Stack", "Specifications", { width: "100%", gap: "0px", borderRadius: c.radius, borderWidth: "1px", borderColor: c.line, background: c.card, overflow: "hidden" }, [
        wt("Specifications", 18, c.ink, { fontFamily: fam, fontWeight: "800", padding: "16px 20px", borderBottomWidth: "1px", borderColor: c.line }),
        ...it.specs!.map((s, j) => n("Row", s.k, { width: "100%", padding: "12px 20px", gap: "20px", alignItems: "flex-start", borderBottomWidth: j === it.specs!.length - 1 ? "0px" : "1px", borderColor: c.line }, [wt(s.k, 14, c.mute, { width: "260px", flex: "none", fontWeight: "600", lineHeight: "1.45" }), wt(s.v, 14, c.ink, { flex: "1", lineHeight: "1.45", whiteSpace: "normal" })])),
      ])] : []),
      ...((it.features ?? []).length ? [n("Stack", "Included", { gap: "10px", width: "100%" }, [H("Included", 22, { textTransform: "none" }), n("Row", "Included list", { gap: "10px 40px", flexWrap: "wrap", width: "100%" }, it.features!.map((f) => n("Row", f, { width: "520px", gap: "10px", alignItems: "flex-start" }, [wt("\u2713", 14, c.accent, { fontWeight: "800", flex: "none" }), wt(f, 14.5, c.ink, { flex: "1", lineHeight: "1.45" })])))])] : []),
      ...(related.length ? [H("More in " + dep.title, 22, { textTransform: "none" }), grid(d, related)] : []),
    ]);
  });

  /* ---------- domains ---------- */
  const domains = hasDomains ? screen("domains", { ...AUTO, width: "860px", padding: "50px 0 64px", gap: "16px" }, [
    H(b.domains!.title, 40),
    ...(b.domains!.sub ? [P(b.domains!.sub, 16)] : []),
    field("dq", "Search extensions", "100%", 50, 15, c.ink, c.line, "#ffffff", c.radius),
    n("Stack", "TLD list", { width: "100%", borderRadius: c.radius, borderWidth: "1px", borderColor: c.line, background: c.card, overflow: "hidden" }, b.domains!.tlds.map((x) => A(n("Row", x.tld, { width: "100%", padding: "12px 20px", gap: "16px", alignItems: "center", borderBottomWidth: "1px", borderColor: c.line }, [
      wt(x.tld, 18, c.ink, { fontFamily: fam, fontWeight: "800", flex: "1" }),
      ...(x.price ? [wt(x.price, 16, c.ink, { fontWeight: "700" }), ...(x.per ? [wt(x.per, 13, c.mute)] : []), btn("Add to cart", "", c.accent, c.accentFg, { h: 36, cart: `${x.tld}|${x.price}|` })] : [btn("View", "signin", "transparent", c.ink, { h: 36, line: c.line })]),
    ]), { searchKey: "dq" }))),
  ]) : null;

  /* ---------- regions ---------- */
  const regions = hasRegions ? screen("regions", { ...AUTO, width: `${W}px`, padding: "50px 0 64px", gap: "18px" }, [
    H(b.regions!.title ?? "Locations", 40),
    n("Row", "Region list", { gap: "16px", flexWrap: "wrap", alignItems: "stretch" }, (() => { const g = gridSpec(b.regions!.items.length, { max: 4 }); return b.regions!.items.map((r) => n("Row", r.name, { width: `${g.w}px`, flex: "none", gap: "14px", alignItems: "center", padding: "18px 20px", borderRadius: c.radius, borderWidth: "1px", borderColor: c.line, background: c.card }, [ic("map-pin", 20, c.accent === c.bg ? c.ink : fix(c.accent, c.card)), n("Stack", "t", { flex: "1", gap: "2px" }, [wt(r.name, 16, c.ink, { fontWeight: "700" }), wt(r.place, 13.5, c.mute)])])); })()),
    btn("Back to " + D[0].title, "dept-0", c.accent, c.accentFg, { w: "260px" }),
  ]) : null;

  /* ---------- support ---------- */
  const faq = (b.support?.faq ?? []).map((q, i) => n("Stack", q.q, { width: "100%", gap: "8px", padding: "16px 20px", borderRadius: c.radius, borderWidth: "1px", borderColor: c.line, background: c.card }, [
    A(n("Row", "Question", { justifyContent: "space-between", alignItems: "center", gap: "12px" }, [wt(q.q, 15.5, c.ink, { fontWeight: "700", flex: "1", lineHeight: "1.4" }), wt("+", 20, c.mute, { fontWeight: "700" })]), { toggle: `faq${i}` }),
    A(P(q.a, 14.5), { showIf: `faq${i}` }),
  ]));
  const support = screen("support", { ...AUTO, width: "760px", padding: "50px 0 64px", gap: "16px" }, [
    H(b.support?.title ?? "Support", 40),
    ...(b.support?.blurb ? [P(b.support.blurb, 16)] : []),
    ...(faq.length ? [n("Stack", "FAQ", { width: "100%", gap: "10px" }, faq)] : []),
    H("Contact", 22, { textTransform: "none", paddingTop: "10px" }),
    field("sup-name", "Name", "100%", 48, 14.5, c.ink, c.line, "#ffffff", c.radius),
    field("sup-email", "Email", "100%", 48, 14.5, c.ink, c.line, "#ffffff", c.radius),
    field("sup-msg", "Message", "100%", 96, 14.5, c.ink, c.line, "#ffffff", c.radius),
    btn("Send message", "done", c.accent, c.accentFg, { h: 50, w: "100%" }),
  ]);

  const about = screen("about", { ...AUTO, width: "760px", padding: "60px 0", gap: "16px" }, [
    H(b.about.title, 40),
    P(b.about.body, 17, c.mute, { lineHeight: "1.65" }),
    btn("See " + D[0].title, "dept-0", c.accent, c.accentFg, { h: 46, w: "220px" }),
  ]);

  /* ---------- cart, checkout, sign in, done ---------- */
  const cart = screen("cart", { ...AUTO, width: "760px", padding: "56px 0", gap: "14px" }, [
    H("Your cart", 36),
    A(n("Stack", "Empty", { gap: "12px" }, [P("Your cart is empty.", 15), btn("Browse " + D[0].title, "dept-0", c.accent, c.accentFg, { w: "260px" })]), { showIf: "!cart" }),
    A(n("Stack", "Cart lines", { gap: "10px" }, []), { cartList: "1", cartInk: c.ink, cartLine: c.line, cartAccent: c.ink }),
    A(n("Stack", "Cart footer", { gap: "12px" }, [
      n("Row", "Totals", { justifyContent: "space-between", paddingTop: "10px" }, [wt("Subtotal", 16, c.mute), A(wt("0.00", 18, c.ink, { fontWeight: "800" }), { cartTotal: "1" })]),
      n("Row", "Actions", { gap: "12px" }, [btn("Checkout", "checkout", c.accent, c.accentFg, { h: 50, px: "30px" }), btn("Keep browsing", "dept-0", "transparent", c.ink, { h: 50, line: c.ink })]),
    ]), { showIf: "cart" }),
  ]);
  const checkout = screen("checkout", { ...AUTO, width: "760px", padding: "56px 0", gap: "14px" }, [
    H("Checkout", 36),
    A(n("Stack", "Empty", { gap: "12px" }, [P("Your cart is empty.", 15), btn("Browse " + D[0].title, "dept-0", c.accent, c.accentFg, { w: "260px" })]), { showIf: "!cart" }),
    A(n("Stack", "Order", { gap: "12px", width: "100%" }, [
      A(n("Stack", "Order lines", { gap: "10px" }, []), { cartList: "1", cartInk: c.ink, cartLine: c.line, cartAccent: c.ink }),
      n("Row", "Totals", { justifyContent: "space-between" }, [wt("Total", 16, c.mute), A(wt("0.00", 18, c.ink, { fontWeight: "800" }), { cartTotal: "1" })]),
      field("co-name", "Full name", "100%", 48, 14.5, c.ink, c.line, "#ffffff", c.radius),
      field("co-email", "Email", "100%", 48, 14.5, c.ink, c.line, "#ffffff", c.radius),
      field("co-company", "Company", "100%", 48, 14.5, c.ink, c.line, "#ffffff", c.radius),
      btn("Pay now", "", c.accent, c.accentFg, { h: 50, w: "100%", set: "pay=1" }),
      A(n("Row", "Payment locked", { gap: "10px", padding: "14px 16px", borderRadius: c.radius, borderWidth: "1px", borderColor: c.line, background: c.card, alignItems: "center" }, [wt("Payment is locked. Connect a payment provider here to take orders.", 13.5, c.ink, { lineHeight: "1.45" })]), { showIf: "pay", enable: "payment" }),
    ]), { showIf: "cart" }),
  ]);
  const signin = screen("signin", { ...AUTO, width: "460px", padding: "70px 0", gap: "14px" }, [
    H("Sign in", 34),
    field("si-email", "Email", "100%", 48, 14.5, c.ink, c.line, "#ffffff", c.radius),
    field("si-pass", "Password", "100%", 48, 14.5, c.ink, c.line, "#ffffff", c.radius),
    btn("Sign in", "", c.accent, c.accentFg, { h: 50, w: "100%", set: "auth=1" }),
    A(n("Row", "Sign in locked", { padding: "14px 16px", borderRadius: c.radius, borderWidth: "1px", borderColor: c.line, background: c.card }, [wt("Sign in is locked. Connect an account service here to enable it.", 13.5, c.ink, { lineHeight: "1.45" })]), { showIf: "auth", enable: "auth" }),
    lnk("Back to home", "home", c.mute, 14),
  ]);
  const done = screen("done", { ...AUTO, width: "520px", marginTop: "100px", gap: "14px", alignItems: "center" }, [
    wt("\u2713", 64, c.accent, { ...AUTO }),
    H("Message sent", 32, { textAlign: "center", ...AUTO, textTransform: "none" }),
    btn("Back to home", "home", c.accent, c.accentFg, { h: 46 }),
  ]);

  const root = page(b.name, c.bg, "column", [promo, nav, n("Stack", "Content", { flex: "1" }, [homeWrap, ...deptViews, ...details, ...(domains ? [domains] : []), ...(regions ? [regions] : []), support, about, cart, checkout, signin, done]), foot], fam, "home");
  return root;
}

export const build = (b: HostBrand) => hostingSite(b);
