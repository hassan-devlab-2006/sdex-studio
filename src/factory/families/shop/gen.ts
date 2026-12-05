import { gridSpec } from "@/factory/grid";
import type { ForgeNode } from "../../../lib/ast/types";
import { n, wt, ic, A, AUTO, pill, lnk, screen, page, grad, tile, tableRows, SANS as SANS0, SERIF as SERIF0 } from "../../../lib/ast/templates/kit2";

/** Brand fonts: when theme.fontFamily is set the page uses the brand's own font (files served from /brandfonts). */
let SANS = SANS0;
let SERIF = SERIF0;
import type { ShopBrand, ShopProduct, ShopTheme } from "./schema";

/** Neutral text-free tile when a brand/product image is missing: no letters, no icons, no shared art. */
const neutral = (name: string, w: string, h: string, c: ShopTheme) =>
  tile(name, w, h, grad(c.line, c.bg, 160), c.radius);

/** A plain controlled text input (no chat feed): typing is kept in local state only. */
const input = (feed: string, ph: string, w: string, h: number, size: number, c: ShopTheme) =>
  n("Row", ph, { width: w, height: `${h}px`, paddingX: "14px", borderRadius: c.radius, borderWidth: "1px", borderColor: c.line, background: "#ffffff", alignItems: "center", flex: "none" }, [
    n("Input", ph, { width: "100%", height: `${h - 8}px`, fontSize: `${size}px`, color: c.ink, background: "transparent", borderWidth: "0px", padding: "0px", fontFamily: SANS, outline: "none" }, [], { placeholder: ph, bind: feed }),
  ]);

/** Verification/approximation wording lives only in the data (note, assets), never in the rendered page. */
const cleanDesc = (d: string) => (/verified|approx|typical|estimate|placeholder|generic item|see (www|the official)|real (names|details)|menu (and|&) prices from/i.test(d) ? "" : d);

/**
 * One generator for the shop family: supermarkets, makeup/beauty, clothing, marketplaces,
 * electronics and cars. Real marketplace flow: home -> shop (department tabs + live search)
 * -> product detail (real specs) -> cart (quantities, total) -> checkout form -> done.
 * Payment and sign-in are LOCKED with enable-here markers.
 */
