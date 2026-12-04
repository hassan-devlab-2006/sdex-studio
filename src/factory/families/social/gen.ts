/**
 * Social family generator. One brand JSON -> a multi-page social app template:
 * nav, feed, search, notifications, messages, profile, settings, post/thread, sign-in.
 *
 * Layout is chosen by brand.layout:
 *   feed         microblog (left rail + feed + trends rail)
 *   photo        visual feed (top bar + photo cards + grid profile)
 *   forum        community forum (top bar + community rail + vote rows + thread)
 *   professional network (top bar + profile card + feed + news rail)
 *
 * Interaction comes from the SDEX runtime props: view/go (routes), set (tabs, nav state),
 * toggle (like, repost, save, follow, switches), showIf (both states of every control),
 * bind (text inputs), searchKey (live filtering) and chat/feed/sendFeed (messages).
 */
import type { ForgeNode, Styles } from "@/lib/ast/types";
import { n, wt, ic, A, AUTO, chatInput, screen, page, SANS, SERIF, MONO } from "@/lib/ast/templates/kit2";
import type { SocialBrand, SocialLabels, SocialPost, SocialTheme } from "./schema";

const initials = (s: string) =>
  (s
    .trim()
    .split(/\s+/)
    .map((w) => w[0] ?? "")
    .join("")
    .slice(0, 2) || "?").toUpperCase();

/** Count as shown after one like/repost: "1,284" -> "1,285". Anything else ("12.4k") stays as it is. */
const bump = (s: string) => {
  if (!/^[\d,]+$/.test(s)) return s;
  return (parseInt(s.replace(/,/g, ""), 10) + 1).toLocaleString("en-US");
};

type BtnOpts = { bg?: string; fg?: string; h?: number; size?: number; line?: string; w?: string; radius?: string; weight?: string; px?: string };

type Ctx = {
  b: SocialBrand;
  c: SocialTheme;
  L: SocialLabels;
  font: string;
  strip: boolean;
  hasFace: (name: string) => boolean;
  t: (s: string, size: number, color: string, extra?: Styles) => ForgeNode;
  btn: (label: string, o?: BtnOpts, props?: Record<string, string>) => ForgeNode;
  avatar: (name: string, size: number) => ForgeNode;
  shot: (src: string | undefined, h: number, w?: string) => ForgeNode;
  photo: (label: string, h: number, w?: string) => ForgeNode;
  logo: (h?: number) => ForgeNode;
  input: (key: string, ph: string, size: number, h?: number) => ForgeNode;
  card: (title: string, kids: ForgeNode[], extra?: Styles) => ForgeNode;
  tabs: (labels: string[], flag: string) => ForgeNode;
  navItem: (key: string, label: string, icon: string) => ForgeNode;
  pageHeader: (title: string, right?: ForgeNode) => ForgeNode;
  appRow: (kids: ForgeNode[]) => ForgeNode;
  leftNav: () => ForgeNode;
  topBar: () => ForgeNode;
  rail: (kids: ForgeNode[]) => ForgeNode;
  screenNav: (view: string, center: ForgeNode, right?: ForgeNode) => ForgeNode;
  screenBar: (view: string, kids: ForgeNode[]) => ForgeNode;
  actions: (p: SocialPost, i: number) => ForgeNode;
  followBtn: (flag: string, w?: string) => ForgeNode;
};

const NAV_ICON: Record<string, string> = {
  home: "home",
  explore: "search",
  notifications: "bell",
  messages: "message-circle",
  profile: "user",
  settings: "settings",
  bookmarks: "bookmark",
  feeds: "layers",
  lists: "list",
  network: "users",
  jobs: "briefcase",
};

function makeCtx(b: SocialBrand, strip: boolean): Ctx {
  const c = b.theme;
  const L = b.labels;
  const font = c.font === "serif" ? SERIF : c.font === "mono" ? MONO : SANS;
  const img = (u?: string) => (strip ? undefined : u);

  const t = (s: string, size: number, color: string, extra: Styles = {}) => wt(s, size, color, { fontFamily: font, ...extra });

  const btn = (label: string, o: BtnOpts = {}, props: Record<string, string> = {}) => {
    const h = o.h ?? 36;
    const node = wt(label, o.size ?? 14, o.fg ?? c.accentFg, {
      height: `${h}px`,
      lineHeight: `${h - (o.line ? 2 : 0)}px`,
      paddingX: o.px ?? "16px",
      borderRadius: o.radius ?? "999px",
      background: o.bg ?? c.accent,
      borderWidth: o.line ? "1px" : "0px",
      borderColor: o.line ?? "transparent",
      textAlign: "center",
      fontWeight: o.weight ?? "700",
      whiteSpace: "nowrap",
      fontFamily: font,
      ...(o.w ? { width: o.w } : {}),
    });
    return A(node, props);
  };

  const faces = new Map(b.avatars.map((a) => [a.name, a.image]));
  const avatar = (name: string, size: number) => {
    const face = strip ? undefined : faces.get(name);
    if (face)
      return n("Image", "Avatar " + name, { width: `${size}px`, height: `${size}px`, borderRadius: "999px", objectFit: "cover", flex: "none", borderWidth: "0px" }, [], { src: face, alt: name });
    return n("Box", "Avatar " + name, { width: `${size}px`, height: `${size}px`, borderRadius: "999px", background: c.line, borderWidth: "0px", flex: "none", overflow: "hidden" }, []);
  };

  /** A real photo when the brand has one, otherwise a plain neutral tile with no text. */
  const shot = (src: string | undefined, h: number, w = "100%") => {
    const use = strip ? undefined : src;
    if (use)
      return n("Image", "Photo", { width: w, height: `${h}px`, objectFit: "cover", borderRadius: c.radius, borderWidth: "0px", flex: "none" }, [], { src: use, alt: "" });
    return n("Box", "Photo tile", { width: w, height: `${h}px`, borderRadius: c.radius, background: c.line, borderWidth: "0px", flex: "none" }, []);
  };

  const photo = (label: string, h: number, w = "100%") =>
    n("Box", "Photo " + label, { width: w, height: `${h}px`, borderRadius: c.radius, background: c.line, borderWidth: "0px", flex: "none", overflow: "hidden" }, []);

  const logo = (h = 30) =>
    img(b.logo.image)
      ? n("Image", b.name + " logo", { height: `${h}px`, width: "auto", maxWidth: `${h * 6}px`, objectFit: "contain", background: "transparent", borderWidth: "0px", borderRadius: "0px", flex: "none" }, [], { src: b.logo.image!, alt: b.name })
      : t(b.logo.text, h - 2, c.navInk, { fontWeight: "800", letterSpacing: "-0.02em" });

  const input = (key: string, ph: string, size: number, h = 40) =>
    n("Input", ph, { width: "100%", height: `${h}px`, fontSize: `${size}px`, color: c.ink, background: "transparent", borderWidth: "0px", padding: "0px", fontFamily: font }, [], { placeholder: ph, bind: key });

  const card = (title: string, kids: ForgeNode[], extra: Styles = {}) =>
    n("Stack", title, { width: "100%", gap: "2px", padding: "16px", borderRadius: c.radius, borderWidth: "1px", borderColor: c.line, background: c.card, ...extra }, [
      t(title, 17, c.ink, { fontWeight: "800", paddingBottom: "6px" }),
      ...kids,
    ]);

  const tabs = (labels: string[], flag: string) =>
    n("Row", "Tabs", { width: "100%", borderBottomWidth: "1px", borderColor: c.line, gap: "0px" }, labels.flatMap((l, i) => {
      const on = `${flag}=${i}`;
      const one = (active: boolean) =>
        n("Stack", l + " tab", { paddingX: "18px", paddingY: "12px", borderBottomWidth: active ? "2px" : "0px", borderColor: active ? c.accent : "transparent", alignItems: "center" }, [
          t(l, 15, active ? c.ink : c.mute, { fontWeight: active ? "700" : "500" }),
        ]);
      return [A(one(true), { set: on, showIf: on }), A(one(false), { set: on, showIf: "!" + on })];
    }));

  const navItem = (key: string, label: string, icon: string) => {
    const on = `nav=${key}`;
    const row = (active: boolean) =>
      n("Row", "Nav " + label, { gap: "14px", alignItems: "center", height: "46px", paddingX: "14px", borderRadius: "999px", background: active ? c.card : "transparent", borderWidth: active ? "1px" : "0px", borderColor: active ? c.line : "transparent" }, [
        ic(icon, 21, active ? c.ink : c.mute),
        t(label, 16, active ? c.ink : c.mute, { fontWeight: active ? "700" : "500" }),
      ]);
    return n("Stack", "Nav slot " + label, { gap: "0px" }, [A(row(true), { go: key, set: on, showIf: on }), A(row(false), { go: key, set: on, showIf: "!" + on })]);
  };

  const pageHeader = (title: string, right?: ForgeNode) =>
    n("Row", "Header", { width: "100%", height: "54px", flex: "none", paddingX: "16px", alignItems: "center", gap: "12px", background: c.bg, borderBottomWidth: "1px", borderColor: c.line }, [
      t(title, 20, c.ink, { fontWeight: "800", letterSpacing: "-0.02em" }),
      ...(right ? [n("Row", "Header right", { marginLeft: "auto", alignItems: "center", gap: "10px" }, [right])] : []),
    ]);

  const appRow = (kids: ForgeNode[]) =>
    n("Row", "App shell", { width: "1200px", marginLeft: "auto", marginRight: "auto", alignItems: "flex-start", minHeight: "100vh", gap: "0px" }, kids);

  const leftNav = () => {
    const keys = b.nav.filter((k) => k !== "profile");
    return n("Stack", "Left navigation", { width: "240px", flex: "none", minHeight: "100vh", padding: "10px 12px 16px", gap: "2px", borderRightWidth: "1px", borderColor: c.line, background: c.navBg }, [
      n("Row", "Wordmark", { height: "56px", paddingX: "12px", alignItems: "center" }, [A(logo(30), { go: "home" })]),
      ...keys.map((k) => navItem(k, labelFor(L, k), NAV_ICON[k])),
      n("Stack", "Post button slot", { paddingTop: "12px", paddingX: "0px" }, [btn(L.post, { w: "100%", h: 44, size: 15 }, { go: "home" })]),
      n("Stack", "Nav bottom", { marginTop: "auto", gap: "6px", paddingTop: "20px" }, [
        A(n("Row", "Profile chip", { gap: "10px", alignItems: "center", padding: "8px", borderRadius: "999px", borderWidth: "1px", borderColor: c.line }, [
          avatar(b.profile.name, 36),
          n("Stack", "Who", { gap: "0px" }, [t(b.profile.name, 14, c.ink, { fontWeight: "700" }), t(b.profile.handle, 12.5, c.mute)]),
        ]), { go: "profile" }),
        A(n("Row", "Sign in", { gap: "10px", alignItems: "center", padding: "8px 12px" }, [ic("user-plus", 18, c.mute), t(L.signIn, 14, c.mute)]), { go: "login" }),
      ]),
    ]);
  };

  const topBar = () =>
    n("Row", "Top navigation", { width: "100%", height: "62px", flex: "none", paddingX: "28px", gap: "18px", alignItems: "center", background: c.navBg, borderBottomWidth: "1px", borderColor: c.line }, [
      A(logo(28), { go: "home" }),
      n("Row", "Search box", { width: "320px", height: "38px", marginLeft: "18px", paddingX: "12px", gap: "8px", alignItems: "center", borderRadius: c.radius, background: c.card, borderWidth: "1px", borderColor: c.line }, [
        ic("search", 16, c.mute),
        input("q", L.search, 14, 36),
      ]),
      n("Row", "Top links", { marginLeft: "auto", gap: "6px", alignItems: "center" }, b.nav.filter((k) => k !== "settings").map((k) => A(n("Row", "Top " + k, { gap: "7px", alignItems: "center", height: "38px", paddingX: "12px", borderRadius: "999px", background: c.card, borderWidth: "1px", borderColor: c.line }, [ic(NAV_ICON[k], 17, c.navInk), t(labelFor(L, k), 13.5, c.navInk, { fontWeight: "600" })]), { go: k, set: `nav=${k}` }))),
      A(ic("settings", 19, c.mute), { go: "settings" }),
      A(avatar(b.profile.name, 34), { go: "profile" }),
    ]);

  const rail = (kids: ForgeNode[]) => n("Stack", "Right rail", { width: "320px", flex: "none", minHeight: "100vh", padding: "14px", gap: "14px" }, kids);
  const spacer = () => n("Stack", "Spacer", { width: "320px", flex: "none" });

  const screenNav = (view: string, center: ForgeNode, right?: ForgeNode) =>
    screen(view, { flexDirection: "row", minHeight: "100vh", justifyContent: "center", background: c.bg }, [appRow([leftNav(), center, right ?? spacer()])]);

  const screenBar = (view: string, kids: ForgeNode[]) =>
    screen(view, { minHeight: "100vh", background: c.bg }, [topBar(), n("Row", "Body", { width: "1200px", marginLeft: "auto", marginRight: "auto", alignItems: "flex-start", gap: "0px", flex: "1" }, kids)]);

  const actions = (p: SocialPost, i: number) => {
    const act = (icon: string, label: string, o: { flag?: string; go?: string; plus?: boolean } = {}) => {
      const parts: ForgeNode[] = [];
      if (o.flag) {
        parts.push(iconSlot(icon, 18, c.accent, o.flag, { toggle: o.flag }));
        parts.push(iconSlot(icon, 18, c.mute, "!" + o.flag, { toggle: o.flag }));
      } else parts.push(ic(icon, 18, c.mute));
      if (label) {
        if (o.plus && o.flag) {
          parts.push(A(t(bump(label), 13, c.accent, { fontWeight: "600" }), { showIf: o.flag }));
          parts.push(A(t(label, 13, c.mute), { showIf: "!" + o.flag }));
        } else parts.push(t(label, 13, c.mute));
      }
      const row = n("Row", "Action " + (label || icon), { gap: "7px", alignItems: "center", paddingRight: "30px" }, parts);
      return o.flag ? A(row, { toggle: o.flag }) : A(row, { go: o.go ?? "post" });
    };
    return n("Row", "Actions", { width: "100%", alignItems: "center", paddingTop: "8px" }, [
      act("message-circle", p.replies, { go: "post" }),
      ...(L.repost ? [act("refresh", p.reposts, { flag: `rp${i}`, plus: true })] : []),
      act("heart", p.likes, { flag: `like${i}`, plus: true }),
      act("bookmark", "", { flag: `save${i}` }),
      act("share", "", { go: "post" }),
    ]);
  };

  const followBtn = (flag: string, w = "96px") =>
    n("Stack", "Follow slot", { width: w, flex: "none" }, [
      A(btn(L.follow, { h: 32, size: 13, w, bg: c.ink, fg: c.bg }, { toggle: flag, showIf: "!" + flag }), {}),
      A(btn(L.following, { h: 32, size: 13, w, bg: "transparent", fg: c.mute, line: c.line }, { toggle: flag, showIf: flag }), {}),
    ]);

  return { b, c, L, font, strip, hasFace: (name: string) => !strip && faces.has(name), t, btn, avatar, photo, shot, logo, input, card, tabs, navItem, pageHeader, appRow, leftNav, topBar, rail, screenNav, screenBar, actions, followBtn };
}

