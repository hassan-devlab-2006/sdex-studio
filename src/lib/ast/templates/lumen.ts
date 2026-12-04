/**
 * "Lumen": the SDEX Studio centerpiece. One complete AI analytics product UI with six routed screens.
 * Built with the same helpers the templates use. An agent posts this tree through the API,
 * the hand-built walkthrough opens it in the editor. Original brand, no third-party marks.
 */
import type { ForgeNode } from "../types";
import { n, wt, ic, A, SANS, MONO, chatInput, pill, lnk, field, grad, tile } from "./kit2";

const C = { ink: "#14141b", mute: "#6b6b78", line: "#e6e4dd", bg: "#f6f5f1", card: "#ffffff", acc: "#4f46e5", accSoft: "#eceafd", up: "#12a150", upSoft: "#e3f6ea", down: "#d92d20", downSoft: "#fdeceb", warn: "#b7791f", warnSoft: "#fdf3dc", side: "#101018", sideLine: "#23232f", sideText: "#a7a7b6" };
const P = { ink: C.ink, mute: C.mute, line: C.line, bg: C.bg, card: C.card, accent: C.acc, accentFg: "#fff" };

export const LUMEN_VIEWS = [
  { id: "overview", label: "Overview", icon: "home" },
  { id: "analytics", label: "Analytics", icon: "chart" },
  { id: "customers", label: "Customers", icon: "users" },
  { id: "reports", label: "Reports", icon: "file" },
  { id: "agents", label: "Agents", icon: "zap" },
  { id: "settings", label: "Settings", icon: "settings" },
] as const;

const badge = (label: string, fg: string, bg: string) => wt(label, 11, fg, { paddingX: "9px", height: "22px", lineHeight: "22px", borderRadius: "999px", background: bg, fontWeight: "600", alignSelf: "flex-start" });
const avatar = (init: string, bg: string, size = 30) => n("Box", init + " avatar", { width: `${size}px`, height: `${size}px`, flex: "none", borderRadius: "999px", background: bg, display: "flex", alignItems: "center", justifyContent: "center" }, [wt(init, size * 0.36, "#fff", { fontWeight: "600", lineHeight: "1" })]);
const card = (name: string, kids: ForgeNode[], extra: Record<string, string> = {}) => n("Stack", name, { padding: "22px", gap: "14px", borderRadius: "16px", borderWidth: "1px", borderColor: C.line, background: C.card, ...extra }, kids);
const cardHead = (title: string, sub: string, right?: ForgeNode) => n("Row", title + " header", { justifyContent: "space-between", alignItems: "center" }, [n("Stack", "Titles", { gap: "2px" }, [wt(title, 15.5, C.ink, { fontWeight: "600" }), wt(sub, 12.5, C.mute)]), ...(right ? [right] : [])]);
const ghost = (label: string, go: string) => pill(label, go, "#fff", C.ink, { h: 34, size: 12.5, line: C.line, px: "14px", radius: "9px" });
const solid = (label: string, go: string) => pill(label, go, C.acc, "#fff", { h: 34, size: 12.5, px: "16px", radius: "9px" });

function header(title: string, sub: string, view: string, primary: string, primaryGo: string) {
  return n("Row", "Page header", { justifyContent: "space-between", alignItems: "center", gap: "20px" }, [
    n("Stack", "Heading", { gap: "4px" }, [wt(title, 27, C.ink, { fontWeight: "650", letterSpacing: "-0.025em" }), wt(sub, 13.5, C.mute)]),
    n("Row", "Actions", { gap: "10px", alignItems: "center" }, [
      field("search-" + view, "Search anything", "240px", 36, 12.5, C.ink, C.line, "#fff", "9px"),
      n("Box", "Bell", { width: "36px", height: "36px", borderRadius: "9px", borderWidth: "1px", borderColor: C.line, background: "#fff", display: "flex", alignItems: "center", justifyContent: "center" }, [ic("bell", 15, C.mute)]),
      solid(primary, primaryGo),
    ]),
  ]);
}

