import type { ForgeNode } from "../types";
import {
  C,
  avatar,
  avatarStack,
  badge,
  bar,
  btn,
  caption,
  checkbox,
  chip,
  divider,
  ghostBtn,
  grid,
  h,
  icon,
  iconBtn,
  input,
  kbd,
  listRow,
  n,
  panel,
  progress,
  row,
  sparkbars,
  stack,
  statBlock,
  t,
  toggle,
  variants,
} from "./primitives";

/**
 * Data: tables, lists, dashboards and pricing.
 *
 * These are the pieces people judge a product by, because they hold the numbers. Each one is a
 * real frame with real column headers and placeholder cells, so it can be filled by typing rather
 * than rebuilt. Charts are drawn from bars and rings of nodes: no images, no scripts.
 */

const tableShell = (name: string, children: ForgeNode[], style = {}) =>
  panel(name, children, { width: "360px", padding: "0px", gap: "0px", ...style });

const th = (label: string, width = "auto", align = "left") =>
  t(label, { fontSize: "8.5px", fontWeight: "600", letterSpacing: "0.05em", textTransform: "uppercase", color: C.dim, width, textAlign: align });

const td = (label: string, width = "auto", align = "left", style = {}) =>
  t(label, { fontSize: "10px", color: C.muted, width, textAlign: align, ...style });

const tableRow = (name: string, cells: ForgeNode[], head = false) =>
  row(name, cells, {
    gap: "8px",
    paddingX: "12px",
    paddingY: head ? "7px" : "9px",
    borderTopWidth: head ? "0px" : "1px",
    borderColor: C.line,
    background: head ? C.canvas : "transparent",
  });

const statusChip = (label: string, strong = false) =>
  n("Box", `Status ${label}`, { display: "inline-flex", alignItems: "center", gap: "4px", paddingX: "7px", paddingY: "2px", borderRadius: "999px", borderWidth: "1px", borderColor: strong ? C.accent : C.border, width: "fit-content" }, [n("Box", "Dot", { width: "4px", height: "4px", borderRadius: "999px", background: strong ? C.accent : C.muted }), t(label, { fontSize: "8.5px", color: strong ? C.text : C.muted })]);

