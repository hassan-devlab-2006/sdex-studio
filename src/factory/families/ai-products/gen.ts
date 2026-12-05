/**
 * Chat family generator: turns one ChatBrand JSON into a multi-page chat product
 * (marketing pages + a working in-browser chat app with feeds, channels, search,
 * members, plans and a display-only sign-in). Family-owned file; shared files untouched.
 */
import type { ForgeNode } from "@/lib/ast/types";
import { n, wt as wt0, ic, A, pill, lnk, screen, page, field, grad, tile, SANS, SERIF, MONO, chatInput, plansRow, type P } from "@/lib/ast/templates/kit2";
import type { ChatBrand, ChatChannel, ChatMsg, Member, Community, Feature } from "./schema";

/** Visible text must never hedge. Data strings matching this are dropped. */
const HEDGE = /approx|estimat|placeholder|lorem|dummy|not real|for demo|sample data|typical(ly)?/i;
const lumOf = (h: string) => { const v = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
const contrast = (a: string, b2: string) => { const x = lumOf(a), y = lumOf(b2); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
/** Blend two hex colors: t=0 gives h1, t=1 gives h2. */
const mix = (h1: string, h2: string, t: number) => {
  const ch = (h: string, i: number) => parseInt(h.slice(i, i + 2), 16);
  const c = (i: number) => Math.round(ch(h1, i) * (1 - t) + ch(h2, i) * t).toString(16).padStart(2, "0");
  return `#${c(1)}${c(3)}${c(5)}`;
};
const clean = (s?: string) => (s && !HEDGE.test(s) ? s : "");

const PRESENCE: Record<Member["state"], string> = { online: "#3ba55d", idle: "#faa61a", busy: "#ed4245", offline: "#80848e" };

export function chatSite(b: ChatBrand, strip = false): ForgeNode {
  const c = b.theme;
  /** font: sans/serif/mono pick the shared stacks; any other value is the brand's real font stack, used verbatim. */
  const font = c.fontFamily ?? (c.font === "serif" ? SERIF : (c.font as string) === "mono" ? MONO : c.font === "sans" ? SANS : (c.font as string));
  const wt: typeof wt0 = (text, size, color, style) => {
    let s = style ?? {};
    if ((c.font as string) === "mono") s = { fontFamily: MONO, ...s };
    // Headings use the brand's display face and weight when the data sets them.
    if (c.headFont && !s.fontFamily && Number(s.fontWeight ?? 400) >= 700) s = { ...s, fontFamily: c.headFont, fontWeight: c.headWeight ?? s.fontWeight };
    return wt0(text, size, color, s);
  };
  const PFX = b.app.prefix ?? "#";
  /** Accent used for small text: falls back to the ink color when the accent is too dim on the page background. */
  const accT = contrast(c.accent, c.bg) >= 3 ? c.accent : c.ink;
  const pal: P = { ink: c.ink, mute: c.mute, line: c.line, bg: c.bg, card: c.card, accent: c.accent, accentFg: c.accentFg, font };
  const img = (u?: string) => (strip ? undefined : u);

  const logo = (color: string, size = 18) =>
    img(b.logo.image) && b.logo.wide
      ? n("Image", b.name + " logo", { width: `${Math.round((size + 8) * (b.logo.ratio ?? 6))}px`, height: `${size + 8}px`, objectFit: "contain", background: "transparent", borderWidth: "0px" }, [], { src: img(b.logo.image)!, alt: b.name })
      : img(b.logo.image)
      ? n("Image", b.name + " logo", { width: `${size + 8}px`, height: `${size + 8}px`, objectFit: "contain", background: "transparent", borderWidth: "0px" }, [], { src: img(b.logo.image)!, alt: b.name })
      : wt(b.logo.text, size, color, { fontWeight: "800", letterSpacing: "-0.02em" });

  /** No face stand-ins anywhere: a message row is author, time and text. */
  const msgRow = (m: ChatMsg) =>
    n("Row", m.author + ": " + m.text.slice(0, 18), { gap: "10px", alignItems: "flex-start", paddingY: "4px", flex: "none" }, [
      n("Stack", "msg", { gap: "1px", flex: "1" }, [
        n("Row", "meta", { gap: "8px", alignItems: "baseline" }, [wt(m.author, 13.5, c.ink, { fontWeight: "700" }), wt(m.time, 10.5, c.mute)]),
        wt(clean(m.text), 13.5, c.ink, { lineHeight: "1.5" }),
      ]),
    ]);

  const memberRow = (m: Member) =>
    n("Row", m.name, { gap: "8px", paddingY: "4px", paddingX: "8px", borderRadius: "6px", alignItems: "center", flex: "none" }, [
      n("Box", "presence", { width: "9px", height: "9px", flex: "none", borderRadius: "999px", background: PRESENCE[m.state] }),
      n("Stack", "who", { gap: "0px", flex: "1" }, [
        wt(m.name, 13, m.state === "offline" ? c.mute : c.ink, { fontWeight: "600" }),
        wt(clean(m.role), 11, c.mute),
      ]),
    ]);

  /** Marketing top navigation. `active` is the current view id. */
  const topbar = (active: string) =>
    n("Row", "Top navigation", { width: "100%", height: "64px", flex: "none", paddingX: "40px", alignItems: "center", gap: "26px", background: c.navBg, borderBottomWidth: "1px", borderColor: c.line }, [
      A(n("Row", "brand", { gap: "10px", alignItems: "center" }, [logo(c.navInk), ...(b.logo.wide ? [] : [wt(b.name, 16.5, c.navInk, { fontWeight: "800", letterSpacing: "-0.02em" })])]), { go: "home" }),
      n("Row", "links", { gap: "22px", marginLeft: "10px" }, b.nav.map((l) => lnk(l.label, l.page, l.page === active ? c.navInk : c.mute, 14, { fontWeight: l.page === active ? "700" : "500" }))),
      n("Row", "right", { marginLeft: "auto", gap: "12px", alignItems: "center" }, [
        lnk("Log in", "login", c.navInk, 14),
        pill(b.hero.cta2 || "Open app", b.hero.cta2Page ?? "app", c.accent, c.accentFg, { h: 38, size: 13.5, radius: c.radius, weight: "700" }),
      ]),
    ]);

  const footer = n("Stack", "Footer", { width: "100%", flex: "none", padding: "36px 40px", gap: "8px", background: c.navBg, borderTopWidth: "1px", borderColor: c.line }, [
    n("Row", "f1", { gap: "10px", alignItems: "center" }, [logo(c.navInk, 14), ...(b.logo.wide ? [] : [wt(b.name, 14, c.navInk, { fontWeight: "700" })])]),
    wt(clean(b.blurb), 12.5, c.mute, { maxWidth: "560px" }),
    wt(b.site, 12, c.mute),
  ]);

  /** LOCKED: sign-in is display-only. Fields are editable, the button just leaves the page. */
  const loginScreen = screen("login", { width: "100%", minHeight: "100%", background: c.bg, alignItems: "center", fontFamily: font }, [
    A(n("Stack", "LOCKED Sign-in form", { width: "400px", marginTop: "90px", padding: "34px", gap: "14px", borderRadius: "18px", background: c.card, borderWidth: "1px", borderColor: c.line, alignSelf: "center" }, [
      n("Stack", "brand", { gap: "6px", alignItems: "center" }, [logo(c.accent, 22), wt("Welcome back", 22, c.ink, { fontWeight: "700" })]),
      wt("Log in to " + b.app.product + " to continue.", 13.5, c.mute, { textAlign: "center" }),
      field("login-email", "Email address", "100%", 46, 14.5, c.ink, c.line, c.bg, "10px"),
      field("login-pass", "Password", "100%", 46, 14.5, c.ink, c.line, c.bg, "10px"),
      A(wt("Log In", 15, c.accentFg, { height: "46px", lineHeight: "46px", borderRadius: "999px", background: c.accent, textAlign: "center", fontWeight: "700", width: "100%" }), { go: "home" }),
      A(wt("Back", 13, c.mute, { textAlign: "center" }), { go: "home" }),
    ]), {}),
  ]);

  const plansGrid = () =>
    n("Row", "Plans", { gap: "16px", alignItems: "stretch", maxWidth: b.plans.length > 4 ? "1280px" : "1060px", width: "100%" }, b.plans.map((pl) =>
      n("Stack", pl.name, { flex: "1", padding: "26px 24px", gap: "10px", borderRadius: "16px", borderWidth: pl.hot ? "2px" : "1px", borderColor: pl.hot ? c.accent : c.line, background: c.card }, [
        wt(pl.name, 19, c.ink, { fontWeight: "600" }),
        n("Row", "price", { alignItems: "flex-end", gap: "6px" }, [wt(pl.price, 38, c.ink, { fontWeight: "600", letterSpacing: "-0.02em" }), wt(pl.per, 13, c.mute, { paddingBottom: "8px" })]),
        wt(clean(pl.blurb), 13.5, c.mute, { minHeight: "40px" }),
        ...pl.feats.map((f) => wt("\u2713  " + f, 13.5, c.ink)),
        n("Box", "sp", { flex: "1" }),
        pill(pl.cta, "login", pl.hot ? c.accent : "transparent", pl.hot ? c.accentFg : c.ink, { h: 44, line: pl.hot ? c.accent : c.line, w: "100%" }),
      ])));
  const plansScreen = screen("plans", { width: "100%", minHeight: "100%", background: c.bg, fontFamily: font }, [
    topbar("plans"),
    n("Stack", "body", { flex: "1", alignItems: "center", paddingX: "40px", paddingBottom: "28px" }, [
      wt(clean(b.home?.plansTitle) || b.name, 34, c.ink, { fontWeight: "800", letterSpacing: "-0.02em", marginTop: "40px", textAlign: "center" }),
      wt(clean(b.blurb), 14.5, c.mute, { marginTop: "8px", marginBottom: "18px", textAlign: "center", maxWidth: "640px" }),
      plansGrid(),
    ]),
    footer,
  ]);

  const safetyScreen = screen("safety", { width: "100%", minHeight: "100%", background: c.bg, fontFamily: font }, [
    topbar("safety"),
    n("Stack", "body", { flex: "1", padding: "56px 40px", gap: "10px", maxWidth: "860px", alignSelf: "center", width: "100%" }, [
      wt(clean(b.about.title), 30, c.ink, { fontWeight: "800", letterSpacing: "-0.02em" }),
      wt(clean(b.about.body), 14.5, c.mute, { lineHeight: "1.65", maxWidth: "720px" }),
      ...b.faq.map((f) => n("Stack", f.q.slice(0, 24), { gap: "4px", padding: "16px 18px", marginTop: "8px", borderRadius: c.radius, background: c.card, borderWidth: "1px", borderColor: c.line }, [
        wt(clean(f.q), 14.5, c.ink, { fontWeight: "700" }),
        wt(clean(f.a), 13, c.mute, { lineHeight: "1.55" }),
      ])),
    ]),
    footer,
  ]);

  const downloadScreen = screen("download", { width: "100%", minHeight: "100%", background: c.bg, fontFamily: font }, [
    topbar("download"),
    n("Stack", "body", { flex: "1", alignItems: "center", padding: "56px 40px", gap: "16px" }, [
      ic("download", 30, c.accent),
      wt(clean(b.home?.downloadTitle) || b.app.product, 32, c.ink, { fontWeight: "800", letterSpacing: "-0.02em", textAlign: "center" }),
      n("Row", "platforms", { gap: "8px", marginTop: "8px", flexWrap: "wrap", justifyContent: "center" }, b.download.map((d, i) =>
        A(wt(d.platform, 13, c.ink, { paddingX: "16px", height: "36px", lineHeight: "36px", borderRadius: "999px", background: c.card, borderWidth: "1px", borderColor: c.line, fontWeight: "600" }), { set: "dl=" + i }))),
      ...b.download.map((d, i) =>
        A(n("Stack", d.platform + " panel", { width: "480px", maxWidth: "100%", padding: "22px 24px", gap: "10px", borderRadius: c.radius, background: c.card, borderWidth: "1px", borderColor: c.line, alignItems: "center" }, [
          wt(d.platform, 17, c.ink, { fontWeight: "700" }),
          wt(clean(d.note), 13, c.mute, { textAlign: "center", lineHeight: "1.55" }),
          A(wt(((b.home?.downloadBtn ?? "Download for") + " " + d.platform).trim(), 14.5, c.accentFg, { paddingX: "26px", height: "44px", lineHeight: "44px", borderRadius: "999px", background: c.accent, fontWeight: "700" }), { go: "login" }),
        ]), { showIf: "dl=" + i })),
    ]),
    footer,
  ]);

  const communityCard = (m: Community, w: string) =>
    n("Stack", m.name, { width: w, flex: "none", borderRadius: c.radius, background: c.card, borderWidth: "1px", borderColor: c.line, overflow: "hidden" }, [
      img(m.image)
        ? n("Image", m.name + " art", { width: "100%", height: "120px", objectFit: "cover" }, [], { src: img(m.image)!, alt: m.name })
        : tile("art", "100%", "120px", grad(c.accent, c.card), "0px", []),
      n("Stack", "meta", { padding: "14px 16px 16px", gap: "4px" }, [
        wt(m.name, 15, c.ink, { fontWeight: "700" }),
        wt(clean(m.blurb), 12.5, c.mute, { lineHeight: "1.5", minHeight: "38px" }),
        n("Row", "counts", { gap: "14px", marginTop: "4px" }, [
          m.online ? n("Row", "on", { gap: "5px", alignItems: "center" }, [n("Box", "d", { width: "7px", height: "7px", borderRadius: "999px", background: PRESENCE.online }), wt(m.online, 11.5, c.mute)]) : wt("", 1, c.mute),
          m.members ? n("Row", "mem", { gap: "5px", alignItems: "center" }, [n("Box", "d", { width: "7px", height: "7px", borderRadius: "999px", background: c.mute }), wt(m.members, 11.5, c.mute)]) : wt("", 1, c.mute),
        ]),
        A(wt("Join", 13.5, c.accentFg, { height: "38px", lineHeight: "38px", borderRadius: c.radius, background: c.accent, textAlign: "center", fontWeight: "700", marginTop: "10px" }), { go: "app", set: "ch=0" }),
      ]),
    ]);

  const exploreScreen = screen("explore", { width: "100%", minHeight: "100%", background: c.bg, fontFamily: font }, [
    topbar("explore"),
    n("Stack", "body", { flex: "1", padding: "48px 40px", gap: "14px", maxWidth: "1060px", alignSelf: "center", width: "100%" }, [
      wt(clean(b.home?.exploreTitle) || b.name, 30, c.ink, { fontWeight: "800", letterSpacing: "-0.02em" }),
      field("q", "Search communities", "420px", 42, 13.5, c.ink, c.line, c.card, "10px"),
      n("Row", "grid", { gap: "16px", flexWrap: "wrap", marginTop: "6px" }, b.communities.map((m) =>
        A(communityCard(m, "320px"), { searchKey: "q" }))),
    ]),
    footer,
  ]);

  /** Marketing home page. */
  const homeScreen = (() => {
    const feats = b.features.filter((f) => f.v);
    const heroInner = n("Stack", "hero", { gap: "14px", alignItems: c.variant === "split" ? "flex-start" : "center", maxWidth: c.variant === "split" ? "520px" : "820px", padding: c.variant === "split" ? "90px 0" : "80px 40px 60px" }, [
      wt(clean(b.hero.headline), c.variant === "split" ? 40 : 46, c.heroInk, { fontWeight: "800", letterSpacing: "-0.02em", lineHeight: "1.08", textAlign: c.variant === "split" ? "left" : "center" }),
      wt(clean(b.hero.sub), 16, mix(c.heroInk, c.heroBg, 0.32), { lineHeight: "1.6", textAlign: c.variant === "split" ? "left" : "center", maxWidth: "640px" }),
      n("Row", "ctas", { gap: "12px", marginTop: "10px", flexWrap: "wrap", justifyContent: c.variant === "split" ? "flex-start" : "center" }, [
        pill(b.hero.cta, b.hero.ctaPage ?? "app", c.ctaBg ?? c.heroInk, c.ctaFg ?? c.heroBg, { h: 46, size: 14.5, radius: c.radius, weight: "700", px: "26px" }),
        pill(b.hero.cta2, b.hero.cta2Page ?? (b.mode === "workspace" ? "download" : "plans"), c.heroBg, c.heroInk, { h: 46, size: 14.5, radius: c.radius, weight: "600", px: "26px", line: mix(c.heroInk, c.heroBg, 0.55) }),
      ]),
    ]);
    const featImg = (f: Feature, w: string, h: string, fit = "contain") =>
      img(f.image) ? n("Image", f.title + " art", { width: w, height: h, flex: "none", objectFit: fit, borderRadius: c.radius, background: "transparent", borderWidth: "0px" }, [], { src: img(f.image)!, alt: f.title }) : null;
    const featuresSec = () => {
      const lay = b.home?.layout ?? "cards";
      const title = clean(b.home?.featuresTitle);
      const head = title ? [wt(title, 26, c.ink, { fontWeight: "800", letterSpacing: "-0.02em" })] : [];
      if (lay === "rows")
        return n("Stack", "features", { width: "100%", padding: "56px 40px", gap: "40px", alignItems: "center" }, [
          ...head,
          ...feats.map((f, i) => {
            const im = featImg(f, "380px", "300px");
            const tx = n("Stack", f.title, { gap: "10px", maxWidth: "460px", flex: "1" }, [
              wt(clean(f.title), 24, c.ink, { fontWeight: "800", letterSpacing: "-0.01em" }),
              wt(clean(f.body), 14.5, c.mute, { lineHeight: "1.65" }),
            ]);
            return n("Row", f.title.slice(0, 20), { gap: "56px", alignItems: "center", justifyContent: "center", maxWidth: "980px", width: "100%", flexDirection: i % 2 ? "row-reverse" : "row" }, im ? [im, tx] : [tx]);
          }),
        ]);
      return n("Stack", "features", { width: "100%", padding: "56px 40px", gap: "18px", alignItems: "center" }, [
        ...head,
        n("Row", "cards", { gap: "16px", flexWrap: "wrap", justifyContent: "center", maxWidth: "1060px" }, feats.map((f) =>
          n("Stack", f.title, { width: "320px", height: feats.some((f2) => img(f2.image)) ? "360px" : "180px", flex: "none", padding: "22px", gap: "10px", borderRadius: c.radius, background: c.card, borderWidth: "1px", borderColor: c.line, overflow: "hidden" }, [
            ...(featImg(f, "100%", "180px", b.domain === "ai-products" ? "cover" : "contain") ? [featImg(f, "100%", "180px", b.domain === "ai-products" ? "cover" : "contain")!] : []),
            wt(clean(f.title), 15.5, c.ink, { fontWeight: "700" }),
            wt(clean(f.body), 13, c.mute, { lineHeight: "1.55" }),
          ]))),
      ]);
    };
    const communitiesSec = () => b.communities.length ? n("Stack", "strip", { width: "100%", padding: "0 40px 56px", gap: "14px", alignItems: "center" }, [
      n("Row", "head", { gap: "10px", alignItems: "baseline", maxWidth: "1060px", width: "100%" }, [
        ...(clean(b.home?.communitiesTitle) ? [wt(clean(b.home?.communitiesTitle), 20, c.ink, { fontWeight: "800" })] : []),
        A(wt(b.nav.find((l) => l.page === "explore")?.label ?? "", 13, accT, { fontWeight: "600" }), { go: "explore" }),
      ]),
      n("Row", "cards", { gap: "16px", flexWrap: "wrap", maxWidth: "1060px" }, b.communities.slice(0, 3).map((m) => communityCard(m, "320px"))),
    ]) : null;
    const sectionList = () => (b.home?.order ?? ["features", "communities"]).map((k) => (k === "features" ? featuresSec() : k === "communities" ? communitiesSec() : null)).filter(Boolean) as ForgeNode[];
    return screen("home", { width: "100%", minHeight: "100%", background: c.bg, fontFamily: font }, [
      topbar("home"),
      n("Stack", "heroWrap", { width: "100%", background: c.heroBg, alignItems: "center", flexDirection: c.variant === "split" ? "row" : "column", justifyContent: "center", gap: "30px", padding: c.variant === "split" ? "0 40px" : "0" }, [
        heroInner,
        c.variant === "split" && img(b.hero.image) ? n("Image", "Hero art", { width: "460px", height: (b.hero.imageH ?? 320) + "px", objectFit: b.hero.imageFit ?? "cover", borderRadius: c.radius }, [], { src: img(b.hero.image)!, alt: b.name }) : c.variant !== "split" && img(b.hero.image) ? n("Image", "Hero art", { width: "min(1000px, 90%)", height: (b.hero.imageH ?? 420) + "px", objectFit: b.hero.imageFit ?? "contain", marginBottom: "48px", borderRadius: c.radius }, [], { src: img(b.hero.image)!, alt: b.name }) : n("Box", "spacer", { width: "1px", height: "1px", flex: "none" }),
      ]),
      ...sectionList(),
      footer,
    ]);
  })();

  /** The chat product itself: rail + channel sidebar + channel panels with live feeds + members. */
  const appScreen = (() => {
    const flat: { g: string; ch: ChatChannel; i: number }[] = [];
    b.app.groups.forEach((g) => g.channels.forEach((ch) => flat.push({ g: g.label, ch, i: flat.length })));
    const rail = n("Stack", "Space rail", { width: "64px", flex: "none", background: c.navBg, paddingY: "12px", gap: "8px", alignItems: "center" }, [
      A(tile(b.app.space, "44px", "44px", c.card, "14px", [
        img(b.logo.image)
          ? n("Image", b.name + " logo", { width: "30px", height: "30px", objectFit: "contain", background: "transparent", borderWidth: "0px" }, [], { src: img(b.logo.image)!, alt: b.name })
          : wt(b.logo.text, 13, c.navInk, { fontWeight: "800", textAlign: "center" }),
      ], { display: "flex", alignItems: "center", justifyContent: "center" }), { go: "home" }),
    ]);
    const chRow = (name: string, i: number) => [
      A(n("Row", "#" + name + " on", { height: "32px", flex: "none", paddingX: "8px", gap: "8px", borderRadius: "6px", background: c.bg, alignItems: "center" }, [...(PFX ? [wt(PFX, 14, accT)] : []), wt(name, 13.5, c.ink, { fontWeight: "600" })]), { showIf: "ch=" + i, searchKey: "find" }),
      A(n("Row", "#" + name, { height: "32px", flex: "none", paddingX: "8px", gap: "8px", borderRadius: "6px", alignItems: "center" }, [...(PFX ? [wt(PFX, 14, c.mute)] : []), wt(name, 13.5, c.mute)]), { showIf: "!ch=" + i, set: "ch=" + i, searchKey: "find" }),
    ];
    const sidebar = n("Stack", "Channel sidebar", { width: "226px", flex: "none", background: c.card, borderRightWidth: "1px", borderColor: c.line }, [
      n("Row", "Space header", { height: "48px", flex: "none", paddingX: "14px", alignItems: "center", gap: "6px", borderBottomWidth: "1px", borderColor: c.line }, [
        wt(b.app.space, 14.5, c.ink, { fontWeight: "700", flex: "1" }), ic("chevron-down", 14, c.mute),
      ]),
      n("Stack", "search", { padding: "10px 10px 2px", flex: "none" }, [field("find", PFX ? "Search channels" : "Search", "100%", 30, 12.5, c.ink, c.line, c.bg, "6px")]),
      n("Stack", "Channels", { flex: "1", padding: "8px", gap: "1px", overflow: "hidden" }, b.app.groups.flatMap((g, gi) => [
        wt(g.label.toUpperCase(), 10.5, c.mute, { fontWeight: "700", letterSpacing: "0.06em", paddingX: "6px", marginTop: gi ? "10px" : "2px", flex: "none" }),
        ...g.channels.flatMap((ch) => chRow(ch.name, flat.find((f) => f.ch === ch)!.i)),
      ])),
    ]);
    const REALDATE = /\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b/;
    const panel = (ch: ChatChannel, i: number) =>
      A(n("Stack", "#" + ch.name, { flex: "1", minWidth: "0px" }, [
        n("Row", "Channel header", { height: "48px", flex: "none", paddingX: "16px", gap: "8px", borderBottomWidth: "1px", borderColor: c.line, alignItems: "center" }, [
          ...(PFX ? [wt(PFX, 16, c.mute)] : []), wt(ch.name, 14.5, c.ink, { fontWeight: "700" }),
          wt(clean(ch.topic), 12, c.mute, { flex: "1" }),
          ...(b.app.members.length ? [A(ic("users", 15, c.mute), { toggle: "memoff" })] : []),
          A(ic("help-circle", 15, c.mute), { go: "safety" }),
        ]),
        A(n("Stack", "Messages", { flex: "1", minHeight: "180px", padding: "16px", gap: "2px", overflow: "hidden", justifyContent: "flex-end" }, [
          ...(ch.messages.some((m) => REALDATE.test(m.time)) ? [] : [wt("Today", 10.5, c.mute, { textAlign: "center", paddingY: "6px", flex: "none" })]),
          ...ch.messages.map(msgRow),
        ]), { feed: "m" + i, bubbleBg: c.accent, bubbleFg: c.accentFg }),
        n("Row", "Composer", { margin: "0 16px 16px", height: "46px", flex: "none", paddingX: "14px", gap: "10px", borderRadius: c.radius, background: c.card, borderWidth: "1px", borderColor: c.line, alignItems: "center" }, [
          ic("plus-circle", 17, c.mute),
          chatInput("m" + i, b.app.composerPlain ? b.app.composer : b.app.composer + " " + PFX + ch.name, 13.5, c.ink, "100%"),
          ic("smile", 16, c.mute),
          A(ic("send", 15, c.accent), { sendFeed: "m" + i }),
        ]),
      ]), { showIf: "ch=" + i });
    const members = A(n("Stack", "Members panel", { width: "218px", flex: "none", background: c.card, borderLeftWidth: "1px", borderColor: c.line, padding: "14px 8px", gap: "2px" }, [
      wt(b.app.membersLabel.toUpperCase() + " - " + b.app.members.length, 10.5, c.mute, { fontWeight: "700", letterSpacing: "0.06em", paddingX: "8px", marginBottom: "6px", flex: "none" }),
      ...b.app.members.map(memberRow),
    ]), { showIf: "!memoff" });
    return screen("app", { width: "100%", flex: "none", background: c.bg, flexDirection: "row", fontFamily: font, alignItems: "stretch" }, [
      rail, sidebar,
      n("Stack", "main", { flex: "1", minWidth: "0px" }, flat.map((f) => panel(f.ch, f.i))),
      members,
    ]);
  })();

  /* ------------------------------------------------------------ assistant */

  const convs: { ch: ChatChannel; i: number }[] = [];
  b.app.groups.forEach((g) => g.channels.forEach((ch) => convs.push({ ch, i: convs.length })));
  const convLabel = (cv: { ch: ChatChannel }) => cv.ch.label ?? (b.app.prefix === "" ? clean(cv.ch.topic) || cv.ch.name : cv.ch.name);

  const convRow = (name: string, i: number, key: string) => [
    A(n("Row", name + " on", { height: "32px", flex: "none", paddingX: "9px", gap: "8px", borderRadius: "7px", background: c.card, alignItems: "center" }, [ic("message", 13, c.accent), wt(name, 13, c.ink, { fontWeight: "600" })]), { showIf: "conv=" + i, searchKey: key }),
    A(n("Row", name, { height: "32px", flex: "none", paddingX: "9px", gap: "8px", borderRadius: "7px", alignItems: "center" }, [ic("message", 13, c.mute), wt(name, 13, c.mute)]), { showIf: "!conv=" + i, set: "conv=" + i, go: "chat", searchKey: key }),
  ];

  const convSidebar = (active: string) =>
    n("Stack", "Sidebar", { width: "248px", flex: "none", minHeight: "100%", background: c.card, borderRightWidth: "1px", borderColor: c.line, padding: "12px 8px", gap: "2px" }, [
      n("Row", "brand", { gap: "8px", alignItems: "center", padding: "2px 8px 10px" }, [logo(c.accent, 14), ...(b.logo.wide ? [] : [wt(b.app.product, 16, c.ink, { fontWeight: "700", letterSpacing: "-0.01em" })])]),
      A(n("Row", "New chat", { height: "36px", flex: "none", paddingX: "10px", gap: "8px", borderRadius: "8px", borderWidth: "1px", borderColor: c.line, alignItems: "center", background: c.bg }, [ic("pen", 13, c.ink), wt("New chat", 13, c.ink, { fontWeight: "600" })]), { go: "app" }),
      n("Stack", "s", { padding: "8px 2px", flex: "none" }, [field("find", "Search chats", "100%", 30, 12.5, c.ink, c.line, c.bg, "6px")]),
      n("Stack", "recents", { flex: "1", gap: "1px", overflow: "hidden" }, convs.flatMap((cv) => convRow(convLabel(cv), cv.i, "find"))),
      n("Stack", "nav", { gap: "1px", borderTopWidth: "1px", borderColor: c.line, paddingTop: "8px" }, [
        ...b.nav.map((l) => lnk(l.label, l.page, l.page === active ? c.ink : c.mute, 13, { paddingX: "9px", paddingY: "6px", fontWeight: l.page === active ? "700" : "500" })),
        A(n("Row", "me", { gap: "8px", padding: "6px 9px", alignItems: "center" }, [wt("Log in", 13, c.ink, { fontWeight: "600" })]), { go: "login" }),
      ]),
    ]);

  const composerCard = (feedId: string, ph: string) =>
    n("Row", "Composer", { width: "100%", maxWidth: "720px", minHeight: "52px", flex: "none", paddingX: "16px", gap: "10px", borderRadius: "16px", background: c.card, borderWidth: "1px", borderColor: c.line, alignItems: "center" }, [
      ic("plus", 16, c.mute),
      chatInput(feedId, ph, 14, c.ink, "100%"),
      A(ic("send", 16, c.accent), { sendFeed: feedId }),
    ]);

  const homeAssistant = screen("app", { width: "100%", minHeight: "100%", background: c.bg, flexDirection: "row", fontFamily: font }, [
    convSidebar("home"),
    n("Stack", "main", { flex: "1", minHeight: "100%", alignItems: "center", justifyContent: "center", padding: "40px", gap: "16px" }, [
      logo(c.accent, 30),
      wt(clean(b.hero.headline) || "What can I help with?", 26, c.ink, { fontWeight: "700", letterSpacing: "-0.01em", textAlign: "center" }),
      A(n("Stack", "Home feed", { width: "100%", maxWidth: "720px", gap: "4px", flex: "none" }, []), { feed: "app", bubbleBg: c.accent, bubbleFg: c.accentFg }),
      composerCard("app", b.app.composer),
      n("Row", "prompts", { gap: "8px", flexWrap: "wrap", justifyContent: "center", maxWidth: "720px" }, (b.app.prompts ?? []).map((p, i) =>
        A(wt(p, 12.5, c.ink, { paddingX: "14px", height: "34px", lineHeight: "34px", borderRadius: "999px", background: c.card, borderWidth: "1px", borderColor: c.line }), { go: "chat", set: "conv=" + i }))),
    ]),
  ]);

  const chatAssistant = screen("chat", { width: "100%", minHeight: "100%", background: c.bg, flexDirection: "row", fontFamily: font }, [
    convSidebar("chat"),
    n("Stack", "main", { flex: "1", minWidth: "0px", minHeight: "100%" }, convs.map((cv) =>
      A(n("Stack", cv.ch.name, { flex: "1", minHeight: "100%" }, [
        n("Row", "head", { height: "52px", flex: "none", paddingX: "20px", gap: "8px", borderBottomWidth: "1px", borderColor: c.line, alignItems: "center" }, [
          wt(convLabel(cv), 14.5, c.ink, { fontWeight: "700", flex: "1" }),
          wt(b.app.prefix === "" ? "" : clean(cv.ch.topic), 12, c.mute),
        ]),
        A(n("Stack", "thread", { flex: "1", padding: "20px", gap: "6px", maxWidth: "860px", width: "100%", alignSelf: "center" }, cv.ch.messages.map(msgRow)), { feed: "c" + cv.i, bubbleBg: c.accent, bubbleFg: c.accentFg }),
        n("Stack", "bottom", { padding: "0 20px 18px", alignItems: "center" }, [composerCard("c" + cv.i, b.app.composer)]),
      ]), { showIf: "conv=" + cv.i }))),
  ]);

  const libraryScreen = screen("explore", { width: "100%", minHeight: "100%", background: c.bg, flexDirection: "row", fontFamily: font }, [
    convSidebar("explore"),
    n("Stack", "main", { flex: "1", padding: "40px", gap: "12px", minHeight: "100%" }, [
      wt("Library", 24, c.ink, { fontWeight: "800", letterSpacing: "-0.01em" }),
      field("q", "Search conversations", "380px", 40, 13.5, c.ink, c.line, c.card, "10px"),
      n("Stack", "list", { gap: "2px", maxWidth: "720px" }, convs.flatMap((cv) => [
        A(n("Row", cv.ch.name, { height: "44px", flex: "none", paddingX: "12px", gap: "10px", borderRadius: "9px", background: c.bg, alignItems: "center" }, [
          ic("message-circle", 14, c.mute),
          wt(convLabel(cv), 13.5, c.ink, { fontWeight: "600", flex: "1" }),
          wt(b.app.prefix === "" ? "" : clean(cv.ch.topic), 12, c.mute),
          ic("chevron-right", 13, c.mute),
        ]), { go: "chat", set: "conv=" + cv.i, searchKey: "q" }),
      ])),
    ]),
  ]);

  /* ---------------------------------------------------------------- agent */

  const agentSide = (active: string) =>
    n("Stack", "Sidebar", { width: "224px", flex: "none", minHeight: "100%", background: c.card, borderRightWidth: "1px", borderColor: c.line, padding: "12px 8px", gap: "2px" }, [
      n("Row", "brand", { gap: "8px", alignItems: "center", padding: "2px 8px 12px" }, [logo(c.accent, 14), ...(b.logo.wide ? [] : [wt(b.app.product, 15.5, c.ink, { fontWeight: "700" })])]),
      ...([["agents", "grid", "Agents"], ["builder", "sliders", "Builder"], ["runs", "activity", "Runs"]] as const).map(([v, i2, l]) =>
        A(n("Row", l, { height: "34px", flex: "none", paddingX: "10px", gap: "9px", borderRadius: "7px", background: active === v ? c.bg : "transparent", alignItems: "center" }, [ic(i2, 14, active === v ? c.accent : c.mute), wt(l, 13, active === v ? c.ink : c.mute, { fontWeight: active === v ? "700" : "500" })]), { go: v })),
      n("Stack", "sp", { flex: "1" }, []),
      ...b.nav.map((l) => lnk(l.label, l.page, c.mute, 13, { paddingX: "10px", paddingY: "5px" })),
      A(n("Row", "me", { gap: "8px", padding: "6px 10px", alignItems: "center" }, [wt("Log in", 13, c.ink, { fontWeight: "600" })]), { go: "login" }),
    ]);

  const homeAgent = screen("agents", { width: "100%", minHeight: "100%", background: c.bg, flexDirection: "row", fontFamily: font }, [
    agentSide("home"),
    n("Stack", "main", { flex: "1", padding: "36px 40px", gap: "14px", minHeight: "100%" }, [
      wt("Agents", 24, c.ink, { fontWeight: "800", letterSpacing: "-0.01em" }),
      n("Row", "grid", { display: "grid", gridColumns: "3", gap: "14px" }, convs.map((cv) =>
        n("Stack", cv.ch.name, { padding: "18px", gap: "8px", borderRadius: c.radius, background: c.card, borderWidth: "1px", borderColor: c.line }, [
          n("Row", "h", { gap: "10px", alignItems: "center" }, [n("Stack", "t", { gap: "1px", flex: "1" }, [wt(convLabel(cv), 14.5, c.ink, { fontWeight: "700" }), wt(cv.ch.messages.length + (cv.ch.messages.length === 1 ? " task" : " tasks"), 11.5, c.mute)])]),
          wt(clean(cv.ch.topic), 12.5, c.mute, { lineHeight: "1.5", minHeight: "38px" }),
          A(wt("Open in builder", 13, c.accentFg, { height: "36px", lineHeight: "36px", borderRadius: "9px", background: c.accent, textAlign: "center", fontWeight: "700" }), { go: "builder", set: "agent=" + cv.i }),
        ]))),
    ]),
  ]);

  const builderAgent = screen("builder", { width: "100%", minHeight: "100%", background: c.bg, flexDirection: "row", fontFamily: font }, [
    agentSide("builder"),
    n("Stack", "main", { flex: "1", minWidth: "0px", minHeight: "100%" }, convs.map((cv) =>
      A(n("Stack", cv.ch.name + " builder", { flex: "1", padding: "32px 40px", gap: "14px", minHeight: "100%" }, [
        n("Row", "head", { gap: "10px", alignItems: "center" }, [wt(convLabel(cv), 20, c.ink, { fontWeight: "800" }), n("Stack", "sp", { flex: "1" }, []), pill("Publish", "runs", c.accent, c.accentFg, { h: 38, size: 13, weight: "700", px: "20px", radius: "9px" })]),
        wt("Name", 12, c.mute, { fontWeight: "700" }),
        field("an" + cv.i, convLabel(cv), "420px", 40, 13.5, c.ink, c.line, c.card, "9px"),
        wt("Instructions", 12, c.mute, { fontWeight: "700" }),
        field("ai" + cv.i, clean(cv.ch.topic) || "What this agent does", "420px", 40, 13.5, c.ink, c.line, c.card, "9px"),
        (b.app.tools ?? []).length ? wt("Tools", 12, c.mute, { fontWeight: "700" }) : n("Box", "sp", { width: "1px", height: "1px" }),
        ...(b.app.tools ?? []).flatMap((t2, j) => [
          A(n("Row", t2.name, { width: "420px", height: "38px", flex: "none", paddingX: "12px", borderRadius: "9px", background: c.card, borderWidth: "1px", borderColor: c.line, alignItems: "center", gap: "8px" }, [
            ic("zap", 13, c.accent), wt(t2.name, 13, c.ink, { flex: "1" }),
            A(wt("On", 12, c.accent, { fontWeight: "700" }), { showIf: "t" + j }),
            A(wt("Off", 12, c.mute, { fontWeight: "700" }), { showIf: "!t" + j }),
          ]), { toggle: "t" + j }),
        ]),
        (b.app.models ?? []).length ? wt("Model", 12, c.mute, { fontWeight: "700" }) : n("Box", "sp", { width: "1px", height: "1px" }),
        ...(b.app.models ?? []).map((m2, j) =>
          A(n("Row", m2.name, { width: "420px", height: "38px", flex: "none", paddingX: "12px", gap: "8px", borderRadius: "9px", background: c.card, borderWidth: "1px", borderColor: c.line, alignItems: "center" }, [
            wt(m2.name, 13, c.ink, { fontWeight: "600", flex: "1" }), wt(clean(m2.note), 11.5, c.mute),
            A(n("Box", "check", { width: "16px", height: "16px", flex: "none" }, [ic("check", 13, c.accent)]), { showIf: "model=" + j }),
          ]), { set: "model=" + j })),
        ...(b.app.testRun ? [
          wt("Test run", 12, c.mute, { fontWeight: "700" }),
          n("Stack", "run example", { width: "420px", padding: "12px 14px", gap: "6px", borderRadius: "9px", background: c.card, borderWidth: "1px", borderColor: c.line, flex: "none" }, [
            wt(b.app.testRun.task, 13, c.ink, { fontWeight: "600" }),
            wt(clean(b.app.testRun.output), 12.5, c.mute, { lineHeight: "1.55" }),
          ]),
          A(n("Stack", "run feed", { width: "420px", minHeight: "60px", maxHeight: "180px", overflow: "hidden", padding: "10px 12px", gap: "4px", borderRadius: "9px", background: c.card, borderWidth: "1px", borderColor: c.line, flex: "none" }, []), { feed: "r" + cv.i, bubbleBg: c.accent, bubbleFg: c.accentFg }),
          n("Row", "run composer", { width: "420px", height: "44px", flex: "none", paddingX: "12px", gap: "8px", borderRadius: "9px", background: c.card, borderWidth: "1px", borderColor: c.line, alignItems: "center" }, [
            chatInput("r" + cv.i, "Give " + convLabel(cv) + " a task", 13, c.ink, "100%"),
            A(ic("play", 14, c.accent), { sendFeed: "r" + cv.i }),
          ]),
        ] : []),
      ]), { showIf: "agent=" + cv.i }))),
  ]);

  const runsAgent = screen("runs", { width: "100%", minHeight: "100%", background: c.bg, flexDirection: "row", fontFamily: font }, [
    agentSide("runs"),
    n("Stack", "main", { flex: "1", padding: "36px 40px", gap: "12px", minHeight: "100%" }, [
      wt("Runs", 24, c.ink, { fontWeight: "800", letterSpacing: "-0.01em" }),
      n("Stack", "rows", { gap: "2px", maxWidth: "760px" }, convs.map((cv) =>
        A(n("Row", cv.ch.name + " run", { height: "46px", flex: "none", paddingX: "12px", gap: "10px", borderRadius: "9px", background: c.card, borderWidth: "1px", borderColor: c.line, alignItems: "center" }, [
          wt(convLabel(cv), 13, c.ink, { fontWeight: "600", width: "180px" }),
          wt(clean(cv.ch.topic), 12, c.mute, { flex: "1" }),
          n("Row", "st", { gap: "5px", alignItems: "center" }, [n("Box", "d", { width: "7px", height: "7px", borderRadius: "999px", background: PRESENCE.online }), wt("Done", 12, c.mute)]),
          wt(cv.ch.messages[cv.ch.messages.length - 1]?.time ?? "", 11.5, c.mute),
        ]), { go: "builder", set: "agent=" + cv.i }))),
    ]),
  ]);

  /* ------------------------------------------------------------- assemble */

  const byMode: Record<ChatBrand["mode"], ForgeNode[]> = {
    workspace: [homeScreen, appScreen, ...(b.communities.length ? [exploreScreen] : []), ...(b.plans.length ? [plansScreen] : []), ...(b.download.length ? [downloadScreen] : []), safetyScreen, loginScreen],
    assistant: [homeScreen, homeAssistant, chatAssistant, libraryScreen, ...(b.plans.length ? [plansScreen] : []), ...(b.download.length ? [downloadScreen] : []), safetyScreen, loginScreen],
    agent: [homeScreen, homeAgent, builderAgent, runsAgent, ...(b.plans.length ? [plansScreen] : []), ...(b.download.length ? [downloadScreen] : []), safetyScreen, loginScreen],
  };
  const root = page(b.name, c.bg, "column", byMode[b.mode], font, "home");
  root.props.init = "ch=0;dl=0;conv=0;agent=0;model=0" + (b.app.tools ?? []).map((t2, j) => (t2.on ? ";t" + j + "=1" : "")).join("");
  return root;
}

const HEX = /^#[0-9a-fA-F]{6}$/;
const KNOWN_PAGES = new Set(["home", "app", "agents", "chat", "explore", "plans", "download", "safety", "builder", "runs", "login"]);

/** Validate one chat brand JSON. Returns a list of problems; empty means usable. */
export function validateChatBrand(b: ChatBrand): string[] {
  const errs: string[] = [];
  if (!/^[a-z0-9-]+$/.test(b.id ?? "")) errs.push("id must be a slug");
  if (b.domain !== "ai-products") errs.push('domain must be "ai-products"');
  if (!b.name) errs.push("name is required");
  if (!/^https?:\/\//.test(b.site ?? "")) errs.push("site must be a URL");
  if (!["workspace", "assistant", "agent"].includes(b.mode)) errs.push("mode must be workspace, assistant or agent");
  const th = b.theme ?? ({} as ChatBrand["theme"]);
  for (const k of ["bg", "ink", "mute", "line", "card", "accent", "accentFg", "navBg", "navInk", "heroBg", "heroInk"] as const)
    if (!HEX.test(th[k] ?? "")) errs.push("theme." + k + " must be a 6-digit hex color");
  for (const l of b.nav ?? []) if (!KNOWN_PAGES.has(l.page)) errs.push('nav page "' + l.page + '" is not a generator page');
  const groups = b.app?.groups ?? [];
  if (!groups.length) errs.push("app.groups needs at least one group");
  groups.forEach((g, gi) => {
    if (!g.channels?.length) errs.push("group " + gi + " has no channels");
    (g.channels ?? []).forEach((ch, ci) => {
      if (!/^[a-z0-9-]+$/.test(ch.name ?? "")) errs.push("channel name must be a slug (" + gi + "." + ci + ")");

    });
  });
  (b.plans ?? []).forEach((p) => { if (!/\d/.test(p.price ?? "") && p.price !== "Free") errs.push("plan " + p.name + " price must carry an amount or be Free"); });
  if (b.verified === "yes" && !(b.assets?.sources ?? []).length) errs.push("verified yes needs at least one asset source");
  return errs;
}

/** Registry wiring: families expose build(b). */
export const build = chatSite;