function sidebar(active: string) {
  const item = (v: (typeof LUMEN_VIEWS)[number]) => A(n("Row", v.label, { gap: "11px", alignItems: "center", paddingX: "12px", height: "38px", borderRadius: "10px", background: v.id === active ? "#1d1d2b" : "transparent", borderWidth: "1px", borderColor: v.id === active ? "#2c2c3d" : "transparent" }, [
    ic(v.icon, 16, v.id === active ? "#fff" : C.sideText),
    wt(v.label, 13.5, v.id === active ? "#fff" : C.sideText, { fontWeight: v.id === active ? "600" : "450", flex: "1" }),
    ...(v.id === "agents" ? [wt("3", 10.5, "#c7d2fe", { paddingX: "7px", height: "18px", lineHeight: "18px", borderRadius: "9px", background: "#312e81", fontWeight: "600" })] : []),
  ]), { go: v.id });
  return n("Stack", "Sidebar", { width: "256px", flex: "none", minHeight: "100%", background: C.side, padding: "20px 16px", gap: "6px", borderRightWidth: "1px", borderColor: C.sideLine }, [
    A(n("Row", "Brand", { gap: "11px", alignItems: "center", paddingX: "8px", paddingBottom: "18px" }, [
      tile("Logo mark", "34px", "34px", grad("#818cf8", "#4f46e5", 140), "10px", [wt("L", 18, "#fff", { fontWeight: "800", lineHeight: "34px", textAlign: "center", width: "34px" })]),
      n("Stack", "Brand text", { gap: "0px" }, [wt("Lumen", 17, "#fff", { fontWeight: "700", letterSpacing: "-0.02em" }), wt("Analytics workspace", 11, C.sideText)]),
    ]), { go: "overview" }),
    n("Row", "Workspace", { gap: "10px", alignItems: "center", padding: "10px", borderRadius: "11px", background: "#171722", borderWidth: "1px", borderColor: C.sideLine, marginBottom: "10px" }, [
      avatar("N", "#0f766e", 26), n("Stack", "Ws", { flex: "1", gap: "0px" }, [wt("Northwind Co.", 12.5, "#fff", { fontWeight: "600" }), wt("Growth plan", 11, C.sideText)]), ic("chevron-down", 13, C.sideText),
    ]),
    wt("MENU", 10.5, "#6d6d80", { paddingX: "12px", paddingY: "6px", fontWeight: "600", letterSpacing: "0.1em" }),
    ...LUMEN_VIEWS.map(item),
    n("Stack", "Usage", { marginTop: "auto", padding: "14px", gap: "9px", borderRadius: "13px", background: "#171722", borderWidth: "1px", borderColor: C.sideLine }, [
      n("Row", "Usage head", { justifyContent: "space-between" }, [wt("AI queries", 12, "#fff", { fontWeight: "600" }), wt("7,240 / 10,000", 11.5, C.sideText)]),
      n("Box", "Track", { height: "6px", borderRadius: "3px", background: "#2a2a38", overflow: "hidden" }, [n("Box", "Fill", { width: "72%", height: "6px", borderRadius: "3px", background: grad("#818cf8", "#a78bfa", 90) })]),
      wt("Resets in 11 days", 11, C.sideText),
    ]),
    n("Row", "Account", { gap: "10px", alignItems: "center", padding: "12px 8px 2px 8px", borderTopWidth: "1px", borderColor: C.sideLine, marginTop: "10px" }, [
      avatar("AM", "#6366f1", 32), n("Stack", "Who", { flex: "1", gap: "0px" }, [wt("Alex Morgan", 12.5, "#fff", { fontWeight: "600" }), wt("Owner", 11, C.sideText)]), ic("more-horizontal", 15, C.sideText),
    ]),
  ]);
}