const tables = [
  {
    name: "Data table",
    build: () =>
      tableShell("Data table", [
        row("Table toolbar", [t("Orders", { fontSize: "10.5px", fontWeight: "600", color: C.text }), row("Tools", [icon("filter", { width: "11px", height: "11px", color: C.dim }), icon("download", { width: "11px", height: "11px", color: C.dim })], { gap: "9px", width: "fit-content" })], { paddingX: "12px", paddingY: "9px", borderBottomWidth: "1px", borderColor: C.line }),
        tableRow("Header", [th("Order", "70px"), th("Customer"), th("Status", "80px"), th("Total", "60px", "right")], true),
        tableRow("Row 1", [td("#4821", "70px", "left", { color: C.text }), td("Amina Khalil"), statusChip("Paid", true), td("$128", "60px", "right", { color: C.text })]),
        tableRow("Row 2", [td("#4820", "70px", "left", { color: C.text }), td("Youssef Hassan"), statusChip("Paid", true), td("$64", "60px", "right", { color: C.text })]),
        tableRow("Row 3", [td("#4819", "70px", "left", { color: C.text }), td("Mariam Adel"), statusChip("Pending"), td("$212", "60px", "right", { color: C.text })]),
        row("Table footer", [t("3 of 142", { fontSize: "8.5px", color: C.dim }), row("Pager", [icon("chevron-left", { width: "10px", height: "10px", color: C.dim }), t("1", { fontSize: "8.5px", color: C.text }), t("2", { fontSize: "8.5px", color: C.dim }), icon("chevron-right", { width: "10px", height: "10px", color: C.dim })], { gap: "7px", width: "fit-content" })], { paddingX: "12px", paddingY: "8px", borderTopWidth: "1px", borderColor: C.line }),
      ]),
  },
  {
    name: "Table with selection",
    build: () =>
      tableShell("Selection table", [
        row("Selection bar", [row("Bulk", [checkbox(true), t("2 selected", { fontSize: "9.5px", color: C.text })]), row("Bulk actions", [icon("copy", { width: "11px", height: "11px", color: C.muted }), icon("trash", { width: "11px", height: "11px", color: C.muted })], { gap: "9px", width: "fit-content" })], { gap: "8px", paddingX: "12px", paddingY: "8px", background: C.raised }),
        tableRow("Header", [n("Box", "Spacer", { width: "14px", height: "10px" }), th("Name"), th("Owner", "90px"), th("Updated", "70px", "right")], true),
        tableRow("Row 1", [checkbox(true), td("SaaS Dashboard", "auto", "left", { color: C.text }), td("Hassan", "90px"), td("2h ago", "70px", "right")]),
        tableRow("Row 2", [checkbox(true), td("Cafe landing", "auto", "left", { color: C.text }), td("Mariam", "90px"), td("Yesterday", "70px", "right")]),
        tableRow("Row 3", [checkbox(false), td("Chat app", "auto", "left", { color: C.text }), td("Youssef", "90px"), td("Mon", "70px", "right")]),
      ]),
  },
  {
    name: "Sortable table",
    build: () =>
      tableShell("Sortable table", [
        tableRow("Header", [
          row("Name header", [th("Name"), icon("arrow-up", { width: "9px", height: "9px", color: C.muted })], { gap: "4px", width: "auto", justifyContent: "flex-start" }),
          row("Plan header", [th("Plan", "80px"), icon("arrow-down", { width: "9px", height: "9px", color: C.dim })], { gap: "4px", width: "80px", justifyContent: "flex-start" }),
          th("MRR", "60px", "right"),
        ], true),
        tableRow("Row 1", [td("Amina", "auto", "left", { color: C.text }), td("Pro", "80px"), td("$12", "60px", "right", { color: C.text })]),
        tableRow("Row 2", [td("Youssef", "auto", "left", { color: C.text }), td("Team", "80px"), td("$48", "60px", "right", { color: C.text })]),
        tableRow("Row 3", [td("Nour", "auto", "left", { color: C.text }), td("Free", "80px"), td("$0", "60px", "right", { color: C.text })]),
      ]),
  },
  {
    name: "Table with avatars",
    build: () =>
      tableShell("Avatar table", [
        row("Table title", [t("Team", { fontSize: "10.5px", fontWeight: "600", color: C.text }), ghostBtn("Invite", { fontSize: "9px", paddingX: "7px", paddingY: "3px" })], { paddingX: "12px", paddingY: "9px" }),
        tableRow("Header", [th("Member"), th("Role", "80px"), th("Status", "70px", "right")], true),
        tableRow("Row 1", [row("Person", [avatar("MA", "20px"), td("Mariam Adel", "auto", "left", { color: C.text })], { gap: "7px", justifyContent: "flex-start" }), td("Editor", "80px"), statusChip("Active", true)]),
        tableRow("Row 2", [row("Person", [avatar("YH", "20px"), td("Youssef Hassan", "auto", "left", { color: C.text })], { gap: "7px", justifyContent: "flex-start" }), td("Viewer", "80px"), statusChip("Invited")]),
      ]),
  },
  {
    name: "Compact list",
    build: () =>
      panel("Compact list", [
        row("List header", [t("Deploys", { fontSize: "10.5px", fontWeight: "600", color: C.text }), t("Live", { fontSize: "9px", color: C.dim })]),
        divider(),
        listRow("Deploy one", "Deploy 128", "2 minutes ago · main", { iconName: "rocket", trailing: [badge("Ready", { fontSize: "8px" })] }),
        listRow("Deploy two", "Deploy 127", "Yesterday · main", { iconName: "rocket", trailing: [badge("Ready", { fontSize: "8px" })] }),
        listRow("Deploy three", "Deploy 126", "2 days ago · fix/nav", { iconName: "alert-triangle", trailing: [badge("Failed", { fontSize: "8px" })] }),
      ], { width: "340px", gap: "9px" }),
  },
  {
    name: "Table with empty row",
    build: () =>
      tableShell("Empty table", [
        tableRow("Header", [th("Invoice"), th("Amount", "70px", "right"), th("Status", "70px", "right")], true),
        tableRow("Row 1", [td("INV-001", "auto", "left", { color: C.text }), td("$12", "70px", "right"), statusChip("Paid", true)]),
        n("Row", "Empty row", { gap: "6px", alignItems: "center", justifyContent: "center", paddingY: "16px", width: "100%", borderTopWidth: "1px", borderColor: C.line }, [icon("receipt", { width: "13px", height: "13px", color: C.border }), t("No invoices yet", { fontSize: "9.5px", color: C.dim })]),
      ]),
  },
  {
    name: "Expandable row",
    build: () =>
      tableShell("Expandable table", [
        tableRow("Header", [th("Order"), th("Total", "60px", "right"), n("Box", "Spacer", { width: "14px", height: "10px" })], true),
        tableRow("Row collapsed", [td("#4821", "auto", "left", { color: C.text }), td("$128", "60px", "right"), icon("chevron-right", { width: "10px", height: "10px", color: C.dim })]),
        n("Stack", "Expanded detail", { gap: "6px", width: "100%", padding: "10px 12px", background: C.canvas, borderTopWidth: "1px", borderColor: C.line }, [
          row("Detail head", [td("#4820 · Amina Khalil", "auto", "left", { color: C.text }), icon("chevron-down", { width: "10px", height: "10px", color: C.dim })]),
          row("Line item", [t("Espresso × 2", { fontSize: "9px", color: C.dim }), t("$8", { fontSize: "9px", color: C.muted })]),
          row("Line item two", [t("Croissant", { fontSize: "9px", color: C.dim }), t("$4", { fontSize: "9px", color: C.muted })]),
        ]),
      ]),
  },
  {
    name: "Key-value list",
    build: () =>
      panel("Key value list", [
        row("KV header", [t("Details", { fontSize: "10.5px", fontWeight: "600", color: C.text }), icon("pen", { width: "11px", height: "11px", color: C.dim })]),
        divider(),
        ...[["Status", "Active"], ["Plan", "Pro"], ["Created", "12 Nov 2026"], ["Region", "Cairo"], ["Owner", "Hassan"]].map(([key, value]) =>
          row(`KV ${key}`, [t(key, { fontSize: "9.5px", color: C.dim }), t(value, { fontSize: "9.5px", color: C.text })]),
        ),
      ], { width: "300px", gap: "8px" }),
  },
  {
    name: "Invoice line items",
    build: () =>
      panel("Invoice items", [
        row("Invoice header", [stack("Invoice copy", [t("Invoice #4821", { fontSize: "10px", fontWeight: "600", color: C.text }), t("Due 12 Jan 2027", { fontSize: "8.5px", color: C.dim })], { gap: "1px" }), badge("Unpaid", { fontSize: "8px" })]),
        divider(),
        row("Column head", [th("Item"), th("Qty", "40px", "center"), th("Price", "60px", "right")]),
        row("Item one", [t("Studio Pro", { fontSize: "9.5px", color: C.text }), t("1", { fontSize: "9.5px", color: C.muted, width: "40px", textAlign: "center" }), t("$12.00", { fontSize: "9.5px", color: C.muted, width: "60px", textAlign: "right" })]),
        row("Item two", [t("Extra seats", { fontSize: "9.5px", color: C.text }), t("2", { fontSize: "9.5px", color: C.muted, width: "40px", textAlign: "center" }), t("$8.00", { fontSize: "9.5px", color: C.muted, width: "60px", textAlign: "right" })]),
        divider(),
        row("Total row", [t("Total", { fontSize: "10px", fontWeight: "600", color: C.text }), t("$20.00", { fontSize: "10px", fontWeight: "600", color: C.text })]),
        row("Invoice actions", [ghostBtn("Download", { fontSize: "9px", paddingX: "8px", paddingY: "4px" }), btn("Pay now", { fontSize: "9px", paddingX: "9px", paddingY: "4px" })], { gap: "6px" }),
      ], { width: "300px", gap: "8px" }),
  },
  {
    name: "Leaderboard",
    build: () =>
      panel("Leaderboard", [
        row("Leaderboard header", [t("This week", { fontSize: "10.5px", fontWeight: "600", color: C.text }), t("Projects", { fontSize: "9px", color: C.dim })]),
        ...[["1", "Mariam Adel", "18"], ["2", "Youssef Hassan", "14"], ["3", "Nour Saleh", "11"], ["4", "Hassan", "9"]].map(([rank, name, count]) =>
          row(`Rank ${rank}`, [
            row("Person", [t(rank, { fontSize: "9.5px", color: C.dim, width: "12px" }), avatar(name.slice(0, 2).toUpperCase(), "20px"), t(name, { fontSize: "9.5px", color: C.text })], { gap: "7px", justifyContent: "flex-start" }),
            t(count, { fontSize: "9.5px", color: C.muted, fontWeight: "600" }),
          ], { gap: "8px", paddingY: "3px" }),
        ),
      ], { width: "300px", gap: "7px" }),
  },
  {
    name: "Kanban list",
    build: () =>
      n("Row", "Kanban", { gap: "8px", alignItems: "flex-start", width: "340px" }, [
        stack("Todo column", [row("Todo head", [t("Todo", { fontSize: "9.5px", fontWeight: "600", color: C.text }), badge("2", { fontSize: "8px" })]), n("Card", "Card one", { display: "flex", flexDirection: "column", gap: "5px", padding: "8px", width: "100%", background: C.surface, borderWidth: "1px", borderColor: C.border, borderRadius: "8px" }, [t("Pricing cards", { fontSize: "9.5px", color: C.text }), row("Card meta", [badge("Design", { fontSize: "7.5px" }), avatar("MA", "16px")], { gap: "5px", width: "fit-content" })]), n("Card", "Card two", { display: "flex", flexDirection: "column", gap: "5px", padding: "8px", width: "100%", background: C.surface, borderWidth: "1px", borderColor: C.border, borderRadius: "8px" }, [t("Export modal", { fontSize: "9.5px", color: C.text }), row("Card meta", [badge("Build", { fontSize: "7.5px" }), avatar("YH", "16px")], { gap: "5px", width: "fit-content" })])], { flex: "1", gap: "6px" }),
        stack("Doing column", [row("Doing head", [t("Doing", { fontSize: "9.5px", fontWeight: "600", color: C.text }), badge("1", { fontSize: "8px" })]), n("Card", "Card three", { display: "flex", flexDirection: "column", gap: "5px", padding: "8px", width: "100%", background: C.surface, borderWidth: "1px", borderColor: C.accent, borderRadius: "8px" }, [t("Swap report", { fontSize: "9.5px", color: C.text }), row("Card meta", [badge("Engine", { fontSize: "7.5px" }), avatar("NS", "16px")], { gap: "5px", width: "fit-content" })])], { flex: "1", gap: "6px" }),
      ]),
  },
  {
    name: "Activity list",
    build: () =>
      panel("Activity list", [
        row("Activity header", [t("Activity", { fontSize: "10.5px", fontWeight: "600", color: C.text }), icon("refresh", { width: "11px", height: "11px", color: C.dim })]),
        ...[["Mariam", "published", "SaaS Dashboard", "2m"], ["Youssef", "commented on", "Pricing section", "18m"], ["Nour", "created", "Chat app", "1h"], ["Hassan", "exported", "Cafe landing", "3h"]].map(([who, action, what, when]) =>
          row(`Activity ${who}`, [row("Who", [avatar(who.slice(0, 2).toUpperCase(), "18px"), t(`${who} ${action} `, { fontSize: "9px", color: C.dim }), t(what, { fontSize: "9px", color: C.text })], { gap: "5px", justifyContent: "flex-start" }), t(when, { fontSize: "8.5px", color: C.dim })], { gap: "8px" }),
        ),
      ], { width: "320px", gap: "8px" }),
  },
  {
    name: "File list",
    build: () =>
      panel("File list", [
        row("Files header", [t("Files", { fontSize: "10.5px", fontWeight: "600", color: C.text }), row("File tools", [icon("upload", { width: "11px", height: "11px", color: C.dim }), icon("plus", { width: "11px", height: "11px", color: C.dim })], { gap: "9px", width: "fit-content" })]),
        divider(),
        listRow("File one", "hero.png", "PNG · 1.2 MB", { iconName: "image", trailing: [icon("more-horizontal", { width: "11px", height: "11px", color: C.dim })] }),
        listRow("File two", "tokens.json", "JSON · 12 KB", { iconName: "code", trailing: [icon("more-horizontal", { width: "11px", height: "11px", color: C.dim })] }),
        listRow("File three", "demo.mp4", "MP4 · 18 MB", { iconName: "video", trailing: [icon("more-horizontal", { width: "11px", height: "11px", color: C.dim })] }),
        listRow("File four", "notes.md", "MD · 4 KB", { iconName: "file", trailing: [icon("more-horizontal", { width: "11px", height: "11px", color: C.dim })] }),
      ], { width: "320px", gap: "9px" }),
  },
  {
    name: "Definition list",
    build: () =>
      panel("Definition list", [
        caption("Billing"),
        ...[["Plan", "Pro · $12/month"], ["Seats", "3 of 5"], ["Renews", "12 Jan 2027"], ["Card", "Visa ending 4242"]].map(([key, value]) =>
          row(`Def ${key}`, [t(key, { fontSize: "9.5px", color: C.dim }), t(value, { fontSize: "9.5px", color: C.text })], { paddingY: "3px" }),
        ),
        divider(),
        row("Manage", [t("Change plan", { fontSize: "9px", color: C.muted }), icon("arrow-right", { width: "10px", height: "10px", color: C.muted })], { gap: "5px" }),
      ], { width: "280px", gap: "6px" }),
  },
  {
    name: "Comparison table",
    build: () =>
      tableShell("Comparison table", [
        tableRow("Header", [th("Feature"), th("Free", "50px", "center"), th("Pro", "50px", "center")], true),
        ...[["Projects", "3", "∞"], ["Templates", "40", "300"], ["Agent runs", "10", "500"], ["Export", "—", "✓"]].map(([feature, free, pro]) =>
          tableRow(`Compare ${feature}`, [td(feature, "auto", "left", { color: C.text }), td(free, "50px", "center"), td(pro, "50px", "center", { color: C.text })]),
        ),
      ], { width: "320px" }),
  },
  {
    name: "Row actions menu",
    build: () =>
      n("Stack", "Row actions menu", { width: "220px", gap: "0px", padding: "5px", background: C.surface, borderWidth: "1px", borderColor: C.border, borderRadius: "10px", boxShadow: "0 18px 44px -16px rgba(0,0,0,0.60)" }, [
        ...[["Open", "external-link"], ["Duplicate", "copy"], ["Rename", "pen"], ["Export", "download"]].map(([label, iconName]) =>
          row(`Menu ${label}`, [icon(iconName, { width: "11px", height: "11px", color: C.muted }), t(label, { fontSize: "9.5px", color: C.text, flex: "1" })], { gap: "8px", paddingX: "8px", paddingY: "6px", borderRadius: "6px" }),
        ),
        divider({ marginTop: "3px", marginBottom: "3px" }),
        row("Menu delete", [icon("trash", { width: "11px", height: "11px", color: C.red }), t("Delete", { fontSize: "9.5px", color: C.red, flex: "1" })], { gap: "8px", paddingX: "8px", paddingY: "6px", borderRadius: "6px" }),
      ]),
  },
];

