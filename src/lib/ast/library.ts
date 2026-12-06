import type { ForgeNode, Styles } from "./types";
import { PAGE_SURFACE, contrastRatio, firstColor } from "./contrast";
import { uid } from "./types";
import { ELEMENTS } from "./registry";
import { POLISH } from "./polish";

function mk(
  type: string,
  name: string,
  style: Styles,
  children: ForgeNode[] = [],
  props: Record<string, string> = {},
): ForgeNode {
  const def = ELEMENTS[type];
  return {
    id: uid(type.toLowerCase().slice(0, 4)),
    type,
    name,
    props: { ...(def?.defaults.props ?? {}), ...props },
    style: { ...(def?.defaults.style ?? {}), ...(POLISH[type]?.style ?? {}), ...style },
    children,
  };
}

const t = (content: string, style: Styles, name?: string) =>
  mk("Text", name ?? content.slice(0, 20), style, [], { text: content });
const h = (content: string, style: Styles, name?: string) =>
  mk("Heading", name ?? content.slice(0, 20), style, [], { text: content, level: "h3" });

export type PresetGroup = "Basic Elements" | "Layout" | "Advanced" | "Page sections";

export type Preset = {
  id: string;
  label: string;
  group: PresetGroup;
  icon: string;
  build: () => ForgeNode;
};

function statCard(): ForgeNode {
  return mk("Card", "Stat card", { padding: "14px", gap: "4px", width: "200px" }, [
    t("Total Sales", { fontSize: "10px", color: "#6d6d78" }, "Label"),
    h("—", { fontSize: "20px", fontWeight: "600", marginTop: "2px" }, "Value"),
    t("No data yet", { fontSize: "9px", color: "#7d7d88" }, "Delta"),
  ]);
}

function chartCard(): ForgeNode {
  const heights = ["28px", "44px", "36px", "56px", "48px", "66px", "58px", "80px"];
  return mk("Card", "Chart card", { padding: "14px", gap: "8px", width: "300px" }, [
    mk("Row", "Chart header", { justifyContent: "between" }, [
      t("Revenue overview", { fontSize: "11px", fontWeight: "550", color: "#dedee5" }, "Chart title"),
      mk("Badge", "Range", { fontSize: "9px", paddingX: "7px", paddingY: "2px" }, [], { text: "Last 30 days" }),
    ]),
    mk(
      "Row",
      "Bars",
      { alignItems: "end", gap: "6px", height: "80px", marginTop: "6px" },
      heights.map((height, i) =>
        mk("Box", `Bar ${i + 1}`, {
          flex: "1",
          height,
          background: i === heights.length - 1 ? "#d9d9e1" : "#24242c",
          borderRadius: "3px 3px 0px 0px",
        }),
      ),
    ),
  ]);
}

function dataTable(): ForgeNode {
  const row = (cells: string[], head = false) =>
    mk(
      "Row",
      head ? "Table header" : `Row ${cells[0]}`,
      { justifyContent: "between", paddingY: "7px", borderColor: "#191920", borderTopWidth: head ? "0px" : "1px" },
      cells.map((cell, i) =>
        t(cell, {
          fontSize: head ? "9px" : "10px",
          color: head ? "#5e5e69" : i === 0 ? "#8d8d98" : "#b6b6c0",
          width: i === 3 ? "72px" : "auto",
          textAlign: i === 3 ? "right" : "left",
        }, `${head ? "Header" : "Cell"} ${i + 1}`),
      ),
    );
  return mk("Card", "Data table", { padding: "12px 14px", gap: "0px", width: "100%" }, [
    row(["Order", "Customer", "Status", "Total"], true),
    row(["#4821", "Amina Khalil", "Paid", "—"]),
    row(["#4820", "Youssef Hassan", "Paid", "—"]),
    row(["#4819", "Mariam Adel", "Pending", "—"]),
  ]);
}

function modal(): ForgeNode {
  return mk(
    "Card",
    "Modal",
    {
      width: "320px",
      padding: "18px",
      gap: "10px",
      background: "#111116",
      borderColor: "#2a2a33",
      borderRadius: "12px",
      boxShadow: "0 24px 60px rgba(0,0,0,0.55)",
    },
    [
      h("Confirm action", { fontSize: "14px", fontWeight: "600" }, "Modal title"),
      t("This will apply the change to the selected component.", { fontSize: "11px", color: "#8a8a95" }, "Modal body"),
      mk("Row", "Modal actions", { gap: "8px", marginTop: "6px", justifyContent: "end" }, [
        mk("Button", "Cancel", { background: "transparent", color: "#b9b9c3", borderWidth: "1px", borderColor: "#2a2a33" }, [], { text: "Cancel" }),
        mk("Button", "Confirm", {}, [], { text: "Confirm" }),
      ]),
    ],
  );
}

