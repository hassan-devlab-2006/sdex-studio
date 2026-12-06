import type { ForgeNode, Styles } from "./types";
import { PAGE_SURFACE, contrastRatio, firstColor, surfaceOver } from "./contrast";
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


/* ---- Page sections: ready-made blocks, built on the default theme tokens so they re-theme on insert ----
 *
 * One system, so the blocks sit together on a page.
 *   Type     56 / 36 / 18 / 16 / 14 / 12. Headings 600, tight tracking. Body 1.6 leading.
 *   Space    4px grid. Section 96 / 32, gap 16, card 24, wrap 1120.
 *   Shape    Radius 12 on surfaces, 8 on controls. 1px borders, no drop shadows.
 *   Colour   Words take the ink of the surface under them (inherit). Muted text is the same ink at
 *            lower opacity and borders are a translucent grey, so a block reads on a white page, a
 *            dark page and a tinted one without a second set of hexes. One accent, used on the
 *            primary button and one highlight per section.
 */
const ACCENT = "#5b5bd6";
const ON_ACCENT = "#fffffe";
const LINE = "rgba(128,128,128,0.28)";
const FILL = "rgba(128,128,128,0.14)";
const SEC = { padding: "96px 32px", gap: "16px", width: "100%", alignItems: "center" } as Styles;
const WRAP = { width: "100%", maxWidth: "1120px" } as Styles;
const SH = "none";
const lbl = (c: string, st: Styles = {}, n?: string) => t(c, { fontSize: "16px", color: "inherit", opacity: "0.66", lineHeight: "1.6", ...st }, n);
// A heading takes its colour from the section it sits in (see buildPreset / reink).
const ttl = (c: string, size = "36px", st: Styles = {}) => mk("Heading", "Title", { fontSize: size, fontWeight: "600", letterSpacing: "-0.03em", lineHeight: "1.12", ...st }, [], { text: c, level: "h2" });
const btnP = (c: string) => mk("Button", c, { background: ACCENT, color: ON_ACCENT, borderRadius: "8px", paddingX: "16px", paddingY: "10px", fontWeight: "500", fontSize: "14px", boxShadow: "none" }, [], { text: c });
const btnS = (c: string) => mk("Button", c, { background: "transparent", color: "inherit", borderWidth: "1px", borderColor: LINE, borderRadius: "8px", paddingX: "16px", paddingY: "10px", fontSize: "14px", fontWeight: "500", boxShadow: "none" }, [], { text: c });
const surf = (name: string, st: Styles, kids: ForgeNode[]) => mk("Card", name, { background: "transparent", color: "inherit", borderColor: LINE, borderWidth: "1px", borderRadius: "12px", padding: "24px", gap: "8px", boxShadow: SH, ...st }, kids);
const ico = (name: string, size = 16, st: Styles = {}) => mk("Icon", name + " icon", { width: size + "px", height: size + "px", color: "inherit", opacity: "0.72", ...st }, [], { name });
// An icon in a small outlined square. Quiet on purpose: the icon is the content, the square is a frame.
const tile = (icon: string, size = 36) => mk("Box", "Icon tile", { width: size + "px", height: size + "px", display: "flex", alignItems: "center", justifyContent: "center", borderRadius: "8px", borderWidth: "1px", borderColor: LINE }, [ico(icon, Math.round(size * 0.5), { opacity: "0.9" })]);
const eyebrow = (c: string) => mk("Badge", "Eyebrow", { background: "transparent", color: "inherit", opacity: "0.8", borderColor: LINE, borderWidth: "1px", paddingX: "10px", paddingY: "3px", fontSize: "12px", fontWeight: "500" }, [], { text: c });
const checkRow = (c: string) => mk("Row", "Point", { gap: "10px", alignItems: "center" }, [ico("check", 16), t(c, { fontSize: "14px", color: "inherit", lineHeight: "1.5" }, "Point text")]);
const field = (p: string, st: Styles = {}) => mk("Input", "Field " + p, { width: "100%", background: "transparent", color: "inherit", borderColor: LINE, borderWidth: "1px", borderRadius: "8px", paddingX: "12px", paddingY: "10px", fontSize: "14px", ...st }, [], { placeholder: p });
const rule = (name = "Divider") => mk("Box", name, { width: "100%", height: "1px", background: LINE });
const head = (kicker: string, title: string, sub: string, size = "36px") => mk("Stack", "Section head", { alignItems: "center", gap: "16px", width: "100%", maxWidth: "640px", textAlign: "center", marginBottom: "40px" }, [eyebrow(kicker), ttl(title, size, { textAlign: "center" }), lbl(sub, { textAlign: "center" }, "Intro")]);

