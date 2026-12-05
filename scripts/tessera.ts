/**
 * Tessera — sample multi-page site composed from the SDEX template library.
 * Parts used from the library: topbar, pill, lnk, field, plansRow, tableRows, stat, tile, grad,
 * screen/page helpers (kit2), and the pricing/login section patterns from composer.ts.
 * Pages SDEX has no part for (docs, changelog, 404) are composed from the same primitives and
 * marked in the report as gaps.
 */
import type { ForgeNode } from "../src/lib/ast/types";
import { n, wt, A, ic, page, screen, topbar, pill, lnk, field, plansRow, tableRows, stat, grad, tile } from "../src/lib/ast/templates/kit2";

const DISPLAY = "'Instrument Sans', system-ui, sans-serif";
const BODY = "Inter, system-ui, sans-serif";
const MONO = "'Space Mono', ui-monospace, monospace";

const T = {
  bg: "var(--bg)", panel: "var(--panel)", card: "var(--card)",
  ink: "var(--ink)", mute: "var(--ink-2)", faint: "var(--ink-3)", line: "var(--line)",
  accent: "var(--accent)", accent2: "var(--accent)", accentInk: "var(--accent-ink)",
};
const ALL = "landing|pricing|docs|changelog|login|signup|notfound";

const logo = (size = 20) => n("Row", "Logo", { gap: "10px", alignItems: "center" }, [
  n("Box", "Mark", { width: "26px", height: "26px", borderRadius: "8px", background: grad(T.accent, T.accent2, 140) }),
  wt("Tessera", size, T.ink, { fontFamily: DISPLAY, fontWeight: "600", letterSpacing: "-0.03em" }),
]);

const nav = (view = ALL) => A(topbar({
  logo: logo(),
  links: [["Product", "landing"], ["Pricing", "pricing"], ["Docs", "docs"], ["Changelog", "changelog"]],
  right: [lnk("Sign in", "login", T.mute, 14), pill("Start free", "signup", T.accent, "#ffffff", { h: 38, size: 13.5, radius: "10px", weight: "600", px: "16px" })],
  bg: T.bg, ink: T.mute, line: T.line, h: 64, px: "48px", gap: "32px",
}), { view });

const footer = (view = ALL) => A(n("Stack", "Footer", { width: "100%", padding: "64px 48px 40px", gap: "48px", borderTopWidth: "1px", borderColor: T.line, background: T.bg }, [
  n("Row", "Top", { width: "100%", maxWidth: "1160px", marginLeft: "auto", marginRight: "auto", justifyContent: "space-between", alignItems: "flex-start", gap: "48px" }, [
    n("Stack", "Brand", { width: "300px", gap: "12px" }, [logo(19), wt("The AI teammate for software teams. Reads the repo, reviews the diff, writes the spec.", 13.5, T.mute, { lineHeight: "1.6" })]),
    ...([
      ["Product", [["Overview", "landing"], ["Pricing", "pricing"], ["Changelog", "changelog"]]],
      ["Developers", [["Docs", "docs"], ["API reference", "docs"], ["Status", "changelog"]]],
      ["Company", [["About", "landing"], ["Careers", "landing"], ["Contact", "landing"]]],
    ] as [string, [string, string][]][]).map(([h, links]) => n("Stack", h, { gap: "10px" }, [wt(h, 12, T.faint, { fontFamily: MONO, textTransform: "uppercase", letterSpacing: "0.08em" }), ...links.map(([l, g]) => lnk(l, g, T.mute, 13.5, { lineHeight: "1.5" }))])),
  ]),
  n("Row", "Bottom", { width: "100%", maxWidth: "1160px", marginLeft: "auto", marginRight: "auto", justifyContent: "space-between", alignItems: "center", paddingTop: "24px", borderTopWidth: "1px", borderColor: T.line }, [
    wt("© 2026 Tessera Labs, Inc.", 12.5, T.faint),
    n("Row", "Legal", { gap: "20px" }, [lnk("Privacy", "landing", T.faint, 12.5), lnk("Terms", "landing", T.faint, 12.5), lnk("Security", "landing", T.faint, 12.5)]),
  ]),
]), { view });

const section = (name: string, kids: ForgeNode[], extra: Record<string, string> = {}) =>
  n("Stack", name, { width: "100%", padding: "80px 48px", alignItems: "center", ...extra }, [
    n("Stack", "Inner", { width: "100%", maxWidth: "1160px", gap: "28px" }, kids),
  ]);

