import type { ForgeNode, Styles } from "../types";
import { CATEGORY_LABELS, type TemplateCategory } from "./catalog-types";
export { CATEGORY_LABELS, type TemplateCategory };
import { ELEMENTS } from "../registry";
/** Color emoji art as an image (Twemoji, CC-BY 4.0), so it renders the same everywhere. */
function emo(ch: string, size: number, extra: Record<string, string> = {}) {
  const hex = Array.from(ch).map((c) => c.codePointAt(0)!.toString(16)).filter((x) => x !== "fe0f").join("-");
  return n("Image", "Art " + ch, { width: `${size}px`, height: `${size}px`, objectFit: "contain", background: "transparent", borderWidth: "0px", borderRadius: "0px", ...extra }, [], { src: `/emoji/${hex}.svg`, alt: "" });
}

/* ------------------------------------------------------------------- spec */



export type PanelKind = "browser" | "terminal" | "live" | "chat" | "notes";

export type TemplateSpec = {
  id: string;
  name: string;
  category: TemplateCategory;
  archetype: "workspace" | "dashboard" | "landing" | "gallery" | "menu" | "settings" | "playground" | "trace";
  blurb: string;
  product: string;
  mark: string;
  tagline: string;
  status?: string;
  nav: string[];
  projects: { name: string; meta?: string; active?: boolean }[];
  recent: { title: string; meta: string }[];
  user: { name: string; initials: string; role: string };
  panels: { title: string; kind: PanelKind; url?: string; lines?: string[]; readout?: string; bars?: number[] }[];
  stats: { label: string; value: string; delta: string }[];
  rows: { a: string; b: string; c: string; d: string }[];
  columns: string[];
  hero: { eyebrow: string; title: string; body: string; primary: string; secondary: string };
  cards: { title: string; body: string; icon: string }[];
  items: { name: string; meta: string; price: string }[];
  gallery: { caption: string; tag: string }[];
  tabs: string[];
};

/* ---------------------------------------------------------------- helpers */

let counter = 0;
const nid = (type: string) => `${type.toLowerCase().slice(0, 4)}_c${(++counter).toString().padStart(4, "0")}`;

function n(
  type: string,
  name: string,
  style: Styles,
  children: ForgeNode[] = [],
  props: Record<string, string> = {},
): ForgeNode {
  const def = ELEMENTS[type];
  return {
    id: nid(type),
    type,
    name,
    props: { ...(def?.defaults.props ?? {}), ...props },
    // Cards wrapped in one row must share a top edge: default wrapped rows to flex-start instead of centering each card in its line.
    style: { ...(def?.defaults.style ?? {}), ...(type === "Row" && style.flexWrap === "wrap" && !style.alignItems ? { alignItems: "flex-start" } : {}), ...style },
    children,
  };
}

const t = (content: string, style: Styles, name = content.slice(0, 22) || "Text") =>
  n("Text", name, style, [], { text: content });


const ic = (name: string, size = 13, color = "#8a8a93", label?: string) =>
  n("Icon", label ?? `${name} icon`, { width: `${size}px`, height: `${size}px`, color }, [], { name });




/* ---------------------------------------------------------------- sidebar */


const SANS = "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif, 'Noto Color Emoji'";
const SERIF = "'Iowan Old Style', 'Palatino Linotype', Georgia, serif, 'Noto Color Emoji'";
const MONO = "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";

type Theme = { bg: string; side: string; raised: string; text: string; sec: string; mute: string; line: string; accent: string };

function wt(c: string, size: number, color: string, extra: Styles = {}, name?: string) {
  const pill = ("paddingX" in extra || "paddingY" in extra) && !("flex" in extra) && !("alignSelf" in extra);
  // A pill is one line in a 28px box, so it can only fix that height when nothing is added above
  // or below the line. With vertical padding of its own the box is left to the content: a fixed
  // height plus padding is how a label ends up painted outside its own box.
  const ownVPad = "paddingTop" in extra || "paddingBottom" in extra;
  return t(c, { fontSize: `${size}px`, color, lineHeight: "1.45", fontFamily: SANS, ...(pill && !ownVPad ? { alignSelf: "center", height: "28px", lineHeight: `${parseInt(String((extra as Record<string, unknown>).height ?? "28"))}px`, paddingTop: "0px", paddingBottom: "0px", textAlign: "center", whiteSpace: "nowrap" } : {}), ...(pill ? Object.fromEntries(Object.entries(extra).filter(([k]) => k !== "paddingY")) : extra) }, name ?? (c.slice(0, 22) || "Text"));
}
function mono(c: string, size: number, color: string, extra: Styles = {}) {
  return t(c.replace(/ /g, "\u00a0"), { fontSize: `${size}px`, color, fontFamily: MONO, lineHeight: "1.6", whiteSpace: "pre", ...extra }, c.trim().slice(0, 18) || "Code line");
}
function codeLine(no: string, sign: "+" | "-" | " ", code: string, th: { add: string; del: string; addFg: string; delFg: string; mute: string; text: string }) {
  const bg = sign === "+" ? th.add : sign === "-" ? th.del : "transparent";
  const fg = sign === "+" ? th.addFg : sign === "-" ? th.delFg : th.mute;
  return n("Row", "Diff line", { gap: "0px", background: bg, paddingX: "10px" }, [
    mono(no.padStart(3) + "  ", 10.5, th.mute),
    mono(sign + " ", 10.5, fg),
    mono(code, 10.5, th.text),
  ]);
}
function mark(color: string, size = 18) {
  return t("✺", { fontSize: `${size}px`, color, lineHeight: "1", fontFamily: SANS }, "Brand mark");
}

function sideRow(th: Theme, label: string, o: { icon?: string; active?: boolean; meta?: string; plus?: boolean; act?: Record<string, string> } = {}) {
  const row = n("Row", label, { gap: "9px", paddingY: "6px", paddingX: "9px", borderRadius: "8px", background: o.active ? th.raised : "transparent", alignItems: "center", height: "32px" }, [
    o.plus
      ? n("Box", "Plus", { width: "18px", height: "18px", borderRadius: "999px", background: th.accent, display: "flex", alignItems: "center", justifyContent: "center" }, [wt("+", 13, "#fff", { lineHeight: "1" })])
      : o.icon ? ic(o.icon, 14, th.mute) : n("Box", "Spacer", { width: "0px" }),
    wt(label, 13, o.active ? th.text : th.sec, { flex: "1", whiteSpace: "nowrap", overflow: "hidden" }),
    o.meta ? wt(o.meta, 10.5, th.mute) : n("Box", "Spacer", { width: "0px" }),
  ]);
  return o.act ? A(row, o.act) : row;
}

const AUTO: Styles = { marginLeft: "auto", marginRight: "auto" };

const CLAUDE_RECENTS = ["Dark mode toggle", "Quarterly revenue", "Explain Postgres vacuum", "Draft: launch email", "Refactor auth", "Plan for Cairo trip", "Review: onboarding copy", "SQL: churn by cohort", "Meeting action items", "Fix flaky export test", "Pricing page headline ideas", "Translate README"];

function claudeSidebar(th: Theme, active: string) {
  const recents = CLAUDE_RECENTS;
  return n("Stack", "Sidebar", { width: "240px", flex: "none", minHeight: "100%", background: th.bg, borderRightWidth: "1px", borderColor: th.line, paddingY: "12px", paddingX: "10px", gap: "1px" }, [
    n("Row", "Wordmark row", { justifyContent: "space-between", paddingTop: "2px", paddingX: "6px", paddingBottom: "10px", alignItems: "center" }, [
      wt("Claude", 19, th.text, { fontFamily: SERIF, fontWeight: "400" }),
      n("Row", "Top icons", { gap: "8px" }, [ic("search", 14, th.mute), ic("menu", 14, th.mute)]),
    ]),
    sideRow(th, "New chat", { plus: true, act: { go: "home" } }),
    sideRow(th, "Chats", { act: { go: "list" }, icon: "message" }),
    sideRow(th, "Projects", { act: { go: "projects" }, icon: "folder" }),
    sideRow(th, "Artifacts", { act: { go: "artifacts" }, icon: "layout" }),
    wt("Products", 11.5, th.mute, { paddingX: "9px", fontWeight: "500" }),
    sideRow(th, "Code", { act: { go: "code" }, icon: "terminal" }),
    sideRow(th, "Design", { act: { go: "design" }, icon: "pen" }),
    wt("Recents", 11.5, th.mute, { paddingX: "9px", fontWeight: "500" }),
    ...recents.map((r, i) => sideRow(th, r, { active: r === active, act: { go: "chat", set: `rc=${i}` } })),
    A(n("Stack", "Account menu", { marginTop: "auto", gap: "4px" }, [
      A(n("Stack", "Menu", { gap: "1px", padding: "6px", borderRadius: "10px", background: th.raised, borderWidth: "1px", borderColor: th.line }, ["Settings", "Language", "Get help", "Log out"].map((l) => A(wt(l, 12.5, th.sec, { paddingY: "7px", paddingX: "9px", borderRadius: "6px" }), { set: "acct=" }))), { showIf: "acct" }),
      A(    n("Row", "Account", { gap: "9px", paddingY: "10px", paddingX: "8px", alignItems: "center" }, [
      n("Box", "Avatar", { width: "28px", height: "28px", borderRadius: "999px", background: "#3a3a37", display: "flex", alignItems: "center", justifyContent: "center" }, [wt("AM", 10, th.text)]),
      n("Stack", "Who", { gap: "0px", flex: "1" }, [wt("Alex Morgan", 12.5, th.text), wt("Max plan", 11, th.mute)]),
      ic("chevron-down", 13, th.mute),
    ]), { toggle: "acct" }),
    ]), {}),
  ]);
}

function composerCard(th: Theme, placeholder: string, width: string, feed?: string, toChat = false) {
  const models = ["Opus 4.6", "Sonnet 4.6", "Haiku 4.5"];
  const field = feed ? chatInput(feed, placeholder, 15, th.text, "100%") : wt(placeholder, 15, th.mute);
  if (feed && toChat) field.props.goAfter = "chat;rc=0";
  const send = n("Box", "Send", { width: "30px", height: "30px", borderRadius: "9px", background: th.accent, display: "flex", alignItems: "center", justifyContent: "center" }, [wt("↑", 15, "#fff", { lineHeight: "1" })]);
  return n("Stack", "Composer", { ...AUTO, width, background: th.raised, borderRadius: "20px", paddingTop: "14px", paddingX: "16px", paddingBottom: "10px", gap: "26px", borderWidth: "1px", borderColor: th.line }, [
    field,
    n("Row", "Composer bar", { justifyContent: "space-between", alignItems: "center" }, [
      n("Row", "Left tools", { gap: "10px", alignItems: "center" }, [A(ic("plus", 16, th.sec), { toggle: "addmenu" }), A(ic("sliders", 15, th.sec), { toggle: "addmenu" })]),
      n("Row", "Right tools", { gap: "12px", alignItems: "center" }, [
        A(n("Row", "Model chip", { gap: "6px" }, [wt("Opus 4.6", 13, th.text), wt("Extended ▾", 13, th.mute)]), { toggle: "modelmenu" }),
        feed ? A(send, toChat ? { sendFeed: feed, go: "chat", set: "rc=0" } : { sendFeed: feed }) : A(send, { go: "chat", set: "rc=0" }),
      ]),
    ]),
    A(n("Stack", "Add menu", { gap: "1px", padding: "6px", borderRadius: "10px", background: th.bg, borderWidth: "1px", borderColor: th.line }, ["Add files or photos", "Take a screenshot", "Add from Drive", "Web search"].map((l) => A(wt(l, 12.5, th.sec, { paddingY: "7px", paddingX: "9px" }), { set: "addmenu=" }))), { showIf: "addmenu" }),
    A(n("Stack", "Model menu", { gap: "1px", padding: "6px", borderRadius: "10px", background: th.bg, borderWidth: "1px", borderColor: th.line }, models.map((l) => A(wt(l, 12.5, th.sec, { paddingY: "7px", paddingX: "9px" }), { set: "modelmenu=" }))), { showIf: "modelmenu" }),
  ]);
}

function claudeWebHome(): ForgeNode {
  const th: Theme = { bg: "#1f1f1e", side: "#1f1f1e", raised: "#2c2c2a", text: "#f8f8f6", sec: "#c2c0b6", mute: "#97958a", line: "#3a3a37", accent: "#d97757" };
  const chip = (l: string, i: string, fill: string) => A(n("Row", l, { gap: "7px", paddingY: "7px", paddingX: "13px", borderRadius: "11px", borderWidth: "1px", borderColor: th.line, alignItems: "center" }, [ic(i, 13, th.mute), wt(l, 12.5, th.sec)]), { fill: "cl=" + fill });
  const bubble = (t: string) => n("Box", "User msg", { marginLeft: "auto", background: "#3a3a37", borderRadius: "14px", paddingY: "9px", paddingX: "14px", maxWidth: "380px" }, [wt(t, 14, th.text, { lineHeight: "1.5" })]);
  const chatConv = claudeWebChat();
  const conv = chatConv.children[1]; // the real conversation column
  const artifact = chatConv.children[2];
  const wrap = (view: string, title: string, kids: ForgeNode[]) => A(n("Stack", view + " screen", { flex: "1", minWidth: "0px", padding: "56px 0", gap: "18px", alignItems: "flex-start", ...AUTO, width: "100%", maxWidth: "640px" }, [wt(title, 30, th.text, { fontFamily: SERIF, fontWeight: "400" }), ...kids]), { view });
  const listRow = (l: string, i: number) => A(wt(l, 14, th.sec, { width: "100%", paddingY: "12px", borderBottomWidth: "1px", borderColor: th.line }), { go: "chat", set: `rc=${i}` });
  const home = A(n("Stack", "Main", { flex: "1", alignItems: "center", paddingTop: "160px", gap: "30px" }, [
    n("Row", "Greeting", { gap: "14px", alignItems: "center", ...AUTO }, [mark(th.accent, 34), wt("Good evening, Alex", 38, "#c3c2b7", { fontFamily: SERIF, fontWeight: "300", lineHeight: "1.2" })]),
    composerCard(th, "How can I help you today?", "640px", "cl", true),
    n("Row", "Suggestions", { gap: "8px", ...AUTO }, [chip("Write", "pen", "Help me write "), chip("Learn", "file", "Teach me about "), chip("Code", "code", "Help me with code: "), chip("Life stuff", "smile", "I need advice on "), chip("From Drive", "folder", "Summarize my file ")]),
  ]), { view: "home" });
  // conversation opened from Recents: the first recent is the real thread, others open with their own title as the first message
  const first = A(conv, { showIf: "rc=0" });
  const others = CLAUDE_RECENTS.slice(1).map((r, i) => A(n("Stack", "Conversation " + r, { flex: "1", minWidth: "0px", alignItems: "center" }, [
    n("Row", "Chat header", { width: "100%", height: "46px", paddingX: "18px", alignItems: "center" }, [wt(r, 13, th.sec)]),
    n("Stack", "Thread", { width: "480px", gap: "22px", paddingTop: "18px", paddingX: "12px", ...AUTO }, [bubble(r), A(n("Stack", "Replies", { gap: "14px" }), { feed: "cl", bubbleBg: "#252523", bubbleFg: th.text })]),
    n("Box", "Composer wrap", { marginTop: "auto", paddingBottom: "18px", ...AUTO }, [composerCard(th, "Reply to Claude…", "520px", "cl")]),
  ]), { showIf: "rc=" + (i + 1) }));
  const chatScreen = A(n("Row", "Chat screen", { flex: "1", minWidth: "0px", alignItems: "stretch" }, [first, ...others, A(artifact, { showIf: "rc=0" })]), { view: "chat" });
  return A(n("Page", "Claude web home template", { width: "100%", minHeight: "100%", background: th.bg, color: th.text, display: "flex", flexDirection: "row", fontFamily: SANS }, [
    claudeSidebar(th, ""),
    home,
    chatScreen,
    wrap("list", "Chats", [...CLAUDE_RECENTS.map(listRow)]),
    wrap("projects", "Projects", [wt("Your projects live here.", 14, th.mute), A(wt("New chat", 13, "#fff", { paddingY: "9px", paddingX: "16px", borderRadius: "10px", background: th.accent }), { go: "home" })]),
    wrap("artifacts", "Artifacts", [A(n("Row", "Artifact card", { gap: "12px", paddingY: "12px", paddingX: "14px", borderRadius: "12px", borderWidth: "1px", borderColor: th.line, background: "#252523", alignItems: "center", width: "100%" }, [ic("code", 16, th.sec), wt("theme-provider.tsx", 13.5, th.text, { fontWeight: "500", flex: "1" }), wt("Code · React", 11.5, th.mute)]), { go: "chat", set: "rc=0" })]),
    wrap("code", "Code", [wt("Work on code with Claude, in your terminal or editor.", 14, th.mute)]),
    wrap("design", "Design", [wt("Describe a screen and iterate on it.", 14, th.mute)]),
  ]), { view0: "home", init: "rc=0" });
}

