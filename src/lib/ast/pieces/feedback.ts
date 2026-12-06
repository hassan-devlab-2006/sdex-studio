import type { ForgeNode } from "../types";
import {
  C,
  avatar,
  avatarStack,
  badge,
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
  navRow,
  panel,
  progress,
  row,
  stack,
  t,
  toggle,
  variants,
} from "./primitives";

/**
 * Feedback: the pieces that tell a person what just happened, and the ones that tell them there is
 * nothing here yet. Toasts, banners, modals, drawers, empty states and the first-run path.
 */

const toastShell = (name: string, children: ForgeNode[], style = {}) =>
  n(
    "Row",
    name,
    {
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      gap: "10px",
      width: "300px",
      paddingX: "11px",
      paddingY: "9px",
      background: C.raised,
      borderWidth: "1px",
      borderColor: C.border,
      borderRadius: "9px",
      boxShadow: "0 18px 44px -16px rgba(0,0,0,0.60)",
      ...style,
    },
    children,
  );

const toastCopy = (title: string, body: string, iconName = "check-circle") =>
  row("Toast copy", [icon(iconName, { width: "13px", height: "13px", color: C.text }), stack("Copy", [t(title, { fontSize: "10px", fontWeight: "600", color: C.text }), t(body, { fontSize: "8.5px", color: C.dim })], { gap: "1px" })], { gap: "8px", justifyContent: "flex-start", width: "100%" });

const bannerShell = (name: string, children: ForgeNode[], style = {}) =>
  n("Row", name, { gap: "9px", alignItems: "center", justifyContent: "space-between", width: "330px", paddingX: "11px", paddingY: "9px", background: C.surface, borderWidth: "1px", borderColor: C.border, borderRadius: "9px", ...style }, children);