const eyebrow = (label: string) => n("Row", "Eyebrow", { gap: "8px", flex: "none", width: "auto", alignItems: "center", paddingX: "12px", paddingY: "6px", borderRadius: "999px", borderWidth: "1px", borderColor: T.line, background: T.panel }, [
  n("Box", "dot", { width: "6px", height: "6px", borderRadius: "3px", background: T.accent2 }),
  wt(label, 11.5, T.mute, { fontFamily: MONO, letterSpacing: "0.06em", textTransform: "uppercase" }),
]);

/* ---------------------------------------------------------------- product shot */
const shot = () => n("Stack", "Product shot", { width: "100%", maxWidth: "1120px", borderRadius: "18px", borderWidth: "1px", borderColor: T.line, background: T.panel, overflow: "hidden", boxShadow: "0 40px 120px rgba(0,0,0,0.45)" }, [
  n("Row", "Chrome", { width: "100%", height: "38px", alignItems: "center", gap: "6px", paddingX: "14px", borderBottomWidth: "1px", borderColor: T.line, background: T.card }, [
    ...[T.faint, T.faint, T.faint].map((c, i) => n("Box", "dot" + i, { width: "8px", height: "8px", borderRadius: "4px", background: c, opacity: "0.6" })),
    n("Row", "url", { marginLeft: "12px", height: "22px", paddingX: "12px", borderRadius: "6px", background: T.bg, alignItems: "center" }, [wt("app.tessera.dev/review", 10.5, T.faint, { fontFamily: MONO })]),
  ]),
  n("Row", "App", { width: "100%", alignItems: "stretch", minHeight: "468px" }, [
    n("Stack", "Sidebar", { width: "196px", flex: "none", padding: "16px 12px", gap: "6px", borderRightWidth: "1px", borderColor: T.line }, [
      n("Row", "ws", { gap: "8px", alignItems: "center", paddingX: "8px", paddingBottom: "12px" }, [n("Box", "m", { width: "18px", height: "18px", borderRadius: "5px", background: grad(T.accent, T.accent2) }), wt("acme/core", 12, T.ink, { fontWeight: "600" })]),
      ...["Reviews", "Chat", "Specs", "Insights", "Settings"].map((l, i) => n("Row", l, { gap: "8px", alignItems: "center", height: "30px", paddingX: "8px", borderRadius: "7px", background: i === 0 ? T.card : "transparent" }, [ic(["git-branch", "message", "file", "chart", "settings"][i], 13, i === 0 ? T.ink : T.faint), wt(l, 12, i === 0 ? T.ink : T.mute)])),
    ]),
    n("Stack", "Thread", { flex: "1", padding: "18px 20px", gap: "14px" }, [
      n("Row", "head", { justifyContent: "space-between", alignItems: "center" }, [wt("PR #2481 · auth: rotate session keys", 12.5, T.ink, { fontWeight: "600" }), n("Row", "badge", { paddingX: "8px", height: "20px", borderRadius: "999px", background: T.card, alignItems: "center" }, [wt("reviewing", 10, T.accent2, { fontFamily: MONO })])]),
      n("Stack", "msg", { gap: "6px", padding: "12px 14px", borderRadius: "10px", background: T.card, borderWidth: "1px", borderColor: T.line }, [
        n("Row", "who", { gap: "8px", alignItems: "center" }, [n("Box", "av", { width: "16px", height: "16px", borderRadius: "8px", background: grad(T.accent2, T.accent) }), wt("Tessera", 11.5, T.ink, { fontWeight: "600" }), wt("2 findings", 10.5, T.faint, { fontFamily: MONO })]),
        wt("Key rotation writes the new secret before the old one is revoked, so a request that lands between the two writes authenticates with a key that is already gone.", 12, T.mute, { lineHeight: "1.6" }),
      ]),
      n("Stack", "code", { gap: "4px", padding: "12px 14px", borderRadius: "10px", background: T.bg, borderWidth: "1px", borderColor: T.line }, [
        wt("src/auth/rotate.ts", 10, T.faint, { fontFamily: MONO }),
        wt("- await revoke(oldKey)", 11, "#f0879b", { fontFamily: MONO }),
        wt("+ await revoke(oldKey)", 11, "#7ee2b8", { fontFamily: MONO }),
        wt("+ await write(newKey)", 11, "#7ee2b8", { fontFamily: MONO }),
      ]),
    ]),
    n("Stack", "Panel", { width: "236px", flex: "none", padding: "16px", gap: "12px", borderLeftWidth: "1px", borderColor: T.line }, [
      wt("Checks", 11, T.faint, { fontFamily: MONO, textTransform: "uppercase", letterSpacing: "0.08em" }),
      ...["Tests 214 passed", "Types clean", "Lint clean", "Coverage 91%"].map((l) => n("Row", l, { gap: "8px", alignItems: "center" }, [ic("check", 12, T.accent2), wt(l, 11.5, T.mute)])),
      n("Box", "sep", { height: "1px", background: T.line, marginTop: "6px" }),
      wt("Latency", 11, T.faint, { fontFamily: MONO, textTransform: "uppercase", letterSpacing: "0.08em" }),
      n("Row", "bars", { gap: "4px", alignItems: "flex-end", height: "46px" }, [18, 26, 22, 34, 30, 40, 28, 36].map((h, i) => n("Box", "b" + i, { width: "12px", height: `${h}px`, borderRadius: "3px", background: i === 5 ? T.accent : T.line }))),
    ]),
  ]),
]);