function tabs(): ForgeNode {
  const item = (label: string, active: boolean) =>
    t(label, {
      fontSize: "11px",
      color: active ? "#f2f2f4" : "#7b7b86",
      paddingBottom: "7px",
      borderBottomWidth: "2px",
      borderColor: active ? "#ededf1" : "transparent",
    }, label);
  return mk("Stack", "Tabs", { gap: "0px", width: "100%" }, [
    mk("Row", "Tab items", { gap: "18px" }, [item("Overview", true), item("Activity", false), item("Settings", false)]),
    mk("Box", "Divider", { width: "100%", height: "1px", background: "#1d1d22" }),
  ]);
}

function dropdown(): ForgeNode {
  return mk(
    "Box",
    "Dropdown",
    {
      width: "200px",
      padding: "9px 11px",
      display: "flex",
      alignItems: "center",
      justifyContent: "between",
      gap: "8px",
      background: "#0e0e12",
      borderWidth: "1px",
      borderColor: "#24242c",
      borderRadius: "7px",
    },
    [t("Select an option", { fontSize: "11px", color: "#8a8a95" }, "Value")],
  );
}


/* ---- Page sections: ready-made blocks, built on the default theme tokens so they re-theme on insert ---- */
const SEC = { padding: "72px 40px", gap: "28px", width: "100%", alignItems: "center" } as Styles;
const WRAP = { width: "100%", maxWidth: "1080px" } as Styles;
const SH = "0 1px 0 rgba(255,255,255,0.04) inset, 0 18px 44px -16px rgba(0,0,0,0.60)";
const lbl = (c: string, st: Styles = {}, n?: string) => t(c, { fontSize: "15px", color: "inherit", opacity: "0.72", lineHeight: "1.6", ...st }, n);
// A heading takes its colour from the section it sits in. It used to assume a dark surface, which
// made every heading on a white section invisible.
const ttl = (c: string, size = "36px", st: Styles = {}) => mk("Heading", "Title", { fontSize: size, fontWeight: "800", letterSpacing: "-0.03em", lineHeight: "1.08", ...st }, [], { text: c, level: "h2" });
const btnP = (c: string) => mk("Button", c, { background: "#f3f3f5", color: "#0a0a0c", borderRadius: "999px", paddingX: "24px", paddingY: "13px", fontWeight: "700", fontSize: "15px", boxShadow: "0 8px 24px rgba(0,0,0,0.35)" }, [], { text: c });
const btnS = (c: string) => mk("Button", c, { background: "transparent", color: "#f2f2f4", borderWidth: "1px", borderColor: "#26262e", borderRadius: "999px", paddingX: "24px", paddingY: "13px", fontSize: "15px", fontWeight: "600" }, [], { text: c });
const surf = (name: string, st: Styles, kids: ForgeNode[]) => mk("Card", name, { background: "#101014", borderColor: "#26262e", borderWidth: "1px", borderRadius: "16px", padding: "24px", gap: "10px", boxShadow: SH, ...st }, kids);
// The part icon container: an accent-tinted chip with an accent glyph, so icons arrive with presence, not as grey stamps. #2f2f45/#47476a are sentinel tokens palette() maps to accent tints.
const tile = (icon: string, size = 44) => mk("Box", "Icon tile", { width: size + "px", height: size + "px", display: "flex", alignItems: "center", justifyContent: "center", borderRadius: "12px", background: "#2f2f45", borderWidth: "1px", borderColor: "#47476a" }, [mk("Icon", icon + " icon", { width: Math.round(size * 0.55) + "px", height: Math.round(size * 0.55) + "px", color: "#f3f3f5" }, [], { name: icon })]);
const eyebrow = (c: string) => mk("Badge", "Eyebrow", {}, [], { text: c });
const checkRow = (c: string) => mk("Row", "Point", { gap: "10px", alignItems: "center" }, [mk("Icon", "Check", { width: "18px", height: "18px", color: "#f3f3f5" }, [], { name: "check" }), t(c, { fontSize: "15px", color: "#c9c9d2" }, "Point text")]);