function claudeWebChat(): ForgeNode {
  const th: Theme = { bg: "#1f1f1e", side: "#1f1f1e", raised: "#2c2c2a", text: "#f8f8f6", sec: "#c2c0b6", mute: "#97958a", line: "#3a3a37", accent: "#d97757" };
  const dth = { add: "#16301f", del: "#3a1d1d", addFg: "#6fcf8f", delFg: "#ff8a80", mute: "#6f6d64", text: "#e8e6dc" };
  return n("Page", "Claude web chat template", { width: "100%", minHeight: "100%", background: th.bg, color: th.text, display: "flex", flexDirection: "row", fontFamily: SANS }, [
    claudeSidebar(th, "Dark mode toggle"),
    n("Stack", "Conversation", { flex: "1", minWidth: "0px", alignItems: "center" }, [
      n("Row", "Chat header", { width: "100%", height: "46px", paddingX: "18px", justifyContent: "space-between", alignItems: "center" }, [
        wt("Dark mode toggle for settings  ▾", 13, th.sec), wt("Share", 12.5, th.sec, { paddingY: "4px", paddingX: "12px", borderRadius: "8px", borderWidth: "1px", borderColor: th.line }),
      ]),
      n("Stack", "Thread", { width: "480px", gap: "22px", paddingTop: "18px", paddingX: "12px", ...AUTO }, [
        n("Box", "User msg", { marginLeft: "auto", background: "#3a3a37", borderRadius: "14px", paddingY: "9px", paddingX: "14px", maxWidth: "380px" }, [wt("Add a dark/light toggle to the settings page and keep the choice after reload.", 14, th.text, { lineHeight: "1.5" })]),
        n("Stack", "Assistant msg", { gap: "12px" }, [
          wt("I'll add a small theme provider that stores the choice in localStorage and applies it before first paint, then wire a toggle into Settings. Here is the component:", 14.5, th.text, { lineHeight: "1.6" }),
          n("Row", "Artifact card", { gap: "12px", paddingY: "12px", paddingX: "14px", borderRadius: "12px", borderWidth: "1px", borderColor: th.line, background: "#252523", alignItems: "center" }, [
            n("Box", "Artifact icon", { width: "34px", height: "34px", borderRadius: "8px", background: th.raised, display: "flex", alignItems: "center", justifyContent: "center" }, [ic("code", 16, th.sec)]),
            n("Stack", "Artifact text", { gap: "1px", flex: "1" }, [wt("theme-provider.tsx", 13.5, th.text, { fontWeight: "500" }), wt("Code · React · Version 2", 11.5, th.mute)]),
            wt("Open", 12, th.sec, { paddingY: "4px", paddingX: "10px", borderRadius: "7px", borderWidth: "1px", borderColor: th.line }),
          ]),
          wt("Persistence uses a small inline script in the document head, so there is no flash of the wrong theme. The toggle writes through the provider, which keeps tabs in sync via the storage event.", 14.5, th.text, { lineHeight: "1.6" }),
          n("Row", "Msg actions", { gap: "14px" }, [ic("copy", 14, th.mute), ic("heart", 14, th.mute), ic("flag", 14, th.mute), ic("refresh", 14, th.mute)]),
        ]),
        n("Box", "User msg 2", { marginLeft: "auto", background: "#3a3a37", borderRadius: "14px", paddingY: "9px", paddingX: "14px" }, [wt("Add a system option too.", 14, th.text)]),
        n("Row", "Thinking", { gap: "8px", alignItems: "center" }, [mark(th.accent, 16), wt("Thinking about the system preference…", 13, th.mute)]),
        A(n("Stack", "Replies", { gap: "14px" }), { feed: "cl", bubbleBg: "#252523", bubbleFg: th.text }),
      ]),
      n("Box", "Composer wrap", { marginTop: "auto", paddingBottom: "18px", ...AUTO }, [composerCard(th, "Reply to Claude…", "520px", "cl")]),
    ]),
    n("Stack", "Artifact panel", { width: "330px", flex: "none", minHeight: "100%", overflow: "hidden", background: "#1a1a19", borderLeftWidth: "1px", borderColor: th.line }, [
      n("Row", "Artifact head", { height: "46px", paddingX: "14px", justifyContent: "space-between", borderBottomWidth: "1px", borderColor: th.line, alignItems: "center" }, [
        n("Stack", "Artifact title", { gap: "0px" }, [wt("theme-provider.tsx", 12.5, th.text, { fontWeight: "500" }), wt("Version 2 of 2", 10.5, th.mute)]),
        n("Row", "Artifact tools", { gap: "10px" }, [wt("Code", 12, th.text, { paddingY: "3px", paddingX: "9px", borderRadius: "6px", background: th.raised }), wt("Preview", 12, th.mute, { paddingY: "3px", paddingX: "9px" }), wt("Copy", 12, th.sec)]),
      ]),
      n("Stack", "Code", { paddingY: "12px", paddingX: "0px", gap: "0px" }, [
        codeLine("1", " ", '"use client";', dth), codeLine("2", " ", 'import { createContext, useContext, useEffect, useState } from "react";', dth),
        codeLine("3", " ", 'type Theme = "light" | "dark" | "system";', dth), codeLine("4", " ", "", dth),
        codeLine("5", "+", "const Ctx = createContext<{ theme: Theme; setTheme: (t: Theme) => void }>({", dth),
        codeLine("6", "+", '  theme: "system", setTheme: () => {},', dth), codeLine("7", "+", "});", dth),
        codeLine("8", " ", "", dth), codeLine("9", " ", "export function ThemeProvider({ children }: { children: React.ReactNode }) {", dth),
        codeLine("10", " ", '  const [theme, setTheme] = useState<Theme>("system");', dth),
        codeLine("11", " ", "  useEffect(() => {", dth), codeLine("12", " ", '    const saved = localStorage.getItem("theme") as Theme | null;', dth),
        codeLine("13", " ", "    if (saved) setTheme(saved);", dth), codeLine("14", " ", "  }, []);", dth),
        codeLine("15", " ", "  useEffect(() => {", dth), codeLine("16", "-", '    document.documentElement.classList.toggle("dark", theme === "dark");', dth),
        codeLine("16", "+", "    const dark = theme === \"dark\" || (theme === \"system\" && prefersDark());", dth),
        codeLine("17", "+", '    document.documentElement.classList.toggle("dark", dark);', dth),
        codeLine("18", " ", '    localStorage.setItem("theme", theme);', dth), codeLine("19", " ", "  }, [theme]);", dth),
      ]),
    ]),
  ]);
}

function codexWeb(): ForgeNode {
  const th: Theme = { bg: "#ffffff", side: "#f9f9f9", raised: "#f4f4f4", text: "#0d0d0d", sec: "#3c3c3c", mute: "#8e8e93", line: "#e8e8e8", accent: "#0d0d0d" };
  const recents: [string, string, boolean][] = [
    ["Find latest PR", "Miniapp", false], ["Re-authenticate Github", "PR Sitter", false], ["Pull latest master", "Miniapp", true], ["Improve image quality", "Miniapp", true],
    ["Optimize video size", "iOS", false], ["Accessibility pass", "iOS", false], ["Fix corner radii", "Miniapp", true], ["Add summary panel", "Superapp", false],
    ["Add dark mode toggle", "forge-editor", false], ["Fix flaky export test", "forge-editor", true], ["Write invoice migration", "billing", false],
  ];
  const rail = (i: string, active = false) => n("Box", `${i} rail`, { width: "30px", height: "30px", borderRadius: "999px", background: active ? "#ececec" : "transparent", display: "flex", alignItems: "center", justifyContent: "center" }, [ic(i, 14, "#5a5a5a")]);
  const suggestion = (c: string, l: string) => n("Row", l, { gap: "10px", alignItems: "center" }, [n("Box", "Source dot", { width: "14px", height: "14px", borderRadius: "4px", background: c }), wt(l, 12.5, th.mute)]);
  return n("Page", "Codex web template", { width: "100%", minHeight: "100%", background: "#e9e9ee", color: th.text, display: "flex", flexDirection: "column", paddingTop: "30px", fontFamily: SANS }, [
    n("Row", "App window", { ...AUTO, width: "100%", maxWidth: "1060px", height: "760px", background: th.bg, borderRadius: "14px", overflow: "hidden", borderWidth: "1px", borderColor: th.line, boxShadow: "0 20px 50px rgba(0,0,0,0.12)", alignItems: "stretch" }, [
      n("Stack", "Icon rail", { width: "50px", flex: "none", padding: "46px 10px 10px", gap: "8px", alignItems: "center", background: th.side }, [rail("sparkles", true), rail("target"), rail("clock"), rail("copy"), rail("package"), rail("more-horizontal")]),
      n("Stack", "Sidebar", { width: "238px", flex: "none", background: th.side, borderRightWidth: "1px", borderColor: th.line, padding: "14px 12px", gap: "2px" }, [
        n("Row", "Window controls", { gap: "7px", paddingBottom: "12px" }, [
          n("Box", "r", { width: "11px", height: "11px", borderRadius: "999px", background: "#ff5f57" }), n("Box", "y", { width: "11px", height: "11px", borderRadius: "999px", background: "#febc2e" }), n("Box", "g", { width: "11px", height: "11px", borderRadius: "999px", background: "#28c840" }),
        ]),
        n("Row", "Sidebar head", { justifyContent: "space-between", alignItems: "center", paddingBottom: "8px" }, [wt("Codex ▾", 14, th.text, { fontWeight: "600" }), n("Row", "Head icons", { gap: "9px" }, [ic("search", 13, th.mute), ic("sidebar", 13, th.mute)])]),
        n("Row", "New chat", { gap: "8px", paddingY: "7px", alignItems: "center" }, [ic("pen", 13, th.sec), wt("New chat", 12.5, th.text)]),
        wt("Recents", 11.5, th.mute, { paddingTop: "12px", paddingBottom: "4px" }),
        ...recents.map(([t1, t2, dot]) => n("Row", t1, { gap: "6px", paddingY: "5px", alignItems: "center", justifyContent: "space-between" }, [
          n("Row", "Task name", { gap: "5px", flex: "1" }, [wt(t1, 12, th.text, { whiteSpace: "nowrap" }), wt(t2, 12, th.mute, { whiteSpace: "nowrap" })]),
          dot ? n("Box", "Unread", { width: "6px", height: "6px", borderRadius: "999px", background: "#2f7cf6" }) : n("Box", "Spacer", { width: "6px" }),
        ])),
        wt("Show more", 12, th.mute, { paddingY: "6px" }),
        wt("Projects", 11.5, th.mute, { paddingTop: "12px", paddingBottom: "4px" }),
        ...["iOS", "Miniapp", "Superapp", "forge-editor"].map((pj) => n("Row", pj, { gap: "8px", paddingY: "5px", alignItems: "center" }, [ic("folder", 13, th.mute), wt(pj, 12, th.text)])),
      ]),
      n("Stack", "Center", { flex: "1", minWidth: "0px", alignItems: "center", paddingTop: "120px", background: th.bg }, [
        n("Box", "Codex mark", { ...AUTO, width: "40px", height: "40px", borderRadius: "14px", borderWidth: "2px", borderColor: th.text, display: "flex", alignItems: "center", justifyContent: "center" }, [wt(">_", 14, th.text, { fontFamily: MONO, fontWeight: "700", lineHeight: "1" })]),
        wt("What should we build?", 21, th.text, { ...AUTO, width: "100%", maxWidth: "300px", textAlign: "center", marginTop: "16px", fontWeight: "500" }),
        n("Stack", "Suggestions", { ...AUTO, marginTop: "70px", gap: "13px", width: "400px" }, [suggestion("#ea4335", "Your email to Mount Lemmon lodge bounced back"), suggestion("#4a154b", "Reply to Ty in proactivity-eng"), suggestion("#1a73e8", "Prep for the upcoming review with Tibo")]),
        n("Stack", "Composer", { ...AUTO, marginTop: "34px", width: "420px", background: th.raised, borderRadius: "16px", gap: "0px", overflow: "hidden" }, [
          n("Row", "Context row", { gap: "16px", paddingX: "14px", paddingY: "8px" }, [wt("openai ▾", 11.5, th.mute), wt("monorepo ▾", 11.5, th.mute)]),
          n("Stack", "Input", { background: "#ffffff", borderRadius: "16px", paddingX: "14px", paddingTop: "12px", paddingBottom: "10px", gap: "22px", borderWidth: "1px", borderColor: th.line }, [
            wt("Do anything", 12.5, th.mute),
            n("Row", "Input bar", { justifyContent: "space-between", alignItems: "center" }, [ic("plus", 15, th.sec), n("Row", "Input right", { gap: "10px", alignItems: "center" }, [wt("GPT-5-Codex High ▾", 11.5, th.mute), ic("mic", 13, th.mute), n("Box", "Send", { width: "26px", height: "26px", borderRadius: "999px", background: th.text, display: "flex", alignItems: "center", justifyContent: "center" }, [wt("↑", 13, "#fff", { lineHeight: "1" })])])]),
          ]),
        ]),
      ]),
    ]),
  ]);
}

