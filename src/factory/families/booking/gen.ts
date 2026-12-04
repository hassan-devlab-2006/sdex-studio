import type { ForgeNode } from "@/lib/ast/types";
import { n, wt as baseWt, ic, A, AUTO, pill, lnk, screen, page } from "@/lib/ast/templates/kit2";
import type { BookingBrand, Extra, Listing, Unit } from "./schema";

/**
 * One generator for the booking family: travel, hotels and real estate.
 * A brand JSON becomes a ten page interface: home, results, detail, book, done,
 * offers, places, account, help, about. Real interactions only: the search panel
 * writes flags, the filters hide listings, rooms and add-ons go into the basket,
 * the booking form carries the basket total, and every button lands somewhere.
 *
 * Verification wording lives in the data (note, assets), never in the rendered page.
 */
const W = "1180px";
const priced = (s: string) => /\d/.test(s);
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "item";

export function bookingSite(b: BookingBrand, strip = false): ForgeNode {
  const c = b.theme;
  const font = c.fontFamily;
  const hfont = c.headFont ?? c.fontFamily;
  const wt: typeof baseWt = (text, size, color, style) => baseWt(text, size, color, c.headFont && size >= 17 && Number(style?.fontWeight ?? 400) >= 700 && style?.fontFamily === font ? { ...style, fontFamily: hfont, fontWeight: String(c.headWeight ?? style?.fontWeight) } : style);
  const noun = b.labels?.noun ?? "hotel";
  const cap = (w: string) => w.charAt(0).toUpperCase() + w.slice(1);
  const img = (u?: string) => (strip ? undefined : u);
  const up = (extra: Record<string, string> = {}) => (c.caps ? { textTransform: "uppercase", letterSpacing: "0.09em", ...extra } : extra);
  const label = (t: string) => wt(t, 12.5, c.mute, { fontFamily: font, fontWeight: "700", ...up() });

  /* ------------------------------------------------------------ chrome */

  // Cart in the top nav only when the brand's own nav carries a cart-like label (exact label match).
  const showCart = ((b.nav ?? []) as { label: string }[]).some((l) => /^(cart|basket|bag|trolley)$/i.test(l.label.trim()));

  const logoNode = img(b.logo.image)
    ? n("Image", b.name + " logo", { height: "42px", width: "auto", maxWidth: "220px", objectFit: "contain", background: "transparent", borderWidth: "0px" }, [], { src: b.logo.image!, alt: b.name })
    : wt(b.logo.text, 22, c.navInk, { fontFamily: font, fontWeight: "800", letterSpacing: "-0.02em" });

  const nav = n("Row", "Top navigation", { width: "100%", height: "66px", flex: "none", paddingX: "40px", alignItems: "center", gap: "30px", background: c.navBg, borderBottomWidth: "1px", borderColor: c.line }, [
    A(logoNode, { go: "home" }),
    n("Row", "Nav links", { gap: "24px", marginLeft: "18px", alignItems: "center" }, b.nav.map((l) => lnk(l.label, l.go, c.navInk, 14.5, { fontFamily: font, fontWeight: "600" }))),
    n("Row", "Nav right", { marginLeft: "auto", gap: "18px", alignItems: "center" }, [
      lnk("Sign in", "account", c.navInk, 14, { fontFamily: font, fontWeight: "600" }),
      ...(showCart ? [A(n("Row", "Basket", { gap: "8px", alignItems: "center" }, [
        ic("briefcase", 16, c.navInk),
        wt("Basket", 14, c.navInk, { fontFamily: font, fontWeight: "600" }),
        A(wt("0", 11.5, c.accentFg, { paddingX: "7px", height: "20px", lineHeight: "20px", borderRadius: "999px", background: c.accent, fontWeight: "700" }), { cartCount: "1", showIf: "cart" }),
      ]), { go: "book" })] : []),
    ]),
  ]);

  const promo = b.promo
    ? n("Row", "Promo bar", { width: "100%", height: "34px", flex: "none", background: c.ink, alignItems: "center", justifyContent: "center" }, [
        wt(b.promo, 12.5, c.bg, { fontFamily: font, ...AUTO }),
      ])
    : n("Box", "no promo", { height: "0px", flex: "none" });

  /* ------------------------------------------------------------ pieces */

  /* A missing photo is dropped from the layout. It never becomes a letter tile, an icon in a
     box or another photo standing in for it: every rendered photo is the one the data names,
     taken from the brand's own site. */
  const photo = (src: string | undefined, name: string, h: number, w = "100%", r = c.radius) =>
    img(src)
      ? n("Image", name + " photo", { width: w, height: `${h}px`, objectFit: "cover", borderRadius: r, background: c.card, borderWidth: "0px" }, [], { src: src!, alt: name })
      : n("Box", name + " image", { height: "0px", flex: "none" });

  const inputRow = (bind: string, ph: string, w: string, h = 46) =>
    n("Row", ph + " field", { width: w, height: `${h}px`, paddingX: "12px", borderRadius: c.radius, borderWidth: "1px", borderColor: c.line, background: "#ffffff", alignItems: "center" }, [
      n("Input", ph, { width: "100%", height: "22px", fontSize: "14.5px", color: c.ink, background: "transparent", borderWidth: "0px", padding: "0px", fontFamily: font }, [], { placeholder: ph, bind }),
    ]);

  const chip = (text: string, set: string, active = false) =>
    A(wt(text, 13, active ? c.accentFg : c.ink, { fontFamily: font, height: "36px", lineHeight: "34px", paddingX: "14px", borderRadius: "999px", borderWidth: "1px", borderColor: active ? c.accent : c.line, background: active ? c.accent : "#ffffff", fontWeight: "600", whiteSpace: "nowrap" }), { set });

  /** A filter that hides listings which lack it. Two copies carry the on and off look. */
  const toggleChip = (text: string, flag: string) =>
    n("Row", text + " filter", { gap: "0px" }, [
      A(wt(text, 13, c.accentFg, { fontFamily: font, height: "36px", lineHeight: "34px", paddingX: "14px", borderRadius: "999px", borderWidth: "1px", borderColor: c.accent, background: c.accent, fontWeight: "600", whiteSpace: "nowrap" }), { toggle: flag, showIf: flag }),
      A(wt(text, 13, c.ink, { fontFamily: font, height: "36px", lineHeight: "34px", paddingX: "14px", borderRadius: "999px", borderWidth: "1px", borderColor: c.line, background: "#ffffff", fontWeight: "600", whiteSpace: "nowrap" }), { toggle: flag, showIf: "!" + flag }),
    ]);

  const primary = (text: string, go: string, w?: string) =>
    pill(text, go, c.accent, c.accentFg, { h: 46, size: 14.5, radius: c.radius, weight: "700", px: "24px", ...(w ? { w } : {}) });
  const secondary = (text: string, go: string, w?: string) =>
    pill(text, go, "transparent", c.ink, { h: 46, size: 14.5, radius: c.radius, weight: "700", px: "24px", line: c.line, ...(w ? { w } : {}) });

  const ratingRow = (l: Listing) =>
    !l.rating ? n("Box", "no rating", { height: "0px", flex: "none" }) : n("Row", "Rating", { gap: "8px", alignItems: "center" }, [
      ic("star", 14, c.accent),
      wt(l.rating, 13.5, c.ink, { fontFamily: font, fontWeight: "700" }),
      ...(l.reviews ? [wt(l.reviews + " reviews", 12.5, c.mute, { fontFamily: font })] : []),
    ]);

  /* ------------------------------------------------------------ search panel */

  const fieldLabels = b.search.fields.map((f) => f.label.toLowerCase());
  const groupLabel = (t: string) => (fieldLabels.includes(t.toLowerCase()) ? n("Box", "no label", { height: "0px", flex: "none" }) : label(t));
  const searchPanel = n("Stack", "Search panel", { width: "100%", padding: "18px", gap: "14px", borderRadius: c.radius, background: "#ffffff", boxShadow: "0 12px 34px rgba(20, 10, 30, 0.18)" }, [
    n("Row", "Search fields", { gap: "12px", alignItems: "flex-end", width: "100%" }, [
      ...b.search.fields.map((f) => n("Stack", f.label, { flex: "1", gap: "6px" }, [label(f.label), inputRow(f.bind, f.placeholder, "100%")])),
      primary(b.search.cta, "results"),
    ]),
    n("Row", "Quick picks", { gap: "22px", alignItems: "flex-start", flexWrap: "wrap" }, [
      n("Stack", "Places", { gap: "8px" }, [
        groupLabel(b.labels?.placesLabel ?? "Popular places"),
        n("Row", "Place chips", { gap: "8px", flexWrap: "wrap" }, b.search.places.map((p) => chip(p, "dest=" + slug(p)))),
      ]),
      n("Stack", "Nights", { gap: "8px" }, [
        groupLabel(b.labels?.nightsLabel ?? "Length of stay"),
        n("Row", "Night chips", { gap: "8px", flexWrap: "wrap" }, b.search.nights.map((t, i) => chip(t, "nights=" + (i + 1)))),
      ]),
      n("Stack", "Guests", { gap: "8px" }, [
        groupLabel(b.labels?.guestsLabel ?? "Guests"),
        n("Row", "Guest chips", { gap: "8px", flexWrap: "wrap" }, b.search.guests.map((t, i) => chip(t, "guests=" + (i + 1)))),
      ]),
    ]),
  ]);

  /* ------------------------------------------------------------ home */

  const heroCopy = n("Stack", "Hero copy", { gap: "16px", ...(c.variant === "center" ? { alignItems: "center", width: "100%" } : { width: "520px", flex: "none" }) }, [
    ...(b.hero.eyebrow ? [wt(b.hero.eyebrow, 12.5, c.heroInk, { fontFamily: font, fontWeight: "700", opacity: "0.8", ...up() })] : []),
    wt(b.hero.headline, c.variant === "center" ? 54 : 50, c.heroInk, { fontFamily: font, fontWeight: "800", letterSpacing: "-0.03em", lineHeight: "1.05", ...(c.variant === "center" ? { textAlign: "center", width: "820px", ...AUTO } : {}) }),
    wt(b.hero.sub, 16.5, c.heroInk, { fontFamily: font, lineHeight: "1.5", opacity: "0.9", ...(c.variant === "center" ? { textAlign: "center", width: "640px", ...AUTO } : {}) }),
    n("Row", "Hero actions", { gap: "12px", paddingTop: "6px" }, [
      pill(b.hero.cta, "results", c.accent, c.accentFg, { h: 48, size: 15, radius: c.radius, weight: "700", px: "26px" }),
      pill(b.hero.cta2, "offers", "transparent", c.heroInk, { h: 48, size: 15, radius: c.radius, weight: "700", px: "26px", line: c.heroInk }),
    ]),
  ]);

  const hero = c.variant === "center"
    ? n("Stack", "Hero", { width: "100%", flex: "none", padding: "64px 40px 30px", background: c.heroBg, alignItems: "center", gap: "24px" }, [heroCopy])
    : n("Row", "Hero", { width: "100%", flex: "none", padding: "48px 60px 26px", background: c.heroBg, alignItems: "center", gap: "40px", justifyContent: "space-between" }, [
        heroCopy,
        photo(b.hero.image, b.name, 330, "540px", c.radius),
      ]);

  const featured = b.listings.items.slice(0, 3);
  const listingCard = (l: Listing, w = "100%") =>
    n("Stack", l.name, { width: w, flex: "none", gap: "10px", padding: "12px", borderRadius: c.radius, borderWidth: "1px", borderColor: c.line, background: "#ffffff" }, [
      photo(l.image ?? l.images?.[0], l.name, 170),
      n("Row", "Head", { gap: "10px", alignItems: "flex-start" }, [
        n("Stack", "Names", { flex: "1", gap: "2px" }, [
          wt(l.name, 15.5, c.ink, { fontFamily: font, fontWeight: "700", lineHeight: "1.3" }),
          wt(l.area, 12.5, c.mute, { fontFamily: font }),
        ]),
        ...(l.badge ? [wt(l.badge, 11, c.accentFg, { paddingX: "8px", height: "20px", lineHeight: "20px", borderRadius: "999px", background: c.accent, fontWeight: "700", whiteSpace: "nowrap" })] : []),
      ]),
      ratingRow(l),
      n("Row", "Tags", { gap: "6px", flexWrap: "wrap" }, l.tags.slice(0, 3).map((t) => wt(t, 11.5, c.mute, { fontFamily: font, paddingX: "8px", height: "24px", lineHeight: "22px", borderRadius: "999px", borderWidth: "1px", borderColor: c.line }))),
      n("Box", "spacer", { flex: "1" }),
      n("Row", "Foot", { justifyContent: "space-between", alignItems: "center", gap: "10px", paddingTop: "4px" }, [
        priced(l.price)
          ? n("Row", "Price", { alignItems: "flex-end", gap: "5px" }, [wt(l.price, 18, c.ink, { fontFamily: font, fontWeight: "800" }), wt(l.per, 12, c.mute, { fontFamily: font, paddingBottom: "3px" })])
          : n("Box", "no price", { height: "0px", flex: "none" }),
        A(wt("View", 13, c.accentFg, { fontFamily: font, height: "34px", lineHeight: "34px", paddingX: "16px", borderRadius: c.radius, background: c.accent, fontWeight: "700", textAlign: "center" }), { go: "detail", set: "hotel=" + l.id }),
      ]),
    ]);

  const searchSection = n("Stack", "Search band", { ...AUTO, width: W, padding: "26px 0 0", gap: "16px" }, [
    wt(b.search.title, 20, c.ink, { fontFamily: font, fontWeight: "800", letterSpacing: "-0.02em" }),
    searchPanel,
  ]);

  const listingsSection = n("Stack", "Featured stays", { ...AUTO, width: W, padding: "46px 0 10px", gap: "16px" }, [
      n("Row", "Head", { justifyContent: "space-between", alignItems: "flex-end" }, [
        n("Stack", "T", { gap: "4px" }, [wt(b.listings.title, 28, c.ink, { fontFamily: font, fontWeight: "800", letterSpacing: "-0.02em", ...up() }), wt(b.listings.sub, 13.5, c.mute, { fontFamily: font })]),
        lnk("See all places \u2192", "places", c.accent, 14, { fontFamily: font, fontWeight: "700" }),
      ]),
      n("Row", "Cards", { gap: "16px", alignItems: "stretch" }, featured.map((l) => listingCard(l, "378px"))),
  ]);

  const offersSection = n("Stack", "Offers strip", { ...AUTO, width: W, padding: "36px 0 56px", gap: "14px" }, [
      wt(b.offers.title, 24, c.ink, { fontFamily: font, fontWeight: "800", letterSpacing: "-0.02em" }),
      n("Row", "Offer cards", { gap: "14px", alignItems: "stretch", flexWrap: "wrap" }, b.offers.items.slice(0, 3).map((o) => n("Stack", o.title, { width: "378px", flex: "none", gap: "8px", padding: "20px", borderRadius: c.radius, background: c.card }, [
        wt(o.title, 17, c.ink, { fontFamily: font, fontWeight: "700" }),
        wt(o.body, 13, c.mute, { fontFamily: font, lineHeight: "1.5", minHeight: "54px" }),
        ...(o.price && priced(o.price) ? [wt(o.price, 15, c.ink, { fontFamily: font, fontWeight: "800" })] : []),
        lnk(o.cta + " \u2192", o.go, c.accent, 13.5, { fontFamily: font, fontWeight: "700" }),
      ]))),
  ]);

  const storySection = n("Row", "Story", { ...AUTO, width: W, padding: "0 0 60px", gap: "36px", alignItems: "center" }, [
      photo(b.about.image, b.about.title, 260, "460px", c.radius),
      n("Stack", "Story copy", { flex: "1", gap: "12px" }, [
        wt(b.about.title, 26, c.ink, { fontFamily: font, fontWeight: "800", letterSpacing: "-0.02em" }),
        wt(b.about.body, 15, c.mute, { fontFamily: font, lineHeight: "1.6" }),
        n("Row", "Points", { gap: "10px", flexWrap: "wrap" }, b.about.points.map((p) => n("Row", p, { gap: "6px", alignItems: "center" }, [ic("check", 14, c.accent), wt(p, 13, c.ink, { fontFamily: font, fontWeight: "600" })]))),
        lnk("More about us \u2192", "about", c.accent, 14, { fontFamily: font, fontWeight: "700" }),
      ]),
  ]);

  /* A brand picks the order of its own home sections; the hero always leads. */
  const sectionNodes: Record<string, ForgeNode> = { search: searchSection, listings: listingsSection, offers: offersSection, story: storySection };
  const order = b.homeSections && b.homeSections.length ? b.homeSections : ["search", "listings", "offers", "story"];
  const home = screen("home", {}, [hero, ...order.map((k) => sectionNodes[k]).filter(Boolean)]);

  /* ------------------------------------------------------------ results */

  const summary = n("Row", "Search summary", { gap: "8px", alignItems: "center", flexWrap: "wrap" }, [
    ...b.search.places.map((p) => A(wt(p, 13, c.ink, { fontFamily: font, fontWeight: "700" }), { showIf: "dest=" + slug(p) })),
    wt("\u00b7", 13, c.mute, { fontFamily: font }),
    ...b.search.nights.map((t, i) => A(wt(t, 13, c.ink, { fontFamily: font, fontWeight: "700" }), { showIf: "nights=" + (i + 1) })),
    wt("\u00b7", 13, c.mute, { fontFamily: font }),
    ...b.search.guests.map((t, i) => A(wt(t, 13, c.ink, { fontFamily: font, fontWeight: "700" }), { showIf: "guests=" + (i + 1) })),
  ]);

  const results = screen("results", { ...AUTO, width: W, padding: "40px 0 64px", gap: "20px" }, [
    n("Stack", "Head", { gap: "8px", width: "100%" }, [
      wt(b.listings.title, 36, c.ink, { fontFamily: font, fontWeight: "800", letterSpacing: "-0.03em", ...up() }),
      n("Row", "Sub row", { gap: "14px", alignItems: "center" }, [wt(b.listings.sub, 14, c.mute, { fontFamily: font }), summary]),
    ]),
    n("Row", "Filters", { gap: "10px", alignItems: "center", flexWrap: "wrap" }, [
      n("Row", "Filter label", { gap: "6px", alignItems: "center" }, [ic("filter", 14, c.mute), label("Filter")]),
      ...b.filters.map((f) => toggleChip(f.label, f.flag)),
      A(wt("Clear", 13, c.mute, { fontFamily: font, height: "36px", lineHeight: "34px", paddingX: "12px", textDecoration: "underline" }), { set: b.filters.map((f) => f.flag + "=").join(";") }),
    ]),
    n("Row", "Result grid", { gap: "16px", flexWrap: "wrap", alignItems: "stretch", width: "100%" }, b.listings.items.map((l) => {
      const cond = l.lacks.map((f) => "!" + f).join("&");
      const card = listingCard(l, "378px");
      return cond ? A(card, { showIf: cond }) : card;
    })),
    n("Row", "Results foot", { gap: "12px", alignItems: "center" }, [
      secondary("Back to search", "home"),
      secondary(cap(noun) + " directory", "places"),
    ]),
  ]);

  /* ------------------------------------------------------------ detail */

  const fact = (k: string, v: string) =>
    n("Stack", k, { width: "250px", flex: "none", gap: "2px" }, [label(k), wt(v, 14, c.ink, { fontFamily: font, fontWeight: "600" })]);

  const detailBlocks = b.listings.items.map((l) =>
    A(n("Stack", l.name + " page", { width: "100%", gap: "20px" }, [
      n("Row", "Gallery", { gap: "10px", width: "100%" }, [
        photo(l.images?.[0] ?? l.image, l.name, 300, "660px", c.radius),
        n("Stack", "Thumbs", { gap: "10px", width: "380px", flex: "none" }, [
          photo(l.images?.[1], l.name, 145, "100%", c.radius),
          photo(l.images?.[2] ?? l.image, l.name, 145, "100%", c.radius),
        ]),
      ]),
      n("Row", "Title row", { gap: "18px", alignItems: "flex-end", justifyContent: "space-between", width: "100%" }, [
        n("Stack", "Titles", { gap: "6px", flex: "1" }, [
          wt(l.name, 32, c.ink, { fontFamily: font, fontWeight: "800", letterSpacing: "-0.02em" }),
          wt(l.area, 14, c.mute, { fontFamily: font }),
          ratingRow(l),
        ]),
        n("Row", "Actions", { gap: "10px" }, [secondary("See places", "places"), primary("Book this " + noun, "book")]),
      ]),
      n("Row", "Facts", { gap: "18px", flexWrap: "wrap", padding: "18px 0", borderBottomWidth: "1px", borderColor: c.line, width: "100%" }, [
        fact("Address", l.address),
        ...(l.phone ? [fact("Phone", l.phone)] : []),
        ...(l.checkIn ? [fact("Check-in", l.checkIn)] : []),
        ...(l.checkOut ? [fact("Check-out", l.checkOut)] : []),
      ]),
      n("Row", "About row", { gap: "36px", alignItems: "flex-start", width: "100%" }, [
        n("Stack", "About copy", { flex: "1", gap: "10px" }, [
          wt("About this " + noun, 18, c.ink, { fontFamily: font, fontWeight: "700" }),
          wt(l.about, 14.5, c.mute, { fontFamily: font, lineHeight: "1.6" }),
          wt(l.policy, 13, c.mute, { fontFamily: font, lineHeight: "1.5" }),
        ]),
        n("Stack", "Facilities", { width: "380px", flex: "none", gap: "8px" }, [
          wt(cap(noun) + " facilities", 18, c.ink, { fontFamily: font, fontWeight: "700" }),
          n("Row", "Amenities", { gap: "8px", flexWrap: "wrap" }, l.tags.map((t) => wt(t, 12.5, c.ink, { fontFamily: font, paddingX: "10px", height: "28px", lineHeight: "26px", borderRadius: "999px", borderWidth: "1px", borderColor: c.line, background: c.card }))),
        ]),
      ]),
    ]), { showIf: "hotel=" + l.id }),
  );

  const unitCard = (u: Unit) =>
    n("Stack", u.name, { width: "378px", flex: "none", gap: "10px", padding: "14px", borderRadius: c.radius, borderWidth: "1px", borderColor: c.line, background: "#ffffff" }, [
      photo(u.image, u.name, 150),
      wt(u.name, 16, c.ink, { fontFamily: font, fontWeight: "700" }),
      wt(u.desc, 13, c.mute, { fontFamily: font, lineHeight: "1.5", minHeight: "58px" }),
      n("Row", "Feats", { gap: "6px", flexWrap: "wrap" }, u.feats.slice(0, 3).map((f) => wt(f, 11.5, c.mute, { fontFamily: font, paddingX: "8px", height: "24px", lineHeight: "22px", borderRadius: "999px", borderWidth: "1px", borderColor: c.line }))),
      n("Box", "spacer", { flex: "1" }),
      n("Row", "Foot", { justifyContent: "space-between", alignItems: "center", paddingTop: "4px" }, [
        priced(u.price)
          ? n("Row", "Price", { alignItems: "flex-end", gap: "5px" }, [wt(u.price, 17, c.ink, { fontFamily: font, fontWeight: "800" }), wt(u.per, 12, c.mute, { fontFamily: font, paddingBottom: "3px" })])
          : n("Box", "no price", { height: "0px", flex: "none" }),
        n("Row", "Pick", { gap: "8px" }, [
          A(wt("Select", 13, c.accentFg, { fontFamily: font, height: "34px", lineHeight: "34px", paddingX: "16px", borderRadius: c.radius, background: c.accent, fontWeight: "700", textAlign: "center" }), { set: "room=" + u.id, showIf: "!room=" + u.id }),
          A(wt("Selected", 13, c.accent, { fontFamily: font, height: "34px", lineHeight: "32px", paddingX: "16px", borderRadius: c.radius, borderWidth: "1px", borderColor: c.accent, fontWeight: "700", textAlign: "center" }), { set: "room=" + u.id, showIf: "room=" + u.id }),
        ]),
      ]),
    ]);

  const extraCard = (e: Extra) =>
    n("Stack", e.name, { width: "378px", flex: "none", gap: "8px", padding: "16px", borderRadius: c.radius, borderWidth: "1px", borderColor: c.line, background: c.card }, [
      n("Row", "Head", { justifyContent: "space-between", alignItems: "center" }, [
        wt(e.name, 15.5, c.ink, { fontFamily: font, fontWeight: "700" }),
        ...(priced(e.price) ? [wt(e.price, 16, c.ink, { fontFamily: font, fontWeight: "800" })] : []),
      ]),
      wt(e.desc, 12.5, c.mute, { fontFamily: font, lineHeight: "1.5", minHeight: "54px" }),
      n("Box", "spacer", { flex: "1" }),
      priced(e.price)
        ? A(wt("Add to basket", 13, c.accentFg, { fontFamily: font, height: "34px", lineHeight: "34px", borderRadius: c.radius, background: c.accent, textAlign: "center", fontWeight: "700" }), { cartAdd: `${e.name}|${e.price}|${img(e.image) ?? ""}` })
        : A(wt("See the offer", 13, c.ink, { fontFamily: font, height: "34px", lineHeight: "32px", borderRadius: c.radius, borderWidth: "1px", borderColor: c.ink, textAlign: "center", fontWeight: "700" }), { go: "offers" }),
    ]);

  const detail = screen("detail", { ...AUTO, width: W, padding: "30px 0 64px", gap: "26px" }, [
    n("Row", "Breadcrumb", { gap: "8px", alignItems: "center" }, [
      lnk("Home", "home", c.mute, 12.5, { fontFamily: font }),
      wt("/", 12.5, c.mute, { fontFamily: font }),
      lnk(b.places.title, "places", c.mute, 12.5, { fontFamily: font }),
      wt("/", 12.5, c.mute, { fontFamily: font }),
      wt(cap(noun), 12.5, c.ink, { fontFamily: font, fontWeight: "600" }),
    ]),
    ...detailBlocks,
    n("Stack", "Rooms", { width: "100%", gap: "14px", paddingTop: "10px", borderTopWidth: "1px", borderColor: c.line }, [
      wt(b.units.title, 26, c.ink, { fontFamily: font, fontWeight: "800", letterSpacing: "-0.02em" }),
      wt(b.units.sub, 13.5, c.mute, { fontFamily: font }),
      n("Row", "Room cards", { gap: "16px", flexWrap: "wrap", alignItems: "stretch" }, b.units.items.map(unitCard)),
      n("Row", "Room foot", { gap: "12px", alignItems: "center" }, [
        primary(b.labels?.continueCta ?? "Continue to booking", "book"),
        
      ]),
    ]),
    n("Stack", "Extras", { width: "100%", gap: "14px" }, [
      wt(b.extras.title, 26, c.ink, { fontFamily: font, fontWeight: "800", letterSpacing: "-0.02em" }),
      wt(b.extras.sub, 13.5, c.mute, { fontFamily: font }),
      n("Row", "Extra cards", { gap: "16px", flexWrap: "wrap", alignItems: "stretch" }, b.extras.items.map(extraCard)),
    ]),
  ]);

  /* ------------------------------------------------------------ book */

  const bookSummary = n("Stack", "Booking summary", { width: "380px", flex: "none", gap: "12px", padding: "22px", borderRadius: c.radius, borderWidth: "1px", borderColor: c.line, background: c.card, alignSelf: "flex-start" }, [
    wt(b.labels?.stayTitle ?? "Your stay", 19, c.ink, { fontFamily: font, fontWeight: "800" }),
    n("Stack", "Hotel", { gap: "2px" }, [
      label(b.labels?.hotelLabel ?? cap(noun)),
      ...b.listings.items.map((l) => A(wt(l.name, 14.5, c.ink, { fontFamily: font, fontWeight: "700" }), { showIf: "hotel=" + l.id })),
    ]),
    n("Stack", "Room", { gap: "2px" }, [
      label(b.labels?.unitLabel ?? "Room"),
      ...b.units.items.map((u) => A(wt(u.name, 14.5, c.ink, { fontFamily: font, fontWeight: "700" }), { showIf: "room=" + u.id })),
      A(wt(b.labels?.unitHint ?? ("Choose a room on the " + noun + " page"), 13.5, c.mute, { fontFamily: font }), { showIf: "!room" }),
    ]),
    n("Row", "Length", { gap: "8px", alignItems: "center", flexWrap: "wrap" }, [
      label(b.labels?.stayLabel ?? "Stay"),
      ...b.search.nights.map((t, i) => A(wt(t, 13.5, c.ink, { fontFamily: font, fontWeight: "700" }), { showIf: "nights=" + (i + 1) })),
      wt("\u00b7", 13, c.mute, { fontFamily: font }),
      ...b.search.guests.map((t, i) => A(wt(t, 13.5, c.ink, { fontFamily: font, fontWeight: "700" }), { showIf: "guests=" + (i + 1) })),
    ]),
    n("Row", "Arrival", { gap: "8px", alignItems: "center", flexWrap: "wrap" }, [
      label(b.labels?.arriveLabel ?? "Arriving"),
      ...b.book.arrivals.map((a) => A(wt(a, 13.5, c.ink, { fontFamily: font, fontWeight: "700" }), { showIf: "arrive=" + a })),
    ]),
    n("Divider", "line", { width: "100%", height: "1px", background: c.line, marginTop: "4px" }),
    label(b.labels?.addonsLabel ?? "Add-ons in your basket"),
    A(n("Stack", "Empty basket", { gap: "6px" }, [wt(b.labels?.emptyBasket ?? "Nothing added yet.", 13, c.mute, { fontFamily: font })]), { showIf: "!cart" }),
    A(n("Stack", "Basket lines", { gap: "8px" }, []), { cartList: "1", cartInk: c.ink, cartLine: c.line, cartAccent: c.ink }),
    A(n("Row", "Total", { justifyContent: "space-between", alignItems: "center", paddingTop: "6px" }, [
      wt(b.labels?.addonsTotal ?? "Add-ons total", 14, c.mute, { fontFamily: font }),
      A(wt("0.00", 17, c.ink, { fontFamily: font, fontWeight: "800" }), { cartTotal: "1" }),
    ]), { showIf: "cart" }),
    ...(b.book.note ? [wt(b.book.note, 12, c.mute, { fontFamily: font, lineHeight: "1.45" })] : []),
    A(wt("Confirm booking", 14.5, c.accentFg, { fontFamily: font, height: "50px", lineHeight: "50px", borderRadius: c.radius, background: c.accent, textAlign: "center", fontWeight: "700" }), { go: "done", cartClear: "1" }),
    n("Row", "Locked payment", { gap: "8px", alignItems: "center" }, [
      ic("lock", 13, c.mute),
      wt("Payment is not connected yet.", 11.5, c.mute, { fontFamily: font, ...AUTO }),
    ], { enable: "payment" }),
  ]);

  const book = screen("book", { ...AUTO, width: W, padding: "40px 0 64px", gap: "22px" }, [
    n("Stack", "Head", { gap: "6px" }, [
      wt(b.book.title, 34, c.ink, { fontFamily: font, fontWeight: "800", letterSpacing: "-0.03em", ...up() }),
      wt(b.book.sub, 14, c.mute, { fontFamily: font }),
    ]),
    n("Row", "Book body", { gap: "32px", alignItems: "flex-start", width: "100%" }, [
      n("Stack", "Guest details", { flex: "1", gap: "14px" }, [
        wt(b.labels?.guestTitle ?? "Guest details", 20, c.ink, { fontFamily: font, fontWeight: "800" }),
        n("Row", "Fields", { gap: "12px", flexWrap: "wrap", width: "100%" }, b.book.fields.map((f) => n("Stack", f.label, { width: "48%", gap: "6px" }, [label(f.label), inputRow(f.bind, f.placeholder, "100%")]))),
        n("Stack", "Arrival", { gap: "8px" }, [
          label(b.labels?.arriveTitle ?? "Arrival time"),
          n("Row", "Arrival chips", { gap: "8px", flexWrap: "wrap" }, b.book.arrivals.map((a) => n("Row", "Arrival " + a, { gap: "0px" }, [
            A(wt(a, 13, c.accentFg, { fontFamily: font, height: "36px", lineHeight: "34px", paddingX: "14px", borderRadius: "999px", borderWidth: "1px", borderColor: c.accent, background: c.accent, fontWeight: "600" }), { set: "arrive=" + a, showIf: "arrive=" + a }),
            A(wt(a, 13, c.ink, { fontFamily: font, height: "36px", lineHeight: "34px", paddingX: "14px", borderRadius: "999px", borderWidth: "1px", borderColor: c.line, background: "#ffffff", fontWeight: "600" }), { set: "arrive=" + a, showIf: "!arrive=" + a }),
          ]))),
        ]),
        n("Stack", "Add-ons", { gap: "10px" }, [
          wt(b.extras.title, 20, c.ink, { fontFamily: font, fontWeight: "800" }),
          n("Row", "Add-on rows", { gap: "12px", flexWrap: "wrap" }, b.extras.items.map((e) => n("Row", e.name, { gap: "12px", alignItems: "center", padding: "12px 14px", borderRadius: c.radius, borderWidth: "1px", borderColor: c.line, background: "#ffffff", width: "100%" }, [
            n("Stack", "T", { flex: "1", gap: "2px" }, [wt(e.name, 14, c.ink, { fontFamily: font, fontWeight: "700" }), wt(e.desc, 12, c.mute, { fontFamily: font, lineHeight: "1.4" })]),
            ...(priced(e.price) ? [wt(e.price, 15, c.ink, { fontFamily: font, fontWeight: "800" })] : [wt("Offer", 12, c.mute, { fontFamily: font })]),
            priced(e.price)
              ? A(wt("Add", 13, c.accentFg, { fontFamily: font, height: "32px", lineHeight: "32px", paddingX: "16px", borderRadius: c.radius, background: c.accent, fontWeight: "700" }), { cartAdd: `${e.name}|${e.price}|${img(e.image) ?? ""}` })
              : A(wt("See", 13, c.ink, { fontFamily: font, height: "32px", lineHeight: "30px", paddingX: "16px", borderRadius: c.radius, borderWidth: "1px", borderColor: c.ink, fontWeight: "700" }), { go: "offers" }),
          ]))),
        ]),
        n("Row", "Locked sign in", { gap: "8px", alignItems: "center" }, [
          ic("lock", 13, c.mute),
          wt("Sign-in is not connected yet.", 11.5, c.mute, { fontFamily: font }),
        ], { enable: "auth" }),
      ]),
      bookSummary,
    ]),
  ]);

  /* ------------------------------------------------------------ done */

  const done = screen("done", { ...AUTO, width: "560px", marginTop: "90px", gap: "14px", alignItems: "center" }, [
    ic("check-circle", 46, c.accent),
    wt(b.done.title, 32, c.ink, { fontFamily: font, fontWeight: "800", textAlign: "center", letterSpacing: "-0.02em", ...AUTO }),
    wt(b.done.sub, 15, c.mute, { fontFamily: font, textAlign: "center", lineHeight: "1.55", ...AUTO }),
    n("Row", "Done actions", { gap: "12px", paddingTop: "8px" }, [primary("Back to " + (/[^aeiou]y$/.test(noun) ? noun.slice(0, -1) + "ies" : noun + "s"), "results"), secondary("See your basket", "book")]),
  ]);

  /* ------------------------------------------------------------ offers */

  const offers = screen("offers", { ...AUTO, width: W, padding: "40px 0 64px", gap: "20px" }, [
    wt(b.offers.title, 36, c.ink, { fontFamily: font, fontWeight: "800", letterSpacing: "-0.03em", ...up() }),
    n("Row", "Offer grid", { gap: "16px", flexWrap: "wrap", alignItems: "stretch" }, b.offers.items.map((o) => n("Stack", o.title, { width: "578px", flex: "none", gap: "10px", padding: "24px", borderRadius: c.radius, borderWidth: "1px", borderColor: c.line, background: c.card }, [
      wt(o.title, 20, c.ink, { fontFamily: font, fontWeight: "800" }),
      wt(o.body, 14, c.mute, { fontFamily: font, lineHeight: "1.55", minHeight: "66px" }),
      ...(o.price && priced(o.price) ? [wt(o.price, 17, c.ink, { fontFamily: font, fontWeight: "800" })] : []),
      n("Row", "Offer action", { gap: "0px", paddingTop: "4px" }, [secondary(o.cta, o.go)]),
    ]))),
    n("Row", "Foot", { gap: "12px" }, [secondary("Back to home", "home")]),
  ]);

  /* ------------------------------------------------------------ places */

  const places = screen("places", { ...AUTO, width: W, padding: "40px 0 64px", gap: "16px" }, [
    wt(b.places.title, 36, c.ink, { fontFamily: font, fontWeight: "800", letterSpacing: "-0.03em", ...up() }),
    ...b.places.items.map((p) => n("Row", p.name, { gap: "20px", alignItems: "center", padding: "16px 18px", borderRadius: c.radius, borderWidth: "1px", borderColor: c.line, background: "#ffffff", width: "100%" }, [
      ic("map-pin", 18, c.accent),
      n("Stack", "T", { flex: "1", gap: "2px" }, [wt(p.name, 15.5, c.ink, { fontFamily: font, fontWeight: "700" }), wt(p.address, 13, c.mute, { fontFamily: font })]),
      wt(p.meta, 12.5, c.mute, { fontFamily: font }),
      A(wt(b.labels?.placeCta ?? "View hotel", 13, c.accentFg, { fontFamily: font, height: "34px", lineHeight: "34px", paddingX: "16px", borderRadius: c.radius, background: c.accent, fontWeight: "700" }), { go: "detail", set: "hotel=" + p.id }),
    ])),
  ]);

  /* ------------------------------------------------------------ account (locked) */

  const account = screen("account", { ...AUTO, width: "460px", padding: "56px 0 70px", gap: "14px" }, [
    wt(b.account.title, 30, c.ink, { fontFamily: font, fontWeight: "800", letterSpacing: "-0.02em" }),
    wt(b.account.sub, 14, c.mute, { fontFamily: font }),
    n("Stack", "Sign in card", { gap: "12px", padding: "22px", borderRadius: c.radius, borderWidth: "1px", borderColor: c.line, background: c.card }, [
      n("Stack", "Email", { gap: "6px" }, [label("Email"), inputRow("email", "you@example.com", "100%")]),
      n("Stack", "Password", { gap: "6px" }, [label("Password"), inputRow("password", "Password", "100%")]),
      A(wt("Sign in", 14.5, c.accentFg, { fontFamily: font, height: "46px", lineHeight: "46px", borderRadius: c.radius, background: c.accent, textAlign: "center", fontWeight: "700" }), { toggle: "signin" }),
      A(n("Row", "Locked note", { gap: "8px", alignItems: "center" }, [ic("lock", 13, c.mute), wt("Sign-in is not connected yet.", 12, c.mute, { fontFamily: font })]), { showIf: "signin", enable: "auth" }),
      wt("Bookings you make here stay in the basket until you confirm them.", 11.5, c.mute, { fontFamily: font, lineHeight: "1.45" }),
    ]),
    n("Row", "Foot", { gap: "12px" }, [secondary("Back to home", "home")]),
  ]);

  /* ------------------------------------------------------------ help */

  const help = screen("help", { ...AUTO, width: "820px", padding: "40px 0 64px", gap: "12px" }, [
    wt(b.help.title, 34, c.ink, { fontFamily: font, fontWeight: "800", letterSpacing: "-0.03em", ...up() }),
    ...b.help.items.map((f, i) => n("Stack", f.q, { gap: "8px", padding: "16px 18px", borderRadius: c.radius, borderWidth: "1px", borderColor: c.line, background: "#ffffff", width: "100%" }, [
      A(n("Row", "Question", { gap: "12px", alignItems: "center", justifyContent: "space-between", width: "100%" }, [
        wt(f.q, 15.5, c.ink, { fontFamily: font, fontWeight: "700", flex: "1" }),
        A(n("Row", "chevron", { gap: "0px", alignItems: "center" }, [ic("chevron-down", 16, c.accent)]), { showIf: "!faq" + i }),
        A(n("Row", "chevron", { gap: "0px", alignItems: "center" }, [ic("chevron-up", 16, c.accent)]), { showIf: "faq" + i }),
      ]), { toggle: "faq" + i }),
      A(wt(f.a, 14, c.mute, { fontFamily: font, lineHeight: "1.6" }), { showIf: "faq" + i }),
    ])),
    n("Row", "Foot", { gap: "12px" }, [secondary("Back to home", "home")]),
  ]);

  /* ------------------------------------------------------------ about */

  const about = screen("about", { ...AUTO, width: "820px", padding: "44px 0 64px", gap: "16px" }, [
    wt(b.about.title, 38, c.ink, { fontFamily: font, fontWeight: "800", letterSpacing: "-0.03em" }),
    wt(b.about.body, 16, c.mute, { fontFamily: font, lineHeight: "1.65" }),
    n("Stack", "Points", { gap: "8px", paddingTop: "6px" }, b.about.points.map((p) => n("Row", p, { gap: "8px", alignItems: "center" }, [ic("check", 15, c.accent), wt(p, 14.5, c.ink, { fontFamily: font, fontWeight: "600" })]))),
    n("Row", "About actions", { gap: "12px", paddingTop: "10px" }, [primary(b.hero.cta, "results"), secondary("Read the offers", "offers")]),
  ]);

  /* ------------------------------------------------------------ footer */

  const foot = n("Row", "Footer", { width: "100%", flex: "none", padding: "26px 40px", marginTop: "auto", background: c.navBg, alignItems: "center", gap: "24px", borderTopWidth: "1px", borderColor: c.line }, [
    wt(b.logo.text, 16, c.navInk, { fontFamily: font, fontWeight: "800" }),
    lnk("Help", "help", c.navInk, 13, { fontFamily: font }),
    lnk("About us", "about", c.navInk, 13, { fontFamily: font }),
    lnk("Offers", "offers", c.navInk, 13, { fontFamily: font }),
    wt(b.country, 12.5, c.navInk, { fontFamily: font, opacity: "0.7", marginLeft: "auto" }),
  ]);

  const content = n("Stack", "Content", { flex: "1", width: "100%" }, [home, results, detail, book, done, offers, places, account, help, about]);
  const root = page(b.name, c.bg, "column", [promo, nav, content, foot], font, "home");
  const first = b.listings.items[0];
  root.props.init = [
    "hotel=" + (first ? first.id : ""),
    "dest=" + slug(b.search.places[0] ?? ""),
    "nights=2",
    "guests=2",
    "arrive=" + (b.book.arrivals[0] ?? "15:00"),
  ].join(";");
  return root;
}

/** Registry wiring: families expose build(b). */
export const build = bookingSite;
