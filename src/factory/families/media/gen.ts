/**
 * MEDIA family generator: streaming video and music.
 * One brand JSON -> a multi-page ForgeNode app that mirrors the real service.
 * music = dark sidebar app (home / search / title / plans / account / sign-in / checkout / done + player bar)
 * video = top-nav streaming site (home / browse / title / player / plans / account / search / sign-in / checkout / done)
 * mode "subscribe": plan selection -> checkout. mode "store": real cart (cartAdd/cartList/cartTotal/cartClear).
 * LOCKED parts: sign-in and payment only. They carry prop lock="signin"|"payment" and
 * ENABLE-HERE comments for the integrator; no lock wording is ever rendered on the page.
 * Pattern follows src/factory/food.ts; helpers from src/lib/ast/templates/kit2.ts.
 */
import type { ForgeNode } from "@/lib/ast/types";
import { n, wt, ic, A, AUTO, pill, screen, page, field, grad, tile, SANS, SERIF, chatInput } from "@/lib/ast/templates/kit2";
import type { MediaBrand, Title, Plan } from "./schema";

/** No pause glyph in the icon set: two bars, like the real apps. */
const pauseIc = (size: number, color: string) =>
  n("Row", "Pause icon", { gap: `${Math.round(size / 3)}px`, alignItems: "center", justifyContent: "center", width: `${size}px`, height: `${size}px` }, [0, 1].map((i) => n("Box", "bar" + i, { width: `${Math.round(size / 3.4)}px`, height: `${size}px`, background: color, borderRadius: "1px" })));