/* A framed product window built from real nodes: window bar, sidebar, KPI row, chart bars. */
function productWindow(width = "100%"): ForgeNode {
  const bars = [38, 54, 46, 70, 62, 88, 76].map((hh, i) => mk("Box", "Bar " + (i + 1), { flex: "1", height: hh + "px", borderRadius: "6px", background: i === 5 ? "#f3f3f5" : "#26262e" }));
  const kpi = (v: string, l: string) => mk("Stack", "KPI " + l, { flex: "1", gap: "2px", padding: "14px", borderRadius: "12px", background: "#1b1b21" }, [t(l, { fontSize: "12px", color: "#8a8a93" }, "KPI label"), t(v, { fontSize: "22px", fontWeight: "700", color: "#f2f2f4" }, "KPI value")]);
  const navLine = (w: string, on = false) => mk("Box", "Nav line", { width: w, height: "10px", borderRadius: "5px", background: on ? "#f3f3f5" : "#26262e" });
  return mk("Card", "Product window", { width, maxWidth: "880px", padding: "0px", gap: "0px", overflow: "hidden", textAlign: "left", borderRadius: "18px", boxShadow: "0 30px 80px rgba(0,0,0,0.55)" }, [
    mk("Row", "Window bar", { gap: "7px", padding: "14px 18px", borderColor: "#26262e", borderBottomWidth: "1px", background: "#101014" }, ["#26262e", "#26262e", "#26262e"].map((c, i) => mk("Box", "Dot " + (i + 1), { width: "10px", height: "10px", borderRadius: "999px", background: c }))),
    mk("Row", "Window body", { gap: "0px", alignItems: "stretch", background: "#0a0a0d" }, [
      mk("Stack", "Side nav", { width: "170px", padding: "20px 16px", gap: "14px", borderColor: "#26262e", borderRightWidth: "1px" }, [navLine("70%", true), navLine("90%"), navLine("60%"), navLine("80%")]),
      mk("Stack", "Main area", { flex: "1", padding: "20px", gap: "16px" }, [
        mk("Row", "KPIs", { gap: "12px", width: "100%" }, [kpi( "—", "Visitors"), kpi( "—", "Conversion"), kpi( "—", "Revenue")]),
        mk("Row", "Chart", { gap: "10px", alignItems: "flex-end", height: "100px", padding: "0px 4px" }, bars),
      ]),
    ]),
  ]);
}