const notifications = [
  { name: "Toast, success", build: () => toastShell("Success toast", [toastCopy("Project published", "Live at sdex.studio/saas"), icon("close", { width: "11px", height: "11px", color: C.dim })]) },
  { name: "Toast, error", build: () => toastShell("Error toast", [toastCopy("Deploy failed", "Build error on line 42", "alert-circle"), icon("close", { width: "11px", height: "11px", color: C.dim })]) },
  {
    name: "Toast with action",
    build: () => toastShell("Action toast", [toastCopy("Project moved to trash", "You can restore it for 30 days", "trash"), row("Toast action", [t("Undo", { fontSize: "9.5px", fontWeight: "600", color: C.text }), icon("close", { width: "11px", height: "11px", color: C.dim })], { gap: "9px", width: "fit-content" })]),
  },
  {
    name: "Notification row",
    build: () =>
      n("Row", "Notification row", { gap: "9px", alignItems: "flex-start", width: "320px", padding: "9px", background: C.surface, borderWidth: "1px", borderColor: C.border, borderRadius: "9px" }, [
        n("Box", "Notification icon", { display: "flex", alignItems: "center", justifyContent: "center", width: "24px", height: "24px", flex: "none", borderRadius: "7px", background: C.raised }, [icon("message", { width: "12px", height: "12px", color: C.muted })]),
        stack("Copy", [t("Mariam mentioned you", { fontSize: "9.5px", color: C.text, fontWeight: "500" }), t("“@hassan can you check the pricing grid?”", { fontSize: "8.5px", color: C.dim }), t("2 minutes ago", { fontSize: "8px", color: C.dim })], { gap: "2px" }),
        n("Box", "Unread dot", { width: "6px", height: "6px", flex: "none", borderRadius: "999px", background: C.accent, marginTop: "4px" }),
      ]),
  },
  {
    name: "Notification list",
    build: () =>
      panel("Notification list", [
        row("List head", [t("Notifications", { fontSize: "10.5px", fontWeight: "600", color: C.text }), t("Mark all read", { fontSize: "8.5px", color: C.dim })]),
        divider(),
        listRow("Notif one", "Mariam mentioned you", "2 minutes ago", { iconName: "at-sign", trailing: [n("Box", "Unread", { width: "5px", height: "5px", borderRadius: "999px", background: C.accent })] }),
        listRow("Notif two", "Deploy succeeded", "18 minutes ago", { iconName: "rocket" }),
        listRow("Notif three", "Youssef shared a project", "1 hour ago", { iconName: "users" }),
        listRow("Notif four", "Your plan renews in 3 days", "Yesterday", { iconName: "credit-card" }),
        row("List footer", [t("View all notifications", { fontSize: "9px", color: C.muted }), icon("arrow-right", { width: "10px", height: "10px", color: C.muted })], { gap: "5px", justifyContent: "center" }),
      ], { width: "310px", gap: "7px" }),
  },
  {
    name: "Notification popover",
    build: () =>
      n("Stack", "Notification popover", { width: "250px", gap: "7px", padding: "9px", background: C.surface, borderWidth: "1px", borderColor: C.border, borderRadius: "10px", boxShadow: "0 24px 60px rgba(0,0,0,0.55)" }, [
        row("Popover head", [t("Notifications", { fontSize: "10px", fontWeight: "600", color: C.text }), badge("3 new", { fontSize: "8px" })]),
        divider(),
        ...[["Deploy finished", "now"], ["Mariam replied", "8m"], ["New comment on Pricing", "1h"]].map(([label, when]) =>
          row(`Popover ${label}`, [row("Copy", [n("Box", "Dot", { width: "5px", height: "5px", borderRadius: "999px", background: C.accent }), t(String(label), { fontSize: "9px", color: C.muted })]), t(when, { fontSize: "8px", color: C.dim })], { gap: "8px" }),
        ),
        ghostBtn("Open inbox", { fontSize: "9px", paddingX: "8px", paddingY: "4px", width: "100%" }),
      ]),
  },
  {
    name: "Info banner",
    build: () => bannerShell("Info banner", [row("Banner copy", [icon("info", { width: "13px", height: "13px", color: C.muted }), stack("Copy", [t("A new version is available", { fontSize: "9.5px", fontWeight: "600", color: C.text }), t("Reload to get the latest editor.", { fontSize: "8.5px", color: C.dim })], { gap: "1px" })], { gap: "8px", justifyContent: "flex-start", width: "100%" }), ghostBtn("Reload", { fontSize: "9px", paddingX: "8px", paddingY: "4px" })]),
  },
  {
    name: "Warning banner",
    build: () => bannerShell("Warning banner", [row("Banner copy", [icon("alert-triangle", { width: "13px", height: "13px", color: C.amber }), stack("Copy", [t("Storage almost full", { fontSize: "9.5px", fontWeight: "600", color: C.text }), t("9.4 of 10 GB used. Older exports may be removed.", { fontSize: "8.5px", color: C.dim })], { gap: "1px" })], { gap: "8px", justifyContent: "flex-start", width: "100%" }), row("Banner actions", [t("Manage", { fontSize: "9px", color: C.muted }), icon("close", { width: "11px", height: "11px", color: C.dim })], { gap: "9px", width: "fit-content" })]),
  },
  {
    name: "Inline alert",
    build: () =>
      n("Row", "Inline alert", { gap: "8px", alignItems: "flex-start", width: "300px", padding: "9px", background: C.canvas, borderWidth: "1px", borderColor: C.red, borderRadius: "8px" }, [
        icon("alert-circle", { width: "12px", height: "12px", color: C.red }),
        stack("Copy", [t("Card declined", { fontSize: "9.5px", fontWeight: "600", color: C.text }), t("Try another card or contact your bank.", { fontSize: "8.5px", color: C.dim }), t("Update payment method", { fontSize: "8.5px", color: C.muted, fontWeight: "600" })], { gap: "2px" }),
      ]),
  },
  {
    name: "Stacked toasts",
    build: () =>
      stack("Stacked toasts", [
        toastShell("Toast one", [toastCopy("Saved", "All changes are stored", "check-circle"), icon("close", { width: "11px", height: "11px", color: C.dim })]),
        toastShell("Toast two", [toastCopy("Invite sent", "mariam@studio.co", "mail"), icon("close", { width: "11px", height: "11px", color: C.dim })], { opacity: "0.85" }),
        toastShell("Toast three", [toastCopy("Export ready", "studio-export.zip", "download"), icon("close", { width: "11px", height: "11px", color: C.dim })], { opacity: "0.7" }),
      ], { width: "300px", gap: "6px" }),
  },
];

/* ------------------------------------------------------------------ modals */

const modalShell = (name: string, children: ForgeNode[], style = {}) =>
  panel(name, children, { width: "300px", padding: "0px", gap: "0px", borderRadius: "13px", boxShadow: "0 24px 60px rgba(0,0,0,0.55)", ...style });

const modalHeader = (title: string, sub?: string) =>
  row("Modal header", [
    stack("Title", [t(title, { fontSize: "11px", fontWeight: "600", color: C.text }), ...(sub ? [t(sub, { fontSize: "8.5px", color: C.dim })] : [])], { gap: "1px" }),
    icon("close", { width: "11px", height: "11px", color: C.dim }),
  ], { padding: "12px", borderBottomWidth: "1px", borderColor: C.line });

const modalFooter = (children: ForgeNode[]) =>
  row("Modal footer", children, { gap: "7px", padding: "10px 12px", borderTopWidth: "1px", borderColor: C.line, justifyContent: "flex-end" });

