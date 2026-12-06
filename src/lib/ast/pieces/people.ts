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
  listRow,
  n,
  panel,
  progress,
  row,
  stack,
  t,
  toggle,
  variants,
} from "./primitives";

/**
 * People and the things they leave behind: profile panels, comment threads, activity and media.
 *
 * These are the pieces a product uses to feel inhabited. They stay empty of names on purpose —
 * initials and placeholders — so a person fills them with their own world.
 */

const profile = [
  {
    name: "Profile card",
    build: () =>
      panel("Profile card", [
        row("Profile top", [avatar("HA", "42px"), row("Profile actions", [ghostBtn("Follow", { fontSize: "9px", paddingX: "9px", paddingY: "4px" }), iconBtn("more-horizontal", { width: "22px", height: "22px" })], { gap: "6px", width: "fit-content" })], { justifyContent: "flex-start", gap: "10px" }),
        stack("Identity", [t("Hassan", { fontSize: "12px", fontWeight: "600", color: C.text }), t("@hassan · Hurghada", { fontSize: "8.5px", color: C.dim }), t("Building interfaces that swap.", { fontSize: "9px", color: C.muted })], { gap: "2px" }),
        row("Profile stats", [stack("Stat one", [t("12", { fontSize: "10px", fontWeight: "600", color: C.text }), t("Projects", { fontSize: "8px", color: C.dim })], { gap: "0px" }), stack("Stat two", [t("48", { fontSize: "10px", fontWeight: "600", color: C.text }), t("Pieces", { fontSize: "8px", color: C.dim })], { gap: "0px" }), stack("Stat three", [t("3", { fontSize: "10px", fontWeight: "600", color: C.text }), t("Teams", { fontSize: "8px", color: C.dim })], { gap: "0px" })], { gap: "18px", justifyContent: "flex-start", paddingTop: "4px" }),
      ], { width: "270px", gap: "9px" }),
  },
  {
    name: "Account menu",
    build: () =>
      n("Stack", "Account menu", { width: "220px", gap: "0px", padding: "5px", background: C.surface, borderWidth: "1px", borderColor: C.border, borderRadius: "10px", boxShadow: "0 18px 44px -16px rgba(0,0,0,0.60)" }, [
        row("Account head", [avatar("HA", "26px"), stack("Identity", [t("Hassan", { fontSize: "9.5px", fontWeight: "600", color: C.text }), t("you@example.com", { fontSize: "8px", color: C.dim })], { gap: "0px" })], { gap: "8px", padding: "7px", justifyContent: "flex-start" }),
        divider({ marginTop: "3px", marginBottom: "3px" }),
        ...[["Profile", "user"], ["Settings", "settings"], ["Billing", "credit-card"], ["Help", "help-circle"]].map(([label, iconName]) =>
          row(`Account ${label}`, [icon(iconName, { width: "11px", height: "11px", color: C.muted }), t(label, { fontSize: "9.5px", color: C.text, flex: "1" })], { gap: "8px", paddingX: "8px", paddingY: "6px", borderRadius: "6px" }),
        ),
        divider({ marginTop: "3px", marginBottom: "3px" }),
        row("Account sign out", [icon("arrow-left", { width: "11px", height: "11px", color: C.muted }), t("Sign out", { fontSize: "9.5px", color: C.muted, flex: "1" })], { gap: "8px", paddingX: "8px", paddingY: "6px", borderRadius: "6px" }),
      ]),
  },
  {
    name: "Profile header with cover",
    build: () =>
      n("Stack", "Profile header", { width: "320px", gap: "0px", background: C.surface, borderWidth: "1px", borderColor: C.border, borderRadius: "12px", overflow: "hidden" }, [
        n("Box", "Cover", { width: "100%", height: "62px", background: "linear-gradient(150deg, #1b1b21 0%, #101014 100%)", borderBottomWidth: "1px", borderColor: C.line }),
        stack("Profile body", [
          row("Avatar row", [avatar("HA", "44px", { marginTop: "-22px", borderWidth: "3px", borderColor: C.surface }), ghostBtn("Edit profile", { fontSize: "9px", paddingX: "9px", paddingY: "4px" })], { gap: "8px", alignItems: "flex-end" }),
          stack("Identity", [t("Hassan", { fontSize: "12px", fontWeight: "600", color: C.text }), t("@hassan · joined Nov 2026", { fontSize: "8.5px", color: C.dim })], { gap: "1px" }),
          row("Profile meta", [badge("Pro", { fontSize: "8px" }), badge("Egypt", { fontSize: "8px" })], { gap: "5px", justifyContent: "flex-start" }),
        ], { gap: "7px", padding: "12px" }),
      ]),
  },
  {
    name: "Team member card",
    build: () =>
      n("Card", "Team member", { display: "flex", flexDirection: "column", alignItems: "center", gap: "6px", width: "150px", padding: "14px", background: C.surface, borderWidth: "1px", borderColor: C.border, borderRadius: "11px" }, [
        avatar("MA", "40px"),
        t("Mariam Adel", { fontSize: "10px", fontWeight: "600", color: C.text, textAlign: "center" }),
        t("Product designer", { fontSize: "8.5px", color: C.dim, textAlign: "center" }),
        row("Member socials", [icon("globe", { width: "11px", height: "11px", color: C.dim }), icon("mail", { width: "11px", height: "11px", color: C.dim }), icon("at-sign", { width: "11px", height: "11px", color: C.dim })], { gap: "8px", justifyContent: "center" }),
      ]),
  },
  {
    name: "User row",
    build: () =>
      row("User row", [
        row("Person", [avatar("YH", "26px"), stack("Identity", [t("Youssef Hassan", { fontSize: "10px", fontWeight: "500", color: C.text }), t("youssef@studio.co", { fontSize: "8.5px", color: C.dim })], { gap: "0px" })], { gap: "8px", justifyContent: "flex-start", width: "fit-content" }),
        row("User actions", [badge("Editor", { fontSize: "8px" }), iconBtn("more-horizontal", { width: "22px", height: "22px", background: "transparent", borderWidth: "0px" })], { gap: "6px", width: "fit-content" }),
      ], { gap: "8px", width: "300px", paddingX: "10px", paddingY: "8px", background: C.surface, borderWidth: "1px", borderColor: C.border, borderRadius: "9px" }),
  },
  {
    name: "Contact card",
    build: () =>
      panel("Contact card", [
        row("Contact head", [row("Person", [avatar("NS", "32px"), stack("Identity", [t("Nour Saleh", { fontSize: "10.5px", fontWeight: "600", color: C.text }), t("Client · Cairo", { fontSize: "8.5px", color: C.dim })], { gap: "0px" })], { gap: "8px", justifyContent: "flex-start", width: "fit-content" }), badge("Active", { fontSize: "8px" })]),
        divider(),
        row("Contact email", [icon("mail", { width: "11px", height: "11px", color: C.dim }), t("nour@studio.co", { fontSize: "9.5px", color: C.muted, flex: "1" })]),
        row("Contact phone", [icon("phone", { width: "11px", height: "11px", color: C.dim }), t("+20 100 000 0000", { fontSize: "9.5px", color: C.muted, flex: "1" })]),
        row("Contact actions", [ghostBtn("Message", { fontSize: "9px", paddingX: "8px", paddingY: "4px" }), btn("Call", { fontSize: "9px", paddingX: "9px", paddingY: "4px" })], { gap: "6px" }),
      ], { width: "250px", gap: "8px" }),
  },
  {
    name: "Profile stats",
    build: () =>
      panel("Profile stats", [
        row("Stats head", [t("This month", { fontSize: "10.5px", fontWeight: "600", color: C.text }), badge("+18%", { fontSize: "8px" })]),
        grid("Stats grid", [stack("Stat projects", [t("12", { fontSize: "15px", fontWeight: "600", color: C.text }), t("Projects", { fontSize: "8.5px", color: C.dim })], { gap: "1px" }), stack("Stat pieces", [t("48", { fontSize: "15px", fontWeight: "600", color: C.text }), t("Pieces used", { fontSize: "8.5px", color: C.dim })], { gap: "1px" }), stack("Stat edits", [t("312", { fontSize: "15px", fontWeight: "600", color: C.text }), t("Edits", { fontSize: "8.5px", color: C.dim })], { gap: "1px" }), stack("Stat exports", [t("6", { fontSize: "15px", fontWeight: "600", color: C.text }), t("Exports", { fontSize: "8.5px", color: C.dim })], { gap: "1px" })], "2", { gap: "8px" }),
      ], { width: "260px", gap: "9px" }),
  },
  {
    name: "Badge collection",
    build: () =>
      panel("Badges", [
        row("Badges head", [t("Achievements", { fontSize: "10.5px", fontWeight: "600", color: C.text }), t("4 of 12", { fontSize: "8.5px", color: C.dim })]),
        grid("Badge grid", [["First project", "rocket", true], ["100 edits", "zap", true], ["Publish", "globe", true], ["Invite", "users", true], ["Export", "download", false], ["Agent", "sparkles", false]].map(([label, iconName, earned]) =>
          n("Stack", `Badge ${label}`, { gap: "4px", alignItems: "center", padding: "7px", borderRadius: "8px", borderWidth: "1px", borderColor: C.border, opacity: earned ? "1" : "0.45" }, [
            n("Box", "Badge icon", { display: "flex", alignItems: "center", justifyContent: "center", width: "24px", height: "24px", borderRadius: "999px", background: earned ? C.accent : C.raised }, [icon(String(iconName), { width: "12px", height: "12px", color: earned ? C.onAccent : C.dim })]),
            t(String(label), { fontSize: "8px", color: C.muted, textAlign: "center" }),
          ]),
        ), "3", { gap: "6px" }),
      ], { width: "280px", gap: "9px" }),
  },
  {
    name: "Session list",
    build: () =>
      panel("Session list", [
        row("Sessions head", [t("Active sessions", { fontSize: "10.5px", fontWeight: "600", color: C.text }), t("3 devices", { fontSize: "8.5px", color: C.dim })]),
        divider(),
        listRow("Session this", "Chrome on Windows", "Cairo · now", { iconName: "globe", trailing: [badge("This device", { fontSize: "8px" })] }),
        listRow("Session phone", "Safari on iPhone", "Cairo · 2h ago", { iconName: "phone", trailing: [icon("close", { width: "11px", height: "11px", color: C.dim })] }),
        listRow("Session laptop", "Firefox on Mac", "Alexandria · Mon", { iconName: "globe", trailing: [icon("close", { width: "11px", height: "11px", color: C.dim })] }),
        ghostBtn("Sign out everywhere", { fontSize: "9px", paddingX: "8px", paddingY: "4px", width: "100%" }),
      ], { width: "290px", gap: "8px" }),
  },
  {
    name: "Connected accounts",
    build: () =>
      panel("Connected accounts", [
        t("Connected accounts", { fontSize: "10.5px", fontWeight: "600", color: C.text }),
        divider(),
        listRow("Google", "Google", "hassan@gmail.com", { iconName: "globe", trailing: [ghostBtn("Disconnect", { fontSize: "8.5px", paddingX: "7px", paddingY: "3px" })] }),
        listRow("GitHub", "GitHub", "openaichat300-ctrl", { iconName: "git-branch", trailing: [badge("Connected", { fontSize: "8px" })] }),
        listRow("Vercel", "Vercel", "Not connected", { iconName: "cloud", trailing: [ghostBtn("Connect", { fontSize: "8.5px", paddingX: "7px", paddingY: "3px" })] }),
      ], { width: "290px", gap: "8px" }),
  },
];

