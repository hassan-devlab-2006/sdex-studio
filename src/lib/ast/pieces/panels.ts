import type { ForgeNode } from "../types";
import {
  C,
  avatar,
  avatarStack,
  badge,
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
  radio,
  row,
  stack,
  t,
  toggle,
  variants,
} from "./primitives";

/**
 * Settings and the navigation that reaches them.
 *
 * Settings panels are the second most-built screen in a real product after the dashboard, and
 * they are all the same skeleton: a list of sections, rows that open or switch, and one primary
 * action. The sidebars are the same idea turned on its side: a rail, a group, an item, a footer.
 */

const settingRow = (title: string, sub: string | null, control: ForgeNode) =>
  row(
    title,
    [
      stack("Copy", [
        t(title, { fontSize: "10.5px", fontWeight: "500", color: C.text }),
        ...(sub ? [t(sub, { fontSize: "8.5px", color: C.dim })] : []),
      ], { gap: "1px" }),
      control,
    ],
    { gap: "10px", paddingY: "6px" },
  );

const sectionHead = (title: string, sub?: string) =>
  stack(`${title} heading`, [
    t(title, { fontSize: "10px", fontWeight: "600", color: C.text }),
    ...(sub ? [t(sub, { fontSize: "8.5px", color: C.dim })] : []),
  ], { gap: "1px" });

const selectRow = (label: string, value: string) =>
  n(
    "Row",
    `${label} select`,
    { gap: "8px", alignItems: "center", justifyContent: "space-between", paddingX: "9px", paddingY: "7px", borderRadius: "7px", borderWidth: "1px", borderColor: C.border, background: C.surface, width: "100%" },
    [t(label, { fontSize: "10px", color: C.muted }), row("Value", [t(value, { fontSize: "10px", color: C.text }), icon("chevron-down", { width: "10px", height: "10px", color: C.dim })], { gap: "6px", width: "fit-content" })],
  );

const settingsNav = (items: string[], activeIndex = 0) =>
  stack("Settings nav", items.map((item, index) => navRow(item, { active: index === activeIndex })), { width: "112px", flex: "none", gap: "2px" });

