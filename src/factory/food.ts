import type { ForgeNode } from "@/lib/ast/types";
import { n, wt, ic, A, AUTO, pill, lnk, screen, page, field, grad, tile, SANS, SERIF } from "@/lib/ast/templates/kit2";
const emo = (ch: string, size: number, extra: Record<string, string> = {}) => wt(ch, size, "#ffffff", { lineHeight: "1.1", textAlign: "center", fontWeight: "800", opacity: "0.55", ...extra });
import { gridSpec } from "./grid";
import imgbg from "./imgbg.json";
import type { FoodBrand, FoodItem } from "./schema";
import { foodHome, normTheme, type Ctx } from "./food-sections";


/** Verification/approximation wording lives only in the data (note, assets), never in the rendered page. */
const cleanDesc = (d: string) => (/verified|approx|typical|estimate|placeholder|generic item|see (www|the official)|official (site|website)|www\.|https?:\/\/|demo|sample|\bmock\b|^menu (and|&) prices from/i.test(d) ? "" : d);
const ctaLabel = (t: string) => (/^see menu$/i.test(t) ? "View menu" : t);

/** One generator for fast food, restaurants and cafes. Real cart (quantities, total), category tabs, reservation, locations. */
export function foodSite(b: FoodBrand, strip = false): ForgeNode {
  const c = normTheme(b.theme);
  const body = c.fontFamily ?? (c.font === "serif" ? SERIF : SANS);
  const font = c.headFont ?? body;
  const hw = c.headWeight ?? "800";
  const W = "1160px";
  const order = b.mode === "order";
  const navCart = order && (b.nav ?? []).some((x) => /^(cart|basket|bag|trolley)$/i.test(x.label.trim()));
  /** A store row is real only when it carries an actual address and hours, never "see the site" filler. */
  const realLocs = (b.locations ?? []).filter((l) => !/see|www\.|official|online|locator|website/i.test(l.name + " " + l.address + " " + l.hours));
  const priced = (b.categories ?? []).some((cat: any) => (cat.items ?? []).some((i: any) => i.price));
  const img = (u?: string) => (strip ? undefined : u);
  const all = b.categories.flatMap((cat) => cat.items);
  const idx = (it: FoodItem) => all.indexOf(it);
  const up = (extra: Record<string, string> = {}) => ({ textTransform: c.caps ? "uppercase" : "none", ...extra });

  const logoNode = img(b.logo.image)
    ? n("Image", b.name + " logo", { height: "34px", width: "auto", maxWidth: "160px", objectFit: "contain", background: "transparent", borderWidth: "0px", borderRadius: "0px" }, [], { src: b.logo.image!, alt: b.name })
    : wt(b.logo.text, 22, c.navInk, { fontFamily: font, fontWeight: hw, letterSpacing: c.caps ? "0.14em" : "-0.02em", ...up() });
  const have = new Set<string>(["menu", "about", "cart", "home", ...(order ? [] : ["reserve"]), ...(realLocs.length ? ["locations"] : [])]);
  const navList: string[][] = b.nav ? b.nav.filter((x) => have.has(x.go)).map((x) => [x.label, x.go]) : [["Menu", "menu"], ...(realLocs.length ? [["Locations", "locations"]] : []), ["About", "about"]];
  const nav = n("Row", "Navigation", { width: "100%", height: "70px", flex: "none", paddingX: "40px", alignItems: "center", gap: "30px", background: c.navBg, borderBottomWidth: "1px", borderColor: c.line }, [
    A(logoNode, { go: "home" }),
    n("Row", "Links", { gap: "26px", marginLeft: "20px" }, navList.map(([l, g]) => lnk(l, g, c.navInk, 14.5, { fontFamily: body, fontWeight: "600", ...up({ letterSpacing: c.caps ? "0.08em" : "0em" }) }))),
    n("Row", "Right", { marginLeft: "auto", gap: "12px", alignItems: "center" }, [
      ...(navCart ? [n("Row", "Cart link", { gap: "8px", alignItems: "center" }, [wt("Cart", 14, c.navInk, { fontFamily: body, fontWeight: "600" }), A(wt("0", 12, c.accentFg, { paddingX: "8px", height: "22px", lineHeight: "22px", borderRadius: "999px", background: c.accent, fontWeight: "700" }), { cartCount: "1", showIf: "cart" })])] : []),
      pill(order ? "Order now" : "Reserve", order ? "menu" : "reserve", c.accent, c.accentFg, { h: 40, size: 14, radius: c.radius, weight: "700" }),
    ]),
  ]);
  if (navCart) A(nav.children[2].children[0], { go: "cart" });

  const hasStrip = (b.sections ?? []).some((x: any) => x.kind === "strip");
  const promo = b.promo && !hasStrip ? n("Row", "Promo", { width: "100%", height: "34px", flex: "none", background: c.ink, alignItems: "center", justifyContent: "center" }, [wt(b.promo, 12.5, c.bg, { fontFamily: body, ...AUTO })]) : n("Box", "none", { height: "0px", flex: "none" });

  const catOf = (it: FoodItem) => b.categories.find((k) => k.items.includes(it))?.title ?? "";
  const photo = (it: FoodItem, h: number, big: boolean) => {
    const src = img(it.image); // only the brand's own downloaded photo; never a shared stock image
    return src ? n("Image", it.name + " photo", { width: "100%", height: `${h}px`, objectFit: "contain", borderRadius: c.radius, background: (imgbg as Record<string, string>)[src] ?? c.card, borderWidth: "0px" }, [], { src, alt: it.name }) : null; // full uncropped photo, letterboxed on the card colour or the photo's own backdrop
  };
  const dish = (it: FoodItem, big = false, wide = 0, grow = false) => n("Stack", it.name, { width: wide ? wide + "px" : big ? "270px" : "277px", flex: grow ? "auto" : "none", gap: "6px", padding: "12px", borderRadius: c.radius, borderWidth: "1px", borderColor: c.line, background: c.card }, [
    ...(photo(it, big ? 170 : 150, big) ? [A(photo(it, big ? 170 : 150, big)!, { go: `item-${idx(it)}` })] : []),
    n("Row", "title", { justifyContent: "space-between", alignItems: "flex-start", gap: "8px" }, [A(wt(it.name, 15, c.ink, { fontFamily: font, fontWeight: "700", flex: "1" }), { go: `item-${idx(it)}` }), ...(it.price ? [wt(it.price, 14, c.ink, { fontWeight: "600" })] : [])]),
    wt(cleanDesc(it.desc), 12.5, c.mute, { lineHeight: "1.45", minHeight: "36px" }),
    n("Box", "spacer", { flex: "1" }),
    order
      ? A(wt("Add to order", 13, c.accentFg, { height: "36px", lineHeight: "36px", borderRadius: c.radius, background: c.accent, textAlign: "center", fontWeight: "700" }), { cartAdd: `${it.name}|${it.price}|${img(it.image) ?? ""}` })
      : A(wt("Reserve a table", 13, c.ink, { height: "36px", lineHeight: "34px", borderRadius: c.radius, borderWidth: "1px", borderColor: c.ink, textAlign: "center", fontWeight: "700" }), { go: "reserve" }),
  ]);

  /** The landing page is whatever this brand's own site puts on its front page, in that order (b.sections). */
  const ctx: Ctx = { c, font, W, order, img, up, dish, photo, clean: cleanDesc, realLocs, used: new Set<string>() };
  const home = screen("home", {}, foodHome(ctx, b));

  const tabBase = { height: "38px", lineHeight: "36px", paddingX: "18px", borderRadius: "999px", borderWidth: "1px", borderColor: c.ink, fontWeight: "600" };
  const tabs = n("Row", "Category tabs", { gap: "10px", flexWrap: "wrap", width: "100%" }, b.categories.flatMap((cat, i) => [
    A(wt(cat.title, 14, c.bg, { ...tabBase, background: c.ink }), { showIf: `cat=${i}` }),
    A(wt(cat.title, 14, c.ink, { ...tabBase, background: "transparent" }), { showIf: `!cat=${i}`, set: `cat=${i}` }),
  ]));
  const menu = screen("menu", { ...AUTO, width: W, padding: "46px 0 60px", gap: "22px" }, [
    wt("Menu", 42, c.ink, { fontFamily: font, fontWeight: hw, letterSpacing: "-0.03em", ...up() }),
    tabs,
    ...b.categories.map((cat, i) => A(n("Stack", cat.title + " section", { gap: "16px", width: "100%" }, [
      wt(cat.title, 22, c.ink, { fontFamily: font, fontWeight: "700", paddingBottom: "6px", borderBottomWidth: "2px", borderColor: c.accent, width: "100%" }),
      n("Row", cat.title + " items", { gap: "16px", flexWrap: "wrap", alignItems: "stretch" }, cat.items.map((it) => { const g = gridSpec(cat.items.length); return dish(it, false, g.w, g.flex === "auto"); })),
    ]), { showIf: `cat=${i}` })),
    order ? n("Row", "Cart bar", { gap: "14px", alignItems: "center" }, [pill("Review order", "cart", c.ink, c.bg, { h: 46, radius: c.radius, weight: "700" }), A(n("Row", "count", { gap: "6px" }, [A(wt("0", 14, c.mute, { fontWeight: "700" }), { cartCount: "1" }), wt("items in your order", 14, c.mute)]), { showIf: "cart" })]) : pill("Reserve a table", "reserve", c.accent, c.accentFg, { h: 46, radius: c.radius, weight: "700" }),
  ]);

  const cart = screen("cart", { ...AUTO, width: "720px", padding: "56px 0", gap: "14px" }, [
    wt("Your order", 36, c.ink, { fontFamily: font, fontWeight: hw, ...up() }),
    A(n("Stack", "Empty", { gap: "12px" }, [wt("Your bag is empty. Add something from the menu.", 15, c.mute), pill("Browse the menu", "menu", c.accent, c.accentFg, { h: 46, radius: c.radius, weight: "700" })]), { showIf: "!cart" }),
    A(n("Stack", "Cart lines", { gap: "10px" }, []), { cartList: "1", cartInk: c.ink, cartLine: c.line, cartAccent: c.ink }),
    A(n("Stack", "Cart footer", { gap: "12px" }, [
      ...(priced ? [n("Row", "Totals", { justifyContent: "space-between", paddingTop: "10px" }, [wt("Subtotal", 16, c.mute), A(wt("0.00", 18, c.ink, { fontWeight: "800" }), { cartTotal: "1" })])] : []),
      n("Row", "Actions", { gap: "12px" }, [
        A(pill("Place order", "done", c.accent, c.accentFg, { h: 50, radius: c.radius, weight: "700", px: "30px" }), { cartClear: "1" }),
        pill("Keep browsing", "menu", "transparent", c.ink, { h: 50, radius: c.radius, line: c.ink }),
      ]),
    ]), { showIf: "cart" }),
  ]);

  const chip = (label: string, key: string, val: string) => [
    A(wt(label, 13.5, c.ink, { height: "40px", lineHeight: "38px", paddingX: "18px", borderRadius: c.radius, borderWidth: "1px", borderColor: c.line, background: c.card }), { set: `${key}=${val}`, showIf: `!${key}=${val}` }),
    A(wt(label, 13.5, c.accentFg, { height: "40px", lineHeight: "38px", paddingX: "18px", borderRadius: c.radius, borderWidth: "1px", borderColor: c.accent, background: c.accent, fontWeight: "700" }), { set: `${key}=${val}`, showIf: `${key}=${val}` }),
  ];
  const reserve = screen("reserve", { ...AUTO, width: "620px", padding: "56px 0", gap: "14px" }, [
    wt(order ? "Find a location" : "Reserve a table", 36, c.ink, { fontFamily: font, fontWeight: hw, ...up() }),
    wt("Party size", 13, c.mute, { fontWeight: "700" }),
    n("Row", "Party", { gap: "10px", flexWrap: "wrap" }, ["2 guests", "4 guests", "6 guests", "8 guests"].flatMap((g) => chip(g, "party", g.split(" ")[0]))),
    wt("Time", 13, c.mute, { fontWeight: "700" }),
    n("Row", "Times", { gap: "10px", flexWrap: "wrap" }, ["5:30 PM", "6:00 PM", "7:30 PM", "8:15 PM", "9:00 PM"].flatMap((tm) => chip(tm, "time", tm.replace(" ", "")))),
    A(wt("Party and time selected. Add your name and tap Confirm.", 13.5, c.accentText, { fontWeight: "600" }), { showIf: "party&time" }),
    field("res-name", "Full name", "100%", 48, 14.5, c.ink, c.line, c.card, c.radius),
    field("res-phone", "Phone number", "100%", 48, 14.5, c.ink, c.line, c.card, c.radius),
    pill("Confirm reservation", "done", c.accent, c.accentFg, { h: 50, radius: c.radius, weight: "700", w: "100%" }),
  ]);
  const locations = screen("locations", { ...AUTO, width: W, padding: "46px 0 60px", gap: "16px" }, [
    wt("Locations", 42, c.ink, { fontFamily: font, fontWeight: hw, letterSpacing: "-0.03em", ...up() }),
    ...realLocs.map((pl) => n("Row", pl.name, { gap: "20px", alignItems: "center", padding: "18px 20px", borderRadius: c.radius, borderWidth: "1px", borderColor: c.line, background: c.card }, [
      ic("map-pin", 20, c.accentText),
      n("Stack", "t", { flex: "1", gap: "2px" }, [wt(pl.name, 16, c.ink, { fontWeight: "700" }), wt(pl.address, 13.5, c.mute)]),
      wt(pl.hours, 13, c.mute),
      pill(order ? "Order here" : "Reserve", order ? "menu" : "reserve", c.accent, c.accentFg, { h: 38, size: 13, radius: c.radius, weight: "700" }),
    ])),
  ]);
  const about = screen("about", { ...AUTO, width: "760px", padding: "60px 0", gap: "16px" }, [
    wt(b.about.title, 40, c.ink, { fontFamily: font, fontWeight: hw, letterSpacing: "-0.02em" }),
    wt(cleanDesc(b.about.body), 17, c.mute, { lineHeight: "1.65" }),
    pill(order ? "Back to menu" : "Reserve a table", order ? "menu" : "reserve", c.accent, c.accentFg, { h: 46, radius: c.radius, weight: "700", w: "200px" }),
  ]);
  const done = screen("done", { ...AUTO, width: "520px", marginTop: "100px", gap: "14px", alignItems: "center" }, [
    wt("\u2713", 64, c.accent, { ...AUTO }),
    wt(order ? "Thanks! Your order is placed." : "You're all set.", 32, c.ink, { fontFamily: font, fontWeight: hw, textAlign: "center", ...AUTO }),
    pill("Back to home", "home", c.accent, c.accentFg, { h: 46, radius: c.radius, weight: "700", ...{} }),
  ]);
  const foot = n("Row", "Footer", { width: "100%", flex: "none", padding: "26px 40px", marginTop: "auto", background: c.ink, alignItems: "center", gap: "24px" }, [
    wt(b.logo.text, 16, c.bg, { fontFamily: font, fontWeight: hw }),
  ]);
  const details = all.map((it, i) => {
    const cat = b.categories.find((k) => k.items.includes(it))!;
    const related = cat.items.filter((x) => x !== it).slice(0, 4);
    return screen(`item-${i}`, { ...AUTO, width: W, padding: "40px 0 60px", gap: "24px" }, [
      lnk("\u2190 Back to menu", "menu", c.mute, 14, { fontWeight: "600" }),
      n("Row", "Item detail", { gap: "40px", alignItems: "flex-start" }, [
        ...(photo(it, 400, true) ? [n("Box", "Item photo", { width: "480px", flex: "none" }, [photo(it, 400, true)!])] : []),
        n("Stack", "Item info", { flex: "1", gap: "14px" }, [
          wt(cat.title, 13, c.mute, { fontWeight: "700", ...up({ letterSpacing: "0.1em" }) }),
          wt(it.name, 38, c.ink, { fontFamily: font, fontWeight: hw, letterSpacing: "-0.02em", ...up() }),
          ...(it.price ? [wt(it.price, 26, c.ink, { fontWeight: "700" })] : []),
          wt(cleanDesc(it.desc), 16, c.mute, { lineHeight: "1.6" }),
          n("Row", "Item actions", { gap: "12px", paddingTop: "8px" }, order ? [
            A(wt("Add to order", 14, c.accentFg, { height: "50px", lineHeight: "50px", paddingX: "28px", borderRadius: c.radius, background: c.accent, textAlign: "center", fontWeight: "700" }), { cartAdd: `${it.name}|${it.price}|${img(it.image) ?? ""}` }),
            pill("View order", "cart", "transparent", c.ink, { h: 50, radius: c.radius, weight: "700", px: "28px", line: c.ink }),
          ] : [pill("Reserve a table", "reserve", c.accent, c.accentFg, { h: 50, radius: c.radius, weight: "700", px: "28px" })]),
        ]),
      ]),
      ...(related.length ? [wt("More from " + cat.title, 22, c.ink, { fontFamily: font, fontWeight: "700", paddingTop: "10px" }), n("Row", "Related", { gap: "16px", flexWrap: "wrap", alignItems: "stretch" }, related.map((x) => dish(x)))] : []),
    ]);
  });
  const root = page(b.name, c.bg, "column", [promo, nav, n("Stack", "Content", { flex: "1" }, [home, menu, ...details, cart, ...(order ? [] : [reserve]), ...(realLocs.length ? [locations] : []), about, done]), foot], body, "home");
  root.props.init = "cat=0";
  // Arabic-language brands render right-to-left, like their real sites.
  const arabic = /[؀-ۿ]/.test([b.name, b.hero?.headline, b.about?.body, ...(b.categories ?? []).map((k: any) => k.title)].filter(Boolean).join(" "));
  if ((b as any).dir === "rtl" || arabic) root.style.direction = "rtl";
  if (c.fontFamily) {
    // Kit helpers and section bodies bake the default sans stack; swap it for the brand's own body font.
    const swap = (nd: ForgeNode) => { if (nd.style.fontFamily === SANS || nd.style.fontFamily === SERIF) nd.style.fontFamily = body; nd.children.forEach(swap); };
    swap(root);
  }
  return root;
}