function hermesWeb(): ForgeNode {
  const th: Theme = { bg: "#0b0f14", side: "#0e1319", raised: "#131a22", text: "#e6edf3", sec: "#b4bcc6", mute: "#7d8590", line: "#232c36", accent: "#e0b252" };
  const nav = ["Status", "Chat", "Sessions", "Analytics", "Logs", "Cron", "Skills", "Channels", "Config", "Keys"];
  const stat = (l: string, v: string, s: string) => n("Stack", l, { flex: "1", gap: "3px", paddingY: "13px", paddingX: "15px", borderRadius: "10px", background: th.raised, borderWidth: "1px", borderColor: th.line }, [wt(l, 11, th.mute), wt(v, 22, th.text, { fontWeight: "600" }), wt(s, 11, th.mute)]);
  const sessions: [string, string, string, string, string][] = [
    ["20261129_2312_a41c", "find why the nightly export job is slow", "hermes-4-405b", "38 msgs", "now"], ["20261129_1904_77be", "draft release notes for 0.21.5", "hermes-4-405b", "24 msgs", "4h ago"],
    ["20261128_2250_c3d0", "summarise the inbox and flag invoices", "hermes-4-70b", "61 msgs", "1d ago"], ["20261128_1431_0a9f", "refactor the scheduler module", "hermes-4-405b", "112 msgs", "1d ago"],
    ["20261127_0902_5e12", "weekly report from the metrics db", "hermes-4-70b", "17 msgs", "2d ago"], ["20261126_2118_b8f4", "set up the telegram gateway", "hermes-4-70b", "29 msgs", "3d ago"],
    ["20261125_1647_d20a", "research vector index options", "hermes-4-405b", "73 msgs", "4d ago"],
  ];
  const row = (s: [string, string, string, string, string], i: number) =>
    n("Row", s[0], { paddingY: "10px", paddingX: "14px", gap: "12px", borderTopWidth: "1px", borderColor: th.line, alignItems: "center", background: i === 0 ? "#111922" : "transparent" }, [
      n("Box", "Live dot", { width: "7px", height: "7px", borderRadius: "999px", background: i === 0 ? "#3fb950" : "#3a4552" }),
      mono(s[0], 11, th.sec, { width: "150px" }), wt(s[1], 12.5, th.text, { flex: "1" }), wt(s[2], 11.5, th.mute, { width: "110px" }), wt(s[3], 11.5, th.mute, { width: "64px" }), wt(s[4], 11.5, th.mute, { width: "60px" }),
    ]);
  return n("Page", "Hermes web dashboard template", { width: "100%", minHeight: "100%", background: th.bg, color: th.text, display: "flex", flexDirection: "row", fontFamily: SANS }, [
    n("Stack", "Sidebar", { width: "212px", flex: "none", minHeight: "100%", background: th.side, borderRightWidth: "1px", borderColor: th.line, paddingY: "14px", paddingX: "10px", gap: "2px" }, [
      n("Row", "Brand", { gap: "9px", paddingTop: "2px", paddingX: "8px", paddingBottom: "14px", alignItems: "center" }, [wt("☤", 22, th.accent, { lineHeight: "1" }), n("Stack", "Brand text", { gap: "0px" }, [wt("Hermes", 14, th.text, { fontWeight: "700", letterSpacing: "0.06em" }), wt("dashboard", 10.5, th.mute)])]),
      ...nav.map((l, i) => sideRow(th, l, { active: i === 2, icon: ["activity", "message", "list", "bar-chart", "file", "clock", "zap", "wifi", "settings", "key"][i] })),
      n("Stack", "Gateway", { marginTop: "auto", padding: "10px", borderRadius: "9px", background: th.raised, borderWidth: "1px", borderColor: th.line, gap: "3px" }, [
        n("Row", "Gateway row", { gap: "7px", alignItems: "center" }, [n("Box", "Dot", { width: "7px", height: "7px", borderRadius: "999px", background: "#3fb950" }), wt("Gateway running", 12, th.text)]),
        wt("3 platforms · 1 active session", 10.5, th.mute), wt("v0.21.5", 10.5, th.mute),
      ]),
    ]),
    n("Stack", "Main", { flex: "1", minWidth: "0px", paddingY: "22px", paddingX: "28px", gap: "16px" }, [
      n("Row", "Page head", { justifyContent: "space-between", alignItems: "center" }, [
        n("Stack", "Head text", { gap: "2px" }, [wt("Sessions", 21, th.text, { fontWeight: "600" }), wt("Refreshes every 5 seconds · 7 recent sessions", 12, th.mute)]),
        n("Row", "Head actions", { gap: "8px" }, [wt("Search sessions", 12, th.mute, { paddingY: "6px", paddingX: "12px", borderRadius: "8px", borderWidth: "1px", borderColor: th.line, width: "180px" }), wt("New session", 12, "#0b0f14", { paddingY: "6px", paddingX: "13px", borderRadius: "8px", background: th.accent, fontWeight: "600" })]),
      ]),
      n("Row", "Stat cards", { gap: "12px" }, [stat("Active sessions", "—", "resumes when subagent finishes"), stat("Messages today", "—", "+38 vs yesterday"), stat("Tokens today", "—", "ctx 38% on current"), stat("Tool calls", "—", "94 ok · 2 awaiting approval")]),
      n("Stack", "Sessions table", { borderRadius: "11px", borderWidth: "1px", borderColor: th.line, background: th.side, overflow: "hidden" }, [
        n("Row", "Table head", { paddingY: "9px", paddingX: "14px", gap: "12px", background: th.raised }, [
          n("Box", "Spacer", { width: "7px" }), wt("SESSION", 10.5, th.mute, { width: "150px", letterSpacing: "0.08em" }), wt("FIRST MESSAGE", 10.5, th.mute, { flex: "1", letterSpacing: "0.08em" }), wt("MODEL", 10.5, th.mute, { width: "110px", letterSpacing: "0.08em" }), wt("SIZE", 10.5, th.mute, { width: "64px", letterSpacing: "0.08em" }), wt("UPDATED", 10.5, th.mute, { width: "60px", letterSpacing: "0.08em" }),
        ]),
        ...sessions.map(row),
      ]),
      n("Row", "Approval banner", { paddingY: "12px", paddingX: "15px", borderRadius: "10px", borderWidth: "1px", borderColor: th.accent, background: "#1b1810", gap: "12px", alignItems: "center", justifyContent: "space-between" }, [
        n("Row", "Approval text", { gap: "9px", alignItems: "center" }, [wt("⚠", 14, th.accent), wt("Approval required in session 20261129_2312_a41c:", 12.5, th.text), mono("git push origin main && ./deploy.sh production", 11.5, th.sec)]),
        n("Row", "Approval actions", { gap: "7px" }, [wt("Allow once", 12, th.text, { paddingY: "4px", paddingX: "11px", borderRadius: "7px", borderWidth: "1px", borderColor: th.line }), wt("Deny", 12, th.text, { paddingY: "4px", paddingX: "11px", borderRadius: "7px", borderWidth: "1px", borderColor: th.line })]),
      ]),
    ]),
  ]);
}

/* ---- batch 2: Cursor, Devin, Replit, v0, Lovable (public web pages) */

function topNav(o: { bg: string; text: string; mute: string; line: string; logo: string; logoColor?: string; links: string[]; right: string[]; cta: string; ctaBg: string; ctaFg: string; width: string; radius?: string; font?: string }) {
  return n("Row", "Top nav", { ...AUTO, width: o.width, paddingY: "14px", alignItems: "center", justifyContent: "space-between" }, [
    n("Row", "Brand + links", { gap: "34px", alignItems: "center" }, [
      wt(o.logo, 19, o.logoColor ?? o.text, { fontWeight: "700", letterSpacing: "-0.02em", fontFamily: o.font ?? SANS }, "Wordmark"),
      n("Row", "Links", { gap: "24px" }, o.links.map((l) => wt(l, 13.5, o.text))),
    ]),
    n("Row", "Right", { gap: "12px", alignItems: "center" }, [
      ...o.right.map((l) => wt(l, 13.5, o.text, { paddingX: "14px", paddingY: "4px", borderRadius: o.radius ?? "999px", borderWidth: "1px", borderColor: o.line })),
      wt(o.cta, 13.5, o.ctaFg, { paddingX: "15px", paddingY: "4px", borderRadius: o.radius ?? "999px", background: o.ctaBg, fontWeight: "500" }),
    ]),
  ]);
}
const dots3 = () => n("Row", "Window controls", { gap: "6px" }, ["#ff5f57", "#febc2e", "#28c840"].map((c) => n("Box", "dot", { width: "10px", height: "10px", borderRadius: "999px", background: c })));

function cursorWeb(): ForgeNode {
  const bg = "#f7f7f4", ink = "#26251e", mute = "#807d72", line = "#e1e0d8";
  const task = (a: string, b: string, active: boolean, done = true) => n("Row", a, { gap: "9px", paddingY: "7px", paddingX: "10px", background: active ? "#ecebe4" : "transparent", alignItems: "center" }, [
    wt(done ? "◯" : "◌", 13, mute, { lineHeight: "1" }), n("Stack", "t", { gap: "0px", flex: "1" }, [wt(a, 12, ink, { fontWeight: "500", whiteSpace: "nowrap" }), wt(b, 11, mute, { whiteSpace: "nowrap" })]),
  ]);
  return n("Page", "Cursor web template", { width: "100%", minHeight: "100%", background: bg, color: ink, display: "flex", flexDirection: "column", fontFamily: SANS }, [
    topNav({ bg, text: ink, mute, line, logo: "⬡ CURSOR", links: ["Models", "Product", "Enterprise", "Pricing", "Resources"], right: ["Sign in", "Contact sales"], cta: "Download", ctaBg: ink, ctaFg: "#fff", width: "1225px" }),
    n("Stack", "Hero", { ...AUTO, width: "100%", maxWidth: "1225px", paddingTop: "70px", gap: "30px" }, [
      wt("Cursor is your coding agent for building ambitious software.", 34, ink, { width: "560px", lineHeight: "1.18", fontWeight: "400", letterSpacing: "-0.01em" }),
      n("Row", "Hero actions", { gap: "12px" }, [
        wt("Download for Windows ↓", 15, "#fff", { paddingX: "22px", paddingY: "12px", borderRadius: "999px", background: ink, height: "44px" }),
        wt("Request a demo →", 15, ink, { paddingX: "22px", paddingY: "12px", borderRadius: "999px", background: "#e7e6df", height: "44px" }),
      ]),
    ]),
    n("Box", "Showcase", { ...AUTO, width: "100%", maxWidth: "1225px", marginTop: "56px", paddingTop: "50px", paddingX: "73px", paddingBottom: "0px", height: "430px", overflow: "hidden", background: "linear-gradient(135deg,#b9a98c 0%,#d7cdb7 45%,#a9a58f 100%)" }, [
      n("Stack", "Cursor Desktop window", { width: "1080px", background: "#f7f7f4", borderRadius: "12px 12px 0 0", overflow: "hidden", height: "400px" }, [
        n("Row", "Title bar", { height: "26px", paddingX: "12px", alignItems: "center", justifyContent: "space-between", borderBottomWidth: "1px", borderColor: line }, [dots3(), wt("Cursor Desktop", 11.5, mute), n("Box", "sp", { width: "40px" })]),
        n("Row", "Panes", { alignItems: "stretch", height: "374px" }, [
          n("Stack", "Agents list", { width: "218px", flex: "none", borderRightWidth: "1px", borderColor: line, paddingY: "8px" }, [
            wt("IN PROGRESS  1", 10.5, mute, { paddingX: "12px", paddingY: "6px" }), task("Plan Mission Control", "Generating plan", false, false),
            wt("READY FOR REVIEW  4", 10.5, mute, { paddingX: "12px", paddingY: "8px" }),
            task("Build Landing Page", "Done. Fonts preload in the head", true), task("PyTorch MNIST Experiments", "10m", false), task("Set up Cursor Rules", "30m", false), task("Bioinformatics Tools", "45m", false),
          ]),
          n("Stack", "Agent thread", { width: "340px", flex: "none", borderRightWidth: "1px", borderColor: line, padding: "12px", gap: "10px" }, [
            wt("Build Landing Page", 12, ink, { fontWeight: "500" }),
            wt("make a landing page based on attached docs explaining what we do", 12.5, ink, { padding: "9px", borderWidth: "1px", borderColor: line, borderRadius: "8px", background: "#fff" }),
            wt("Read  about-acme.md", 11.5, mute), wt("Read  brand-guidelines.pdf", 11.5, mute), wt("Thought  6s", 11.5, mute),
            wt("I'll create a minimal, serif-based landing page that matches your brand voice.", 12.5, ink),
            n("Row", "File a", { justifyContent: "space-between", padding: "8px 10px", borderWidth: "1px", borderColor: line, borderRadius: "8px", background: "#fff" }, [wt("▫ app/page.tsx", 12, ink), wt("+52 -0", 11.5, "#1f8a65")]),
            n("Row", "File b", { justifyContent: "space-between", padding: "8px 10px", borderWidth: "1px", borderColor: line, borderRadius: "8px", background: "#fff" }, [wt("▫ app/globals.css", 12, ink), wt("+18 -0", 11.5, "#1f8a65")]),
          ]),
          n("Stack", "Browser preview", { flex: "1", background: "#f2f1ec" }, [
            n("Row", "URL bar", { height: "34px", paddingX: "14px", gap: "14px", alignItems: "center", borderBottomWidth: "1px", borderColor: line }, [wt("←  →  ↻", 12, mute), wt("http://localhost:3000", 12, ink)]),
            n("Stack", "Preview page", { padding: "28px", gap: "18px" }, [
              wt("Acme Labs", 18, ink, { fontFamily: SERIF, fontStyle: "italic" }),
              wt("Software creation is changing. We are a group of researchers, engineers and designers building tools for the next decade.", 15, ink, { fontFamily: SERIF, lineHeight: "1.5" }),
            ]),
          ]),
        ]),
      ]),
    ]),
  ]);
}

function devinWeb(): ForgeNode {
  const ink = "#171717", mute = "#7c7c7c", line = "#e6e6e6";
  const bot = (a: string, b: string, active: boolean, c: string) => n("Row", a, { gap: "10px", padding: "9px 10px", borderRadius: "8px", background: active ? "#f0f1f4" : "transparent", alignItems: "center" }, [
    n("Box", "avatar", { width: "26px", height: "26px", borderRadius: "7px", background: c }), n("Stack", "t", { gap: "0px", flex: "1" }, [wt(a, 12, ink, { fontWeight: "500" }), wt(b, 10.5, mute, { whiteSpace: "nowrap", overflow: "hidden" })]),
  ]);
  return n("Page", "Devin web template", { width: "100%", minHeight: "100%", background: "#ffffff", color: ink, display: "flex", flexDirection: "column", fontFamily: SANS }, [
    topNav({ bg: "#fff", text: ink, mute, line, logo: "⁂ Devin", links: ["Product ▾", "Solutions ▾", "Resources ▾", "Customers", "Pricing", "Blog"], right: ["Log in"], cta: "Get started", ctaBg: "#000", ctaFg: "#fff", width: "1150px" }),
    n("Stack", "Hero", { ...AUTO, width: "100%", maxWidth: "1150px", paddingTop: "76px", gap: "20px" }, [
      wt("Meet Devin, your team's autonomous software engineer", 40, ink, { width: "620px", lineHeight: "1.12", letterSpacing: "-0.02em" }),
      wt("Devin runs in the cloud or on your machine, tests in its own browser, and won't stop until the PR is ready to merge", 16, mute, { width: "420px", lineHeight: "1.5" }),
      n("Row", "Actions", { gap: "12px", paddingTop: "10px" }, [
        wt("Get started", 15, "#fff", { paddingX: "20px", background: "#000", borderRadius: "999px", height: "44px" }),
        wt("Book a demo", 15, ink, { paddingX: "20px", borderWidth: "1px", borderColor: line, borderRadius: "999px", height: "44px" }),
      ]),
    ]),
    n("Row", "App window", { ...AUTO, width: "100%", maxWidth: "1150px", marginTop: "56px", height: "470px", borderRadius: "14px 14px 0 0", borderWidth: "1px", borderColor: line, overflow: "hidden", alignItems: "stretch", boxShadow: "0 20px 60px rgba(0,0,0,0.08)" }, [
      n("Stack", "Rail", { width: "46px", flex: "none", paddingY: "34px", alignItems: "center", gap: "12px", borderRightWidth: "1px", borderColor: line }, [ic("home", 15, mute), n("Box", "active", { width: "28px", height: "28px", borderRadius: "7px", background: "#ececf0", display: "flex", alignItems: "center", justifyContent: "center" }, [ic("terminal", 14, ink)]), ic("settings", 15, mute), ic("clock", 15, mute), ic("search", 15, mute)]),
      n("Stack", "Bots", { width: "230px", flex: "none", padding: "14px 8px", gap: "2px", borderRightWidth: "1px", borderColor: line }, [
        wt("Bots   +", 12.5, ink, { paddingX: "10px", fontWeight: "500" }),
        bot("Big Boss", "Everything you asked for, the Dropd…", false, "#9aa3b2"), bot("Security Reviewer", "Added to the PR. Admins can require…", true, "#3b5bdb"), bot("Design Engineer", "The Dropdown bug is fixed: Add Su…", false, "#e8590c"),
        wt("Needs you  2", 11.5, mute, { padding: "14px 10px 4px" }),
        wt("Pull requests  2", 11.5, mute, { padding: "6px 10px" }), wt("⑂ Add enterprise SSO", 12, ink, { padding: "4px 10px" }), wt("⑂ Migrate billing to Stripe", 12, ink, { padding: "4px 10px" }),
      ]),
      n("Stack", "Thread", { flex: "1", padding: "18px 26px", gap: "12px" }, [
        wt("Security Reviewer  ›  Add enterprise SSO   XL", 12, ink),
        wt("Add SAML SSO for enterprise orgs", 12.5, ink, { marginLeft: "auto", padding: "8px 14px", background: "#f4f4f5", borderRadius: "999px" }),
        wt("Follow our existing auth patterns and let admins configure their identity provider in organization settings. Keep email login working for everyone else.", 12.5, ink, { marginLeft: "auto", maxWidth: "380px", padding: "9px 14px", background: "#f4f4f5", borderRadius: "14px", lineHeight: "1.5" }),
        wt("›  Explored authentication across 3 repositories", 11.5, mute), wt("›  Implemented SSO and organization settings   +13 -1", 11.5, mute),
        n("Row", "Devin reply", { gap: "10px" }, [n("Box", "logo", { width: "22px", height: "22px", borderRadius: "6px", background: "#222" }), n("Stack", "r", { gap: "6px", flex: "1" }, [wt("Devin  8:05 PM", 11, mute), wt("Here's the PR. Enterprise admins can now configure SSO in organization settings, and members can sign in through their identity provider.", 12.5, ink, { lineHeight: "1.5" })])]),
      ]),
      n("Stack", "PR card", { width: "330px", flex: "none", margin: "36px 18px", padding: "16px", gap: "10px", borderRadius: "12px", background: "#fff", borderWidth: "1px", borderColor: line, boxShadow: "0 8px 30px rgba(0,0,0,0.08)" }, [
        wt("⑂ PR Open · neobase/platform #2922", 11, "#1a7f4b"), wt("Add enterprise SSO", 18, ink, { fontWeight: "600" }),
        wt("bwhuffman   main ← enterprise-sso   12 files changed  +8 -14", 11, mute),
        wt("Devin's analysis", 11.5, mute), wt("Adds SAML single sign-on for enterprise organizations. Admins can configure their identity provider, verify the connection, and require SSO from organization settings.", 12, ink, { lineHeight: "1.5" }),
        n("Box", "Recording", { height: "90px", borderRadius: "8px", background: "#d9d9df" }, []),
      ]),
    ]),
  ]);
}