const settings = [
  {
    name: "Settings panel",
    build: () =>
      panel("Settings panel", [
        sectionHead("Workspace", "Name, address and plan"),
        divider(),
        settingRow("Workspace name", "SDEX Studio", input("SDEX Studio", { width: "140px", paddingY: "5px", fontSize: "10px" })),
        settingRow("Address", "sdex.studio", input("sdex.studio", { width: "140px", paddingY: "5px", fontSize: "10px" })),
        settingRow("Plan", "Pro, renews monthly", ghostBtn("Change", { fontSize: "9.5px", paddingX: "8px", paddingY: "4px" })),
        divider(),
        row("Save row", [t("Changes save automatically", { fontSize: "8.5px", color: C.dim }), btn("Save", { fontSize: "10px", paddingX: "10px", paddingY: "5px" })], { gap: "8px" }),
      ]),
  },
  {
    name: "Settings, two-column",
    build: () =>
      n("Card", "Settings two column", { display: "flex", flexDirection: "row", gap: "0px", width: "360px", padding: "0px", background: C.surface, borderWidth: "1px", borderColor: C.border, borderRadius: "12px", overflow: "hidden" }, [
        n("Stack", "Nav", { display: "flex", flexDirection: "column", gap: "2px", width: "116px", flex: "none", padding: "10px", borderRightWidth: "1px", borderColor: C.line, background: C.canvas }, [
          t("Settings", { fontSize: "9px", fontWeight: "600", letterSpacing: "0.06em", textTransform: "uppercase", color: C.dim, paddingX: "8px", paddingY: "4px" }),
          ...["Account", "Appearance", "Notifications", "Billing"].map((item, index) => navRow(item, { active: index === 0 })),
        ]),
        stack("Content", [
          sectionHead("Account", "Your name and contact address"),
          divider(),
          row("Avatar row", [avatar("HA", "34px"), ghostBtn("Replace", { fontSize: "9.5px", paddingX: "8px", paddingY: "4px" })], { gap: "10px", justifyContent: "flex-start" }),
          n("Stack", "Name field", { gap: "4px", width: "100%" }, [t("Full name", { fontSize: "9.5px", color: C.muted }), input("Hassan", { paddingY: "6px", fontSize: "10px" })]),
          n("Stack", "Email field", { gap: "4px", width: "100%" }, [t("Email", { fontSize: "9.5px", color: C.muted }), input("you@example.com", { paddingY: "6px", fontSize: "10px" })]),
          row("Save", [t("Last saved 2m ago", { fontSize: "8.5px", color: C.dim }), btn("Save changes", { fontSize: "10px", paddingX: "10px", paddingY: "5px" })], { gap: "8px" }),
        ], { flex: "1", padding: "12px", gap: "9px" }),
      ]),
  },
  {
    name: "Settings, appearance",
    build: () =>
      panel("Appearance settings", [
        sectionHead("Appearance", "Theme, accent and density"),
        divider(),
        row("Theme options", [
          n("Box", "Theme light", { display: "flex", flexDirection: "column", gap: "5px", padding: "7px", width: "86px", borderRadius: "8px", borderWidth: "1px", borderColor: C.border }, [n("Box", "Light preview", { width: "100%", height: "22px", borderRadius: "4px", background: C.text }), row("Label", [radio(false), t("Light", { fontSize: "9px", color: C.muted })], { gap: "5px", justifyContent: "flex-start" })]),
          n("Box", "Theme dark", { display: "flex", flexDirection: "column", gap: "5px", padding: "7px", width: "86px", borderRadius: "8px", borderWidth: "1px", borderColor: C.accent }, [n("Box", "Dark preview", { width: "100%", height: "22px", borderRadius: "4px", background: C.canvas, borderWidth: "1px", borderColor: C.border }), row("Label", [radio(true), t("Dark", { fontSize: "9px", color: C.text })], { gap: "5px", justifyContent: "flex-start" })]),
        ], { gap: "8px", justifyContent: "flex-start" }),
        stack("Accent", [
          t("Accent colour", { fontSize: "9.5px", color: C.muted }),
          row("Swatches", [C.accent, C.raised, C.border, C.green, C.amber, C.red].map((color, index) =>
            n("Box", `Swatch ${index + 1}`, { width: "18px", height: "18px", borderRadius: "999px", background: color, borderWidth: index === 0 ? "2px" : "0px", borderColor: C.text }),
          ), { gap: "7px", justifyContent: "flex-start" }),
        ], { gap: "6px" }),
        row("Density", [t("Compact", { fontSize: "9.5px", color: C.muted }), toggle(false)], { gap: "8px" }),
        row("Reduce motion", [t("Fewer animations", { fontSize: "9.5px", color: C.muted }), toggle(true)], { gap: "8px" }),
      ]),
  },
  {
    name: "Settings, notifications",
    build: () =>
      panel("Notification settings", [
        sectionHead("Notifications", "Choose what reaches you"),
        divider(),
        settingRow("Project updates", "Builds, deploys and failures", toggle(true)),
        settingRow("Comments", "Replies and mentions", toggle(true)),
        settingRow("Weekly summary", "Every Monday morning", toggle(false)),
        settingRow("Product news", "New templates and features", toggle(false)),
        divider(),
        row("Channel", [t("Send to", { fontSize: "9.5px", color: C.muted }), row("Channel chips", [chip("Email", true), chip("Push")], { gap: "5px", width: "fit-content" })], { gap: "8px" }),
      ]),
  },
  {
    name: "Settings, privacy",
    build: () =>
      panel("Privacy settings", [
        sectionHead("Privacy", "Who can see your work"),
        divider(),
        settingRow("Public profile", "Anyone with the link", toggle(false)),
        settingRow("Show my projects", "On your profile page", toggle(true)),
        settingRow("Search engines", "Let projects be indexed", toggle(false)),
        divider(),
        row("Blocked", [stack("Blocked copy", [t("Blocked accounts", { fontSize: "10.5px", color: C.text }), t("2 people", { fontSize: "8.5px", color: C.dim })], { gap: "1px" }), icon("chevron-right", { width: "11px", height: "11px", color: C.dim })], { gap: "8px" }),
        row("Export data", [t("Download everything", { fontSize: "10px", color: C.muted }), ghostBtn("Export", { fontSize: "9.5px", paddingX: "8px", paddingY: "4px" })], { gap: "8px" }),
      ]),
  },
  {
    name: "Settings, billing",
    build: () =>
      panel("Billing settings", [
        sectionHead("Billing", "Plan and payment"),
        divider(),
        n("Card", "Plan card", { display: "flex", flexDirection: "column", gap: "6px", padding: "10px", borderRadius: "9px", background: C.canvas, borderWidth: "1px", borderColor: C.border, width: "100%" }, [
          row("Plan row", [t("Pro", { fontSize: "11px", fontWeight: "600", color: C.text }), badge("Active", { background: C.accent, color: C.onAccent, borderColor: C.accent, fontSize: "8.5px" })]),
          t("$12 / month · renews 12 Jan", { fontSize: "9px", color: C.dim }),
          progress("68%", { marginTop: "2px" }),
          t("18 of 30 projects used", { fontSize: "8.5px", color: C.dim }),
        ]),
        row("Payment method", [
          row("Card", [icon("credit-card", { width: "13px", height: "13px", color: C.muted }), t("Visa ending 4242", { fontSize: "10px", color: C.text })]),
          ghostBtn("Update", { fontSize: "9.5px", paddingX: "8px", paddingY: "4px" }),
        ], { gap: "8px" }),
        divider(),
        caption("Invoices"),
        ...[["Jan 2026", "$12.00"], ["Dec 2025", "$12.00"]].map(([month, amount]) =>
          row(`Invoice ${month}`, [t(month, { fontSize: "9.5px", color: C.muted }), row("Amount", [t(amount, { fontSize: "9.5px", color: C.text }), icon("download", { width: "11px", height: "11px", color: C.dim })], { gap: "6px", width: "fit-content" })], { gap: "8px" }),
        ),
      ]),
  },
  {
    name: "Settings, team",
    build: () =>
      panel("Team settings", [
        row("Team heading", [sectionHead("Team", "3 members"), ghostBtn("Invite", { fontSize: "9.5px", paddingX: "8px", paddingY: "4px" })]),
        divider(),
        listRow("Owner", "Hassan", "Owner · you", { trailing: [badge("Owner", { fontSize: "8px" })] }),
        listRow("Editor", "Mariam Adel", "mariam@studio.co", { trailing: [selectRow("Role", "Editor")] }),
        listRow("Viewer", "Youssef", "Pending invite", { trailing: [ghostBtn("Resend", { fontSize: "9px", paddingX: "7px", paddingY: "3px" })] }),
        divider(),
        row("Invite row", [input("name@company.com", { flex: "1", paddingY: "6px", fontSize: "10px" }), btn("Send", { fontSize: "10px", paddingX: "10px", paddingY: "6px" })], { gap: "6px" }),
      ]),
  },
  {
    name: "Settings, integrations",
    build: () =>
      panel("Integration settings", [
        sectionHead("Integrations", "Connected tools"),
        divider(),
        listRow("Figma", "Figma", "Import frames as pages", { iconName: "layers", trailing: [badge("Connected", { fontSize: "8px" })] }),
        listRow("GitHub", "GitHub", "Push exported code", { iconName: "git-branch", trailing: [badge("Connected", { fontSize: "8px" })] }),
        listRow("Slack", "Slack", "Post build updates", { iconName: "message", trailing: [ghostBtn("Connect", { fontSize: "9px", paddingX: "7px", paddingY: "3px" })] }),
        listRow("Notion", "Notion", "Sync the changelog", { iconName: "file", trailing: [ghostBtn("Connect", { fontSize: "9px", paddingX: "7px", paddingY: "3px" })] }),
      ]),
  },
  {
    name: "Settings, API keys",
    build: () =>
      panel("API key settings", [
        row("Keys heading", [sectionHead("API keys", "For agents and scripts"), btn("Create", { fontSize: "9.5px", paddingX: "9px", paddingY: "5px" })]),
        divider(),
        n("Stack", "Key row", { gap: "5px", width: "100%", padding: "9px", borderRadius: "8px", background: C.canvas, borderWidth: "1px", borderColor: C.border }, [
          row("Key name", [t("Studio agent", { fontSize: "10px", color: C.text, fontWeight: "500" }), badge("Live", { fontSize: "8px" })]),
          row("Key value", [t("sk_live_••••••••4f2a", { fontSize: "9px", color: C.dim }), row("Key actions", [icon("eye", { width: "11px", height: "11px", color: C.dim }), icon("copy", { width: "11px", height: "11px", color: C.dim }), icon("trash", { width: "11px", height: "11px", color: C.dim })], { gap: "7px", width: "fit-content" })]),
          t("Created 2 Dec · last used 4m ago", { fontSize: "8.5px", color: C.dim }),
        ]),
        n("Stack", "Key row revoked", { gap: "4px", width: "100%", padding: "9px", borderRadius: "8px", borderWidth: "1px", borderColor: C.border, borderStyle: "dashed" }, [
          row("Key name", [t("Old laptop", { fontSize: "10px", color: C.muted }), badge("Revoked", { fontSize: "8px" })]),
          t("Revoked 28 Nov", { fontSize: "8.5px", color: C.dim }),
        ]),
      ]),
  },
  {
    name: "Settings, danger zone",
    build: () =>
      panel("Danger zone", [
        sectionHead("Danger zone", "These cannot be undone"),
        divider(),
        n("Card", "Transfer", { display: "flex", flexDirection: "column", gap: "6px", padding: "10px", width: "100%", borderRadius: "9px", borderWidth: "1px", borderColor: C.border }, [
          t("Transfer ownership", { fontSize: "10.5px", fontWeight: "500", color: C.text }),
          t("Hand this workspace to another member.", { fontSize: "8.5px", color: C.dim }),
          ghostBtn("Transfer", { fontSize: "9.5px", paddingX: "8px", paddingY: "4px", width: "fit-content" }),
        ]),
        n("Card", "Delete workspace", { display: "flex", flexDirection: "column", gap: "6px", padding: "10px", width: "100%", borderRadius: "9px", borderWidth: "1px", borderColor: C.border }, [
          t("Delete this workspace", { fontSize: "10.5px", fontWeight: "500", color: C.red }),
          t("Removes every project, file and key.", { fontSize: "8.5px", color: C.dim }),
          btn("Delete", { background: C.red, color: C.text, fontSize: "9.5px", paddingX: "9px", paddingY: "4px", width: "fit-content" }),
        ]),
      ]),
  },
  {
    name: "Settings, profile",
    build: () =>
      panel("Profile settings", [
        row("Profile heading", [avatar("HA", "40px"), stack("Name", [t("Hassan", { fontSize: "11px", fontWeight: "600", color: C.text }), t("sdex.studio/hassan", { fontSize: "8.5px", color: C.dim })], { gap: "1px" })], { gap: "10px", justifyContent: "flex-start" }),
        divider(),
        n("Stack", "Bio field", { gap: "4px", width: "100%" }, [
          t("Bio", { fontSize: "9.5px", color: C.muted }),
          n("Box", "Bio input", { display: "block", width: "100%", minHeight: "48px", padding: "8px", borderRadius: "8px", borderWidth: "1px", borderColor: C.border, background: C.surface }, [t("Building interfaces that swap.", { fontSize: "9.5px", color: C.dim })]),
        ]),
        n("Stack", "Links field", { gap: "4px", width: "100%" }, [t("Links", { fontSize: "9.5px", color: C.muted }), input("https://", { paddingY: "6px", fontSize: "10px" })]),
        row("Save row", [t("Public profile", { fontSize: "8.5px", color: C.dim }), btn("Save", { fontSize: "10px", paddingX: "10px", paddingY: "5px" })], { gap: "8px" }),
      ]),
  },
  {
    name: "Settings, compact list",
    build: () =>
      panel("Compact settings", [
        ...[["Account", "Name, email, photo"], ["Appearance", "Dark, compact"], ["Notifications", "Email only"], ["Billing", "Pro, $12/month"], ["Team", "3 members"], ["API keys", "1 active"]].map(([title, sub]) =>
          listRow(title, title, sub, { trailing: [icon("chevron-right", { width: "11px", height: "11px", color: C.dim })] }),
        ),
      ], { gap: "2px" }),
  },
  {
    name: "Settings, language and region",
    build: () =>
      panel("Region settings", [
        sectionHead("Language and region", "Applies to dates and prices"),
        divider(),
        selectRow("Language", "English"),
        selectRow("Region", "Egypt"),
        selectRow("Time zone", "Africa/Cairo"),
        selectRow("Currency", "USD"),
        selectRow("First day of week", "Sunday"),
        row("Auto detect", [t("Use my device settings", { fontSize: "9.5px", color: C.muted }), toggle(true)], { gap: "8px", paddingTop: "4px" }),
      ]),
  },
  {
    name: "Settings, security",
    build: () =>
      panel("Security settings", [
        sectionHead("Security", "Sign-in and sessions"),
        divider(),
        n("Card", "Two factor", { display: "flex", flexDirection: "column", gap: "6px", padding: "10px", width: "100%", borderRadius: "9px", background: C.canvas, borderWidth: "1px", borderColor: C.border }, [
          row("Two factor row", [row("Label", [icon("shield", { width: "12px", height: "12px", color: C.muted }), t("Two-factor authentication", { fontSize: "10px", color: C.text })]), badge("On", { fontSize: "8px" })]),
          t("Authenticator app · added 12 Nov", { fontSize: "8.5px", color: C.dim }),
        ]),
        caption("Sessions"),
        listRow("Session current", "This browser", "Cairo · now", { iconName: "globe", trailing: [badge("Current", { fontSize: "8px" })] }),
        listRow("Session phone", "iPhone", "Cairo · 2h ago", { iconName: "phone", trailing: [ghostBtn("Revoke", { fontSize: "9px", paddingX: "7px", paddingY: "3px" })] }),
        row("Password row", [t("Password", { fontSize: "10px", color: C.text }), ghostBtn("Change", { fontSize: "9.5px", paddingX: "8px", paddingY: "4px" })], { gap: "8px", paddingTop: "2px" }),
      ]),
  },
  {
    name: "Settings, permissions",
    build: () => {
      const cell = (on: boolean, index: number) =>
        n("Box", `Cell ${index + 1}`, { display: "flex", alignItems: "center", justifyContent: "center", width: "34px", height: "16px" }, [
          on ? icon("check", { width: "10px", height: "10px", color: C.muted }) : icon("minus", { width: "10px", height: "10px", color: C.border }),
        ]);
      const roleRow = (label: string, view: boolean, edit: boolean, admin: boolean) =>
        row(`Permission ${label}`, [t(label, { fontSize: "9.5px", color: C.muted, flex: "1" }), cell(view, 0), cell(edit, 1), cell(admin, 2)], { gap: "4px" });
      return panel("Permissions settings", [
        row("Permissions heading", [sectionHead("Permissions", "What each role can do"), badge("3 roles", { fontSize: "8px" })]),
        divider(),
        row("Permission head", [n("Box", "Spacer", { width: "10px", height: "10px", flex: "1" }), t("View", { fontSize: "8px", color: C.dim, width: "34px", textAlign: "center" }), t("Edit", { fontSize: "8px", color: C.dim, width: "34px", textAlign: "center" }), t("Admin", { fontSize: "8px", color: C.dim, width: "34px", textAlign: "center" })]),
        roleRow("View projects", true, true, true),
        roleRow("Edit pages", true, true, true),
        roleRow("Publish", false, true, true),
        roleRow("Invite people", false, false, true),
        divider(),
        row("Permission note", [t("Owners can always do everything", { fontSize: "8.5px", color: C.dim }), ghostBtn("Edit roles", { fontSize: "9px", paddingX: "8px", paddingY: "4px" })], { gap: "8px" }),
      ]);
    },
  },
  {
    name: "Settings, workspace",
    build: () =>
      panel("Workspace settings", [
        sectionHead("Workspace", "Identity and access"),
        divider(),
        row("Logo row", [
          n("Box", "Logo tile", { display: "flex", alignItems: "center", justifyContent: "center", width: "38px", height: "38px", borderRadius: "10px", background: C.raised }, [icon("box", { width: "16px", height: "16px", color: C.text })]),
          stack("Logo actions", [ghostBtn("Upload", { fontSize: "9.5px", paddingX: "8px", paddingY: "4px" }), t("PNG or SVG, 512px", { fontSize: "8px", color: C.dim })], { gap: "3px" }),
        ], { gap: "10px", justifyContent: "flex-start" }),
        n("Stack", "Slug field", { gap: "4px", width: "100%" }, [
          t("Workspace address", { fontSize: "9.5px", color: C.muted }),
          n("Row", "Slug input", { gap: "0px", alignItems: "center", width: "100%", borderRadius: "8px", borderWidth: "1px", borderColor: C.border, background: C.surface, paddingX: "9px", paddingY: "6px" }, [
            t("sdex.studio/", { fontSize: "9.5px", color: C.dim }),
            t("hassan", { fontSize: "9.5px", color: C.text }),
          ]),
        ]),
        row("Visibility", [stack("Visibility copy", [t("Private workspace", { fontSize: "10px", color: C.text }), t("Only invited members", { fontSize: "8.5px", color: C.dim })], { gap: "1px" }), toggle(true)], { gap: "8px" }),
      ]),
  },
];