/* ---------------------------------------------------------------- landing */
const landing = () => screen("landing", { alignItems: "center", gap: "0px" }, [
  section("Hero", [
    n("Stack", "Copy", { alignItems: "center", gap: "22px", paddingTop: "48px", paddingBottom: "4px" }, [
      eyebrow("Tessera 2.0 · agentic code review"),
      wt("Ship faster with a teammate that read the whole repo.", 68, T.ink, { fontFamily: DISPLAY, fontWeight: "600", letterSpacing: "-0.04em", lineHeight: "1.02", textAlign: "center", width: "900px" }),
      wt("Tessera reviews every pull request against your codebase, answers questions with citations to the exact file, and writes the spec before the ticket exists.", 17.5, T.mute, { lineHeight: "1.6", textAlign: "center", width: "660px" }),
      n("Row", "CTAs", { gap: "12px", paddingTop: "6px" }, [
        pill("Start free", "signup", T.accent, "#ffffff", { h: 48, size: 15, radius: "12px", weight: "600", px: "24px" }),
        pill("Read the docs", "docs", "transparent", T.ink, { h: 48, size: 15, radius: "12px", line: T.line, px: "22px" }),
      ]),
      wt("Free for 14 days · No card · SOC 2 Type II", 12, T.faint, { fontFamily: MONO }),
    ]),
    shot(),
  ], { paddingTop: "0px", paddingBottom: "64px" }),
  section("Logos", [
    wt("TRUSTED BY ENGINEERING TEAMS AT", 11, T.faint, { fontFamily: MONO, letterSpacing: "0.12em", textAlign: "center" }),
    n("Row", "Row", { justifyContent: "space-between", alignItems: "center", width: "100%", paddingTop: "10px" }, [
      ["NORTHWIND", DISPLAY, "700", "0.02em", 17, "uppercase"],
      ["keel", DISPLAY, "500", "-0.02em", 21, "none"],
      ["ARCLINE", MONO, "700", "0.14em", 13, "uppercase"],
      ["Polyfold", BODY, "600", "-0.01em", 19, "none"],
      ["MERIDIAN", DISPLAY, "400", "0.22em", 13.5, "uppercase"],
      ["Vanta", DISPLAY, "600", "0.04em", 19, "none"],
    ].map(([b, f, w, ls, size, tt]) => n("Row", "mark " + b, { gap: "7px", alignItems: "center" }, [
      n("Box", "glyph", { width: "9px", height: "9px", borderRadius: "2px", background: T.mute, opacity: "0.55" }),
      wt(String(b), Number(size), T.mute, { fontFamily: String(f), fontWeight: String(w), letterSpacing: String(ls), textTransform: String(tt), opacity: "0.78" }),
    ]))),
  ], { paddingTop: "0px", paddingBottom: "56px" }),
  section("Features", [
    n("Stack", "Head", { gap: "12px", maxWidth: "620px", alignItems: "flex-start" }, [
      eyebrow("Why teams switch"),
      wt("Context, not autocomplete.", 40, T.ink, { fontFamily: DISPLAY, fontWeight: "600", letterSpacing: "-0.03em" }),
      wt("Most assistants see one file. Tessera indexes the repository, the history and the discussions, then works from all of it.", 15.5, T.mute, { lineHeight: "1.6" }),
    ]),
    n("Row", "Cards", { gap: "18px", alignItems: "stretch", width: "100%" }, [
      ["git-branch", "Reviews the diff", "Every pull request gets a review that cites the function, the caller and the test that will break."],
      ["terminal", "Answers from the repo", "Ask where a flag is read. Get the file, the line and the commit that introduced it."],
      ["shield", "Runs in your VPC", "Self-hosted runners, no code leaves your network, and every action is logged."],
    ].map(([icon, title, body]) => n("Stack", title, { flex: "1", padding: "26px 24px", gap: "12px", borderRadius: "16px", borderWidth: "1px", borderColor: T.line, background: T.card }, [
      n("Box", "iconwrap", { width: "36px", height: "36px", borderRadius: "10px", background: T.panel, borderWidth: "1px", borderColor: T.line, alignItems: "center", justifyContent: "center", display: "flex" }, [ic(icon, 17, T.accent2)]),
      wt(title, 17, T.ink, { fontFamily: DISPLAY, fontWeight: "600", letterSpacing: "-0.01em" }),
      wt(body, 13.5, T.mute, { lineHeight: "1.65" }),
    ]))),
  ]),
  section("Steps", [
    n("Row", "Head", { justifyContent: "space-between", alignItems: "flex-end", width: "100%" }, [
      n("Stack", "l", { gap: "10px", maxWidth: "520px", alignItems: "flex-start" }, [eyebrow("How it works"), wt("Live in an afternoon.", 40, T.ink, { fontFamily: DISPLAY, fontWeight: "600", letterSpacing: "-0.03em" })]),
      lnk("Read the quickstart →", "docs", T.accent2, 14),
    ]),
    n("Row", "Steps", { gap: "18px", alignItems: "stretch", width: "100%" }, [
      ["01", "Connect the repo", "Install the GitHub app and pick the repositories. Indexing takes about four minutes."],
      ["02", "Set the rules", "Choose what to review: security, tests, migrations, or your own checklist in markdown."],
      ["03", "Review as usual", "Tessera comments on the pull request with findings, fixes and the reasoning."],
    ].map(([num, title, body]) => n("Stack", title, { flex: "1", padding: "26px 24px", gap: "10px", borderRadius: "16px", borderWidth: "1px", borderColor: T.line, background: T.panel }, [
      wt(num, 12, T.accent2, { fontFamily: MONO, letterSpacing: "0.08em" }),
      wt(title, 17, T.ink, { fontFamily: DISPLAY, fontWeight: "600" }),
      wt(body, 13.5, T.mute, { lineHeight: "1.65" }),
    ]))),
  ]),
  section("Metrics", [
    n("Row", "Row", { gap: "18px", width: "100%" }, [
      stat("Review time", "3.4× faster", "median across 1,200 repos", { ink: T.ink, mute: T.mute, line: T.line, bg: T.bg, card: T.card, accent: T.accent, accentFg: T.accentInk }),
      stat("Escaped defects", "−41%", "first six months", { ink: T.ink, mute: T.mute, line: T.line, bg: T.bg, card: T.card, accent: T.accent, accentFg: T.accentInk }),
      stat("Questions answered", "92%", "without opening an editor", { ink: T.ink, mute: T.mute, line: T.line, bg: T.bg, card: T.card, accent: T.accent, accentFg: T.accentInk }),
      stat("Setup", "4 min", "from install to first review", { ink: T.ink, mute: T.mute, line: T.line, bg: T.bg, card: T.card, accent: T.accent, accentFg: T.accentInk }),
    ]),
  ]),
  section("Testimonials", [
    n("Row", "Row", { gap: "18px", alignItems: "stretch", width: "100%" }, [
      ["It found a race in our migration runner on the first day. Two of us had read that file the week before and missed it.", "Sara Lindqvist", "Staff engineer, Keel"],
      ["We stopped paging the on-call for context. Ask Tessera where the flag is read and you get the file, the line and the PR.", "Marcus Oyelaran", "Platform lead, Arcline"],
    ].map(([quote, name, role]) => n("Stack", "Quote", { flex: "1", padding: "28px 26px", gap: "18px", borderRadius: "16px", borderWidth: "1px", borderColor: T.line, background: T.card }, [
      wt("“" + quote + "”", 16, T.ink, { lineHeight: "1.6", letterSpacing: "-0.01em" }),
      n("Row", "who", { gap: "10px", alignItems: "center" }, [
        n("Box", "mono", { width: "34px", height: "34px", borderRadius: "9px", borderWidth: "1px", borderColor: T.line, background: T.panel, alignItems: "center", justifyContent: "center", display: "flex" }, [
          wt(role.split(", ").pop()!.slice(0, 2).toUpperCase(), 11.5, T.ink, { fontFamily: MONO, letterSpacing: "0.04em" }),
        ]),
        n("Stack", "nm", { gap: "1px" }, [wt(name, 12.5, T.ink, { fontWeight: "600" }), wt(role, 11.5, T.faint)]),
      ]),
    ]))),
  ]),
  section("CTA", [
    n("Stack", "Band", { width: "100%", padding: "56px 48px", gap: "18px", borderRadius: "22px", borderWidth: "1px", borderColor: T.line, background: T.panel, alignItems: "center" }, [
      wt("Give the team a reviewer that never sleeps.", 38, T.ink, { fontFamily: DISPLAY, fontWeight: "600", letterSpacing: "-0.03em", textAlign: "center", width: "700px" }),
      wt("Start free, connect one repository, and read the first review today.", 15, T.mute, { textAlign: "center" }),
      n("Row", "btns", { gap: "12px", paddingTop: "6px" }, [pill("Start free", "signup", T.accent, "#ffffff", { h: 46, size: 14.5, radius: "12px", weight: "600", px: "22px" }), pill("Talk to us", "pricing", "transparent", T.ink, { h: 46, size: 14.5, radius: "12px", line: T.line })]),
    ]),
  ]),
]);

