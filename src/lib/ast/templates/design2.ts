import type { ForgeNode } from "../types";
import { n, emo, wt, A, chatInput, AUTO, pill, lnk, screen, page, field, grad, tile, plansRow, type P } from "./kit2";

type Cfg = {
  id: string; name: string; blurb: string; wordmark: string; font: string; bg: string; ink: string; mute: string; line: string; card: string;
  accent: string; accentFg: string; heroBg: string; heroInk: string; variant: "split" | "center" | "search"; radius: string;
  headline: string; sub: string; cta: string; cta2: string; nav: [string, string][]; tiles: [string, string, string, string][]; // title, by, emoji, color
  search?: string; plans: { name: string; price: string; per: string; blurb: string; feats: string[]; cta: string; hot?: boolean }[]; pricingTitle: string; promo?: string; browse: string; stats?: [string, string][];
};

export function designSite(c: Cfg): ForgeNode {
  const p: P = { ink: c.ink, mute: c.mute, line: c.line, bg: c.bg, card: c.card, accent: c.accent, accentFg: c.accentFg };
  const nav = n("Row", "Navigation", { width: "100%", height: "66px", flex: "none", paddingX: "36px", alignItems: "center", gap: "26px", background: c.bg, borderBottomWidth: "1px", borderColor: c.line }, [
    A(wt(c.wordmark, 22, c.ink, { fontFamily: c.font, fontWeight: "800", letterSpacing: "-0.03em" }), { go: "home" }),
    n("Row", "Links", { gap: "22px", marginLeft: "14px" }, c.nav.map(([l, g]) => lnk(l, g, c.ink, 14.5, { fontWeight: "500" }))),
    n("Row", "Right", { marginLeft: "auto", gap: "10px", alignItems: "center" }, [lnk("Log in", "login", c.ink, 14.5, { fontWeight: "500", paddingX: "10px" }), pill("Sign up", "login", c.accent, c.accentFg, { h: 40, size: 14, radius: c.radius, weight: "700" })]),
  ]);
  const promo = c.promo ? n("Row", "Promo", { width: "100%", height: "34px", flex: "none", background: c.ink, alignItems: "center" }, [wt(c.promo, 12.5, c.bg, { ...AUTO })]) : n("Box", "none", { height: "0px" });
  const card = (t: [string, string, string, string], w = "100%", h = "210px") => A(n("Stack", t[0], { width: w, gap: "8px" }, [
    tile("shot", "100%", h, grad(t[3], t[3] + "88", 140), c.radius, [emo(t[2], 88, { ...AUTO, marginTop: `${parseInt(h) / 2 - 44}px` })]),
    n("Row", "meta", { justifyContent: "space-between", alignItems: "center" }, [wt(t[0], 14, c.ink, { fontWeight: "600" }), wt(t[1], 12.5, c.mute)]),
  ]), { go: "detail" });
  const grid = (tiles: typeof c.tiles, perRow = 4, h = "210px") => {
    const rows: ForgeNode[] = [];
    for (let i = 0; i < tiles.length; i += perRow) rows.push(n("Row", "Row", { gap: "18px" }, tiles.slice(i, i + perRow).map((t) => n("Box", t[0], { flex: "1" }, [card(t, "100%", h)]))));
    return n("Stack", "Grid", { gap: "22px", width: "100%" }, rows);
  };
  const searchBar = (w: string) => n("Row", "Search", { ...AUTO, width: w, height: "56px", paddingX: "18px", borderRadius: c.variant === "search" ? "999px" : c.radius, background: "#fff", borderWidth: "1px", borderColor: c.line, alignItems: "center", gap: "12px", boxShadow: "0 6px 24px rgba(0,0,0,0.08)" }, [wt("\u2315", 20, "#555"), chatInput("dsearch", c.search ?? "Search", 16, "#1a1a1a", "100%"), A(wt("Search", 14, c.accentFg, { height: "38px", lineHeight: "38px", paddingX: "18px", borderRadius: "999px", background: c.accent, fontWeight: "700" }), { go: "browse" })]);
  const copy = n("Stack", "Hero copy", { gap: "18px", ...(c.variant === "split" ? { width: "540px", maxWidth: "100%" } : { alignItems: "center", width: "100%" }) }, [
    wt(c.headline, c.variant === "split" ? 60 : 56, c.heroInk, { fontFamily: c.font, fontWeight: "800", letterSpacing: "-0.035em", lineHeight: "1.03", ...(c.variant === "split" ? {} : { textAlign: "center", width: "860px" }) }),
    wt(c.sub, 18, c.heroInk, { lineHeight: "1.5", opacity: "0.82", ...(c.variant === "split" ? {} : { textAlign: "center", width: "620px" }) }),
    ...(c.variant === "search" ? [searchBar("640px")] : [n("Row", "ctas", { gap: "12px", paddingTop: "8px" }, [pill(c.cta, "login", c.accent, c.accentFg, { h: 52, size: 15.5, radius: c.radius, weight: "700", px: "28px" }), pill(c.cta2, "browse", "transparent", c.heroInk, { h: 52, size: 15.5, radius: c.radius, line: c.heroInk, px: "28px" })])]),
  ]);
  const art = n("Row", "Hero art", { gap: "14px", flex: "none" }, [0, 1].map((k) => n("Stack", "col" + k, { gap: "14px", marginTop: k ? "40px" : "0px" }, c.tiles.slice(k * 2, k * 2 + 2).map((t) => tile("art", "230px", "230px", grad(t[3], t[3] + "99", 150), c.radius, [emo(t[2], 110, { ...AUTO, marginTop: "60px" })])))));
  const hero = c.variant === "split"
    ? n("Row", "Hero", { width: "100%", flex: "none", padding: "64px 80px", background: c.heroBg, alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "32px" }, [copy, art])
    : n("Stack", "Hero", { width: "100%", flex: "none", padding: "76px 40px 66px", background: c.heroBg, alignItems: "center", gap: "24px" }, [copy]);
  const home = screen("home", {}, [
    hero,
    ...(c.stats ? [n("Row", "Stats", { ...AUTO, width: "1040px", padding: "40px 0 10px", justifyContent: "space-between" }, c.stats.map(([a, b]) => n("Stack", a, { gap: "2px", alignItems: "center" }, [wt(a, 34, c.ink, { fontWeight: "800", letterSpacing: "-0.02em" }), wt(b, 13, c.mute)])))] : []),
    n("Stack", "Featured", { ...AUTO, width: "1160px", padding: "46px 0 60px", gap: "20px" }, [
      n("Row", "t", { justifyContent: "space-between", alignItems: "center" }, [wt(c.browse, 28, c.ink, { fontFamily: c.font, fontWeight: "800", letterSpacing: "-0.02em" }), lnk("See all \u2192", "browse", c.accent, 14.5, { fontWeight: "700" })]),
      grid(c.tiles.slice(0, 4)),
    ]),
  ]);
  const browse = screen("browse", { ...AUTO, width: "1160px", padding: "46px 0 60px", gap: "18px" }, [
    wt(c.browse, 38, c.ink, { fontFamily: c.font, fontWeight: "800", letterSpacing: "-0.03em" }),
    n("Row", "Filters", { gap: "10px" }, ["All", "Popular", "New", "Following", "Free"].map((l, i) => pill(l, "browse", i === 0 ? c.ink : "transparent", i === 0 ? c.bg : c.ink, { h: 36, size: 13.5, line: c.line }))),
    grid(c.tiles, 4, "200px"),
  ]);
  const detail = screen("detail", { ...AUTO, width: "900px", padding: "50px 0", gap: "16px" }, [
    tile("Preview", "100%", "380px", grad(c.tiles[0][3], c.tiles[1][3], 135), c.radius, [emo(c.tiles[0][2], 190, { ...AUTO, marginTop: "90px" })]),
    wt(c.tiles[0][0], 30, c.ink, { fontFamily: c.font, fontWeight: "800" }), wt("By " + c.tiles[0][1] + " · 12.4k views · 1.8k saves", 14, c.mute),
    n("Row", "acts", { gap: "10px" }, [pill("Save", "login", c.accent, c.accentFg, { h: 44, radius: c.radius, weight: "700", px: "26px" }), pill("Back to browse", "browse", "transparent", c.ink, { h: 44, radius: c.radius, line: c.line })]),
  ]);
  const pricing = screen("pricing", { ...AUTO, width: "1040px", padding: "58px 0", gap: "12px" }, [
    wt(c.pricingTitle, 44, c.ink, { fontFamily: c.font, fontWeight: "800", letterSpacing: "-0.03em", ...AUTO }), wt("Display only. Buttons never take payment.", 13, c.mute, { ...AUTO, paddingBottom: "18px" }),
    plansRow(c.plans, p, "login", c.radius),
  ]);
  const login = screen("login", { ...AUTO, width: "400px", marginTop: "70px", padding: "32px", gap: "12px", borderRadius: "16px", borderWidth: "1px", borderColor: c.line, background: c.card }, [
    wt("Log in to " + c.name, 26, c.ink, { fontFamily: c.font, fontWeight: "800", ...AUTO }), field("d-email", "Email", "100%", 48, 14.5, c.ink, c.line, "#fff", c.radius), field("d-pass", "Password", "100%", 48, 14.5, c.ink, c.line, "#fff", c.radius),
    pill("Continue", "home", c.accent, c.accentFg, { h: 48, radius: c.radius, weight: "700", w: "100%" }), pill("Continue with Google", "home", "#fff", c.ink, { h: 48, radius: c.radius, line: c.line, w: "100%" }), lnk("Back", "home", c.mute, 13, { ...AUTO }),
  ]);
  const foot = n("Row", "Footer", { width: "100%", flex: "none", padding: "26px 40px", marginTop: "auto", background: c.ink, alignItems: "center", gap: "24px" }, [wt(c.wordmark, 16, c.bg, { fontFamily: c.font, fontWeight: "800" }), ...["About", "Careers", "Help", "Privacy", "Terms"].map((l) => lnk(l, "pricing", c.bg, 12.5, { opacity: "0.75" })), wt("\u00a9 2026", 12, c.bg, { marginLeft: "auto", opacity: "0.6" })]);
  return page(c.name + " web template", c.bg, "column", [promo, nav, n("Stack", "Content", { flex: "1" }, [home, browse, detail, pricing, login]), foot], c.font, "home");
}
export type { Cfg };