function navbar(): ForgeNode {
  return mk("Row", "Navbar", { width: "100%", padding: "18px 40px", alignItems: "center", gap: "32px", borderColor: "#26262e", borderBottomWidth: "1px", background: "#0a0a0d" }, [
    t("Brand", { fontSize: "19px", fontWeight: "800", letterSpacing: "-0.02em", color: "#f2f2f4" }, "Logo"),
    mk("Row", "Links", { gap: "28px", marginLeft: "12px" }, ["Product", "Pricing", "Docs", "Blog"].map((x) => t(x, { fontSize: "14px", fontWeight: "500", color: "#a8a8b2" }, "Link " + x))),
    mk("Row", "Actions", { marginLeft: "auto", gap: "14px", alignItems: "center" }, [t("Log in", { fontSize: "14px", fontWeight: "500", color: "#d5d5dc" }, "Log in"), btnP("Get started")]),
  ]);
}
function hero(): ForgeNode {
  return mk("Section", "Hero", { ...SEC, padding: "96px 40px 72px", textAlign: "center", gap: "24px", background: "radial-gradient(70% 60% at 50% 0%, #1b1b21 0%, #0a0a0d 100%)" }, [
    eyebrow("Free to start"),
    ttl("Build something people love", "64px", { textAlign: "center", width: "820px", maxWidth: "100%" }),
    lbl("Plan, build and ship everything your team needs in one place.", { fontSize: "19px", textAlign: "center", width: "600px", maxWidth: "100%" }, "Subtitle"),
    mk("Row", "Buttons", { gap: "12px", marginTop: "4px" }, [btnP("Get started free"), btnS("Talk to sales")]),
    mk("Box", "Product visual", { width: "100%", display: "flex", justifyContent: "center", marginTop: "28px" }, [productWindow()]),
  ]);
}
function heroSplit(): ForgeNode {
  return mk("Section", "Hero split", { ...SEC, padding: "88px 40px", background: "radial-gradient(80% 70% at 85% 10%, #1b1b21 0%, #0a0a0d 100%)" }, [
    mk("Row", "Hero row", { ...WRAP, gap: "56px", alignItems: "center" }, [
      mk("Stack", "Hero copy", { flex: "1", gap: "22px", alignItems: "flex-start" }, [
        eyebrow("Free to start"),
        ttl("Ship your product faster, together", "54px"),
        lbl("One place for plans, files and decisions, so the whole team moves in the same direction.", { fontSize: "18px" }, "Subtitle"),
        mk("Row", "Buttons", { gap: "12px" }, [btnP("Start free"), btnS("See how it works")]),
        mk("Row", "Proof", { gap: "10px", alignItems: "center", marginTop: "8px" }, [mk("Icon", "Star", { width: "16px", height: "16px", color: "#f3f3f5" }, [], { name: "star" }), t("Free to start, no card needed", { fontSize: "13px", color: "#8a8a93" }, "Proof text")]),
      ]),
      mk("Box", "Hero visual", { flex: "1", display: "flex", justifyContent: "center" }, [productWindow()]),
    ]),
  ]);
}
function features(): ForgeNode {
  const f = (i: string, a: string, b: string) => surf("Feature " + a, {}, [tile(i), h(a, { fontSize: "19px", fontWeight: "700", marginTop: "10px" }, "Feature title"), lbl(b, { fontSize: "15px" }, "Feature text")]);
  return mk("Section", "Features", SEC as Styles, [
    eyebrow("Why teams switch"), ttl("Everything you need, nothing you don't", "40px", { textAlign: "center", maxWidth: "720px" }), lbl("Three reasons teams pick us.", { textAlign: "center" }, "Intro"),
    mk("Grid", "Feature cards", { ...WRAP, gridColumns: "3", gap: "20px", marginTop: "12px" }, [f("chart", "Fast", "Loads in a blink on any device, even on a slow connection."), f("lock", "Secure", "Your data stays yours, with access you control per person."), f("layers", "Flexible", "Fits the way your team already works, from day one.")]),
  ]);
}
function spotlight(): ForgeNode {
  return mk("Section", "Feature spotlight", SEC as Styles, [
    mk("Row", "Spotlight row", { ...WRAP, gap: "64px", alignItems: "center" }, [
      mk("Box", "Spotlight visual", { flex: "1", display: "flex", justifyContent: "center" }, [productWindow()]),
      mk("Stack", "Spotlight copy", { flex: "1", gap: "18px", alignItems: "flex-start" }, [
        eyebrow("Reports"), ttl("See what changed, the moment it changes", "36px"),
        lbl("Live numbers, clear trends and one place to share them with the people who need them.", {}, "Body"),
        mk("Stack", "Points", { gap: "12px", marginTop: "6px" }, [checkRow("Live dashboards for every team"), checkRow("Share a link, no account needed to view"), checkRow("Export to a spreadsheet in one click")]),
        btnP("Explore reports"),
      ]),
    ]),
  ]);
}
function pricing(prices: Record<string, string> = {}): ForgeNode {
  // A plan with no price from the brief shows no price row at all. A dash where a number belongs is
  // worse than a plain card: it reads as a price that failed to load.
  const plan = (n: string, per: string, feats: string[], hot = false) => surf("Plan " + n, { flex: "1", padding: "32px", gap: "14px", ...(hot ? { borderColor: "#f3f3f5", borderWidth: "2px", boxShadow: "0 24px 60px rgba(0,0,0,0.5)", background: "#1b1b21" } : {}) }, [
    mk("Row", "Plan head", { gap: "10px", alignItems: "center" }, [h(n, { fontSize: "18px", fontWeight: "700" }, "Plan name"), ...(hot ? [eyebrow("Most popular")] : [])]),
    ...((prices[n] ?? "").trim()
      ? [mk("Row", "Price row", { gap: "6px", alignItems: "flex-end" }, [t(prices[n]!.trim(), { fontSize: "48px", fontWeight: "800", letterSpacing: "-0.03em", lineHeight: "1", color: "#f2f2f4" }, "Price"), t(per, { fontSize: "14px", color: "#8a8a93", marginBottom: "6px" }, "Per")])]
      : [t(per, { fontSize: "14px", color: "#8a8a93" }, "Per")]),
    mk("Divider", "Divider", { marginTop: "4px", marginBottom: "4px" }),
    ...feats.map((x) => checkRow(x)), mk("Box", "Spacer", { height: "6px" }), hot ? btnP("Choose " + n) : btnS("Choose " + n),
  ]);
  return mk("Section", "Pricing", SEC as Styles, [eyebrow("Pricing"), ttl("Simple, honest pricing", "40px", { textAlign: "center" }), lbl("Start free. Upgrade when you need more room.", { textAlign: "center" }, "Intro"),
    mk("Grid", "Plans", { ...WRAP, gridColumns: "3", gap: "20px", marginTop: "12px", alignItems: "stretch" }, [plan("Free", "forever", ["1 project", "Community help"]), plan("Pro", "per month", ["Unlimited projects", "Priority help", "Export code"], true), plan("Team", "per seat, per month", ["Everything in Pro", "Shared workspace", "Roles and audit log"])])]);
}
function testimonials(): ForgeNode {
  const q = (who: string, role: string, text: string, ini: string) => surf("Quote " + who, { gap: "18px" }, [
    mk("Row", "Stars", { gap: "3px" }, [1, 2, 3, 4, 5].map((n) => mk("Icon", "Star " + n, { width: "15px", height: "15px", color: "#f3f3f5" }, [], { name: "star" }))),
    t("\u201C" + text + "\u201D", { fontSize: "17px", lineHeight: "1.55", fontWeight: "500", color: "#e4e4ea" }, "Quote"),
    mk("Row", "Person", { gap: "12px", alignItems: "center", marginTop: "4px" }, [
      mk("Box", "Avatar", { width: "40px", height: "40px", borderRadius: "999px", display: "flex", alignItems: "center", justifyContent: "center", background: "#1b1b21", borderWidth: "1px", borderColor: "#26262e" }, [t(ini, { fontSize: "14px", fontWeight: "700", color: "#f2f2f4" }, "Initials")]),
      mk("Stack", "Who", { gap: "1px" }, [t(who, { fontSize: "14px", fontWeight: "700", color: "#f2f2f4" }, "Name"), t(role, { fontSize: "13px", color: "#8a8a93" }, "Role")]),
    ]),
  ]);
  return mk("Section", "Testimonials", SEC as Styles, [eyebrow("Customers"), ttl("Loved by makers", "40px", { textAlign: "center" }), mk("Grid", "Quotes", { ...WRAP, gridColumns: "3", gap: "20px", marginTop: "12px" }, [q("Amina K.", "Founder", "We shipped our landing page in an afternoon.", "AK"), q("Youssef H.", "Designer", "Finally a builder that respects good typography.", "YH"), q("Mariam A.", "Engineer", "The exported code is clean enough to keep.", "MA")])]);
}
function logoCloud(): ForgeNode {
  return mk("Section", "Logo cloud", { ...SEC, padding: "40px 40px", gap: "20px" }, [lbl("Built for", { textAlign: "center", fontSize: "13px", fontWeight: "600", letterSpacing: "0.08em" }, "Caption"), mk("Row", "Logos", { gap: "48px", justifyContent: "center", alignItems: "center" }, ["Startups", "Agencies", "Studios", "Teams", "Creators"].map((x) => t(x, { fontSize: "22px", fontWeight: "800", letterSpacing: "-0.02em", color: "#8a8a93" }, "Logo " + x)))]);
}
function stats(values: { value: string; label: string }[] = []): ForgeNode {
  // A stats band shows the numbers the brief actually gave, and nothing else. It used to ship with
  // four invented ones, which is how a made-up 99.9% uptime ended up on a generated page.
  const s = (v: string, l: string) => mk("Stack", "Stat " + l, { gap: "4px", alignItems: "center", flex: "1" }, [t(v, { fontSize: "48px", fontWeight: "800", letterSpacing: "-0.03em", color: "#f2f2f4" }, "Value"), lbl(l, { fontSize: "14px" }, "Label")]);
  return mk("Section", "Stats band", { ...SEC, padding: "56px 40px", background: "#101014", borderColor: "#26262e", borderTopWidth: "1px", borderBottomWidth: "1px" }, [mk("Row", "Stats", { ...WRAP, gap: "16px" }, values.filter((v) => v.value.trim() && v.label.trim()).map((v) => s(v.value.trim(), v.label.trim())))]);
}
function cta(): ForgeNode {
  return mk("Section", "Call to action", { ...SEC, background: "radial-gradient(90% 120% at 50% 0%, #1b1b21 0%, #101014 100%)", borderRadius: "24px", margin: "40px", width: "auto", padding: "72px 40px", textAlign: "center", borderWidth: "1px", borderColor: "#26262e", boxShadow: "0 30px 80px rgba(0,0,0,0.45)" }, [ttl("Ready to start?", "44px", { textAlign: "center" }), lbl("Join today. No credit card needed.", { fontSize: "18px", textAlign: "center" }, "Subtitle"), mk("Row", "Buttons", { gap: "12px" }, [btnP("Get started free"), btnS("Talk to sales")])]);
}
function faq(): ForgeNode {
  const q = (a: string, b: string) => surf("Question", { padding: "20px 24px", gap: "6px", boxShadow: "none" }, [h(a, { fontSize: "17px", fontWeight: "700" }, "Question"), lbl(b, { fontSize: "15px" }, "Answer")]);
  return mk("Section", "FAQ", { ...SEC, alignItems: "center" }, [ttl("Questions, answered", "36px", { textAlign: "center" }), mk("Stack", "Questions", { width: "100%", maxWidth: "720px", gap: "12px", marginTop: "8px" }, [q("Is there a free plan?", "Yes. You can start for free and upgrade later."), q("Can I cancel anytime?", "Yes, with one click, no questions asked."), q("Do you offer team pricing?", "Yes, per seat, with shared projects and roles.")])]);
}
function contactForm(): ForgeNode {
  const f = (p: string) => mk("Input", "Field " + p, { width: "100%" }, [], { placeholder: p });
  return mk("Section", "Contact form", { ...SEC, alignItems: "center" }, [surf("Form card", { width: "460px", maxWidth: "100%", padding: "32px", gap: "14px" }, [h("Get in touch", { fontSize: "26px", fontWeight: "800", letterSpacing: "-0.02em" }, "Form title"), lbl("We usually reply within a day.", {}, "Intro"), f("Your name"), f("Email address"), mk("Input", "Field Message", { width: "100%", height: "110px" }, [], { placeholder: "How can we help?" }), btnP("Send message")])]);
}
function loginCard(): ForgeNode {
  const f = (p: string) => mk("Input", "Field " + p, { width: "100%" }, [], { placeholder: p });
  return mk("Section", "Login", { ...SEC, alignItems: "center", background: "radial-gradient(70% 70% at 50% 0%, #1b1b21 0%, #0a0a0d 100%)" }, [surf("Login card", { width: "400px", maxWidth: "100%", padding: "32px", gap: "14px", boxShadow: "0 30px 80px rgba(0,0,0,0.5)" }, [h("Welcome back", { fontSize: "26px", fontWeight: "800", letterSpacing: "-0.02em" }, "Title"), lbl("Log in to continue.", {}, "Intro"), f("Email"), f("Password"), btnP("Log in"), lbl("New here? Create an account", { fontSize: "14px", textAlign: "center" }, "Footer link")])]);
}
function gallery(): ForgeNode {
  const tiles = ["#1b1b21", "#101014", "#26262e", "#101014", "#1b1b21", "#26262e"].map((c, i) => mk("Box", "Image " + (i + 1), { height: i % 3 === 0 ? "260px" : "200px", background: "linear-gradient(150deg, " + c + " 0%, #0a0a0d 100%)", borderRadius: "16px", borderWidth: "1px", borderColor: "#26262e", boxShadow: SH }));
  return mk("Section", "Gallery", SEC as Styles, [ttl("Gallery", "36px", { textAlign: "center" }), mk("Grid", "Photos", { ...WRAP, gridColumns: "3", gap: "16px", alignItems: "end" }, tiles)]);
}
function team(): ForgeNode {
  const m = (n: string, r: string, ini: string) => mk("Stack", "Member " + n, { alignItems: "center", gap: "6px" }, [mk("Box", "Photo", { width: "96px", height: "96px", borderRadius: "999px", display: "flex", alignItems: "center", justifyContent: "center", background: "linear-gradient(150deg, #26262e 0%, #101014 100%)", borderWidth: "1px", borderColor: "#26262e", boxShadow: SH, marginBottom: "8px" }, [t(ini, { fontSize: "26px", fontWeight: "800", color: "#f2f2f4" }, "Initials")]), t(n, { fontSize: "16px", fontWeight: "700", color: "#f2f2f4" }, "Name"), t(r, { fontSize: "14px", color: "#8a8a93" }, "Role")]);
  return mk("Section", "Team", SEC as Styles, [ttl("Meet the team", "36px", { textAlign: "center" }), mk("Grid", "Members", { ...WRAP, gridColumns: "4", gap: "20px" }, [m("Amina Khalil", "CEO", "AK"), m("Youssef Hassan", "Design", "YH"), m("Mariam Adel", "Engineering", "MA"), m("Omar Saad", "Support", "OS")])]);
}
function footer(): ForgeNode {
  const col = (h2: string, items: string[]) => mk("Stack", "Column " + h2, { gap: "10px", flex: "1" }, [t(h2, { fontSize: "13px", fontWeight: "700", color: "#f2f2f4" }, "Heading"), ...items.map((x) => t(x, { fontSize: "14px", color: "#8a8a93" }, "Link " + x))]);
  return mk("Row", "Footer", { width: "100%", padding: "48px 40px", gap: "40px", borderColor: "#26262e", borderTopWidth: "1px", background: "#0a0a0d", alignItems: "flex-start" }, [
    mk("Stack", "Brand block", { gap: "8px", flex: "2" }, [t("Brand", { fontSize: "19px", fontWeight: "800", letterSpacing: "-0.02em", color: "#f2f2f4" }, "Logo"), lbl("Making good things simple.", { fontSize: "14px" }, "Tagline"), lbl("\u00A9 2026 Brand. All rights reserved.", { fontSize: "13px" }, "Copyright")]),
    col("Product", ["Features", "Pricing", "Changelog"]), col("Company", ["About", "Careers", "Contact"]), col("Legal", ["Privacy", "Terms"]),
  ]);
}
function productCard(): ForgeNode {
  return surf("Product card", { width: "280px", padding: "0px", gap: "0px", overflow: "hidden" }, [mk("Box", "Photo", { width: "100%", height: "190px", background: "linear-gradient(150deg, #26262e 0%, #101014 100%)" }), mk("Stack", "Details", { padding: "18px", gap: "6px" }, [h("Product name", { fontSize: "17px", fontWeight: "700" }, "Name"), lbl("Short description of the product.", { fontSize: "14px" }, "Description"), mk("Row", "Buy row", { justifyContent: "space-between", alignItems: "center", marginTop: "10px" }, [t("—", { fontSize: "20px", fontWeight: "800", color: "#f2f2f4" }, "Price"), btnP("Add to cart")])])]);
}
function newsletter(): ForgeNode {
  return mk("Section", "Newsletter", { ...SEC, background: "#101014", borderColor: "#26262e", borderTopWidth: "1px", borderBottomWidth: "1px" }, [ttl("Get the monthly digest", "32px", { textAlign: "center" }), lbl("One short email a month. Unsubscribe anytime.", { textAlign: "center" }, "Subtitle"), mk("Row", "Signup", { gap: "10px", width: "480px", maxWidth: "100%" }, [mk("Input", "Email", { flex: "1" }, [], { placeholder: "you@example.com" }), btnP("Subscribe")])]);
}