/* ---------------------------------------------------------------- pricing */
const plans = [
  { name: "Free", price: "$0", per: "/month", blurb: "For one repository and one person.", feats: ["1 repository", "50 reviews a month", "Community support"], cta: "Start free" },
  { name: "Team", price: "$49", per: "/seat/month", blurb: "For teams shipping every day.", feats: ["Unlimited repositories", "Unlimited reviews", "Custom review rules", "SSO"], cta: "Start 14-day trial", hot: true },
  { name: "Enterprise", price: "Custom", per: "", blurb: "For regulated engineering orgs.", feats: ["Self-hosted runners", "Audit log export", "Dedicated support", "Security review"], cta: "Contact sales" },
];
const pricing = () => screen("pricing", { alignItems: "center", paddingTop: "72px", paddingBottom: "0px" }, [
  section("Head", [
    n("Stack", "h", { alignItems: "center", gap: "16px" }, [
      eyebrow("Pricing"),
      wt("Priced per seat. Cancel any month.", 48, T.ink, { fontFamily: DISPLAY, fontWeight: "600", letterSpacing: "-0.035em", textAlign: "center" }),
      wt("Every plan includes the full reviewer, the repo index and the API.", 15.5, T.mute, { textAlign: "center" }),
    ]),
    plansRow(plans, { ink: T.ink, mute: T.mute, line: T.line, bg: T.bg, card: T.card, accent: T.accent, accentFg: "#fff" }, "signup", "16px"),
  ], { paddingTop: "0px", paddingBottom: "56px" }),
  section("Compare", [
    wt("What is in each plan", 28, T.ink, { fontFamily: DISPLAY, fontWeight: "600", letterSpacing: "-0.02em" }),
    tableRows(["", "Free", "Team", "Enterprise"], [
      ["Repositories", "1", "Unlimited", "Unlimited"],
      ["Reviews / month", "50", "Unlimited", "Unlimited"],
      ["Custom rules", "—", "Yes", "Yes"],
      ["SSO / SCIM", "—", "SSO", "SSO + SCIM"],
      ["Self-hosted", "—", "—", "Yes"],
      ["Support", "Community", "Email", "Dedicated"],
    ], ["34%", "22%", "22%", "22%"], { ink: T.ink, mute: T.mute, line: T.line, bg: T.bg, card: T.card, accent: T.accent, accentFg: "#fff" }),
  ], { paddingTop: "0px" }),
  section("FAQ", [
    wt("Questions", 28, T.ink, { fontFamily: DISPLAY, fontWeight: "600", letterSpacing: "-0.02em" }),
    n("Stack", "list", { gap: "0px", width: "100%", borderTopWidth: "1px", borderColor: T.line }, [
      ["Does my code leave our network?", "No. The index and the review run in your VPC when self-hosted; the hosted plan stores the index encrypted and never trains on it."],
      ["How long does setup take?", "About four minutes for the first repository. Larger monorepos take longer to index but review as soon as the first pass finishes."],
      ["Can we write our own review rules?", "Yes. Rules are markdown checklists with optional code patterns; they apply per repository or per team."],
      ["What happens after the trial?", "The workspace drops to Free. Nothing is deleted and you can upgrade at any time."],
    ].map(([q, a]) => n("Stack", q, { gap: "6px", paddingY: "22px", borderBottomWidth: "1px", borderColor: T.line }, [wt(q, 16, T.ink, { fontWeight: "600" }), wt(a, 14, T.mute, { lineHeight: "1.65", maxWidth: "760px" })]))),
  ], { paddingTop: "0px" }),
  section("CTA", [n("Stack", "Band", { width: "100%", padding: "48px", gap: "16px", borderRadius: "22px", borderWidth: "1px", borderColor: T.line, background: T.panel, alignItems: "center" }, [
    wt("Try the whole thing for 14 days.", 32, T.ink, { fontFamily: DISPLAY, fontWeight: "600", letterSpacing: "-0.03em" }),
    pill("Start free", "signup", T.accent, "#ffffff", { h: 46, size: 14.5, radius: "12px", weight: "600", px: "22px" }),
  ])]),
]);