function replitWeb(): ForgeNode {
  const bg = "#faf8f4", ink = "#3a3a3d", mute = "#8a8780", line = "#e4e1da", org = "#ff5a1f";
  const cat = (l: string, i: string) => n("Stack", l, { width: "70px", gap: "8px", alignItems: "center" }, [
    n("Box", "ico", { ...AUTO, width: "48px", height: "48px", paddingX: "15px", paddingY: "15px", borderRadius: "14px", background: "#f1efea", borderWidth: "1px", borderColor: line }, [ic(i, 17, ink)]), wt(l, 11.5, ink, { ...AUTO }),
  ]);
  return n("Page", "Replit web template", { width: "100%", minHeight: "100%", background: bg, color: ink, display: "flex", flexDirection: "column", fontFamily: SANS }, [
    n("Row", "Nav", { ...AUTO, width: "100%", maxWidth: "1160px", paddingY: "12px", alignItems: "center", justifyContent: "space-between" }, [
      n("Row", "left", { gap: "36px", alignItems: "center" }, [wt("▙ Replit", 20, ink, { fontWeight: "600", letterSpacing: "-0.02em" }), ...["Product ▾", "Solutions ▾", "Pricing", "Enterprise", "Resources ▾"].map((l) => wt(l, 13.5, ink))]),
      n("Row", "right", { gap: "14px", alignItems: "center" }, [wt("Contact sales", 13.5, ink), wt("Log in", 13.5, ink, { paddingX: "16px", borderRadius: "8px", borderWidth: "1px", borderColor: line, height: "38px" }), wt("Sign up", 13.5, "#fff", { paddingX: "16px", borderRadius: "8px", background: org, height: "38px", fontWeight: "500" })]),
    ]),
    n("Stack", "Hero", { ...AUTO, width: "100%", maxWidth: "650px", paddingTop: "170px", gap: "16px" }, [
      wt("What will you build?", 58, ink, { ...AUTO, letterSpacing: "-0.05em", fontWeight: "400" }),
      wt("Turn ideas into apps in minutes, no coding needed", 13.5, ink, { ...AUTO }),
      n("Stack", "Prompt box", { width: "650px", marginTop: "18px", height: "86px", padding: "14px 18px", borderRadius: "22px", borderWidth: "1px", borderColor: line, background: "#f6f5f1", justifyContent: "space-between" }, [
        wt("Create a mobile app that...", 14, mute),
        n("Row", "bar", { justifyContent: "space-between", alignItems: "center" }, [wt("+", 18, ink, { lineHeight: "1" }), wt("→", 15, "#fff", { width: "32px", height: "32px", lineHeight: "32px", borderRadius: "999px", background: "#fdb59b", textAlign: "center" })]),
      ]),
      n("Row", "Categories", { ...AUTO, gap: "22px", paddingTop: "10px" }, [cat("Website", "layout"), cat("Mobile", "phone"), cat("Design", "pen"), cat("Slides", "layers"), cat("Animation", "play")]),
      wt("Try an example prompt  ↻", 11.5, mute, { ...AUTO, paddingTop: "8px" }),
      n("Row", "Examples", { ...AUTO, gap: "10px" }, ["Cohort analysis dashboard", "Hiring tracker", "Quarterly review presentation"].map((l) => wt(l, 13, ink, { paddingX: "12px", borderRadius: "6px", background: "#efede7", borderWidth: "1px", borderColor: line, height: "32px" }))),
    ]),
  ]);
}

function v0Web(): ForgeNode {
  const bg = "#fafafa", ink = "#171717", mute = "#737373", line = "#e5e5e5";
  const chip = (l: string, i: string) => n("Row", l, { gap: "7px", height: "34px", paddingX: "14px", borderRadius: "999px", borderWidth: "1px", borderColor: line, background: "#fff", alignItems: "center" }, [ic(i, 13, ink), wt(l, 13, ink)]);
  const card = (c: string, title: string, fg: string) => n("Stack", title, { flex: "1", height: "170px", borderRadius: "10px 10px 0 0", background: c, padding: "20px", gap: "8px", overflow: "hidden", borderWidth: "1px", borderColor: line }, [wt(title, 18, fg, { fontFamily: SERIF, ...AUTO, textAlign: "center", maxWidth: "260px" })]);
  return n("Page", "v0 web template", { width: "100%", minHeight: "100%", background: bg, color: ink, display: "flex", flexDirection: "column", fontFamily: SANS }, [
    n("Row", "Nav", { width: "100%", paddingY: "14px", paddingX: "24px", alignItems: "center", justifyContent: "space-between" }, [
      n("Row", "left", { gap: "26px", alignItems: "center" }, [wt("v0", 22, ink, { fontWeight: "800", letterSpacing: "-0.06em" }), ...["Templates ▾", "Enterprise", "Pricing", "iOS", "Students", "FAQ"].map((l) => wt(l, 13.5, mute))]),
      n("Row", "right", { gap: "10px" }, [wt("Log In", 13, ink, { paddingX: "14px", borderRadius: "7px", borderWidth: "1px", borderColor: line, background: "#fff", height: "34px" }), wt("Sign Up", 13, "#fff", { paddingX: "14px", borderRadius: "7px", background: ink, height: "34px" })]),
    ]),
    n("Stack", "Hero", { ...AUTO, width: "100%", maxWidth: "690px", paddingTop: "80px", gap: "26px" }, [
      wt("◍  Use your ChatGPT plan in v0  ›", 12.5, ink, { ...AUTO, paddingX: "14px", borderRadius: "999px", borderWidth: "1px", borderColor: line, background: "#fff", height: "32px" }),
      wt("What do you want to create?", 32, ink, { ...AUTO, fontWeight: "700", letterSpacing: "-0.03em" }),
      n("Stack", "Prompt", { height: "108px", padding: "16px", borderRadius: "12px", borderWidth: "1px", borderColor: "#d4d4d4", background: "#fff", justifyContent: "space-between" }, [
        wt("Ask v0 to build...", 14, mute),
        n("Row", "bar", { justifyContent: "space-between", alignItems: "center" }, [wt("◎  v0 Max  ▾", 13, ink), n("Row", "r", { gap: "14px", alignItems: "center" }, [ic("mic", 14, mute), wt("↑", 14, mute, { width: "30px", height: "30px", lineHeight: "30px", borderRadius: "999px", background: "#e5e5e5", textAlign: "center" })])]),
      ]),
      n("Row", "Chips", { ...AUTO, gap: "9px" }, [chip("Contact Form", "mail"), chip("Image Editor", "image"), chip("Mini Game", "sparkles"), chip("Finance Calculator", "activity")]),
    ]),
    n("Stack", "Templates", { ...AUTO, width: "100%", maxWidth: "1180px", marginTop: "92px", gap: "18px" }, [
      n("Row", "Templates head", { justifyContent: "space-between", alignItems: "center" }, [wt("Start with a template", 21, ink, { fontWeight: "600", letterSpacing: "-0.02em" }), n("Row", "Cats", { gap: "9px" }, [chip("Apps and Games", "layout"), chip("Landing Pages", "layout"), chip("Components", "grid"), chip("Dashboards", "activity"), wt("Browse all  ›", 13, ink)])]),
      n("Row", "Cards", { gap: "22px" }, [card("#0a0a0a", "v0 Img Gen Playground", "#fff"), card("#f4f1ec", "Effortless custom contract billing by Brillance", "#2b2b2b"), card("#111111", "I create; therefore I am", "#f2f2f2")]),
    ]),
  ]);
}

function lovableWeb(): ForgeNode {
  const ink = "#1c1c1c", mute = "#6b6b6b", line = "#e4e2dd";
  return n("Page", "Lovable web template", { width: "100%", minHeight: "100%", background: "#fcfbf8", color: ink, display: "flex", flexDirection: "column", fontFamily: SANS }, [
    n("Row", "Nav", { ...AUTO, width: "100%", maxWidth: "1170px", paddingY: "14px", alignItems: "center", justifyContent: "space-between", zIndex: "2" }, [
      n("Row", "left", { gap: "46px", alignItems: "center" }, [wt("◖ Lovable", 20, ink, { fontWeight: "700", letterSpacing: "-0.03em" }), n("Row", "links", { gap: "26px" }, ["Solutions ▾", "Resources ▾", "Community", "Enterprise", "Pricing", "Security"].map((l) => wt(l, 13, ink)))]),
      n("Row", "right", { gap: "10px" }, [wt("Log in", 13, ink, { paddingX: "16px", borderRadius: "999px", borderWidth: "1px", borderColor: line, background: "#fff", height: "34px" }), wt("Get started", 13, "#fff", { paddingX: "16px", borderRadius: "999px", background: "#0c0c0c", height: "34px" })]),
    ]),
    n("Stack", "Hero field", { width: "100%", height: "640px", paddingTop: "140px", gap: "18px", background: "linear-gradient(180deg,#fcfbf8 0%,#cfdcff 22%,#4d86ff 42%,#b48cf5 60%,#ff7ad1 80%,#ff2e88 100%)" }, [
      wt("Build something Lovable", 56, ink, { ...AUTO, fontWeight: "700", letterSpacing: "-0.04em" }),
      wt("Bring a new product, internal tool, or entire company to life.", 16, "#4a4a4a", { ...AUTO }),
      n("Stack", "Prompt", { ...AUTO, width: "100%", maxWidth: "660px", height: "98px", marginTop: "30px", padding: "16px 20px", borderRadius: "28px", background: "#fff", justifyContent: "space-between", boxShadow: "0 10px 40px rgba(60,60,160,0.18)" }, [
        wt("Ask Lovable to create a landing page for my...", 15, "#7b7b7b"),
        n("Row", "bar", { justifyContent: "space-between", alignItems: "center" }, [wt("+", 16, ink, { width: "30px", height: "30px", lineHeight: "28px", borderRadius: "999px", borderWidth: "1px", borderColor: line, textAlign: "center" }), n("Row", "r", { gap: "16px", alignItems: "center" }, [wt("Build ▾", 13, mute), ic("mic", 14, mute)])]),
      ]),
    ]),
  ]);
}

/* ---- batch 2: Bolt, Manus, GitHub Copilot, LangSmith, Windsurf / Devin Desktop */

function boltWeb(): ForgeNode {
  const ink = "#ffffff", mute = "#a9b4c6";
  const cat = (l: string, i: string) => n("Stack", l, { width: "70px", gap: "8px" }, [
    n("Box", "ico", { ...AUTO, width: "64px", height: "64px", paddingX: "20px", paddingY: "20px", borderRadius: "12px", background: "#0a3a7d", borderWidth: "1px", borderColor: "#1d57a6" }, [ic(i, 24, "#dfe9f7")]), wt(l, 11.5, "#cfd9ea", { ...AUTO }),
  ]);
  const src = (l: string) => wt(l, 12.5, "#e8eefb", { paddingX: "12px", borderRadius: "999px", borderWidth: "1px", borderColor: "#2c5ea8", background: "#0b2f66", height: "28px" });
  return n("Page", "Bolt web template", { width: "100%", minHeight: "100%", background: "#0f0f10", color: ink, display: "flex", flexDirection: "column", fontFamily: SANS }, [
    n("Row", "Nav", { ...AUTO, width: "100%", maxWidth: "1120px", paddingY: "16px", alignItems: "center", justifyContent: "space-between" }, [
      wt("bolt.new", 21, "#fff", { fontWeight: "800", fontStyle: "italic", letterSpacing: "-0.03em" }),
      n("Row", "links", { gap: "34px" }, ["Solutions ▾", "Resources ▾", "Careers", "Pricing"].map((l) => wt(l, 13.5, "#d7dbe3"))),
      n("Row", "right", { gap: "22px" }, [wt("Sign in", 13.5, "#d7dbe3"), wt("Get Started", 13.5, "#fff", { paddingX: "12px", borderRadius: "8px", background: "#1488fc", height: "36px", fontWeight: "500" })]),
    ]),
    n("Stack", "Hero field", { ...AUTO, width: "100%", maxWidth: "1236px", height: "660px", borderRadius: "22px", paddingTop: "100px", gap: "16px", overflow: "hidden", background: "linear-gradient(160deg,#04122e 0%,#0a49c9 28%,#0a8bff 48%,#0652c4 70%,#0f0f10 100%)", borderWidth: "1px", borderColor: "#34363c" }, [
      wt("What will you build today?", 46, "#fff", { ...AUTO, fontWeight: "700", letterSpacing: "-0.03em" }),
      wt("Create stunning apps & websites by chatting with AI.", 17, "#c8d3e6", { ...AUTO }),
      n("Stack", "Prompt", { ...AUTO, width: "100%", maxWidth: "640px", height: "140px", marginTop: "20px", padding: "20px", borderRadius: "22px", background: "#1c1c1e", borderWidth: "1px", borderColor: "#3a3a3d", justifyContent: "space-between" }, [
        wt("Let's build a KPI dashboard.", 14.5, "#8b8b91"),
        n("Row", "bar", { justifyContent: "space-between", alignItems: "center" }, [wt("+", 18, "#fff", { width: "32px", height: "32px", lineHeight: "30px", borderRadius: "999px", borderWidth: "1px", borderColor: "#4a4a4f", textAlign: "center" }), n("Row", "r", { gap: "18px", alignItems: "center" }, [wt("Plan", 12.5, "#bdbdc4"), ic("mic", 14, "#bdbdc4"), wt("Build now  ➤", 14, "#8fb7e6", { paddingX: "16px", borderRadius: "999px", background: "#255b8f", height: "36px" })])]),
      ]),
      n("Row", "Categories", { ...AUTO, gap: "20px", paddingTop: "22px" }, [cat("Website", "globe"), cat("App", "layout"), cat("Prototype", "paint"), cat("Slides", "bar-chart")]),
      n("Row", "Sources", { ...AUTO, gap: "10px", paddingTop: "22px", alignItems: "center" }, [wt("or start from", 13, "#cfd9ea"), src("Figma"), src("GitHub"), src("Team template")]),
    ]),
  ]);
}