function galleryStrip(): ForgeNode {
  const slot = (label: string, height: string, tone: number) => mk("Row", label, { width: "100%", height, borderRadius: "12px", background: `linear-gradient(${["150deg", "125deg", "168deg", "140deg"][tone % 4]}, #2f2f45 0%, #101014 100%)`, alignItems: "center", justifyContent: "center" }, [mk("Icon", label + " mark", { width: "28px", height: "28px", color: "#47476a" }, [], { name: "image" })]);
  return mk("Section", "Gallery strip", { ...SEC, gap: "24px" }, [ttl("Gallery", "36px", { textAlign: "center" }), mk("Grid", "Photos", { width: "100%", maxWidth: "1180px", gridColumns: "4", gap: "16px" }, [slot("Photo 1", "280px", 0), slot("Photo 2", "230px", 1), slot("Photo 3", "280px", 2), slot("Photo 4", "230px", 3)])]);
}

const SECTION_PRESETS: Preset[] = [
  { id: "sec-navbar", label: "Navbar", group: "Page sections", icon: "row", build: navbar },
  { id: "sec-gallery", label: "Gallery strip", group: "Page sections", icon: "grid", build: galleryStrip },
  { id: "sec-hero", label: "Hero", group: "Page sections", icon: "section", build: hero },
  { id: "sec-hero-split", label: "Hero split", group: "Page sections", icon: "section", build: heroSplit },
  { id: "sec-spotlight", label: "Feature spotlight", group: "Page sections", icon: "grid", build: spotlight },
  { id: "sec-logos", label: "Logo cloud", group: "Page sections", icon: "badge", build: logoCloud },
  { id: "sec-features", label: "Features", group: "Page sections", icon: "grid", build: features },
  { id: "sec-stats", label: "Stats band", group: "Page sections", icon: "stat", build: stats },
  { id: "sec-pricing", label: "Pricing", group: "Page sections", icon: "card", build: pricing },
  { id: "sec-testimonials", label: "Testimonials", group: "Page sections", icon: "text", build: testimonials },
  { id: "sec-team", label: "Team", group: "Page sections", icon: "user", build: team },
  { id: "sec-gallery-grid", label: "Gallery", group: "Page sections", icon: "image", build: gallery },
  { id: "sec-faq", label: "FAQ", group: "Page sections", icon: "dropdown", build: faq },
  { id: "sec-cta", label: "Call to action", group: "Page sections", icon: "button", build: cta },
  { id: "sec-newsletter", label: "Newsletter", group: "Page sections", icon: "input", build: newsletter },
  { id: "sec-contact", label: "Contact form", group: "Page sections", icon: "input", build: contactForm },
  { id: "sec-login", label: "Login card", group: "Page sections", icon: "modal", build: loginCard },
  { id: "sec-product", label: "Product card", group: "Page sections", icon: "card", build: productCard },
  { id: "sec-footer", label: "Footer", group: "Page sections", icon: "divider", build: footer },
];