/* ---------------------------------------------------------------- docs */
const docsNav = ["Getting started", "Install the app", "Review rules", "Repo index", "API reference", "Webhooks", "Self-hosting", "Changelog"];
const docs = () => screen("docs", { alignItems: "center", paddingTop: "56px" }, [
  n("Row", "Body", { width: "100%", maxWidth: "1160px", gap: "48px", alignItems: "flex-start", padding: "0px 48px 96px" }, [
    n("Stack", "Sidebar", { width: "220px", flex: "none", gap: "4px" }, [
      wt("Documentation", 11, T.faint, { fontFamily: MONO, textTransform: "uppercase", letterSpacing: "0.1em", paddingBottom: "10px" }),
      ...docsNav.map((l, i) => A(n("Row", l, { height: "30px", paddingX: "10px", borderRadius: "7px", background: i === 0 ? T.card : "transparent", alignItems: "center" }, [wt(l, 13, i === 0 ? T.ink : T.mute)]), { go: i === docsNav.length - 1 ? "changelog" : "docs" })),
    ]),
    n("Stack", "Article", { flex: "1", gap: "18px", maxWidth: "720px" }, [
      wt("Docs / Getting started", 11.5, T.faint, { fontFamily: MONO }),
      wt("Connect your first repository", 38, T.ink, { fontFamily: DISPLAY, fontWeight: "600", letterSpacing: "-0.03em" }),
      wt("Tessera installs as a GitHub app. It reads the repository you pick, builds an index, and starts reviewing pull requests.", 15.5, T.mute, { lineHeight: "1.7" }),
      n("Stack", "callout", { padding: "16px 18px", gap: "6px", borderRadius: "12px", borderWidth: "1px", borderColor: T.line, background: T.panel }, [
        wt("Before you start", 13, T.ink, { fontWeight: "600" }),
        wt("You need admin rights on the repository and a Tessera workspace. Both are free on the Starter plan.", 13.5, T.mute, { lineHeight: "1.6" }),
      ]),
      wt("1. Install the app", 20, T.ink, { fontFamily: DISPLAY, fontWeight: "600", paddingTop: "10px" }),
      wt("Open Settings → Integrations in your workspace and choose GitHub. Pick the repositories to index.", 15, T.mute, { lineHeight: "1.7" }),
      n("Stack", "code", { padding: "18px 20px", gap: "6px", borderRadius: "12px", borderWidth: "1px", borderColor: T.line, background: T.panel }, [
        wt("# install the CLI and connect", 11.5, T.faint, { fontFamily: MONO }),
        wt("npm i -g tessera", 12.5, T.ink, { fontFamily: MONO }),
        wt("tessera connect --repo acme/core", 12.5, T.ink, { fontFamily: MONO }),
      ]),
      wt("2. Set review rules", 20, T.ink, { fontFamily: DISPLAY, fontWeight: "600", paddingTop: "10px" }),
      wt("Rules live in .tessera/rules.md at the root of the repository. Each heading is a check Tessera applies to the diff.", 15, T.mute, { lineHeight: "1.7" }),
      n("Stack", "code", { padding: "18px 20px", gap: "6px", borderRadius: "12px", borderWidth: "1px", borderColor: T.line, background: T.panel }, [
        wt("## Security", 12.5, T.ink, { fontFamily: MONO }),
        wt("- Never log a secret, token or password.", 12.5, T.mute, { fontFamily: MONO }),
        wt("- Fail closed when a permission check errors.", 12.5, T.mute, { fontFamily: MONO }),
      ]),
      wt("3. Open a pull request", 20, T.ink, { fontFamily: DISPLAY, fontWeight: "600", paddingTop: "10px" }),
      wt("The first review lands within a minute. Findings cite the file and the line, and every suggestion can be applied from the pull request.", 15, T.mute, { lineHeight: "1.7" }),
      n("Row", "next", { justifyContent: "space-between", alignItems: "center", width: "100%", paddingTop: "26px", marginTop: "10px", borderTopWidth: "1px", borderColor: T.line }, [
        lnk("← Review rules", "docs", T.mute, 13.5),
        lnk("API reference →", "docs", T.accent2, 13.5),
      ]),
    ]),
  ]),
]);