const modals = [
  {
    name: "Confirm modal",
    build: () =>
      modalShell("Confirm modal", [
        modalHeader("Rename project"),
        stack("Modal body", [t("Project name", { fontSize: "9.5px", color: C.muted }), input("SaaS Dashboard")], { padding: "12px", gap: "5px" }),
        modalFooter([ghostBtn("Cancel", { fontSize: "9.5px", paddingX: "9px", paddingY: "5px" }), btn("Save", { fontSize: "9.5px", paddingX: "10px", paddingY: "5px" })]),
      ]),
  },
  {
    name: "Destructive confirm",
    build: () =>
      modalShell("Delete modal", [
        modalHeader("Delete project"),
        stack("Modal body", [
          row("Warning", [n("Box", "Warning icon", { display: "flex", alignItems: "center", justifyContent: "center", width: "26px", height: "26px", flex: "none", borderRadius: "999px", background: C.canvas, borderWidth: "1px", borderColor: C.red }, [icon("trash", { width: "12px", height: "12px", color: C.red })]), t("This deletes 42 pages and cannot be undone.", { fontSize: "9.5px", color: C.muted })], { gap: "9px", justifyContent: "flex-start" }),
          t("Type DELETE to confirm", { fontSize: "9px", color: C.dim }),
          input("DELETE"),
        ], { padding: "12px", gap: "7px" }),
        modalFooter([ghostBtn("Cancel", { fontSize: "9.5px", paddingX: "9px", paddingY: "5px" }), btn("Delete project", { background: C.red, color: C.text, fontSize: "9.5px", paddingX: "10px", paddingY: "5px" })]),
      ]),
  },
  {
    name: "Form modal",
    build: () =>
      modalShell("Form modal", [
        modalHeader("New project", "Start from scratch or a template"),
        stack("Modal body", [n("Stack", "Name field", { gap: "5px", width: "100%" }, [t("Name", { fontSize: "9.5px", color: C.muted }), input("My project")]), n("Stack", "Template field", { gap: "5px", width: "100%" }, [t("Template", { fontSize: "9.5px", color: C.muted }), row("Template picker", [t("Blank", { fontSize: "9.5px", color: C.text }), icon("chevron-down", { width: "9px", height: "9px", color: C.dim })], { gap: "6px", paddingX: "9px", paddingY: "7px", borderRadius: "8px", borderWidth: "1px", borderColor: C.border, background: C.surface })])], { padding: "12px", gap: "8px" }),
        modalFooter([ghostBtn("Cancel", { fontSize: "9.5px", paddingX: "9px", paddingY: "5px" }), btn("Create", { fontSize: "9.5px", paddingX: "10px", paddingY: "5px" })]),
      ]),
  },
  {
    name: "Share modal",
    build: () =>
      modalShell("Share modal", [
        modalHeader("Share project", "Anyone with the link can view"),
        stack("Share body", [
          row("Invite row", [input("name@company.com", { flex: "1", paddingY: "6px", fontSize: "9.5px" }), btn("Invite", { fontSize: "9px", paddingX: "9px", paddingY: "6px" })]),
          divider(),
          row("People row", [row("Person", [avatar("MA", "20px"), stack("Person copy", [t("Mariam Adel", { fontSize: "9px", color: C.text }), t("mariam@studio.co", { fontSize: "8px", color: C.dim })], { gap: "0px" })]), row("Role", [t("Editor", { fontSize: "9px", color: C.muted }), icon("chevron-down", { width: "8px", height: "8px", color: C.dim })], { gap: "4px", width: "fit-content" })]),
          row("Link row", [n("Row", "Link box", { gap: "6px", alignItems: "center", flex: "1", paddingX: "8px", paddingY: "6px", borderRadius: "7px", borderWidth: "1px", borderColor: C.border, background: C.canvas }, [icon("link", { width: "10px", height: "10px", color: C.dim }), t("sdex.studio/s/4f2a", { fontSize: "9px", color: C.muted, flex: "1" })]), ghostBtn("Copy", { fontSize: "9px", paddingX: "8px", paddingY: "5px" })], { gap: "6px" }),
        ], { padding: "12px", gap: "8px" }),
        modalFooter([t("Only invited people can edit", { fontSize: "8px", color: C.dim }), btn("Done", { fontSize: "9.5px", paddingX: "10px", paddingY: "5px" })]),
      ]),
  },
  {
    name: "Settings modal",
    build: () =>
      modalShell("Settings modal", [
        modalHeader("Project settings"),
        stack("Settings body", [
          row("Setting row", [stack("Copy", [t("Public project", { fontSize: "9.5px", color: C.text }), t("Show in your profile", { fontSize: "8px", color: C.dim })], { gap: "1px" }), toggle(true)]),
          row("Setting row two", [stack("Copy", [t("Allow comments", { fontSize: "9.5px", color: C.text }), t("Anyone with the link", { fontSize: "8px", color: C.dim })], { gap: "1px" }), toggle(false)]),
          row("Setting row three", [stack("Copy", [t("Password", { fontSize: "9.5px", color: C.text }), t("Required to view", { fontSize: "8px", color: C.dim })], { gap: "1px" }), icon("chevron-right", { width: "10px", height: "10px", color: C.dim })]),
        ], { padding: "12px", gap: "9px" }),
        modalFooter([ghostBtn("Cancel", { fontSize: "9.5px", paddingX: "9px", paddingY: "5px" }), btn("Save", { fontSize: "9.5px", paddingX: "10px", paddingY: "5px" })]),
      ]),
  },
  {
    name: "Media picker modal",
    build: () =>
      modalShell("Media picker", [
        modalHeader("Choose an image", "Project assets"),
        stack("Picker body", [
          row("Picker tools", [input("Search assets", { flex: "1", paddingY: "5px", fontSize: "9px" }), ghostBtn("Upload", { fontSize: "9px", paddingX: "8px", paddingY: "4px" })]),
          grid("Asset grid", Array.from({ length: 6 }, (_, index) => n("Box", `Asset ${index + 1}`, { width: "100%", height: "46px", borderRadius: "7px", background: C.raised, borderWidth: index === 1 ? "2px" : "1px", borderColor: index === 1 ? C.accent : C.border })), "3", { gap: "6px" }),
        ], { padding: "12px", gap: "8px" }),
        modalFooter([ghostBtn("Cancel", { fontSize: "9.5px", paddingX: "9px", paddingY: "5px" }), btn("Insert", { fontSize: "9.5px", paddingX: "10px", paddingY: "5px" })]),
      ]),
  },
  {
    name: "Right drawer",
    build: () =>
      n("Stack", "Right drawer", { width: "220px", minHeight: "280px", gap: "0px", background: C.surface, borderWidth: "1px", borderColor: C.border, borderRadius: "12px", overflow: "hidden" }, [
        row("Drawer header", [t("Filters", { fontSize: "10.5px", fontWeight: "600", color: C.text }), icon("close", { width: "11px", height: "11px", color: C.dim })], { padding: "11px", borderBottomWidth: "1px", borderColor: C.line }),
        stack("Drawer body", [caption("Status"), row("Drawer check", [checkbox(true), t("Published", { fontSize: "9.5px", color: C.muted })], { gap: "7px", justifyContent: "flex-start" }), row("Drawer check two", [checkbox(false), t("Draft", { fontSize: "9.5px", color: C.muted })], { gap: "7px", justifyContent: "flex-start" }), caption("Owner"), row("Drawer chips", [chip("Me", true), chip("Team")], { gap: "5px", justifyContent: "flex-start" })], { padding: "11px", gap: "8px" }),
        row("Drawer footer", [ghostBtn("Reset", { fontSize: "9px", paddingX: "8px", paddingY: "4px" }), btn("Apply", { fontSize: "9px", paddingX: "9px", paddingY: "4px" })], { gap: "6px", padding: "10px", borderTopWidth: "1px", borderColor: C.line, justifyContent: "flex-end" }),
      ]),
  },
  {
    name: "Left drawer",
    build: () =>
      n("Stack", "Left drawer", { width: "200px", minHeight: "260px", gap: "0px", background: C.surface, borderWidth: "1px", borderColor: C.border, borderRadius: "12px", overflow: "hidden" }, [
        row("Drawer header", [t("Menu", { fontSize: "10.5px", fontWeight: "600", color: C.text }), icon("close", { width: "11px", height: "11px", color: C.dim })], { padding: "11px", borderBottomWidth: "1px", borderColor: C.line }),
        stack("Drawer nav", [navRow("Home", { iconName: "home", active: true }), navRow("Projects", { iconName: "folder" }), navRow("Templates", { iconName: "layers" }), navRow("Settings", { iconName: "settings" })], { padding: "8px", gap: "2px" }),
      ]),
  },
  {
    name: "Bottom sheet",
    build: () =>
      n("Stack", "Bottom sheet", { width: "300px", gap: "9px", padding: "12px", background: C.surface, borderWidth: "1px", borderColor: C.border, borderRadius: "16px 16px 0px 0px", boxShadow: "0 -24px 60px rgba(0,0,0,0.55)" }, [
        n("Box", "Grabber", { width: "32px", height: "3px", borderRadius: "999px", background: C.border, marginLeft: "auto", marginRight: "auto" }),
        row("Sheet title", [t("Project actions", { fontSize: "10.5px", fontWeight: "600", color: C.text }), badge("SaaS Dashboard", { fontSize: "8px" })]),
        ...[["Open", "external-link"], ["Duplicate", "copy"], ["Share", "share"], ["Delete", "trash"]].map(([label, iconName]) =>
          row(`Sheet ${label}`, [icon(iconName, { width: "12px", height: "12px", color: label === "Delete" ? C.red : C.muted }), t(label, { fontSize: "10px", color: label === "Delete" ? C.red : C.text, flex: "1" })], { gap: "8px", paddingY: "7px" }),
        ),
      ]),
  },
  {
    name: "Full screen dialog",
    build: () =>
      n("Stack", "Full screen dialog", { width: "340px", minHeight: "240px", gap: "0px", background: C.canvas, borderWidth: "1px", borderColor: C.border, borderRadius: "12px", overflow: "hidden" }, [
        row("Dialog header", [row("Title", [icon("sparkles", { width: "12px", height: "12px", color: C.muted }), t("Agent session", { fontSize: "10.5px", fontWeight: "600", color: C.text })]), icon("close", { width: "11px", height: "11px", color: C.dim })], { padding: "11px", borderBottomWidth: "1px", borderColor: C.line }),
        stack("Dialog body", [t("The agent is reading your project.", { fontSize: "9.5px", color: C.muted }), n("Box", "Agent transcript", { display: "block", width: "100%", minHeight: "80px", padding: "9px", borderRadius: "8px", background: C.surface, borderWidth: "1px", borderColor: C.border }, [stack("Transcript lines", [t("→ read project", { fontSize: "8.5px", color: C.dim }), t("→ list sections", { fontSize: "8.5px", color: C.dim }), t("→ patch pricing", { fontSize: "8.5px", color: C.muted })], { gap: "3px" })])], { padding: "12px", gap: "8px", flex: "1" }),
        row("Dialog footer", [t("3 steps run", { fontSize: "8.5px", color: C.dim }), ghostBtn("Close", { fontSize: "9px", paddingX: "8px", paddingY: "4px" })], { gap: "8px", padding: "10px", borderTopWidth: "1px", borderColor: C.line }),
      ]),
  },
  {
    name: "Shortcuts modal",
    build: () =>
      modalShell("Shortcuts modal", [
        modalHeader("Keyboard shortcuts"),
        stack("Shortcut groups", [
          ...[["Save", "⌘S"], ["Search", "⌘K"], ["Undo", "⌘Z"], ["Delete", "⌫"], ["Duplicate", "⌘D"]].map(([label, key]) =>
            row(`Shortcut ${label}`, [t(label, { fontSize: "9.5px", color: C.muted }), kbd(key)], { gap: "8px" }),
          ),
        ], { padding: "12px", gap: "6px" }),
        modalFooter([ghostBtn("Close", { fontSize: "9.5px", paddingX: "9px", paddingY: "5px" })]),
      ]),
  },
  {
    name: "Nested modal",
    build: () =>
      n("Stack", "Nested modal", { width: "340px", gap: "0px", padding: "16px", background: C.canvas, borderRadius: "13px", borderWidth: "1px", borderColor: C.border }, [
        modalShell("Outer modal", [
          modalHeader("Invite people"),
          stack("Outer body", [t("Invite by email or share a link.", { fontSize: "9px", color: C.dim }), input("name@company.com")], { padding: "12px", gap: "6px" }),
          modalFooter([ghostBtn("Cancel", { fontSize: "9px", paddingX: "8px", paddingY: "4px" }), btn("Send invite", { fontSize: "9px", paddingX: "9px", paddingY: "4px" })]),
        ], { width: "100%", boxShadow: "0 18px 44px -16px rgba(0,0,0,0.60)" }),
        modalShell("Inner modal", [
          modalHeader("Confirm role"),
          stack("Inner body", [t("Mariam will be able to publish changes.", { fontSize: "9px", color: C.muted })], { padding: "12px" }),
          modalFooter([ghostBtn("Back", { fontSize: "9px", paddingX: "8px", paddingY: "4px" }), btn("Confirm", { fontSize: "9px", paddingX: "9px", paddingY: "4px" })]),
        ], { width: "230px", marginTop: "-40px", marginLeft: "40px", borderColor: C.accent }),
      ]),
  },
];