function manusWeb(): ForgeNode {
  const ink = "#1a1a1a", line = "#e3e2de";
  const chip = (l: string, i: string, tag?: string) => n("Row", l, { gap: "8px", paddingX: "14px", height: "40px", borderRadius: "999px", borderWidth: "1px", borderColor: line, background: "#fbfbfa", alignItems: "center" }, [ic(i, 14, "#555"), wt(l, 13.5, ink), ...(tag ? [wt(tag, 12, "#1a7ee6", { paddingX: "6px", borderRadius: "5px", background: "#e4f0fd", height: "20px", lineHeight: "20px" })] : [])]);
  return n("Page", "Manus web template", { width: "100%", minHeight: "100%", background: "#f8f8f7", color: ink, display: "flex", flexDirection: "column", fontFamily: SANS }, [
    n("Row", "Nav", { ...AUTO, width: "100%", maxWidth: "1030px", paddingY: "14px", alignItems: "center", justifyContent: "space-between" }, [
      wt("✋ manus", 21, ink, { fontFamily: SERIF, fontWeight: "700" }),
      n("Row", "links", { gap: "30px" }, ["Features", "Solutions", "Resources", "Events", "Business", "Pricing"].map((l) => wt(l, 13, "#4a4a4a"))),
      n("Row", "right", { gap: "8px" }, [wt("Sign in", 13, "#fff", { paddingX: "12px", borderRadius: "8px", background: "#1a1a1a", height: "34px" }), wt("Sign up", 13, ink, { paddingX: "12px", borderRadius: "8px", borderWidth: "1px", borderColor: line, height: "34px" })]),
    ]),
    wt("Up to 33% off this Black Friday   |   Ends in 1 day 06 : 18 : 15   →", 13, "#fff", { width: "100%", background: "#111", textAlign: "center", height: "44px", lineHeight: "44px" }),
    n("Box", "Video card", { ...AUTO, marginTop: "64px", width: "240px", height: "135px", borderRadius: "14px", background: "linear-gradient(200deg,#bfd8f2 0%,#3d52c4 55%,#05060c 100%)" }, [wt("Introducing Manus 2.0", 13, "#fff", { textAlign: "center", paddingTop: "52px" })]),
    wt("What can I do for you?", 40, ink, { ...AUTO, marginTop: "48px", fontFamily: SERIF, fontWeight: "400", letterSpacing: "-0.01em" }),
    n("Stack", "Prompt", { ...AUTO, marginTop: "34px", width: "768px", height: "128px", padding: "16px 18px", borderRadius: "24px", background: "#fff", borderWidth: "1px", borderColor: line, boxShadow: "0 8px 30px rgba(0,0,0,0.05)", justifyContent: "space-between" }, [
      wt("Assign a task or ask anything", 15, "#a3a3a3"),
      n("Row", "bar", { justifyContent: "space-between", alignItems: "center" }, [wt("+", 18, ink, { width: "32px", height: "32px", lineHeight: "30px", borderRadius: "999px", borderWidth: "1px", borderColor: line, textAlign: "center" }), wt("↑", 15, "#999", { width: "32px", height: "32px", lineHeight: "32px", borderRadius: "999px", background: "#ececec", textAlign: "center" })]),
    ]),
    n("Row", "Chips", { ...AUTO, marginTop: "18px", gap: "10px" }, [chip("Create slides", "layers"), chip("Build website", "code"), chip("Create games", "sparkles", "New"), chip("Video", "play", "New"), wt("More", 13.5, ink, { paddingX: "16px", borderRadius: "999px", borderWidth: "1px", borderColor: line, background: "#fbfbfa", height: "40px" })]),
  ]);
}

function copilotWeb(): ForgeNode {
  const bg = "#000", line = "#2a2d31", green = "#1a7f37";
  const nav = (i: string, l: string, a = false) => n("Row", l, { gap: "10px", padding: "9px 10px", borderRadius: "7px", background: a ? "#1b2420" : "transparent", alignItems: "center" }, [ic(i, 14, "#d0d4d9"), wt(l, 12.5, "#e6e9ec")]);
  return n("Page", "GitHub Copilot web template", { width: "100%", minHeight: "100%", background: bg, color: "#fff", display: "flex", flexDirection: "column", fontFamily: SANS }, [
    wt("30% off Copilot Fusion usage until Dec 31.   Learn more", 13.5, "#fff", { width: "100%", background: "#212b27", textAlign: "center", height: "42px", lineHeight: "42px" }),
    n("Row", "GitHub nav", { width: "100%", paddingX: "16px", paddingY: "14px", gap: "28px", alignItems: "center", borderBottomWidth: "1px", borderColor: line }, [
      wt("◉", 30, "#fff", { lineHeight: "1" }), ...["Products ▾", "Developers ▾", "Businesses ▾", "Resources ▾", "Pricing"].map((l) => wt(l, 13.5, "#fff")),
      wt("Search                          /", 13, "#9ea4ab", { marginLeft: "auto", width: "200px", paddingX: "12px", height: "34px", borderRadius: "7px", borderWidth: "1px", borderColor: "#444", textAlign: "left" }),
      wt("Sign in", 13.5, "#fff"), wt("Sign up", 13.5, "#000", { paddingX: "14px", borderRadius: "7px", background: "#fff", height: "34px", fontWeight: "500" }),
    ]),
    n("Row", "Hero", { width: "100%", height: "345px", borderBottomWidth: "1px", borderColor: line }, [
      n("Stack", "Hero left", { flex: "1", paddingX: "64px", paddingTop: "120px", gap: "16px", borderRightWidth: "1px", borderColor: line }, [wt("AI CODING AGENT ▌", 13.5, "#9ea4ab", { fontFamily: MONO, letterSpacing: "0.04em" }), wt("GitHub Copilot", 52, "#fff", { letterSpacing: "-0.03em" })]),
      n("Stack", "Hero right", { flex: "1", paddingX: "64px", paddingTop: "70px", gap: "14px" }, [
        wt("Move from a single task to a project spanning repositories without losing context. Bring in the tools you use, automate recurring work, and decide what ships.", 16, "#a9afb6", { lineHeight: "1.5", maxWidth: "400px" }),
        n("Row", "dl", { gap: "1px" }, [wt("Download for Windows (x64)", 15, "#fff", { paddingX: "18px", background: green, borderRadius: "6px 0 0 6px", height: "44px" }), wt("⌄", 15, "#fff", { paddingX: "14px", background: green, borderRadius: "0 6px 6px 0", height: "44px" })]),
        wt("See plans & pricing", 15, "#fff", { paddingX: "20px", background: "#25282c", borderRadius: "6px", height: "42px", width: "210px" }),
      ]),
    ]),
    n("Stack", "Showcase", { width: "100%", background: "#0a0d0c", paddingTop: "80px", height: "330px" }, [
      n("Row", "Copilot window", { ...AUTO, width: "100%", maxWidth: "1024px", height: "240px", borderRadius: "10px 10px 0 0", borderWidth: "1px", borderColor: "#32363b", background: "#0c0e0d", overflow: "hidden" }, [
        n("Stack", "Win side", { width: "250px", flex: "none", padding: "10px", gap: "2px", borderRightWidth: "1px", borderColor: line }, [wt("⎘  GitHub Copilot", 11, "#9ea4ab", { paddingBottom: "8px" }), nav("home", "Home", true), nav("git-branch", "Pull requests"), nav("calendar", "Automations"), nav("folder", "Customize")]),
        n("Stack", "Win main", { flex: "1", padding: "14px 18px", gap: "26px" }, [wt("Top issues", 13, "#e6e9ec"), wt("Check the top 5 issues in this repo and open a session with a plan for each", 13.5, "#fff", { marginLeft: "auto", padding: "10px 14px", borderRadius: "10px", background: "#1a1c1e" }), wt("⠿ 0s", 11.5, "#8b9097")]),
      ]),
    ]),
  ]);
}

function langsmithWeb(): ForgeNode {
  const navy = "#0b2a63", line = "#d9e2ee";
  const region = (l: string, a = false) => wt(l, 14, "#0b1d3a", { flex: "1", height: "42px", lineHeight: "42px", borderRadius: "7px", borderWidth: "1px", borderColor: a ? "#2a8fe0" : line, background: a ? "#e3f1fd" : "#fff", textAlign: "center" });
  const field = (l: string, ph: string) => n("Stack", l, { gap: "6px" }, [wt(l, 13.5, "#0b1d3a", { fontWeight: "500" }), wt(ph, 14, "#8a96a8", { paddingX: "14px", height: "40px", borderRadius: "7px", borderWidth: "1px", borderColor: line, background: "#fff" })]);
  return n("Page", "LangSmith web template", { width: "100%", minHeight: "100%", background: "linear-gradient(90deg,#eaf5ff 0%,#f4faff 60%,#f2f8fe 100%)", color: navy, display: "flex", flexDirection: "row", fontFamily: SANS }, [
    n("Stack", "Left", { width: "670px", flex: "none", paddingLeft: "100px", paddingTop: "128px", gap: "22px" }, [
      wt("LangSmith", 34, navy, { fontWeight: "700", letterSpacing: "-0.05em" }),
      wt("The platform for agent engineering", 50, navy, { lineHeight: "1.06", letterSpacing: "-0.03em", width: "470px", fontWeight: "400" }),
      wt("Observe, evaluate, and deploy your agents. Build agents without code.", 14, "#12306a", { fontFamily: MONO, width: "420px", lineHeight: "1.6" }),
      wt("Trusted by", 14, "#12306a", { fontFamily: MONO, paddingTop: "46px" }),
      n("Row", "Logos 1", { gap: "34px" }, ["RIPPLING", "clay", "Harvey", "Vanta"].map((l) => wt(l, 17, navy, { fontWeight: "700" }))),
      n("Row", "Logos 2", { gap: "34px" }, ["NVIDIA", "coinbase", "workday", "BRIDGEWATER"].map((l) => wt(l, 16, navy, { fontWeight: "700" }))),
    ]),
    n("Stack", "Sign-up card", { width: "498px", height: "660px", marginTop: "64px", padding: "32px 40px", gap: "14px", borderRadius: "16px", background: "#fff", borderWidth: "1px", borderColor: "#e4ebf4" }, [
      n("Row", "Tabs", { gap: "16px", ...AUTO, paddingBottom: "8px" }, [wt("Sign Up", 20, "#0b1d3a", { fontWeight: "500" }), wt("Log In", 20, "#7b879b")]),
      wt("First, choose a data region on  ☁ GCP ⌄", 13.5, "#334", { ...AUTO }),
      n("Row", "Regions", { gap: "8px" }, [region("US", true), region("EU"), region("APAC")]),
      wt("This can't be changed later.  Learn more", 12.5, "#667", { ...AUTO }),
      wt("Sign up with", 13.5, "#334", { ...AUTO }),
      n("Row", "Providers", { gap: "8px" }, [region("Google"), region("Github"), region("Discord")]),
      wt("or continue with email", 13.5, "#334", { ...AUTO }),
      field("Email", "Your email address"), field("Password", "Your password"),
      wt("Continue", 14, "#9cc7ee", { height: "42px", borderRadius: "7px", background: "#eef7ff", borderWidth: "1px", borderColor: "#b9dcf8", textAlign: "center" }),
      wt("We'll email you a confirmation link to complete sign up.", 12.5, "#556", { ...AUTO }),
    ]),
  ]);
}

function windsurfWeb(): ForgeNode {
  const ink = "#111", mute = "#777", line = "#e6e6e6";
  const col = (title: string, count: string, cards: [string, string, string?][]) => n("Stack", title, { flex: "1", gap: "10px" }, [
    n("Row", "Col head", { justifyContent: "space-between", paddingY: "6px" }, [wt(`${title}   ${count}`, 13, ink), wt("···", 13, mute)]),
    ...cards.map(([a, b, c]) => n("Stack", a, { padding: "12px", gap: "14px", borderRadius: "8px", borderWidth: "1px", borderColor: line, background: "#fff" }, [wt(c ? c : " ", 11, mute), wt(a, 13, ink, { fontWeight: "500", lineHeight: "1.35" }), wt(b, 11, mute)])),
  ]);
  const side = (i: string, l: string, a = false) => n("Row", l, { gap: "9px", padding: "7px 10px", borderRadius: "7px", background: a ? "#e8e8e8" : "transparent", alignItems: "center" }, [ic(i, 14, "#555"), wt(l, 12.5, ink)]);
  return n("Page", "Windsurf web template", { width: "100%", minHeight: "100%", background: "#fafafa", color: ink, display: "flex", flexDirection: "column", fontFamily: SANS }, [
    topNav({ bg: "#fafafa", text: ink, mute, line, logo: "⁂ Devin", links: ["Product ▾", "Solutions ▾", "Resources ▾", "Customers", "Pricing", "Blog"], right: ["Log in"], cta: "Download", ctaBg: "#000", ctaFg: "#fff", width: "1150px" }),
    n("Stack", "Hero", { ...AUTO, width: "100%", maxWidth: "1150px", paddingTop: "70px", gap: "18px" }, [
      wt("Devin Desktop", 40, ink, { letterSpacing: "-0.02em" }),
      wt("Manage any agent, locally or in the cloud, from one command center. Plan, review, and ship with a team of agents", 16, mute, { width: "520px", lineHeight: "1.5" }),
      wt("Download for Windows", 15, "#fff", { paddingX: "20px", background: "#000", borderRadius: "999px", height: "42px", width: "250px" }),
    ]),
    n("Box", "Showcase", { ...AUTO, width: "100%", maxWidth: "1113px", marginTop: "52px", paddingTop: "44px", paddingX: "32px", height: "430px", overflow: "hidden", background: "linear-gradient(135deg,#8fa7b3,#b7c9d1 55%,#9db3bd)" }, [
      n("Row", "App", { background: "#fafafa", borderRadius: "12px 12px 0 0", height: "400px", overflow: "hidden" }, [
        n("Stack", "Side", { width: "266px", flex: "none", padding: "12px 8px", gap: "2px", borderRightWidth: "1px", borderColor: line }, [
          n("Box", "tl", { padding: "4px 8px 12px" }, [dots3()]), side("plus", "New session", true), side("clock", "Automations"), side("shield", "Security"), side("git-branch", "Review"), side("file", "Wiki"), side("settings", "Customize"), wt("Sessions", 12.5, ink, { padding: "14px 10px 4px" }), side("git-branch", "Open"),
        ]),
        n("Stack", "Board", { flex: "1", padding: "12px 16px", gap: "12px" }, [
          wt("←  →   Sessions", 13, ink),
          n("Row", "Tabs", { gap: "10px" }, [wt("Board", 12.5, ink, { paddingX: "12px", borderRadius: "6px", background: "#fff", borderWidth: "1px", borderColor: line, height: "28px" }), wt("List", 12.5, mute, { paddingX: "8px" }), wt("Search sessions", 12.5, "#999", { marginLeft: "auto", width: "220px", paddingX: "12px", borderRadius: "8px", background: "#efefef", height: "30px", textAlign: "left" })]),
          n("Row", "Filters", { gap: "8px" }, ["Status ⌄", "Space ⌄", "Pull request ⌄", "Agent ⌄"].map((l) => wt(l, 12, "#444", { paddingX: "12px", borderRadius: "999px", borderWidth: "1px", borderColor: line, background: "#fff", height: "28px" }))),
          n("Row", "Columns", { gap: "12px", paddingTop: "6px" }, [
            col("Running", "2", [["Widen the model hidden dimension", "Working..."]]),
            col("✓ Waiting for review", "2", [["Add a learning rate warmup phase", "PR is ready", "Learning rate tuning"]]),
            col("✓ Done", "3", [["Switch the MLP activation to GELU", "42m ago"]]),
          ]),
        ]),
      ]),
    ]),
  ]);
}

/* ---- batch 3: Jules, ChatGPT, Gemini, Grok, Perplexity */