/* -------------------------------------------------------------- dashboards */

const chartCard = (name: string, title: string, body: ForgeNode, style = {}) =>
  panel(name, [
    row("Chart header", [stack("Chart title", [t(title, { fontSize: "10.5px", fontWeight: "600", color: C.text }), t("Last 30 days", { fontSize: "8.5px", color: C.dim })], { gap: "1px" }), row("Chart tools", [badge("30d", { fontSize: "8px" }), icon("more-horizontal", { width: "11px", height: "11px", color: C.dim })], { gap: "7px", width: "fit-content" })]),
    body,
  ], { width: "300px", gap: "10px", ...style });

const dashboards = [
  {
    name: "KPI row",
    build: () => n("Row", "KPI row", { gap: "8px", alignItems: "stretch", width: "360px" }, [statBlock("Revenue", "$12.4k", "+18% vs last month", { style: { flex: "1" } }), statBlock("Active", "1,284", "+64 this week", { style: { flex: "1" } }), statBlock("Churn", "2.1%", "-0.4%", { style: { flex: "1" } })]),
  },
  {
    name: "Stat block",
    build: () => n("Stack", "Stat block", { width: "200px" }, [statBlock("Monthly revenue", "$12,480", "+18.2% from last month")]),
  },
  {
    name: "Stat with sparkline",
    build: () =>
      n("Card", "Stat with sparkline", { display: "flex", flexDirection: "column", gap: "8px", width: "220px", padding: "12px", background: C.surface, borderWidth: "1px", borderColor: C.border, borderRadius: "11px" }, [
        row("Stat head", [t("Sessions", { fontSize: "9px", color: C.dim }), badge("+12%", { fontSize: "8px" })]),
        h("48,210", { fontSize: "19px", fontWeight: "600" }),
        sparkbars(["10px", "16px", "12px", "22px", "18px", "26px", "20px", "30px"], "100%", "32px"),
      ]),
  },
  {
    name: "Line chart card",
    build: () => chartCard("Line chart", "Revenue", n("Stack", "Line chart", { gap: "6px", width: "100%" }, [
      row("Chart values", [h("$12,480", { fontSize: "16px" }), t("+18%", { fontSize: "9px", color: C.muted })], { gap: "8px", justifyContent: "flex-start" }),
      n("Row", "Line", { gap: "2px", alignItems: "flex-end", width: "100%", height: "56px" }, ["18px", "26px", "22px", "34px", "30px", "42px", "38px", "48px", "44px", "56px"].map((height, index) => n("Box", `Point ${index + 1}`, { flex: "1", height, borderRadius: "2px", background: index > 6 ? C.accent : C.raised }))),
      row("Axis", [t("1 Dec", { fontSize: "8px", color: C.dim }), t("15 Dec", { fontSize: "8px", color: C.dim }), t("30 Dec", { fontSize: "8px", color: C.dim })], { gap: "8px" }),
    ])),
  },
  {
    name: "Bar chart card",
    build: () => chartCard("Bar chart", "Orders by day", n("Row", "Bars", { gap: "5px", alignItems: "flex-end", width: "100%", height: "70px" }, ["22px", "38px", "30px", "52px", "44px", "66px", "48px"].map((height, index) => n("Stack", "Bar column", { gap: "3px", flex: "1", alignItems: "center" }, [n("Box", `Bar ${index + 1}`, { width: "100%", height, borderRadius: "3px 3px 0px 0px", background: index === 5 ? C.accent : C.raised }), t(["M", "T", "W", "T", "F", "S", "S"][index], { fontSize: "7.5px", color: C.dim })])))),
  },
  {
    name: "Donut card",
    build: () =>
      chartCard("Donut card", "Traffic sources", n("Row", "Donut", { gap: "14px", alignItems: "center", width: "100%" }, [
        n("Box", "Ring", { display: "flex", alignItems: "center", justifyContent: "center", width: "76px", height: "76px", flex: "none", borderRadius: "999px", borderWidth: "12px", borderColor: C.raised }, [stack("Ring label", [h("42%", { fontSize: "13px" }), t("Direct", { fontSize: "7.5px", color: C.dim })], { gap: "0px", alignItems: "center" })]),
        stack("Legend", [row("Legend one", [row("Label", [n("Box", "Swatch", { width: "7px", height: "7px", borderRadius: "2px", background: C.accent }), t("Direct", { fontSize: "8.5px", color: C.muted })]), t("42%", { fontSize: "8.5px", color: C.dim })]), row("Legend two", [row("Label", [n("Box", "Swatch", { width: "7px", height: "7px", borderRadius: "2px", background: C.border }), t("Search", { fontSize: "8.5px", color: C.muted })]), t("31%", { fontSize: "8.5px", color: C.dim })]), row("Legend three", [row("Label", [n("Box", "Swatch", { width: "7px", height: "7px", borderRadius: "2px", background: C.raised }), t("Social", { fontSize: "8.5px", color: C.muted })]), t("27%", { fontSize: "8.5px", color: C.dim })])], { gap: "5px" }),
      ])),
  },
  {
    name: "Progress ring card",
    build: () =>
      panel("Goal card", [
        row("Goal header", [t("Monthly goal", { fontSize: "10.5px", fontWeight: "600", color: C.text }), t("Dec", { fontSize: "8.5px", color: C.dim })]),
        n("Row", "Ring row", { gap: "12px", alignItems: "center", width: "100%" }, [
          n("Box", "Goal ring", { display: "flex", alignItems: "center", justifyContent: "center", width: "64px", height: "64px", flex: "none", borderRadius: "999px", borderWidth: "9px", borderColor: C.accent }, [t("68%", { fontSize: "11px", fontWeight: "600", color: C.text })]),
          stack("Goal copy", [h("$8,160", { fontSize: "15px" }), t("of $12,000 target", { fontSize: "8.5px", color: C.dim }), progress("68%", { marginTop: "3px" })], { gap: "2px" }),
        ]),
      ], { width: "280px", gap: "9px" }),
  },
  {
    name: "Table card",
    build: () =>
      panel("Table card", [
        row("Card head", [t("Recent orders", { fontSize: "10.5px", fontWeight: "600", color: C.text }), t("View all", { fontSize: "8.5px", color: C.muted })]),
        divider(),
        ...[["#4821", "Amina", "$128"], ["#4820", "Youssef", "$64"], ["#4819", "Mariam", "$212"]].map(([id, who, total]) =>
          row(`Order ${id}`, [t(id, { fontSize: "9px", color: C.dim }), t(who, { fontSize: "9px", color: C.text, flex: "1" }), t(total, { fontSize: "9px", color: C.muted })]),
        ),
      ], { width: "260px", gap: "7px" }),
  },
  {
    name: "Funnel card",
    build: () =>
      panel("Funnel card", [
        row("Funnel head", [t("Signup funnel", { fontSize: "10.5px", fontWeight: "600", color: C.text }), badge("30d", { fontSize: "8px" })]),
        ...[["Visited", "12,480", "100%"], ["Signed up", "3,120", "25%"], ["Created a project", "1,860", "15%"], ["Published", "640", "5%"]].map(([step, count, pct]) =>
          stack(`Funnel ${step}`, [
            row(`Funnel row ${step}`, [t(step, { fontSize: "9px", color: C.muted }), t(`${count} · ${pct}`, { fontSize: "8.5px", color: C.dim })]),
            n("Box", "Funnel bar", { width: pct === "100%" ? "100%" : pct === "25%" ? "62%" : pct === "15%" ? "44%" : "22%", height: "6px", borderRadius: "3px", background: step === "Visited" ? C.accent : C.raised }),
          ], { gap: "3px" }),
        ),
      ], { width: "280px", gap: "9px" }),
  },
  {
    name: "Heatmap card",
    build: () =>
      panel("Heatmap card", [
        row("Heatmap head", [t("Activity", { fontSize: "10.5px", fontWeight: "600", color: C.text }), t("Last 12 weeks", { fontSize: "8.5px", color: C.dim })]),
        grid("Heatmap", Array.from({ length: 35 }, (_, index) =>
          n("Box", `Cell ${index + 1}`, { width: "100%", height: "10px", borderRadius: "2px", background: index % 7 === 6 ? C.canvas : index % 5 === 0 ? C.accent : index % 3 === 0 ? C.raised : C.border, opacity: index % 4 === 0 ? "0.9" : "0.7" }),
        ), "7", { gap: "3px" }),
        row("Heatmap legend", [t("Less", { fontSize: "8px", color: C.dim }), n("Box", "Legend low", { width: "10px", height: "8px", borderRadius: "2px", background: C.border }), n("Box", "Legend mid", { width: "10px", height: "8px", borderRadius: "2px", background: C.raised }), n("Box", "Legend high", { width: "10px", height: "8px", borderRadius: "2px", background: C.accent }), t("More", { fontSize: "8px", color: C.dim })], { gap: "4px", justifyContent: "flex-end" }),
      ], { width: "240px", gap: "9px" }),
  },
  {
    name: "Dashboard grid",
    build: () =>
      n("Stack", "Dashboard grid", { width: "340px", gap: "8px" }, [
        grid("Stat row", [statBlock("Revenue", "$12.4k", "+18%"), statBlock("Users", "1,284", "+64")], "2", { gap: "8px" }),
        n("Card", "Chart tile", { display: "flex", flexDirection: "column", gap: "6px", padding: "10px", width: "100%", background: C.surface, borderWidth: "1px", borderColor: C.border, borderRadius: "10px" }, [
          row("Tile head", [t("Revenue trend", { fontSize: "9.5px", fontWeight: "600", color: C.text }), badge("30d", { fontSize: "8px" })]),
          sparkbars(["14px", "20px", "16px", "26px", "22px", "34px", "28px", "40px", "36px", "46px"], "100%", "40px"),
        ]),
      ]),
  },
  {
    name: "Metric with delta",
    build: () =>
      n("Card", "Metric with delta", { display: "flex", flexDirection: "column", gap: "6px", width: "210px", padding: "11px", background: C.surface, borderWidth: "1px", borderColor: C.border, borderRadius: "10px" }, [
        row("Metric head", [t("Conversion", { fontSize: "9px", color: C.dim }), row("Delta", [icon("trending-up", { width: "10px", height: "10px", color: C.muted }), t("+2.4%", { fontSize: "8.5px", color: C.muted })], { gap: "3px", width: "fit-content" })]),
        h("4.8%", { fontSize: "18px" }),
        row("Metric compare", [t("vs 3.9% last month", { fontSize: "8.5px", color: C.dim }), sparkbars(["6px", "9px", "7px", "12px", "10px", "14px"], "70px", "18px")], { gap: "8px" }),
      ]),
  },
  {
    name: "Revenue card",
    build: () => chartCard("Revenue card", "Net revenue", stack("Revenue body", [
      row("Revenue value", [h("$48,210", { fontSize: "20px" }), row("Delta", [icon("trending-up", { width: "10px", height: "10px", color: C.muted }), t("18%", { fontSize: "9px", color: C.muted })], { gap: "3px", width: "fit-content" })], { gap: "8px", justifyContent: "flex-start" }),
      sparkbars(["12px", "18px", "15px", "24px", "20px", "30px", "26px", "38px", "32px", "44px", "40px", "52px"], "100%", "52px"),
      row("Revenue footer", [t("MRR $12.4k", { fontSize: "8.5px", color: C.dim }), t("ARR $148k", { fontSize: "8.5px", color: C.dim })], { gap: "10px", justifyContent: "flex-start" }),
    ], { gap: "8px" })),
  },
  {
    name: "Traffic sources card",
    build: () =>
      panel("Traffic sources", [
        row("Sources head", [t("Traffic sources", { fontSize: "10.5px", fontWeight: "600", color: C.text }), t("Sessions", { fontSize: "8.5px", color: C.dim })]),
        ...[["Direct", "42%", "62%"], ["Search", "31%", "46%"], ["Social", "18%", "27%"], ["Referral", "9%", "13%"]].map(([label, pct, width]) =>
          stack(`Source ${label}`, [row(`Source row ${label}`, [t(label, { fontSize: "9px", color: C.muted }), t(pct, { fontSize: "8.5px", color: C.dim })]), n("Box", "Source track", { width: "100%", height: "5px", borderRadius: "999px", background: C.raised }, [n("Box", "Source fill", { width, height: "100%", borderRadius: "999px", background: C.accent })])], { gap: "3px" }),
        ),
      ], { width: "260px", gap: "8px" }),
  },
  {
    name: "Recent orders card",
    build: () =>
      panel("Recent orders", [
        row("Orders head", [t("Recent orders", { fontSize: "10.5px", fontWeight: "600", color: C.text }), badge("Live", { fontSize: "8px" })]),
        ...[["#4821", "Amina Khalil", "Paid", "$128"], ["#4820", "Youssef", "Paid", "$64"], ["#4819", "Mariam", "Pending", "$212"], ["#4818", "Nour", "Refunded", "$36"]].map(([id, who, status, total]) =>
          row(`Order ${id}`, [stack("Order copy", [t(`${id} · ${who}`, { fontSize: "9px", color: C.text }), t(status, { fontSize: "8px", color: C.dim })], { gap: "1px" }), t(total, { fontSize: "9px", color: C.muted })]),
        ),
      ], { width: "280px", gap: "8px" }),
  },
  {
    name: "Usage meter card",
    build: () =>
      panel("Usage meter", [
        row("Usage head", [t("Plan usage", { fontSize: "10.5px", fontWeight: "600", color: C.text }), badge("Pro", { fontSize: "8px" })]),
        ...[["Projects", "18 / 30", "60%"], ["Agent runs", "320 / 500", "64%"], ["Storage", "6.4 / 10 GB", "64%"]].map(([label, value, pct]) =>
          stack(`Usage ${label}`, [row(`Usage row ${label}`, [t(label, { fontSize: "9px", color: C.muted }), t(value, { fontSize: "8.5px", color: C.dim })]), progress(pct)], { gap: "3px" }),
        ),
        ghostBtn("Manage plan", { fontSize: "9px", paddingX: "8px", paddingY: "4px", width: "100%" }),
      ], { width: "250px", gap: "8px" }),
  },
  {
    name: "System status card",
    build: () =>
      panel("System status", [
        row("Status head", [t("System status", { fontSize: "10.5px", fontWeight: "600", color: C.text }), row("Overall", [n("Box", "Status dot", { width: "6px", height: "6px", borderRadius: "999px", background: C.green }), t("Normal", { fontSize: "8.5px", color: C.dim })], { gap: "4px", width: "fit-content" })]),
        ...[["API", "99.98%"], ["Dashboard", "100%"], ["Exports", "99.92%"], ["Agents", "99.71%"]].map(([label, value]) =>
          row(`Service ${label}`, [row("Label", [bar("6px", C.green, "6px"), t(label, { fontSize: "9px", color: C.muted })]), t(value, { fontSize: "8.5px", color: C.dim })]),
        ),
      ], { width: "240px", gap: "8px" }),
  },
  {
    name: "Team workload card",
    build: () =>
      panel("Team workload", [
        row("Workload head", [t("Workload", { fontSize: "10.5px", fontWeight: "600", color: C.text }), t("This week", { fontSize: "8.5px", color: C.dim })]),
        ...[["Mariam", "8 tasks", "72%"], ["Youssef", "5 tasks", "45%"], ["Nour", "3 tasks", "28%"]].map(([who, count, pct]) =>
          row(`Workload ${who}`, [row("Who", [avatar(who.slice(0, 2).toUpperCase(), "18px"), stack("Who copy", [t(who, { fontSize: "9px", color: C.text }), t(count, { fontSize: "8px", color: C.dim })], { gap: "0px" })]), progress(pct, { width: "70px" })], { gap: "8px" }),
        ),
      ], { width: "250px", gap: "9px" }),
  },
];