/* ---------------------------------------------------------------- sidebars */

const brand = (label = "SDEX", sub = "Studio") =>
  row("Brand", [
    n("Box", "Brand mark", { display: "flex", alignItems: "center", justifyContent: "center", width: "22px", height: "22px", borderRadius: "7px", background: C.accent }, [t("S", { fontSize: "10px", fontWeight: "700", color: C.onAccent })]),
    stack("Brand text", [t(label, { fontSize: "10.5px", fontWeight: "600", color: C.text }), t(sub, { fontSize: "8px", color: C.dim })], { gap: "0px" }),
  ], { gap: "7px", justifyContent: "flex-start", width: "fit-content" });

const sidebarFooter = () =>
  row("Sidebar footer", [
    avatar("HA", "22px"),
    stack("User", [t("Hassan", { fontSize: "9.5px", color: C.text }), t("Pro plan", { fontSize: "8px", color: C.dim })], { gap: "0px" }),
    icon("chevrons-left", { width: "11px", height: "11px", color: C.dim }),
  ], { gap: "7px", paddingTop: "8px", borderTopWidth: "1px", borderColor: C.line });

const sidebars = [
  {
    name: "Sidebar panel",
    build: () =>
      n("Stack", "Sidebar panel", { display: "flex", flexDirection: "column", justifyContent: "space-between", gap: "14px", width: "210px", minHeight: "300px", padding: "11px", background: C.surface, borderWidth: "1px", borderColor: C.border, borderRadius: "12px" }, [
        stack("Top", [
          brand(),
          stack("Nav", [navRow("Home", { iconName: "home", active: true }), navRow("Projects", { iconName: "folder" }), navRow("Templates", { iconName: "layers" }), navRow("Characters", { iconName: "users" }), navRow("Settings", { iconName: "settings" })], { gap: "2px" }),
        ], { gap: "12px" }),
        sidebarFooter(),
      ]),
  },
  {
    name: "Sidebar, icon rail",
    build: () =>
      n("Stack", "Icon rail", { display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "space-between", gap: "10px", width: "52px", minHeight: "300px", paddingY: "11px", background: C.surface, borderWidth: "1px", borderColor: C.border, borderRadius: "12px" }, [
        n("Box", "Rail mark", { display: "flex", alignItems: "center", justifyContent: "center", width: "26px", height: "26px", borderRadius: "8px", background: C.accent }, [t("S", { fontSize: "11px", fontWeight: "700", color: C.onAccent })]),
        stack("Rail icons", [
          icon("home", { width: "15px", height: "15px", color: C.text }),
          icon("folder", { width: "15px", height: "15px", color: C.dim }),
          icon("layers", { width: "15px", height: "15px", color: C.dim }),
          icon("users", { width: "15px", height: "15px", color: C.dim }),
          icon("settings", { width: "15px", height: "15px", color: C.dim }),
        ], { gap: "16px", alignItems: "center" }),
        icon("chevrons-right", { width: "14px", height: "14px", color: C.dim }),
      ]),
  },
  {
    name: "Sidebar, grouped",
    build: () =>
      n("Stack", "Grouped sidebar", { display: "flex", flexDirection: "column", gap: "12px", width: "210px", minHeight: "300px", padding: "11px", background: C.surface, borderWidth: "1px", borderColor: C.border, borderRadius: "12px" }, [
        brand(),
        stack("Workspace group", [caption("Workspace"), navRow("Overview", { iconName: "home", active: true }), navRow("Projects", { iconName: "folder" }), navRow("Library", { iconName: "layers" })], { gap: "2px" }),
        stack("Build group", [caption("Build"), navRow("Templates", { iconName: "grid" }), navRow("Characters", { iconName: "users" }), navRow("Assets", { iconName: "image" })], { gap: "2px" }),
        stack("Account group", [caption("Account"), navRow("Billing", { iconName: "credit-card" }), navRow("Settings", { iconName: "settings" })], { gap: "2px" }),
      ]),
  },
  {
    name: "Sidebar, with search",
    build: () =>
      n("Stack", "Search sidebar", { display: "flex", flexDirection: "column", gap: "10px", width: "210px", minHeight: "300px", padding: "11px", background: C.surface, borderWidth: "1px", borderColor: C.border, borderRadius: "12px" }, [
        brand(),
        row("Search box", [icon("search", { width: "11px", height: "11px", color: C.dim }), t("Search projects", { fontSize: "9.5px", color: C.dim, flex: "1" }), kbd("⌘K")], { gap: "6px", paddingX: "8px", paddingY: "6px", borderRadius: "7px", borderWidth: "1px", borderColor: C.border, background: C.canvas }),
        stack("Nav", [navRow("Home", { iconName: "home" }), navRow("Recent", { iconName: "clock", active: true }), navRow("Starred", { iconName: "star" }), navRow("Shared with me", { iconName: "users" })], { gap: "2px" }),
        divider(),
        stack("Recent list", [t("Today", { fontSize: "8.5px", color: C.dim }), navRow("SaaS Dashboard"), navRow("Cafe landing"), navRow("Chat app")], { gap: "1px" }),
      ]),
  },
  {
    name: "Sidebar, workspace switcher",
    build: () =>
      n("Stack", "Switcher sidebar", { display: "flex", flexDirection: "column", gap: "12px", width: "210px", minHeight: "300px", padding: "11px", background: C.surface, borderWidth: "1px", borderColor: C.border, borderRadius: "12px" }, [
        n("Row", "Workspace switcher", { gap: "8px", alignItems: "center", padding: "7px", borderRadius: "8px", background: C.raised, width: "100%" }, [
          n("Box", "Workspace mark", { display: "flex", alignItems: "center", justifyContent: "center", width: "22px", height: "22px", borderRadius: "6px", background: C.accent }, [t("S", { fontSize: "10px", fontWeight: "700", color: C.onAccent })]),
          stack("Workspace name", [t("SDEX Studio", { fontSize: "10px", fontWeight: "600", color: C.text }), t("Personal", { fontSize: "8px", color: C.dim })], { gap: "0px" }),
          icon("chevron-down", { width: "11px", height: "11px", color: C.dim }),
        ], { justifyContent: "space-between" }),
        stack("Nav", [navRow("Projects", { iconName: "folder", active: true }), navRow("Templates", { iconName: "layers" }), navRow("Members", { iconName: "users" }), navRow("Usage", { iconName: "chart" })], { gap: "2px" }),
        divider(),
        stack("Create", [navRow("New project", { iconName: "plus" }), navRow("Invite member", { iconName: "user-plus" })], { gap: "2px" }),
      ]),
  },
  {
    name: "Sidebar, with counts",
    build: () =>
      n("Stack", "Count sidebar", { display: "flex", flexDirection: "column", gap: "10px", width: "210px", minHeight: "300px", padding: "11px", background: C.surface, borderWidth: "1px", borderColor: C.border, borderRadius: "12px" }, [
        brand(),
        stack("Nav", [
          navRow("Inbox", { iconName: "message", active: true, count: "12" }),
          navRow("Assigned", { iconName: "user-check", count: "4" }),
          navRow("Mentions", { iconName: "at-sign", count: "2" }),
          navRow("Drafts", { iconName: "file", count: "7" }),
          navRow("Archive", { iconName: "package" }),
        ], { gap: "2px" }),
        divider(),
        stack("Labels", [caption("Labels"), navRow("Design", { count: "3" }), navRow("Bugs", { count: "1" })], { gap: "2px" }),
      ]),
  },
  {
    name: "Sidebar, upgrade footer",
    build: () =>
      n("Stack", "Upgrade sidebar", { display: "flex", flexDirection: "column", justifyContent: "space-between", gap: "12px", width: "210px", minHeight: "300px", padding: "11px", background: C.surface, borderWidth: "1px", borderColor: C.border, borderRadius: "12px" }, [
        stack("Top", [brand(), stack("Nav", [navRow("Home", { iconName: "home", active: true }), navRow("Projects", { iconName: "folder" }), navRow("Team", { iconName: "users" })], { gap: "2px" })], { gap: "12px" }),
        n("Card", "Upgrade card", { display: "flex", flexDirection: "column", gap: "6px", padding: "9px", width: "100%", borderRadius: "9px", background: C.raised, borderWidth: "1px", borderColor: C.border }, [
          row("Upgrade title", [icon("zap", { width: "11px", height: "11px", color: C.text }), t("Go Pro", { fontSize: "10px", fontWeight: "600", color: C.text })]),
          t("Unlimited projects and agent runs.", { fontSize: "8.5px", color: C.dim }),
          btn("Upgrade", { fontSize: "9.5px", paddingX: "9px", paddingY: "5px", width: "100%" }),
        ]),
      ]),
  },
  {
    name: "Sidebar, nested tree",
    build: () =>
      n("Stack", "Tree sidebar", { display: "flex", flexDirection: "column", gap: "6px", width: "210px", minHeight: "300px", padding: "11px", background: C.surface, borderWidth: "1px", borderColor: C.border, borderRadius: "12px" }, [
        row("Tree header", [t("Pages", { fontSize: "10px", fontWeight: "600", color: C.text }), icon("plus", { width: "11px", height: "11px", color: C.dim })]),
        divider(),
        stack("Tree", [
          navRow("Home", { iconName: "chevron-down", active: true }),
          navRow("Hero", { style: { paddingLeft: "20px" } }),
          navRow("Pricing", { style: { paddingLeft: "20px" } }),
          navRow("Footer", { style: { paddingLeft: "20px" } }),
          navRow("Dashboard", { iconName: "chevron-right" }),
          navRow("Settings", { iconName: "chevron-right" }),
          navRow("Auth", { iconName: "chevron-right" }),
        ], { gap: "1px" }),
      ]),
  },
  {
    name: "Sidebar, dual rail and panel",
    build: () =>
      n("Row", "Dual sidebar", { display: "flex", alignItems: "stretch", gap: "0px", width: "300px", minHeight: "300px", background: C.surface, borderWidth: "1px", borderColor: C.border, borderRadius: "12px", overflow: "hidden" }, [
        n("Stack", "Rail", { display: "flex", flexDirection: "column", alignItems: "center", gap: "14px", width: "44px", flex: "none", paddingY: "12px", background: C.canvas, borderRightWidth: "1px", borderColor: C.line }, [
          n("Box", "Rail mark", { display: "flex", alignItems: "center", justifyContent: "center", width: "22px", height: "22px", borderRadius: "7px", background: C.accent }, [t("S", { fontSize: "10px", fontWeight: "700", color: C.onAccent })]),
          icon("home", { width: "14px", height: "14px", color: C.text }),
          icon("folder", { width: "14px", height: "14px", color: C.dim }),
          icon("layers", { width: "14px", height: "14px", color: C.dim }),
          icon("settings", { width: "14px", height: "14px", color: C.dim }),
        ]),
        stack("Panel", [caption("Projects"), navRow("All projects", { active: true }), navRow("SaaS Dashboard"), navRow("Cafe landing"), navRow("Chat app"), navRow("Portfolio")], { flex: "1", gap: "1px", padding: "10px" }),
      ]),
  },
  {
    name: "Sidebar, floating card",
    build: () =>
      n("Stack", "Floating sidebar", { display: "flex", flexDirection: "column", gap: "10px", width: "200px", minHeight: "280px", padding: "10px", background: C.surface, borderWidth: "1px", borderColor: C.border, borderRadius: "16px", boxShadow: "0 24px 60px rgba(0,0,0,0.55)" }, [
        brand(),
        stack("Nav", [navRow("Overview", { iconName: "home", active: true }), navRow("Analytics", { iconName: "chart" }), navRow("Reports", { iconName: "file" }), navRow("Team", { iconName: "users" })], { gap: "2px" }),
        divider(),
        navRow("Help", { iconName: "help-circle" }),
      ]),
  },
  {
    name: "Sidebar, storage meter",
    build: () =>
      n("Stack", "Storage sidebar", { display: "flex", flexDirection: "column", justifyContent: "space-between", gap: "12px", width: "210px", minHeight: "300px", padding: "11px", background: C.surface, borderWidth: "1px", borderColor: C.border, borderRadius: "12px" }, [
        stack("Top", [brand(), stack("Nav", [navRow("Files", { iconName: "folder", active: true }), navRow("Shared", { iconName: "users" }), navRow("Trash", { iconName: "trash" })], { gap: "2px" })], { gap: "12px" }),
        stack("Storage", [
          row("Storage label", [t("Storage", { fontSize: "9px", color: C.muted }), t("6.4 / 10 GB", { fontSize: "9px", color: C.dim })]),
          progress("64%"),
          ghostBtn("Manage", { fontSize: "9px", paddingX: "8px", paddingY: "4px", width: "100%" }),
        ], { gap: "6px" }),
      ]),
  },
  {
    name: "Sidebar, minimal",
    build: () =>
      n("Stack", "Minimal sidebar", { display: "flex", flexDirection: "column", gap: "9px", width: "170px", minHeight: "260px", padding: "10px" }, [
        t("SDEX", { fontSize: "10px", fontWeight: "700", letterSpacing: "0.1em", color: C.text }),
        stack("Nav", [navRow("Home", { active: true }), navRow("Projects"), navRow("Templates"), navRow("Settings")], { gap: "1px" }),
      ]),
  },
  {
    name: "Sidebar, project list",
    build: () =>
      n("Stack", "Project list sidebar", { display: "flex", flexDirection: "column", gap: "8px", width: "210px", minHeight: "300px", padding: "11px", background: C.surface, borderWidth: "1px", borderColor: C.border, borderRadius: "12px" }, [
        row("Projects header", [t("Projects", { fontSize: "10px", fontWeight: "600", color: C.text }), icon("plus", { width: "11px", height: "11px", color: C.dim })]),
        input("Filter", { paddingY: "5px", fontSize: "9.5px" }),
        stack("Project rows", [
          listRow("P1", "SaaS Dashboard", "Edited 2h ago", { style: { paddingX: "6px", paddingY: "5px", borderRadius: "7px", background: C.raised } }),
          listRow("P2", "Cafe landing", "Edited yesterday", { style: { paddingX: "6px", paddingY: "5px" } }),
          listRow("P3", "Chat app", "Edited Mon", { style: { paddingX: "6px", paddingY: "5px" } }),
          listRow("P4", "Portfolio", "Edited 12 Nov", { style: { paddingX: "6px", paddingY: "5px" } }),
        ], { gap: "2px" }),
      ]),
  },
  {
    name: "Sidebar, docs navigation",
    build: () =>
      n("Stack", "Docs sidebar", { display: "flex", flexDirection: "column", gap: "10px", width: "200px", minHeight: "300px", padding: "11px", background: C.surface, borderWidth: "1px", borderColor: C.border, borderRadius: "12px" }, [
        row("Docs header", [icon("file", { width: "12px", height: "12px", color: C.muted }), t("Documentation", { fontSize: "10px", fontWeight: "600", color: C.text })]),
        divider(),
        stack("Getting started", [caption("Getting started"), navRow("Install", { active: true }), navRow("First project"), navRow("Canvas basics")], { gap: "1px" }),
        stack("Building", [caption("Building"), navRow("Elements"), navRow("Swapping parts"), navRow("Export")], { gap: "1px" }),
        stack("Reference", [caption("Reference"), navRow("API keys"), navRow("Agents")], { gap: "1px" }),
      ]),
  },
];