/* ---------------------------------------------------------------- comments */

const commentShell = (name: string, children: ForgeNode[], style = {}) =>
  panel(name, children, { width: "300px", gap: "8px", ...style });

const comment = (initials: string, who: string, when: string, text: string, opts: { replies?: string[]; resolved?: boolean } = {}) =>
  n("Stack", `Comment ${who}`, { gap: "5px", width: "100%", padding: "9px", borderRadius: "9px", background: opts.resolved ? C.canvas : C.surface, borderWidth: "1px", borderColor: C.border }, [
    row("Comment head", [
      row("Who", [avatar(initials, "20px"), t(who, { fontSize: "9.5px", fontWeight: "600", color: C.text }), t(when, { fontSize: "8px", color: C.dim })], { gap: "6px", justifyContent: "flex-start", width: "fit-content" }),
      ...(opts.resolved ? [badge("Resolved", { fontSize: "7.5px" })] : [icon("more-horizontal", { width: "11px", height: "11px", color: C.dim })]),
    ], { gap: "8px" }),
    t(text, { fontSize: "9px", color: C.muted }),
    ...(opts.replies ?? []).map((reply, index) => row(`Reply ${index + 1}`, [n("Box", "Reply rule", { width: "1px", height: "14px", background: C.border }), t(reply, { fontSize: "8.5px", color: C.dim, flex: "1" })], { gap: "7px", justifyContent: "flex-start", paddingLeft: "6px" })),
  ]);