/* A framed product window from real nodes: title strip, sidebar, three figures, a bar chart. */
function productWindow(width = "100%"): ForgeNode {
  const heights = [34, 48, 42, 62, 56, 78, 70];
  const bars = heights.map((hh, i) => mk("Box", "Bar " + (i + 1), { flex: "1", height: hh + "px", borderRadius: "4px", background: i === 5 ? ACCENT : FILL }));
  const kpi = (v: string, l: string, d: string) => mk("Stack", "KPI " + l, { flex: "1", gap: "4px", padding: "16px", borderWidth: "1px", borderColor: LINE, borderRadius: "8px" }, [t(l, { fontSize: "12px", color: "inherit", opacity: "0.6" }, "KPI label"), t(v, { fontSize: "24px", fontWeight: "600", letterSpacing: "-0.02em", color: "inherit" }, "KPI value"), t(d, { fontSize: "12px", color: "inherit", opacity: "0.6" }, "KPI change")]);
  const navItem = (label: string, on = false) => mk("Row", "Nav " + label, { padding: "6px 10px", borderRadius: "6px", background: on ? FILL : "transparent" }, [t(label, { fontSize: "13px", fontWeight: on ? "500" : "400", color: "inherit", opacity: on ? "1" : "0.66" }, "Nav label")]);
  return mk("Card", "Product window", { width, maxWidth: "960px", padding: "0px", gap: "0px", overflow: "hidden", textAlign: "left", background: "transparent", color: "inherit", borderColor: LINE, borderWidth: "1px", borderRadius: "12px", boxShadow: "0 1px 2px rgba(0,0,0,0.05), 0 24px 48px -24px rgba(0,0,0,0.18)" }, [
    mk("Row", "Window bar", { gap: "6px", padding: "12px 16px", borderColor: LINE, borderBottomWidth: "1px", alignItems: "center" }, [0, 1, 2].map((i) => mk("Box", "Dot " + (i + 1), { width: "9px", height: "9px", borderRadius: "999px", background: FILL })).concat([t("Overview", { fontSize: "12px", color: "inherit", opacity: "0.6", marginLeft: "12px" }, "Window title")])),
    mk("Row", "Window body", { gap: "0px", alignItems: "stretch" }, [
      mk("Stack", "Side nav", { width: "180px", padding: "16px 12px", gap: "2px", borderColor: LINE, borderRightWidth: "1px" }, [navItem("Overview", true), navItem("Projects"), navItem("Reports"), navItem("Team"), navItem("Settings")]),
      mk("Stack", "Main area", { flex: "1", padding: "20px", gap: "16px" }, [
        mk("Row", "KPIs", { gap: "12px", width: "100%" }, [kpi("12,480", "Visitors", "+8.2% this week"), kpi("3.8%", "Conversion", "+0.4 pts"), kpi("$8,240", "Revenue", "+12% this month")]),
        mk("Row", "Chart", { gap: "10px", alignItems: "flex-end", height: "90px" }, bars),
      ]),
    ]),
  ]);
}