/* ----------------------------------------------------------------- pricing */

const planCard = (name: string, price: string, features: string[], highlight = false) =>
  n("Card", name, { display: "flex", flexDirection: "column", gap: "8px", flex: "1", padding: "12px", background: highlight ? C.raised : C.surface, borderWidth: "1px", borderColor: highlight ? C.accent : C.border, borderRadius: "11px" }, [
    row("Plan head", [t(name, { fontSize: "9.5px", fontWeight: "600", color: C.text }), ...(highlight ? [badge("Popular", { background: C.accent, color: C.onAccent, borderColor: C.accent, fontSize: "7.5px" })] : [])]),
    row("Price row", [h(price, { fontSize: "18px" }), t("/mo", { fontSize: "8.5px", color: C.dim })], { gap: "3px", justifyContent: "flex-start" }),
    ...features.map((feature) => row(`Feature ${feature}`, [icon("check", { width: "10px", height: "10px", color: C.muted }), t(feature, { fontSize: "8.5px", color: C.muted, flex: "1" })], { gap: "5px", justifyContent: "flex-start" })),
    btn(highlight ? "Start Pro" : "Choose", { width: "100%", fontSize: "9.5px", paddingY: "6px", background: highlight ? C.accent : "transparent", color: highlight ? C.onAccent : C.text, borderWidth: highlight ? "0px" : "1px", borderColor: C.border }),
  ]);