function julesWeb(): ForgeNode {
  const bg = "#1d0a3f", pur = "#6b2fcf", mute = "#6f5a9a";
  const kw = (c: string, ln: number, parts: [string, string][]) => n("Row", `line ${ln}`, { gap: "0px" }, [mono(String(ln).padStart(2) + "   ", 13, "#4a3a7a"), ...parts.map(([t1, col]) => mono(t1, 13, col))]);
  return n("Page", "Jules web template", { width: "100%", minHeight: "100%", background: bg, color: "#fff", display: "flex", flexDirection: "column", fontFamily: MONO }, [
    n("Row", "Nav", { width: "100%", paddingX: "24px", paddingY: "16px", justifyContent: "space-between", alignItems: "center" }, [
      emo("🐙", 28),
      n("Row", "r", { gap: "16px" }, [wt("↓ Plans", 14, "#fff", { paddingX: "14px", height: "38px", borderWidth: "3px", borderColor: "#17d4ee", fontWeight: "700", fontFamily: MONO }), wt("Try Jules", 14, "#fff", { paddingX: "16px", height: "38px", background: pur, fontWeight: "700", fontFamily: MONO })]),
    ]),
    wt("JULES", 100, "#5a2ca8", { ...AUTO, marginTop: "6px", fontFamily: MONO, fontWeight: "900", letterSpacing: "0.1em", lineHeight: "1" }),
    wt("An Autonomous Coding Agent", 14, "#fff", { ...AUTO, marginTop: "26px", fontFamily: MONO }),
    n("Stack", "Code window", { ...AUTO, marginTop: "56px", width: "1000px", padding: "34px 50px", background: "#0f0820", borderWidth: "6px", borderColor: "#3c1c7a", gap: "6px" }, [
      kw("", 1, [["// Objective: Change UserOnboarding to use a state machine for steps", "#5b4a8f"]]), kw("", 2, []),
      kw("", 3, [["class ", "#ff6fae"], ["UserOnboarding {", "#fff"]]), kw("", 4, [["  constructor(user) {", "#fff"]]),
      kw("", 5, [["    this", "#ff6fae"], [".user = user;", "#fff"]]), kw("", 6, []), kw("", 7, [["    this", "#ff6fae"], [".step", "#fff"]]),
      kw("", 8, []), kw("", 9, [["    this", "#ff6fae"], [".currentStep = 0;", "#fff"]]), kw("", 10, [["  }", "#fff"]]),
    ]),
  ]);
}

/* ---- interactivity helpers: props drive the Preview runtime (view, go, set, toggle, showIf, chat, feed, sendFeed) */
function A<T extends ForgeNode>(node: T, props: Record<string, string>): T {
  node.props = { ...node.props, ...props };
  return node;
}
function chatInput(feed: string, placeholder: string, size: number, color: string, width: string, bg = "transparent"): ForgeNode {
  return n("Input", "Chat input", { width, height: "40px", fontSize: `${size}px`, color, background: bg, borderWidth: "0px", padding: "0px", fontFamily: SANS, outline: "none" }, [], { placeholder, chat: feed });
}
type Plan = { name: string; price: string; per: string; blurb: string; feats: string[]; cta: string; hot?: boolean };
function pricingView(view: string, title: string, sub: string, plans: Plan[], th: { ink: string; mute: string; line: string; bg: string; card: string; accent: string; accentFg: string; font?: string }, goOnPress: string): ForgeNode {
  return A(n("Stack", "Pricing view", { ...AUTO, width: "100%", maxWidth: "900px", paddingTop: "56px", paddingBottom: "56px", gap: "10px", background: th.bg, fontFamily: th.font ?? SANS }, [
    wt(title, 38, th.ink, { ...AUTO, letterSpacing: "-0.02em", fontWeight: "600" }),
    wt(sub, 15, th.mute, { ...AUTO, marginBottom: "26px" }),
    n("Row", "Plans", { gap: "16px", alignItems: "stretch" }, plans.map((p) => n("Stack", p.name, { flex: "1", padding: "26px 24px", gap: "10px", borderRadius: "18px", borderWidth: p.hot ? "2px" : "1px", borderColor: p.hot ? th.accent : th.line, background: th.card }, [
      wt(p.name, 20, th.ink, { fontWeight: "600" }),
      n("Row", "price", { alignItems: "flex-end", gap: "6px" }, [wt(p.price, 40, th.ink, { fontWeight: "600", letterSpacing: "-0.02em" }), wt(p.per, 13, th.mute, { paddingBottom: "8px" })]),
      wt(p.blurb, 13.5, th.mute, { lineHeight: "1.45", minHeight: "40px" }),
      A(wt(p.cta, 14.5, p.hot ? th.accentFg : th.ink, { height: "44px", lineHeight: "44px", borderRadius: "999px", background: p.hot ? th.accent : "transparent", borderWidth: "1px", borderColor: p.hot ? th.accent : th.line, textAlign: "center", fontWeight: "600" }), { go: goOnPress }),
      ...p.feats.map((f) => wt("\u2713  " + f, 13.5, th.ink, { lineHeight: "1.45" })),
    ]))),
  ]), { view });
}
function loginView(view: string, product: string, th: { ink: string; mute: string; line: string; bg: string; card: string; accent: string; accentFg: string }, back: string): ForgeNode {
  const field = (feed: string, ph: string) => n("Row", ph, { width: "100%", height: "46px", paddingX: "14px", borderRadius: "10px", borderWidth: "1px", borderColor: th.line, background: "#fff", alignItems: "center" }, [chatInput(feed, ph, 14.5, th.ink, "100%")]);
  return A(n("Stack", "Login view", { ...AUTO, width: "100%", maxWidth: "400px", marginTop: "90px", padding: "34px", gap: "14px", borderRadius: "18px", background: th.card, borderWidth: "1px", borderColor: th.line }, [
    wt("Welcome to " + product, 24, th.ink, { ...AUTO, fontWeight: "600" }),
    wt("Log in or create an account to continue.", 13.5, th.mute, { ...AUTO, marginBottom: "8px" }),
    field("login-email", "Email address"),
    A(wt("Continue", 15, th.accentFg, { height: "46px", lineHeight: "46px", borderRadius: "999px", background: th.accent, textAlign: "center", fontWeight: "600", width: "100%" }), { go: back }),
    wt("or", 12, th.mute, { ...AUTO }),
    A(wt("Continue with Google", 14.5, th.ink, { height: "46px", lineHeight: "46px", borderRadius: "999px", borderWidth: "1px", borderColor: th.line, textAlign: "center", width: "100%", background: "#fff" }), { go: back }),
    A(wt("Back", 13, th.mute, { ...AUTO, marginTop: "4px" }), { go: back }),
  ]), { view });
}

function chatgptWeb(): ForgeNode {
  const ink = "#0d0d0d", line = "#e5e5e5";
  const item = (i: string, l: string, ext = false, go = "") => A(n("Row", l, { gap: "10px", padding: "8px 10px", alignItems: "center", justifyContent: "space-between" }, [n("Row", "l", { gap: "10px", alignItems: "center" }, [ic(i, 16, ink), wt(l, 13.5, ink)]), ext ? ic("external-link", 12, "#888") : n("Box", "s", { width: "1px" })]), go ? { go } : {});
  return n("Page", "ChatGPT web template", { width: "100%", minHeight: "100%", background: "#fcfcfc", color: ink, display: "flex", flexDirection: "row", fontFamily: SANS }, [
    n("Stack", "Sidebar", { width: "260px", flex: "none", minHeight: "100%", background: "#fafafa", borderRightWidth: "1px", borderColor: line, padding: "14px 8px", gap: "2px" }, [
      n("Row", "Head", { justifyContent: "space-between", padding: "4px 10px 14px" }, [wt("ChatGPT", 20, ink, { fontWeight: "600", letterSpacing: "-0.02em" }), ic("sidebar", 16, "#555")]),
      item("pen", "New chat", false, "home"), item("image", "Images", false, "images"), item("package", "Plugins", false, "images"), item("star", "See plans and pricing", true, "plans"), item("help-circle", "Help", true, "help"), item("compass", "Deep research", false, "home"), A(item("settings", "Settings"), { toggle: "settings" }),
      n("Stack", "Login promo", { marginTop: "auto", padding: "20px", gap: "10px", borderTopWidth: "1px", borderColor: line }, [wt("Get responses tailored to you", 15, ink, { fontWeight: "600", width: "140px" }), wt("Log in to get answers based on saved chats, plus create images and upload files.", 11.5, "#444", { lineHeight: "1.4" }), A(wt("Log in", 13.5, ink, { width: "200px", height: "42px", lineHeight: "42px", borderRadius: "999px", background: "#f1f1f1", textAlign: "center" }), { go: "login" })]),
    ]),
    n("Stack", "Main", { flex: "1", paddingTop: "0px" }, [
      n("Row", "Top", { justifyContent: "flex-end", gap: "8px", padding: "10px 16px" }, [A(wt("Log in", 14, "#fff", { paddingX: "16px", height: "42px", borderRadius: "999px", background: "#0d0d0d" }), { go: "login" }), A(wt("Sign up for free", 14, ink, { paddingX: "16px", height: "42px", borderRadius: "999px", borderWidth: "1px", borderColor: line, background: "#fff" }), { go: "login" })]),
      A(n("Stack", "Home view", { flex: "1", alignItems: "center" }, [
        A(n("Stack", "Messages", { ...AUTO, marginTop: "40px", width: "768px", gap: "4px", minHeight: "0px" }), { feed: "chatgpt", bubbleBg: "#f1f1f1", bubbleFg: "#0d0d0d" }),
      wt("Where should we begin?", 28, ink, { ...AUTO, marginTop: "120px", fontWeight: "400" }),
      n("Row", "Composer", { ...AUTO, marginTop: "24px", width: "768px", height: "52px", paddingX: "12px", borderRadius: "999px", borderWidth: "1px", borderColor: "#d4d4d4", background: "#fff", justifyContent: "space-between", alignItems: "center", boxShadow: "0 4px 20px rgba(0,0,0,0.05)" }, [
        n("Row", "left", { gap: "16px", alignItems: "center" }, [wt("+", 22, ink, { lineHeight: "1" }), chatInput("chatgpt", "Ask ChatGPT", 15, "#0d0d0d", "520px")]),
        n("Row", "right", { gap: "14px", alignItems: "center" }, [ic("mic", 18, ink), A(wt("↑", 16, "#fff", { width: "32px", height: "32px", lineHeight: "32px", borderRadius: "999px", background: "#3d6bf0", textAlign: "center" }), { sendFeed: "chatgpt" })]),
      ]),
      A(wt("✦  Surprise me", 14, "#2a2a4a", { ...AUTO, marginTop: "18px", paddingX: "18px", height: "44px", borderRadius: "999px", borderWidth: "2px", borderColor: "#c7b8f5", background: "#fff" }), { go: "images" }),
      wt("ChatGPT is AI. By using it, you agree to our Terms & Privacy Policy. Chats may be reviewed and used to improve our AI models. Learn more", 11, "#666", { ...AUTO, marginTop: "auto", paddingBottom: "6px" }),
      ]), { view: "home" }),
      A(n("Stack", "Images view", { ...AUTO, width: "100%", maxWidth: "800px", paddingTop: "70px", gap: "18px" }, [wt("Images", 32, ink, { ...AUTO, fontWeight: "600" }), wt("Describe an image and ChatGPT will create it. Sign in to generate and save images.", 15, "#666", { ...AUTO }), n("Row", "gallery", { gap: "14px" }, ["#f4d9c6", "#c6d9f4", "#d6f4c6", "#f4c6e1"].map((c, k) => n("Box", "img" + k, { width: "182px", height: "182px", borderRadius: "14px", background: c }))), A(wt("Log in to create images", 14.5, "#fff", { ...AUTO, paddingX: "20px", height: "44px", borderRadius: "999px", background: "#0d0d0d" }), { go: "login" })]), { view: "images" }),
      A(n("Stack", "Help view", { ...AUTO, width: "100%", maxWidth: "700px", paddingTop: "70px", gap: "14px" }, [wt("Help center", 32, ink, { ...AUTO, fontWeight: "600" }), ...["Getting started with ChatGPT", "Managing your account and plan", "Privacy, data controls and safety", "Using voice and image features"].map((l) => A(wt(l, 15, ink, { padding: "16px 18px", borderRadius: "12px", borderWidth: "1px", borderColor: line, background: "#fff", width: "640px" }), { go: "home" }))]), { view: "help" }),
      pricingView("plans", "Upgrade your plan", "Pick the plan that fits how you use ChatGPT.", [
        { name: "Free", price: "Your price", per: "/month", blurb: "See what AI can do.", feats: ["Access to the latest model", "Limited messages and uploads", "Limited image generation", "Limited memory"], cta: "Your current plan" },
        { name: "Plus", price: "Your price", per: "/month", blurb: "Do more with higher limits and deeper tools.", feats: ["More messages and uploads", "Advanced voice and deep research", "Expanded image generation", "Projects and custom GPTs"], cta: "Get Plus", hot: true },
        { name: "Pro", price: "Your price", per: "/month", blurb: "Maximum access for heavy daily work.", feats: ["Unlimited access to top models", "Highest research and agent limits", "Priority access to new features", "Extended context"], cta: "Get Pro" },
      ], { ink, mute: "#6b6b6b", line, bg: "#fcfcfc", card: "#fff", accent: "#0d0d0d", accentFg: "#fff" }, "login"),
      loginView("login", "ChatGPT", { ink, mute: "#6b6b6b", line, bg: "#fcfcfc", card: "#fff", accent: "#0d0d0d", accentFg: "#fff" }, "home"),
      A(n("Stack", "Settings modal", { ...AUTO, position: "absolute", top: "120px", right: "60px", width: "300px", padding: "20px", gap: "10px", borderRadius: "16px", background: "#fff", borderWidth: "1px", borderColor: line, boxShadow: "0 12px 40px rgba(0,0,0,0.18)" }, [wt("Settings", 18, ink, { fontWeight: "600" }), wt("General", 14, ink), wt("Personalization", 14, ink), wt("Data controls", 14, ink), A(wt("Close", 13.5, ink, { height: "36px", lineHeight: "36px", borderRadius: "999px", background: "#f1f1f1", textAlign: "center" }), { toggle: "settings" })]), { showIf: "settings" }),
    ]),
  ]);
}

function geminiWeb(): ForgeNode {
  const ink = "#1f1f1f", blue = "#0b57d0";
  const item = (i: string, l: string, dim = false) => n("Row", l, { gap: "14px", padding: "9px 14px", alignItems: "center" }, [ic(i, 17, dim ? "#aaa" : ink), wt(l, 13.5, dim ? "#aaa" : ink)]);
  return n("Page", "Gemini web template", { width: "100%", minHeight: "100%", background: "linear-gradient(180deg,#f8f9fc 0%,#eaf1fb 55%,#dbe9fb 100%)", color: ink, display: "flex", flexDirection: "row", fontFamily: SANS }, [
    n("Stack", "Sidebar", { width: "288px", flex: "none", minHeight: "100%", background: "#ffffff", padding: "14px 2px", gap: "2px" }, [
      n("Row", "Head", { justifyContent: "space-between", padding: "4px 16px 18px" }, [wt("✦ Gemini", 18, ink, { fontWeight: "500" }), ic("sidebar", 16, "#777")]),
      item("pen", "New chat", true), item("image", "Images"), wt("ⓘ  Sign in to save activity", 12.5, ink, { padding: "18px 16px" }),
      n("Stack", "Bottom", { marginTop: "auto", padding: "12px 16px", gap: "8px" }, [item("settings", "Settings"), wt("Sign in", 14, ink, { height: "36px", lineHeight: "36px", borderRadius: "999px", background: "#9fd0fd", textAlign: "center" }), wt("⤓  Get App", 14, ink, { height: "36px", lineHeight: "36px", borderRadius: "999px", background: "#f1f0f1", textAlign: "center" })]),
    ]),
    n("Stack", "Main", { flex: "1" }, [
      n("Row", "Top", { justifyContent: "flex-end", gap: "28px", padding: "14px 12px", alignItems: "center" }, [wt("About Gemini", 14, blue), wt("Subscriptions", 14, blue), wt("For Business", 14, blue), wt("⤓ Get App", 14, ink, { paddingX: "16px", height: "36px", borderRadius: "999px", background: "#eeeff0" }), wt("Sign in", 14, ink, { paddingX: "16px", height: "36px", borderRadius: "999px", background: "#9fd0fd" })]),
      wt("Hi, I'm Gemini. Where should we start?", 36, ink, { ...AUTO, marginTop: "180px", fontWeight: "400", letterSpacing: "-0.01em" }),
      n("Row", "Composer", { ...AUTO, marginTop: "30px", width: "660px", height: "64px", paddingX: "16px", borderRadius: "999px", background: "#fff", justifyContent: "space-between", alignItems: "center", boxShadow: "0 2px 12px rgba(60,80,130,0.12)" }, [
        n("Row", "left", { gap: "16px", alignItems: "center" }, [wt("+", 24, ink, { lineHeight: "1" }), wt("Type @ for connectors, skills and more", 15.5, "#757575")]),
        n("Row", "right", { gap: "22px", alignItems: "center" }, [wt("Auto  ⌄", 14, ink), ic("mic", 18, ink)]),
      ]),
      n("Row", "Mode", { ...AUTO, marginTop: "12px", gap: "4px" }, [wt("Chat", 14, ink, { paddingX: "14px", height: "36px", borderRadius: "999px", background: "#fff" }), wt("Task", 14, ink, { paddingX: "14px", height: "36px" })]),
      n("Stack", "Tip", { ...AUTO, marginTop: "16px", width: "328px", padding: "18px 22px", borderRadius: "20px", background: "#fff", gap: "6px" }, [wt("Hand off your to-dos", 16, ink, { fontWeight: "600" }), wt("From booking travel to planning meals, let Gemini check things off your list.", 14, ink, { lineHeight: "1.4" })]),
      wt("Google Terms and the Google Privacy Policy apply. Gemini is AI and can make mistakes.", 12, "#555", { ...AUTO, marginTop: "auto", paddingBottom: "18px" }),
    ]),
  ]);
}