function navbar(): ForgeNode {
  const link = (x: string) => t(x, { fontSize: "14px", color: "inherit", opacity: "0.7" }, "Link " + x);
  return mk("Row", "Navbar", { width: "100%", padding: "14px 32px", alignItems: "center", gap: "32px", borderColor: LINE, borderBottomWidth: "1px" }, [
    mk("Row", "Brand", { gap: "8px", alignItems: "center" }, [mk("Box", "Logo mark", { width: "20px", height: "20px", borderRadius: "6px", background: ACCENT }), t("Brand", { fontSize: "15px", fontWeight: "600", letterSpacing: "-0.01em", color: "inherit" }, "Logo")]),
    mk("Row", "Links", { gap: "24px", marginLeft: "8px" }, ["Product", "Pricing", "Docs", "Changelog"].map(link)),
    mk("Row", "Actions", { marginLeft: "auto", gap: "16px", alignItems: "center" }, [t("Log in", { fontSize: "14px", color: "inherit", opacity: "0.7" }, "Log in"), btnP("Get started")]),
  ]);
}
function hero(): ForgeNode {
  return mk("Section", "Hero", { ...SEC, padding: "96px 32px 80px", textAlign: "center", gap: "24px", borderColor: LINE, borderBottomWidth: "1px" }, [
    eyebrow("Now in public beta"),
    mk("Stack", "Headline", { gap: "0px", alignItems: "center", textAlign: "center" }, [
      ttl("Plan the work.", "56px", { textAlign: "center", letterSpacing: "-0.04em", lineHeight: "1.06" }),
      ttl("Ship it on time.", "56px", { textAlign: "center", letterSpacing: "-0.04em", lineHeight: "1.06" }),
    ]),
    lbl("Projects, timelines and decisions in one workspace, so everyone sees what is next and who owns it.", { fontSize: "18px", textAlign: "center", width: "560px", maxWidth: "100%" }, "Subtitle"),
    mk("Row", "Buttons", { gap: "12px", marginTop: "8px" }, [btnP("Start for free"), btnS("Book a demo")]),
    mk("Box", "Product visual", { width: "100%", display: "flex", justifyContent: "center", marginTop: "40px" }, [productWindow()]),
  ]);
}
function heroSplit(): ForgeNode {
  return mk("Section", "Hero split", { ...SEC, padding: "96px 32px", borderColor: LINE, borderBottomWidth: "1px" }, [
    mk("Row", "Hero row", { ...WRAP, gap: "64px", alignItems: "center" }, [
      mk("Stack", "Hero copy", { flex: "1", gap: "24px", alignItems: "flex-start" }, [
        eyebrow("Now in public beta"),
        ttl("Plan the work. Ship it on time.", "56px", { letterSpacing: "-0.04em", lineHeight: "1.05" }),
        lbl("Projects, timelines and decisions in one workspace, so everyone sees what is next and who owns it.", { fontSize: "18px" }, "Subtitle"),
        mk("Row", "Buttons", { gap: "12px", marginTop: "8px" }, [btnP("Start for free"), btnS("Book a demo")]),
      ]),
      mk("Box", "Hero visual", { flex: "1", display: "flex", justifyContent: "center" }, [productWindow()]),
    ]),
  ]);
}
function features(): ForgeNode {
  const cell = (i: number, icon: string, a: string, b: string) => mk("Stack", "Feature " + a, { gap: "12px", padding: "32px", alignItems: "flex-start", ...(i > 0 ? { borderColor: LINE, borderLeftWidth: "1px" } : {}) }, [tile(icon), h(a, { fontSize: "18px", fontWeight: "600", letterSpacing: "-0.01em", marginTop: "8px" }, "Feature title"), lbl(b, { fontSize: "14px" }, "Feature text")]);
  return mk("Section", "Features", SEC as Styles, [
    head("Features", "Everything a project needs", "Timelines, owners and decisions in one place, with fewer tools to keep in sync."),
    mk("Grid", "Feature cells", { ...WRAP, gridColumns: "3", gap: "0px", borderWidth: "1px", borderColor: LINE, borderRadius: "12px", overflow: "hidden" }, [
      cell(0, "calendar", "Timelines that stay current", "Move a date and everything that depends on it moves too. No separate spreadsheet."),
      cell(1, "users", "One shared view", "Everyone works from the same plan, with an owner on every task."),
      cell(2, "clock", "A record of every decision", "Comments and changes sit next to the work, so nobody has to ask what happened."),
    ]),
  ]);
}
function spotlight(): ForgeNode {
  return mk("Section", "Feature spotlight", SEC as Styles, [
    mk("Row", "Spotlight row", { ...WRAP, gap: "64px", alignItems: "center" }, [
      mk("Box", "Spotlight visual", { flex: "1", display: "flex", justifyContent: "center" }, [productWindow()]),
      mk("Stack", "Spotlight copy", { flex: "1", gap: "16px", alignItems: "flex-start" }, [
        eyebrow("Reports"), ttl("See what changed, the moment it changes", "36px"),
        lbl("Live figures and clear trends, shared with the people who need them.", {}, "Body"),
        mk("Stack", "Points", { gap: "12px", marginTop: "8px" }, [checkRow("A live view for every team"), checkRow("Share a link, no account to view"), checkRow("Export to a spreadsheet")]),
        mk("Row", "Link row", { marginTop: "8px" }, [btnS("Explore reports")]),
      ]),
    ]),
  ]);
}
function pricing(prices: Record<string, string> = {}): ForgeNode {
  // A plan with no price from the brief shows no price row at all. A dash where a number belongs is
  // worse than a plain card: it reads as a price that failed to load.
  const plan = (n: string, per: string, blurb: string, feats: string[], hot = false) => surf("Plan " + n, { flex: "1", padding: "28px", gap: "16px", ...(hot ? { borderColor: ACCENT } : {}) }, [
    mk("Row", "Plan head", { gap: "10px", alignItems: "center", justifyContent: "between", width: "100%" }, [h(n, { fontSize: "16px", fontWeight: "600" }, "Plan name"), ...(hot ? [mk("Badge", "Popular", { background: ACCENT, color: ON_ACCENT, borderWidth: "0px", paddingX: "8px", paddingY: "2px", fontSize: "12px", fontWeight: "500" }, [], { text: "Popular" })] : [])]),
    ...((prices[n] ?? "").trim()
      ? [mk("Row", "Price row", { gap: "6px", alignItems: "flex-end" }, [t(prices[n]!.trim(), { fontSize: "40px", fontWeight: "600", letterSpacing: "-0.03em", lineHeight: "1", color: "inherit" }, "Price"), t(per, { fontSize: "14px", color: "inherit", opacity: "0.6", marginBottom: "4px" }, "Per")])]
      : [t(blurb, { fontSize: "14px", color: "inherit", opacity: "0.66", lineHeight: "1.5" }, "Plan blurb")]),
    rule(),
    mk("Stack", "Plan points", { gap: "12px", flex: "1" }, feats.map((x) => checkRow(x))),
    hot ? btnP("Choose " + n) : btnS("Choose " + n),
  ]);
  return mk("Section", "Pricing", SEC as Styles, [
    head("Pricing", "Pricing that scales with the team", "Start free. Pay when you need more room."),
    mk("Grid", "Plans", { ...WRAP, gridColumns: "3", gap: "16px", alignItems: "stretch" }, [
      plan("Free", "forever", "For one person trying it out.", ["1 project", "Community help"]),
      plan("Pro", "per month", "For people who ship every week.", ["Unlimited projects", "Priority help", "Export code"], true),
      plan("Team", "per seat, per month", "For teams that share the work.", ["Everything in Pro", "Shared workspace", "Roles and audit log"]),
    ]),
  ]);
}
function testimonials(): ForgeNode {
  const q = (who: string, role: string, text: string, ini: string) => surf("Quote " + who, { gap: "24px", padding: "28px", justifyContent: "between" }, [
    t("\u201C" + text + "\u201D", { fontSize: "16px", lineHeight: "1.6", fontWeight: "400", color: "inherit" }, "Quote"),
    mk("Row", "Person", { gap: "12px", alignItems: "center" }, [
      mk("Box", "Avatar", { width: "32px", height: "32px", borderRadius: "999px", display: "flex", alignItems: "center", justifyContent: "center", background: FILL }, [t(ini, { fontSize: "12px", fontWeight: "600", color: "inherit" }, "Initials")]),
      mk("Stack", "Who", { gap: "0px" }, [t(who, { fontSize: "14px", fontWeight: "500", color: "inherit" }, "Name"), t(role, { fontSize: "13px", color: "inherit", opacity: "0.6" }, "Role")]),
    ]),
  ]);
  return mk("Section", "Testimonials", SEC as Styles, [
    head("Customers", "What teams say after a month", "Three projects that stopped running on status updates."),
    mk("Grid", "Quotes", { ...WRAP, gridColumns: "3", gap: "16px", alignItems: "stretch" }, [
      q("Amina Khalil", "Founder, Nile Studio", "We stopped chasing status updates. The plan is simply right when you open it.", "AK"),
      q("Youssef Hassan", "Design lead", "Handing a project to someone new takes ten minutes now, not a week of context.", "YH"),
      q("Mariam Adel", "Engineering manager", "Every decision has a thread next to it. Review meetings got a lot shorter.", "MA"),
    ]),
  ]);
}
function logoCloud(): ForgeNode {
  return mk("Section", "Logo cloud", { ...SEC, padding: "48px 32px", gap: "24px" }, [lbl("Used by teams at", { textAlign: "center", fontSize: "13px", fontWeight: "500" }, "Caption"), mk("Row", "Logos", { gap: "48px", justifyContent: "center", alignItems: "center" }, ["Northwind", "Acme", "Globex", "Initech", "Umbra"].map((x) => t(x, { fontSize: "18px", fontWeight: "600", letterSpacing: "-0.02em", color: "inherit", opacity: "0.5" }, "Logo " + x)))]);
}
function stats(values: { value: string; label: string }[] = []): ForgeNode {
  // A stats band shows the numbers the brief actually gave, and nothing else. It used to ship with
  // four invented ones, which is how a made-up 99.9% uptime ended up on a generated page.
  const s = (v: string, l: string, i: number) => mk("Stack", "Stat " + l, { gap: "4px", alignItems: "flex-start", flex: "1", padding: "0px 24px", ...(i > 0 ? { borderColor: LINE, borderLeftWidth: "1px" } : {}) }, [t(v, { fontSize: "40px", fontWeight: "600", letterSpacing: "-0.03em", color: "inherit" }, "Value"), lbl(l, { fontSize: "14px" }, "Label")]);
  return mk("Section", "Stats band", { ...SEC, padding: "56px 32px", borderColor: LINE, borderTopWidth: "1px", borderBottomWidth: "1px" }, [mk("Row", "Stats", { ...WRAP, gap: "0px" }, values.filter((v) => v.value.trim() && v.label.trim()).map((v, i) => s(v.value.trim(), v.label.trim(), i)))]);
}
function cta(): ForgeNode {
  const onA = (c: string, st: Styles = {}) => t(c, { color: ON_ACCENT, ...st });
  return mk("Section", "Call to action", { ...SEC, width: "auto", margin: "32px", padding: "80px 32px", textAlign: "center", gap: "16px", background: ACCENT, borderRadius: "16px" }, [
    mk("Heading", "Title", { fontSize: "40px", fontWeight: "600", letterSpacing: "-0.03em", lineHeight: "1.1", color: ON_ACCENT, textAlign: "center" }, [], { text: "Start planning this week", level: "h2" }),
    onA("Free for one project. Move your team over when it fits.", { fontSize: "16px", textAlign: "center", opacity: "0.85" }),
    mk("Row", "Buttons", { gap: "12px", marginTop: "16px" }, [
      mk("Button", "Get started", { background: ON_ACCENT, color: ACCENT, borderRadius: "8px", paddingX: "16px", paddingY: "10px", fontWeight: "500", fontSize: "14px", boxShadow: "none" }, [], { text: "Get started" }),
      mk("Button", "Talk to us", { background: "transparent", color: ON_ACCENT, borderWidth: "1px", borderColor: "rgba(255,255,254,0.45)", borderRadius: "8px", paddingX: "16px", paddingY: "10px", fontSize: "14px", fontWeight: "500", boxShadow: "none" }, [], { text: "Talk to us" }),
    ]),
  ]);
}
function faq(): ForgeNode {
  const q = (a: string, b: string) => mk("Stack", "Question", { gap: "8px", padding: "20px 0px", borderColor: LINE, borderBottomWidth: "1px" }, [h(a, { fontSize: "16px", fontWeight: "500" }, "Question"), lbl(b, { fontSize: "14px" }, "Answer")]);
  return mk("Section", "FAQ", SEC as Styles, [
    mk("Row", "FAQ layout", { ...WRAP, gap: "64px", alignItems: "flex-start" }, [
      mk("Stack", "FAQ intro", { width: "320px", gap: "16px", alignItems: "flex-start" }, [ttl("Questions people ask", "36px"), lbl("Something missing? Write to us and we reply within a day.", { fontSize: "16px" }, "Intro")]),
      mk("Stack", "Questions", { flex: "1", gap: "0px", borderColor: LINE, borderTopWidth: "1px" }, [
        q("Is there a free plan?", "Yes. One project is free, with no time limit."),
        q("Can I cancel anytime?", "Yes. Cancel from settings and keep access until the period ends."),
        q("Do you offer team pricing?", "Yes. Teams pay per seat and share projects and roles."),
        q("Where is my data stored?", "In your region, encrypted, and you can export all of it at any time."),
      ]),
    ]),
  ]);
}
function contactForm(): ForgeNode {
  const detail = (icon: string, title: string, text: string) => mk("Row", "Detail " + title, { gap: "16px", alignItems: "flex-start" }, [tile(icon, 36), mk("Stack", "Detail text", { gap: "2px" }, [t(title, { fontSize: "14px", fontWeight: "500", color: "inherit" }, "Detail title"), t(text, { fontSize: "14px", color: "inherit", opacity: "0.66" }, "Detail text")])]);
  return mk("Section", "Contact form", SEC as Styles, [
    mk("Row", "Contact layout", { ...WRAP, gap: "64px", alignItems: "flex-start" }, [
      mk("Stack", "Contact copy", { flex: "1", gap: "16px", alignItems: "flex-start" }, [
        eyebrow("Contact"), ttl("Talk to the team", "40px"),
        lbl("Questions about plans, a demo, or moving a project over. A person answers within one working day.", { fontSize: "16px", maxWidth: "440px" }, "Intro"),
        mk("Stack", "Details", { gap: "20px", marginTop: "24px" }, [
          detail("mail", "Email", "hello@brand.com"),
          detail("phone", "Phone", "+1 (555) 012 3456"),
          detail("clock", "Hours", "Monday to Friday, 9:00 to 17:00"),
        ]),
      ]),
      surf("Form card", { flex: "1", maxWidth: "480px", padding: "32px", gap: "16px" }, [
        mk("Stack", "Field name", { gap: "6px", width: "100%" }, [t("Name", { fontSize: "13px", fontWeight: "500", color: "inherit" }, "Label"), field("Your full name")]),
        mk("Stack", "Field email", { gap: "6px", width: "100%" }, [t("Email", { fontSize: "13px", fontWeight: "500", color: "inherit" }, "Label"), field("you@company.com")]),
        mk("Stack", "Field message", { gap: "6px", width: "100%" }, [t("Message", { fontSize: "13px", fontWeight: "500", color: "inherit" }, "Label"), field("How can we help?", { height: "120px" })]),
        btnP("Send message"),
      ]),
    ]),
  ]);
}
function loginCard(): ForgeNode {
  return mk("Section", "Login", { ...SEC, alignItems: "center" }, [surf("Login card", { width: "400px", maxWidth: "100%", padding: "32px", gap: "16px" }, [
    h("Welcome back", { fontSize: "24px", fontWeight: "600", letterSpacing: "-0.02em" }, "Title"), lbl("Log in to continue.", { fontSize: "14px" }, "Intro"),
    field("Email"), field("Password"), btnP("Log in"),
    lbl("New here? Create an account", { fontSize: "14px", textAlign: "center" }, "Footer link"),
  ])]);
}
function gallery(): ForgeNode {
  const tiles = [0, 1, 2, 3, 4, 5].map((i) => mk("Box", "Image " + (i + 1), { height: i % 3 === 0 ? "260px" : "200px", background: FILL, borderRadius: "12px", borderWidth: "1px", borderColor: LINE }));
  return mk("Section", "Gallery", SEC as Styles, [ttl("Gallery", "36px", { textAlign: "center" }), mk("Grid", "Photos", { ...WRAP, gridColumns: "3", gap: "16px", alignItems: "end", marginTop: "24px" }, tiles)]);
}
function team(): ForgeNode {
  const m = (n: string, r: string, ini: string) => mk("Stack", "Member " + n, { alignItems: "center", gap: "4px" }, [mk("Box", "Photo", { width: "88px", height: "88px", borderRadius: "999px", display: "flex", alignItems: "center", justifyContent: "center", background: FILL, marginBottom: "12px" }, [t(ini, { fontSize: "20px", fontWeight: "600", color: "inherit" }, "Initials")]), t(n, { fontSize: "15px", fontWeight: "500", color: "inherit" }, "Name"), t(r, { fontSize: "13px", color: "inherit", opacity: "0.6" }, "Role")]);
  return mk("Section", "Team", SEC as Styles, [ttl("Meet the team", "36px", { textAlign: "center" }), mk("Grid", "Members", { ...WRAP, gridColumns: "4", gap: "24px", marginTop: "24px" }, [m("Amina Khalil", "CEO", "AK"), m("Youssef Hassan", "Design", "YH"), m("Mariam Adel", "Engineering", "MA"), m("Omar Saad", "Support", "OS")])]);
}
function footer(): ForgeNode {
  const col = (h2: string, items: string[]) => mk("Stack", "Column " + h2, { gap: "12px", flex: "1" }, [t(h2, { fontSize: "13px", fontWeight: "500", color: "inherit" }, "Heading"), ...items.map((x) => t(x, { fontSize: "14px", color: "inherit", opacity: "0.6" }, "Link " + x))]);
  return mk("Row", "Footer", { width: "100%", padding: "48px 32px", gap: "48px", borderColor: LINE, borderTopWidth: "1px", alignItems: "flex-start" }, [
    mk("Stack", "Brand block", { gap: "12px", flex: "2" }, [mk("Row", "Brand", { gap: "8px", alignItems: "center" }, [mk("Box", "Logo mark", { width: "20px", height: "20px", borderRadius: "6px", background: ACCENT }), t("Brand", { fontSize: "15px", fontWeight: "600", color: "inherit" }, "Logo")]), lbl("Planning for teams that ship.", { fontSize: "14px", maxWidth: "260px" }, "Tagline"), lbl("\u00A9 2026 Brand", { fontSize: "13px", opacity: "0.5" }, "Copyright")]),
    col("Product", ["Features", "Pricing", "Changelog"]), col("Company", ["About", "Careers", "Contact"]), col("Legal", ["Privacy", "Terms"]),
  ]);
}
function productCard(): ForgeNode {
  return surf("Product card", { width: "280px", padding: "0px", gap: "0px", overflow: "hidden" }, [mk("Box", "Photo", { width: "100%", height: "190px", background: FILL }), mk("Stack", "Details", { padding: "16px", gap: "4px" }, [h("Product name", { fontSize: "16px", fontWeight: "500" }, "Name"), lbl("Short description of the product.", { fontSize: "14px" }, "Description"), mk("Row", "Buy row", { justifyContent: "between", alignItems: "center", marginTop: "12px" }, [t("$48", { fontSize: "16px", fontWeight: "600", color: "inherit" }, "Price"), btnP("Add to cart")])])]);
}
function newsletter(): ForgeNode {
  return mk("Section", "Newsletter", { ...SEC, borderColor: LINE, borderTopWidth: "1px", borderBottomWidth: "1px" }, [ttl("Get the monthly digest", "32px", { textAlign: "center" }), lbl("One short email a month. Unsubscribe anytime.", { textAlign: "center" }, "Subtitle"), mk("Row", "Signup", { gap: "8px", width: "480px", maxWidth: "100%", marginTop: "16px" }, [field("you@company.com", { flex: "1", width: "auto" }), btnP("Subscribe")])]);
}
function galleryStrip(): ForgeNode {
  const slot = (label: string, height: string) => mk("Row", label, { width: "100%", height, borderRadius: "12px", background: FILL, borderWidth: "1px", borderColor: LINE, alignItems: "center", justifyContent: "center" }, [ico("image", 24)]);
  return mk("Section", "Gallery strip", { ...SEC, gap: "24px" }, [ttl("Gallery", "36px", { textAlign: "center" }), mk("Grid", "Photos", { width: "100%", maxWidth: "1120px", gridColumns: "4", gap: "16px", marginTop: "16px" }, [slot("Photo 1", "280px"), slot("Photo 2", "230px"), slot("Photo 3", "280px"), slot("Photo 4", "230px")])]);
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
  const own = surfaceOver(node.style.background ?? node.style.backgroundColor, surface);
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