export const PRESETS: Preset[] = [
  { id: "button", label: "Button", group: "Basic Elements", icon: "button", build: () => mk("Button", "Button", {}, [], { text: "Button" }) },
  { id: "input", label: "Input", group: "Basic Elements", icon: "input", build: () => mk("Input", "Input", {}) },
  { id: "text", label: "Text", group: "Basic Elements", icon: "text", build: () => mk("Text", "Text", {}, [], { text: "Text" }) },
  { id: "image", label: "Image", group: "Basic Elements", icon: "image", build: () => mk("Image", "Image", {}) },
  { id: "label", label: "Label", group: "Basic Elements", icon: "badge", build: () => mk("Badge", "Label", {}, [], { text: "Label" }) },
  { id: "character", label: "Character", group: "Basic Elements", icon: "user", build: () => mk("Character", "Character", {}) },
  { id: "divider", label: "Divider", group: "Basic Elements", icon: "divider", build: () => mk("Divider", "Divider", {}) },

  { id: "card", label: "Card", group: "Layout", icon: "card", build: () => mk("Card", "Card", {}) },
  { id: "container", label: "Container", group: "Layout", icon: "box", build: () => mk("Box", "Container", { padding: "16px" }) },
  { id: "grid", label: "Grid", group: "Layout", icon: "grid", build: () => mk("Grid", "Grid", { gridColumns: "2", gap: "12px", width: "100%" }) },
  { id: "flex", label: "Flex", group: "Layout", icon: "row", build: () => mk("Row", "Flex row", {}) },
  { id: "stack", label: "Stack", group: "Layout", icon: "stack", build: () => mk("Stack", "Stack", {}) },
  { id: "section", label: "Section", group: "Layout", icon: "section", build: () => mk("Section", "Section", {}) },

  { id: "stat", label: "Stat card", group: "Advanced", icon: "stat", build: statCard },
  { id: "chart", label: "Chart", group: "Advanced", icon: "chart", build: chartCard },
  { id: "table", label: "Table", group: "Advanced", icon: "table", build: dataTable },
  { id: "modal", label: "Modal", group: "Advanced", icon: "modal", build: modal },
  { id: "tabs", label: "Tabs", group: "Advanced", icon: "tabs", build: tabs },
  { id: "dropdown", label: "Dropdown", group: "Advanced", icon: "dropdown", build: dropdown },
  ...SECTION_PRESETS,
];

