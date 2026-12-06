import type { ForgeNode } from "../types";
import {
  C,
  avatar,
  avatarStack,
  badge,
  bar,
  btn,
  caption,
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
  navRow,
  panel,
  progress,
  row,
  stack,
  t,
  variants,
} from "./primitives";

/**
 * The chrome above and around content: page headers, toolbars, tab strips and search.
 *
 * These are the pieces that make a page read as an application rather than a poster. Each one
 * keeps its own container so it can be dropped at the top of a screen and filled in place.
 */

const titleBlock = (title: string, sub: string) =>
  stack("Title", [
    h(title, { fontSize: "14px", fontWeight: "600" }),
    t(sub, { fontSize: "9px", color: C.dim }),
  ], { gap: "1px" });

const headerShell = (name: string, children: ForgeNode[], style = {}) =>
  n(
    "Row",
    name,
    {
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      gap: "10px",
      width: "340px",
      paddingX: "14px",
      paddingY: "10px",
      background: C.surface,
      borderWidth: "1px",
      borderColor: C.border,
      borderRadius: "12px",
      ...style,
    },
    children,
  );

const headers = [
  {
    name: "Page header",
    build: () => headerShell("Page header", [titleBlock("Projects", "8 in this workspace"), row("Actions", [ghostBtn("Import", { fontSize: "10px", paddingX: "9px", paddingY: "5px" }), btn("New project", { fontSize: "10px", paddingX: "10px", paddingY: "5px" })], { gap: "6px", width: "fit-content" })]),
  },
  {
    name: "App header with search",
    build: () =>
      headerShell("App header", [
        row("Brand", [
          n("Box", "Brand mark", { display: "flex", alignItems: "center", justifyContent: "center", width: "22px", height: "22px", borderRadius: "7px", background: C.accent }, [t("S", { fontSize: "10px", fontWeight: "700", color: C.onAccent })]),
          t("SDEX", { fontSize: "10.5px", fontWeight: "600", color: C.text }),
        ], { gap: "7px", justifyContent: "flex-start", width: "fit-content" }),
        row("Search", [icon("search", { width: "11px", height: "11px", color: C.dim }), t("Search everything", { fontSize: "9.5px", color: C.dim, flex: "1" }), kbd("⌘K")], { gap: "6px", width: "150px", paddingX: "8px", paddingY: "5px", borderRadius: "7px", borderWidth: "1px", borderColor: C.border, background: C.canvas }),
        row("Account", [iconBtn("bell", { width: "22px", height: "22px", background: "transparent", borderWidth: "0px" }), avatar("HA", "22px")], { gap: "6px", width: "fit-content" }),
      ]),
  },
  {
    name: "Breadcrumb header",
    build: () =>
      headerShell("Breadcrumb header", [
        stack("Crumbs", [
          row("Breadcrumb", [t("Projects", { fontSize: "9px", color: C.dim }), icon("chevron-right", { width: "9px", height: "9px", color: C.border }), t("SaaS Dashboard", { fontSize: "9px", color: C.dim }), icon("chevron-right", { width: "9px", height: "9px", color: C.border }), t("Pricing", { fontSize: "9px", color: C.text })], { gap: "5px", justifyContent: "flex-start", width: "fit-content" }),
          h("Pricing", { fontSize: "13px" }),
        ], { gap: "3px" }),
        row("Actions", [iconBtn("share", { width: "22px", height: "22px" }), btn("Publish", { fontSize: "10px", paddingX: "10px", paddingY: "5px" })], { gap: "6px", width: "fit-content" }),
      ]),
  },
  {
    name: "Header with tabs",
    build: () =>
      n("Stack", "Header with tabs", { width: "340px", gap: "0px", background: C.surface, borderWidth: "1px", borderColor: C.border, borderRadius: "12px", overflow: "hidden" }, [
        row("Header row", [titleBlock("Settings", "Workspace and account"), ghostBtn("Save", { fontSize: "10px", paddingX: "9px", paddingY: "5px" })], { gap: "10px", paddingX: "14px", paddingY: "10px" }),
        row("Tab strip", ["General", "Members", "Billing", "Integrations"].map((label, index) =>
          t(label, { fontSize: "9.5px", color: index === 0 ? C.text : C.dim, fontWeight: index === 0 ? "600" : "500", paddingBottom: "7px", borderBottomWidth: "2px", borderColor: index === 0 ? C.accent : "transparent" }),
        ), { gap: "16px", justifyContent: "flex-start", paddingX: "14px", borderTopWidth: "1px", borderColor: C.line }),
      ]),
  },
  {
    name: "Header with avatar menu",
    build: () =>
      headerShell("Account header", [titleBlock("Account", "Personal workspace"), n("Row", "Account chip", { gap: "7px", alignItems: "center", paddingX: "8px", paddingY: "5px", borderRadius: "999px", borderWidth: "1px", borderColor: C.border, width: "fit-content" }, [avatar("HA", "18px"), t("Hassan", { fontSize: "9.5px", color: C.text }), icon("chevron-down", { width: "9px", height: "9px", color: C.dim })])]),
  },
  {
    name: "Header with filters",
    build: () =>
      n("Stack", "Filter header", { width: "340px", gap: "9px", background: C.surface, borderWidth: "1px", borderColor: C.border, borderRadius: "12px" }, [
        row("Header row", [titleBlock("Orders", "142 results"), row("Actions", [ghostBtn("Export", { fontSize: "10px", paddingX: "9px", paddingY: "5px" }), btn("New order", { fontSize: "10px", paddingX: "10px", paddingY: "5px" })], { gap: "6px", width: "fit-content" })], { paddingX: "14px", paddingY: "10px" }),
        row("Filter row", [chip("All", true), chip("Paid"), chip("Pending"), chip("Refunded"), row("Filter tools", [icon("sliders", { width: "12px", height: "12px", color: C.dim }), icon("arrow-down", { width: "12px", height: "12px", color: C.dim })], { gap: "8px", width: "fit-content" })], { gap: "5px", justifyContent: "flex-start", paddingX: "14px", paddingBottom: "10px" }),
      ]),
  },
  {
    name: "Sticky header",
    build: () =>
      n("Stack", "Sticky header", { width: "340px", gap: "0px", background: C.surface, borderWidth: "1px", borderColor: C.border, borderRadius: "12px", overflow: "hidden" }, [
        row("Sticky row", [
          row("Title with status", [h("Deploys", { fontSize: "12px" }), badge("Live", { background: C.accent, color: C.onAccent, borderColor: C.accent, fontSize: "8px" })], { gap: "7px", justifyContent: "flex-start", width: "fit-content" }),
          row("Actions", [icon("refresh", { width: "12px", height: "12px", color: C.dim }), icon("more-horizontal", { width: "12px", height: "12px", color: C.dim })], { gap: "9px", width: "fit-content" }),
        ], { paddingX: "14px", paddingY: "10px", borderBottomWidth: "1px", borderColor: C.line }),
        stack("Content preview", [n("Box", "Faded content", { width: "100%", height: "46px", borderRadius: "8px", background: C.canvas, opacity: "0.6" })], { padding: "14px" }),
      ]),
  },
  {
    name: "Section header",
    build: () =>
      row("Section header", [stack("Title", [h("Recent activity", { fontSize: "12px" }), t("Everything that changed this week", { fontSize: "9px", color: C.dim })], { gap: "1px" }), row("Link", [t("View all", { fontSize: "9.5px", color: C.muted }), icon("arrow-right", { width: "10px", height: "10px", color: C.muted })], { gap: "4px", width: "fit-content" })], { gap: "10px", width: "340px", paddingY: "6px" }),
  },
  {
    name: "Header with back button",
    build: () =>
      headerShell("Back header", [
        row("Back and title", [iconBtn("arrow-left", { width: "24px", height: "24px" }), titleBlock("Project settings", "SaaS Dashboard")], { gap: "9px", justifyContent: "flex-start", width: "fit-content" }),
        ghostBtn("Done", { fontSize: "10px", paddingX: "10px", paddingY: "5px" }),
      ]),
  },
  {
    name: "Header with steps",
    build: () =>
      n("Stack", "Step header", { width: "340px", gap: "9px", padding: "14px", background: C.surface, borderWidth: "1px", borderColor: C.border, borderRadius: "12px" }, [
        row("Step title", [titleBlock("Create project", "Step 2 of 3"), t("Cancel", { fontSize: "9.5px", color: C.dim })]),
        row("Steps", ["Template", "Details", "Publish"].map((label, index) =>
          row(`Step ${index + 1}`, [
            n("Box", `Step dot ${index + 1}`, { display: "flex", alignItems: "center", justifyContent: "center", width: "16px", height: "16px", borderRadius: "999px", background: index <= 1 ? C.accent : C.raised, borderWidth: index <= 1 ? "0px" : "1px", borderColor: C.border }, [index === 0 ? icon("check", { width: "8px", height: "8px", color: C.onAccent }) : t(String(index + 1), { fontSize: "8px", color: index === 1 ? C.onAccent : C.dim })]),
            t(label, { fontSize: "9px", color: index <= 1 ? C.text : C.dim }),
          ], { gap: "5px", justifyContent: "flex-start", width: "fit-content" }),
        ), { gap: "6px", justifyContent: "flex-start" }),
      ]),
  },
  {
    name: "Header with segmented control",
    build: () =>
      headerShell("Segmented header", [titleBlock("Analytics", "Last 30 days"), n("Row", "Segments", { gap: "0px", alignItems: "center", padding: "2px", borderRadius: "8px", borderWidth: "1px", borderColor: C.border, background: C.canvas, width: "fit-content" }, ["Day", "Week", "Month"].map((label, index) =>
        n("Box", `Segment ${label}`, { display: "flex", alignItems: "center", justifyContent: "center", paddingX: "9px", paddingY: "4px", borderRadius: "6px", background: index === 1 ? C.accent : "transparent" }, [t(label, { fontSize: "9px", color: index === 1 ? C.onAccent : C.dim, fontWeight: index === 1 ? "600" : "500" })]),
      ))]),
  },
  {
    name: "Header with command search",
    build: () =>
      n("Row", "Command header", { gap: "10px", alignItems: "center", width: "340px", paddingX: "12px", paddingY: "9px", background: C.surface, borderWidth: "1px", borderColor: C.border, borderRadius: "12px" }, [
        icon("search", { width: "13px", height: "13px", color: C.muted }),
        t("Search projects, templates, people", { fontSize: "10px", color: C.dim, flex: "1" }),
        row("Hints", [kbd("⌘"), kbd("K")], { gap: "3px", width: "fit-content" }),
        divider({ width: "1px", height: "16px" }),
        avatarStack(["MA", "YH"], "20px"),
      ]),
  },
  {
    name: "Mobile header",
    build: () =>
      n("Row", "Mobile header", { gap: "10px", alignItems: "center", justifyContent: "space-between", width: "260px", paddingX: "12px", paddingY: "9px", background: C.surface, borderWidth: "1px", borderColor: C.border, borderRadius: "12px" }, [
        icon("menu", { width: "14px", height: "14px", color: C.muted }),
        t("Projects", { fontSize: "11px", fontWeight: "600", color: C.text }),
        icon("user", { width: "14px", height: "14px", color: C.muted }),
      ]),
  },
  {
    name: "Header with status",
    build: () =>
      headerShell("Status header", [
        row("Title and status", [h("API", { fontSize: "12px" }), row("Status", [n("Box", "Status dot", { width: "6px", height: "6px", borderRadius: "999px", background: C.green }), t("All systems normal", { fontSize: "9px", color: C.dim })], { gap: "5px", width: "fit-content" })], { gap: "8px", justifyContent: "flex-start", width: "fit-content" }),
        row("Meta", [t("99.98% uptime", { fontSize: "9px", color: C.dim }), ghostBtn("Status page", { fontSize: "9.5px", paddingX: "8px", paddingY: "4px" })], { gap: "8px", width: "fit-content" }),
      ]),
  },
];