/* ---------------------------------------------------------------- changelog */
const releases: [string, string, string, string[]][] = [
  ["2.4", "Nov 26, 2026", "Review rules per team", ["Rules can be scoped to a team instead of a repository.", "Findings now carry a confidence score.", "The GitHub check run reports a summary count."]],
  ["2.3", "Nov 12, 2026", "Faster index for monorepos", ["Incremental indexing cuts a 400k-file repo to under two minutes.", "Index status is visible in the sidebar.", "Self-hosted runners pick up new builds automatically."]],
  ["2.2", "Oct 29, 2026", "Spec drafts", ["Tessera can draft a spec from an issue and a diff.", "Drafts open as a pull request against docs/.", "Markdown export from the editor."]],
];
const changelog = () => screen("changelog", { alignItems: "center", paddingTop: "72px" }, [
  section("Head", [
    n("Stack", "lh", { gap: "14px", alignItems: "flex-start" }, [
    eyebrow("Changelog"),
    wt("What shipped, and when.", 48, T.ink, { fontFamily: DISPLAY, fontWeight: "600", letterSpacing: "-0.035em" }),
    wt("Every change to the reviewer, the index and the API. Subscribe by RSS or in the app.", 15.5, T.mute),
    ]),
  ], { paddingBottom: "40px" }),
  n("Stack", "Entries", { width: "100%", maxWidth: "820px", padding: "0px 48px 96px", gap: "0px" }, releases.map(([v, date, title, bullets]) =>
    n("Row", "Entry", { gap: "28px", alignItems: "flex-start", paddingY: "28px", borderTopWidth: "1px", borderColor: T.line, width: "100%" }, [
      n("Stack", "meta", { width: "140px", flex: "none", gap: "4px" }, [wt("v" + v, 13, T.ink, { fontFamily: MONO }), wt(date, 12, T.faint, { fontFamily: MONO })]),
      n("Stack", "body", { flex: "1", gap: "10px" }, [
        wt(title, 20, T.ink, { fontFamily: DISPLAY, fontWeight: "600", letterSpacing: "-0.01em" }),
        ...bullets.map((b) => n("Row", b, { gap: "10px", alignItems: "flex-start" }, [wt("—", 13, T.faint), wt(b, 14, T.mute, { lineHeight: "1.6" })])),
      ]),
    ]))),
]);