function grokWeb(): ForgeNode {
  const ink = "#2a2a28", line = "#e2e0dc";
  const act = (i: string, l: string) => n("Row", l, { gap: "14px", alignItems: "center", height: "48px" }, [ic(i, 17, "#777"), wt(l, 15, "#777")]);
  return n("Page", "Grok web template", { width: "100%", minHeight: "100%", background: "#faf9f7", color: ink, display: "flex", flexDirection: "column", fontFamily: SANS }, [
    n("Row", "Top", { width: "100%", paddingX: "14px", paddingY: "10px", justifyContent: "space-between", alignItems: "center" }, [
      wt("⌀", 36, ink, { lineHeight: "1", fontWeight: "300" }),
      n("Row", "r", { gap: "10px", alignItems: "center" }, [ic("settings", 18, "#666"), wt("Sign in", 15, ink, { paddingX: "16px", height: "38px", borderRadius: "999px", borderWidth: "1px", borderColor: line, background: "#fff" }), wt("Sign up", 15, "#fff", { paddingX: "16px", height: "38px", borderRadius: "999px", background: "#2b2b2b" })]),
    ]),
    wt("What's on the agenda today?", 28, ink, { ...AUTO, marginTop: "170px", fontWeight: "500", letterSpacing: "-0.01em" }),
    n("Row", "Composer", { ...AUTO, marginTop: "32px", width: "764px", height: "58px", paddingX: "12px", borderRadius: "999px", background: "#fff", justifyContent: "space-between", alignItems: "center", boxShadow: "0 2px 12px rgba(0,0,0,0.07)" }, [
      n("Row", "l", { gap: "14px", alignItems: "center" }, [wt("+", 20, ink, { width: "32px", height: "32px", lineHeight: "31px", borderRadius: "999px", background: "#ececec", textAlign: "center" }), wt("Ask, create images, or build anything...", 15.5, "#8a8a8a")]),
      wt("↑", 16, "#999", { width: "32px", height: "32px", lineHeight: "32px", borderRadius: "999px", background: "#f1f1f1", textAlign: "center" }),
    ]),
    n("Stack", "Actions", { ...AUTO, marginTop: "16px", width: "740px", gap: "0px" }, [act("image", "Create an image"), act("video", "Create a video"), act("code", "Make a website")]),
    wt("By messaging Grok, you agree to our Terms and Privacy Policy.   Your privacy choices", 12, "#666", { ...AUTO, marginTop: "auto", paddingBottom: "16px" }),
  ]);
}

function perplexityWeb(): ForgeNode {
  const ink = "#13343b", line = "#e0e4e5";
  const item = (i: string, l: string) => n("Row", l, { gap: "12px", padding: "8px 10px", alignItems: "center" }, [ic(i, 16, ink), wt(l, 14.5, ink)]);
  const card = (i: string, a: string, b: string, tag?: string) => n("Stack", a, { flex: "1", padding: "14px 16px", gap: "6px", borderRadius: "10px", borderWidth: "1px", borderColor: line, background: "#f1f3f3" }, [
    n("Row", "h", { gap: "8px", alignItems: "center" }, [ic(i, 15, ink), wt(a, 14.5, ink, { fontWeight: "500" }), ...(tag ? [wt(tag, 10.5, "#1a6e72", { paddingX: "7px", borderRadius: "6px", background: "#d6ecec", height: "20px", lineHeight: "20px" })] : [])]), wt(b, 12.5, "#5b6e72", { lineHeight: "1.4" }),
  ]);
  return n("Page", "Perplexity web template", { width: "100%", minHeight: "100%", background: "#fbfbfa", color: ink, display: "flex", flexDirection: "row", fontFamily: SANS }, [
    n("Stack", "Sidebar", { width: "280px", flex: "none", minHeight: "100%", background: "#fbfbfa", borderRightWidth: "1px", borderColor: line, padding: "16px 10px", gap: "2px" }, [
      n("Row", "Head", { justifyContent: "space-between", padding: "0 10px 14px" }, [wt("perplexity", 20, ink, { fontFamily: SERIF, letterSpacing: "-0.02em" }), n("Row", "i", { gap: "14px" }, [ic("search", 16, ink), ic("sidebar", 16, ink)])]),
      item("plus", "New"), item("clock", "Automations"), item("layout", "Artifacts"), item("package", "Plugins"), item("more-horizontal", "More"),
      wt("Teammates", 13.5, "#667c80", { padding: "26px 10px 8px" }),
      n("Stack", "Teammate card", { margin: "0 2px", padding: "12px", gap: "8px", borderRadius: "10px", borderWidth: "1px", borderColor: line }, [wt("Hire your first teammate", 12.5, ink, { fontWeight: "600" }), wt("Persistent agents that work for you.", 12, "#445", { width: "150px" }), wt("Create new teammate", 14, ink, { height: "32px", lineHeight: "32px", borderRadius: "7px", background: "#ececec", textAlign: "center" })]),
      wt("Projects", 13.5, "#667c80", { padding: "26px 10px 4px" }), wt("No projects", 14.5, "#9aa9ac", { padding: "4px 10px" }),
      wt("Sessions", 13.5, "#667c80", { padding: "26px 10px 4px" }), wt("No recent sessions", 14.5, "#9aa9ac", { padding: "4px 10px" }),
      n("Row", "Account", { marginTop: "auto", justifyContent: "space-between", padding: "14px 10px", alignItems: "center" }, [wt("◉  Sign In", 14.5, ink), wt("View plans", 12.5, ink, { paddingX: "12px", height: "26px", borderRadius: "999px", background: "#ececec" })]),
    ]),
    n("Stack", "Main", { flex: "1" }, [
      n("Row", "Top", { justifyContent: "flex-end", gap: "22px", padding: "16px 22px" }, [ic("user", 17, ink), ic("menu", 17, ink)]),
      wt("✻", 36, ink, { ...AUTO, marginTop: "120px", lineHeight: "1" }),
      wt("What do you want to know?", 30, ink, { ...AUTO, marginTop: "14px", fontFamily: SERIF }),
      n("Stack", "Composer", { ...AUTO, marginTop: "34px", width: "640px", height: "122px", padding: "16px 18px", borderRadius: "22px", borderWidth: "1px", borderColor: "#cfd6d7", background: "#fff", justifyContent: "space-between" }, [
        wt("Type @ for connectors", 16, "#7a8c90"),
        n("Row", "bar", { justifyContent: "space-between", alignItems: "center" }, [
          n("Row", "l", { gap: "14px", alignItems: "center" }, [wt("+", 20, ink, { lineHeight: "1" }), n("Row", "Seg", { borderRadius: "999px", background: "#eef0f0", padding: "3px" }, [wt("Search", 13.5, ink, { paddingX: "14px", height: "30px", borderRadius: "999px", background: "#fff", borderWidth: "1px", borderColor: line }), wt("Computer", 13.5, "#667c80", { paddingX: "14px", height: "30px" })])]),
          n("Row", "r", { gap: "18px", alignItems: "center" }, [wt("Model ⌄", 14, "#445"), ic("mic", 16, "#445"), wt("▮▮", 12, "#fff", { width: "32px", height: "32px", lineHeight: "32px", borderRadius: "999px", background: "#222", textAlign: "center" })]),
        ]),
      ]),
      n("Row", "Cards", { ...AUTO, marginTop: "36px", width: "640px", gap: "12px" }, [card("search", "Search anything", "Get fast and accurate answers from the most trusted sources."), card("terminal", "Get work done with Computer", "Hand off your projects to get polished, reliable deliverables around the clock.", "NEW")]),
    ]),
  ]);
}

/* ---- batch 4: Mistral Vibe, DeepSeek, Microsoft Copilot, Meta AI, Hugging Face */

function mistralWeb(): ForgeNode {
  const ink = "#1a1a1a", line = "#e8e5df", org = "#fa5310";
  const tab = (l: string, a = false) => wt(l, 15, ink, { paddingX: "16px", height: "48px", lineHeight: "48px", borderRightWidth: "1px", borderColor: line, background: a ? "#fff" : "transparent" });
  return n("Page", "Mistral web template", { width: "100%", minHeight: "100%", background: "#fbfbf8", color: ink, display: "flex", flexDirection: "column", fontFamily: SANS }, [
    n("Row", "Nav", { width: "100%", height: "48px", justifyContent: "space-between", background: "#f4f2ed", borderBottomWidth: "1px", borderColor: line }, [
      n("Row", "left", { gap: "0px" }, [wt("▙▟ Mistral", 19, ink, { paddingX: "14px", height: "48px", lineHeight: "48px", borderRightWidth: "1px", borderColor: line, fontWeight: "600" }), tab("Research"), tab("Sovereign AI", true), tab("Cloud"), tab("Customers"), tab("Company")]),
      n("Row", "right", { gap: "0px" }, [wt("Get in touch", 15, ink, { paddingX: "18px", height: "48px", lineHeight: "48px", borderLeftWidth: "1px", borderColor: line }), wt("Start building ⌄", 15, "#fff", { paddingX: "16px", height: "48px", lineHeight: "48px", background: "#000" })]),
    ]),
    n("Row", "Brand", { ...AUTO, marginTop: "78px", gap: "14px", alignItems: "center" }, [wt("▙▟", 24, "#fff", { width: "46px", height: "46px", lineHeight: "46px", borderRadius: "11px", background: "#111", textAlign: "center", color: org }), wt("Vibe", 52, ink, { letterSpacing: "-0.03em" })]),
    wt("The coding agent for chonky codebases.", 52, ink, { ...AUTO, marginTop: "2px", letterSpacing: "-0.03em", fontWeight: "500" }),
    wt("Your AI agent for long-horizon tasks, fluent in your knowledge and tools.", 15.5, ink, { ...AUTO, marginTop: "26px" }),
    n("Row", "CTAs", { ...AUTO, marginTop: "30px", gap: "12px" }, [
      n("Row", "dl", { gap: "0px" }, [wt("⤓  Download for Windows", 15.5, "#fff", { paddingX: "22px", height: "48px", lineHeight: "48px", background: "#111", borderRadius: "6px 0 0 6px" }), wt("⌄", 15, "#fff", { paddingX: "14px", height: "48px", lineHeight: "48px", background: "#111", borderLeftWidth: "1px", borderColor: "#444", borderRadius: "0 6px 6px 0" })]),
      wt("Try Vibe now  ➤", 15.5, ink, { paddingX: "20px", height: "48px", lineHeight: "48px", background: "#efeeea", borderRadius: "6px" }),
    ]),
    n("Row", "App", { ...AUTO, marginTop: "48px", width: "1200px", height: "340px", borderWidth: "1px", borderColor: line, borderRadius: "14px 14px 0 0", overflow: "hidden", background: "#fff" }, [
      n("Stack", "Rail", { width: "56px", flex: "none", background: "#f6f4ef", padding: "14px 10px", gap: "14px" }, [wt("▙▟", 17, "#fff", { width: "32px", height: "32px", lineHeight: "32px", borderRadius: "8px", background: org, textAlign: "center" }), ic("plus", 18, ink), ic("grid", 18, ink), ic("users", 18, ink), ic("clock", 18, ink)]),
      n("Stack", "Chat", { flex: "1", paddingTop: "70px", paddingLeft: "210px", gap: "16px" }, [wt("▙▟", 36, org, { lineHeight: "1" }), wt("Good evening. Let's build something!", 28, ink, { letterSpacing: "-0.02em", fontWeight: "500" }),
        wt("Ask anything, or describe a task for Vibe...", 14.5, "#8b8b8b", { width: "720px", height: "52px", lineHeight: "52px", paddingX: "16px", borderRadius: "12px", borderWidth: "1px", borderColor: line })]),
    ]),
  ]);
}

function deepseekWeb(): ForgeNode {
  const blue = "#4d6bfe", ink = "#0f1115", line = "#e8eaee";
  const hist = (l: string, a = false) => wt(l, 13.5, ink, { padding: "9px 12px", borderRadius: "8px", background: a ? "#e3ecff" : "transparent", whiteSpace: "nowrap" });
  return n("Page", "DeepSeek web template", { width: "100%", minHeight: "100%", background: "#ffffff", color: ink, display: "flex", flexDirection: "row", fontFamily: SANS }, [
    n("Stack", "Sidebar", { width: "260px", flex: "none", minHeight: "100%", background: "#f8faff", padding: "16px 12px", gap: "2px" }, [
      n("Row", "Brand", { padding: "2px 8px 14px", justifyContent: "space-between" }, [n("Row", "Wordmark", { alignItems: "center", gap: "8px" }, [emo("🐋", 24), wt("deepseek", 22, blue, { fontWeight: "700", letterSpacing: "-0.03em" })]), ic("sidebar", 16, "#666")]),
      wt("+  New chat", 14, blue, { height: "42px", lineHeight: "42px", borderRadius: "10px", background: "#e3ecff", textAlign: "center", fontWeight: "500", marginBottom: "10px" }),
      wt("Today", 12, "#8b93a3", { padding: "8px 12px" }), hist("Explain transformer attention", true), hist("Python CSV merge script"), hist("Cairo to Hurghada bus times"),
      wt("Yesterday", 12, "#8b93a3", { padding: "12px 12px 8px" }), hist("Summarize the RAG paper"), hist("Fix my SQL window query"), hist("Translate this email to Arabic"),
      wt("Previous 7 days", 12, "#8b93a3", { padding: "12px 12px 8px" }), hist("Regex for IBAN numbers"), hist("Plan a study schedule"),
      n("Row", "Account", { marginTop: "auto", gap: "10px", padding: "12px 10px", alignItems: "center" }, [wt("AM", 11, "#fff", { width: "30px", height: "30px", lineHeight: "30px", borderRadius: "999px", background: blue, textAlign: "center" }), wt("Alex", 13.5, ink), ic("settings", 15, "#777")]),
    ]),
    n("Stack", "Main", { flex: "1" }, [
      n("Row", "Greeting", { ...AUTO, marginTop: "230px", alignItems: "center", gap: "12px" }, [emo("🐋", 38), wt("Hi, I'm DeepSeek.", 32, ink, { fontWeight: "600", letterSpacing: "-0.02em" })]),
      wt("How can I help you today?", 15, "#6b7385", { ...AUTO, marginTop: "10px" }),
      n("Stack", "Composer", { ...AUTO, marginTop: "34px", width: "760px", height: "130px", padding: "16px 18px", borderRadius: "22px", background: "#f3f4f6", justifyContent: "space-between" }, [
        wt("Message DeepSeek", 15, "#8b93a3"),
        n("Row", "bar", { justifyContent: "space-between", alignItems: "center" }, [
          n("Row", "pills", { gap: "10px" }, [wt("◉ DeepThink", 13.5, blue, { paddingX: "14px", height: "34px", borderRadius: "999px", background: "#e3ecff", borderWidth: "1px", borderColor: "#b9ccff" }), wt("⌕ Search", 13.5, ink, { paddingX: "14px", height: "34px", borderRadius: "999px", borderWidth: "1px", borderColor: "#d8dbe2" })]),
          n("Row", "r", { gap: "14px", alignItems: "center" }, [ic("upload", 17, "#555"), wt("↑", 16, "#fff", { width: "34px", height: "34px", lineHeight: "34px", borderRadius: "999px", background: blue, textAlign: "center" })]),
        ]),
      ]),
    ]),
  ]);
}