/* ---------------------------------------------------------------- toolbars */

const toolbarShell = (name: string, children: ForgeNode[], style = {}) =>
  n(
    "Row",
    name,
    {
      display: "flex",
      alignItems: "center",
      gap: "6px",
      width: "fit-content",
      paddingX: "8px",
      paddingY: "6px",
      background: C.surface,
      borderWidth: "1px",
      borderColor: C.border,
      borderRadius: "9px",
      ...style,
    },
    children,
  );

const toolGroup = (name: string, icons: string[]) =>
  row(name, icons.map((name) => iconBtn(name, { width: "22px", height: "22px", background: "transparent", borderWidth: "0px" })), { gap: "2px", width: "fit-content" });

const vDivider = () => divider({ width: "1px", height: "16px", background: C.border });

const toolbars = [
  {
    name: "Editor toolbar",
    build: () => toolbarShell("Editor toolbar", [toolGroup("History", ["rotate", "refresh"]), vDivider(), toolGroup("Tools", ["mouse-pointer", "pen", "type", "box"]), vDivider(), toolGroup("Arrange", ["grid", "layers"]), vDivider(), row("Zoom", [t("100%", { fontSize: "9.5px", color: C.muted }), icon("chevron-down", { width: "9px", height: "9px", color: C.dim })], { gap: "4px", width: "fit-content" })]),
  },
  {
    name: "Text format toolbar",
    build: () => toolbarShell("Text toolbar", [row("Style", [t("Inter", { fontSize: "9.5px", color: C.text }), icon("chevron-down", { width: "9px", height: "9px", color: C.dim })], { gap: "4px", width: "fit-content" }), vDivider(), row("Weight", [t("B", { fontSize: "10px", fontWeight: "700", color: C.text }), t("I", { fontSize: "10px", color: C.muted }), t("U", { fontSize: "10px", color: C.muted })], { gap: "8px", width: "fit-content" }), vDivider(), toolGroup("Align", ["arrow-left", "minus", "arrow-right"])]),
  },
  {
    name: "Table toolbar",
    build: () => toolbarShell("Table toolbar", [row("Selection", [icon("list", { width: "11px", height: "11px", color: C.dim }), t("3 selected", { fontSize: "9.5px", color: C.text }), icon("chevron-down", { width: "9px", height: "9px", color: C.dim })], { gap: "5px", width: "fit-content" }), vDivider(), toolGroup("Row actions", ["pen", "copy", "trash"]), vDivider(), toolGroup("Export", ["download", "printer"])]),
  },
  {
    name: "Media toolbar",
    build: () => toolbarShell("Media toolbar", [toolGroup("Media", ["upload", "image", "video", "music"]), vDivider(), row("Layout", [icon("grid", { width: "11px", height: "11px", color: C.text }), icon("list", { width: "11px", height: "11px", color: C.dim })], { gap: "7px", width: "fit-content" }), vDivider(), ghostBtn("Replace", { fontSize: "9.5px", paddingX: "8px", paddingY: "4px" })]),
  },
  {
    name: "Bulk actions bar",
    build: () =>
      n("Row", "Bulk actions bar", { gap: "8px", alignItems: "center", justifyContent: "space-between", width: "340px", paddingX: "12px", paddingY: "8px", background: C.accent, borderRadius: "9px" }, [
        row("Count", [t("4 selected", { fontSize: "10px", fontWeight: "600", color: C.onAccent }), t("Clear", { fontSize: "9px", color: C.onAccent })]),
        row("Actions", [icon("download", { width: "12px", height: "12px", color: C.onAccent }), icon("copy", { width: "12px", height: "12px", color: C.onAccent }), icon("trash", { width: "12px", height: "12px", color: C.onAccent })], { gap: "10px", width: "fit-content" }),
      ]),
  },
  {
    name: "Floating toolbar",
    build: () => toolbarShell("Floating toolbar", [toolGroup("Inline", ["type", "image", "link"]), vDivider(), toolGroup("More", ["sparkles", "more-horizontal"])], { background: C.raised, boxShadow: "0 18px 44px -16px rgba(0,0,0,0.60)", borderRadius: "999px", paddingX: "10px" }),
  },
  {
    name: "Toolbar with groups",
    build: () => toolbarShell("Grouped toolbar", [n("Row", "Group one", { gap: "3px", alignItems: "center", paddingX: "5px", paddingY: "3px", borderRadius: "6px", background: C.canvas, width: "fit-content" }, [icon("plus", { width: "11px", height: "11px", color: C.muted }), t("Insert", { fontSize: "9.5px", color: C.text })]), n("Row", "Group two", { gap: "3px", alignItems: "center", paddingX: "5px", paddingY: "3px", borderRadius: "6px", background: C.canvas, width: "fit-content" }, [icon("layers", { width: "11px", height: "11px", color: C.muted }), t("Layer", { fontSize: "9.5px", color: C.text })]), n("Row", "Group three", { gap: "3px", alignItems: "center", paddingX: "5px", paddingY: "3px", borderRadius: "6px", background: C.canvas, width: "fit-content" }, [icon("share", { width: "11px", height: "11px", color: C.muted }), t("Share", { fontSize: "9.5px", color: C.text })])]),
  },
  {
    name: "Toolbar with dropdown",
    build: () => toolbarShell("Dropdown toolbar", [row("Page picker", [t("Home", { fontSize: "9.5px", color: C.text }), icon("chevron-down", { width: "9px", height: "9px", color: C.dim })], { gap: "5px", paddingX: "7px", paddingY: "4px", borderRadius: "6px", borderWidth: "1px", borderColor: C.border, width: "fit-content" }), vDivider(), toolGroup("Device", ["maximize", "minimize"]), vDivider(), btn("Preview", { fontSize: "9.5px", paddingX: "9px", paddingY: "4px" })]),
  },
  {
    name: "Toolbar with view switch",
    build: () => toolbarShell("View toolbar", [row("Views", [icon("list", { width: "11px", height: "11px", color: C.text }), icon("grid", { width: "11px", height: "11px", color: C.dim }), icon("chart", { width: "11px", height: "11px", color: C.dim })], { gap: "9px", width: "fit-content" }), vDivider(), row("Sort", [t("Sort: newest", { fontSize: "9.5px", color: C.muted }), icon("chevron-down", { width: "9px", height: "9px", color: C.dim })], { gap: "4px", width: "fit-content" })]),
  },
  {
    name: "Zoom toolbar",
    build: () => toolbarShell("Zoom toolbar", [iconBtn("minus", { width: "20px", height: "20px", background: "transparent", borderWidth: "0px" }), t("100%", { fontSize: "9.5px", color: C.text }), iconBtn("plus", { width: "20px", height: "20px", background: "transparent", borderWidth: "0px" }), vDivider(), iconBtn("maximize", { width: "20px", height: "20px", background: "transparent", borderWidth: "0px" })]),
  },
  {
    name: "Comment toolbar",
    build: () => toolbarShell("Comment toolbar", [row("Comment tools", [icon("message", { width: "11px", height: "11px", color: C.text }), t("Comment", { fontSize: "9.5px", color: C.text })], { gap: "5px", width: "fit-content" }), vDivider(), row("Resolve", [icon("check-circle", { width: "11px", height: "11px", color: C.muted }), t("Resolve", { fontSize: "9.5px", color: C.muted })], { gap: "5px", width: "fit-content" }), vDivider(), avatarStack(["MA", "YH"], "18px")]),
  },
  {
    name: "Split toolbar",
    build: () =>
      n("Row", "Split toolbar", { gap: "10px", alignItems: "center", justifyContent: "space-between", width: "340px", paddingX: "12px", paddingY: "7px", background: C.surface, borderWidth: "1px", borderColor: C.border, borderRadius: "9px" }, [
        row("Left tools", [icon("menu", { width: "12px", height: "12px", color: C.muted }), t("File", { fontSize: "9.5px", color: C.text }), t("Edit", { fontSize: "9.5px", color: C.muted }), t("View", { fontSize: "9.5px", color: C.muted })], { gap: "10px", justifyContent: "flex-start", width: "fit-content" }),
        row("Right tools", [t("Saved", { fontSize: "9px", color: C.dim }), btn("Share", { fontSize: "9.5px", paddingX: "9px", paddingY: "4px" })], { gap: "8px", width: "fit-content" }),
      ]),
  },
];