/* ---------------------------------------------------------------- auth */
const authSide = (title: string, body: string) => n("Stack", "Side", { width: "460px", flex: "none", padding: "48px", gap: "22px", justifyContent: "center", background: T.panel, borderLeftWidth: "1px", borderColor: T.line }, [
  eyebrow("Trusted by 1,200 teams"),
  wt(title, 30, T.ink, { fontFamily: DISPLAY, fontWeight: "600", letterSpacing: "-0.03em", lineHeight: "1.15" }),
  wt(body, 14.5, T.mute, { lineHeight: "1.7" }),
  n("Stack", "pts", { gap: "10px", paddingTop: "6px" }, ["Reviews every pull request", "Answers with file and line", "Runs in your VPC"].map((p) => n("Row", p, { gap: "10px", alignItems: "center" }, [ic("check-circle", 14, T.accent2), wt(p, 13.5, T.mute)]))),
]);

const authForm = (view: string, title: string, sub: string, fields: [string, string, string][], cta: string, go: string, alt: string, altGo: string) =>
  screen(view, { alignItems: "center", paddingTop: "0px" }, [
    n("Row", "Split", { width: "100%", minHeight: "640px", alignItems: "stretch" }, [
      n("Stack", "Form", { flex: "1", padding: "48px", gap: "18px", justifyContent: "center", alignItems: "center" }, [
        n("Stack", "inner", { width: "380px", gap: "16px" }, [
          logo(19),
          wt(title, 30, T.ink, { fontFamily: DISPLAY, fontWeight: "600", letterSpacing: "-0.03em", paddingTop: "10px" }),
          wt(sub, 14, T.mute, { lineHeight: "1.6" }),
          ...fields.map(([ph, feed, type]) => field(feed, ph, "100%", 46, 14, T.ink, T.line, T.bg, "10px")),
          A(n("Row", "btn", { height: "46px", borderRadius: "10px", background: T.accent, alignItems: "center", justifyContent: "center", width: "100%" }, [wt(cta, 14.5, "#ffffff", { fontWeight: "600" })]), { go }),
          n("Row", "or", { gap: "10px", alignItems: "center", width: "100%" }, [n("Box", "l", { flex: "1", height: "1px", background: T.line }), wt("or", 11.5, T.faint), n("Box", "r", { flex: "1", height: "1px", background: T.line })]),
          A(n("Row", "sso", { height: "46px", borderRadius: "10px", borderWidth: "1px", borderColor: T.line, alignItems: "center", justifyContent: "center", width: "100%" }, [wt("Continue with SSO", 14, T.ink)]), { go }),
          n("Row", "alt", { gap: "6px", justifyContent: "center", paddingTop: "6px" }, [wt(alt, 13, T.faint), lnk(altGo === "signup" ? "Create an account" : "Sign in", altGo, T.accent2, 13)]),
        ]),
      ]),
      authSide("Every pull request gets a second reader.", "Tessera reviews against your codebase, not a generic style guide. Findings cite the file, the line and the test that will break."),
    ]),
  ]);