/** One-line ellipsis for any title/artist/track that can overflow. */
const elip = { whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" };

/**
 * Word-boundary clip with an ellipsis. The shared style map has no text-overflow key,
 * so long names are shortened here and never cut mid-word; elip stays as the CSS backstop.
 */
const clip = (str: string, px: number, size: number, bold = true): string => {
  const w = (ch: string) => (ch === " " ? 0.28 : /[A-Z0-9]/.test(ch) ? 0.68 : /[.,'':;()-]/.test(ch) ? 0.3 : 0.52) * size * (bold ? 1.05 : 1);
  const width = (x: string) => Array.from(x).reduce((a, ch) => a + w(ch), 0);
  if (width(str) <= px) return str;
  let out = "";
  for (const word of str.split(" ")) {
    const cand = out ? out + " " + word : word;
    if (width(cand + "\u2026") > px) {
      if (out) return out + "\u2026";
      let cut = ""; // one word wider than the slot: character ellipsis, like CSS
      for (const ch of Array.from(word)) { if (width(cut + ch + "\u2026") > px) break; cut += ch; }
      return cut + "\u2026";
    }
    out = cand;
  }
  return out + "\u2026";
};

export function mediaSite(b: MediaBrand, strip = false): ForgeNode {
  const c = b.theme;
  const font = c.fontFamily ?? (c.font === "serif" ? SERIF : SANS);
  const hfont = c.headFont ?? font; // heading family per font contract (theme.headFont)
  const hw = c.headWeight ?? "800";
  const img = (u?: string) => (strip ? undefined : u);
  const music = b.kind === "music";
  const flag = music ? "album" : "title"; // selection flag key
  const store = b.mode === "store";
  const showCart = store && ((b.nav ?? []) as { label: string }[]).some((l) => /^(cart|basket|bag|trolley)$/i.test(l.label.trim()));

  /** Every route this kind+mode renders; used to view-gate nav self-links. */
  const views = music
    ? store ? ["home", "search", "title", "cart", "signin", "done"] : ["home", "search", "title", "plans", "account", "signin", "checkout", "done"]
    : store ? ["home", "browse", "title", "player", "search", "cart", "signin", "done"] : ["home", "browse", "title", "player", "search", "plans", "account", "signin", "checkout", "done"];
  const others = (v: string) => views.filter((x) => x !== v).join("|");
  /** True when the brand's nav/footer band is light (e.g. Vimeo's real header is a light bar): text and logo switch to dark ink. */
  const lightNav = (() => { const m = /^#?([0-9a-f]{6})$/i.exec(c.navBg.trim()); if (!m) return false; const v = parseInt(m[1], 16); return (0.2126 * (v >> 16) + 0.7152 * ((v >> 8) & 255) + 0.0722 * (v & 255)) / 255 > 0.6; })();
  const navMute = lightNav ? "#5a6b7a" : c.mute;
  const navLine = lightNav ? "#e3e8ec" : c.line;
  /** Renders `make()` as a link on every route except `go`, where it renders as plain content: no dead self-links. A factory is required: A() mutates node props, so one node cannot serve both variants. */
  const navSelf = (make: () => ForgeNode, go: string) => [A(make(), { go, view: others(go) }), A(make(), { view: go })];
  /** Text nav link with a bold non-link active state on its own route. */
  const navLnk = (label: string, go: string, size: number, extra: Record<string, string> = {}) => [
    A(wt(label, size, c.navInk, { fontWeight: "600", ...extra }), { go, view: others(go) }),
    A(wt(label, size, c.navInk, { fontWeight: "800", ...extra }), { view: go }),
  ];

  const logoNode = (h: number, ink: string) =>
    img(b.logo.image)
      ? n("Image", b.name + " logo", { height: `${h}px`, width: "auto", maxWidth: "150px", objectFit: "contain", background: "transparent", borderWidth: "0px", borderRadius: "0px" }, [], { src: b.logo.image!, alt: b.name })
      : wt(b.logo.text, h > 30 ? 24 : 20, ink, { fontFamily: font, fontWeight: "800", letterSpacing: "-0.02em" });

  const cover = (t: Title, size: number, radius: string) =>
    img(t.image)
      ? n("Image", t.name + " cover", { width: `${size}px`, height: `${size}px`, flex: "none", objectFit: "cover", borderRadius: radius, background: c.line, borderWidth: "0px" }, [], { src: t.image!, alt: t.name })
      : tile("cover", `${size}px`, `${size}px`, grad(c.card, c.line, 150), radius, [], { flex: "none" });

  const poster = (t: Title, w: number, h: number) =>
    img(t.image)
      ? n("Image", t.name + " poster", { width: `${w}px`, height: `${h}px`, flex: "none", objectFit: "cover", borderRadius: "10px", background: c.line, borderWidth: "0px" }, [], { src: t.image!, alt: t.name })
      : tile("poster", `${w}px`, `${h}px`, grad(c.card, c.line, 160), "10px", [], { flex: "none" });

  /** Title card used in rails and grids. Click selects the title and opens its page. */
  const titleCard = (t: Title, wide: boolean) =>
    music
      ? A(n("Stack", t.name, { width: wide ? "300px" : "184px", flex: "none", gap: "10px", padding: "14px", borderRadius: "12px", background: c.card, borderWidth: "1px", borderColor: c.line }, [
        cover(t, wide ? 272 : 156, "8px"),
        wt(clip(t.name, wide ? 250 : 146, 14.5), 14.5, c.ink, { fontWeight: "700", ...elip }),
        wt(clip(t.artist, wide ? 250 : 146, 12.5, false), 12.5, c.mute, { ...elip }),
      ]), { set: `${flag}=${t.id};track=1`, go: "title", searchKey: "q" })
      : A(n("Stack", t.name, { flex: "1 1 184px", minWidth: "184px", gap: "10px", padding: "14px", borderRadius: "12px", background: c.card, borderWidth: "1px", borderColor: c.line }, [
        img(t.image)
          ? n("Image", t.name + " poster", { width: "100%", height: "224px", objectFit: "cover", borderRadius: "10px", background: c.line, borderWidth: "0px" }, [], { src: t.image!, alt: t.name })
          : tile("poster", "100%", "224px", grad(c.card, c.line, 160), "10px", []),
        wt(t.name, 14.5, c.ink, { fontWeight: "700", lineHeight: "1.3", minHeight: "38px" }),
        wt(t.meta, 12.5, c.mute, { lineHeight: "1.35", minHeight: "34px" }),
      ]), { set: `${flag}=${t.id};track=1`, go: "title", searchKey: "q" });

  const railRow = (title: string, ids: string[]) =>
    n("Stack", title, { gap: "14px", width: "100%" }, [
      wt(title, 21, c.ink, { fontFamily: hfont, fontWeight: hw, letterSpacing: "-0.01em" }),
      n("Row", title + " row", { gap: "16px", width: "100%", overflowX: "auto", paddingBottom: "8px", alignItems: "stretch" }, ids.map((id) => titleCard(b.titles.find((x) => x.id === id)!, false))),
    ]);

  /** Conditional icons must sit in a wrapper: the export cannot put showIf on an SVG node. */
  const showIcon = (node: ForgeNode, cond: string) => A(n("Box", "cond", { display: "flex", alignItems: "center", justifyContent: "center" }, [node]), { showIf: cond });

  /** Play / pause circle. Toggles the "playing" flag; both states are real interactions. */
  const playButton = (size: number, extraSet?: string) =>
    A(n("Box", "Play", { width: `${size}px`, height: `${size}px`, flex: "none", borderRadius: "999px", background: c.accent, display: "flex", alignItems: "center", justifyContent: "center" }, [
      showIcon(ic("play", Math.round(size / 2.4), c.accentFg), "!playing"),
      showIcon(pauseIc(Math.round(size / 2.6), c.accentFg), "playing"),
    ]), extraSet ? { set: extraSet } : { toggle: "playing" });

  /* ------------------------------------------------------------------ shared screens */

  const searchScreen = screen("search", { padding: "28px 32px", gap: "22px" }, [
    wt("Search", 30, c.ink, { fontFamily: hfont, fontWeight: hw, letterSpacing: "-0.02em" }),
    n("Row", "Search field", { width: "420px", height: "48px", paddingX: "16px", gap: "10px", borderRadius: "999px", borderWidth: "1px", borderColor: c.line, background: c.card, alignItems: "center" }, [ic("search", 16, c.mute), chatInput("q", music ? "What do you want to listen to?" : "Search titles", 14.5, c.ink, "100%")]),
    wt("Browse all", 20, c.ink, { fontFamily: hfont, fontWeight: hw }),
    n("Row", "Results", { gap: "16px", flexWrap: "wrap" }, b.titles.map((t) => titleCard(t, false))),
  ]);

  /** Plan card. The currently selected plan renders as a static selected card (accent border, badge): clicking it would be a dead control. */
  const planCard = (p: Plan) => {
    const card = (sel: boolean) => n("Stack", p.name, { flex: "1", minWidth: "210px", padding: "22px 22px", gap: "10px", borderRadius: "14px", borderWidth: "2px", borderColor: p.hot || sel ? c.accent : c.line, background: c.card }, [
      n("Row", "plan head", { justifyContent: "space-between", alignItems: "center" }, [
        wt(p.name, 17, c.ink, { fontWeight: "800" }),
        ...(sel ? [n("Row", "Selected", { gap: "5px", alignItems: "center" }, [ic("check-circle", 14, c.accent), wt("Selected", 12, c.accent, { fontWeight: "700" })])] : []),
      ]),
      ...(p.hot ? [wt(b.promo ?? "", 12, c.accent, { fontWeight: "700" })] : []),
      n("Row", "price", { alignItems: "flex-end", gap: "5px" }, [wt("$" + p.price, 30, c.ink, { fontFamily: hfont, fontWeight: hw, letterSpacing: "-0.02em" }), wt(p.per, 12, c.mute, { paddingBottom: "6px" })]),
      wt(p.blurb, 12.5, c.mute, { lineHeight: "1.45", minHeight: "34px" }),
      ...p.feats.slice(0, 4).map((f) => n("Row", f, { gap: "8px", alignItems: "flex-start" }, [ic("check", 13, c.accent), wt(f, 12.5, c.ink, { flex: "1", lineHeight: "1.4" })])),
      wt(p.cta, 13.5, p.hot ? c.accentFg : c.ink, { height: "42px", lineHeight: "42px", marginTop: "4px", borderRadius: "999px", background: p.hot ? c.accent : "transparent", borderWidth: "1px", borderColor: p.hot ? c.accent : c.line, textAlign: "center", fontWeight: "700" }),
    ]);
    return [
      A(card(false), { set: `plan=${p.id}`, showIf: `!plan=${p.id}` }),
      A(card(true), { showIf: `plan=${p.id}` }),
    ];
  };

  const plansScreen = screen("plans", { padding: "36px 32px", gap: "24px" }, [
    wt(music ? "Pick your Premium" : "Choose your plan", 36, c.ink, { fontFamily: hfont, fontWeight: hw, letterSpacing: "-0.02em" }),
    wt((() => { const f = b.about.body.split(". ")[0]; return /[.!?]$/.test(f) ? f : f + "."; })(), 15, c.mute, { lineHeight: "1.5" }),
    n("Row", "Plans", { gap: "14px", flexWrap: "wrap", alignItems: "stretch" }, b.plans.flatMap(planCard)),
    A(wt("Continue with the selected plan", 14.5, c.accentFg, { height: "48px", lineHeight: "48px", width: "340px", borderRadius: "999px", background: c.accent, textAlign: "center", fontWeight: "700" }), { go: "checkout" }),
    ...(b.features.length ? [n("Stack", "Features", { gap: "16px", paddingTop: "12px", width: "100%" }, [
      wt("Why go " + (music ? "Premium" : "paid") + "?", 22, c.ink, { fontFamily: hfont, fontWeight: hw }),
      n("Row", "Feature grid", { gap: "14px", width: "100%", alignItems: "stretch" }, b.features.map((f) => n("Stack", f.title, { flex: "1 1 0px", minWidth: "0px", gap: "6px", padding: "18px", borderRadius: "12px", borderWidth: "1px", borderColor: c.line, background: c.card }, [ic("check-circle", 16, c.accent), wt(f.title, 14.5, c.ink, { fontWeight: "700" }), wt(f.body, 12.5, c.mute, { lineHeight: "1.45" })]))),
    ])] : []),
  ]);

  const accountScreen = screen("account", { padding: "36px 32px", gap: "20px" }, [
    wt("Account overview", 32, c.ink, { fontFamily: hfont, fontWeight: hw, letterSpacing: "-0.02em" }),
    n("Stack", "Profile", { width: "460px", gap: "4px", padding: "22px", borderRadius: "14px", borderWidth: "1px", borderColor: c.line, background: c.card }, [
      n("Row", "who", { gap: "14px", alignItems: "center", paddingBottom: "12px" }, [wt(b.name + " member", 16, c.ink, { fontWeight: "700" })]),
      wt("Your plan", 12, c.mute, { paddingTop: "8px" }),
      ...b.plans.map((p) => A(wt(p.name + " - $" + p.price + " " + p.per, 14.5, c.ink, { fontWeight: "600", paddingY: "4px" }), { showIf: `plan=${p.id}` })),
      n("Row", "actions", { gap: "10px", paddingTop: "14px" }, [pill("Change plan", "plans", c.accent, c.accentFg, { h: 40, weight: "700" }), pill("Log out", "signin", "transparent", c.ink, { h: 40, line: c.line, weight: "600" })]),
    ]),
  ]);

  /* ENABLE-HERE: sign-in. Replace this display-only screen with the brand's real auth. */
  const signinScreen = A(screen("signin", { padding: "60px 32px", gap: "16px", alignItems: "center" }, [
    n("Stack", "Sign-in panel", lightNav ? { width: "440px", padding: "36px 40px", gap: "16px", alignItems: "center", borderRadius: "16px", borderWidth: "1px", borderColor: "#e3e8ec", background: "#ffffff" } : { gap: "16px", alignItems: "center" }, [
      A(logoNode(34, c.ink), { go: "home" }),
      wt("Log in to " + b.name, 26, lightNav ? "#141a20" : c.ink, { fontFamily: hfont, fontWeight: hw }),
      n("Row", "Email field", { width: "360px", height: "48px", paddingX: "16px", borderRadius: "10px", borderWidth: "1px", borderColor: lightNav ? "#d7dee4" : c.line, background: lightNav ? "#f2f5f7" : c.card, alignItems: "center" }, [chatInput("login", "Email or username", 14.5, lightNav ? "#141a20" : c.ink, "100%")]),
      A(wt("Continue", 14.5, c.accentFg, { width: "360px", height: "48px", lineHeight: "48px", borderRadius: "999px", background: c.accent, textAlign: "center", fontWeight: "700" }), { go: "home" }),
    ]),
  ]), { lock: "signin" });

  /* ENABLE-HERE: payment. Replace the display-only summary with the brand's real checkout. */
  const checkoutScreen = A(screen("checkout", { padding: "40px 32px", gap: "18px", alignItems: "center" }, [
    wt("Checkout", 32, c.ink, { fontFamily: hfont, fontWeight: hw, letterSpacing: "-0.02em" }),
    n("Stack", "Order summary", { width: "440px", gap: "10px", padding: "24px", borderRadius: "14px", borderWidth: "1px", borderColor: c.line, background: c.card }, [
      wt("Order summary", 15, c.ink, { fontFamily: hfont, fontWeight: hw, paddingBottom: "6px" }),
      ...b.plans.map((p) => A(n("Row", p.name + " line", { justifyContent: "space-between" }, [wt(p.name, 14, c.ink, { fontWeight: "600" }), wt("$" + p.price + " " + p.per, 14, c.ink)]), { showIf: `plan=${p.id}` })),
      n("Row", "card row", { gap: "10px", alignItems: "center", paddingY: "10px", borderTopWidth: "1px", borderColor: c.line }, [ic("credit-card", 15, c.mute), wt("Card details", 13, c.mute)]),
      A(wt("Confirm subscription", 14.5, c.accentFg, { height: "46px", lineHeight: "46px", borderRadius: "999px", background: c.accent, textAlign: "center", fontWeight: "700" }), { go: "done" }),
    ]),
  ]), { lock: "payment" });

  const doneScreen = screen("done", { padding: "70px 32px", gap: "14px", alignItems: "center" }, [
    ic("check-circle", 54, c.accent),
    wt("You are all set.", 30, c.ink, { fontFamily: hfont, fontWeight: hw }),
    ...b.plans.map((p) => A(wt("Your plan: " + p.name + " - $" + p.price + " " + p.per, 14.5, c.mute), { showIf: `plan=${p.id}` })),
    pill(music ? "Start listening" : "Start watching", "home", c.accent, c.accentFg, { h: 48, size: 15, weight: "700", px: "30px" }),
  ]);

  /* ------------------------------------------------------------------ music screens */

  const quickPick = (t: Title) =>
    A(n("Row", t.name, { width: "31%", minWidth: "240px", flex: "none", gap: "0px", alignItems: "center", borderRadius: "8px", background: c.card, overflow: "hidden", borderWidth: "1px", borderColor: c.line }, [
      cover(t, 72, "0px"),
      wt(clip(t.name, 220, 13.5), 13.5, c.ink, { fontWeight: "700", paddingX: "12px", flex: "1", minWidth: "0px", ...elip }),
    ]), { set: `${flag}=${t.id};track=1`, go: "title" });

  const musicHome = screen("home", { padding: "24px 32px", gap: "30px" }, [
    wt(b.hero.headline, 30, c.ink, { fontFamily: hfont, fontWeight: hw, letterSpacing: "-0.02em" }),
    n("Row", "Quick picks", { gap: "12px", flexWrap: "wrap", width: "100%" }, b.titles.slice(0, 6).map(quickPick)),
    ...b.rails.map((r) => railRow(r.title, r.refs)),
    ...(b.promo ? [n("Row", "Promo", { width: "100%", padding: "26px 28px", borderRadius: "14px", background: grad(c.accent, c.accent + "88", 120), alignItems: "center", justifyContent: "space-between" }, [
      n("Stack", "promo copy", { gap: "4px" }, [wt(b.promo, 20, c.accentFg, { fontFamily: hfont, fontWeight: hw }), wt(b.hero.sub, 13, c.accentFg, { opacity: "0.9" })]),
      pill(b.hero.cta, "plans", c.accentFg, c.accent, { h: 44, weight: "800" }),
    ])] : []),
  ]);

  const trackRow = (t: Title, i: number) => {
    const tr = t.tracks[i];
    const row = (active: boolean) => n("Row", tr.name, { gap: "14px", alignItems: "center", paddingX: "14px", height: "46px", borderRadius: "8px", ...(active ? { background: c.card } : {}) }, [
      wt(String(i + 1), 13, active ? c.accent : c.mute, { width: "18px", textAlign: "right" }),
      wt(clip(tr.name, 700, 14, false), 14, active ? c.accent : c.ink, { flex: "1", minWidth: "0px", fontWeight: "500", ...elip }),
      wt(tr.dur, 12.5, c.mute),
    ]);
    // Every path onto a title page sets track=1, so on this album's page the row is active iff track=i+1.
    return [
      A(row(false), { set: `${flag}=${t.id};track=${i + 1};playing=1`, showIf: `!track=${i + 1}` }),
      A(row(true), { showIf: `track=${i + 1}` }),
    ];
  };

  const musicTitle = screen("title", { padding: "0px 0px 30px", gap: "0px" }, b.titles.map((t) =>
    A(n("Stack", t.name + " page", { width: "100%" }, [
      n("Row", "Header", { gap: "26px", alignItems: "flex-end", padding: "60px 32px 26px", background: grad(c.card, c.bg, 170) }, [
        cover(t, 200, "10px"),
        n("Stack", "meta", { gap: "8px", flex: "1", minWidth: "0" }, [
          wt(t.kind === "album" ? "Album" : t.kind === "playlist" ? "Playlist" : t.kind === "film" ? "Film" : "Series", 12.5, c.ink, { fontWeight: "700" }),
          wt(t.name, 44, c.ink, { fontFamily: hfont, fontWeight: hw, letterSpacing: "-0.02em", lineHeight: "1.05" }),
          n("Row", "byline", { gap: "8px", alignItems: "center" }, [
            wt(t.artist, 13.5, c.ink, { fontWeight: "700" }),
            wt("  -  " + t.year + "  -  " + t.meta, 13, c.mute),
          ]),
        ]),
      ]),
      n("Stack", "Body", { padding: "12px 32px", gap: "4px" }, [
        n("Row", "Actions", { gap: "18px", alignItems: "center", paddingY: "14px" }, [
          A(playButton(52), { set: `${flag}=${t.id};track=1;playing=1` }),
          ...(store ? [buyButton(t, "150px"), ...(t.price ? [wt("$" + t.price, 16, c.ink, { fontWeight: "800" })] : [])] : []),
          A(n("Row", "Save", { gap: "0px", alignItems: "center" }, [
            showIcon(ic("heart", 24, c.mute), `!save-${t.id}`),
            showIcon(ic("heart", 24, c.accent), `save-${t.id}`),
          ]), { toggle: `save-${t.id}` }),
        ]),
        n("Row", "List head", { gap: "14px", paddingX: "14px", paddingBottom: "8px", borderBottomWidth: "1px", borderColor: c.line }, [wt("#", 12, c.mute, { width: "18px", textAlign: "right" }), wt("Title", 12, c.mute, { flex: "1" }), wt("Time", 12, c.mute)]),
        ...t.tracks.flatMap((_, i) => trackRow(t, i)),
        ...(t.line ? [wt(t.line, 11.5, c.mute, { paddingTop: "14px" })] : []),
      ]),
    ]), { showIf: `${flag}=${t.id}` })));

  /** Persistent player bar. Per-title now-playing variants via showIf; play/pause toggles. */
  const playerBar = n("Row", "Player bar", { width: "100%", height: "76px", flex: "none", paddingX: "18px", gap: "16px", alignItems: "center", background: c.navBg, borderTopWidth: "1px", borderColor: c.line }, [
    ...b.titles.flatMap((t) => {
      const np = (name: string) => n("Row", "Now playing " + name, { gap: "12px", alignItems: "center", width: "300px", minWidth: "0" }, [
        cover(t, 52, "6px"),
        n("Stack", "np meta", { gap: "2px", minWidth: "0" }, [wt(clip(name, 228, 13), 13, c.ink, { fontWeight: "600", ...elip }), wt(clip(t.artist, 228, 11.5, false), 11.5, c.mute, { ...elip })]),
      ]);
      return t.tracks.length
        ? t.tracks.map((tr, i) => A(np(tr.name), { showIf: `${flag}=${t.id}&track=${i + 1}` }))
        : [A(np(t.name), { showIf: `${flag}=${t.id}` })];
    }),
    n("Stack", "controls", { flex: "1", gap: "6px", alignItems: "center" }, [
      n("Row", "buttons", { gap: "18px", alignItems: "center" }, [ic("chevrons-left", 16, c.mute), playButton(34), ic("chevrons-right", 16, c.mute)]),
      n("Row", "scrubber", { gap: "10px", alignItems: "center", width: "70%", maxWidth: "560px" }, [
        wt("0:00", 11, c.mute),
        n("Box", "bar", { flex: "1", height: "4px", borderRadius: "2px", background: c.line }, [n("Box", "fill", { width: "18%", height: "4px", borderRadius: "2px", background: c.mute })]),
        wt("0:30", 11, c.mute),
      ]),
    ]),
    n("Row", "right", { gap: "14px", alignItems: "center", width: "200px", justifyContent: "flex-end" }, [ic("list", 15, c.mute), ic("speaker", 15, c.mute), A(pill("Upgrade", "plans", c.accent, c.accentFg, { h: 32, size: 12, weight: "800", px: "14px" }), { view: others("plans") })]),
  ]);

  const sidebar = n("Stack", "Sidebar", { width: "248px", flex: "none", padding: "20px 12px", gap: "4px", background: c.navBg, borderRightWidth: "1px", borderColor: c.line }, [
    n("Box", "logo wrap", { paddingX: "10px", paddingBottom: "16px" }, navSelf(() => logoNode(26, c.navInk), "home")),
    ...(b.nav ?? [{ label: "Home", go: "home" }, { label: "Search", go: "search" }, showCart ? { label: "Cart", go: "cart" } : { label: "Premium", go: "plans" }, ...(showCart ? [] : [{ label: "Account", go: "account" }])]).filter((x) => views.includes(x.go)).flatMap((x) => sideItemMusic(x.label, x.go, ({ home: "home", search: "search", plans: "credit-card", cart: "cart", account: "user" } as Record<string, string>)[x.go] ?? "home")),
    wt("YOUR LIBRARY", 11, c.mute, { paddingX: "10px", paddingTop: "16px", paddingBottom: "6px", letterSpacing: "0.08em", fontWeight: "700" }),
    ...b.titles.slice(0, 6).flatMap((t) => [
      A(n("Row", t.name, { gap: "10px", alignItems: "center", paddingX: "10px", paddingY: "5px", borderRadius: "8px" }, [cover(t, 40, "5px"), n("Stack", "t", { gap: "1px", minWidth: "0" }, [wt(clip(t.name, 146, 12.5), 12.5, c.navInk, { fontWeight: "600", ...elip }), wt(clip(t.artist, 146, 11, false), 11, c.mute, { ...elip })])]), { set: `${flag}=${t.id};track=1`, go: "title", showIf: `!${flag}=${t.id}` }),
      A(n("Row", t.name, { gap: "10px", alignItems: "center", paddingX: "10px", paddingY: "5px", borderRadius: "8px", background: c.card }, [cover(t, 40, "5px"), n("Stack", "t", { gap: "1px", minWidth: "0" }, [wt(clip(t.name, 146, 12.5), 12.5, c.accent, { fontWeight: "800", ...elip }), wt(clip(t.artist, 146, 11, false), 11, c.mute, { ...elip })])]), { showIf: `${flag}=${t.id}` }),
    ]),
  ]);

  function sideItemMusic(label: string, go: string, icon: string) {
    const row = (active: boolean) => n("Row", label, { gap: "12px", alignItems: "center", paddingX: "10px", height: "38px", borderRadius: "8px", ...(active ? { background: c.card } : {}) }, [ic(icon, 16, active ? c.accent : c.navInk), wt(label, 13.5, active ? c.accent : c.navInk, { fontWeight: active ? "800" : "600" })]);
    return [A(row(false), { go, view: others(go) }), A(row(true), { view: go })];
  }

  /* ------------------------------------------------------------------ video screens */

  const feat = b.titles[0];
  const videoHome = screen("home", { padding: "0px 0px 34px", gap: "26px" }, [
    n("Stack", "Billboard", { width: "100%", minHeight: "440px", justifyContent: "flex-end", padding: "40px", gap: "14px", background: img(feat.image) ? c.heroBg : grad(c.heroBg, c.card, 160), position: "relative", overflow: "hidden" }, [
      ...(img(feat.image) ? [n("Image", feat.name + " backdrop", { position: "absolute", top: "0px", left: "0px", width: "100%", height: "100%", objectFit: "cover", objectPosition: b.hero.focus || "50% 50%", opacity: "0.85", borderWidth: "0px", borderRadius: "0px" }, [], { src: feat.image!, alt: feat.name }), n("Box", "scrim", { position: "absolute", top: "0px", left: "0px", width: "100%", height: "100%", background: "linear-gradient(0deg, #000000F2 0%, #000000B8 45%, #00000073 100%)", borderWidth: "0px" }, [])] : []),
      ...(b.promo ? [wt(b.promo, 13, img(feat.image) ? "#ffffff" : c.heroInk, { fontWeight: "700", letterSpacing: "0.04em", position: "relative" })] : []),
      wt(feat.name, 52, img(feat.image) ? "#ffffff" : c.heroInk, { fontFamily: hfont, fontWeight: hw, letterSpacing: "-0.02em", lineHeight: "1.04", position: "relative" }),
      wt(feat.meta, 13.5, img(feat.image) ? "#ffffff" : c.heroInk, { opacity: "0.85", fontWeight: "600", position: "relative" }),
      wt(feat.desc, 14.5, img(feat.image) ? "#ffffff" : c.heroInk, { lineHeight: "1.5", width: "560px", opacity: "0.9", position: "relative" }),
      n("Row", "ctas", { gap: "12px", paddingTop: "10px", position: "relative" }, [
        A(wt(b.hero.cta, 14.5, c.accentFg, { height: "46px", lineHeight: "46px", paddingX: "26px", borderRadius: "8px", background: c.accent, textAlign: "center", fontWeight: "700" }), { set: `${flag}=${feat.id}`, go: "player" }),
        A(wt(b.hero.cta2, 14.5, img(feat.image) ? "#ffffff" : c.heroInk, { height: "44px", lineHeight: "44px", paddingX: "24px", borderRadius: "8px", borderWidth: "1px", borderColor: img(feat.image) ? "#ffffff" : c.heroInk, textAlign: "center", fontWeight: "600" }), { set: `${flag}=${feat.id}`, go: "title" }),
      ]),
    ]),
    n("Stack", "Rails", { gap: "26px", paddingX: "40px" }, b.rails.map((r) => railRow(r.title, r.refs))),
  ]);

  const videoBrowse = screen("browse", { padding: "30px 40px", gap: "26px" }, [
    wt("Browse", 30, c.ink, { fontFamily: hfont, fontWeight: hw, letterSpacing: "-0.02em" }),
    ...b.rails.map((r) => railRow(r.title, r.refs)),
  ]);

  const videoTitle = screen("title", { padding: "0px 0px 30px", gap: "0px" }, b.titles.map((t) =>
    A(n("Stack", t.name + " page", { width: "100%" }, [
      n("Stack", "Backdrop", { width: "100%", minHeight: "340px", justifyContent: "flex-end", padding: "36px 40px", gap: "10px", position: "relative", overflow: "hidden", background: grad(c.card, c.bg, 170) }, [
        ...(img(t.image) ? [n("Image", t.name + " backdrop", { position: "absolute", top: "0px", left: "0px", width: "100%", height: "100%", objectFit: "cover", opacity: "0.85", borderWidth: "0px", borderRadius: "0px" }, [], { src: t.image!, alt: t.name }), n("Box", "scrim", { position: "absolute", top: "0px", left: "0px", width: "100%", height: "100%", background: "linear-gradient(0deg, #000000F2 0%, #000000B0 55%, #0000006E 100%)", borderWidth: "0px" }, [])] : []),
        wt(t.name, 46, img(t.image) ? "#ffffff" : c.ink, { fontFamily: hfont, fontWeight: hw, letterSpacing: "-0.02em", position: "relative" }),
        wt(t.meta + "  -  " + t.artist, 13.5, img(t.image) ? "#ffffff" : c.mute, { fontWeight: "600", position: "relative", ...(img(t.image) ? { opacity: "0.85" } : {}) }),
      ]),
      n("Row", "Detail", { padding: "26px 40px", gap: "40px", alignItems: "flex-start", width: "100%" }, [
        n("Stack", "Detail main", { gap: "16px", flex: "1", minWidth: "0px" }, [
          n("Row", "actions", { gap: "12px", alignItems: "center" }, [
            A(n("Row", "Play", { gap: "10px", alignItems: "center", height: "46px", paddingX: "24px", borderRadius: "8px", background: c.accent }, [ic("play", 15, c.accentFg), wt("Play", 14.5, c.accentFg, { fontWeight: "700" })]), { set: `${flag}=${t.id}`, go: "player" }),
            A(n("Row", "Save", { gap: "0px" }, [showIcon(ic("bookmark", 20, c.mute), `!save-${t.id}`), showIcon(ic("bookmark", 20, c.accent), `save-${t.id}`)]), { toggle: `save-${t.id}` }),
            ...(store ? [buyButton(t, "150px"), ...(t.price ? [wt("$" + t.price, 16, c.ink, { fontWeight: "800" })] : [])] : []),
          ]),
          wt(t.desc, 14.5, c.ink, { lineHeight: "1.55", maxWidth: "640px" }),
          ...(t.tracks.length ? [] : [n("Stack", "Details", { gap: "0px", maxWidth: "640px", paddingTop: "10px" }, [
            wt("Details", 18, c.ink, { fontFamily: hfont, fontWeight: hw, paddingBottom: "8px" }),
            ...([["Type", t.typeLabel || (t.kind === "film" ? "Film" : "Series")], ...(t.meta.includes(t.year) ? [] : [[/season/i.test(t.year) ? "Seasons" : "Year", t.year]]), ["Info", t.meta], ["Watch on", b.name]] as string[][]).filter((r) => r[1]).map((r) => n("Row", r[0], { gap: "12px", paddingY: "12px", borderTopWidth: "1px", borderColor: c.line, alignItems: "flex-start" }, [wt(r[0], 13, c.mute, { width: "90px", flex: "none", fontWeight: "600" }), wt(r[1], 14, c.ink, { flex: "1", minWidth: "0px", lineHeight: "1.4" })])),
          ])]),
          ...(t.tracks.length ? [n("Stack", "Episodes", { gap: "2px", paddingTop: "8px" }, [
            wt("Episodes", 18, c.ink, { fontFamily: hfont, fontWeight: hw, paddingBottom: "8px" }),
            ...t.tracks.map((tr, i) => A(n("Row", tr.name, { gap: "14px", alignItems: "center", paddingX: "14px", height: "46px", borderRadius: "8px", borderBottomWidth: "1px", borderColor: c.line }, [
              wt(String(i + 1), 13, c.mute, { width: "18px", textAlign: "right" }), wt(clip(tr.name, 700, 14, false), 14, c.ink, { flex: "1", minWidth: "0px", fontWeight: "500", ...elip }), wt(tr.dur, 12.5, c.mute),
            ]), { set: `${flag}=${t.id};track=${i + 1}`, go: "player" })),
          ])] : []),
        ]),
        n("Stack", "Info card", { width: "440px", flex: "none", gap: "14px", padding: "16px", borderRadius: "12px", borderWidth: "1px", borderColor: c.line, background: c.card }, [
          ...(img(t.image) ? [n("Image", t.name + " still", { width: "408px", height: "230px", objectFit: "cover", borderRadius: "8px", borderWidth: "0px", background: c.line }, [], { src: (t.poster ?? t.image)!, alt: t.name })] : []),
          ...(t.poster && t.line ? [wt(t.line, 12.5, c.mute, { lineHeight: "1.4" })] : []),
          ...(t.tracks.length ? ([["Type", t.typeLabel || (t.kind === "film" ? "Film" : "Series")], ...(t.meta.includes(t.year) ? [] : [[/season/i.test(t.year) ? "Seasons" : "Year", t.year]]), ["Info", t.meta], ["Watch on", b.name]] as string[][]).filter((r) => r[1]).map((r) => n("Row", r[0], { gap: "12px", paddingY: "8px", borderTopWidth: "1px", borderColor: c.line, alignItems: "flex-start" }, [wt(r[0], 12.5, c.mute, { width: "76px", flex: "none", fontWeight: "600" }), wt(r[1], 13, c.ink, { flex: "1", minWidth: "0px", lineHeight: "1.4" })])) : []),
        ]),
      ]),
      ...(b.titles.length > 1 ? [n("Stack", "More like this", { gap: "14px", padding: "6px 40px 20px" }, [
        wt("More like this", 21, c.ink, { fontFamily: hfont, fontWeight: hw, letterSpacing: "-0.01em" }),
        n("Row", "More like this row", { gap: "16px", width: "100%", overflowX: "auto", paddingBottom: "8px" }, b.titles.filter((x) => x.id !== t.id).slice(0, 6).map((x) => titleCard(x, false))),
      ])] : []),
    ]), { showIf: `${flag}=${t.id}` })));

  const playerScreen = screen("player", { padding: "30px 40px", gap: "18px" }, b.titles.map((t) =>
    A(n("Stack", "Player " + t.name, { gap: "14px" }, [
      n("Row", "head", { gap: "14px", alignItems: "center" }, [
        A(n("Row", "Back", { gap: "8px", alignItems: "center" }, [ic("chevron-left", 16, c.ink), wt("Back", 13.5, c.ink, { fontWeight: "600" })]), { go: "title" }),
        wt(t.name, 20, c.ink, { fontFamily: hfont, fontWeight: hw }), wt(t.meta, 12.5, c.mute),
      ]),
      n("Box", "Frame", { width: "100%", maxWidth: "960px", height: "520px", borderRadius: "14px", background: "#000000", position: "relative", overflow: "hidden", display: "flex", alignItems: "center", justifyContent: "center" }, [
        ...(img(t.image) ? [n("Image", t.name + " still", { position: "absolute", top: "0px", left: "0px", width: "100%", height: "100%", objectFit: "cover", opacity: "0.55", borderWidth: "0px", borderRadius: "0px" }, [], { src: t.image!, alt: t.name })] : []),
        A(n("Box", "big play", { width: "76px", height: "76px", borderRadius: "999px", background: c.accent, display: "flex", alignItems: "center", justifyContent: "center" }, [
          showIcon(ic("play", 32, c.accentFg), "!playing"),
          showIcon(pauseIc(28, c.accentFg), "playing"),
        ]), { toggle: "playing" }),
        n("Box", "progress wrap", { position: "absolute", left: "0px", right: "0px", bottom: "0px", padding: "14px 18px" }, [
          n("Box", "bar", { width: "100%", height: "4px", borderRadius: "2px", background: "#ffffff44" }, [n("Box", "fill", { width: "12%", height: "4px", borderRadius: "2px", background: c.accent })]),
        ]),
      ]),
    ]), { showIf: `${flag}=${t.id}` })));

  /* ------------------------------------------------------------------ store mode (cart) */

  const cartScreen = screen("cart", { padding: "36px 40px", gap: "18px" }, [
    wt("Your cart", 32, c.ink, { fontFamily: hfont, fontWeight: hw, letterSpacing: "-0.02em" }),
    A(n("Stack", "Cart lines", { width: "560px", gap: "10px" }, []), { cartList: "1", cartInk: c.ink, cartLine: c.line, cartAccent: c.accent }),
    A(n("Stack", "Empty", { gap: "8px", width: "560px", padding: "26px", borderRadius: "12px", borderWidth: "1px", borderColor: c.line, background: c.card }, [wt("Your cart is empty.", 15, c.ink, { fontWeight: "700" }), wt("Add something from the catalog to see it here.", 13, c.mute)]), { showIf: "!cart" }),
    n("Row", "Totals", { width: "560px", justifyContent: "space-between", paddingTop: "6px" }, [wt("Subtotal", 16, c.mute), A(wt("0.00", 20, c.ink, { fontFamily: hfont, fontWeight: hw }), { cartTotal: "1", showIf: "cart" })]),
    A(wt("Place order", 15, c.accentFg, { width: "560px", height: "50px", lineHeight: "50px", borderRadius: "999px", background: c.accent, textAlign: "center", fontWeight: "800" }), { go: "done", cartClear: "1", showIf: "cart" }),
  ]);

  const storeDone = screen("done", { padding: "70px 40px", gap: "14px", alignItems: "center" }, [
    ic("check-circle", 54, c.accent),
    wt("Your order is placed.", 30, c.ink, { fontFamily: hfont, fontWeight: hw }),
    wt("Thank you for shopping with " + b.name + ".", 14.5, c.mute),
    pill("Back to the catalog", "home", c.accent, c.accentFg, { h: 48, size: 15, weight: "700", px: "30px" }),
  ]);

  /** Buy button for store mode: real cart line with name, price and cover. */
  function buyButton(t: Title, w?: string) {
    return A(wt((t.price ? "Buy $" + t.price : "Buy"), 13.5, c.accentFg, { height: "40px", lineHeight: "40px", borderRadius: "999px", background: c.accent, textAlign: "center", fontWeight: "800", ...(w ? { width: w } : {}) }), { cartAdd: `${t.name}|$${t.price ?? "0"}|${img(t.image) ?? ""}` });
  }

  /* ------------------------------------------------------------------ shells */

  const musicTopbar = n("Row", "Topbar", { width: "100%", height: "60px", flex: "none", paddingX: "24px", alignItems: "center", gap: "16px", background: c.bg }, [
    n("Row", "Search mini", { width: "300px", height: "38px", paddingX: "12px", gap: "8px", borderRadius: "999px", borderWidth: "1px", borderColor: c.line, background: c.card, alignItems: "center" }, [ic("search", 14, c.mute), chatInput("q", "Search", 13, c.ink, "100%")]),
    n("Row", "right", { marginLeft: "auto", gap: "10px", alignItems: "center" }, [
      ...(showCart ? [n("Row", "Cart link", { gap: "8px", alignItems: "center" }, [wt("Cart", 13.5, c.ink, { fontWeight: "600" }), A(wt("0", 11.5, c.accentFg, { paddingX: "7px", height: "20px", lineHeight: "20px", borderRadius: "999px", background: c.accent, fontWeight: "700" }), { cartCount: "1", showIf: "cart" })])] : []),
      ...(store ? [] : [A(pill(b.promo ? "Upgrade" : b.hero.cta, "plans", c.accent, c.accentFg, { h: 34, size: 12.5, weight: "800", px: "16px" }), { view: others("plans") })]),
      ...navSelf(() => n("Box", "avatar", { width: "34px", height: "34px", borderRadius: "999px", background: c.card, borderWidth: "1px", borderColor: c.line, display: "flex", alignItems: "center", justifyContent: "center" }, [ic("user", 15, c.mute)]), store ? "signin" : "account"),
    ]),
  ]);
  if (showCart) A(musicTopbar.children[1].children[0], { go: "cart", view: others("cart") });

  const musicApp = n("Row", "Shell", { flex: "1", width: "100%", alignItems: "stretch", height: store ? "100vh" : "calc(100vh - 76px)", overflow: "hidden" }, [
    sidebar,
    n("Stack", "Main", { flex: "1", minWidth: "0", width: "100%", height: "100%", overflowY: "auto" }, [
      musicTopbar,
      musicHome, searchScreen, musicTitle,
      ...(store ? [cartScreen, signinScreen, storeDone] : [plansScreen, accountScreen, signinScreen, checkoutScreen, doneScreen]),
    ]),
  ]);

  const videoNav = n("Row", "Navigation", { width: "100%", height: "64px", flex: "none", paddingX: "40px", alignItems: "center", gap: "26px", background: c.navBg, borderBottomWidth: "1px", borderColor: navLine }, [
    ...navSelf(() => logoNode(26, c.navInk), "home"),
    n("Row", "Links", { gap: "22px", marginLeft: "12px" }, (b.nav ?? [{ label: "Home", go: "home" }, { label: "Browse", go: "browse" }, { label: "Search", go: "search" }]).filter((x) => views.includes(x.go)).flatMap((x) => navLnk(x.label, x.go, 14))),
    n("Row", "Right", { marginLeft: "auto", gap: "14px", alignItems: "center" }, [
      ...(showCart ? [A(n("Row", "Cart link", { gap: "8px", alignItems: "center" }, [wt("Cart", 13.5, c.navInk, { fontWeight: "600" }), A(wt("0", 11.5, c.accentFg, { paddingX: "7px", height: "20px", lineHeight: "20px", borderRadius: "999px", background: c.accent, fontWeight: "700" }), { cartCount: "1", showIf: "cart" })]), { go: "cart", view: others("cart") })] : []),
      ...navLnk("Sign in", "signin", 13.5),
      ...(store ? [] : [...navLnk("Account", "account", 13.5), A(pill(b.hero.cta, "plans", c.accent, c.accentFg, { h: 38, size: 13, weight: "700" }), { view: others("plans") })]),
    ]),
  ]);

  const footer = n("Row", "Footer", { width: "100%", flex: "none", padding: "24px 40px", gap: "20px", alignItems: "flex-start", borderTopWidth: "1px", borderColor: navLine, background: c.navBg }, [
    ...navSelf(() => logoNode(20, c.navInk), "home"),
    n("Stack", "about", { gap: "4px", maxWidth: "620px" }, [wt(b.about.title, 12.5, c.navInk, { fontWeight: "700" }), wt(b.about.body, 11.5, navMute, { lineHeight: "1.55" })]),
  ]);

  const root = music
    ? page(b.name, c.bg, "column", [musicApp, ...(store ? [] : [playerBar])], font, "home")
    : page(b.name, c.bg, "column", [videoNav, videoHome, videoBrowse, videoTitle, playerScreen, searchScreen, ...(store ? [cartScreen, signinScreen, storeDone] : [plansScreen, accountScreen, signinScreen, checkoutScreen, doneScreen]), footer], font, "home");

  A(root, { init: `${flag}=${b.titles[0].id};track=1;plan=${b.plans[0]?.id ?? "standard"}` });
  return root;
}

/** Registry wiring: families expose build(b). */
export const build = mediaSite;