/* -------------------------------------------------------------------- tabs */

const tabStrip = (labels: string[], activeIndex = 0, style = {}) =>
  row("Tabs", labels.map((label, index) =>
    t(label, { fontSize: "9.5px", color: index === activeIndex ? C.text : C.dim, fontWeight: index === activeIndex ? "600" : "500", paddingBottom: "7px", borderBottomWidth: "2px", borderColor: index === activeIndex ? C.accent : "transparent" }),
  ), { gap: "16px", justifyContent: "flex-start", width: "100%", borderBottomWidth: "1px", borderColor: C.line, ...style });

const tabs = [
  { name: "Underline tabs", build: () => n("Stack", "Underline tabs", { width: "340px", gap: "10px" }, [tabStrip(["Overview", "Activity", "Settings"]), t("Panel content goes here.", { fontSize: "9.5px", color: C.dim })]) },
  {
    name: "Pill tabs",
    build: () => n("Stack", "Pill tabs", { width: "340px", gap: "10px" }, [row("Pills", ["All", "Published", "Drafts"].map((label, index) => n("Box", `Pill ${label}`, { display: "flex", alignItems: "center", paddingX: "10px", paddingY: "5px", borderRadius: "999px", background: index === 0 ? C.accent : C.surface, borderWidth: index === 0 ? "0px" : "1px", borderColor: C.border }, [t(label, { fontSize: "9.5px", color: index === 0 ? C.onAccent : C.muted, fontWeight: index === 0 ? "600" : "500" })])), { gap: "6px", justifyContent: "flex-start" })]),
  },
  {
    name: "Segmented control",
    build: () => n("Row", "Segmented control", { gap: "0px", alignItems: "center", padding: "3px", borderRadius: "9px", background: C.canvas, borderWidth: "1px", borderColor: C.border, width: "fit-content" }, ["Day", "Week", "Month", "Year"].map((label, index) =>
      n("Box", `Segment ${label}`, { display: "flex", alignItems: "center", justifyContent: "center", paddingX: "12px", paddingY: "5px", borderRadius: "7px", background: index === 1 ? C.accent : "transparent" }, [t(label, { fontSize: "9.5px", color: index === 1 ? C.onAccent : C.dim, fontWeight: index === 1 ? "600" : "500" })]),
    )),
  },
  {
    name: "Vertical tabs",
    build: () =>
      n("Row", "Vertical tabs", { gap: "0px", alignItems: "stretch", width: "300px", minHeight: "140px", background: C.surface, borderWidth: "1px", borderColor: C.border, borderRadius: "10px", overflow: "hidden" }, [
        stack("Tab list", ["Profile", "Security", "Billing"].map((label, index) => n("Row", `Tab ${label}`, { gap: "6px", alignItems: "center", paddingX: "10px", paddingY: "8px", background: index === 0 ? C.raised : "transparent", borderLeftWidth: index === 0 ? "2px" : "0px", borderColor: C.accent, width: "100%" }, [t(label, { fontSize: "9.5px", color: index === 0 ? C.text : C.dim, fontWeight: index === 0 ? "600" : "500" })])), { width: "110px", flex: "none", gap: "0px", borderRightWidth: "1px", borderColor: C.line }),
        stack("Tab panel", [t("Profile", { fontSize: "10px", fontWeight: "600", color: C.text }), t("Name, photo and contact details.", { fontSize: "9px", color: C.dim })], { flex: "1", padding: "12px", gap: "4px" }),
      ]),
  },
  { name: "Tabs with counts", build: () => tabStrip(["All 142", "Open 24", "Closed 118"], 0) },
  {
    name: "Tabs with icons",
    build: () =>
      row("Icon tabs", ["grid", "list", "chart", "clock"].map((name, index) =>
        n("Row", `Tab ${name}`, { gap: "5px", alignItems: "center", paddingBottom: "7px", borderBottomWidth: "2px", borderColor: index === 0 ? C.accent : "transparent", width: "fit-content" }, [icon(name, { width: "11px", height: "11px", color: index === 0 ? C.text : C.dim }), t(["Board", "List", "Reports", "History"][index], { fontSize: "9.5px", color: index === 0 ? C.text : C.dim })]),
      ), { gap: "16px", justifyContent: "flex-start", width: "fit-content", borderBottomWidth: "1px", borderColor: C.line }),
  },
  {
    name: "Closable tabs",
    build: () =>
      row("Closable tabs", ["Home", "Pricing", "Chat"].map((label, index) =>
        n("Row", `Tab ${label}`, { gap: "7px", alignItems: "center", paddingX: "9px", paddingY: "6px", borderRadius: "7px 7px 0px 0px", background: index === 0 ? C.surface : "transparent", borderTopWidth: index === 0 ? "1px" : "0px", borderColor: C.border, width: "fit-content" }, [t(label, { fontSize: "9.5px", color: index === 0 ? C.text : C.dim }), icon("close", { width: "9px", height: "9px", color: C.dim })]),
      ), { gap: "2px", justifyContent: "flex-start", width: "100%", borderBottomWidth: "1px", borderColor: C.line }),
  },
  {
    name: "Tabs with overflow",
    build: () =>
      row("Overflow tabs", [
        t("Overview", { fontSize: "9.5px", color: C.text, fontWeight: "600", paddingBottom: "7px", borderBottomWidth: "2px", borderColor: C.accent }),
        t("Members", { fontSize: "9.5px", color: C.dim, paddingBottom: "7px" }),
        t("Billing", { fontSize: "9.5px", color: C.dim, paddingBottom: "7px" }),
        row("More", [t("More", { fontSize: "9.5px", color: C.dim }), icon("chevron-down", { width: "9px", height: "9px", color: C.dim })], { gap: "3px", width: "fit-content", paddingBottom: "7px" }),
      ], { gap: "16px", justifyContent: "flex-start", width: "100%", borderBottomWidth: "1px", borderColor: C.line }),
  },
  {
    name: "Card tabs",
    build: () =>
      n("Row", "Card tabs", { gap: "0px", alignItems: "center", padding: "3px", borderRadius: "10px", background: C.canvas, borderWidth: "1px", borderColor: C.border, width: "fit-content" }, ["Overview", "Billing", "Team"].map((label, index) =>
        n("Row", `Card tab ${label}`, { gap: "5px", alignItems: "center", paddingX: "11px", paddingY: "6px", borderRadius: "7px", background: index === 0 ? C.surface : "transparent", borderWidth: index === 0 ? "1px" : "0px", borderColor: C.border, width: "fit-content" }, [index === 0 ? icon("home", { width: "10px", height: "10px", color: C.muted }) : icon("file", { width: "10px", height: "10px", color: C.dim }), t(label, { fontSize: "9.5px", color: index === 0 ? C.text : C.dim })]),
      )),
  },
  { name: "Sub navigation", build: () => n("Stack", "Sub navigation", { width: "340px", gap: "8px" }, [row("Breadcrumb tabs", [t("All projects", { fontSize: "9px", color: C.dim }), icon("chevron-right", { width: "9px", height: "9px", color: C.border }), t("SaaS Dashboard", { fontSize: "9px", color: C.text })], { gap: "5px", justifyContent: "flex-start", width: "fit-content" }), tabStrip(["Pages", "Assets", "Settings", "Deploys"], 0)]) },
];