const comments = [
  { name: "Comment thread", build: () => commentShell("Comment thread", [row("Thread head", [t("Comments", { fontSize: "10.5px", fontWeight: "600", color: C.text }), badge("3", { fontSize: "8px" })]), comment("MA", "Mariam Adel", "2m", "The pricing grid breaks at 900px.", { replies: ["Confirmed on iPad too.", "I will fix the breakpoint."] }), comment("YH", "Youssef", "1m", "Same on the FAQ row.")]) },
  { name: "Single comment", build: () => n("Stack", "Single comment", { width: "300px" }, [comment("NS", "Nour Saleh", "5m", "Can we try the darker surface here?")]) },
  {
    name: "Reply box",
    build: () =>
      commentShell("Reply box", [
        row("Reply head", [avatar("HA", "20px"), t("Reply to Mariam", { fontSize: "9px", color: C.dim })], { gap: "7px", justifyContent: "flex-start" }),
        n("Box", "Reply input", { display: "block", width: "100%", minHeight: "40px", padding: "8px", borderRadius: "8px", borderWidth: "1px", borderColor: C.border, background: C.canvas }, [t("Write a reply…", { fontSize: "9px", color: C.dim })]),
        row("Reply actions", [row("Reply tools", [icon("at-sign", { width: "11px", height: "11px", color: C.dim }), icon("smile", { width: "11px", height: "11px", color: C.dim }), icon("link", { width: "11px", height: "11px", color: C.dim })], { gap: "8px", justifyContent: "flex-start", width: "fit-content" }), btn("Reply", { fontSize: "9px", paddingX: "9px", paddingY: "4px" })], { gap: "8px" }),
      ]),
  },
  {
    name: "Activity feed",
    build: () =>
      commentShell("Activity feed", [
        row("Feed head", [t("Activity", { fontSize: "10.5px", fontWeight: "600", color: C.text }), icon("refresh", { width: "11px", height: "11px", color: C.dim })]),
        ...[["MA", "Mariam", "published", "SaaS Dashboard", "2m"], ["YH", "Youssef", "commented on", "Pricing", "18m"], ["NS", "Nour", "joined", "Launch room", "1h"]].map(([initials, who, action, what, when]) =>
          row(`Feed ${who}`, [avatar(String(initials), "20px"), stack("Copy", [row("Line", [t(`${who} `, { fontSize: "9px", color: C.dim }), t(String(action), { fontSize: "9px", color: C.muted }), t(` ${what}`, { fontSize: "9px", color: C.text })], { gap: "2px", justifyContent: "flex-start", flexWrap: "wrap" }), t(String(when), { fontSize: "8px", color: C.dim })], { gap: "1px" })], { gap: "8px", justifyContent: "flex-start" }),
        ),
      ]),
  },
  {
    name: "Timeline",
    build: () =>
      commentShell("Timeline", [
        t("History", { fontSize: "10.5px", fontWeight: "600", color: C.text }),
        ...[["Created", "12 Nov, 09:12"], ["Published", "12 Nov, 11:40"], ["Edited", "13 Nov, 08:02"], ["Deployed", "13 Nov, 08:05"]].map(([label, when], index) =>
          row(`Timeline ${label}`, [
            n("Stack", "Rail", { gap: "0px", alignItems: "center", width: "12px" }, [n("Box", "Dot", { width: "7px", height: "7px", borderRadius: "999px", background: index === 0 ? C.accent : C.border }), ...(index < 3 ? [n("Box", "Line", { width: "1px", height: "14px", background: C.border })] : [])]),
            stack("Copy", [t(String(label), { fontSize: "9.5px", color: C.text }), t(String(when), { fontSize: "8px", color: C.dim })], { gap: "0px" }),
          ], { gap: "8px", justifyContent: "flex-start", alignItems: "flex-start" }),
        ),
      ]),
  },
  {
    name: "Changelog entry",
    build: () =>
      commentShell("Changelog entry", [
        row("Changelog head", [badge("New", { background: C.accent, color: C.onAccent, borderColor: C.accent, fontSize: "8px" }), t("12 Nov 2026", { fontSize: "8.5px", color: C.dim })]),
        h("300 pieces in the library", { fontSize: "12px" }),
        t("Every kind now comes with its siblings: chat shells, settings panels, sidebars and the rest.", { fontSize: "9px", color: C.dim }),
        row("Changelog tags", [chip("Library"), chip("Editor")], { gap: "5px", justifyContent: "flex-start" }),
      ]),
  },
  {
    name: "Review card",
    build: () =>
      commentShell("Review card", [
        row("Review head", [avatar("MA", "22px"), stack("Who", [t("Mariam Adel", { fontSize: "9.5px", fontWeight: "600", color: C.text }), t("2 days ago", { fontSize: "8px", color: C.dim })], { gap: "0px" }), row("Stars", ["star", "star", "star", "star", "star"].map((iconName, index) => icon(iconName, { width: "9px", height: "9px", color: index < 4 ? C.text : C.border })), { gap: "2px", width: "fit-content" })], { gap: "8px", justifyContent: "flex-start" }),
        t("Fast, and the export actually compiles. The library needs more shells.", { fontSize: "9px", color: C.muted }),
        row("Review actions", [t("Helpful (4)", { fontSize: "8.5px", color: C.dim }), t("Reply", { fontSize: "8.5px", color: C.dim })], { gap: "10px", justifyContent: "flex-start" }),
      ]),
  },
  {
    name: "Mention row",
    build: () => n("Stack", "Mention row", { width: "280px", gap: "0px", padding: "5px", background: C.surface, borderWidth: "1px", borderColor: C.border, borderRadius: "9px", boxShadow: "0 18px 44px -16px rgba(0,0,0,0.60)" }, [listRow("Mention one", "Mariam Adel", "@mariam", { iconName: "at-sign", trailing: [t("Editor", { fontSize: "8px", color: C.dim })] }), listRow("Mention two", "Youssef Hassan", "@youssef", { iconName: "at-sign", trailing: [t("Viewer", { fontSize: "8px", color: C.dim })] }), listRow("Mention three", "Nour Saleh", "@nour", { iconName: "at-sign", trailing: [t("Editor", { fontSize: "8px", color: C.dim })] })]) },
  {
    name: "Note card",
    build: () =>
      n("Card", "Note card", { display: "flex", flexDirection: "column", gap: "6px", width: "240px", padding: "11px", background: C.raised, borderWidth: "1px", borderColor: C.border, borderRadius: "9px" }, [
        row("Note head", [row("Label", [icon("bookmark", { width: "11px", height: "11px", color: C.muted }), t("Note", { fontSize: "9px", fontWeight: "600", color: C.text })]), icon("pen", { width: "10px", height: "10px", color: C.dim })]),
        t("Swap report wording needs a pass before launch.", { fontSize: "9px", color: C.muted }),
        t("Pinned · 12 Nov", { fontSize: "8px", color: C.dim }),
      ]),
  },
  {
    name: "Task list",
    build: () =>
      commentShell("Task list", [
        row("Tasks head", [t("Launch tasks", { fontSize: "10.5px", fontWeight: "600", color: C.text }), t("2 of 5", { fontSize: "8.5px", color: C.dim })]),
        progress("40%"),
        ...[["Pricing grid at 900px", true], ["Export naming", true], ["Swap report copy", false], ["Library shells", false], ["Docs screenshots", false]].map(([label, done]) =>
          row(`Task ${label}`, [checkbox(Boolean(done)), t(String(label), { fontSize: "9px", color: done ? C.dim : C.muted, flex: "1" })], { gap: "8px", justifyContent: "flex-start" }),
        ),
      ]),
  },
];