/* ---------------------------------------------------------------- 404 */
const notfound = () => screen("notfound", { alignItems: "center", justifyContent: "center", minHeight: "620px" }, [
  n("Stack", "Wrap", { alignItems: "center", gap: "18px", padding: "96px 48px" }, [
    wt("404", 120, T.ink, { fontFamily: DISPLAY, fontWeight: "600", letterSpacing: "-0.06em", lineHeight: "1" }),
    wt("This page moved, or never existed.", 22, T.ink, { fontFamily: DISPLAY, fontWeight: "500", letterSpacing: "-0.01em" }),
    wt("Check the address, or start from the product page.", 14.5, T.mute),
    n("Row", "btns", { gap: "12px", paddingTop: "8px" }, [pill("Back to product", "landing", T.accent, "#ffffff", { h: 44, size: 14, radius: "10px", weight: "600", px: "20px" }), pill("Read the docs", "docs", "transparent", T.ink, { h: 44, size: 14, radius: "10px", line: T.line })]),
  ]),
]);

export function buildTessera(): ForgeNode {
  const root = page("Tessera", T.bg, "column", [
    nav(), landing(), pricing(), docs(), changelog(),
    authForm("login", "Welcome back", "Sign in to your workspace to see the latest reviews.", [["you@company.com", "login-email", "email"], ["Password", "login-pass", "password"]], "Sign in", "landing", "New to Tessera?", "signup"),
    authForm("signup", "Start free", "14 days of the full reviewer. No card, no sales call.", [["you@company.com", "signup-email", "email"], ["Workspace name", "signup-ws", "text"], ["Password", "signup-pass", "password"]], "Create workspace", "landing", "Already have an account?", "login"),
    notfound(), footer(),
  ], BODY, "landing");
  return root;
}