export function shopSite(b: ShopBrand, strip = false): ForgeNode {
  const c = (() => {
    const t = b.theme; const lum = (h: string) => { const x = (h || "#000000").replace("#", ""); const v = [0, 2, 4].map((i) => parseInt(x.slice(i, i + 2), 16) / 255).map((q) => (q <= 0.03928 ? q / 12.92 : ((q + 0.055) / 1.055) ** 2.4)); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
    const R = (a: string, d: string) => (Math.max(lum(a), lum(d)) + 0.05) / (Math.min(lum(a), lum(d)) + 0.05);
    // text on the brand colour must be readable: pick white or near-black by contrast
    return /^#[0-9a-fA-F]{6}$/.test(t.accent) && R(t.accent, t.accentFg) < 3 ? { ...t, accentFg: R(t.accent, "#ffffff") >= R(t.accent, "#111111") ? "#ffffff" : "#111111" } : t;
  })();
  const fam = c.fontFamily ? `${c.fontFamily}, ${c.fontFallback ?? "Arial, Helvetica, sans-serif"}` : null;
  SANS = fam ?? SANS0; SERIF = fam ?? SERIF0;
  const LB = (k: string, d: string) => b.labels?.[k] ?? d;
  const font = c.font === "serif" ? SERIF : SANS;
  const W = "1160px";
  const img = (u?: string) => (strip ? undefined : u);
  const P = { ink: c.ink, mute: c.mute, line: c.line, bg: c.bg, card: c.card, accent: c.accent, accentFg: c.accentFg };

  // Flat product index so any card can open its detail panel (flag p=<idx>).
  const colsFor = (n: number) => (n <= 6 ? Math.max(n, 4) : n === 7 ? 7 : n === 8 ? 4 : n === 9 ? 3 : n === 10 ? 5 : n === 11 ? 6 : n === 12 ? 6 : 6);
  const cellW = (n: number, gap = 14) => { const k = colsFor(n); return `${Math.floor((1160 - (k - 1) * gap) / k)}px`; };
  const flat: { p: ShopProduct; idx: number; dept: number }[] = [];
  b.departments.forEach((d, di) => d.products.forEach((p) => flat.push({ p, idx: flat.length, dept: di })));
  const pct = (p: ShopProduct) => parseInt((p.discount || "0").replace(/[^\d]/g, ""), 10) || 0;
  const discounted = flat.filter((f) => f.p.discount || f.p.oldPrice).sort((x, y) => pct(y.p) - pct(x.p)).slice(0, 4);
  const rr = (pool: typeof flat) => { const out: typeof flat = []; const lanes = b.departments.map((_, di) => pool.filter((f) => f.dept === di)); for (let i = 0; out.length < pool.length && lanes.some((l) => l.length); i++) lanes.forEach((l) => { const f = l.shift(); if (f) out.push(f); }); return out; };
  const deals = discounted.length ? discounted : rr(flat).slice(0, 8);
  const featuredRest = discounted.length ? rr(flat.filter((f) => !discounted.includes(f))).slice(0, 8) : [];
  const dealsTitle = discounted.length ? LB("topDeals", "Top deals") : LB("featured", "Featured products");

  // ---------- shared chrome ----------
  const logoH = (b.logo.image || "").endsWith(".svg") && b.logo.text.replace(/\s/g, "").length >= 12 ? 13 : 26; // long wordmarks stay inside the 150px logo box
  const logoNode = img(b.logo.image)
    ? n("Image", b.name + " logo", { height: logoH + "px", width: "auto", maxWidth: "150px", objectFit: "contain", background: "transparent", borderWidth: "0px", borderRadius: "0px" }, [], { src: b.logo.image!, alt: b.name })
    : wt(b.logo.text, 22, c.accent, { fontFamily: font, fontWeight: "800", letterSpacing: "-0.02em" });

  const nav = n("Row", "Navigation", { width: "100%", height: "64px", flex: "none", paddingX: "40px", alignItems: "center", gap: "28px", background: c.navBg, borderBottomWidth: "1px", borderColor: c.line }, [
    A(logoNode, { go: "home" }),
    n("Row", "Links", { gap: "24px", marginLeft: "8px" }, [[LB("shop", "Shop"), "shop"], [LB("about", "About"), "about"]].map(([l, g]) => lnk(l, g, c.navInk, 14.5, { fontFamily: SANS, fontWeight: "600" }))),
    n("Row", "Right", { marginLeft: "auto", gap: "22px", alignItems: "center" }, [
      A(n("Row", "Account", { gap: "8px", alignItems: "center" }, [ic("user", 18, c.navInk), wt(LB("signIn", "Sign in"), 14, c.navInk, { fontFamily: SANS, fontWeight: "600" })]), { go: "account" }),
      ...((((b as any).nav ?? []) as { label: string }[]).some((l) => /^(cart|basket|bag|trolley)$/i.test(l.label.trim())) ? [A(n("Row", "Cart", { gap: "8px", alignItems: "center" }, [
        ic("cart", 19, c.navInk),
        wt(LB("cart", "Cart"), 14, c.navInk, { fontFamily: SANS, fontWeight: "600" }),
        A(wt("0", 12, c.accentFg, { paddingX: "7px", height: "20px", lineHeight: "20px", borderRadius: "999px", background: c.accent, fontWeight: "700" }), { cartCount: "1", showIf: "cart" }),
      ]), { go: "cart" })] : []),
    ]),
  ]);

  const promo = b.promo
    ? n("Row", "Promo", { width: "100%", height: "34px", flex: "none", background: c.accent, alignItems: "center", justifyContent: "center" }, [wt(b.promo, 12.5, c.accentFg, { fontFamily: SANS, fontWeight: "700", ...AUTO })])
    : n("Box", "none", { height: "0px", flex: "none" });

  // ---------- product building blocks ----------
  const photo = (p: ShopProduct, h: number, big: boolean) =>
    img(p.image)
      ? n("Image", p.name + " photo", { width: "100%", height: `${h}px`, objectFit: "contain", objectPosition: b.domain === "fashion" ? "top" : "center", borderRadius: c.radius, background: "#ffffff", borderWidth: "0px" }, [], { src: p.image!, alt: p.name })
      : neutral("photo", "100%", `${h}px`, c);

  const ratingRow = (p: ShopProduct) =>
    p.rating
      ? n("Row", "Rating", { gap: "6px", alignItems: "center" }, [
          ic("star", 13, c.accent),
          wt(p.rating, 12.5, c.ink, { fontWeight: "700" }),
          wt(p.ratingCount ? `(${p.ratingCount} ratings)` : "", 12, c.mute),
        ])
      : n("Box", "no rating", { height: "16px", flex: "none" });

  const priceRow = (p: ShopProduct, big = false) =>
    n("Row", "Price", { gap: "10px", alignItems: "center" }, [
      wt(p.price || "See store", big ? 26 : 15, p.price ? c.ink : c.mute, { fontWeight: "800" }),
      ...(p.oldPrice ? [wt(p.oldPrice, big ? 15 : 12, c.mute, { textDecoration: "line-through" })] : []),
      ...(p.discount ? [wt(p.discount, 11.5, "#ffffff", { background: c.deal, paddingX: "7px", height: "20px", lineHeight: "20px", borderRadius: c.radius, fontWeight: "700" })] : []),
    ]);

  const cartSpec = (p: ShopProduct) => `${p.name}|${p.price}|${img(p.image) ?? ""}`;

  const card = (f: { p: ShopProduct; idx: number }, searchable = false, cnt = 0) =>
    A(n("Stack", f.p.name, { width: (cnt ? gridSpec(cnt).w : 277) + "px", flex: cnt ? gridSpec(cnt).flex : "none", gap: "6px", padding: "12px", borderRadius: c.radius, borderWidth: "1px", borderColor: c.line, background: c.card }, [
      photo(f.p, b.domain === "fashion" ? 240 : 170, false),
      ...(f.p.brand ? [wt(f.p.brand, 11.5, c.mute, { fontWeight: "700", textTransform: "uppercase", letterSpacing: "0.06em" })] : []),
      wt(f.p.name, 13.5, c.ink, { fontWeight: "600", lineHeight: "1.35", minHeight: "54px" }),
      ratingRow(f.p),
      priceRow(f.p),
      n("Box", "spacer", { flex: "1" }),
      wt(LB("viewProduct", "View product"), 12.5, c.accent, { fontWeight: "700", paddingTop: "2px" }),
    ]), { go: "product", set: `p=${f.idx}`, ...(searchable ? { searchKey: "q" } : {}) });

  const detail = (f: { p: ShopProduct; idx: number; dept: number }) => {
    const p = f.p;
    return A(n("Stack", p.name + " detail", { ...AUTO, width: W, padding: "46px 0 60px", gap: "22px" }, [
      lnk(LB("backToResults","Back to results"), "shop", c.accent, 13.5, { fontWeight: "700" }),
      n("Row", "Main", { gap: "36px", alignItems: "flex-start" }, [
        n("Stack", "Gallery", { width: "460px", flex: "none", gap: "12px" }, [
          n("Stack", "Photo", { width: "100%", padding: "16px", borderRadius: c.radius, borderWidth: "1px", borderColor: c.line, background: c.card }, [photo(p, 428, true)]),
          ...(p.images && p.images.length && !strip
            ? [n("Row", "More photos", { gap: "12px", width: "100%" }, p.images.slice(0, 3).map((u, k) => n("Stack", "More photo " + (k + 1), { width: `${Math.floor((460 - 24) / 3)}px`, flex: "none", padding: "8px", borderRadius: c.radius, borderWidth: "1px", borderColor: c.line, background: c.card }, [n("Image", p.name + " photo " + (k + 2), { width: "100%", height: "150px", objectFit: "contain", background: "#ffffff", borderWidth: "0px", borderRadius: c.radius }, [], { src: u, alt: p.name })])))]
            : []),
        ]),
        n("Stack", "Info", { flex: "1", gap: "12px" }, [
          ...(p.brand ? [wt(p.brand, 13, c.mute, { fontWeight: "700", textTransform: "uppercase", letterSpacing: "0.08em" })] : []),
          wt(p.name, 25, c.ink, { fontFamily: font, fontWeight: "800", lineHeight: "1.25", letterSpacing: "-0.01em" }),
          ratingRow(p),
          priceRow(p, true),
          wt(cleanDesc(p.desc), 13.5, c.mute, { lineHeight: "1.5" }),
          n("Row", "Actions", { gap: "12px", paddingTop: "10px" }, [
            A(wt(LB("addToCart", "Add to cart"), 14.5, c.accentFg, { height: "50px", lineHeight: "50px", paddingX: "30px", borderRadius: c.radius, background: c.accent, textAlign: "center", fontWeight: "700" }), { cartAdd: cartSpec(p) }),
            A(wt(LB("buyNow", "Buy now"), 14.5, c.accent, { height: "50px", lineHeight: "48px", paddingX: "30px", borderRadius: c.radius, borderWidth: "1px", borderColor: c.accent, background: "transparent", textAlign: "center", fontWeight: "700" }), { cartAdd: cartSpec(p), go: "checkout" }),
          ]),
        ]),
      ]),
      ...(p.specs && p.specs.length
        ? [n("Stack", "Specs", { gap: "12px", width: "100%" }, [
            wt(LB("specs", "Specifications"), 20, c.ink, { fontFamily: font, fontWeight: "800" }),
            n("Stack", "Table", { width: "100%", borderRadius: "12px", borderWidth: "1px", borderColor: c.line, background: c.card, overflow: "hidden" }, [
              n("Row", "Header", { paddingX: "18px", height: "38px", alignItems: "center", gap: "16px", borderBottomWidth: "1px", borderColor: c.line }, [wt(LB("specCol", "Specification"), 11.5, c.mute, { width: "280px", flex: "none", fontWeight: "500" }), wt(LB("valueCol", "Value"), 11.5, c.mute, { flex: "1", fontWeight: "500" })]),
              ...p.specs.map((r) => n("Row", r[0], { paddingX: "18px", paddingY: "12px", minHeight: "46px", alignItems: "flex-start", gap: "16px", borderBottomWidth: "1px", borderColor: c.line }, [wt(r[0], 13, c.mute, { width: "280px", flex: "none", lineHeight: "1.5" }), wt(r[1], 13, c.ink, { flex: "1", lineHeight: "1.5" })])),
            ]),
          ])]
        : []),
      ...(() => {
        const more = flat.filter((g) => g.dept === f.dept && g.idx !== f.idx).slice(0, 4);
        return more.length
          ? [n("Stack", "More like this", { gap: "14px", width: "100%", paddingTop: "10px" }, [
              wt(LB("moreLikeThis", "More like this"), 20, c.ink, { fontFamily: font, fontWeight: "800" }),
              n("Row", "More cards", { gap: "16px", flexWrap: "wrap" }, more.map((g) => card(g))),
            ])]
          : [];
      })(),
    ]), { showIf: `p=${f.idx}` });
  };

  // ---------- screens ----------
  const lum = (h: string) => { const x = (h || "#000000").replace("#", ""); const f = x.length === 3 ? x.split("").map((q) => q + q).join("") : x; const v = [0, 2, 4].map((i) => { const q = (parseInt(f.slice(i, i + 2), 16) || 0) / 255; return q <= 0.03928 ? q / 12.92 : Math.pow((q + 0.055) / 1.055, 2.4); }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
  const cr = (a: string, b2: string) => { const l1 = lum(a), l2 = lum(b2); return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05); };
  const heroBtnSame = cr(c.accent, c.heroBg) < 1.8;
  const heroCopy = n("Stack", "Hero copy", { gap: "16px", width: "100%", alignItems: c.variant === "center" ? "center" : "flex-start" }, [
    wt(b.hero.headline, 44, c.heroInk, { fontFamily: font, fontWeight: "800", letterSpacing: "-0.02em", lineHeight: "1.08", ...(c.variant === "center" ? { textAlign: "center", width: "820px", ...AUTO } : {}) }),
    wt(b.hero.sub, 16, c.heroInk, { lineHeight: "1.5", opacity: "0.85", ...(c.variant === "center" ? { textAlign: "center", width: "640px", ...AUTO } : { width: "640px" }) }),
    n("Row", "ctas", { gap: "12px", paddingTop: "6px" }, [
      pill(b.hero.cta, "shop", heroBtnSame ? c.heroInk : c.accent, heroBtnSame ? c.heroBg : c.accentFg, { h: 48, size: 15, radius: c.radius, weight: "700", px: "28px" }),
      pill(b.hero.cta2, "about", "transparent", c.heroInk, { h: 48, size: 15, radius: c.radius, weight: "700", px: "28px", line: c.heroInk }),
    ]),
  ]);
  const heroArt = img(b.hero.image)
    ? n("Image", "Hero banner", { width: "100%", height: "190px", objectFit: "cover", borderRadius: c.radius, background: c.line, borderWidth: "0px" }, [], { src: b.hero.image!, alt: b.name })
    : null; // no brand hero photo: text-led hero on the brand colour, never a neutral tile
  const hero = n("Stack", "Hero", { width: "100%", flex: "none", padding: heroArt ? "44px 40px 34px" : "64px 40px 56px", background: c.heroBg, gap: "26px" }, [heroCopy, ...(heroArt ? [heroArt] : [])]);

  const home = screen("home", {}, [
    hero,
    n("Stack", "Departments", { ...AUTO, width: W, padding: "40px 0 8px", gap: "18px" }, [
      wt(LB("shopByDept", "Shop by department"), 28, c.ink, { fontFamily: font, fontWeight: "800", letterSpacing: "-0.02em" }),
      n("Row", "Department tiles", { gap: "14px", flexWrap: "wrap" }, b.departments.map((d, i) =>
        A(n("Stack", d.title, { width: gridSpec(b.departments.length, { max: 6, prefer: [6, 5, 4, 3], gap: 14 }).w + "px", flex: gridSpec(b.departments.length, { max: 6, prefer: [6, 5, 4, 3], gap: 14 }).flex, gap: "10px", padding: "16px", borderRadius: c.radius, borderWidth: "1px", borderColor: c.line, background: c.card }, [
          ...(d.icon ? [ic(d.icon, 22, c.accent)] : []),
          wt(d.title, 14, c.ink, { fontWeight: "700", lineHeight: "1.3" }),
          wt(d.products.length + " " + LB("products", "products"), 12, c.mute),
        ]), { go: "shop", set: `cat=${i}` }))),
    ]),
    n("Stack", "Deals", { ...AUTO, width: W, padding: "36px 0 8px", gap: "18px" }, [
      n("Row", "Deals head", { justifyContent: "space-between", alignItems: "center", width: "100%" }, [
        wt(dealsTitle, 28, c.ink, { fontFamily: font, fontWeight: "800", letterSpacing: "-0.02em" }),
        lnk(discounted.length ? LB("shopAllDeals", "Shop all deals") : LB("shopAll", "Shop all"), "shop", c.accent, 14, { fontWeight: "700" }),
      ]),
      n("Row", "Deal cards", { gap: "16px", flexWrap: "wrap", alignItems: "stretch" }, deals.map((f) => card(f, false, deals.length))),
    ]),
    ...(featuredRest.length ? [n("Stack", "Featured", { ...AUTO, width: W, padding: "28px 0 8px", gap: "18px" }, [
      wt(LB("featured", "Featured products"), 28, c.ink, { fontFamily: font, fontWeight: "800", letterSpacing: "-0.02em" }),
      n("Row", "Featured cards", { gap: "16px", flexWrap: "wrap", alignItems: "stretch" }, featuredRest.map((f) => card(f, false, featuredRest.length))),
    ])] : []),
    n("Stack", "Story", { ...AUTO, width: W, padding: "40px 0 60px", gap: "14px" }, [
      wt(b.about.title, 26, c.ink, { fontFamily: font, fontWeight: "800", letterSpacing: "-0.02em" }),
      wt(b.about.body, 15, c.mute, { lineHeight: "1.6", width: "720px" }),
      lnk(LB("moreAbout", "More about") + " " + b.name, "about", c.accent, 14.5, { fontWeight: "700" }),
    ]),
  ]);

  const tabBase = { width: cellW(b.departments.length, 10), height: "40px", lineHeight: "38px", paddingX: "10px", borderRadius: "999px", borderWidth: "1px", borderColor: c.ink, fontWeight: "600", textAlign: "center" };
  const tabs = n("Row", "Department tabs", { gap: "10px", flexWrap: "wrap", width: "100%" }, b.departments.flatMap((d, i) => [
    A(wt(d.title, 14, c.bg, { ...tabBase, background: c.ink }), { showIf: `cat=${i}` }),
    A(wt(d.title, 14, c.ink, { ...tabBase, background: "transparent" }), { showIf: `!cat=${i}`, set: `cat=${i}` }),
  ]));

  const shop = screen("shop", { ...AUTO, width: W, padding: "40px 0 60px", gap: "22px" }, [
    wt(LB("shop", "Shop"), 38, c.ink, { fontFamily: font, fontWeight: "800", letterSpacing: "-0.02em" }),
    input("q", LB("search", "Search products, brands and categories"), "100%", 48, 14.5, c),
    tabs,
    ...b.departments.map((d, i) => A(n("Stack", d.title + " section", { gap: "16px", width: "100%" }, [
      wt(d.title, 21, c.ink, { fontFamily: font, fontWeight: "700", paddingBottom: "6px", borderBottomWidth: "2px", borderColor: c.accent, width: "100%" }),
      n("Row", d.title + " products", { gap: "16px", flexWrap: "wrap", alignItems: "stretch" }, d.products.map((p) => card(flat.find((f) => f.p === p)!, true, d.products.length))),
    ]), { showIf: `cat=${i}` })),
    n("Row", "Cart bar", { gap: "14px", alignItems: "center" }, [
      pill(LB("viewCart", "View cart"), "cart", c.ink, c.bg, { h: 46, radius: c.radius, weight: "700" }),
      A(n("Row", "count", { gap: "6px" }, [A(wt("0", 14, c.mute, { fontWeight: "700" }), { cartCount: "1" }), wt(LB("itemsInCart", "items in your cart"), 14, c.mute)]), { showIf: "cart" }),
    ]),
  ]);

  const product = screen("product", {}, [
    A(n("Stack", "No product", { ...AUTO, width: "520px", marginTop: "90px", gap: "14px", alignItems: "center" }, [
      ic("package", 40, c.mute),
      wt("No product selected", 24, c.ink, { fontFamily: font, fontWeight: "800", ...AUTO }),
      wt("Pick a product from the shop to see its details.", 14, c.mute, { ...AUTO }),
      pill("Back to shop", "shop", c.accent, c.accentFg, { h: 46, radius: c.radius, weight: "700" }),
    ]), { showIf: "!p" }),
    ...flat.map((f) => detail(f)),
  ]);

  const cart = screen("cart", { ...AUTO, width: "720px", padding: "56px 0", gap: "14px" }, [
    wt(LB("cart", "Cart"), 36, c.ink, { fontFamily: font, fontWeight: "800" }),
    A(n("Stack", "Empty", { gap: "12px" }, [
      wt("Your cart is empty. Add something from the shop.", 15, c.mute),
      pill("Start shopping", "shop", c.accent, c.accentFg, { h: 46, radius: c.radius, weight: "700" }),
    ]), { showIf: "!cart" }),
    A(n("Stack", "Cart lines", { gap: "10px" }, []), { cartList: "1", cartInk: c.ink, cartLine: c.line, cartAccent: c.ink }),
    A(n("Stack", "Cart footer", { gap: "12px" }, [
      n("Row", "Totals", { justifyContent: "space-between", paddingTop: "10px" }, [wt("Subtotal", 16, c.mute), A(wt("0.00", 18, c.ink, { fontWeight: "800" }), { cartTotal: "1" })]),
      n("Row", "Actions", { gap: "12px" }, [
        pill("Proceed to checkout", "checkout", c.accent, c.accentFg, { h: 50, radius: c.radius, weight: "700", px: "30px" }),
        pill("Continue shopping", "shop", "transparent", c.ink, { h: 50, radius: c.radius, line: c.ink }),
      ]),
    ]), { showIf: "cart" }),
  ]);

  const cityChip = (city: string) => [
    A(wt(city, 13.5, c.accentFg, { height: "40px", lineHeight: "38px", paddingX: "18px", borderRadius: c.radius, background: c.accent, fontWeight: "600" }), { showIf: `city=${city}` }),
    A(wt(city, 13.5, c.ink, { height: "40px", lineHeight: "38px", paddingX: "18px", borderRadius: c.radius, borderWidth: "1px", borderColor: c.line, background: c.card }), { showIf: `!city=${city}`, set: `city=${city}` }),
  ];

  const locked = (what: string, hint: string) =>
    n("Stack", "LOCKED " + what, { gap: "6px", padding: "16px", borderRadius: c.radius, borderWidth: "2px", borderColor: c.mute, background: c.card, width: "100%" }, [
      n("Row", "lock head", { gap: "8px", alignItems: "center" }, [ic("lock", 15, c.mute), wt(what + " is locked", 14, c.ink, { fontWeight: "700" })]),
      wt("Enable here: " + hint, 12.5, c.mute),
    ]);

  const checkout = screen("checkout", { ...AUTO, width: "640px", padding: "56px 0", gap: "14px" }, [
    wt("Checkout", 36, c.ink, { fontFamily: font, fontWeight: "800" }),
    A(n("Stack", "Empty", { gap: "12px" }, [
      wt("Your cart is empty, so there is nothing to check out.", 15, c.mute),
      pill("Start shopping", "shop", c.accent, c.accentFg, { h: 46, radius: c.radius, weight: "700" }),
    ]), { showIf: "!cart" }),
    A(n("Stack", "Checkout form", { gap: "14px", width: "100%" }, [
      wt("Contact", 13, c.mute, { fontWeight: "700" }),
      input("co-name", "Full name", "100%", 48, 14.5, c),
      input("co-phone", "Phone number", "100%", 48, 14.5, c),
      wt("Delivery address", 13, c.mute, { fontWeight: "700" }),
      input("co-address", "Street address", "100%", 48, 14.5, c),
      n("Row", "Cities", { gap: "10px", flexWrap: "wrap" }, b.checkout.cities.flatMap((city) => cityChip(city))),
      n("Row", "Order total", { justifyContent: "space-between", paddingTop: "8px" }, [wt("Total", 16, c.mute), A(wt("0.00", 20, c.ink, { fontWeight: "800" }), { cartTotal: "1" })]),
      locked("Payment", "connect a payment provider (card, wallet or cash on delivery) to take real payments."),
      A(pill("Place order", "done", c.accent, c.accentFg, { h: 52, radius: c.radius, weight: "700", w: "100%" }), { cartClear: "1" }),
    ]), { showIf: "cart" }),
  ]);

  const account = screen("account", { ...AUTO, width: "440px", padding: "70px 0", gap: "14px" }, [
    wt(LB("signIn", "Sign in"), 34, c.ink, { fontFamily: font, fontWeight: "800" }),
    input("ac-email", "Email address", "100%", 48, 14.5, c),
    input("ac-pass", "Password", "100%", 48, 14.5, c),
    locked("Sign-in", "connect an auth provider so customers can log in, see orders and save addresses."),
    pill("Continue shopping", "shop", "transparent", c.ink, { h: 46, radius: c.radius, line: c.ink }),
  ]);

  const about = screen("about", { ...AUTO, width: "760px", padding: "60px 0", gap: "16px" }, [
    wt(b.about.title, 38, c.ink, { fontFamily: font, fontWeight: "800", letterSpacing: "-0.02em" }),
    wt(b.about.body, 16, c.mute, { lineHeight: "1.65" }),
    wt("Contact & locations", 20, c.ink, { fontFamily: font, fontWeight: "800", paddingTop: "10px" }),
    ...b.stores.map((s) => n("Row", s.name, { gap: "18px", alignItems: "center", padding: "18px 20px", borderRadius: c.radius, borderWidth: "1px", borderColor: c.line, background: c.card }, [
      ic("map-pin", 20, c.accent),
      n("Stack", "t", { flex: "1", gap: "2px" }, [wt(s.name, 15.5, c.ink, { fontWeight: "700" }), wt(s.address, 13.5, c.mute)]),
      wt(s.detail, 13, c.mute),
    ])),
    pill("Shop now", "shop", c.accent, c.accentFg, { h: 46, radius: c.radius, weight: "700", w: "200px" }),
  ]);

  const done = screen("done", { ...AUTO, width: "520px", marginTop: "100px", gap: "14px", alignItems: "center" }, [
    ic("check-circle", 56, c.stock),
    wt("Thank you! Your order is placed.", 30, c.ink, { fontFamily: font, fontWeight: "800", textAlign: "center", ...AUTO }),
    pill("Back to home", "home", c.accent, c.accentFg, { h: 46, radius: c.radius, weight: "700" }),
  ]);

  const foot = n("Row", "Footer", { width: "100%", flex: "none", padding: "26px 40px", background: c.ink, alignItems: "center", gap: "24px" }, [
    wt(b.logo.text, 16, c.bg, { fontFamily: font, fontWeight: "800" }),
    ...[LB("privacy", "Privacy"), LB("terms", "Terms")].map((l) => wt(l, 13, c.bg, { opacity: "0.7" })),
  ]);

  const root = page(b.name, c.bg, "column", [promo, nav, n("Stack", "Content", { flex: "1" }, [home, shop, product, cart, checkout, account, about, done]), foot], SANS, "home");
  root.props.init = "cat=0";
  if (fam) {
    // Kit helpers set the default sans stack on every text node; swap it for the brand's own font.
    const swap = (nd: ForgeNode) => { if (nd.style.fontFamily === SANS0 || nd.style.fontFamily === SERIF0) nd.style.fontFamily = fam; nd.children.forEach(swap); };
    swap(root);
  }
  return root;
}

/** Registry wiring: families expose build(b). */
export const build = shopSite;