const pricing = [
  { name: "Three-tier pricing", build: () => n("Row", "Three tier pricing", { gap: "8px", alignItems: "stretch", width: "380px" }, [planCard("Free", "$0", ["3 projects", "40 templates"]), planCard("Pro", "$12", ["30 projects", "300 pieces", "Agent runs"], true), planCard("Team", "$48", ["Unlimited", "5 seats"])]) },
  {
    name: "Two-tier with toggle",
    build: () =>
      n("Stack", "Two tier pricing", { gap: "9px", width: "330px" }, [
        row("Billing toggle", [t("Monthly", { fontSize: "9.5px", color: C.dim }), toggle(true), t("Yearly", { fontSize: "9.5px", color: C.text }), badge("−20%", { fontSize: "8px" })], { gap: "6px", justifyContent: "center" }),
        n("Row", "Plans", { gap: "8px", alignItems: "stretch", width: "100%" }, [planCard("Starter", "$8", ["10 projects", "100 pieces"]), planCard("Pro", "$19", ["Unlimited", "300 pieces"], true)]),
      ]),
  },
  {
    name: "Single plan card",
    build: () => n("Stack", "Single plan", { width: "260px" }, [planCard("Studio Pro", "$12", ["Unlimited projects", "All 300 pieces", "Agent runs", "Code export"], true)]),
  },
  {
    name: "Plan with feature list",
    build: () =>
      panel("Plan features", [
        row("Plan head", [stack("Plan copy", [t("Pro", { fontSize: "10.5px", fontWeight: "600", color: C.text }), t("For people who ship", { fontSize: "8.5px", color: C.dim })], { gap: "1px" }), h("$12", { fontSize: "18px" })]),
        divider(),
        caption("Included"),
        ...[["Unlimited projects", true], ["300 pieces", true], ["Agent access", true], ["Priority support", false]].map(([feature, on]) =>
          row(`Included ${feature}`, [icon(on ? "check" : "minus", { width: "10px", height: "10px", color: on ? C.text : C.dim }), t(String(feature), { fontSize: "9px", color: on ? C.muted : C.dim, flex: "1" })], { gap: "6px", justifyContent: "flex-start" }),
        ),
        btn("Choose Pro", { width: "100%", fontSize: "9.5px", paddingY: "6px" }),
      ], { width: "260px", gap: "8px" }),
  },
  {
    name: "Pricing comparison row",
    build: () =>
      n("Row", "Pricing comparison", { gap: "0px", alignItems: "stretch", width: "340px", background: C.surface, borderWidth: "1px", borderColor: C.border, borderRadius: "10px", overflow: "hidden" }, [
        stack("Feature column", [t("Feature", { fontSize: "8.5px", color: C.dim, fontWeight: "600" }), ...[["Projects", true], ["Pieces", true], ["Agents", true]].map(([label]) => t(String(label), { fontSize: "9px", color: C.muted }))], { flex: "1", gap: "8px", padding: "10px" }),
        stack("Free column", [t("Free", { fontSize: "8.5px", color: C.dim, fontWeight: "600" }), t("3", { fontSize: "9px", color: C.muted }), t("48", { fontSize: "9px", color: C.muted }), t("—", { fontSize: "9px", color: C.dim })], { width: "60px", flex: "none", gap: "8px", padding: "10px", alignItems: "center", borderLeftWidth: "1px", borderColor: C.line }),
        stack("Pro column", [t("Pro", { fontSize: "8.5px", color: C.text, fontWeight: "600" }), t("∞", { fontSize: "9px", color: C.text }), t("300", { fontSize: "9px", color: C.text }), t("✓", { fontSize: "9px", color: C.text })], { width: "60px", flex: "none", gap: "8px", padding: "10px", alignItems: "center", background: C.raised, borderLeftWidth: "1px", borderColor: C.line }),
      ]),
  },
  {
    name: "Usage-based card",
    build: () =>
      panel("Usage pricing", [
        row("Usage head", [t("Pay as you go", { fontSize: "10.5px", fontWeight: "600", color: C.text }), badge("Metered", { fontSize: "8px" })]),
        row("Usage price", [h("$0.02", { fontSize: "17px" }), t("per agent run", { fontSize: "8.5px", color: C.dim })], { gap: "4px", justifyContent: "flex-start" }),
        divider(),
        ...[["This month", "320 runs"], ["Estimated", "$6.40"], ["Billing cap", "$20.00"]].map(([key, value]) =>
          row(`Usage ${key}`, [t(key, { fontSize: "9px", color: C.dim }), t(value, { fontSize: "9px", color: C.text })]),
        ),
        ghostBtn("Set a cap", { fontSize: "9px", paddingX: "8px", paddingY: "4px", width: "100%" }),
      ], { width: "250px", gap: "8px" }),
  },
  {
    name: "Enterprise banner",
    build: () =>
      n("Row", "Enterprise banner", { gap: "10px", alignItems: "center", justifyContent: "space-between", width: "340px", padding: "12px", background: C.raised, borderWidth: "1px", borderColor: C.border, borderRadius: "10px" }, [
        stack("Enterprise copy", [t("Enterprise", { fontSize: "10.5px", fontWeight: "600", color: C.text }), t("SSO, audit logs, a private library.", { fontSize: "8.5px", color: C.dim })], { gap: "1px" }),
        row("Enterprise actions", [ghostBtn("Talk to us", { fontSize: "9px", paddingX: "8px", paddingY: "4px" }), btn("Contact sales", { fontSize: "9px", paddingX: "9px", paddingY: "4px" })], { gap: "6px", width: "fit-content" }),
      ]),
  },
  {
    name: "Pricing table with badge",
    build: () =>
      tableShell("Pricing table", [
        tableRow("Header", [th("Plan"), th("Monthly", "70px", "right"), th("Yearly", "70px", "right")], true),
        tableRow("Row free", [row("Plan name", [td("Free", "auto", "left", { color: C.text })]), td("$0", "70px", "right"), td("$0", "70px", "right")]),
        tableRow("Row pro", [row("Plan name", [td("Pro", "auto", "left", { color: C.text }), badge("Popular", { fontSize: "7.5px" })]), td("$12", "70px", "right", { color: C.text }), td("$115", "70px", "right", { color: C.text })]),
        tableRow("Row team", [row("Plan name", [td("Team", "auto", "left", { color: C.text })]), td("$48", "70px", "right"), td("$460", "70px", "right")]),
      ], { width: "320px" }),
  },
  {
    name: "Add-on card",
    build: () =>
      panel("Add-on card", [
        row("Addon head", [row("Label", [icon("sparkles", { width: "12px", height: "12px", color: C.muted }), t("Extra agent runs", { fontSize: "10px", fontWeight: "600", color: C.text })]), t("$4", { fontSize: "11px", fontWeight: "600", color: C.text })]),
        t("Adds 200 runs a month to any plan.", { fontSize: "8.5px", color: C.dim }),
        row("Addon action", [toggle(false), t("Off", { fontSize: "8.5px", color: C.dim })], { gap: "6px", justifyContent: "flex-start" }),
      ], { width: "240px", gap: "7px" }),
  },
  {
    name: "Pricing FAQ",
    build: () =>
      panel("Pricing FAQ", [
        t("Questions", { fontSize: "10.5px", fontWeight: "600", color: C.text }),
        ...[["Can I change plan later?", true], ["Do unused runs roll over?", false], ["Is there a student price?", false]].map(([question, open]) =>
          stack(`FAQ ${question}`, [
            row("Question", [t(String(question), { fontSize: "9px", color: C.text, flex: "1" }), icon(open ? "minus" : "plus", { width: "10px", height: "10px", color: C.dim })]),
            ...(open ? [t("Yes — upgrade or downgrade at any time; the difference is prorated.", { fontSize: "8.5px", color: C.dim })] : []),
            divider({ marginTop: "6px" }),
          ], { gap: "4px" }),
        ),
      ], { width: "290px", gap: "8px" }),
  },
];

export const tablesKind = { id: "tables", name: "Tables and lists", blurb: "Data tables, lists, invoices, leaderboards and menus.", variants: variants("tables", tables) };
export const dashboardsKind = { id: "dashboards", name: "Dashboards", blurb: "Stats, charts, funnels, meters and dashboard grids.", variants: variants("dashboards", dashboards) };
export const pricingKind = { id: "pricing", name: "Pricing", blurb: "Plan cards, comparisons, usage pricing and FAQs.", variants: variants("pricing", pricing) };