/* ------------------------------------------------------------- empty states */

const emptyShell = (name: string, children: ForgeNode[], style = {}) =>
  panel(name, children, { width: "300px", gap: "8px", alignItems: "center", padding: "22px 16px", ...style });

const emptyIcon = (name: string) =>
  n("Box", "Empty icon", { display: "flex", alignItems: "center", justifyContent: "center", width: "36px", height: "36px", borderRadius: "999px", background: C.raised, borderWidth: "1px", borderColor: C.border }, [icon(name, { width: "16px", height: "16px", color: C.muted })]);

const empty = [
  { name: "No projects", build: () => emptyShell("No projects", [emptyIcon("folder"), t("No projects yet", { fontSize: "11px", fontWeight: "600", color: C.text }), t("Start from a template and make it yours.", { fontSize: "9px", color: C.dim, textAlign: "center" }), btn("Browse templates", { fontSize: "9.5px", paddingX: "10px", paddingY: "5px" })]) },
  { name: "No results", build: () => emptyShell("No results", [emptyIcon("search"), t("Nothing matches", { fontSize: "11px", fontWeight: "600", color: C.text }), t("Try a shorter word or clear the filters.", { fontSize: "9px", color: C.dim, textAlign: "center" }), ghostBtn("Clear filters", { fontSize: "9.5px", paddingX: "9px", paddingY: "4px" })]) },
  { name: "No messages", build: () => emptyShell("No messages", [emptyIcon("message-circle"), t("No messages yet", { fontSize: "11px", fontWeight: "600", color: C.text }), t("Say hello to start the conversation.", { fontSize: "9px", color: C.dim, textAlign: "center" }), row("Starters", [chip("Say hello"), chip("Share a link")], { gap: "5px", justifyContent: "center" })]) },
  { name: "No notifications", build: () => emptyShell("No notifications", [emptyIcon("bell"), t("You are all caught up", { fontSize: "11px", fontWeight: "600", color: C.text }), t("New comments and deploys will appear here.", { fontSize: "9px", color: C.dim, textAlign: "center" })]) },
  { name: "No files", build: () => emptyShell("No files", [emptyIcon("image"), t("No files here", { fontSize: "11px", fontWeight: "600", color: C.text }), t("Drop images or documents to upload them.", { fontSize: "9px", color: C.dim, textAlign: "center" }), n("Row", "Dropzone", { gap: "6px", alignItems: "center", justifyContent: "center", paddingX: "14px", paddingY: "12px", borderRadius: "8px", borderWidth: "1px", borderColor: C.border, borderStyle: "dashed", width: "100%" }, [icon("upload", { width: "12px", height: "12px", color: C.dim }), t("Drop files here", { fontSize: "9px", color: C.dim })])]) },
  { name: "First run", build: () => emptyShell("First run", [emptyIcon("sparkles"), t("Welcome to SDEX Studio", { fontSize: "12px", fontWeight: "600", color: C.text }), t("Three steps and you have a page.", { fontSize: "9px", color: C.dim, textAlign: "center" }), stack("First steps", [row("Step one", [icon("check-circle", { width: "11px", height: "11px", color: C.muted }), t("Pick a template", { fontSize: "9px", color: C.muted })]), row("Step two", [icon("check-circle", { width: "11px", height: "11px", color: C.muted }), t("Edit the words", { fontSize: "9px", color: C.muted })]), row("Step three", [icon("check-circle", { width: "11px", height: "11px", color: C.muted }), t("Publish", { fontSize: "9px", color: C.muted })])], { gap: "4px" }), btn("Start", { fontSize: "9.5px", paddingX: "12px", paddingY: "5px" })]) },
  { name: "Error state", build: () => emptyShell("Error state", [emptyIcon("alert-triangle"), t("Something broke", { fontSize: "11px", fontWeight: "600", color: C.text }), t("The page could not load. Retrying usually fixes it.", { fontSize: "9px", color: C.dim, textAlign: "center" }), row("Error actions", [ghostBtn("Reload", { fontSize: "9.5px", paddingX: "9px", paddingY: "4px" }), btn("Try again", { fontSize: "9.5px", paddingX: "10px", paddingY: "5px" })], { gap: "6px", justifyContent: "center" }), t("Error 500 · 4f2a91", { fontSize: "8px", color: C.dim })]) },
  { name: "Offline state", build: () => emptyShell("Offline state", [emptyIcon("wifi"), t("You are offline", { fontSize: "11px", fontWeight: "600", color: C.text }), t("Edits are saved locally and sync when you reconnect.", { fontSize: "9px", color: C.dim, textAlign: "center" }), row("Offline badge", [n("Box", "Status dot", { width: "6px", height: "6px", borderRadius: "999px", background: C.amber }), t("Waiting for connection", { fontSize: "8.5px", color: C.dim })], { gap: "5px", justifyContent: "center" })]) },
  { name: "Permission state", build: () => emptyShell("Permission state", [emptyIcon("lock"), t("You need access", { fontSize: "11px", fontWeight: "600", color: C.text }), t("Ask the owner to invite you to this project.", { fontSize: "9px", color: C.dim, textAlign: "center" }), ghostBtn("Request access", { fontSize: "9.5px", paddingX: "9px", paddingY: "4px" })]) },
  { name: "No data chart", build: () => panel("No data chart", [row("Chart head", [t("Revenue", { fontSize: "10.5px", fontWeight: "600", color: C.text }), badge("30d", { fontSize: "8px" })]), n("Row", "Empty chart", { gap: "4px", alignItems: "flex-end", justifyContent: "center", width: "100%", height: "70px", borderRadius: "8px", borderWidth: "1px", borderColor: C.border, borderStyle: "dashed" }, [icon("chart", { width: "14px", height: "14px", color: C.border }), t("No data for this period", { fontSize: "9px", color: C.dim })])], { width: "280px", gap: "9px" }) },
];

