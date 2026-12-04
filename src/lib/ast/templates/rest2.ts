import type { ForgeNode } from "../types";
import { n, emo, wt, ic, A, AUTO, pill, lnk, screen, page, field, grad, tile } from "./kit2";

type Item = [string, string, string, string]; // name, price, desc, emoji
type Cfg = {
  name: string; wordmark: string; font: string; head: string; bg: string; ink: string; mute: string; line: string; card: string;
  accent: string; accentFg: string; navBg: string; navInk: string; heroBg: string; heroInk: string; variant: "split" | "center" | "dark";
  headline: string; sub: string; cta: string; cta2: string; emoji: string; hero2: string;
  nav: [string, string][]; cats: { title: string; items: Item[] }[]; places: [string, string, string][];
  mode: "order" | "reserve"; radius: string; about: string[]; caps?: boolean; promo?: string; blurb: string; id: string; tag: string;
};

export function restaurantSite(c: Cfg): ForgeNode {
  const W = "1160px";
  const logo = A(wt(c.wordmark, 22, c.navInk, { fontFamily: c.head, fontWeight: "800", letterSpacing: c.caps ? "0.14em" : "-0.02em", textTransform: c.caps ? "uppercase" : "none" }), { go: "home" });
  const nav = n("Row", "Navigation", { width: "100%", height: "70px", flex: "none", paddingX: "40px", alignItems: "center", gap: "30px", background: c.navBg, borderBottomWidth: "1px", borderColor: c.line }, [
    logo,
    n("Row", "Links", { gap: "26px", marginLeft: "20px" }, c.nav.map(([l, g]) => lnk(l, g, c.navInk, 14.5, { fontFamily: c.font, fontWeight: "600", textTransform: c.caps ? "uppercase" : "none", letterSpacing: c.caps ? "0.08em" : "0em" }))),
    n("Row", "Right", { marginLeft: "auto", gap: "12px", alignItems: "center" }, [
      A(wt("Cart", 14, c.navInk, { fontFamily: c.font, fontWeight: "600" }), { go: "order" }),
      A(wt("\u25cf 1", 12, c.accentFg, { paddingX: "8px", height: "22px", lineHeight: "22px", borderRadius: "999px", background: c.accent }), { showIf: "cart" }),
      pill(c.mode === "order" ? "Order now" : "Reserve", c.mode === "order" ? "menu" : "reserve", c.accent, c.accentFg, { h: 40, size: 14, radius: c.radius, weight: "700" }),
    ]),
  ]);
  const promo = c.promo ? n("Row", "Promo", { width: "100%", height: "34px", flex: "none", background: c.ink, alignItems: "center", justifyContent: "center" }, [wt(c.promo, 12.5, c.bg, { fontFamily: c.font, ...AUTO })]) : n("Box", "none", { height: "0px" });
  const dish = (it: Item, big = false) => n("Stack", it[0], { width: big ? "270px" : "100%", gap: "6px", padding: "12px", borderRadius: c.radius, borderWidth: "1px", borderColor: c.line, background: c.card, ...(big ? {} : {}) }, [
    tile("photo", "100%", big ? "170px" : "120px", grad(c.accent + "33", c.heroBg + "55"), c.radius, [emo(it[3], big ? 96 : 66, { ...AUTO, marginTop: big ? "36px" : "28px" })]),
    n("Row", "t", { justifyContent: "space-between", alignItems: "flex-start", gap: "8px" }, [wt(it[0], 15, c.ink, { fontFamily: c.head, fontWeight: "700", flex: "1" }), wt(it[1], 14, c.ink, { fontWeight: "600" })]),
    wt(it[2], 12.5, c.mute, { lineHeight: "1.45", minHeight: "36px" }),
    c.mode === "order" ? A(wt("Add to order", 13, c.accentFg, { height: "36px", lineHeight: "36px", borderRadius: c.radius, background: c.accent, textAlign: "center", fontWeight: "700" }), { set: "cart=1" }) : A(wt("Book a table", 13, c.ink, { height: "36px", lineHeight: "34px", borderRadius: c.radius, borderWidth: "1px", borderColor: c.ink, textAlign: "center", fontWeight: "600" }), { go: "reserve" }),
  ]);
  const feat = c.cats[0].items.slice(0, 4);
  const inv = c.accent === c.heroBg || c.variant === "dark";
  const heroCopy = n("Stack", "Hero copy", { gap: "18px", ...(c.variant === "center" ? { alignItems: "center", width: "100%" } : { width: "520px" }) }, [
    wt(c.headline, c.variant === "center" ? 64 : 58, c.heroInk, { fontFamily: c.head, fontWeight: "800", letterSpacing: "-0.03em", lineHeight: "1.02", textTransform: c.caps ? "uppercase" : "none", ...(c.variant === "center" ? { textAlign: "center", width: "820px" } : {}) }),
    wt(c.sub, 17, c.heroInk, { lineHeight: "1.5", opacity: "0.82", ...(c.variant === "center" ? { textAlign: "center", width: "620px" } : {}) }),
    n("Row", "ctas", { gap: "12px", paddingTop: "8px" }, [pill(c.cta, c.mode === "order" ? "menu" : "reserve", inv ? c.heroInk : c.accent, inv ? c.heroBg : c.accentFg, { h: 50, size: 15, radius: c.radius, weight: "700", px: "28px" }), pill(c.cta2, "locations", "transparent", c.heroInk, { h: 50, size: 15, radius: c.radius, line: c.heroInk, px: "28px" })]),
  ]);
  const heroArt = tile("Hero art", "560px", "400px", grad(c.accent, c.heroBg, 160), c.radius, [emo(c.emoji, 220, { ...AUTO, marginTop: "90px" })], { flex: "none" });
  const hero = c.variant === "split"
    ? n("Row", "Hero", { width: "100%", flex: "none", padding: "56px 80px", background: c.heroBg, alignItems: "center", justifyContent: "space-between" }, [heroCopy, heroArt])
    : c.variant === "center"
      ? n("Stack", "Hero", { width: "100%", flex: "none", padding: "76px 40px 60px", background: c.heroBg, alignItems: "center", gap: "26px" }, [heroCopy, emo(c.emoji, 130)])
      : n("Stack", "Hero", { width: "100%", flex: "none", height: "520px", padding: "70px 80px", background: grad(c.heroBg, "#000", 200), justifyContent: "flex-end", gap: "20px" }, [heroCopy]);
  const home = screen("home", {}, [
    hero,
    n("Stack", "Featured", { ...AUTO, width: W, padding: "56px 0 20px", gap: "18px" }, [
      wt(c.mode === "order" ? "Our favorites" : "From the kitchen", 30, c.ink, { fontFamily: c.head, fontWeight: "800", letterSpacing: "-0.02em", textTransform: c.caps ? "uppercase" : "none" }),
      n("Row", "Cards", { gap: "16px" }, feat.map((i) => dish(i, true))),
    ]),
    n("Row", "Story", { ...AUTO, width: W, padding: "40px 0 60px", gap: "40px", alignItems: "center" }, [
      tile("story art", "420px", "260px", grad(c.heroBg, c.accent, 120), c.radius, [emo(c.hero2, 130, { ...AUTO, marginTop: "64px" })]),
      n("Stack", "copy", { flex: "1", gap: "14px" }, [wt(c.about[0], 28, c.ink, { fontFamily: c.head, fontWeight: "800", letterSpacing: "-0.02em" }), wt(c.about[1], 15.5, c.mute, { lineHeight: "1.6" }), lnk("Read our story \u2192", "about", c.accent, 15, { fontWeight: "700" })]),
    ]),
  ]);
  const menu = screen("menu", { ...AUTO, width: W, padding: "46px 0 60px", gap: "26px" }, [
    wt("Menu", 42, c.ink, { fontFamily: c.head, fontWeight: "800", letterSpacing: "-0.03em", textTransform: c.caps ? "uppercase" : "none" }),
    ...c.cats.flatMap((cat) => [wt(cat.title, 22, c.ink, { fontFamily: c.head, fontWeight: "700", paddingBottom: "6px", borderBottomWidth: "2px", borderColor: c.accent, width: "100%" }), n("Row", cat.title + " items", { gap: "16px" }, cat.items.map((i) => n("Box", i[0], { flex: "1" }, [dish(i)])))]),
    c.mode === "order" ? n("Row", "Cart bar", { gap: "12px", alignItems: "center" }, [pill("Review order", "order", c.ink, c.bg, { h: 46, radius: c.radius, weight: "700" }), A(wt("1 item added to your order", 14, c.mute), { showIf: "cart" })]) : pill("Reserve a table", "reserve", c.accent, c.accentFg, { h: 46, radius: c.radius, weight: "700" }),
  ]);
  const first = c.cats[0].items[0];
  const order = screen("order", { ...AUTO, width: "720px", padding: "56px 0", gap: "14px" }, [
    wt("Your order", 36, c.ink, { fontFamily: c.head, fontWeight: "800" }),
    A(wt("Your bag is empty. Add something from the menu.", 15, c.mute), { showIf: "!cart" }),
    A(n("Row", "Line", { gap: "14px", alignItems: "center", padding: "16px", borderRadius: c.radius, borderWidth: "1px", borderColor: c.line, background: c.card }, [emo(first[3], 44), n("Stack", "t", { flex: "1" }, [wt(first[0], 16, c.ink, { fontWeight: "700" }), wt("Qty 1", 13, c.mute)]), wt(first[1], 16, c.ink, { fontWeight: "700" })]), { showIf: "cart" }),
    n("Row", "Totals", { justifyContent: "space-between", paddingTop: "10px" }, [wt("Subtotal", 15, c.mute), wt(first[1], 15, c.ink)]),
    wt("Display only. Checkout never takes payment.", 12.5, c.mute),
    n("Row", "Actions", { gap: "12px" }, [pill("Place order", "done", c.accent, c.accentFg, { h: 50, radius: c.radius, weight: "700", px: "30px" }), pill("Keep browsing", "menu", "transparent", c.ink, { h: 50, radius: c.radius, line: c.ink })]),
  ]);
  const times = ["5:30 PM", "6:00 PM", "7:30 PM", "8:15 PM", "9:00 PM"];
  const reserve = screen("reserve", { ...AUTO, width: "620px", padding: "56px 0", gap: "14px" }, [
    wt(c.mode === "reserve" ? "Reserve a table" : "Find a location", 36, c.ink, { fontFamily: c.head, fontWeight: "800" }),
    n("Row", "Party", { gap: "10px" }, ["2 guests", "4 guests", "6 guests"].map((g) => A(wt(g, 13.5, c.ink, { height: "40px", lineHeight: "38px", paddingX: "18px", borderRadius: c.radius, borderWidth: "1px", borderColor: c.line, background: c.card }), { set: "party=" + g }))),
    n("Row", "Times", { gap: "10px" }, times.map((tm) => A(wt(tm, 13.5, c.ink, { height: "40px", lineHeight: "38px", paddingX: "16px", borderRadius: c.radius, borderWidth: "1px", borderColor: c.line, background: c.card }), { set: "time=" + tm }))),
    A(wt("Time selected. Add your name and tap Confirm.", 13.5, c.accent, { fontWeight: "600" }), { showIf: "time" }),
    field("res-name", "Full name", "100%", 48, 14.5, c.ink, c.line, c.card, c.radius), field("res-phone", "Phone number", "100%", 48, 14.5, c.ink, c.line, c.card, c.radius),
    pill("Confirm reservation", "done", c.accent, c.accentFg, { h: 50, radius: c.radius, weight: "700", w: "100%" }),
    wt("Display only. No booking is made.", 12.5, c.mute),
  ]);
  const locations = screen("locations", { ...AUTO, width: W, padding: "46px 0 60px", gap: "16px" }, [
    wt("Locations", 42, c.ink, { fontFamily: c.head, fontWeight: "800", letterSpacing: "-0.03em" }),
    ...c.places.map((pl) => n("Row", pl[0], { gap: "20px", alignItems: "center", padding: "18px 20px", borderRadius: c.radius, borderWidth: "1px", borderColor: c.line, background: c.card }, [ic("map-pin", 20, c.accent), n("Stack", "t", { flex: "1", gap: "2px" }, [wt(pl[0], 16, c.ink, { fontWeight: "700" }), wt(pl[1], 13.5, c.mute)]), wt(pl[2], 13, c.mute), pill(c.mode === "order" ? "Order here" : "Reserve", c.mode === "order" ? "menu" : "reserve", c.accent, c.accentFg, { h: 38, size: 13, radius: c.radius })])),
  ]);
  const about = screen("about", { ...AUTO, width: "760px", padding: "60px 0", gap: "16px" }, [wt(c.about[0], 40, c.ink, { fontFamily: c.head, fontWeight: "800", letterSpacing: "-0.02em" }), wt(c.about[1], 17, c.mute, { lineHeight: "1.65" }), pill("Back to menu", "menu", c.accent, c.accentFg, { h: 46, radius: c.radius, w: "180px" })]);
  const done = screen("done", { ...AUTO, width: "520px", marginTop: "100px", gap: "14px", alignItems: "center" }, [wt("\u2713", 64, c.accent, { ...AUTO }), wt(c.mode === "order" ? "Thanks! Your order is placed." : "You're all set.", 32, c.ink, { fontFamily: c.head, fontWeight: "800", ...AUTO, textAlign: "center" }), wt("Nothing was sent.", 14, c.mute, { ...AUTO }), pill("Back home", "home", c.accent, c.accentFg, { h: 46, radius: c.radius, ...AUTO })]);
  const foot = n("Row", "Footer", { width: "100%", flex: "none", padding: "26px 40px", marginTop: "auto", background: c.ink, alignItems: "center", gap: "24px" }, [wt(c.wordmark, 16, c.bg, { fontFamily: c.head, fontWeight: "800" }), ...["Privacy", "Terms", "Careers", "Contact"].map((l) => lnk(l, "about", c.bg, 12.5, { opacity: "0.75" })), wt("\u00a9 2026", 12, c.bg, { marginLeft: "auto", opacity: "0.6" })]);
  return page(c.name + " web template", c.bg, "column", [promo, nav, n("Stack", "Content", { flex: "1" }, [home, menu, order, reserve, locations, about, done]), foot], c.font, "home");
}
export type { Cfg };