/* ------------------------------------------------------------------- media */

const media = [
  {
    name: "Image grid",
    build: () =>
      panel("Image grid", [
        row("Grid head", [t("Assets", { fontSize: "10.5px", fontWeight: "600", color: C.text }), row("Grid tools", [icon("grid", { width: "11px", height: "11px", color: C.text }), icon("list", { width: "11px", height: "11px", color: C.dim })], { gap: "8px", width: "fit-content" })]),
        grid("Thumbs", Array.from({ length: 6 }, (_, index) => n("Box", `Thumb ${index + 1}`, { width: "100%", height: "52px", borderRadius: "7px", background: C.raised, borderWidth: "1px", borderColor: C.border })), "3", { gap: "6px" }),
      ], { width: "280px", gap: "9px" }),
  },
  {
    name: "Masonry gallery",
    build: () =>
      n("Row", "Masonry gallery", { gap: "6px", alignItems: "flex-start", width: "300px" }, [
        stack("Column one", [n("Box", "Tall image", { width: "100%", height: "74px", borderRadius: "8px", background: C.raised, borderWidth: "1px", borderColor: C.border }), n("Box", "Short image", { width: "100%", height: "44px", borderRadius: "8px", background: C.raised, borderWidth: "1px", borderColor: C.border })], { flex: "1", gap: "6px" }),
        stack("Column two", [n("Box", "Short image two", { width: "100%", height: "46px", borderRadius: "8px", background: C.raised, borderWidth: "1px", borderColor: C.border }), n("Box", "Tall image two", { width: "100%", height: "72px", borderRadius: "8px", background: C.raised, borderWidth: "1px", borderColor: C.border })], { flex: "1", gap: "6px" }),
        stack("Column three", [n("Box", "Mid image", { width: "100%", height: "60px", borderRadius: "8px", background: C.raised, borderWidth: "1px", borderColor: C.border }), n("Box", "Mid image two", { width: "100%", height: "58px", borderRadius: "8px", background: C.raised, borderWidth: "1px", borderColor: C.border })], { flex: "1", gap: "6px" }),
      ]),
  },
  {
    name: "Media card with overlay",
    build: () =>
      n("Card", "Media card", { display: "flex", flexDirection: "column", gap: "0px", width: "240px", background: C.surface, borderWidth: "1px", borderColor: C.border, borderRadius: "11px", overflow: "hidden" }, [
        n("Box", "Media image", { width: "100%", height: "110px", background: "linear-gradient(150deg, #1b1b21 0%, #101014 100%)" }),
        stack("Media body", [
          row("Media title", [t("hero-01.png", { fontSize: "9.5px", fontWeight: "600", color: C.text }), badge("PNG", { fontSize: "7.5px" })]),
          t("2400 × 1200 · 1.2 MB", { fontSize: "8.5px", color: C.dim }),
          row("Media actions", [ghostBtn("Replace", { fontSize: "8.5px", paddingX: "7px", paddingY: "3px" }), t("Copy URL", { fontSize: "8.5px", color: C.muted })], { gap: "8px" }),
        ], { gap: "5px", padding: "10px" }),
      ]),
  },
  {
    name: "Video card",
    build: () =>
      n("Card", "Video card", { display: "flex", flexDirection: "column", gap: "0px", width: "240px", background: C.surface, borderWidth: "1px", borderColor: C.border, borderRadius: "11px", overflow: "hidden" }, [
        n("Box", "Video frame", { display: "flex", alignItems: "center", justifyContent: "center", width: "100%", height: "110px", background: C.canvas }, [n("Box", "Play button", { display: "flex", alignItems: "center", justifyContent: "center", width: "30px", height: "30px", borderRadius: "999px", background: C.accent }, [icon("play", { width: "12px", height: "12px", color: C.onAccent })])]),
        stack("Video body", [t("Product tour", { fontSize: "9.5px", fontWeight: "600", color: C.text }), row("Video meta", [t("1:24", { fontSize: "8.5px", color: C.dim }), t("MP4 · 18 MB", { fontSize: "8.5px", color: C.dim })], { gap: "8px", justifyContent: "flex-start" })], { gap: "4px", padding: "10px" }),
      ]),
  },
  {
    name: "Upload dropzone",
    build: () =>
      n("Stack", "Upload dropzone", { width: "280px", gap: "7px", alignItems: "center", padding: "20px 14px", borderRadius: "11px", borderWidth: "1px", borderColor: C.border, borderStyle: "dashed", background: C.canvas }, [
        n("Box", "Upload icon", { display: "flex", alignItems: "center", justifyContent: "center", width: "30px", height: "30px", borderRadius: "999px", background: C.raised }, [icon("upload", { width: "14px", height: "14px", color: C.muted })]),
        t("Drop files to upload", { fontSize: "10px", fontWeight: "600", color: C.text }),
        t("PNG, JPG, SVG up to 10 MB", { fontSize: "8.5px", color: C.dim }),
        ghostBtn("Choose files", { fontSize: "9px", paddingX: "9px", paddingY: "4px" }),
      ]),
  },
  {
    name: "File card",
    build: () =>
      n("Card", "File card", { display: "flex", flexDirection: "column", gap: "7px", width: "200px", padding: "11px", background: C.surface, borderWidth: "1px", borderColor: C.border, borderRadius: "10px" }, [
        row("File head", [n("Box", "File icon", { display: "flex", alignItems: "center", justifyContent: "center", width: "26px", height: "26px", borderRadius: "7px", background: C.raised }, [icon("file", { width: "12px", height: "12px", color: C.muted })]), icon("more-horizontal", { width: "11px", height: "11px", color: C.dim })]),
        stack("File copy", [t("brief.pdf", { fontSize: "9.5px", fontWeight: "600", color: C.text }), t("PDF · 840 KB", { fontSize: "8.5px", color: C.dim })], { gap: "1px" }),
        row("File footer", [t("Uploaded 12 Nov", { fontSize: "8px", color: C.dim }), icon("download", { width: "11px", height: "11px", color: C.muted })], { gap: "8px" }),
      ]),
  },
  {
    name: "Avatar uploader",
    build: () =>
      n("Stack", "Avatar uploader", { width: "240px", gap: "9px", alignItems: "center", padding: "14px", background: C.surface, borderWidth: "1px", borderColor: C.border, borderRadius: "11px" }, [
        n("Box", "Avatar slot", { display: "flex", alignItems: "center", justifyContent: "center", width: "64px", height: "64px", borderRadius: "999px", borderWidth: "1px", borderColor: C.border, borderStyle: "dashed", background: C.canvas }, [icon("camera", { width: "18px", height: "18px", color: C.dim })]),
        t("Upload a photo", { fontSize: "9.5px", fontWeight: "600", color: C.text }),
        t("Square, at least 256px", { fontSize: "8.5px", color: C.dim }),
        row("Avatar actions", [ghostBtn("Remove", { fontSize: "8.5px", paddingX: "7px", paddingY: "3px" }), btn("Upload", { fontSize: "8.5px", paddingX: "8px", paddingY: "3px" })], { gap: "6px", justifyContent: "center" }),
      ]),
  },
  {
    name: "Carousel",
    build: () =>
      n("Stack", "Carousel", { width: "280px", gap: "8px" }, [
        n("Box", "Carousel frame", { display: "flex", alignItems: "flex-end", justifyContent: "space-between", width: "100%", height: "110px", padding: "9px", borderRadius: "10px", background: "linear-gradient(150deg, #1b1b21 0%, #101014 100%)", borderWidth: "1px", borderColor: C.border }, [
          n("Box", "Prev", { display: "flex", alignItems: "center", justifyContent: "center", width: "22px", height: "22px", borderRadius: "999px", background: C.surface, borderWidth: "1px", borderColor: C.border }, [icon("chevron-left", { width: "11px", height: "11px", color: C.muted })]),
          n("Box", "Next", { display: "flex", alignItems: "center", justifyContent: "center", width: "22px", height: "22px", borderRadius: "999px", background: C.surface, borderWidth: "1px", borderColor: C.border }, [icon("chevron-right", { width: "11px", height: "11px", color: C.muted })]),
        ]),
        row("Dots", [n("Box", "Dot active", { width: "14px", height: "4px", borderRadius: "999px", background: C.accent }), n("Box", "Dot", { width: "4px", height: "4px", borderRadius: "999px", background: C.border }), n("Box", "Dot two", { width: "4px", height: "4px", borderRadius: "999px", background: C.border }), n("Box", "Dot three", { width: "4px", height: "4px", borderRadius: "999px", background: C.border })], { gap: "5px", justifyContent: "center" }),
      ]),
  },
  {
    name: "Lightbox",
    build: () =>
      n("Stack", "Lightbox", { width: "300px", gap: "8px", padding: "10px", background: C.canvas, borderWidth: "1px", borderColor: C.border, borderRadius: "11px" }, [
        row("Lightbox head", [t("hero-01.png", { fontSize: "9.5px", color: C.text }), row("Lightbox tools", [icon("download", { width: "11px", height: "11px", color: C.muted }), icon("maximize", { width: "11px", height: "11px", color: C.muted }), icon("close", { width: "11px", height: "11px", color: C.muted })], { gap: "9px", width: "fit-content" })]),
        n("Box", "Lightbox image", { width: "100%", height: "140px", borderRadius: "8px", background: "linear-gradient(150deg, #1b1b21 0%, #101014 100%)", borderWidth: "1px", borderColor: C.border }),
        row("Lightbox footer", [t("2400 × 1200", { fontSize: "8.5px", color: C.dim }), t("1 of 6", { fontSize: "8.5px", color: C.dim })], { gap: "8px" }),
      ]),
  },
  {
    name: "Asset rows",
    build: () =>
      panel("Asset rows", [
        row("Assets head", [t("Assets", { fontSize: "10.5px", fontWeight: "600", color: C.text }), row("Asset tools", [icon("search", { width: "11px", height: "11px", color: C.dim }), icon("upload", { width: "11px", height: "11px", color: C.dim })], { gap: "8px", width: "fit-content" })]),
        divider(),
        listRow("Asset one", "hero-01.png", "PNG · 1.2 MB", { iconName: "image", trailing: [t("Used 3×", { fontSize: "8px", color: C.dim })] }),
        listRow("Asset two", "logo.svg", "SVG · 8 KB", { iconName: "box", trailing: [t("Used 12×", { fontSize: "8px", color: C.dim })] }),
        listRow("Asset three", "tour.mp4", "MP4 · 18 MB", { iconName: "video", trailing: [t("Used 1×", { fontSize: "8px", color: C.dim })] }),
      ], { width: "290px", gap: "8px" }),
  },
];

export const profileKind = { id: "profile", name: "Profile and account", blurb: "Profile cards, menus, member cards and sessions.", variants: variants("profile", profile) };
export const commentsKind = { id: "comments", name: "Comments and activity", blurb: "Threads, replies, feeds, timelines and tasks.", variants: variants("comments", comments) };
export const mediaKind = { id: "media", name: "Media and galleries", blurb: "Image grids, galleries, dropzones and lightboxes.", variants: variants("media", media) };