const stat = (label: string, value: string, delta: string, up: boolean, icon: string) =>
  card(label, [
    n("Row", "Stat top", { justifyContent: "space-between", alignItems: "center" }, [wt(label, 12.5, C.mute, { fontWeight: "500" }), n("Box", "Icon chip", { width: "30px", height: "30px", borderRadius: "9px", background: C.accSoft, display: "flex", alignItems: "center", justifyContent: "center" }, [ic(icon, 15, C.acc)])]),
    wt(value, 30, C.ink, { fontWeight: "650", letterSpacing: "-0.03em" }),
    n("Row", "Delta", { gap: "7px", alignItems: "center" }, [wt((up ? "▲ " : "▼ ") + delta, 11.5, up ? C.up : C.down, { fontWeight: "600", paddingX: "8px", height: "21px", lineHeight: "21px", borderRadius: "999px", background: up ? C.upSoft : C.downSoft }), wt("vs last month", 12, C.mute)]),
  ], { flex: "1", gap: "10px" });

function bars(values: number[], labels: string[], h = 190, hi = values.indexOf(Math.max(...values))) {
  const max = Math.max(...values);
  return n("Row", "Chart", { height: `${h + 28}px`, alignItems: "flex-end", gap: "10px", width: "100%" }, values.map((v, i) =>
    n("Stack", labels[i], { flex: "1", gap: "8px", alignItems: "center", justifyContent: "flex-end", height: "100%" }, [
      n("Box", "Bar", { width: "100%", maxWidth: "34px", height: `${Math.round((v / max) * h)}px`, borderRadius: "8px 8px 3px 3px", background: i === hi ? grad("#6366f1", "#4f46e5", 180) : "#dcdaf7" }),
      wt(labels[i], 11, C.mute),
    ])));
}
const progress = (label: string, value: string, pct: number, color = C.acc) => n("Stack", label, { gap: "7px" }, [
  n("Row", "meta", { justifyContent: "space-between" }, [wt(label, 13, C.ink, { fontWeight: "500" }), wt(value, 12.5, C.mute)]),
  n("Box", "Track", { height: "7px", borderRadius: "4px", background: "#efeee9", overflow: "hidden" }, [n("Box", "Fill", { width: `${pct}%`, height: "7px", borderRadius: "4px", background: color })]),
]);
function table(head: string[], rows: (string | ForgeNode)[][], widths: string[], name = "Table") {
  const cell = (c: string | ForgeNode, w: string, hd: boolean) => typeof c === "string" ? wt(c, hd ? 11.5 : 13, hd ? C.mute : C.ink, { width: w, fontWeight: hd ? "600" : "450", whiteSpace: "nowrap", overflow: "hidden", letterSpacing: hd ? "0.04em" : "0" }) : n("Box", "Cell", { width: w, flex: "none" }, [c]);
  return n("Stack", name, { width: "100%" }, [
    n("Row", "Header", { paddingX: "6px", height: "36px", alignItems: "center", gap: "12px", borderBottomWidth: "1px", borderColor: C.line }, head.map((h, i) => cell(h.toUpperCase(), widths[i], true))),
    ...rows.map((r) => n("Row", typeof r[0] === "string" ? r[0] : "Row", { paddingX: "6px", height: "54px", alignItems: "center", gap: "12px", borderBottomWidth: "1px", borderColor: "#f0efea" }, r.map((c, i) => cell(c, widths[i], false)))),
  ]);
}
const who = (name: string, mail: string, bg: string) => n("Row", name, { gap: "11px", alignItems: "center" }, [avatar(name.split(" ").map((s) => s[0]).join(""), bg, 32), n("Stack", "w", { gap: "0px" }, [wt(name, 13, C.ink, { fontWeight: "600" }), wt(mail, 11.5, C.mute)])]);
const screen = (view: string, kids: ForgeNode[]) => A(n("Stack", view + " screen", { flex: "1", minWidth: "0px", padding: "28px 36px 36px 36px", gap: "22px", background: C.bg, minHeight: "100%" }, kids), { view });
const tabs = (items: string[], active: number, go: string) => n("Row", "Tabs", { gap: "4px", padding: "4px", borderRadius: "11px", background: "#ebe9e2", alignSelf: "flex-start" }, items.map((t, i) => A(wt(t, 12.5, i === active ? C.ink : C.mute, { paddingX: "14px", height: "30px", lineHeight: "30px", borderRadius: "8px", background: i === active ? "#fff" : "transparent", fontWeight: i === active ? "600" : "500" }), { go })));