/**
 * The ink a section needs, read from the surface it paints: light words on a dark background, dark
 * words on the page's own white. A section that names no background sits on the page.
 */
const DARK_INK = "#f2f2f4";
const LIGHT_INK = "#111114";

export function inkFor(style: Styles): string {
  const surface = firstColor(style.background ?? style.backgroundColor);
  if (!surface) return LIGHT_INK;
  return contrastRatio(surface, LIGHT_INK) >= contrastRatio(surface, DARK_INK) ? LIGHT_INK : DARK_INK;
}

/** What a caller knows that a bare preset does not: the real prices and the real numbers. */
export type PresetContent = { prices?: Record<string, string>; stats?: { value: string; label: string }[] };

export function buildPreset(id: string, content: PresetContent = {}): ForgeNode | null {
  const preset = PRESETS.find((p) => p.id === id);
  if (!preset) return null;
  const node = id === "sec-pricing" ? pricing(content.prices) : id === "sec-stats" ? stats(content.stats) : preset.build();
  /**
   * Every surface says what colour its words are, once, from the background it paints, and the words
   * inside inherit it. A heading that carries only the element default is re-inked for the surface
   * it is actually on, which is what a white section with light headings was getting wrong.
   */
  const ink = (n: ForgeNode, inherited: string): void => {
    const surface = firstColor(n.style.background ?? n.style.backgroundColor);
    const own = n.style.color;
    const isDefault = own === undefined || own === POLISH[n.type]?.style?.color;
    const color = isDefault || own === "inherit" ? (surface ? inkFor(n.style) : inherited) : own;
    if (color !== own) n.style = { ...n.style, color };
    n.children.forEach((c) => ink(c, color));
  };
  ink(node, LIGHT_INK);
  return node;
}