/** Icon behind a condition. The export writes `hidden` on the element, and an <svg> cannot take it, so wrap. */
function iconSlot(name: string, size: number, color: string, cond: string, props: Record<string, string> = {}): ForgeNode {
  return A(n("Box", "Icon " + name, { display: "flex", alignItems: "center", justifyContent: "center", flex: "none", width: `${size}px`, height: `${size}px` }, [ic(name, size, color)]), { showIf: cond, ...props });
}

function labelFor(L: SocialLabels, k: string): string {
  const map: Record<string, string> = {
    home: L.home,
    explore: L.explore,
    notifications: L.notifications,
    messages: L.messages,
    profile: L.profile,
    settings: L.settings,
    bookmarks: L.bookmarks,
    feeds: L.feeds,
    lists: L.lists,
    network: L.network,
    jobs: L.jobs,
  };
  return map[k] ?? k;
}

type Shell = (view: string, center: ForgeNode, right?: ForgeNode) => ForgeNode;

/* ------------------------------------------------------------------ shared screens */

function loginView(k: Ctx, shell: Shell): ForgeNode {
  const { c, L, b } = k;
  const panel = n("Stack", "Sign-in panel", { width: "400px", flex: "none", gap: "14px", padding: "32px", borderRadius: c.radius, borderWidth: "1px", borderColor: c.line, background: c.card }, [
    k.logo(36),
    k.t(b.hero.headline, 38, c.ink, { fontWeight: "800", letterSpacing: "-0.03em", lineHeight: "1.08" }),
    k.t(b.hero.sub, 15, c.mute, { lineHeight: "1.5" }),
    k.input("handle", "Handle", 15, 46),
    k.input("password", "Password", 15, 46),
    k.btn(L.signIn, { w: "100%", h: 46, size: 15 }, { go: "home" }),
    A(k.t(L.signUp ?? L.join, 14, c.accent, { fontWeight: "700" }), { go: "explore" }),
  ]);
  const art = n("Stack", "Intro", { width: "520px", flex: "none", gap: "18px", padding: "40px", borderRadius: c.radius, background: c.heroBg }, [
    k.t(b.name, 26, c.heroInk, { fontWeight: "800" }),
    k.t(b.about.title, 30, c.heroInk, { fontWeight: "800", letterSpacing: "-0.02em", lineHeight: "1.15" }),
    k.t(b.about.body, 15, c.heroInk, { lineHeight: "1.6", opacity: "0.9" }),
  ]);
  return shell("login", n("Row", "Login body", { width: "1000px", marginLeft: "auto", marginRight: "auto", padding: "60px 0px", gap: "40px", alignItems: "center", justifyContent: "center" }, [panel, art]));
}