function overview() {
  return screen("overview", [
    header("Good morning, Alex", "Here is how Northwind is doing this month.", "overview", "New report", "reports"),
    n("Row", "Stats", { gap: "16px" }, [stat("Revenue", "$48,290", "12.4%", true, "dollar"), stat("Active users", "12,840", "8.1%", true, "users"), stat("Conversion", "4.62%", "0.6%", false, "target"), stat("Avg. session", "6m 24s", "3.2%", true, "clock")]),
    n("Row", "Charts", { gap: "16px", alignItems: "stretch" }, [
      card("Revenue overview", [cardHead("Revenue overview", "Monthly recurring revenue, last 12 months", ghost("Last 12 months", "analytics")), bars([22, 26, 24, 31, 35, 33, 39, 42, 40, 46, 52, 58], ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"])], { flex: "2" }),
      card("AI insights", [
        cardHead("AI insights", "Found by Lumen this week"),
        ...[["Checkout drop-off on mobile", "Down 9% after the Oct 14 release. Mostly step 2.", "High impact", C.down, C.downSoft], ["Enterprise trials convert 3x", "Teams of 50+ who invite 5 people in week one.", "Opportunity", C.up, C.upSoft], ["Docs traffic is rising", "Up 28% since the API launch, mainly from search.", "Trend", C.acc, C.accSoft]].map(([t, d, b, fg, bg]) =>
          A(n("Stack", t, { gap: "6px", padding: "13px 14px", borderRadius: "12px", background: "#faf9f6", borderWidth: "1px", borderColor: C.line }, [badge(b, fg, bg), wt(t, 13.5, C.ink, { fontWeight: "600" }), wt(d, 12.5, C.mute, { lineHeight: "1.45" })]), { go: "analytics" })),
      ], { flex: "1" }),
    ]),
    card("Top accounts", [cardHead("Top accounts", "Ranked by monthly recurring revenue", ghost("View all", "customers")),
      table(["Account", "Plan", "MRR", "Usage", "Status"], [
        [who("Acme Robotics", "ops@acme.example", "#6366f1"), badge("Enterprise", C.acc, C.accSoft), "$4,200", "91%", badge("Healthy", C.up, C.upSoft)],
        [who("Globex Labs", "team@globex.example", "#0f766e"), badge("Growth", C.warn, C.warnSoft), "$2,150", "64%", badge("Healthy", C.up, C.upSoft)],
        [who("Initech", "it@initech.example", "#b45309"), badge("Growth", C.warn, C.warnSoft), "$1,980", "38%", badge("At risk", C.down, C.downSoft)],
        [who("Umbrella Health", "data@umbrella.example", "#be185d"), badge("Enterprise", C.acc, C.accSoft), "$3,740", "82%", badge("Healthy", C.up, C.upSoft)],
      ], ["300px", "130px", "110px", "90px", "120px"])]),
  ]);
}

function analytics() {
  const fun = [["Visited site", "84,200", 100], ["Viewed pricing", "31,480", 62], ["Started trial", "9,310", 38], ["Invited a teammate", "5,020", 24], ["Became paid", "3,890", 16]] as const;
  return screen("analytics", [
    header("Analytics", "Traffic, conversion and retention across every channel.", "analytics", "Export CSV", "reports"),
    tabs(["Traffic", "Conversion", "Retention", "Revenue"], 0, "analytics"),
    n("Row", "Row A", { gap: "16px", alignItems: "stretch" }, [
      card("Visitors", [cardHead("Visitors", "Unique visitors per week", n("Row", "Legend", { gap: "14px", alignItems: "center" }, [wt("● This period", 12, C.acc, { fontWeight: "500" }), wt("● Previous", 12, "#b9b7e8", { fontWeight: "500" })])), bars([40, 46, 44, 52, 58, 55, 63, 70, 66, 74, 81, 88], ["W1", "W2", "W3", "W4", "W5", "W6", "W7", "W8", "W9", "W10", "W11", "W12"], 210)], { flex: "2" }),
      card("Channels", [cardHead("Channels", "Share of sessions"), progress("Organic search", "42%", 42), progress("Direct", "27%", 27, "#7c75f0"), progress("Referral", "16%", 16, "#a39df5"), progress("Paid campaigns", "10%", 10, "#c7c3f9"), progress("Social", "5%", 5, "#dcdaf7")], { flex: "1" }),
    ]),
    n("Row", "Row B", { gap: "16px", alignItems: "stretch" }, [
      card("Funnel", [cardHead("Conversion funnel", "From first visit to paid"), ...fun.map(([l, v, p]) => n("Stack", l, { gap: "6px" }, [n("Row", "m", { justifyContent: "space-between" }, [wt(l, 13, C.ink, { fontWeight: "500" }), wt(`${v}  ·  ${p}%`, 12.5, C.mute)]), n("Box", "Track", { height: "26px", borderRadius: "8px", background: "#efeee9", overflow: "hidden" }, [n("Box", "Fill", { width: `${p}%`, height: "26px", background: grad("#818cf8", "#4f46e5", 90) })])]))], { flex: "1" }),
      card("Pages", [cardHead("Top pages", "By views, last 30 days"), table(["Page", "Views", "Avg. time"], [["/pricing", "31,480", "2m 10s"], ["/docs/api", "24,902", "5m 41s"], ["/blog/launch", "18,377", "3m 02s"], ["/signup", "9,310", "1m 24s"], ["/changelog", "6,008", "1m 58s"]], ["200px", "100px", "100px"])], { flex: "1" }),
    ]),
  ]);
}

function customers() {
  const rows: [string, string, string, string, string, [string, string, string]][] = [
    ["Acme Robotics", "ops@acme.example", "#6366f1", "Enterprise", "$4,200", ["Healthy", C.up, C.upSoft]],
    ["Globex Labs", "team@globex.example", "#0f766e", "Growth", "$2,150", ["Healthy", C.up, C.upSoft]],
    ["Initech", "it@initech.example", "#b45309", "Growth", "$1,980", ["At risk", C.down, C.downSoft]],
    ["Umbrella Health", "data@umbrella.example", "#be185d", "Enterprise", "$3,740", ["Healthy", C.up, C.upSoft]],
    ["Hooli Media", "growth@hooli.example", "#1d4ed8", "Starter", "$420", ["Onboarding", C.warn, C.warnSoft]],
    ["Stark Logistics", "cfo@stark.example", "#475569", "Enterprise", "$5,310", ["Healthy", C.up, C.upSoft]],
    ["Wayne Foods", "bi@wayne.example", "#7e22ce", "Growth", "$1,260", ["Healthy", C.up, C.upSoft]],
    ["Pied Piper", "hello@piper.example", "#0e7490", "Starter", "$310", ["Churned", C.mute, "#efeee9"]],
  ];
  return screen("customers", [
    header("Customers", "8 accounts across 3 plans. Click a row to open the account.", "customers", "Add customer", "customers"),
    n("Row", "Layout", { gap: "16px", alignItems: "flex-start" }, [
      card("Accounts", [
        n("Row", "Filters", { gap: "10px", alignItems: "center" }, [field("filter-customers", "Filter by name or email", "280px", 36, 12.5, C.ink, C.line, "#fff", "9px"), badge("All plans", "#fff", C.ink), badge("Enterprise", C.mute, "#efeee9"), badge("Growth", C.mute, "#efeee9"), badge("Starter", C.mute, "#efeee9"), n("Box", "sp", { flex: "1" }), ghost("Export", "reports")]),
        table(["Account", "Plan", "MRR", "Status"], rows.map(([nm, ml, bg, plan, mrr, st]) => [who(nm, ml, bg), badge(plan, C.mute, "#efeee9"), mrr, badge(...st)]), ["270px", "120px", "100px", "120px"]),
      ], { flex: "2" }),
      card("Account detail", [
        n("Row", "Who", { gap: "13px", alignItems: "center" }, [avatar("AR", "#6366f1", 48), n("Stack", "w", { gap: "2px" }, [wt("Acme Robotics", 17, C.ink, { fontWeight: "650" }), badge("Enterprise", C.acc, C.accSoft)])]),
        n("Row", "Mini stats", { gap: "10px" }, [["MRR", "$4,200"], ["Seats", "86"], ["Health", "92"]].map(([a, b]) => n("Stack", a, { flex: "1", padding: "12px", borderRadius: "11px", background: "#faf9f6", borderWidth: "1px", borderColor: C.line, gap: "2px" }, [wt(a, 11.5, C.mute), wt(b, 18, C.ink, { fontWeight: "650" })]))),
        progress("Seat usage", "86 of 100", 86), progress("Feature adoption", "7 of 9", 78, C.up),
        wt("Recent activity", 13, C.ink, { fontWeight: "600", paddingTop: "6px" }),
        ...[["Invited 4 teammates", "2h ago"], ["Created report: Q4 retention", "Yesterday"], ["Upgraded to 100 seats", "Nov 21"]].map(([a, b]) => n("Row", a, { justifyContent: "space-between", paddingY: "8px", borderBottomWidth: "1px", borderColor: "#f0efea" }, [wt(a, 12.5, C.ink), wt(b, 12, C.mute)])),
        solid("Open account", "customers"),
      ], { flex: "1" }),
    ]),
  ]);
}

function reports() {
  const r: [string, string, string, string][] = [["Weekly growth summary", "Signups, activation and revenue movement with AI commentary.", "Every Monday", "chart"], ["Churn and retention", "Cohort retention curves and accounts that need attention.", "Monthly", "trending-down"], ["Revenue by plan", "MRR, expansion and contraction split by plan and region.", "Monthly", "dollar"], ["Product usage", "Feature adoption by team size, with the top drop-off points.", "Weekly", "activity"], ["Marketing attribution", "Which channels bring paying customers, not just visits.", "Every Friday", "target"], ["Executive snapshot", "One page of the numbers the board asks about.", "Quarterly", "briefcase"]];
  return screen("reports", [
    header("Reports", "Scheduled, shareable and written for humans.", "reports", "New report", "reports"),
    n("Grid", "Report grid", { display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "16px" }, r.map(([t, d, s, i]) =>
      card(t, [n("Row", "top", { justifyContent: "space-between", alignItems: "center" }, [n("Box", "chip", { width: "38px", height: "38px", borderRadius: "11px", background: C.accSoft, display: "flex", alignItems: "center", justifyContent: "center" }, [ic(i, 18, C.acc)]), badge(s, C.mute, "#efeee9")]), wt(t, 15.5, C.ink, { fontWeight: "650" }), wt(d, 13, C.mute, { lineHeight: "1.5", minHeight: "40px" }), n("Row", "acts", { gap: "8px" }, [ghost("Preview", "analytics"), ghost("Download PDF", "reports")])]))),
    card("Scheduled", [cardHead("Scheduled deliveries", "Who receives what, and when"), table(["Report", "Recipients", "Next run", "Status"], [["Weekly growth summary", "Leadership (6)", "Mon, 8:00 AM", badge("Active", C.up, C.upSoft)], ["Churn and retention", "Success team (4)", "Dec 1, 9:00 AM", badge("Active", C.up, C.upSoft)], ["Executive snapshot", "Board (5)", "Jan 3, 9:00 AM", badge("Paused", C.warn, C.warnSoft)]], ["260px", "220px", "180px", "120px"])]),
  ]);
}

function agents() {
  const a: [string, string, string, string, string, [string, string, string]][] = [["Insight writer", "Writes the weekly summary and flags anomalies.", "98%", "1,204 runs", "Running", [C.up, C.upSoft, "Running"] as never], ["Churn watcher", "Scores accounts daily and opens a task for at-risk ones.", "94%", "612 runs", "Idle", [C.mute, "#efeee9", "Idle"] as never], ["Query assistant", "Answers questions in plain language over your data.", "91%", "3,908 runs", "Running", [C.up, C.upSoft, "Running"] as never]] as never;
  return screen("agents", [
    header("Agents", "Automations that read your data and do the repetitive work.", "agents", "New agent", "agents"),
    n("Row", "Top", { gap: "16px", alignItems: "stretch" }, [
      card("Assistant", [
        n("Row", "assistant", { gap: "8px", alignItems: "center" }, [
          n("Character", "Lumen assistant", { width: "170px", height: "230px", flex: "none" }, [], { kind: "bolt", expr: "happy", anim: "wave", glowColor: "#818cf8", bodyColor: "#e8ecf4", rotate: "auto", speed: "1" }),
          n("Stack", "Chat", { flex: "1", gap: "12px" }, [
            wt("Ask Lumen", 18, C.ink, { fontWeight: "650" }),
            wt("Ask about revenue, churn or any account. Answers come with the numbers behind them.", 13, C.mute, { lineHeight: "1.5" }),
            ...["Why did mobile checkout drop last week?", "Which accounts are most likely to churn?"].map((q) => A(wt(q, 12.5, C.acc, { padding: "10px 12px", height: "38px", lineHeight: "18px", borderRadius: "10px", background: C.accSoft, whiteSpace: "nowrap" }), { go: "analytics" })),
            n("Row", "Ask input", { height: "42px", paddingX: "14px", borderRadius: "11px", borderWidth: "1px", borderColor: C.line, background: "#fff", alignItems: "center", gap: "8px" }, [chatInput("ask-lumen", "Ask a question about your data", 13, C.ink, "100%"), ic("send", 15, C.acc)]),
          ]),
        ]),
      ], { flex: "2" }),
      card("Connect", [cardHead("Connect your agent", "Bring your own model through MCP or REST"), ...["Create a project key in Settings", "Point your agent at the MCP URL", "Watch it work: a Live Agent badge marks each edit"].map((s, i) => n("Row", s, { gap: "12px", alignItems: "center" }, [avatar(String(i + 1), C.acc, 24), wt(s, 13, C.ink, { flex: "1" })])), wt("No AI model is connected. Connect your own agent key to enable replies.", 12, C.mute, { padding: "10px 12px", borderRadius: "10px", background: "#faf9f6", borderWidth: "1px", borderColor: C.line, lineHeight: "1.5" }), solid("Open API settings", "settings")], { flex: "1" }),
    ]),
    n("Row", "Agent cards", { gap: "16px" }, a.map(([t, d, ok, runs, , st]) =>
      card(t, [n("Row", "head", { justifyContent: "space-between", alignItems: "center" }, [n("Row", "nm", { gap: "10px", alignItems: "center" }, [n("Box", "chip", { width: "34px", height: "34px", borderRadius: "10px", background: C.accSoft, display: "flex", alignItems: "center", justifyContent: "center" }, [ic("zap", 16, C.acc)]), wt(t, 15, C.ink, { fontWeight: "650" })]), badge(st[2], st[0], st[1])]), wt(d, 13, C.mute, { lineHeight: "1.5", minHeight: "40px" }), n("Row", "metrics", { gap: "22px" }, [n("Stack", "ok", { gap: "0px" }, [wt(ok, 20, C.ink, { fontWeight: "650" }), wt("success rate", 11.5, C.mute)]), n("Stack", "runs", { gap: "0px" }, [wt(runs.split(" ")[0], 20, C.ink, { fontWeight: "650" }), wt("runs", 11.5, C.mute)])]), ghost("Open agent", "agents")], { flex: "1" }))),
  ]);
}

function settings() {
  const toggle = (label: string, sub: string, on: boolean) => n("Row", label, { justifyContent: "space-between", alignItems: "center", paddingY: "12px", borderBottomWidth: "1px", borderColor: "#f0efea" }, [n("Stack", "t", { gap: "2px" }, [wt(label, 13.5, C.ink, { fontWeight: "550" }), wt(sub, 12, C.mute)]), n("Row", "Toggle", { width: "40px", height: "22px", borderRadius: "11px", background: on ? C.acc : "#d8d6cf", padding: "2px", justifyContent: on ? "flex-end" : "flex-start" }, [n("Box", "Knob", { width: "18px", height: "18px", borderRadius: "9px", background: "#fff" })])]);
  const input = (label: string, ph: string) => n("Stack", label, { gap: "6px", flex: "1" }, [wt(label, 12, C.mute, { fontWeight: "550" }), field("set-" + label.toLowerCase().replace(/\W+/g, "-"), ph, "100%", 40, 13, C.ink, C.line, "#fff", "10px")]);
  return screen("settings", [
    header("Settings", "Workspace, notifications, API access and billing.", "settings", "Save changes", "settings"),
    tabs(["Profile", "Notifications", "API keys", "Billing"], 0, "settings"),
    n("Row", "Cols", { gap: "16px", alignItems: "flex-start" }, [
      n("Stack", "Left", { flex: "3", gap: "16px" }, [
        card("Profile", [cardHead("Profile", "How you appear to your team"), n("Row", "Names", { gap: "14px" }, [input("Full name", "Alex Morgan"), input("Work email", "hassan@northwind.example")]), n("Row", "Org", { gap: "14px" }, [input("Company", "Northwind Co."), input("Timezone", "Africa/Cairo")])]),
        card("Notifications", [cardHead("Notifications", "Choose what Lumen tells you about"), toggle("Weekly summary", "A Monday email with the numbers that moved.", true), toggle("Anomaly alerts", "Tell me when a metric moves more than 15%.", true), toggle("Agent activity", "Notify me when an agent finishes a run.", false)]),
      ]),
      n("Stack", "Right", { flex: "2", gap: "16px" }, [
        card("API", [cardHead("API access", "One key per project. Shown once, stored hashed."), n("Row", "key", { padding: "11px 13px", borderRadius: "10px", background: "#101018", gap: "8px", alignItems: "center" }, [wt("forge_sk_••••••••••••9f3a", 12.5, "#c7d2fe", { fontFamily: MONO, flex: "1" }), wt("Copy", 11.5, "#a7a7b6", { fontWeight: "600" })]), n("Row", "acts", { gap: "8px" }, [ghost("Create key", "settings"), ghost("Revoke", "settings")])]),
        card("Plan", [cardHead("Plan", "Display only. No payment is taken."), n("Row", "p", { alignItems: "flex-end", gap: "6px" }, [wt("$49", 32, C.ink, { fontWeight: "650", letterSpacing: "-0.03em" }), wt("per month, Growth", 13, C.mute, { paddingBottom: "6px" })]), progress("Seats", "12 of 20", 60), ghost("Change plan", "settings")]),
      ]),
    ]),
  ]);
}

export function buildLumen(): ForgeNode {
  const screens = [overview(), analytics(), customers(), reports(), agents(), settings()];
  const sides = LUMEN_VIEWS.map((v) => A(sidebar(v.id), { view: v.id }));
  return A(n("Page", "Lumen", { width: "100%", minHeight: "100%", background: C.bg, display: "flex", flexDirection: "row", fontFamily: SANS }, [...sides, ...screens]), { view0: "overview" });
}
void lnk;