/* -------------------------------------------------------------- onboarding */

const onboarding = [
  {
    name: "Welcome step",
    build: () =>
      panel("Welcome step", [
        n("Box", "Welcome art", { width: "100%", height: "64px", borderRadius: "9px", background: C.raised, borderWidth: "1px", borderColor: C.border }),
        h("Welcome, Hassan", { fontSize: "14px" }),
        t("A project is a page you can edit by clicking. Start with one of ours.", { fontSize: "9px", color: C.dim }),
        row("Welcome actions", [ghostBtn("Skip", { fontSize: "9.5px", paddingX: "9px", paddingY: "5px" }), btn("Create first project", { fontSize: "9.5px", paddingX: "10px", paddingY: "5px" })]),
      ], { width: "300px", gap: "9px" }),
  },
  {
    name: "Onboarding steps",
    build: () =>
      panel("Onboarding steps", [
        row("Step counter", [t("Step 2 of 4", { fontSize: "9px", color: C.dim }), t("50%", { fontSize: "9px", color: C.dim })]),
        progress("50%"),
        h("Choose a starting point", { fontSize: "13px" }),
        grid("Choices", [n("Box", "Choice blank", { display: "flex", flexDirection: "column", gap: "4px", padding: "8px", borderRadius: "8px", borderWidth: "1px", borderColor: C.border, background: C.canvas }, [icon("box", { width: "12px", height: "12px", color: C.muted }), t("Blank", { fontSize: "9px", color: C.text })]), n("Box", "Choice template", { display: "flex", flexDirection: "column", gap: "4px", padding: "8px", borderRadius: "8px", borderWidth: "1px", borderColor: C.accent, background: C.raised }, [icon("layers", { width: "12px", height: "12px", color: C.text }), t("Template", { fontSize: "9px", color: C.text })])], "2", { gap: "6px" }),
        row("Step actions", [ghostBtn("Back", { fontSize: "9.5px", paddingX: "9px", paddingY: "5px" }), btn("Continue", { fontSize: "9.5px", paddingX: "10px", paddingY: "5px" })]),
      ], { width: "300px", gap: "9px" }),
  },
  {
    name: "Setup checklist",
    build: () =>
      panel("Setup checklist", [
        row("Checklist head", [t("Get set up", { fontSize: "10.5px", fontWeight: "600", color: C.text }), badge("2 of 5", { fontSize: "8px" })]),
        progress("40%"),
        ...[["Create a project", true], ["Invite a teammate", true], ["Connect GitHub", false], ["Publish a page", false], ["Add an API key", false]].map(([label, done]) =>
          row(`Task ${label}`, [row("Task label", [done ? icon("check-circle", { width: "11px", height: "11px", color: C.muted }) : n("Box", "Empty circle", { width: "10px", height: "10px", borderRadius: "999px", borderWidth: "1px", borderColor: C.border }), t(String(label), { fontSize: "9px", color: done ? C.dim : C.muted })], { gap: "7px", justifyContent: "flex-start" }), ...(done ? [] : [icon("arrow-right", { width: "10px", height: "10px", color: C.dim })])], { gap: "8px" }),
        ),
      ], { width: "280px", gap: "8px" }),
  },
  {
    name: "Tour tooltip",
    build: () =>
      n("Stack", "Tour tooltip", { width: "220px", gap: "6px", padding: "10px", background: C.accent, borderRadius: "10px", boxShadow: "0 18px 44px -16px rgba(0,0,0,0.60)" }, [
        row("Tour head", [t("1 of 4 · The canvas", { fontSize: "8.5px", color: C.onAccent, fontWeight: "600" }), icon("close", { width: "10px", height: "10px", color: C.onAccent })]),
        t("Click any element to edit its words, colour and size.", { fontSize: "9.5px", color: C.onAccent }),
        row("Tour actions", [t("Skip tour", { fontSize: "8.5px", color: C.onAccent }), row("Next", [t("Next", { fontSize: "8.5px", color: C.onAccent, fontWeight: "600" }), icon("arrow-right", { width: "9px", height: "9px", color: C.onAccent })], { gap: "3px", width: "fit-content" })], { gap: "8px" }),
      ]),
  },
  {
    name: "Setup wizard",
    build: () =>
      panel("Setup wizard", [
        row("Wizard head", [t("Set up your workspace", { fontSize: "10.5px", fontWeight: "600", color: C.text }), icon("close", { width: "11px", height: "11px", color: C.dim })]),
        stack("Wizard steps", [
          ...[["Name", "SDEX Studio", true], ["Address", "sdex.studio/hassan", true], ["Logo", "Upload a mark", false]].map(([label, value, done]) =>
            row(`Wizard ${label}`, [row("Label", [done ? icon("check", { width: "10px", height: "10px", color: C.muted }) : n("Box", "Step dot", { width: "8px", height: "8px", borderRadius: "999px", borderWidth: "1px", borderColor: C.border }), t(String(label), { fontSize: "9.5px", color: C.text })], { gap: "7px", justifyContent: "flex-start" }), t(String(value), { fontSize: "8.5px", color: C.dim })], { gap: "8px" }),
          ),
        ], { gap: "7px" }),
        row("Wizard actions", [t("Step 3 of 3", { fontSize: "8.5px", color: C.dim }), btn("Finish", { fontSize: "9.5px", paddingX: "10px", paddingY: "5px" })], { gap: "8px" }),
      ], { width: "290px", gap: "9px" }),
  },
  {
    name: "Invite team step",
    build: () =>
      panel("Invite step", [
        h("Bring your team", { fontSize: "13px" }),
        t("They can edit together with you, or just look.", { fontSize: "9px", color: C.dim }),
        row("Invite inputs", [input("name@company.com", { flex: "1", paddingY: "6px", fontSize: "9.5px" }), ghostBtn("Add", { fontSize: "9px", paddingX: "8px", paddingY: "5px" })]),
        row("Added person", [row("Person", [avatar("MA", "18px"), t("mariam@studio.co", { fontSize: "9px", color: C.muted })]), icon("close", { width: "10px", height: "10px", color: C.dim })], { gap: "8px", paddingX: "8px", paddingY: "6px", borderRadius: "7px", background: C.canvas }),
        row("Invite actions", [t("Skip for now", { fontSize: "9px", color: C.dim }), btn("Send invites", { fontSize: "9.5px", paddingX: "10px", paddingY: "5px" })]),
      ], { width: "290px", gap: "8px" }),
  },
  {
    name: "Choose template step",
    build: () =>
      panel("Choose template", [
        row("Template head", [t("Pick a starting point", { fontSize: "10.5px", fontWeight: "600", color: C.text }), t("300 pieces", { fontSize: "8.5px", color: C.dim })]),
        grid("Template choices", [
          n("Box", "Template one", { display: "flex", flexDirection: "column", gap: "5px", padding: "7px", borderRadius: "8px", borderWidth: "1px", borderColor: C.accent, background: C.canvas }, [n("Box", "Preview one", { width: "100%", height: "34px", borderRadius: "5px", background: C.raised }), t("Dashboard", { fontSize: "9px", color: C.text })]),
          n("Box", "Template two", { display: "flex", flexDirection: "column", gap: "5px", padding: "7px", borderRadius: "8px", borderWidth: "1px", borderColor: C.border, background: C.canvas }, [n("Box", "Preview two", { width: "100%", height: "34px", borderRadius: "5px", background: C.raised }), t("Chat", { fontSize: "9px", color: C.text })]),
          n("Box", "Template three", { display: "flex", flexDirection: "column", gap: "5px", padding: "7px", borderRadius: "8px", borderWidth: "1px", borderColor: C.border, background: C.canvas }, [n("Box", "Preview three", { width: "100%", height: "34px", borderRadius: "5px", background: C.raised }), t("Pricing", { fontSize: "9px", color: C.text })]),
          n("Box", "Template four", { display: "flex", flexDirection: "column", gap: "5px", padding: "7px", borderRadius: "8px", borderWidth: "1px", borderColor: C.border, background: C.canvas }, [n("Box", "Preview four", { width: "100%", height: "34px", borderRadius: "5px", background: C.raised }), t("Landing", { fontSize: "9px", color: C.text })]),
        ], "2", { gap: "6px" }),
        btn("Use Dashboard", { width: "100%", fontSize: "9.5px", paddingY: "6px" }),
      ], { width: "300px", gap: "9px" }),
  },
  {
    name: "Success step",
    build: () =>
      panel("Success step", [
        n("Box", "Success mark", { display: "flex", alignItems: "center", justifyContent: "center", width: "34px", height: "34px", borderRadius: "999px", background: C.accent, marginLeft: "auto", marginRight: "auto" }, [icon("check", { width: "16px", height: "16px", color: C.onAccent })]),
        t("You are set up", { fontSize: "12px", fontWeight: "600", color: C.text, textAlign: "center" }),
        t("Your first project is ready to edit.", { fontSize: "9px", color: C.dim, textAlign: "center" }),
        btn("Open the editor", { width: "100%", fontSize: "9.5px", paddingY: "6px" }),
        t("Take the 2 minute tour", { fontSize: "8.5px", color: C.dim, textAlign: "center" }),
      ], { width: "280px", gap: "8px", alignItems: "stretch" }),
  },
];

export const notificationsKind = { id: "notifications", name: "Notifications", blurb: "Toasts, banners, alerts and notification lists.", variants: variants("notifications", notifications) };
export const modalsKind = { id: "modals", name: "Modals and drawers", blurb: "Dialogs, confirms, sheets and side drawers.", variants: variants("modals", modals) };
export const emptyKind = { id: "empty", name: "Empty states", blurb: "Nothing-yet, error, offline and permission screens.", variants: variants("empty", empty) };
export const onboardingKind = { id: "onboarding", name: "Onboarding", blurb: "First run, checklists, tours and setup steps.", variants: variants("onboarding", onboarding) };
