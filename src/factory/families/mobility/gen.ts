import type { ForgeNode } from "@/lib/ast/types";
import { n, wt, ic, A, AUTO, pill, lnk, screen, page, field } from "@/lib/ast/templates/kit2";
import { gridSpec } from "../../grid";
import type { Item, MobilityBrand } from "./schema";

/**
 * Mobility generator: autos, property, marketplaces, car rental and travel.
 * Pages: home, browse (department tabs + filter chips), item-N (one detail page per item), saved (cart runtime),
 * enquire (form), done, places, help (accordion), about, account (LOCKED sign in).
 * Verification wording lives in the data only. Nothing here invents copy: every visible string comes from the brand JSON
 * except the neutral UI words (Back, Clear, Filter, Sign in).
 */
const W = "1180px";
const priced = (s: string) => /\d/.test(s);
const HEDGE = /verified|approx|unverified|placeholder|typical|estimate|generic|demo|simulat|sample|mock|template|www\.|https?:\/\//i;
const clean = (s: string) => (HEDGE.test(s) ? "" : s);

/** Allow long unbroken listing strings (a*b*c, #tag#tag) to wrap inside their card. */
const UI = (b: MobilityBrand, k: string, d: string) => (b.labels as { ui?: Record<string, string> }).ui?.[k] ?? d;
const brk = (t: string) => t.replace(/([*#|/_,;+-])(?=\S)/g, "$1\u200b");
export function mobilitySite(b: MobilityBrand, strip = false): ForgeNode {
  const c = b.theme, font = c.fontFamily, hfont = c.headFont ?? c.fontFamily, L = b.labels;
  const img = (u?: string) => (strip ? undefined : u);
  const up = (e: Record<string, string> = {}) => (c.caps ? { textTransform: "uppercase", letterSpacing: "0.08em", ...e } : e);
  const all: Item[] = b.departments.flatMap((d) => d.items);
  const idx = (it: Item) => all.indexOf(it);
  const deptOf = (it: Item) => b.departments.findIndex((d) => d.items.includes(it));
  const fit = L.photoFit ?? "contain";
  const lab = (t: string) => wt(t, 12, c.mute, { fontFamily: font, fontWeight: "700", ...up() });
  const hasPlaces = b.places.items.length > 0, hasFaq = b.faq.items.length > 0, hasServices = b.services.items.length > 0;
  const none = (name: string) => n("Box", name, { height: "0px", flex: "none" });

  /* ---------- chrome */
  const logoNode = img(b.logo.image)
    ? n("Image", b.name + " logo", { height: "38px", width: "auto", maxWidth: "200px", objectFit: "contain", background: "transparent", borderWidth: "0px", borderRadius: "0px" }, [], { src: b.logo.image!, alt: b.name })
    : wt(b.logo.text, 22, c.navInk, { fontFamily: hfont, fontWeight: c.headWeight ?? "800", letterSpacing: "-0.02em" });
  const navLink = (l: MobilityBrand["nav"][number]) => A(wt(l.label, 14.5, c.navInk, { fontFamily: font, fontWeight: "600" }), l.cat !== undefined ? { go: l.go, set: `cat=${l.cat}` } : { go: l.go });
  const nav = n("Row", "Top navigation", { width: "100%", height: "68px", flex: "none", paddingX: "40px", alignItems: "center", gap: "28px", background: c.navBg, borderBottomWidth: "1px", borderColor: c.line }, [
    A(logoNode, { go: "home" }),
    n("Row", "Nav links", { gap: "24px", marginLeft: "16px", alignItems: "center" }, b.nav.filter((l) => !(l.go === "places" && !hasPlaces) && !(l.go === "help" && !hasFaq)).map(navLink)),
    n("Row", "Nav right", { marginLeft: "auto", gap: "18px", alignItems: "center" }, [
      A(n("Row", "Saved link", { gap: "8px", alignItems: "center" }, [
        ic("heart", 16, c.navInk), wt(L.savedTitle, 14, c.navInk, { fontFamily: font, fontWeight: "600" }),
        A(wt("0", 11.5, c.accentFg, { paddingX: "7px", height: "20px", lineHeight: "20px", borderRadius: "999px", background: c.accent, fontWeight: "700" }), { cartCount: "1", showIf: "cart" }),
      ]), { go: "saved" }),
      lnk(UI(b, "signIn", "Sign in"), "account", c.navInk, 14, { fontFamily: font, fontWeight: "600" }),
    ]),
  ]);
  const promo = b.promo ? n("Row", "Promo bar", { width: "100%", height: "34px", flex: "none", background: c.ink, alignItems: "center", justifyContent: "center" }, [wt(b.promo, 12.5, c.bg, { fontFamily: font, ...AUTO })]) : none("no promo");
  const foot = n("Row", "Footer", { width: "100%", flex: "none", padding: "26px 40px", marginTop: "auto", background: c.ink, alignItems: "center", gap: "26px" }, [
    wt(b.logo.text, 16, c.bg, { fontFamily: hfont, fontWeight: c.headWeight ?? "800" }),
    ...b.nav.filter((l) => !(l.go === "places" && !hasPlaces) && !(l.go === "help" && !hasFaq)).slice(0, 4).map((l) => lnk(l.label, l.go, c.bg, 13, { fontFamily: font, opacity: "0.75" })),
    ...(hasFaq ? [lnk("Help", "help", c.bg, 13, { fontFamily: font, opacity: "0.75" })] : []),
  ]);

  /* ---------- pieces */
  /** The brand's own photo, never a stand-in. Whole photo (contain) by default so nothing is clipped. */
  const photo = (src: string | undefined, name: string, h: number, w = "100%", r = c.radius, f: string = fit) =>
    img(src) ? n("Image", name + " photo", { width: w, height: `${h}px`, objectFit: f, borderRadius: r, background: c.card, borderWidth: "0px", flex: "none" }, [], { src: src!, alt: name }) : none(name + " image");
  const primary = (t: string, go: string, w?: string) => pill(t, go, c.accent, c.accentFg, { h: 46, size: 14.5, radius: c.radius, weight: "700", px: "24px", ...(w ? { w } : {}) });
  const secondary = (t: string, go: string, w?: string) => pill(t, go, "transparent", c.ink, { h: 46, size: 14.5, radius: c.radius, weight: "700", px: "24px", line: c.line, ...(w ? { w } : {}) });
  const chipBase = { fontFamily: font, height: "36px", lineHeight: "34px", paddingX: "14px", borderRadius: "999px", borderWidth: "1px", fontWeight: "600", whiteSpace: "nowrap" };
  const specRows = (it: Item, max: number, w: string) => n("Row", "Specs", { gap: "8px 14px", flexWrap: "wrap", width: "100%" }, it.specs.slice(0, max).map((s) =>
    n("Stack", s.label, { width: w, flex: "none", gap: "1px" }, [lab(s.label), wt(s.value, 13.5, c.ink, { fontFamily: font, fontWeight: "600", lineHeight: "1.3" })])));
  const save = (it: Item, big = false) => A(wt(L.saveCta, big ? 14.5 : 13, c.ink, { fontFamily: font, height: big ? "46px" : "36px", lineHeight: big ? "44px" : "34px", paddingX: big ? "24px" : "12px", borderRadius: c.radius, borderWidth: "1px", borderColor: c.line, fontWeight: "700", textAlign: "center", ...(big ? {} : { flex: "1" }) }), { cartAdd: `${it.name}|${it.price}|${img(it.image) ?? ""}` });
  const open = (it: Item) => ({ go: `item-${idx(it)}`, set: "pic=0" });

  const card = (it: Item, w: number, grow: boolean) => n("Stack", it.name, { width: w + "px", flex: grow ? "auto" : "none", gap: "8px", padding: "12px", borderRadius: c.radius, borderWidth: "1px", borderColor: c.line, background: "#ffffff" }, [
    ...(img(it.image) ? [A(photo(it.image, it.name, 170), open(it))] : []),
    n("Row", "Head", { gap: "8px", alignItems: "flex-start", justifyContent: "space-between" }, [
      A(wt(it.name, 15, c.ink, { fontFamily: font, fontWeight: "700", lineHeight: "1.3", flex: "1", overflowWrap: "anywhere" }), open(it)),
      ...(it.badge ? [wt(it.badge, 11, c.accentFg, { paddingX: "8px", height: "20px", lineHeight: "20px", borderRadius: "999px", background: c.accent, fontWeight: "700", whiteSpace: "nowrap" })] : []),
    ]),
    wt(brk(it.sub), 12.5, c.mute, { fontFamily: font, lineHeight: "1.4", minHeight: "34px", overflowWrap: "anywhere", maxHeight: "70px", overflow: "hidden" }),
    n("Box", "spacer", { flex: "1" }),
    ...(priced(it.price) ? [n("Row", "Price", { alignItems: "flex-end", gap: "5px" }, [wt(it.price, 18, c.ink, { fontFamily: hfont, fontWeight: c.headWeight ?? "800" }), wt(it.per, 12, c.mute, { fontFamily: font, paddingBottom: "3px" })])] : []),
    n("Row", "Actions", { gap: "8px", width: "100%" }, [
      A(wt(UI(b, "view", "View"), 13, c.accentFg, { fontFamily: font, height: "36px", lineHeight: "36px", borderRadius: c.radius, background: c.accent, fontWeight: "700", textAlign: "center", flex: "1" }), open(it)),
      save(it),
    ]),
  ]);
  const grid = (items: Item[]) => { const g = gridSpec(items.length, { W: 1180, max: 4 }); return n("Row", "Cards", { gap: "16px", flexWrap: "wrap", alignItems: "stretch", width: "100%" }, items.map((it) => card(it, g.w, false))); };

  /* ---------- home */
  const chips = n("Row", "Department chips", { gap: "8px", flexWrap: "wrap" }, b.departments.map((d, i) => n("Row", d.title + " chip", { gap: "0px" }, [
    A(wt(d.title, 13, c.accentFg, { ...chipBase, lineHeight: "34px", borderColor: c.accent, background: c.accent }), { set: `cat=${i}`, showIf: `cat=${i}` }),
    A(wt(d.title, 13, c.ink, { ...chipBase, borderColor: c.line, background: "#ffffff" }), { set: `cat=${i}`, showIf: `!cat=${i}` }),
  ])));
  const searchPanel = n("Stack", "Search panel", { width: "100%", padding: "20px", gap: "14px", borderRadius: c.radius, background: "#ffffff", boxShadow: "0 12px 34px rgba(20, 20, 30, 0.16)" }, [
    wt(b.search.title, 19, c.ink, { fontFamily: hfont, fontWeight: c.headWeight ?? "800", letterSpacing: "-0.01em" }),
    n("Row", "Search row", { gap: "14px", alignItems: "flex-end", width: "100%" }, [n("Stack", "Chips", { flex: "1", gap: "8px" }, [lab(b.search.chipsLabel), chips]), primary(b.search.cta, "browse")]),
  ]);
  const heroCopy = n("Stack", "Hero copy", { gap: "16px", ...(c.variant === "center" ? { alignItems: "center", width: "100%" } : { width: "520px", flex: "none" }) }, [
    ...(b.hero.eyebrow ? [wt(b.hero.eyebrow, 12.5, c.heroInk, { fontFamily: font, fontWeight: "700", opacity: "0.85", ...up() })] : []),
    wt(b.hero.headline, c.variant === "center" ? 50 : 46, c.heroInk, { fontFamily: hfont, fontWeight: c.headWeight ?? "800", letterSpacing: "-0.03em", lineHeight: "1.08", ...(c.variant === "center" ? { textAlign: "center", width: "820px", ...AUTO } : {}) }),
    wt(b.hero.sub, 16.5, c.heroInk, { fontFamily: font, lineHeight: "1.5", opacity: "0.92", ...(c.variant === "center" ? { textAlign: "center", width: "640px", ...AUTO } : {}) }),
    n("Row", "Hero actions", { gap: "12px", paddingTop: "6px" }, [pill(b.hero.cta, "browse", c.accent, c.accentFg, { h: 48, size: 15, radius: c.radius, weight: "700", px: "26px" }), pill(b.hero.cta2, "enquire", "transparent", c.heroInk, { h: 48, size: 15, radius: c.radius, weight: "700", px: "26px", line: c.heroInk })]),
  ]);
  const heroImg = img(b.hero.image) ? n("Image", b.name + " hero", { width: "560px", height: "360px", objectFit: "contain", flex: "none", background: "transparent", borderWidth: "0px", borderRadius: c.radius }, [], { src: b.hero.image!, alt: b.name }) : none("hero image");
  const hero = c.variant === "center" || !img(b.hero.image)
    ? n("Stack", "Hero", { width: "100%", flex: "none", padding: "60px 40px 30px", background: c.heroBg, alignItems: "center", gap: "24px" }, [heroCopy])
    : n("Row", "Hero", { width: "100%", flex: "none", padding: "44px 60px 26px", background: c.heroBg, alignItems: "center", gap: "40px", justifyContent: "space-between" }, [heroCopy, heroImg]);
  const deptBlock = (d: MobilityBrand["departments"][number], i: number) => n("Stack", d.title + " row", { width: "100%", gap: "14px" }, [
    n("Row", "Head", { justifyContent: "space-between", alignItems: "flex-end" }, [
      n("Stack", "T", { gap: "3px" }, [wt(d.title, 26, c.ink, { fontFamily: hfont, fontWeight: c.headWeight ?? "800", letterSpacing: "-0.02em", ...up() }), wt(d.sub, 13.5, c.mute, { fontFamily: font })]),
      A(wt(UI(b, "seeAll", "See all") + " \u2192", 14, c.linkInk ?? c.accent, { fontFamily: font, fontWeight: "700" }), { go: "browse", set: `cat=${i}` }),
    ]),
    grid(d.items.slice(0, 4)),
  ]);
  const services = !hasServices ? none("no services") : n("Stack", "Services", { width: "100%", gap: "14px" }, [
    wt(b.services.title, 24, c.ink, { fontFamily: hfont, fontWeight: c.headWeight ?? "800", letterSpacing: "-0.02em" }),
    n("Row", "Service cards", { gap: "16px", alignItems: "stretch", flexWrap: "wrap" }, b.services.items.map((s) => n("Stack", s.title, { width: `${Math.floor((1180 - 16 * (b.services.items.length - 1)) / b.services.items.length) - 1}px`, flex: "none", gap: "8px", padding: "20px", borderRadius: c.radius, background: c.card }, [
      wt(s.title, 17, c.ink, { fontFamily: font, fontWeight: "700" }),
      wt(s.body, 13.5, c.mute, { fontFamily: font, lineHeight: "1.5" }),
      n("Box", "spacer", { flex: "1" }),
      lnk(s.cta + " \u2192", s.go, c.accent, 13.5, { fontFamily: font, fontWeight: "700" }),
    ]))),
  ]);
  const story = n("Row", "Story", { width: "100%", gap: "36px", alignItems: "center" }, [
    ...(img(b.about.image) ? [photo(b.about.image, b.about.title, 260, "460px")] : []),
    n("Stack", "Story copy", { flex: "1", gap: "12px" }, [
      wt(b.about.title, 26, c.ink, { fontFamily: hfont, fontWeight: c.headWeight ?? "800", letterSpacing: "-0.02em" }),
      wt(clean(b.about.body), 15, c.mute, { fontFamily: font, lineHeight: "1.6" }),
      lnk(UI(b, "aboutMore", "More about us") + " \u2192", "about", c.linkInk ?? c.accent, 14, { fontFamily: font, fontWeight: "700" }),
    ]),
  ]);
  const home = screen("home", {}, [hero, n("Stack", "Home body", { ...AUTO, width: W, padding: "28px 0 60px", gap: "44px" }, [searchPanel, ...b.departments.map(deptBlock), services, story])]);

  /* ---------- browse */
  const tabs = n("Row", "Department tabs", { gap: "10px", flexWrap: "wrap", width: "100%" }, b.departments.flatMap((d, i) => [
    A(wt(d.title, 14, c.accentFg, { ...chipBase, height: "40px", lineHeight: "38px", paddingX: "18px", borderColor: c.ink, background: c.ink, color: c.bg }), { showIf: `cat=${i}` }),
    A(wt(d.title, 14, c.ink, { ...chipBase, height: "40px", lineHeight: "38px", paddingX: "18px", borderColor: c.ink, background: "transparent" }), { showIf: `!cat=${i}`, set: `cat=${i}` }),
  ]));
  const fl = b.filters.map((f, i) => ({ ...f, flag: "f" + i }));
  const toggleChip = (f: { label: string; flag: string }) => n("Row", f.label + " filter", { gap: "0px" }, [
    A(wt(f.label, 13, c.accentFg, { ...chipBase, borderColor: c.accent, background: c.accent }), { toggle: f.flag, showIf: f.flag }),
    A(wt(f.label, 13, c.ink, { ...chipBase, borderColor: c.line, background: "#ffffff" }), { toggle: f.flag, showIf: "!" + f.flag }),
  ]);
  const filters = fl.length ? n("Row", "Filters", { gap: "10px", alignItems: "center", flexWrap: "wrap" }, [
    n("Row", "Filter label", { gap: "6px", alignItems: "center" }, [ic("filter", 14, c.mute), lab(UI(b, "filter", "Filter"))]),
    ...fl.map(toggleChip),
    A(wt(UI(b, "clear", "Clear"), 13, c.mute, { fontFamily: font, height: "36px", lineHeight: "34px", paddingX: "12px", textDecoration: "underline" }), { set: fl.map((f) => f.flag + "=").join(";") }),
  ]) : none("no filters");
  const gated = (it: Item, node: ForgeNode) => {
    const lacks = fl.filter((f) => !(it.tags ?? []).includes(f.match)).map((f) => "!" + f.flag);
    return lacks.length ? A(node, { showIf: lacks.join("&") }) : node;
  };
  const browse = screen("browse", { ...AUTO, width: W, padding: "40px 0 64px", gap: "20px" }, [
    wt(L.browseTitle, 38, c.ink, { fontFamily: hfont, fontWeight: c.headWeight ?? "800", letterSpacing: "-0.03em", ...up() }),
    tabs, filters,
    ...b.departments.map((d, i) => A(n("Stack", d.title + " section", { gap: "14px", width: "100%" }, [
      wt(d.title, 22, c.ink, { fontFamily: font, fontWeight: "700", paddingBottom: "6px", borderBottomWidth: "2px", borderColor: c.accent, width: "100%" }),
      n("Row", d.title + " items", { gap: "16px", flexWrap: "wrap", alignItems: "stretch", width: "100%" }, d.items.map((it) => { const g = gridSpec(d.items.length, { W: 1180, max: 4 }); return gated(it, card(it, g.w, false)); })),
    ]), { showIf: `cat=${i}` })),
    n("Row", "Browse foot", { gap: "12px", alignItems: "center" }, [primary(UI(b, "reviewSaved", "Review " + L.savedTitle.toLowerCase()), "saved"), secondary(UI(b, "backHome", "Back to home"), "home")]),
  ]);

  /* ---------- item details */
  const details = all.map((it, i) => {
    const pics = (it.images && it.images.length ? it.images : it.image ? [it.image] : []).slice(0, 4);
    const d = b.departments[deptOf(it)];
    const related = d.items.filter((x) => x !== it).slice(0, 4);
    const gallery = pics.length ? n("Stack", "Gallery", { width: "600px", flex: "none", gap: "10px" }, [
      ...pics.map((p, k) => A(photo(p, it.name, 400, "100%"), { showIf: k === 0 ? "!pic" : `pic=${k}` })),
      ...(pics.length > 1 ? [n("Row", "Thumbs", { gap: "8px" }, pics.map((p, k) => A(photo(p, it.name, 72, "96px", "8px", "cover"), { set: `pic=${k}` })))] : []),
    ]) : none("gallery");
    return screen(`item-${i}`, { ...AUTO, width: W, padding: "30px 0 64px", gap: "24px" }, [
      n("Row", "Breadcrumb", { gap: "8px", alignItems: "center" }, [lnk(UI(b, "home", "Home"), "home", c.mute, 12.5, { fontFamily: font }), wt("/", 12.5, c.mute), A(wt(d.title, 12.5, c.mute, { fontFamily: font }), { go: "browse", set: `cat=${deptOf(it)}` }), wt("/", 12.5, c.mute), wt(it.name, 12.5, c.ink, { fontFamily: font, fontWeight: "600" })]),
      n("Row", "Item detail", { gap: "40px", alignItems: "flex-start", width: "100%" }, [
        gallery,
        n("Stack", "Item info", { flex: "1", gap: "14px" }, [
          ...(it.badge ? [wt(it.badge, 11.5, c.accentFg, { paddingX: "10px", height: "22px", lineHeight: "22px", borderRadius: "999px", background: c.accent, fontWeight: "700", ...AUTO })] : []),
          wt(it.name, 32, c.ink, { fontFamily: hfont, fontWeight: c.headWeight ?? "800", letterSpacing: "-0.02em", lineHeight: "1.15" }),
          wt(brk(it.sub), 14.5, c.mute, { fontFamily: font, overflowWrap: "anywhere" }),
          ...(priced(it.price) ? [n("Row", "Price", { alignItems: "flex-end", gap: "6px" }, [wt(it.price, 30, c.ink, { fontFamily: hfont, fontWeight: c.headWeight ?? "800" }), wt(it.per, 13, c.mute, { fontFamily: font, paddingBottom: "5px" })])] : []),
          n("Row", "Item actions", { gap: "10px", paddingTop: "4px", flexWrap: "wrap" }, [primary(L.enquireCta, "enquire"), save(it, true)]),
          ...(it.specs.length ? [wt(L.specsTitle, 18, c.ink, { fontFamily: font, fontWeight: "700", paddingTop: "10px" }), specRows(it, 12, "170px")] : []),
          ...(clean(it.desc) ? [wt(L.descTitle, 18, c.ink, { fontFamily: font, fontWeight: "700", paddingTop: "6px" }), wt(clean(it.desc), 14.5, c.mute, { fontFamily: font, lineHeight: "1.6" })] : []),
        ]),
      ]),
      ...(related.length ? [wt(UI(b, "moreIn", "More in ") + d.title, 22, c.ink, { fontFamily: font, fontWeight: "700", paddingTop: "10px" }), grid(related)] : []),
    ]);
  });

  /* ---------- saved (cart runtime) */
  const saved = screen("saved", { ...AUTO, width: "760px", padding: "56px 0", gap: "14px" }, [
    wt(L.savedTitle, 36, c.ink, { fontFamily: hfont, fontWeight: c.headWeight ?? "800", ...up() }),
    A(n("Stack", "Empty", { gap: "12px" }, [wt(L.emptySaved, 15, c.mute, { fontFamily: font }), primary(L.browseTitle, "browse")]), { showIf: "!cart" }),
    A(n("Stack", "Saved lines", { gap: "10px" }, []), { cartList: "1", cartInk: c.ink, cartLine: c.line, cartAccent: c.ink }),
    A(n("Stack", "Saved footer", { gap: "12px" }, [
      ...(all.some((x) => priced(x.price)) ? [n("Row", "Totals", { justifyContent: "space-between", paddingTop: "10px" }, [wt(UI(b, "total", "Total"), 16, c.mute, { fontFamily: font }), A(wt("0.00", 18, c.ink, { fontWeight: "800" }), { cartTotal: "1" })])] : []),
      n("Row", "Actions", { gap: "12px" }, [primary(L.enquireCta, "enquire"), secondary(UI(b, "keepBrowsing", "Keep browsing"), "browse"), A(wt(UI(b, "clear", "Clear"), 13, c.mute, { fontFamily: font, height: "46px", lineHeight: "46px", paddingX: "12px", textDecoration: "underline" }), { cartClear: "1" })]),
    ]), { showIf: "cart" }),
  ]);

  /* ---------- enquire, done */
  const enquire = screen("enquire", { ...AUTO, width: "640px", padding: "56px 0", gap: "14px" }, [
    wt(b.enquiry.title, 36, c.ink, { fontFamily: hfont, fontWeight: c.headWeight ?? "800", ...up() }),
    wt(b.enquiry.sub, 15, c.mute, { fontFamily: font, lineHeight: "1.5" }),
    ...b.enquiry.fields.map((f) => n("Stack", f.label, { gap: "6px", width: "100%" }, [lab(f.label), field(f.bind, f.placeholder, "100%", 48, 14.5, c.ink, c.line, "#ffffff", c.radius)])),
    wt(b.enquiry.note, 12.5, c.mute, { fontFamily: font, lineHeight: "1.5" }),
    A(pill(b.enquiry.cta, "done", c.accent, c.accentFg, { h: 50, radius: c.radius, weight: "700", w: "100%" }), { cartClear: "1" }),
  ]);
  const done = screen("done", { ...AUTO, width: "520px", marginTop: "100px", gap: "14px", alignItems: "center" }, [
    ic("check", 56, c.accent),
    wt(b.done.title, 30, c.ink, { fontFamily: hfont, fontWeight: c.headWeight ?? "800", textAlign: "center", ...AUTO }),
    wt(b.done.sub, 15, c.mute, { fontFamily: font, textAlign: "center", lineHeight: "1.5", ...AUTO }),
    n("Row", "Done actions", { gap: "12px" }, [primary(UI(b, "backHome", "Back to home"), "home"), secondary(L.browseTitle, "browse")]),
  ]);

  /* ---------- places, help, about, account */
  const places = screen("places", { ...AUTO, width: W, padding: "46px 0 60px", gap: "14px" }, [
    wt(b.places.title, 38, c.ink, { fontFamily: hfont, fontWeight: c.headWeight ?? "800", letterSpacing: "-0.03em", ...up() }),
    ...b.places.items.map((p) => n("Row", p.name, { gap: "20px", alignItems: "center", padding: "16px 20px", borderRadius: c.radius, borderWidth: "1px", borderColor: c.line, background: c.card }, [
      ic("map-pin", 20, c.accent),
      n("Stack", "t", { flex: "1", gap: "2px" }, [wt(p.name, 16, c.ink, { fontFamily: font, fontWeight: "700" }), wt(p.address, 13.5, c.mute, { fontFamily: font })]),
      wt(p.meta, 13, c.mute, { fontFamily: font }),
      pill(L.enquireCta, "enquire", c.accent, c.accentFg, { h: 38, size: 13, radius: c.radius, weight: "700" }),
    ])),
  ]);
  const help = screen("help", { ...AUTO, width: "820px", padding: "46px 0 60px", gap: "10px" }, [
    wt(b.faq.title, 38, c.ink, { fontFamily: hfont, fontWeight: c.headWeight ?? "800", letterSpacing: "-0.03em", ...up() }),
    ...b.faq.items.map((f, i) => n("Stack", f.q, { gap: "8px", padding: "16px 18px", borderRadius: c.radius, borderWidth: "1px", borderColor: c.line, background: c.card }, [
      A(n("Row", "Question", { justifyContent: "space-between", alignItems: "center", gap: "12px" }, [wt(f.q, 15.5, c.ink, { fontFamily: font, fontWeight: "700", flex: "1" }), ic("chevron-down", 16, c.mute)]), { toggle: `q${i}` }),
      A(wt(f.a, 14, c.mute, { fontFamily: font, lineHeight: "1.55" }), { showIf: `q${i}` }),
    ])),
  ]);
  const about = screen("about", { ...AUTO, width: "820px", padding: "56px 0", gap: "16px" }, [
    wt(b.about.title, 40, c.ink, { fontFamily: hfont, fontWeight: c.headWeight ?? "800", letterSpacing: "-0.02em" }),
    wt(clean(b.about.body), 17, c.mute, { fontFamily: font, lineHeight: "1.65" }),
    n("Row", "Points", { gap: "10px", flexWrap: "wrap" }, b.about.points.map((p) => n("Row", p, { gap: "6px", alignItems: "center" }, [ic("check", 14, c.accent), wt(p, 13.5, c.ink, { fontFamily: font, fontWeight: "600" })]))),
    n("Row", "About actions", { gap: "12px" }, [primary(L.browseTitle, "browse"), secondary(L.enquireCta, "enquire")]),
  ]);
  /* LOCKED: sign in. Enable here: replace the reveal below with the real auth call. */
  const account = screen("account", { ...AUTO, width: "460px", padding: "70px 0", gap: "14px" }, [
    wt(UI(b, "signIn", "Sign in"), 34, c.ink, { fontFamily: hfont, fontWeight: c.headWeight ?? "800", ...up() }),
    field("acc-email", UI(b, "email", "Email address"), "100%", 48, 14.5, c.ink, c.line, "#ffffff", c.radius),
    field("acc-pass", UI(b, "password", "Password"), "100%", 48, 14.5, c.ink, c.line, "#ffffff", c.radius),
    A(pill(UI(b, "signIn", "Sign in"), "account", c.accent, c.accentFg, { h: 50, radius: c.radius, weight: "700", w: "100%" }), { set: "locked=1" }),
    A(wt(UI(b, "signInOff", "Sign in is switched off in this build."), 13.5, c.mute, { fontFamily: font }), { showIf: "locked" }),
  ]);

  const root = page(b.name, c.bg, "column", [promo, nav, n("Stack", "Content", { flex: "1" }, [home, browse, ...details, saved, enquire, done, ...(hasPlaces ? [places] : []), ...(hasFaq ? [help] : []), about, account]), foot], font, "home");
  root.props.init = "cat=0";
  return root;
}
export const build = (b: MobilityBrand) => mobilitySite(b);