function msCopilotWeb(): ForgeNode {
  const ink = "#242424";
  return n("Page", "Microsoft Copilot web template", { width: "100%", minHeight: "100%", background: "#ffffff", color: ink, display: "flex", flexDirection: "column", fontFamily: SANS }, [
    n("Row", "Nav", { width: "100%", paddingX: "78px", paddingY: "12px", justifyContent: "space-between", alignItems: "center", background: "#f6f7f1" }, [
      n("Row", "left", { gap: "22px", alignItems: "center" }, [
        n("Row", "ms", { gap: "9px", alignItems: "center" }, [n("Box", "sq", { width: "22px", height: "22px", background: "linear-gradient(135deg,#f25022 0 50%,#7fba00 50% 100%)" }), wt("Microsoft", 18, "#5e5e5e", { fontWeight: "600" }), wt("|", 22, ink), wt("Copilot", 19, ink)]),
        wt("Features ⌄", 13, ink), wt("Download", 13, ink), wt("Plans and Pricing", 13, ink),
      ]),
      wt("ME", 14, ink, { width: "36px", height: "36px", lineHeight: "34px", borderRadius: "999px", borderWidth: "1px", borderColor: ink, textAlign: "center" }),
    ]),
    n("Row", "Hero", { width: "100%", height: "570px", background: "#f6f7f1" }, [
      n("Stack", "Copy", { width: "640px", paddingTop: "170px", gap: "16px" }, [
        wt("Sign into Copilot", 64, ink, { ...AUTO, fontFamily: SERIF, letterSpacing: "-0.03em", fontWeight: "400" }),
        wt("Chat to find answers, create content, and complete tasks with AI that understands your work.", 19, "#444", { ...AUTO, width: "100%", maxWidth: "520px", textAlign: "center", lineHeight: "1.4" }),
        wt("Sign in", 16, "#fff", { ...AUTO, marginTop: "14px", width: "120px", height: "50px", lineHeight: "50px", borderRadius: "14px", background: "#000", textAlign: "center", fontWeight: "600" }),
      ]),
      n("Box", "Art", { flex: "1", background: "#f2f4ec", paddingTop: "260px", paddingLeft: "270px" }, [
        wt("◼", 54, "#a45ae6", { transform: "rotate(-14deg)", lineHeight: "1" }),
      ]),
    ]),
    n("Stack", "Features", { ...AUTO, width: "100%", maxWidth: "1000px", paddingTop: "56px", gap: "28px" }, [
      wt("Your everyday AI companion", 32, ink, { ...AUTO, fontFamily: SERIF }),
      n("Row", "Cards", { gap: "18px" }, [["Ask anything", "Get answers, ideas and summaries in plain language."], ["Create", "Draft documents, write code, and make images."], ["Get things done", "Plan, research, and finish tasks across your apps."]].map(([a, b]) => n("Stack", a, { flex: "1", padding: "22px", gap: "8px", borderRadius: "14px", borderWidth: "1px", borderColor: "#e3e3e3", background: "#fafafa" }, [wt(a, 18, ink, { fontWeight: "600" }), wt(b, 14, "#555", { lineHeight: "1.45" })]))),
    ]),
  ]);
}

function metaAiWeb(): ForgeNode {
  const ink = "#0b0b0c";
  return n("Page", "Meta AI web template", { width: "100%", minHeight: "100%", background: "#ffffff", color: ink, display: "flex", flexDirection: "row", fontFamily: SANS }, [
    n("Stack", "Rail", { width: "56px", flex: "none", minHeight: "100%", padding: "16px 0", gap: "20px", alignItems: "center" }, [wt("✿", 24, "#8a4ff0", { lineHeight: "1", ...AUTO }), ic("pen", 18, ink), ic("video", 18, ink)]),
    n("Stack", "Main", { flex: "1", borderLeftWidth: "1px", borderColor: "#ececec" }, [
      n("Row", "Top", { width: "100%", paddingX: "56px", height: "60px", justifyContent: "space-between", alignItems: "center", borderBottomWidth: "1px", borderColor: "#ececec" }, [
        wt("∞ Meta", 17, ink, { fontWeight: "500" }),
        n("Row", "r", { gap: "8px" }, [wt("Download app", 14, ink, { paddingX: "14px", height: "38px", borderRadius: "999px", background: "#f0f0f1" }), wt("Log in", 14, "#fff", { paddingX: "14px", height: "38px", borderRadius: "999px", background: "#1a6ae8" })]),
      ]),
      wt("✿", 100, "#9a5af2", { ...AUTO, marginTop: "62px", lineHeight: "1" }),
      wt("Meta AI, the personal assistant that", 46, ink, { ...AUTO, marginTop: "20px", letterSpacing: "-0.02em" }),
      wt("researches any topic", 46, "#0b66d8", { ...AUTO, letterSpacing: "-0.02em" }),
      n("Stack", "Composer", { ...AUTO, marginTop: "34px", width: "768px", height: "106px", padding: "16px 20px", borderRadius: "24px", background: "#fff", justifyContent: "space-between", boxShadow: "0 6px 28px rgba(0,0,0,0.08)" }, [
        wt("Ask Meta AI anything...", 17, "#9a9a9a"),
        n("Row", "bar", { justifyContent: "space-between", alignItems: "center" }, [wt("+", 20, ink, { width: "34px", height: "34px", lineHeight: "32px", borderRadius: "999px", borderWidth: "1px", borderColor: "#d4d4d4", textAlign: "center" }), wt("↑", 17, "#fff", { width: "34px", height: "34px", lineHeight: "34px", borderRadius: "999px", background: "#9ab4f6", textAlign: "center" })]),
      ]),
      wt("Learn more ⌄", 14, ink, { ...AUTO, marginTop: "auto", marginBottom: "14px", paddingX: "16px", height: "40px", borderRadius: "999px", background: "#fff", boxShadow: "0 2px 12px rgba(0,0,0,0.1)" }),
    ]),
  ]);
}

function hfWeb(): ForgeNode {
  const dark = "#0b0f1a", ink = "#111827";
  const chip = (l: string) => wt(l, 11, "#cdd5e4", { paddingX: "10px", height: "26px", lineHeight: "26px", borderRadius: "6px", background: "#151b2b", borderWidth: "1px", borderColor: "#222a3d" });
  const model = (a: string, b: string) => n("Stack", a, { padding: "10px 14px", gap: "3px", borderRadius: "10px", borderWidth: "1px", borderColor: "#262e42", background: "#101627" }, [wt(a, 14, "#f1f3f8", { fontWeight: "600" }), wt(b, 11, "#8a93a8")]);
  return n("Page", "Hugging Face web template", { width: "100%", minHeight: "100%", background: "#ffffff", color: ink, display: "flex", flexDirection: "column", fontFamily: SANS }, [
    n("Row", "Nav", { width: "100%", paddingX: "16px", paddingY: "14px", gap: "26px", alignItems: "center" }, [
      n("Row", "Wordmark", { alignItems: "center", gap: "8px", width: "184px" }, [emo("🤗", 22), wt("Hugging Face", 18, ink, { fontWeight: "700" })]),
      wt("⌕  Search models, datasets, users...                Ctrl K", 12.5, "#8a93a3", { width: "345px", height: "36px", lineHeight: "36px", paddingX: "12px", borderRadius: "8px", borderWidth: "1px", borderColor: "#dfe3ea", textAlign: "left" }),
      ...["Models", "Datasets", "Spaces", "Buckets", "Docs", "Pricing"].map((l) => wt(l, 14.5, ink)),
      n("Row", "r", { marginLeft: "auto", gap: "18px", alignItems: "center" }, [wt("Log In", 14.5, ink), wt("Sign Up", 14.5, "#fff", { paddingX: "16px", height: "34px", lineHeight: "34px", borderRadius: "999px", background: "#0b1230" })]),
    ]),
    n("Row", "Hero card", { ...AUTO, width: "100%", maxWidth: "1233px", height: "560px", borderRadius: "28px", overflow: "hidden", background: dark }, [
      n("Stack", "Copy", { width: "560px", flex: "none", padding: "100px 80px", gap: "22px" }, [
        emo("🤗", 76),
        wt("The AI community building the future.", 46, "#f5f6fa", { letterSpacing: "-0.02em", lineHeight: "1.03", fontWeight: "700" }),
        wt("The platform where the machine learning community collaborates on models, datasets, and applications.", 16, "#a8b0c4", { lineHeight: "1.5" }),
        n("Row", "ctas", { gap: "14px", alignItems: "center", paddingTop: "18px" }, [wt("Explore AI Apps", 15, "#fff", { paddingX: "24px", height: "42px", lineHeight: "40px", borderRadius: "999px", borderWidth: "1px", borderColor: "#5a6277" }), wt("or", 14, "#a8b0c4"), wt("Browse 2M+ models", 15, "#fff", { borderBottomWidth: "1px", borderColor: "#7a8196" })]),
      ]),
      n("Stack", "Browser", { flex: "1", padding: "36px 36px 0 36px", gap: "12px", background: "#0e1322" }, [
        n("Row", "tabs", { gap: "10px" }, [chip("Main"), chip("Tasks"), chip("Libraries"), chip("Languages"), chip("Licenses"), wt("Models  2,555,000", 12.5, "#f1f3f8", { marginLeft: "20px", fontWeight: "600" })]),
        model("moonshotai/Kimi-K2.5", "Image-Text-to-Text · Updated 2 days ago · 96.2k · 1.42k"), model("openai/gpt-oss-120b", "Text Generation · 120B · Updated Aug 26, 2025 · 2.88M"),
        model("Lightricks/LTX-2", "Image-to-Video · Updated 14 days ago · 2.72M"), model("microsoft/VibeVoice-ASR", "Automatic Speech Recognition · 9B · 175k"),
        model("nvidia/personaplex-7b-v1", "Audio-to-Audio · Updated 4 days ago · 101k"), model("Qwen/Qwen3-ASR-0.6B", "Automatic Speech Recognition · 0.9B · 11.9k"),
      ]),
    ]),
  ]);
}

export const REFERENCE_BUILDERS: { cat?: "agents" | "ai" | "fastfood" | "restaurants" | "cafes" | "design"; id: string; name: string; blurb: string; build: () => ForgeNode }[] = [
  { cat: "ai", id: "ref_claude_web_home", name: "Claude (web, new chat)", blurb: "Web app home: warm dark sidebar with recents, serif greeting, composer with model chip, suggestion chips.", build: claudeWebHome },
  { cat: "ai", id: "ref_claude_web_chat", name: "Claude (web, conversation)", blurb: "Web conversation with artifact card and code artifact panel.", build: claudeWebChat },
  { cat: "ai", id: "ref_codex_web", name: "Codex (web)", blurb: "Light app window: icon rail, recents with project tags and unread dots, \"What should we build?\" and composer.", build: codexWeb },
  { cat: "ai", id: "ref_hermes_web", name: "Hermes (web dashboard)", blurb: "Dashboard Sessions page: sidebar pages, stat cards, sessions table, approval banner.", build: hermesWeb },
  { cat: "ai", id: "ref_cursor_web", name: "Cursor (web)", blurb: "cursor.com home: serif-light hero, black pill CTAs, Cursor Desktop window with agents list, thread and browser preview.", build: cursorWeb },
  { cat: "ai", id: "ref_devin_web", name: "Devin (web)", blurb: "devin.ai home: hero plus app window with bots list, SSO thread and floating PR card.", build: devinWeb },
  { cat: "ai", id: "ref_replit_web", name: "Replit (web)", blurb: "replit.com home: What will you build? prompt box, category icons, example prompts.", build: replitWeb },
  { cat: "ai", id: "ref_v0_web", name: "v0 (web)", blurb: "v0.app home: prompt box with model picker, quick chips, template cards.", build: v0Web },
  { cat: "ai", id: "ref_lovable_web", name: "Lovable (web)", blurb: "lovable.dev home: gradient hero with pill prompt box.", build: lovableWeb },
  { cat: "ai", id: "ref_bolt_web", name: "Bolt (web)", blurb: "bolt.new home: blue gradient hero, dark prompt box, category tiles, Figma/GitHub starts.", build: boltWeb },
  { cat: "ai", id: "ref_manus_web", name: "Manus (web)", blurb: "manus.im home: serif prompt headline, white task box, feature chips, promo bar.", build: manusWeb },
  { cat: "ai", id: "ref_copilot_web", name: "GitHub Copilot (web)", blurb: "github.com/features/copilot: black GitHub nav, hero, Copilot window with sessions.", build: copilotWeb },
  { cat: "ai", id: "ref_langsmith_web", name: "LangSmith (web)", blurb: "smith.langchain.com: platform hero, trusted-by logos, region and sign-up card.", build: langsmithWeb },
  { cat: "ai", id: "ref_windsurf_web", name: "Windsurf / Devin Desktop (web)", blurb: "windsurf.com now serves Devin Desktop: hero and sessions board app window.", build: windsurfWeb },
  { id: "ref_jules_web", name: "Jules (web)", blurb: "jules.google: purple pixel hero, Plans and Try Jules buttons, code window.", build: julesWeb },
  { cat: "ai", id: "ref_chatgpt_web", name: "ChatGPT (web)", blurb: "chatgpt.com: sidebar, Where should we begin?, pill composer, Surprise me.", build: chatgptWeb },
  { cat: "ai", id: "ref_gemini_web", name: "Gemini (web)", blurb: "gemini.google.com: sidebar, greeting, pill composer, Chat/Task, tip card.", build: geminiWeb },
  { cat: "ai", id: "ref_grok_web", name: "Grok (web)", blurb: "grok.com: agenda prompt, composer, create image/video/website actions.", build: grokWeb },
  { cat: "ai", id: "ref_perplexity_web", name: "Perplexity (web)", blurb: "perplexity.ai: sidebar with teammates, serif prompt, Search/Computer composer, cards.", build: perplexityWeb },
  { cat: "ai", id: "ref_mistral_web", name: "Mistral (Vibe / Le Chat web)", blurb: "mistral.ai Vibe page: tab nav, hero, download CTA, app window with chat.", build: mistralWeb },
  { cat: "ai", id: "ref_deepseek_web", name: "DeepSeek (web chat)", blurb: "chat.deepseek.com chat home: history sidebar, greeting, DeepThink and Search composer.", build: deepseekWeb },
  { cat: "ai", id: "ref_mscopilot_web", name: "Microsoft Copilot (web)", blurb: "copilot.com: Microsoft nav, serif sign-in hero, feature cards.", build: msCopilotWeb },
  { cat: "ai", id: "ref_metaai_web", name: "Meta AI (web)", blurb: "meta.ai: rail, Meta nav, two-tone headline, composer.", build: metaAiWeb },
  { cat: "ai", id: "ref_hf_web", name: "Hugging Face (web)", blurb: "huggingface.co: nav with search, dark hero card, models browser panel.", build: hfWeb },
];

export const KIT = { n, t, wt, ic, A, chatInput, pricingView, loginView, AUTO, SANS, SERIF, MONO, mono };