function settingsView(k: Ctx, shell: Shell): ForgeNode {
  const { c, L, b } = k;
  const row = (label: string, desc: string, flag: string) =>
    A(n("Row", label, { width: "100%", padding: "14px 0px", alignItems: "center", gap: "14px", borderBottomWidth: "1px", borderColor: c.line }, [
      n("Stack", "Copy", { flex: "1", gap: "2px" }, [k.t(label, 15, c.ink, { fontWeight: "600" }), k.t(desc, 13, c.mute)]),
      n("Box", "Switch", { width: "46px", height: "26px", borderRadius: "999px", background: c.line, display: "flex", alignItems: "center", padding: "3px", flex: "none" }, [
        A(n("Box", "Knob on", { width: "20px", height: "20px", borderRadius: "999px", background: c.accent, marginLeft: "auto" }), { showIf: flag }),
        A(n("Box", "Knob off", { width: "20px", height: "20px", borderRadius: "999px", background: c.card, borderWidth: "1px", borderColor: c.mute }), { showIf: "!" + flag }),
      ]),
    ]), { toggle: flag });

  const center = n("Stack", "Settings column", { width: "640px", flex: "none", minHeight: "100vh", borderRightWidth: "1px", borderColor: c.line }, [
    k.pageHeader(L.settings),
    n("Stack", "Account", { width: "100%", padding: "16px", gap: "12px", borderBottomWidth: "1px", borderColor: c.line }, [
      n("Row", "Account row", { gap: "12px", alignItems: "center" }, [
        k.avatar(b.profile.name, 52),
        n("Stack", "Who", { flex: "1", gap: "2px" }, [k.t(b.profile.name, 16, c.ink, { fontWeight: "700" }), k.t(b.profile.handle, 13.5, c.mute)]),
        k.btn(L.editProfile, { h: 34, size: 13, bg: "transparent", fg: c.ink, line: c.line }, { go: "profile" }),
      ]),
      n("Row", "Counts", { gap: "16px" }, [k.t(b.profile.followers + " " + L.followers, 13.5, c.mute), k.t(b.profile.following + " " + L.following, 13.5, c.mute), k.t(b.profile.location, 13.5, c.mute)]),
    ]),
    n("Stack", "Settings rows", { width: "100%", padding: "6px 16px 30px" }, [
      row("Appearance", "Match the system theme", "sw_appearance"),
      row("Content and media", "Show media in feeds", "sw_media"),
      row("Notifications", "Alerts for replies and mentions", "sw_notify"),
      row("Moderation", "Filter replies from new accounts", "sw_moderation"),
      row("Privacy and security", "Let others find me by handle", "sw_privacy"),
      n("Stack", "About", { width: "100%", paddingTop: "22px", gap: "8px" }, [
        k.t(b.about.title, 17, c.ink, { fontWeight: "800" }),
        k.t(b.about.body, 14, c.mute, { lineHeight: "1.6" }),
        A(k.t(b.site.replace(/^https?:\/\//, ""), 13.5, c.accent, { fontWeight: "600" }), { go: "login" }),
      ]),
    ]),
  ]);
  return shell("settings", center, k.rail([k.card(L.trending, b.trends.slice(0, 3).map((tr) => A(n("Stack", "Trend " + tr.title, { gap: "2px", padding: "8px 0px" }, [k.t(tr.title, 15, c.ink, { fontWeight: "700" }), k.t(tr.meta, 13, c.mute)]), { go: "explore" })))]));
}

function notificationsView(k: Ctx, shell: Shell): ForgeNode {
  const { c, L, b } = k;
  const icon = (kind: string) => (kind === "like" ? "heart" : kind === "follow" ? "user-plus" : kind === "repost" ? "refresh" : kind === "mention" ? "at-sign" : "message-circle");
  const center = n("Stack", "Notifications column", { width: "640px", flex: "none", minHeight: "100vh", borderRightWidth: "1px", borderColor: c.line }, [
    k.pageHeader(L.notifications),
    k.tabs([L.homeTabs[0], L.homeTabs[1]], "ntab"),
    ...b.notifications.map((nt) =>
      A(n("Row", "Notification " + nt.who, { width: "100%", padding: "14px 16px", gap: "12px", alignItems: "flex-start", borderBottomWidth: "1px", borderColor: c.line }, [
        n("Box", "Kind", { width: "34px", height: "34px", borderRadius: "999px", background: c.card, borderWidth: "1px", borderColor: c.line, display: "flex", alignItems: "center", justifyContent: "center", flex: "none" }, [ic(icon(nt.kind), 17, c.accent)]),
        n("Stack", "Copy", { flex: "1", gap: "3px" }, [
          n("Row", "Who", { gap: "6px", alignItems: "center" }, [k.avatar(nt.who, 20), k.t(nt.who, 14.5, c.ink, { fontWeight: "700" }), k.t(nt.time, 13, c.mute)]),
          k.t(nt.text, 14.5, c.ink, { lineHeight: "1.45" }),
        ]),
      ]), { go: "post" }),
    ),
  ]);
  return shell("notifications", center, k.rail([k.card(L.discoverFeeds, b.feeds.slice(0, 3).map((f) => A(n("Stack", f.name, { gap: "2px", padding: "8px 0px" }, [k.t(f.name, 15, c.ink, { fontWeight: "700" }), k.t(f.by, 13, c.mute)]), { go: "feeds" })))]));
}

function messagesView(k: Ctx, shell: Shell): ForgeNode {
  const { c, L, b } = k;
  const list = n("Stack", "Thread list", { width: "300px", flex: "none", minHeight: "100vh", borderRightWidth: "1px", borderColor: c.line }, [
    k.pageHeader(L.messages),
    ...b.chats.map((ch, i) =>
      A(n("Row", "Chat " + ch.name, { width: "100%", padding: "12px 14px", gap: "10px", alignItems: "center", borderBottomWidth: "1px", borderColor: c.line, background: ch.unread ? c.card : "transparent" }, [
        k.avatar(ch.name, 40),
        n("Stack", "Copy", { flex: "1", gap: "1px", overflow: "hidden" }, [
          n("Row", "Top", { gap: "6px", alignItems: "center", width: "100%" }, [k.t(ch.name, 14.5, c.ink, { fontWeight: "700" }), k.t(ch.time, 12, c.mute, { marginLeft: "auto" })]),
          k.t(ch.snippet, 13, c.mute, { whiteSpace: "nowrap", overflow: "hidden", maxWidth: "170px" }),
        ]),
        A(n("Box", "Unread", { width: "8px", height: "8px", borderRadius: "999px", background: c.accent, flex: "none" }), { showIf: `unread${i}` }),
      ]), { go: "profile" })),
    n("Stack", "New chat slot", { padding: "14px" }, [k.btn("New chat", { w: "100%", h: 38, size: 13.5, bg: "transparent", fg: c.ink, line: c.line }, { go: "explore" })]),
  ]);
  const bubble = (from: "them" | "me", text: string) =>
    n("Row", "Bubble row", { width: "100%", justifyContent: from === "me" ? "flex-end" : "flex-start" }, [
      n("Box", "Bubble", { maxWidth: "72%", padding: "10px 14px", borderRadius: "18px", background: from === "me" ? c.accent : c.card, borderWidth: from === "me" ? "0px" : "1px", borderColor: c.line }, [
        k.t(text, 14.5, from === "me" ? c.accentFg : c.ink, { lineHeight: "1.45" }),
      ]),
    ]);
  const convo = n("Stack", "Conversation", { flex: "1", minHeight: "100vh" }, [
    n("Row", "Chat header", { width: "100%", height: "54px", paddingX: "16px", alignItems: "center", gap: "10px", borderBottomWidth: "1px", borderColor: c.line }, [
      k.avatar(b.chats[0].name, 32),
      n("Stack", "Who", { gap: "0px" }, [k.t(b.chats[0].name, 15, c.ink, { fontWeight: "700" }), k.t(b.chats[0].handle, 12.5, c.mute)]),
      A(n("Row", "Info", { marginLeft: "auto" }, [ic("info", 18, c.mute)]), { go: "profile" }),
    ]),
    n("Stack", "Messages", { width: "100%", padding: "18px 20px", gap: "8px", flex: "1" }, [
      k.t("Today", 12, c.mute, { ...AUTO }),
      ...b.conversation.map((m) => bubble(m.from, m.text)),
      A(n("Stack", "Live messages", { width: "100%", gap: "8px" }, []), { feed: "dm", bubbleBg: c.accent, bubbleFg: c.accentFg }),
    ]),
    n("Row", "Composer", { width: "100%", padding: "12px 16px", gap: "10px", alignItems: "center", borderTopWidth: "1px", borderColor: c.line }, [
      k.avatar(b.profile.name, 34),
      n("Row", "Input box", { flex: "1", height: "42px", paddingX: "14px", alignItems: "center", borderRadius: "999px", borderWidth: "1px", borderColor: c.line, background: c.card }, [
        chatInput("dm", L.reply, 14.5, c.ink, "100%"),
      ]),
      A(n("Box", "Send", { width: "38px", height: "38px", borderRadius: "999px", background: c.accent, display: "flex", alignItems: "center", justifyContent: "center", flex: "none" }, [ic("send", 17, c.accentFg)]), { sendFeed: "dm" }),
    ]),
  ]);
  return shell("messages", n("Row", "Messages body", { width: "100%", alignItems: "flex-start" }, [list, convo]));
}

function exploreView(k: Ctx, shell: Shell): ForgeNode {
  const { c, L, b } = k;
  const center = n("Stack", "Explore column", { width: "640px", flex: "none", minHeight: "100vh", borderRightWidth: "1px", borderColor: c.line }, [
    n("Row", "Search header", { width: "100%", height: "58px", paddingX: "16px", alignItems: "center", gap: "10px", borderBottomWidth: "1px", borderColor: c.line }, [
      n("Row", "Search box", { flex: "1", height: "42px", paddingX: "14px", gap: "8px", alignItems: "center", borderRadius: "999px", background: c.card, borderWidth: "1px", borderColor: c.line }, [
        ic("search", 17, c.mute),
        A(k.input("q", L.search, 15, 40), { search: "q" }),
      ]),
    ]),
    k.tabs([L.homeTabs[0], L.homeTabs[1]], "etab"),
    A(n("Stack", "Top results", { width: "100%" }, b.posts.map((p, i) => postRow(k, p, i))), { showIf: "etab=0" }),
    A(n("Stack", "Latest results", { width: "100%" }, b.posts.slice().reverse().map((p, i) => postRow(k, p, i))), { showIf: "etab=1" }),
  ]);
  return shell("explore", center, k.rail([
    k.card(L.trending, b.trends.map((tr) => A(n("Stack", "Trend " + tr.title, { gap: "2px", padding: "8px 0px" }, [k.t(tr.title, 15, c.ink, { fontWeight: "700" }), k.t(tr.meta, 13, c.mute)]), { go: "explore" }))),
    ...(b.feeds.length ? [k.card(L.discoverFeeds, b.feeds.slice(0, 3).map((f, i) => A(n("Row", "Feed " + f.name, { gap: "10px", padding: "8px 0px", alignItems: "center" }, [...(k.b.photos.length ? [k.shot(k.b.photos[i % k.b.photos.length], 40, "40px")] : []), n("Stack", "Copy", { gap: "1px" }, [k.t(f.name, 14, c.ink, { fontWeight: "700" }), k.t(f.by, 12, c.mute)])]), { go: "feeds" })))] : []),
  ]));
}

/** One post in a list. searchKey makes it filter against the search box. */
function postRow(k: Ctx, p: SocialPost, i = 0): ForgeNode {
  const { c, L } = k;
  if (k.b.layout === "topics") return topicRow(k, p, i);
  if (k.b.layout === "forum") return A(voteRow(k, p, i), { searchKey: "q" });
  const node = n("Row", "Post " + p.author, { width: "100%", padding: "14px 16px", gap: "12px", alignItems: "flex-start", borderBottomWidth: "1px", borderColor: c.line }, [
    A(k.avatar(p.author, 42), { go: "profile" }),
    n("Stack", "Post body", { flex: "1", gap: "6px" }, [
      n("Row", "Post head", { gap: "6px", alignItems: "center" }, [
        A(k.t(p.author, 15, c.ink, { fontWeight: "700" }), { go: "profile" }),
        k.t(p.handle, 15, c.mute),
        k.t("\u00b7", 15, c.mute),
        k.t(p.time, 15, c.mute),
        n("Row", "More", { marginLeft: "auto" }, [ic("more-horizontal", 18, c.mute)]),
      ]),
      A(k.t(p.text, 15.5, c.ink, { lineHeight: "1.5" }), { go: "post" }),
      ...(p.image ? [A(n("Image", "Post photo", { width: "100%", height: "260px", objectFit: "cover", borderRadius: c.radius, borderWidth: "1px", borderColor: c.line }, [], { src: p.image, alt: "Post photo" }), { go: "post" })] : []),
      k.actions(p, i),
    ]),
  ]);
  return A(node, { searchKey: "q" });
}

function savedView(k: Ctx, shell: Shell, view: string, title: string): ForgeNode {
  const { c } = k;
  const center = n("Stack", "Saved column", { width: "640px", flex: "none", minHeight: "100vh", borderRightWidth: "1px", borderColor: c.line }, [
    k.pageHeader(title),
    k.t("Only you can see what you save.", 13.5, c.mute, { padding: "12px 16px" }),
    ...k.b.posts.slice(0, 4).map((p, i) => postRow(k, p, i)),
  ]);
  return shell(view, center, k.rail([k.card(k.L.discoverFeeds, k.b.feeds.slice(0, 3).map((f) => A(n("Stack", f.name, { gap: "2px", padding: "8px 0px" }, [k.t(f.name, 15, c.ink, { fontWeight: "700" }), k.t(f.by, 13, c.mute)]), { go: "feeds" })))]));
}

function feedsView(k: Ctx, shell: Shell): ForgeNode {
  const { c, L, b } = k;
  const center = n("Stack", "Feeds column", { width: "640px", flex: "none", minHeight: "100vh", borderRightWidth: "1px", borderColor: c.line }, [
    k.pageHeader(L.feeds),
    ...b.feeds.map((f, i) =>
      n("Row", "Feed " + f.name, { width: "100%", padding: "16px", gap: "14px", alignItems: "center", borderBottomWidth: "1px", borderColor: c.line }, [
        k.shot(b.photos.length ? b.photos[i % b.photos.length] : undefined, 56, "56px"),
        n("Stack", "Copy", { flex: "1", gap: "2px" }, [k.t(f.name, 16, c.ink, { fontWeight: "700" }), k.t(f.desc, 13.5, c.mute, { lineHeight: "1.45" }), k.t(f.by, 12.5, c.mute)]),
        k.btn("Open", { h: 32, size: 13, bg: "transparent", fg: c.ink, line: c.line }, { go: "home" }),
      ]),
    ),
  ]);
  return shell("feeds", center, k.rail([k.card(L.lists, b.lists.map((l) => A(n("Stack", "List " + l.name, { gap: "2px", padding: "8px 0px" }, [k.t(l.name, 15, c.ink, { fontWeight: "700" }), k.t(l.members, 13, c.mute)]), { go: "lists" })))]));
}

function listsView(k: Ctx, shell: Shell): ForgeNode {
  const { c, L, b } = k;
  const center = n("Stack", "Lists column", { width: "640px", flex: "none", minHeight: "100vh", borderRightWidth: "1px", borderColor: c.line }, [
    k.pageHeader(L.lists),
    ...b.lists.map((l, i) =>
      A(n("Row", "List " + l.name, { width: "100%", padding: "16px", gap: "14px", alignItems: "center", borderBottomWidth: "1px", borderColor: c.line }, [
        k.avatar(l.name, 44),
        n("Stack", "Copy", { flex: "1", gap: "2px" }, [k.t(l.name, 16, c.ink, { fontWeight: "700" }), k.t(l.desc, 13.5, c.mute), k.t(l.members, 12.5, c.mute)]),
        A(k.btn(L.follow, { h: 32, size: 13, bg: c.ink, fg: c.bg }, { toggle: `list${i}` }), {}),
      ]), { go: "profile" })),
  ]);
  const rail = k.rail([k.card(L.feeds, b.feeds.slice(0, 3).map((f) => A(n("Stack", f.name, { gap: "2px", padding: "8px 0px" }, [k.t(f.name, 15, c.ink, { fontWeight: "700" }), k.t(f.by, 13, c.mute)]), { go: "feeds" })))]);
  return shell("lists", center, rail);
}

/* ------------------------------------------------------------------ profile */

function profileView(k: Ctx, shell: Shell, o: { grid?: boolean } = {}): ForgeNode {
  const { c, L, b } = k;
  const pr = b.profile;
  const banner = pr.banner && !k.strip ? n("Image", "Profile banner", { width: "100%", height: "170px", flex: "none", objectFit: "cover", borderWidth: "0px", borderRadius: "0px" }, [], { src: pr.banner, alt: "" }) : undefined;
  const head = n("Stack", "Profile head", { width: "100%", padding: (banner ? "0px" : "16px") + " 16px 14px", gap: "10px", borderBottomWidth: "1px", borderColor: c.line }, [
    n("Row", "Avatar row", { width: "100%", alignItems: "flex-end", marginTop: banner ? "-46px" : "0px", gap: "12px" }, [
      n("Box", "Avatar frame", { padding: "4px", borderRadius: "999px", background: c.bg, flex: "none" }, [k.avatar(pr.name, 92)]),
      n("Row", "Head actions", { marginLeft: "auto", gap: "8px", paddingBottom: "6px" }, [
        A(ic("more-horizontal", 20, c.mute), { go: "settings" }),
        k.btn(L.editProfile, { h: 36, size: 14, bg: "transparent", fg: c.ink, line: c.line }, { toggle: "editing" }),
      ]),
    ]),
    n("Stack", "Names", { gap: "1px" }, [k.t(pr.name, 24, c.ink, { fontWeight: "800", letterSpacing: "-0.02em" }), k.t(pr.handle, 14.5, c.mute)]),
    k.t(pr.bio, 15, c.ink, { lineHeight: "1.5" }),
    n("Row", "Meta", { gap: "16px", flexWrap: "wrap" }, [k.t(pr.location, 13.5, c.mute), k.t(pr.joined, 13.5, c.mute)]),
    n("Row", "Counts", { gap: "18px" }, [
      ...(pr.following ? [n("Row", "Following", { gap: "5px" }, [k.t(pr.following, 14, c.ink, { fontWeight: "700" }), k.t(L.following, 14, c.mute)])] : []),
      ...(pr.followers ? [n("Row", "Followers", { gap: "5px" }, [k.t(pr.followers, 14, c.ink, { fontWeight: "700" }), k.t(L.followers, 14, c.mute)])] : []),
      ...(pr.postCount ? [n("Row", "Posts", { gap: "5px" }, [k.t(pr.postCount, 14, c.ink, { fontWeight: "700" }), k.t(L.profileTabs[0] ?? L.post, 14, c.mute)])] : []),
    ]),
    A(k.t("Profile", 12.5, c.accent), { showIf: "editing" }),
  ]);
  const profilePosts = pr.posts && pr.posts.length ? pr.posts : b.posts;
  const media = (b.photos.length ? b.photos : profilePosts.map((p) => p.image ?? "")).slice(0, 9);
  const grid = n("Grid", "Media grid", { width: "100%", gridColumns: "3", gap: "2px" }, media.map((src) => A(k.shot(src, 190, "100%"), { go: "post" })));
  const posts = profilePosts.map((p, i) => postRow(k, p, i));
  const replies = b.thread.comments.map((r) => replyRow(k, r));
  const tabs = b.labels.profileTabs;
  const body = (i: number, kids: ForgeNode[]) => A(n("Stack", "Profile tab " + i, { width: "100%" }, kids), { showIf: `ptab=${i}` });
  const tabBody: ForgeNode[] = [];
  for (let i = 0; i < Math.max(tabs.length, 1); i++) {
    if (i === 0) tabBody.push(body(0, o.grid ? [grid] : posts));
    else if (i === 1) tabBody.push(body(1, replies));
    else if (i === 2) tabBody.push(body(2, [grid]));
    else if (i === 3) tabBody.push(body(3, profilePosts.slice().reverse().map((p, j) => postRow(k, p, j))));
    else tabBody.push(body(i, [k.t("Nothing here yet.", 14, c.mute, { padding: "20px 16px" })]));
  }
  const center = n("Stack", "Profile column", { width: "640px", flex: "none", minHeight: "100vh", borderRightWidth: "1px", borderColor: c.line }, [
    k.pageHeader(pr.name, A(ic("arrow-left", 18, c.mute), { go: "home" })),
    ...(banner ? [banner] : []),
    head,
    k.tabs(tabs, "ptab"),
    ...tabBody,
  ]);
  const rail = k.rail([
    ...(b.feeds.length ? [k.card(L.discoverFeeds, b.feeds.slice(0, 3).map((f, i) => A(n("Row", "Feed " + f.name, { gap: "10px", padding: "8px 0px", alignItems: "center" }, [...(k.b.photos.length ? [k.shot(k.b.photos[i % k.b.photos.length], 40, "40px")] : []), n("Stack", "Copy", { gap: "1px" }, [k.t(f.name, 14, c.ink, { fontWeight: "700" }), k.t(f.by, 12, c.mute)])]), { go: "feeds" })))] : []),
    k.card(L.trending, b.trends.slice(0, 3).map((tr) => A(n("Stack", "Trend " + tr.title, { gap: "2px", padding: "8px 0px" }, [k.t(tr.title, 15, c.ink, { fontWeight: "700" }), k.t(tr.meta, 13, c.mute)]), { go: "explore" }))),
  ]);
  return shell("profile", center, rail);
}

function replyRow(k: Ctx, r: { author: string; handle: string; time: string; text: string; likes: string }, i = 0): ForgeNode {
  const { c, L } = k;
  return n("Row", "Reply " + r.author, { width: "100%", padding: "14px 16px", gap: "12px", alignItems: "flex-start", borderBottomWidth: "1px", borderColor: c.line }, [
    A(k.avatar(r.author, 38), { go: "profile" }),
    n("Stack", "Reply body", { flex: "1", gap: "5px" }, [
      n("Row", "Reply head", { gap: "6px", alignItems: "center" }, [k.t(r.author, 14.5, c.ink, { fontWeight: "700" }), k.t(r.handle, 14, c.mute), k.t("\u00b7", 14, c.mute), k.t(r.time, 14, c.mute)]),
      k.t(r.text, 15, c.ink, { lineHeight: "1.5" }),
      n("Row", "Reply actions", { gap: "22px", alignItems: "center", paddingTop: "4px" }, [
        A(n("Row", "Reply", { gap: "6px", alignItems: "center" }, [ic("message-circle", 16, c.mute), k.t(L.reply, 12.5, c.mute)]), { go: "post" }),
        A(n("Row", "Like", { gap: "6px", alignItems: "center" }, [
          iconSlot("heart", 16, c.accent, `rlike${i}`, { toggle: `rlike${i}` }),
          iconSlot("heart", 16, c.mute, `!rlike${i}`, { toggle: `rlike${i}` }),
          A(k.t(bump(r.likes), 12.5, c.accent), { showIf: `rlike${i}` }),
          A(k.t(r.likes, 12.5, c.mute), { showIf: `!rlike${i}` }),
        ]), { toggle: `rlike${i}` }),
      ]),
    ]),
  ]);
}

function postView(k: Ctx, shell: Shell): ForgeNode {
  const { c, L, b } = k;
  const p = b.posts[0];
  const center = n("Stack", "Post column", { width: "640px", flex: "none", minHeight: "100vh", borderRightWidth: "1px", borderColor: c.line }, [
    k.pageHeader(L.postPage ?? L.post, A(ic("arrow-left", 18, c.mute), { go: "home" })),
    n("Stack", "Main post", { width: "100%", padding: "16px", gap: "12px", borderBottomWidth: "1px", borderColor: c.line }, [
      n("Row", "Author row", { gap: "12px", alignItems: "center" }, [
        A(k.avatar(p.author, 46), { go: "profile" }),
        n("Stack", "Who", { flex: "1", gap: "0px" }, [k.t(p.author, 16, c.ink, { fontWeight: "700" }), k.t(p.handle, 14, c.mute)]),
        k.btn(L.follow, { h: 32, size: 13, bg: c.ink, fg: c.bg }, { toggle: "followMain" }),
      ]),
      k.t(p.text, 19, c.ink, { lineHeight: "1.45" }),
      k.shot(p.image ?? b.photos[0], 320, "100%"),
      n("Row", "Meta", { gap: "16px" }, [k.t(p.time, 13.5, c.mute), k.t(p.replies + " " + L.reply, 13.5, c.mute), k.t(p.likes + " " + L.like, 13.5, c.mute)]),
      k.actions(p, 0),
    ]),
    n("Row", "Reply composer", { width: "100%", padding: "12px 16px", gap: "10px", alignItems: "center", borderBottomWidth: "1px", borderColor: c.line }, [
      k.avatar(b.profile.name, 36),
      n("Row", "Input box", { flex: "1", height: "42px", paddingX: "14px", alignItems: "center", borderRadius: "999px", borderWidth: "1px", borderColor: c.line, background: c.card }, [k.input("reply", L.reply, 14.5, 40)]),
      k.btn(L.reply, { h: 36, size: 13.5 }, { toggle: "replied" }),
    ]),
    A(k.t("Reply added.", 13, c.accent, { padding: "10px 16px" }), { showIf: "replied" }),
    ...b.thread.comments.map((r, i) => replyRow(k, r, i)),
  ]);
  return shell("post", center, k.rail([k.card(L.trending, b.trends.slice(0, 4).map((tr) => A(n("Stack", "Trend " + tr.title, { gap: "2px", padding: "8px 0px" }, [k.t(tr.title, 15, c.ink, { fontWeight: "700" }), k.t(tr.meta, 13, c.mute)]), { go: "explore" })))]));
}

/* ------------------------------------------------------------------ feed layout */

function composerCard(k: Ctx): ForgeNode {
  const { c, L, b } = k;
  return n("Stack", "Composer", { width: "100%", padding: "16px", gap: "12px", borderBottomWidth: "1px", borderColor: c.line }, [
    A(n("Row", "Composer row", { width: "100%", gap: "12px", alignItems: "flex-start" }, [
      k.avatar(b.profile.name, 42),
      n("Stack", "Composer body", { flex: "1", gap: "10px" }, [
        k.input("post", L.composer, 19, 44),
        n("Row", "Composer actions", { alignItems: "center", gap: "16px" }, [
          ic("image", 19, c.accent),
          ic("video", 19, c.accent),
          ic("smile", 19, c.accent),
          n("Row", "Post slot", { marginLeft: "auto" }, [A(k.btn(L.post, { h: 36, size: 14, w: "116px" }, { toggle: "posted" }), { showIf: "!posted" })]),
        ]),
      ]),
    ]), { showIf: "!posted" }),
    A(n("Row", "Posted state", { width: "100%", gap: "12px", alignItems: "center" }, [
      ic("check-circle", 19, c.accent),
      k.t("Posted.", 14.5, c.ink, { fontWeight: "600" }),
      k.btn("Write another", { h: 30, size: 12.5, bg: "transparent", fg: c.accent, line: c.line }, { toggle: "posted" }),
    ]), { showIf: "posted" }),
  ]);
}

function feedLayout(k: Ctx): ForgeNode {
  const { c, L, b } = k;
  const shell: Shell = (v, center, right) => k.screenNav(v, center, right);
  const home = n("Stack", "Home column", { width: "640px", flex: "none", minHeight: "100vh", borderRightWidth: "1px", borderColor: c.line }, [
    k.pageHeader(L.home),
    k.tabs([L.homeTabs[0], L.homeTabs[1]], "tab"),
    composerCard(k),
    A(n("Stack", "Following feed", { width: "100%" }, b.posts.map((p, i) => postRow(k, p, i))), { showIf: "tab=0" }),
    A(n("Stack", "Discover feed", { width: "100%" }, b.posts.slice().reverse().map((p, i) => postRow(k, p, i))), { showIf: "tab=1" }),
  ]);
  const homeRail = k.rail([
    k.card(L.trending, b.trends.map((tr) => A(n("Stack", "Trend " + tr.title, { gap: "2px", padding: "8px 0px" }, [k.t(tr.title, 15, c.ink, { fontWeight: "700" }), k.t(tr.meta, 13, c.mute)]), { go: "explore" }))),
    ...(b.feeds.length ? [k.card(L.discoverFeeds, b.feeds.slice(0, 3).map((f, i) => A(n("Row", "Feed " + f.name, { gap: "10px", padding: "8px 0px", alignItems: "center" }, [...(k.b.photos.length ? [k.shot(k.b.photos[i % k.b.photos.length], 40, "40px")] : []), n("Stack", "Copy", { gap: "1px" }, [k.t(f.name, 14, c.ink, { fontWeight: "700" }), k.t(f.by, 12, c.mute)])]), { go: "feeds" })))] : []),
    k.card("Suggested follows", b.suggestions.map((s, i) => n("Row", "Suggestion " + s.name, { gap: "10px", padding: "8px 0px", alignItems: "center" }, [k.avatar(s.name, 38), n("Stack", "Copy", { flex: "1", gap: "0px" }, [k.t(s.name, 14, c.ink, { fontWeight: "700" }), k.t(s.handle, 12, c.mute)]), k.followBtn(`foll${i}`, "84px")]))),
    n("Stack", "Rail footer", { gap: "4px", padding: "0px 4px" }, [A(k.t("About", 12.5, c.mute), { go: "settings" }), A(k.t("Terms", 12.5, c.mute), { go: "login" })]),
  ]);
  const screens: ForgeNode[] = [k.screenNav("home", home, homeRail), exploreView(k, shell), profileView(k, shell), postView(k, shell)];
  if (b.notifications.length) screens.push(notificationsView(k, shell));
  if (b.chats.length) screens.push(messagesView(k, shell));
  if (b.nav.includes("bookmarks")) screens.push(savedView(k, shell, "bookmarks", L.bookmarks));
  if (b.nav.includes("feeds")) screens.push(feedsView(k, shell));
  if (b.nav.includes("lists")) screens.push(listsView(k, shell));
  screens.push(settingsView(k, shell), loginView(k, shell));
  return page(b.name, c.bg, "column", [n("Stack", "Screens", { flex: "1", width: "100%" }, screens)], k.font, "home");
}

/* ------------------------------------------------------------------ photo layout */

function photoCard(k: Ctx, p: SocialPost, i: number): ForgeNode {
  const { c, L, b } = k;
  return n("Stack", "Photo post " + p.author, { width: "100%", borderBottomWidth: "1px", borderColor: c.line }, [
    n("Row", "Post head", { width: "100%", padding: "12px 16px", gap: "10px", alignItems: "center" }, [
      A(k.avatar(p.author, 38), { go: "profile" }),
      n("Stack", "Who", { flex: "1", gap: "0px" }, [A(k.t(p.author, 14.5, c.ink, { fontWeight: "700" }), { go: "profile" }), k.t(p.handle + (p.time ? " \u00b7 " + p.time : ""), 12.5, c.mute)]),
      A(ic("more-horizontal", 18, c.mute), { go: "post" }),
    ]),
    A(k.shot(p.image ?? b.photos[0], 400, "100%"), { go: "post" }),
    n("Stack", "Post body", { width: "100%", padding: "10px 16px 16px", gap: "8px" }, [
      k.actions(p, i),
      n("Row", "Likes", { gap: "6px", alignItems: "center" }, [
        A(k.t(bump(p.likes), 14, c.ink, { fontWeight: "700" }), { showIf: `like${i}` }),
        A(k.t(p.likes, 14, c.ink, { fontWeight: "700" }), { showIf: `!like${i}` }),
        k.t(L.like, 14, c.mute),
      ]),
      n("Stack", "Caption", { gap: "2px" }, [k.t(p.author, 14, c.ink, { fontWeight: "700" }), A(k.t(p.text, 14.5, c.ink, { lineHeight: "1.5" }), { go: "post" })]),
      ...(p.replies && p.replies !== "0" ? [A(k.t("View all " + p.replies + " " + L.reply, 13.5, c.mute), { go: "post" })] : []),
    ]),
  ]);
}

function storiesRow(k: Ctx): ForgeNode {
  const { c, b } = k;
  return n("Row", "Stories", { width: "100%", padding: "14px 16px", gap: "16px", borderBottomWidth: "1px", borderColor: c.line, overflow: "hidden" }, [
    ...b.suggestions.slice(0, 7).map((s, i) =>
      A(n("Stack", "Story " + s.name, { width: "74px", gap: "6px", alignItems: "center", flex: "none" }, [
        n("Box", "Story ring", { padding: "2px", borderRadius: "999px", background: `linear-gradient(135deg, ${c.accent}, ${c.accent}44)`, flex: "none" }, [n("Box", "Story gap", { padding: "2px", borderRadius: "999px", background: c.bg }, [k.avatar(s.name, 56)])]),
        k.t(s.name, 11.5, c.mute, { textAlign: "center", lineHeight: "1.25" }),
      ]), { go: i === 0 ? "profile" : "explore" }),
    ),
  ]);
}

/** Explore grid for the photo layout: each post's own photo once, in full rows of three. */
function exploreTiles(k: Ctx): ForgeNode[] {
  const withImg = k.b.posts.filter((p) => p.image);
  if (!withImg.length) return k.b.posts.slice(0, 9).map((p) => A(k.photo(p.author, 200, "100%"), { go: "post" }));
  const rows = Math.max(1, Math.floor(withImg.length / 3)) * 3;
  return withImg.slice(0, rows).map((p) => A(k.shot(p.image, 210, "100%"), { go: "post" }));
}

function photoLayout(k: Ctx): ForgeNode {
  const { c, L, b } = k;
  const shell: Shell = (v, center, right) => k.screenBar(v, [center, right ?? n("Stack", "Spacer", { width: "320px", flex: "none" })]);
  const home = n("Stack", "Home column", { width: "640px", flex: "none", minHeight: "100vh", borderRightWidth: "1px", borderColor: c.line }, [
    k.pageHeader(b.name, n("Row", "Head icons", { gap: "14px", alignItems: "center" }, [A(ic("heart", 20, c.mute), { go: "notifications" }), A(ic("message-circle", 20, c.mute), { go: "messages" })])),
    storiesRow(k),
    ...b.posts.map((p, i) => photoCard(k, p, i)),
  ]);
  const homeRail = k.rail([
    n("Row", "Profile strip", { gap: "10px", alignItems: "center" }, [k.avatar(b.profile.name, 46), n("Stack", "Who", { flex: "1", gap: "0px" }, [k.t(b.profile.name, 14.5, c.ink, { fontWeight: "700" }), k.t(b.profile.handle, 12.5, c.mute)]), A(k.t(L.profile, 13, c.accent, { fontWeight: "700" }), { go: "profile" })]),
    k.card("Suggested for you", b.suggestions.map((s, i) => n("Row", "Suggestion " + s.name, { gap: "10px", padding: "8px 0px", alignItems: "center" }, [k.avatar(s.name, 38), n("Stack", "Copy", { flex: "1", gap: "0px" }, [k.t(s.name, 14, c.ink, { fontWeight: "700" }), k.t(s.handle, 12, c.mute)]), k.followBtn(`foll${i}`, "84px")]))),
    n("Stack", "Rail footer", { gap: "4px", padding: "0px 4px" }, [A(k.t("About", 12.5, c.mute), { go: "settings" }), A(k.t("Terms", 12.5, c.mute), { go: "login" })]),
  ]);
  const gridCenter = n("Stack", "Explore column", { width: "640px", flex: "none", minHeight: "100vh", borderRightWidth: "1px", borderColor: c.line }, [
    n("Row", "Search header", { width: "100%", height: "58px", paddingX: "16px", alignItems: "center", gap: "10px", borderBottomWidth: "1px", borderColor: c.line }, [
      n("Row", "Search box", { flex: "1", height: "42px", paddingX: "14px", gap: "8px", alignItems: "center", borderRadius: "999px", background: c.card, borderWidth: "1px", borderColor: c.line }, [ic("search", 17, c.mute), A(k.input("q", L.search, 15, 40), { search: "q" })]),
    ]),
    n("Grid", "Explore grid", { width: "100%", gridColumns: "3", gap: "2px" }, exploreTiles(k)),
  ]);
  const screens: ForgeNode[] = [
    k.screenBar("home", [home, homeRail]),
    k.screenBar("explore", [gridCenter, n("Stack", "Spacer", { width: "320px", flex: "none" })]),
    ...(b.notifications.length ? [notificationsView(k, shell)] : []),
    ...(b.chats.length ? [messagesView(k, shell)] : []),
    profileView(k, shell, { grid: (b.profile.posts ?? b.posts).filter((p) => p.image).length >= 3 || b.photos.length >= 3 }),
    postView(k, shell),
    ...(b.nav.includes("feeds") ? [feedsView(k, shell)] : []),
    ...(b.nav.includes("lists") ? [listsView(k, shell)] : []),
    settingsView(k, shell),
    loginView(k, shell),
  ];
  return page(b.name, c.bg, "column", [n("Stack", "Screens", { flex: "1", width: "100%" }, screens)], k.font, "home");
}

/* ------------------------------------------------------------------ forum layout */

function voteRow(k: Ctx, p: SocialPost, i: number): ForgeNode {
  const { c, L } = k;
  const score = (on: boolean) => A(k.t(on ? bump(p.likes) : p.likes, 13, on ? c.accent : c.ink, { fontWeight: "700" }), { showIf: on ? `up${i}` : "!up" + i });
  return n("Row", "Post " + p.author, { width: "100%", padding: "12px 16px", gap: "10px", alignItems: "flex-start", borderBottomWidth: "1px", borderColor: c.line }, [
    n("Stack", "Votes", { width: "40px", flex: "none", gap: "2px", alignItems: "center" }, [
      iconSlot("chevron-up", 22, c.mute, `!up${i}`, { toggle: `up${i}` }),
      iconSlot("chevron-up", 22, c.accent, `up${i}`, { toggle: `up${i}` }),
      score(true),
      score(false),
      A(ic("chevron-down", 22, c.mute), { toggle: `down${i}` }),
    ]),
    n("Stack", "Body", { flex: "1", gap: "6px" }, [
      n("Row", "Meta", { gap: "6px", alignItems: "center" }, [k.avatar(p.handle, 20), A(k.t(p.handle, 12.5, c.ink, { fontWeight: "700" }), { go: "profile" }), k.t("\u00b7", 12.5, c.mute), k.t(p.time, 12.5, c.mute)]),
      A(k.t(p.text, 17, c.ink, { fontWeight: "700", lineHeight: "1.35" }), { go: "post" }),
      n("Row", "Post actions", { gap: "18px", alignItems: "center", paddingTop: "2px" }, [
        A(n("Row", "Comments", { gap: "6px", alignItems: "center" }, [ic("message-circle", 16, c.mute), k.t(p.replies, 12.5, c.mute)]), { go: "post" }),
        A(n("Row", "Share", { gap: "6px", alignItems: "center" }, [ic("share", 16, c.mute), k.t(L.share, 12.5, c.mute)]), { go: "post" }),
        A(n("Row", "Save", { gap: "6px", alignItems: "center" }, [ic("bookmark", 16, c.mute), k.t(L.save, 12.5, c.mute)]), { toggle: `save${i}` }),
      ]),
    ]),
    ...(p.image ? [A(k.shot(p.image, 68, "68px"), { go: "post" })] : []),
  ]);
}


function topicHeader(k: Ctx): ForgeNode {
  const { c, L } = k;
  const cols = L.columns ?? ["Replies", "Views", "Activity"];
  const h = (t: string, w: string, last = false) => k.t(t, 12.5, c.mute, { fontWeight: "700", width: w, textAlign: last ? "right" : "center", flex: "none" });
  return n("Row", "Topic header", { width: "100%", padding: "10px 16px", gap: "8px", alignItems: "center", borderBottomWidth: "1px", borderColor: c.line }, [
    k.t(L.postPage ?? L.post, 12.5, c.mute, { fontWeight: "700", flex: "1" }),
    h(cols[0], "64px"),
    h(cols[1], "64px"),
    h(cols[2], "72px", true),
  ]);
}

function topicRow(k: Ctx, p: SocialPost, i: number): ForgeNode {
  const { c } = k;
  const stat = (v: string, accent = false) => k.t(v, 14, accent ? c.accent : c.mute, { width: "64px", textAlign: "center", flex: "none", fontWeight: "600" });
  return A(n("Row", "Topic " + p.handle, { width: "100%", padding: "14px 16px", gap: "8px", alignItems: "center", borderBottomWidth: "1px", borderColor: c.line }, [
    n("Row", "Topic main", { flex: "1", gap: "12px", alignItems: "center" }, [
      ...(p.image ? [A(k.shot(p.image, 54, "72px"), { go: "post" })] : []),
      n("Stack", "Topic copy", { flex: "1", gap: "4px" }, [
        A(k.t(p.text, 16.5, c.ink, { fontWeight: "700", lineHeight: "1.3" }), { go: "post" }),
        n("Row", "Topic meta", { gap: "8px", alignItems: "center" }, [
          ...(p.category ? [k.t(p.category, 12.5, c.mute)] : []),
          k.avatar(p.handle, 20),
          k.t(p.handle, 12.5, c.mute),
          n("Row", "Topic likes", { gap: "4px", alignItems: "center", marginLeft: "auto" }, [ic("heart", 14, c.mute), k.t(p.likes, 12.5, c.mute)]),
        ]),
      ]),
    ]),
    stat(p.replies),
    stat(p.views ?? ""),
    k.t(p.time, 13, c.mute, { width: "72px", textAlign: "right", flex: "none" }),
  ]), { searchKey: "q" });
}

function communityRail(k: Ctx): ForgeNode {
  const { c, L, b } = k;
  return n("Stack", "Communities", { width: "240px", flex: "none", minHeight: "100vh", padding: "14px 12px", gap: "10px", borderRightWidth: "1px", borderColor: c.line }, [
    k.t(L.community, 12, c.mute, { fontWeight: "700" }),
    ...b.communities.map((cm, i) =>
      A(n("Row", "Community " + cm.name, { gap: "10px", padding: "8px", alignItems: "center", borderRadius: c.radius }, [
        ...(k.hasFace(cm.name) ? [k.avatar(cm.name, 34)] : []),
        n("Stack", "Copy", { flex: "1", gap: "0px" }, [k.t(cm.name, 13.5, c.ink, { fontWeight: "700" }), k.t(cm.members, 12, c.mute)]),
      ]), { go: "community" }),
    ),
    n("Stack", "Join slot", { paddingTop: "8px" }, [k.btn(L.join, { w: "100%", h: 36, size: 13.5 }, { toggle: "joined" })]),
  ]);
}

function forumLayout(k: Ctx): ForgeNode {
  const { c, L, b } = k;
  const shell: Shell = (v, center, right) => k.screenBar(v, [center, right ?? n("Stack", "Spacer", { width: "300px", flex: "none" })]);
  const aboutRail = k.rail([
    k.card("About " + L.community, [
      k.t(b.about.body, 13.5, c.mute, { lineHeight: "1.55" }),
      n("Row", "Members", { gap: "16px", paddingTop: "8px" }, [k.t(b.profile.followers, 15, c.ink, { fontWeight: "700" }), k.t(L.followers, 13.5, c.mute)]),
      k.btn(L.join, { w: "100%", h: 36, size: 13.5 }, { toggle: "joined" }),
    ]),
    k.card(L.trending, b.trends.slice(0, 4).map((tr) => A(n("Stack", "Trend " + tr.title, { gap: "2px", padding: "8px 0px" }, [k.t(tr.title, 15, c.ink, { fontWeight: "700" }), k.t(tr.meta, 13, c.mute)]), { go: "explore" }))),
  ]);
  const home = n("Stack", "Feed column", { width: "640px", flex: "none", minHeight: "100vh", borderRightWidth: "1px", borderColor: c.line }, [
    k.pageHeader(L.home, k.btn(L.post, { h: 32, size: 13, w: "116px" }, { go: "community" })),
    k.tabs([L.homeTabs[0], L.homeTabs[1]], "tab"),
    ...(b.layout === "topics" ? [topicHeader(k)] : []),
    ...b.posts.map((p, i) => (b.layout === "topics" ? topicRow(k, p, i) : voteRow(k, p, i))),
  ]);
  const community = n("Stack", "Community column", { width: "640px", flex: "none", minHeight: "100vh", borderRightWidth: "1px", borderColor: c.line }, [
    k.pageHeader(b.communities[0].name, A(ic("arrow-left", 18, c.mute), { go: "home" })),
    ...(b.communities[0].banner && !k.strip ? [n("Image", "Community banner", { width: "100%", height: "120px", objectFit: "cover", borderWidth: "0px", borderRadius: "0px", flex: "none" }, [], { src: b.communities[0].banner, alt: "" }) ] : []),
    n("Stack", "Community head", { width: "100%", padding: "14px 16px", gap: "10px", borderBottomWidth: "1px", borderColor: c.line }, [
      n("Row", "Title row", { gap: "12px", alignItems: "center" }, [
        ...(k.hasFace(b.communities[0].name) ? [k.avatar(b.communities[0].name, 56)] : []),
        n("Stack", "Copy", { flex: "1", gap: "0px" }, [k.t(b.communities[0].name, 22, c.ink, { fontWeight: "800" }), k.t(b.communities[0].members, 13, c.mute)]),
        n("Stack", "Join slot", { width: "96px", flex: "none" }, [
          A(k.btn(L.join, { h: 34, size: 13.5, w: "96px" }, { toggle: "joined" }), { showIf: "!joined" }),
          A(k.btn(L.joined, { h: 34, size: 13.5, w: "96px", bg: "transparent", fg: c.mute, line: c.line }, { toggle: "joined" }), { showIf: "joined" }),
        ]),
      ]),
      k.t(b.communities[0].desc, 14, c.mute, { lineHeight: "1.5" }),
    ]),
    k.tabs([L.homeTabs[0], L.homeTabs[1]], "ctab"),
    ...(b.layout === "topics" ? [topicHeader(k)] : []),
    ...b.posts.map((p, i) => (b.layout === "topics" ? topicRow(k, p, i) : voteRow(k, p, i))),
  ]);
  const thread = n("Stack", "Thread column", { width: "640px", flex: "none", minHeight: "100vh", borderRightWidth: "1px", borderColor: c.line }, [
    k.pageHeader(L.postPage ?? L.post, A(ic("arrow-left", 18, c.mute), { go: "home" })),
    n("Stack", "Thread post", { width: "100%", padding: "16px", gap: "10px", borderBottomWidth: "1px", borderColor: c.line }, [
      n("Row", "Meta", { gap: "6px", alignItems: "center" }, [k.avatar(b.thread.handle, 22), A(k.t(b.thread.handle, 13, c.ink, { fontWeight: "700" }), { go: "profile" }), k.t("\u00b7", 13, c.mute), k.t(b.thread.time, 13, c.mute)]),
      k.t(b.thread.title, 24, c.ink, { fontWeight: "800", lineHeight: "1.25" }),
      k.t(b.thread.body, 15.5, c.ink, { lineHeight: "1.6" }),
      n("Row", "Thread actions", { gap: "18px", alignItems: "center", paddingTop: "4px" }, [
        b.layout === "topics"
          ? n("Row", "Likes", { gap: "6px", alignItems: "center", padding: "4px 12px", borderRadius: "999px", borderWidth: "1px", borderColor: c.line }, [
              iconSlot("heart", 18, c.mute, "!tup", { toggle: "tup" }),
              iconSlot("heart", 18, c.accent, "tup", { toggle: "tup" }),
              A(k.t(b.thread.votes, 13, c.ink, { fontWeight: "700" }), { showIf: "!tup" }),
              A(k.t(bump(b.thread.votes), 13, c.accent, { fontWeight: "700" }), { showIf: "tup" }),
            ])
          : n("Row", "Votes", { gap: "6px", alignItems: "center", padding: "4px 12px", borderRadius: "999px", borderWidth: "1px", borderColor: c.line }, [
          A(ic("chevron-up", 18, c.mute), { toggle: "tup" }),
          A(k.t(b.thread.votes, 13, c.ink, { fontWeight: "700" }), { showIf: "!tup" }),
          A(k.t(bump(b.thread.votes), 13, c.accent, { fontWeight: "700" }), { showIf: "tup" }),
          A(ic("chevron-down", 18, c.mute), { toggle: "tdown" }),
        ]),
        A(n("Row", "Comments", { gap: "6px", alignItems: "center" }, [ic("message-circle", 17, c.mute), k.t(b.thread.comments.length + " " + L.reply, 13, c.mute)]), { go: "post" }),
        A(n("Row", "Share", { gap: "6px", alignItems: "center" }, [ic("share", 17, c.mute), k.t(L.share, 13, c.mute)]), { toggle: "tshare" }),
      ]),
    ]),
    n("Row", "Reply box", { width: "100%", padding: "12px 16px", gap: "10px", alignItems: "center", borderBottomWidth: "1px", borderColor: c.line }, [
      k.avatar(b.profile.name, 34),
      n("Row", "Input box", { flex: "1", height: "42px", paddingX: "14px", alignItems: "center", borderRadius: c.radius, borderWidth: "1px", borderColor: c.line, background: c.card }, [k.input("reply", L.reply, 14.5, 40)]),
      k.btn(L.reply, { h: 36, size: 13.5 }, { toggle: "replied" }),
    ]),
    A(k.t("Reply added.", 13, c.accent, { padding: "10px 16px" }), { showIf: "replied" }),
    ...b.thread.comments.map((r, i) => A(replyRow(k, r, i), {})),
  ]);
  const screens: ForgeNode[] = [
    k.screenBar("home", [communityRail(k), home, aboutRail]),
    k.screenBar("community", [communityRail(k), community, aboutRail]),
    k.screenBar("post", [communityRail(k), thread, aboutRail]),
    exploreView(k, shell),
    ...(b.notifications.length ? [notificationsView(k, shell)] : []),
    ...(b.chats.length ? [messagesView(k, shell)] : []),
    profileView(k, shell),
    settingsView(k, shell),
    loginView(k, shell),
  ];
  return page(b.name, c.bg, "column", [n("Stack", "Screens", { flex: "1", width: "100%" }, screens)], k.font, "home");
}

/* ------------------------------------------------------------------ professional layout */

function proLayout(k: Ctx): ForgeNode {
  const { c, L, b } = k;
  const shell: Shell = (v, center, right) => k.screenBar(v, [center, right ?? n("Stack", "Spacer", { width: "320px", flex: "none" })]);
  const leftCard = () =>
    n("Stack", "Profile card", { width: "240px", flex: "none", gap: "0px", margin: "14px 0px", borderRadius: c.radius, borderWidth: "1px", borderColor: c.line, background: c.card, overflow: "hidden" }, [
      n("Box", "Card banner", { width: "100%", height: "56px", background: `linear-gradient(120deg, ${c.accent}, ${c.accent}44)` }, []),
      n("Stack", "Card body", { padding: "0px 16px 14px", gap: "6px", alignItems: "center" }, [
        n("Box", "Avatar frame", { padding: "3px", borderRadius: "999px", background: c.card, marginTop: "-28px" }, [k.avatar(b.profile.name, 56)]),
        k.t(b.profile.name, 15.5, c.ink, { fontWeight: "700", textAlign: "center" }),
        k.t(b.profile.bio, 12.5, c.mute, { textAlign: "center", lineHeight: "1.45" }),
        n("Row", "Counts", { width: "100%", justifyContent: "space-between", paddingTop: "8px" }, [
          n("Stack", "A", { gap: "0px", alignItems: "center" }, [k.t(b.profile.followers, 13.5, c.accent, { fontWeight: "700" }), k.t(L.followers, 11.5, c.mute)]),
          n("Stack", "B", { gap: "0px", alignItems: "center" }, [k.t(b.profile.following, 13.5, c.accent, { fontWeight: "700" }), k.t(L.following, 11.5, c.mute)]),
          n("Stack", "C", { gap: "0px", alignItems: "center" }, [k.t(b.profile.postCount, 13.5, c.accent, { fontWeight: "700" }), k.t(L.profileTabs[0] ?? L.post, 11.5, c.mute)]),
        ]),
        A(k.t(L.editProfile, 13, c.ink, { fontWeight: "700", paddingTop: "6px" }), { go: "profile" }),
      ]),
    ]);
  const home = n("Stack", "Home column", { width: "600px", flex: "none", minHeight: "100vh", borderRightWidth: "1px", borderColor: c.line }, [
    k.pageHeader(L.home),
    composerCard(k),
    k.tabs([L.homeTabs[0], L.homeTabs[1]], "tab"),
    ...b.posts.map((p, i) => postRow(k, p, i)),
  ]);
  const newsRail = k.rail([
    k.card("News", b.trends.map((tr) => A(n("Stack", "News " + tr.title, { gap: "2px", padding: "8px 0px" }, [k.t(tr.title, 14.5, c.ink, { fontWeight: "700" }), k.t(tr.meta, 12.5, c.mute)]), { go: "explore" }))),
    k.card("People you may know", b.suggestions.slice(0, 3).map((s, i) => n("Row", "Person " + s.name, { gap: "10px", padding: "8px 0px", alignItems: "center" }, [k.avatar(s.name, 38), n("Stack", "Copy", { flex: "1", gap: "0px" }, [k.t(s.name, 14, c.ink, { fontWeight: "700" }), k.t(s.handle, 12, c.mute)]), k.followBtn(`foll${i}`, "80px")]))),
  ]);
  const network = n("Stack", "Network column", { width: "600px", flex: "none", minHeight: "100vh", borderRightWidth: "1px", borderColor: c.line }, [
    k.pageHeader(L.network),
    k.tabs([L.homeTabs[0], L.homeTabs[1]], "ntab"),
    ...b.suggestions.map((s, i) =>
      n("Row", "Invite " + s.name, { width: "100%", padding: "14px 16px", gap: "12px", alignItems: "center", borderBottomWidth: "1px", borderColor: c.line }, [
        A(k.avatar(s.name, 52), { go: "profile" }),
        n("Stack", "Copy", { flex: "1", gap: "2px" }, [A(k.t(s.name, 15, c.ink, { fontWeight: "700" }), { go: "profile" }), k.t(s.desc, 13, c.mute, { lineHeight: "1.4" })]),
        k.followBtn(`foll${i}`, "100px"),
      ]),
    ),
    ...b.communities.map((cm, i) =>
      n("Row", "Group " + cm.name, { width: "100%", padding: "14px 16px", gap: "12px", alignItems: "center", borderBottomWidth: "1px", borderColor: c.line }, [
        k.avatar(cm.name, 44),
        n("Stack", "Copy", { flex: "1", gap: "2px" }, [k.t(cm.name, 15, c.ink, { fontWeight: "700" }), k.t(cm.members, 13, c.mute)]),
        A(k.btn(L.join, { h: 32, size: 13, bg: "transparent", fg: c.ink, line: c.line }, { toggle: `grp${i}` }), {}),
      ]),
    ),
  ]);
  const jobs = n("Stack", "Jobs column", { width: "600px", flex: "none", minHeight: "100vh", borderRightWidth: "1px", borderColor: c.line }, [
    k.pageHeader(L.jobs),
    ...b.jobs.map((j, i) =>
      n("Stack", "Job " + j.title, { width: "100%", padding: "16px", gap: "6px", borderBottomWidth: "1px", borderColor: c.line }, [
        A(k.t(j.title, 16, c.accent, { fontWeight: "700" }), { go: "profile" }),
        k.t(j.company, 14, c.ink),
        k.t(j.place, 13, c.mute),
        n("Row", "Job actions", { gap: "12px", alignItems: "center", paddingTop: "6px" }, [
          A(k.btn("Apply", { h: 32, size: 13 }, { toggle: `applied${i}` }), { showIf: `!applied${i}` }),
          A(k.btn("Applied", { h: 32, size: 13, bg: "transparent", fg: c.accent, line: c.accent }, { toggle: `applied${i}` }), { showIf: `applied${i}` }),
          k.t(j.posted, 12.5, c.mute),
        ]),
      ]),
    ),
  ]);
  const screens: ForgeNode[] = [
    k.screenBar("home", [leftCard(), home, newsRail]),
    k.screenBar("network", [leftCard(), network, newsRail]),
    k.screenBar("jobs", [leftCard(), jobs, newsRail]),
    k.screenBar("explore", [exploreView(k, shell)]),
    notificationsView(k, shell),
    messagesView(k, shell),
    profileView(k, shell),
    settingsView(k, shell),
    loginView(k, shell),
  ];
  return page(b.name, c.bg, "column", [n("Stack", "Screens", { flex: "1", width: "100%" }, screens)], k.font, "home");
}

/* ------------------------------------------------------------------ blog network */

function blogLayout(k: Ctx): ForgeNode {
  const { c, L, b, t } = k;
  const ex = b.explore;
  const staffPosts = b.profile.posts ?? [];

  const noteLine = (p: SocialPost) => (p.notes ? `${p.notes} notes` : "");

  const tagRow = (p: SocialPost) =>
    p.tags && p.tags.length
      ? n("Row", "Tags", { width: "100%", gap: "12px", flexWrap: "wrap", alignItems: "center" }, p.tags.map((tg) => A(k.t("#" + tg, 13, c.accent, { fontWeight: "600" }), { go: "explore" })))
      : null;

  const postActions = (p: SocialPost, i: number) => {
    const act = (icon: string, count: string, flag: string) =>
      n("Row", "Act " + icon, { gap: "6px", alignItems: "center", paddingRight: "20px" }, [
        iconSlot(icon, 19, c.mute, "!" + flag, { toggle: flag }),
        iconSlot(icon, 19, c.accent, flag, { toggle: flag }),
        count ? A(n("Box", "Count " + flag, { display: "flex", alignItems: "center" }, [t(count, 13, c.mute)]), { showIf: "!" + flag, toggle: flag }) : null,
        count ? A(n("Box", "Count on " + flag, { display: "flex", alignItems: "center" }, [t(bump(count), 13, c.accent, { fontWeight: "600" })]), { showIf: flag, toggle: flag }) : null,
      ].filter(Boolean) as ForgeNode[]);
    return n("Row", "Post actions", { width: "100%", alignItems: "center", paddingTop: "2px" }, [
      A(n("Row", "Act reply", { gap: "6px", alignItems: "center", paddingRight: "20px" }, [ic("message-circle", 19, c.mute), p.replies ? t(p.replies, 13, c.mute) : null].filter(Boolean) as ForgeNode[]), { go: "post" }),
      act("refresh", p.reposts, `rp${i}`),
      act("heart", p.likes, `like${i}`),
      n("Box", "Notes", { marginLeft: "auto", display: "flex", alignItems: "center" }, [t(noteLine(p), 13, c.mute)]),
    ]);
  };

  const card = (p: SocialPost, i: number, imgH: number) =>
    n("Stack", "Post " + p.author, { width: "100%", gap: "10px", padding: "16px", borderRadius: c.radius, background: c.card, borderWidth: "1px", borderColor: c.line }, [
      n("Row", "Post head", { width: "100%", gap: "10px", alignItems: "center" }, [
        A(k.avatar(p.author, 40), { go: "profile" }),
        n("Stack", "Who", { flex: "1", gap: "1px" }, [
          A(k.t(p.author, 15, c.ink, { fontWeight: "700" }), { go: "profile" }),
          k.t(p.handle, 12.5, c.mute),
        ]),
        k.followBtn(`fol${i}`, "84px"),
      ]),
      p.title ? A(k.t(p.title, 20, c.ink, { fontWeight: "800", lineHeight: "1.3" }), { go: "post" }) : null,
      A(k.t(p.text, 15, c.ink, { lineHeight: "1.55" }), { go: "post" }),
      p.image ? A(k.shot(p.image, imgH), { go: "post" }) : null,
      tagRow(p),
      postActions(p, i),
    ].filter(Boolean) as ForgeNode[], { searchKey: "q" });

  const navCol = n("Stack", "Left navigation", { width: "240px", flex: "none", minHeight: "100vh", padding: "10px 12px 16px", gap: "2px", borderRightWidth: "1px", borderColor: c.line, background: c.navBg }, [
    n("Row", "Wordmark", { height: "56px", paddingX: "12px", alignItems: "center" }, [A(k.logo(34), { go: "home" })]),
    ...b.nav.map((key) => k.navItem(key, labelFor(L, key), NAV_ICON[key])),
    n("Stack", "Post button slot", { paddingTop: "14px" }, [k.btn(L.post, { w: "100%", h: 46, size: 15 }, { go: "login" })]),
    n("Stack", "Nav bottom", { marginTop: "auto", gap: "6px", paddingTop: "20px" }, [
      A(n("Row", "Sign up", { gap: "10px", alignItems: "center", padding: "8px 12px" }, [ic("user-plus", 18, c.mute), t(L.join, 14, c.mute)]), { go: "login" }),
      A(n("Row", "Log in", { gap: "10px", alignItems: "center", padding: "8px 12px" }, [ic("user", 18, c.mute), t(L.signIn, 14, c.mute)]), { go: "login" }),
    ]),
  ]);

  const searchHeader = (title: string) =>
    k.pageHeader(title, n("Row", "Search box", { width: "300px", height: "38px", paddingX: "12px", gap: "8px", alignItems: "center", borderRadius: "999px", background: c.card, borderWidth: "1px", borderColor: c.line }, [ic("search", 16, c.mute), k.input("q", L.search, 14, 36)]));

  const tagsCard = () =>
    k.card("Trending", b.trends.slice(0, 6).map((tg) =>
      A(n("Row", "Trend " + tg.title, { width: "100%", padding: "7px 0px", alignItems: "center", gap: "10px" }, [k.t(tg.title, 14, c.ink, { fontWeight: "700" }), n("Box", "Meta", { marginLeft: "auto" }, [k.t(tg.meta, 12.5, c.mute)])]), { go: "explore" }),
    ));

  const rail = (extra?: ForgeNode) => k.rail([tagsCard(), ...(extra ? [extra] : [])]);
  const shell = (view: string, center: ForgeNode) =>
    screen(view, { flexDirection: "row", minHeight: "100vh", justifyContent: "center", background: c.bg }, [k.appRow([navCol, center, rail()])]);

  /* home */
  const composer = n("Stack", "Composer", { width: "100%", gap: "12px", padding: "16px", borderRadius: c.radius, background: c.card, borderWidth: "1px", borderColor: c.line }, [
    n("Row", "Composer row", { width: "100%", gap: "12px", alignItems: "center" }, [
      k.avatar(b.profile.name, 40),
      k.input("post", L.composer, 17, 40),
      n("Stack", "Post slot", { flex: "none" }, [A(k.btn(L.post, { h: 36, size: 14, w: "116px" }, { toggle: "posted" }), { showIf: "!posted" })]),
      n("Stack", "Posted slot", { flex: "none" }, [n("Row", "Posted row", { gap: "10px", alignItems: "center" }, [t("Posted.", 13.5, c.accent, { fontWeight: "600" }), A(k.btn(L.post, { h: 36, size: 14, w: "92px", bg: c.line, fg: c.mute }, { toggle: "posted" }), {})], { showIf: "posted" })]),
    ]),
  ]);

  const home = n("Stack", "Home column", { width: "640px", flex: "none", minHeight: "100vh", borderRightWidth: "1px", borderColor: c.line }, [
    searchHeader(L.home),
    n("Stack", "Feed", { width: "100%", padding: "16px", gap: "14px" }, [composer, ...b.posts.map((p, i) => card(p, i, 320))]),
  ]);

  /* explore */
  const exploreBody = (list: SocialPost[], base: number) =>
    n("Stack", "Explore list", { width: "100%", padding: "16px", gap: "14px" }, list.map((p, i) => card(p, base + i, 260)));

  const explore = n("Stack", "Explore column", { width: "640px", flex: "none", minHeight: "100vh", borderRightWidth: "1px", borderColor: c.line }, [
    searchHeader(L.explore),
    k.tabs(ex ? ex.tabs : [L.trending, L.discoverFeeds], "etab"),
    n("Stack", "First tab", { width: "100%" }, [ex ? exploreBody(ex.first, 20) : n("Stack", "Empty", { width: "100%" }, [])], { showIf: "etab=0" }),
    n("Stack", "Second tab", { width: "100%" }, [ex ? exploreBody(ex.second, 30) : n("Stack", "Empty", { width: "100%" }, [])], { showIf: "etab=1" }),
  ]);

  /* one post */
  const full = b.posts[1] ?? b.posts[0];
  const post = n("Stack", "Post column", { width: "640px", flex: "none", minHeight: "100vh", borderRightWidth: "1px", borderColor: c.line }, [
    n("Row", "Post header", { width: "100%", height: "54px", flex: "none", paddingX: "16px", alignItems: "center", gap: "12px", borderBottomWidth: "1px", borderColor: c.line }, [
      A(n("Row", "Back", { gap: "8px", alignItems: "center" }, [ic("arrow-left", 20, c.ink), t(L.home, 18, c.ink, { fontWeight: "800" })]), { go: "home" }),
    ]),
    n("Stack", "Post body", { width: "100%", padding: "16px", gap: "14px" }, [
      n("Row", "Post head", { width: "100%", gap: "12px", alignItems: "center" }, [
        k.avatar(full.author, 46),
        n("Stack", "Who", { flex: "1", gap: "1px" }, [k.t(full.author, 16, c.ink, { fontWeight: "700" }), k.t(full.handle, 13, c.mute)]),
        k.followBtn("pfol", "92px"),
      ]),
      k.t(full.text, 16, c.ink, { lineHeight: "1.6" }),
      full.image ? k.shot(full.image, 380) : null,
      tagRow(full),
      n("Row", "Post foot", { width: "100%", alignItems: "center", gap: "8px", paddingTop: "4px" }, [
        k.t(full.notes ? `${full.notes} notes` : "", 13.5, c.mute),
        n("Box", "Gap", { flex: "1" }),
        A(n("Row", "Reblog", { gap: "7px", alignItems: "center" }, [ic("refresh", 18, c.mute), t(L.repost, 13.5, c.mute, { fontWeight: "600" })]), { toggle: "preblog" }),
        A(n("Row", "Like", { gap: "7px", alignItems: "center" }, [ic("heart", 18, c.mute), t(L.like, 13.5, c.mute, { fontWeight: "600" })]), { toggle: "plike" }),
      ]),
      n("Stack", "Reply box", { width: "100%", padding: "14px", gap: "10px", borderRadius: c.radius, background: c.card, borderWidth: "1px", borderColor: c.line }, [
        n("Row", "Reply row", { width: "100%", gap: "10px", alignItems: "center" }, [
          k.avatar(b.profile.name, 36),
          k.input("reply", L.reply, 15, 38),
          n("Stack", "Reply slot", { flex: "none" }, [A(k.btn(L.reply, { h: 34, size: 13.5, w: "84px" }, { toggle: "replied" }), { showIf: "!replied" })]),
          n("Stack", "Replied slot", { flex: "none" }, [A(k.btn(L.reply, { h: 34, size: 13.5, w: "84px", bg: c.line, fg: c.mute }, { toggle: "replied" }), { showIf: "replied" })]),
        ]),
        n("Box", "Reply note", { width: "100%", display: "flex" }, [k.t("Reply added.", 13, c.accent, { fontWeight: "600" })], { showIf: "replied" }),
      ]),
    ].filter(Boolean) as ForgeNode[]),
  ]);

  /* blog profile */
  const blogHeader = n("Stack", "Blog header", { width: "100%", padding: "24px 20px 18px", gap: "12px", borderBottomWidth: "1px", borderColor: c.line }, [
    n("Row", "Blog identity", { width: "100%", gap: "16px", alignItems: "center" }, [
      k.avatar(b.profile.name, 72),
      n("Stack", "Blog names", { flex: "1", gap: "3px" }, [
        k.t(b.profile.name, 24, c.ink, { fontWeight: "800", letterSpacing: "-0.02em" }),
        k.t(b.profile.handle, 13.5, c.mute),
      ]),
      k.followBtn("bprof", "104px"),
    ]),
    n("Row", "Blog meta", { width: "100%", gap: "18px", alignItems: "center" }, [
      b.profile.followers ? k.t(b.profile.followers + " " + L.followers, 13, c.mute) : null,
      b.profile.postCount ? k.t(b.profile.postCount, 13, c.mute) : null,
      b.profile.joined ? k.t(L.joined + " " + b.profile.joined, 13, c.mute) : null,
    ].filter(Boolean) as ForgeNode[]),
  ]);

  const profile = n("Stack", "Blog column", { width: "640px", flex: "none", minHeight: "100vh", borderRightWidth: "1px", borderColor: c.line }, [
    searchHeader(b.profile.name),
    blogHeader,
    n("Stack", "Blog posts", { width: "100%", padding: "16px", gap: "14px" }, staffPosts.map((p, i) => card(p, 40 + i, 300))),
  ]);

  /* sign up / log in */
  const artTags = n("Stack", "Tags panel", { width: "440px", flex: "none", gap: "10px", padding: "32px", borderRadius: c.radius, background: c.card, borderWidth: "1px", borderColor: c.line }, [
    k.t(L.trending, 18, c.ink, { fontWeight: "800", paddingBottom: "4px" }),
    ...b.trends.slice(0, 6).map((tg) =>
      A(n("Row", "Tag " + tg.title, { width: "100%", padding: "8px 0px", alignItems: "center", gap: "10px", borderBottomWidth: "1px", borderColor: c.line }, [
        k.t(tg.title, 15, c.ink, { fontWeight: "700" }),
        n("Box", "Meta", { marginLeft: "auto" }, [k.t(tg.meta, 13, c.mute)]),
      ]), { go: "explore" }),
    ),
  ]);
  const panel = n("Stack", "Sign-in panel", { width: "400px", flex: "none", gap: "14px", padding: "32px", borderRadius: c.radius, borderWidth: "1px", borderColor: c.line, background: c.card }, [
    k.logo(40),
    k.t(b.hero.headline, 34, c.ink, { fontWeight: "800", letterSpacing: "-0.02em" }),
    k.input("handle", "Email", 15, 46),
    k.input("password", "Password", 15, 46),
    k.btn(L.signIn, { w: "100%", h: 46, size: 15 }, { go: "home" }),
    A(k.t(L.join, 14, c.accent, { fontWeight: "700" }), { go: "explore" }),
  ]);
  const login = k.screenBar("login", [n("Row", "Login body", { width: "900px", marginLeft: "auto", marginRight: "auto", padding: "60px 0px", gap: "40px", alignItems: "flex-start", justifyContent: "center" }, [panel, artTags])]);

  const screens: ForgeNode[] = [
    shell("home", home),
    shell("explore", explore),
    shell("post", post),
    shell("profile", profile),
    login,
  ];
  return page(b.name, c.bg, "column", [n("Stack", "Screens", { flex: "1", width: "100%" }, screens)], k.font, "home");
}

/* ------------------------------------------------------------------ entry */

export function socialSite(b: SocialBrand, strip = false): ForgeNode {
  const k = makeCtx(b, strip);
  const root = b.layout === "photo" ? photoLayout(k) : (b.layout === "forum" || b.layout === "topics") ? forumLayout(k) : b.layout === "professional" ? proLayout(k) : b.layout === "blog" ? blogLayout(k) : feedLayout(k);
  root.props.init = "nav=home;tab=0;ptab=0;etab=0;ctab=0;ntab=0";
  root.props.template = "social:" + b.id;
  return root;
}

export default socialSite;

/** Registry wiring: families expose build(b). */
export const build = socialSite;