/* ------------------------------------------------------------ sidebar items */

const sidebarItems = [
  { name: "Nav item", build: () => n("Stack", "Nav item", { width: "200px", padding: "6px" }, [navRow("Overview")]) },
  { name: "Nav item, active", build: () => n("Stack", "Active nav item", { width: "200px", padding: "6px" }, [navRow("Overview", { active: true })]) },
  { name: "Nav item with icon", build: () => n("Stack", "Icon nav item", { width: "200px", padding: "6px" }, [navRow("Projects", { iconName: "folder" })]) },
  { name: "Nav item with count", build: () => n("Stack", "Count nav item", { width: "200px", padding: "6px" }, [navRow("Inbox", { iconName: "message", count: "12" })]) },
  { name: "Nav item with chevron", build: () => n("Stack", "Chevron nav item", { width: "200px", padding: "6px" }, [navRow("Settings", { iconName: "settings", chevron: true })]) },
  { name: "Nested nav item", build: () => n("Stack", "Nested nav item", { width: "200px", padding: "6px" }, [navRow("Pricing", { style: { paddingLeft: "24px" } }), navRow("Footer", { style: { paddingLeft: "24px" }, active: true })]) },
  { name: "Section label", build: () => n("Stack", "Section label", { width: "200px", padding: "6px", gap: "4px" }, [caption("Workspace"), navRow("Overview", { iconName: "home" })]) },
  { name: "Nav item with avatar", build: () => n("Stack", "Avatar nav item", { width: "200px", padding: "6px" }, [row("Team row", [row("Person", [avatar("MA", "20px"), t("Mariam Adel", { fontSize: "10.5px", color: C.muted })], { gap: "7px", justifyContent: "flex-start", width: "fit-content" }), badge("Admin", { fontSize: "8px" })], { gap: "8px", paddingX: "8px", paddingY: "6px", borderRadius: "7px" })]) },
  { name: "Danger nav item", build: () => n("Stack", "Danger nav item", { width: "200px", padding: "6px" }, [navRow("Delete project", { iconName: "trash", danger: true })]) },
  { name: "Nav item with switch", build: () => n("Stack", "Switch nav item", { width: "200px", padding: "6px" }, [row("Toggle row", [row("Label", [icon("moon", { width: "12px", height: "12px", color: C.muted }), t("Dark mode", { fontSize: "10.5px", color: C.muted })]), toggle(true)], { gap: "8px", paddingX: "8px", paddingY: "6px", borderRadius: "7px" })]) },
];

export const settingsKind = { id: "settings", name: "Settings", blurb: "Settings screens: sections, toggles, billing, keys and danger zones.", variants: variants("settings", settings) };
export const sidebarKind = { id: "sidebar", name: "Sidebars", blurb: "Navigation shells: rails, grouped panels, trees and switchers.", variants: variants("sidebar", sidebars) };
export const sidebarItemKind = { id: "sidebar-items", name: "Sidebar items", blurb: "The rows a sidebar is built from, in every state.", variants: variants("sidebar-items", sidebarItems) };