/* ------------------------------------------------------------------ search */

const searchField = (placeholder: string, width = "300px", style = {}) =>
  n("Row", "Search field", { gap: "7px", alignItems: "center", width, paddingX: "10px", paddingY: "8px", background: C.surface, borderWidth: "1px", borderColor: C.border, borderRadius: "9px", ...style }, [
    icon("search", { width: "12px", height: "12px", color: C.dim }),
    t(placeholder, { fontSize: "10px", color: C.dim, flex: "1" }),
    kbd("⌘K"),
  ]);

const resultRow = (name: string, sub: string, iconName = "file") =>
  listRow(name, name, sub, { iconName, trailing: [kbd("↵")] });

const search = [
  { name: "Search field", build: () => searchField("Search projects") },
  {
    name: "Command palette",
    build: () =>
      panel("Command palette", [
        row("Palette search", [icon("search", { width: "12px", height: "12px", color: C.muted }), t("Type a command or search", { fontSize: "10px", color: C.dim, flex: "1" }), kbd("esc")], { gap: "8px", paddingBottom: "9px", borderBottomWidth: "1px", borderColor: C.line }),
        stack("Palette groups", [
          caption("Actions"),
          resultRow("New project", "Create from a template", "plus"),
          resultRow("Invite member", "Send an invite link", "user-plus"),
          caption("Recent"),
          resultRow("SaaS Dashboard", "Project · edited 2h ago", "folder"),
        ], { gap: "2px" }),
        divider(),
        row("Palette footer", [t("↑↓ to move", { fontSize: "8.5px", color: C.dim }), t("↵ to open", { fontSize: "8.5px", color: C.dim })], { gap: "10px", justifyContent: "flex-start" }),
      ], { width: "330px", padding: "10px", gap: "8px", boxShadow: "0 24px 60px rgba(0,0,0,0.55)" }),
  },
  {
    name: "Search results",
    build: () =>
      panel("Search results", [
        searchField("pricing", "100%", { background: C.canvas }),
        row("Result count", [t("12 results for “pricing”", { fontSize: "9px", color: C.dim }), t("Sorted by relevance", { fontSize: "9px", color: C.dim })]),
        stack("Results", [resultRow("Pricing section", "SaaS Dashboard · section"), resultRow("Pricing card", "Library · element", "layers"), resultRow("Pricing page", "Cafe landing · page")], { gap: "2px" }),
      ]),
  },
  {
    name: "Search with filters",
    build: () =>
      panel("Filtered search", [
        searchField("deploy", "100%"),
        row("Scope chips", [chip("Projects", true), chip("Templates"), chip("People"), chip("Files")], { gap: "5px", justifyContent: "flex-start", flexWrap: "wrap" }),
        divider(),
        stack("Filtered results", [resultRow("Deploy log", "Project · 12 Nov", "server"), resultRow("Deploy settings", "Project · 9 Nov", "settings")], { gap: "2px" }),
      ]),
  },
  {
    name: "Global search panel",
    build: () =>
      panel("Global search", [
        row("Search header", [t("Search", { fontSize: "10.5px", fontWeight: "600", color: C.text }), icon("close", { width: "11px", height: "11px", color: C.dim })]),
        input("Search everything", { paddingY: "7px", fontSize: "10px" }),
        stack("Groups", [caption("Projects"), resultRow("SaaS Dashboard", "Edited 2h ago", "folder"), caption("People"), resultRow("Mariam Adel", "Editor", "user")], { gap: "2px" }),
        row("Footer", [t("Search across 8 projects", { fontSize: "8.5px", color: C.dim }), kbd("⌘K")], { gap: "8px" }),
      ]),
  },
  {
    name: "Search suggestions",
    build: () =>
      panel("Search suggestions", [
        searchField("pr", "100%", { borderColor: C.accent }),
        stack("Suggestions", [resultRow("Pricing", "Section · SaaS Dashboard", "hash"), resultRow("Pricing card", "Element", "layers"), resultRow("Preview", "Action", "eye")], { gap: "1px" }),
        t("Press ↵ to open the first result", { fontSize: "8.5px", color: C.dim }),
      ]),
  },
  {
    name: "Search, no results",
    build: () =>
      panel("Empty search", [
        searchField("zzzz", "100%"),
        stack("No results", [
          icon("search", { width: "18px", height: "18px", color: C.border }),
          t("Nothing matches “zzzz”", { fontSize: "10px", fontWeight: "600", color: C.text }),
          t("Check the spelling, or try a shorter word.", { fontSize: "9px", color: C.dim, textAlign: "center" }),
          ghostBtn("Clear search", { fontSize: "9.5px", paddingX: "9px", paddingY: "4px" }),
        ], { gap: "6px", alignItems: "center", padding: "18px 10px" }),
      ]),
  },
  {
    name: "Recent searches",
    build: () =>
      panel("Recent searches", [
        row("Recent header", [t("Recent searches", { fontSize: "10.5px", fontWeight: "600", color: C.text }), t("Clear", { fontSize: "9px", color: C.dim })]),
        stack("Recents", [resultRow("pricing page", "Search", "clock"), resultRow("chat shell", "Search", "clock"), resultRow("mariam", "Search", "clock")], { gap: "1px" }),
        divider(),
        row("Saved", [t("Saved searches", { fontSize: "9.5px", color: C.muted }), icon("bookmark", { width: "11px", height: "11px", color: C.dim })]),
      ]),
  },
  {
    name: "Search scope tabs",
    build: () =>
      n("Stack", "Scoped search", { width: "320px", gap: "8px", padding: "10px", background: C.surface, borderWidth: "1px", borderColor: C.border, borderRadius: "10px" }, [
        searchField("billing", "100%", { background: C.canvas }),
        tabStrip(["All", "Projects", "Docs", "People"], 1, { gap: "12px" }),
        stack("Scoped results", [resultRow("Billing settings", "Project · settings", "credit-card"), resultRow("Billing FAQ", "Docs", "file")], { gap: "1px" }),
      ]),
  },
  {
    name: "AI search bar",
    build: () =>
      n("Card", "AI search bar", { display: "flex", flexDirection: "column", gap: "9px", width: "330px", padding: "11px", background: C.surface, borderWidth: "1px", borderColor: C.border, borderRadius: "12px" }, [
        row("Ask bar", [icon("sparkles", { width: "12px", height: "12px", color: C.text }), t("Ask anything about this project", { fontSize: "10px", color: C.dim, flex: "1" }), iconBtn("send", { width: "22px", height: "22px", background: C.accent, borderColor: C.accent })], { gap: "8px", paddingX: "9px", paddingY: "7px", borderRadius: "9px", background: C.canvas, borderWidth: "1px", borderColor: C.border }),
        row("Prompts", [chip("Where is pricing defined?"), chip("What changed today?")], { gap: "5px", justifyContent: "flex-start", flexWrap: "wrap" }),
        row("Model note", [t("Answers use this project only", { fontSize: "8.5px", color: C.dim }), badge("Beta", { fontSize: "8px" })], { gap: "8px" }),
      ]),
  },
];

export const headersKind = { id: "headers", name: "Headers", blurb: "Page and app headers: titles, breadcrumbs, steps, filters and status.", variants: variants("headers", headers) };
export const toolbarsKind = { id: "toolbars", name: "Toolbars", blurb: "Action strips for editors, tables, media and bulk selection.", variants: variants("toolbars", toolbars) };
export const tabsKind = { id: "tabs", name: "Tabs", blurb: "Tab strips, segmented controls and vertical tabs.", variants: variants("tabs", tabs) };
export const searchKind = { id: "search", name: "Search", blurb: "Search fields, command palettes, results and suggestions.", variants: variants("search", search) };