/** The background a page paints. A page that paints none is the white page every preset assumes. */
export function pageSurface(ast: ForgeNode): string {
  return firstColor(ast.style.background ?? ast.style.backgroundColor) ?? PAGE_SURFACE;
}

/**
 * Re-inks a subtree for the surface it actually lands on.
 *
 * buildPreset can only assume a white page, because at that moment there is no page. Dropped onto a
 * page that paints its own dark surface, that assumption turns every heading it seeds into dark ink
 * on dark, which is the same invisible heading the other way round. This resolves the ink again
 * from the page that is really there, at the moment of insertion.
 */
export function reink(node: ForgeNode, surface: string): ForgeNode {
  const own = firstColor(node.style.background ?? node.style.backgroundColor);
  const here = own ?? surface;
  const painted = node.style.color;
  const isInk = painted === undefined || painted === "inherit" || painted === DARK_INK || painted === LIGHT_INK || painted === POLISH[node.type]?.style?.color;
  const color = isInk ? inkFor({ background: here }) : painted;
  return {
    ...node,
    style: color === painted ? node.style : { ...node.style, color },
    children: node.children.map((c) => reink(c, here)),
  };
}

/** Building blocks the whole-platform kit composes from. */
export const KIT = { mk, t, h, navbar, hero, heroSplit, logoCloud, features, spotlight, stats, testimonials, pricing, faq, cta, footer, loginCard, newsletter, surf, tile, eyebrow, btnP, btnS, ttl, lbl, checkRow, productWindow, SEC, WRAP, SH };
