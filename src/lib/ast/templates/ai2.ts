import type { ForgeNode } from "../types";
import { emo, n, wt, A, chatInput, SANS, SERIF, MONO, AUTO, P, pill, lnk, screen, page, topbar, sideItem, field, stat, tableRows, plansRow, grad, tile } from "./kit2";

/* ------------------------------------------------------------ OpenAI Platform */
export function openaiPlatform(): ForgeNode {
  const p: P = { ink: "#0d0d0d", mute: "#6e6e80", line: "#e5e5e5", bg: "#fff", card: "#fff", accent: "#10a37f", accentFg: "#fff" };
  const nav = (l: string, g: string, i: string, act: string) => sideItem(l, g, p.ink, g === act, "#f0f0f0", { icon: i });
  const side = (act: string) => n("Stack", "Sidebar", { width: "220px", flex: "none", minHeight: "100%", padding: "14px 10px", gap: "2px", borderRightWidth: "1px", borderColor: p.line, background: "#fafafa" }, [
    n("Row", "Org", { gap: "8px", padding: "4px 8px 14px", alignItems: "center" }, [wt("⬡", 20, p.ink), wt("OpenAI", 16, p.ink, { fontWeight: "600" }), wt("Personal", 12, p.mute, { marginLeft: "auto" })]),
    nav("Playground", "playground", "play", act), nav("Dashboard", "dashboard", "bar-chart", act), nav("API keys", "keys", "key", act), nav("Usage", "dashboard", "activity", act), nav("Docs", "docs", "book", act), nav("Billing", "billing", "credit-card", act),
    n("Row", "foot", { marginTop: "auto", padding: "10px", gap: "8px", alignItems: "center" }, [tile("avatar", "26px", "26px", "#10a37f", "999px"), wt("Your account", 12.5, p.ink)]),
  ]);
  const head = (title: string, right: ForgeNode[] = []) => n("Row", "Header", { width: "100%", height: "52px", flex: "none", paddingX: "24px", alignItems: "center", gap: "12px", borderBottomWidth: "1px", borderColor: p.line }, [wt(title, 15, p.ink, { fontWeight: "600" }), ...right]);
  const box = (title: string, body: ForgeNode[], w: string, grow = false) => n("Stack", title, { width: w, ...(grow ? { flex: "1" } : {}), padding: "16px", gap: "8px", borderRadius: "10px", borderWidth: "1px", borderColor: p.line, background: "#fff" }, [wt(title, 12, p.mute, { fontWeight: "600", letterSpacing: "0.05em", textTransform: "uppercase" }), ...body]);
  const setting = (k: string, v: string) => n("Row", k, { justifyContent: "space-between", padding: "8px 0", borderBottomWidth: "1px", borderColor: "#f0f0f0" }, [wt(k, 13, p.ink), wt(v, 13, p.mute)]);
  const playground = A(n("Row", "Playground", { flex: "1", alignItems: "stretch" }, [
    n("Stack", "Prompt column", { width: "380px", flex: "none", padding: "20px", gap: "14px", borderRightWidth: "1px", borderColor: p.line }, [
      wt("Prompts", 12, p.mute, { fontWeight: "600", letterSpacing: "0.05em", textTransform: "uppercase" }),
      box("System instructions", [wt("You are a concise assistant for a developer tools company. Answer in plain language. Prefer short code samples.", 13.5, p.ink, { lineHeight: "1.5", height: "130px" })], "100%"),
      box("Tools", [wt("+ Functions", 13, p.ink), wt("+ File search", 13, p.ink), wt("+ Web search", 13, p.ink)], "100%"),
      box("Model", [setting("Model", "gpt-5"), setting("Reasoning effort", "medium"), setting("Verbosity", "medium")], "100%"),
    ]),
    n("Stack", "Chat panel", { flex: "1", padding: "20px 24px", gap: "14px", background: "#fff" }, [
      wt("Chat", 12, p.mute, { fontWeight: "600", letterSpacing: "0.05em", textTransform: "uppercase" }),
      A(n("Stack", "Messages", { flex: "1", gap: "6px", minHeight: "340px" }), { feed: "oai", bubbleBg: "#f4f4f4", bubbleFg: p.ink }),
      n("Row", "Input row", { height: "52px", paddingX: "14px", borderRadius: "10px", borderWidth: "1px", borderColor: "#d4d4d4", alignItems: "center", gap: "10px" }, [chatInput("oai", "Chat with your prompt...", 14, p.ink, "100%"), A(wt("Run", 13, "#fff", { height: "34px", lineHeight: "34px", paddingX: "16px", borderRadius: "8px", background: p.accent, fontWeight: "600" }), { sendFeed: "oai" })]),
    ]),
  ]), { view: "playground" });
  const dash = screen("dashboard", { padding: "26px 28px", gap: "18px" }, [
    wt("Dashboard", 26, p.ink, { fontWeight: "600" }),
    n("Row", "Stats", { gap: "14px" }, [stat("Total spend", "—", "This month", p), stat("Total tokens", "—", "This month", p), stat("Requests", "—", "This month", p)]),
    n("Row", "Charts", { gap: "14px", height: "200px" }, [box("Spend by day", [n("Row", "bars", { gap: "7px", alignItems: "flex-end", height: "130px" }, [40, 62, 35, 80, 55, 92, 48, 70, 60, 85, 50, 66].map((h, i) => tile("b" + i, "18px", h + "%", p.accent, "3px")))], "50%", true), box("Tokens by model", [setting("gpt-5", "7.9M"), setting("gpt-5-mini", "3.7M"), setting("text-embedding-3-large", "1.2M")], "50%", true)]),
  ]);
  const keys = screen("keys", { padding: "26px 28px", gap: "16px" }, [
    n("Row", "t", { justifyContent: "space-between", alignItems: "center" }, [wt("API keys", 26, p.ink, { fontWeight: "600" }), pill("+ Create new secret key", "keys", p.ink, "#fff", { h: 38, size: 13 })]),
    wt("Your secret API keys are listed below. Do not share them with anyone. Keys are shown once when created.", 13.5, p.mute),
    tableRows(["NAME", "KEY", "CREATED", "LAST USED"], [["Production", "sk-proj-...a9Qd", "Oct 14, 2026", "Today"], ["Staging", "sk-proj-...k2Lx", "Sep 02, 2026", "Nov 28, 2026"], ["Notebook", "sk-proj-...vT7m", "Jul 19, 2026", "Aug 03, 2026"]], ["20%", "30%", "25%", "25%"], p),
  ]);
  const docs = screen("docs", { padding: "26px 28px 26px 40px", gap: "12px", width: "780px" }, [
    wt("API reference", 26, p.ink, { fontWeight: "600" }), wt("Make your first request in a few lines of code.", 14.5, p.mute),
    n("Stack", "Code", { padding: "16px 18px", borderRadius: "10px", background: "#0d0d0d", gap: "2px" }, ["curl https://api.openai.com/v1/responses \\", "  -H \"Authorization: Bearer $OPENAI_API_KEY\" \\", "  -d '{\"model\": \"gpt-5\", \"input\": \"Hello\"}'"].map((l) => wt(l.replace(/ /g, "\u00a0"), 12.5, "#e6e6e6", { fontFamily: MONO, whiteSpace: "pre" }))),
    ...["Text generation", "Images and vision", "Audio and speech", "Embeddings", "Function calling", "Batch API"].map((l) => lnk(l, "docs", p.accent, 14.5, { padding: "10px 0" })),
  ]);
  const billing = screen("billing", { padding: "26px 28px", gap: "14px", width: "760px" }, [
    wt("Billing", 26, p.ink, { fontWeight: "600" }), wt("Display only. Nothing here takes payment.", 13, p.mute),
    n("Row", "Cards", { gap: "14px" }, [stat("Credit balance", "—", "Auto recharge off", p), stat("Usage limit", "—", "Monthly budget", p)]),
    tableRows(["INVOICE", "DATE", "AMOUNT", "STATUS"], [["INV-0192", "Nov 01, 2026", "—", "Paid"], ["INV-0178", "Oct 01, 2026", "—", "Paid"]], ["25%", "25%", "25%", "25%"], p),
  ]);
  return page("OpenAI Platform web template", "#fff", "column", [
    n("Row", "Shell", { width: "100%", alignItems: "stretch", minHeight: "100%" }, [side("playground"), n("Stack", "Content", { flex: "1" }, [head("Playground", [pill("Save", "playground", "#fff", p.ink, { h: 32, size: 12.5, line: p.line }), pill("Compare", "dashboard", "#fff", p.ink, { h: 32, size: 12.5, line: p.line }), pill("Get code", "docs", p.ink, "#fff", { h: 32, size: 12.5 })]), playground, dash, keys, docs, billing])]),
  ], SANS, "playground");
}

/* ------------------------------------------------------------ Anthropic Console */
export function anthropicConsole(): ForgeNode {
  const p: P = { ink: "#1f1e1d", mute: "#73726c", line: "#e6e3da", bg: "#faf9f5", card: "#fff", accent: "#d97757", accentFg: "#fff", font: SERIF };
  const nav = (l: string, g: string, act: string) => sideItem(l, g, p.ink, g === act, "#efece3", { size: 14 });
  const side = n("Stack", "Sidebar", { width: "232px", flex: "none", minHeight: "100%", padding: "18px 12px", gap: "2px", borderRightWidth: "1px", borderColor: p.line, background: "#f5f3ec" }, [
    wt("ANTHROPIC", 15, p.ink, { fontWeight: "600", letterSpacing: "0.12em", padding: "0 10px 4px" }), wt("Console", 13, p.mute, { padding: "0 10px 16px" }),
    nav("Workbench", "workbench", "workbench"), nav("Dashboard", "dashboard", "x"), nav("API keys", "keys", "x"), nav("Usage", "dashboard", "x"), nav("Cost", "dashboard", "x"), nav("Limits", "plans", "x"), nav("Billing", "plans", "x"), nav("Docs", "docs", "x"),
    n("Row", "Foot", { marginTop: "auto", padding: "10px", gap: "9px", alignItems: "center" }, [tile("a", "26px", "26px", "#c8c2b0", "999px"), wt("Your account", 13, p.ink)]),
  ]);
  const wb = A(n("Row", "Workbench", { flex: "1", alignItems: "stretch" }, [
    n("Stack", "Prompt", { flex: "1", padding: "24px 28px", gap: "14px", borderRightWidth: "1px", borderColor: p.line }, [
      n("Row", "t", { justifyContent: "space-between", alignItems: "center" }, [wt("Workbench", 24, p.ink, { fontFamily: SERIF }), n("Row", "r", { gap: "8px" }, [pill("Get code", "docs", "#fff", p.ink, { h: 34, size: 13, line: p.line, radius: "8px" }), pill("Save", "workbench", "#fff", p.ink, { h: 34, size: 13, line: p.line, radius: "8px" })])]),
      wt("System prompt", 13, p.mute, { fontWeight: "600" }),
      wt("You are a careful research assistant. Cite sources when you can and say plainly when you are unsure.", 14, p.ink, { padding: "14px 16px", borderRadius: "10px", borderWidth: "1px", borderColor: p.line, background: "#fff", height: "100px", lineHeight: "1.5" }),
      wt("Messages", 13, p.mute, { fontWeight: "600" }),
      A(n("Stack", "Messages", { gap: "8px", minHeight: "250px" }), { feed: "anth", bubbleBg: "#efece3", bubbleFg: p.ink }),
      n("Row", "Input", { height: "54px", paddingX: "14px", borderRadius: "12px", borderWidth: "1px", borderColor: "#d8d3c4", background: "#fff", alignItems: "center", gap: "10px" }, [chatInput("anth", "Write a user message...", 14.5, p.ink, "100%"), A(wt("Run", 13.5, "#fff", { height: "36px", lineHeight: "36px", paddingX: "18px", borderRadius: "8px", background: p.accent, fontWeight: "600" }), { sendFeed: "anth" })]),
    ]),
    n("Stack", "Settings", { width: "280px", flex: "none", padding: "24px 20px", gap: "10px", background: "#fcfbf8" }, [
      wt("Model", 12.5, p.mute, { fontWeight: "600" }), wt("claude-sonnet-4-5", 14, p.ink, { padding: "10px 12px", borderRadius: "8px", borderWidth: "1px", borderColor: p.line, background: "#fff" }),
      wt("Temperature", 12.5, p.mute, { fontWeight: "600", paddingTop: "10px" }), n("Row", "slider", { alignItems: "center", gap: "10px" }, [tile("track", "170px", "4px", "#d8d3c4", "2px", [tile("fill", "100%", "4px", p.accent, "2px")]), wt("1.0", 13, p.ink)]),
      wt("Max tokens to sample", 12.5, p.mute, { fontWeight: "600", paddingTop: "10px" }), wt("4096", 14, p.ink, { padding: "10px 12px", borderRadius: "8px", borderWidth: "1px", borderColor: p.line, background: "#fff" }),
      wt("Extended thinking", 12.5, p.mute, { fontWeight: "600", paddingTop: "10px" }), wt("Off", 14, p.ink, { padding: "10px 12px", borderRadius: "8px", borderWidth: "1px", borderColor: p.line, background: "#fff" }),
    ]),
  ]), { view: "workbench" });
  const dash = screen("dashboard", { padding: "28px 32px", gap: "18px" }, [
    wt("Usage", 26, p.ink, { fontFamily: SERIF }),
    n("Row", "s", { gap: "14px" }, [stat("Spend this month", "—", "Nov 1 to Nov 30", p), stat("Input tokens", "—", "Across 3 models", p), stat("Output tokens", "—", "Across 3 models", p)]),
    tableRows(["MODEL", "INPUT", "OUTPUT", "COST"], [["claude-sonnet-4-5", "11.4M", "2.1M", "—"], ["claude-haiku-4-5", "5.9M", "1.0M", "—"], ["claude-opus-4-1", "0.9M", "0.3M", "—"]], ["34%", "22%", "22%", "22%"], p),
  ]);
  const keys = screen("keys", { padding: "28px 32px", gap: "16px" }, [
    n("Row", "t", { justifyContent: "space-between", alignItems: "center" }, [wt("API keys", 26, p.ink, { fontFamily: SERIF }), pill("Create key", "keys", p.accent, "#fff", { h: 38, size: 13.5, radius: "8px" })]),
    tableRows(["NAME", "KEY", "WORKSPACE", "LAST USED"], [["prod-backend", "sk-ant-api03-...Hk9w", "Default", "Today"], ["evals", "sk-ant-api03-...2fQz", "Research", "Nov 26, 2026"], ["local-dev", "sk-ant-api03-...pL4n", "Default", "Nov 02, 2026"]], ["22%", "32%", "22%", "24%"], p),
  ]);
  const plans = screen("plans", { padding: "28px 32px", gap: "14px" }, [
    wt("Limits and billing", 26, p.ink, { fontFamily: SERIF }), wt("Display only. Buttons never take payment.", 13, p.mute),
    plansRow([
      { name: "Tier 1", price: "Your price", per: "min deposit", blurb: "Start building.", feats: ["50 requests per minute", "— monthly limit"], cta: "Add credits" },
      { name: "Tier 2", price: "Your price", per: "min deposit", blurb: "Scale up.", feats: ["1,000 requests per minute", "— monthly limit"], cta: "Add credits", hot: true },
      { name: "Enterprise", price: "Custom", per: "", blurb: "Custom limits.", feats: ["Priority tier", "Dedicated support"], cta: "Contact sales" },
    ], p, "keys"),
  ]);
  const docs = screen("docs", { padding: "28px 32px", gap: "12px", width: "760px" }, [
    wt("Documentation", 26, p.ink, { fontFamily: SERIF }), wt("Build with Claude through the Messages API.", 15, p.mute),
    ...["Get started", "Messages API", "Tool use", "Prompt caching", "Batch processing", "Models overview"].map((l) => lnk(l, "workbench", p.accent, 15.5, { padding: "10px 0" })),
  ]);
  return page("Anthropic Console web template", "#faf9f5", "row", [side, n("Stack", "Content", { flex: "1" }, [wb, dash, keys, plans, docs])], SERIF, "workbench");
}

/* ------------------------------------------------------------ Google AI Studio */
export function aiStudio(): ForgeNode {
  const p: P = { ink: "#e3e3e3", mute: "#9aa0a6", line: "#2d2f31", bg: "#131314", card: "#1b1c1d", accent: "#8ab4f8", accentFg: "#041e49" };
  const nav = (l: string, g: string, i: string) => sideItem(l, g, "#c4c7c5", false, "#2a2b2d", { icon: i, radius: "999px" });
  const side = n("Stack", "Sidebar", { width: "230px", flex: "none", minHeight: "100%", padding: "16px 12px", gap: "2px", background: "#1b1c1d" }, [
    n("Row", "Brand", { gap: "8px", padding: "4px 12px 16px", alignItems: "center" }, [wt("✦", 18, "#8ab4f8"), wt("Google AI Studio", 15, p.ink, { fontWeight: "500" })]),
    nav("Home", "home", "home"), nav("Chat", "chat", "message"), nav("Stream", "stream", "mic"), nav("Generate Media", "media", "image"), nav("Build", "build", "code"), nav("Dashboard", "dash", "bar-chart"), nav("Documentation", "docs", "book"),
    n("Row", "Key", { marginTop: "auto", padding: "10px 12px", gap: "8px", alignItems: "center" }, [emo("🔑", 14), lnk("Get API key", "dash", p.ink, 13.5)]),
  ]);
  const card = (title: string, sub: string, bg: string, go: string) => A(n("Stack", title, { flex: "1", padding: "20px", gap: "6px", borderRadius: "16px", background: bg, height: "130px" }, [wt(title, 16, p.ink, { fontWeight: "500" }), wt(sub, 13, p.mute)]), { go });
  const home = screen("home", { padding: "56px 64px", gap: "22px" }, [
    wt("Welcome to Google AI Studio", 36, p.ink, { fontWeight: "400", letterSpacing: "-0.01em" }),
    wt("Build with the latest Gemini models.", 16, p.mute),
    n("Row", "Cards", { gap: "14px" }, [card("Chat with Gemini", "Prompt, tune and compare.", "#1e2a3d", "chat"), card("Build apps", "Describe an app and ship it.", "#2a2236", "build"), card("Generate media", "Images, video and speech.", "#2b2a1c", "media")]),
    wt("Recent", 14, p.mute, { paddingTop: "10px" }),
    tableRows(["PROMPT", "MODEL", "EDITED"], [["Cairo trip planner", "gemini-2.5-pro", "Today"], ["SQL helper", "gemini-2.5-flash", "Yesterday"], ["Brand voice test", "gemini-2.5-pro", "Nov 24"]], ["50%", "30%", "20%"], p),
  ]);
  const chat = A(n("Row", "Chat", { flex: "1", alignItems: "stretch" }, [
    n("Stack", "Prompt", { flex: "1", padding: "22px 36px", gap: "14px", alignItems: "center" }, [
      n("Row", "Top", { width: "100%", justifyContent: "space-between" }, [wt("Untitled prompt", 15, p.ink), wt("Compare   Get code   Share", 13, p.mute)]),
      A(n("Stack", "Messages", { width: "720px", gap: "8px", minHeight: "320px", marginTop: "40px" }), { feed: "aistudio", bubbleBg: "#2a2b2d", bubbleFg: p.ink }),
      n("Row", "Input", { ...AUTO, width: "720px", height: "58px", paddingX: "18px", borderRadius: "999px", background: "#1e1f20", alignItems: "center", gap: "12px", borderWidth: "1px", borderColor: p.line }, [chatInput("aistudio", "Start typing a prompt", 15, p.ink, "100%"), A(wt("Run ⌘ ↵", 13, p.accentFg, { height: "36px", lineHeight: "36px", paddingX: "16px", borderRadius: "999px", background: p.accent, fontWeight: "600", whiteSpace: "nowrap" }), { sendFeed: "aistudio" })]),
    ]),
    n("Stack", "Run settings", { width: "290px", flex: "none", padding: "22px 18px", gap: "12px", background: "#1b1c1d" }, [
      wt("Run settings", 15, p.ink, { fontWeight: "500" }), wt("Gemini 2.5 Pro", 14, p.ink, { padding: "12px 14px", borderRadius: "10px", background: "#2a2b2d" }),
      wt("Temperature  1", 13, p.mute, { paddingTop: "8px" }), tile("t", "250px", "4px", "#3c4043", "2px", [tile("f", "50%", "4px", p.accent, "2px")]),
      wt("Thinking mode", 13, p.mute, { paddingTop: "8px" }), wt("On", 13.5, p.ink), wt("Tools: Structured output · Code execution · Grounding with Google Search", 12.5, p.mute, { lineHeight: "1.5", paddingTop: "8px" }),
    ]),
  ]), { view: "chat" });
  const simple = (v: string, title: string, sub: string, lines: string[]) => screen(v, { padding: "48px 64px", gap: "12px", width: "760px" }, [wt(title, 30, p.ink, { fontWeight: "400" }), wt(sub, 15, p.mute), ...lines.map((l) => A(wt(l, 14.5, p.ink, { padding: "16px 18px", borderRadius: "12px", background: p.card, width: "700px" }), { go: "chat" }))]);
  return page("Google AI Studio web template", "#131314", "row", [side, n("Stack", "Content", { flex: "1" }, [home, chat,
    simple("stream", "Stream", "Talk to Gemini live with voice, video or your screen.", ["Start streaming with microphone", "Share your screen", "Use camera"]),
    simple("media", "Generate Media", "Create images, video and speech.", ["Imagen · image generation", "Veo · video generation", "Gemini speech generation"]),
    simple("build", "Build", "Describe an app and iterate on it in the browser.", ["Make a recipe app with photo upload", "Build a flashcard trainer", "Create a dashboard for my sales CSV"]),
    simple("dash", "API keys and usage", "Manage keys and see project usage. Keys are shown once.", ["Default Gemini API Key  ·  AIza...q9Xs  ·  Free tier", "Rate limits: 15 requests per minute on the free tier", "Usage this month: 8,420 requests"]),
    simple("docs", "Documentation", "Guides for the Gemini API.", ["Quickstart", "Text generation", "Function calling", "Long context", "Image understanding"]),
  ])], SANS, "home");
}

/* ------------------------------------------------------------ Replicate */
export function replicate(): ForgeNode {
  const p: P = { ink: "#0b0b0b", mute: "#6b6b6b", line: "#e5e5e5", bg: "#fff", card: "#fff", accent: "#0b0b0b", accentFg: "#fff" };
  const nav = topbar({ logo: A(wt("▣ Replicate", 19, p.ink, { fontWeight: "700", letterSpacing: "-0.02em" }), { go: "home" }), links: [["Explore", "explore"], ["Pricing", "pricing"], ["Docs", "docs"], ["Blog", "docs"], ["Changelog", "docs"]], bg: "#fff", ink: p.ink, line: p.line, px: "36px", size: 14.5 , right: [lnk("Sign in", "login", p.ink, 14.5), pill("Get started", "login", "#0b0b0b", "#fff", { h: 36, size: 14, radius: "8px" })] });
  const mdl = (a: string, b: string, runs: string, c1: string, c2: string) => A(n("Stack", a, { width: "280px", gap: "8px", padding: "10px", borderRadius: "12px", borderWidth: "1px", borderColor: p.line }, [tile("thumb", "100%", "150px", grad(c1, c2), "8px"), wt(a, 14, p.ink, { fontWeight: "600" }), wt(b, 12.5, p.mute, { lineHeight: "1.4", height: "34px" }), wt(runs + " runs", 12, p.mute)]), { go: "model" });
  const home = screen("home", { padding: "70px 36px", gap: "20px" }, [
    wt("Run AI with an API", 62, p.ink, { letterSpacing: "-0.04em", fontWeight: "700", lineHeight: "1.04" }),
    wt("Run and fine-tune open-source models. Deploy custom models at scale. All with one line of code.", 19, p.mute, { width: "640px", lineHeight: "1.5" }),
    n("Row", "ctas", { gap: "12px", paddingTop: "8px" }, [pill("Get started", "login", "#0b0b0b", "#fff", { h: 46, size: 15, radius: "8px" }), pill("Explore models", "explore", "#fff", p.ink, { h: 46, size: 15, radius: "8px", line: p.line })]),
    n("Stack", "code", { width: "620px", padding: "18px 22px", borderRadius: "12px", background: "#0b0b0b", gap: "3px", marginTop: "20px" }, ["import replicate", "", "output = replicate.run(", "  \"black-forest-labs/flux-schnell\",", "  input={\"prompt\": \"an astronaut riding a horse\"}", ")"].map((l) => wt(l.replace(/ /g, "\u00a0") || "\u00a0", 13, "#e8e8e8", { fontFamily: MONO, whiteSpace: "pre" }))),
    wt("Our most popular models", 22, p.ink, { fontWeight: "600", paddingTop: "30px" }),
    n("Row", "grid", { gap: "14px" }, [mdl("black-forest-labs/flux-schnell", "The fastest image generation model tailored for local development.", "512M", "#f6d365", "#fda085"), mdl("meta/llama-3-70b-instruct", "A 70 billion parameter language model from Meta, fine tuned for chat.", "98M", "#667eea", "#764ba2"), mdl("stability-ai/sdxl", "A text-to-image generative AI model that creates beautiful images.", "76M", "#43cea2", "#185a9d"), mdl("openai/whisper", "Convert speech in audio to text.", "41M", "#ff9a9e", "#fad0c4")]),
  ]);
  const explore = screen("explore", { padding: "50px 36px", gap: "16px" }, [
    wt("Explore", 40, p.ink, { fontWeight: "700", letterSpacing: "-0.03em" }),
    n("Row", "Filters", { gap: "10px" }, ["All", "Image generation", "Language models", "Video", "Audio", "Upscaling"].map((l, i) => pill(l, "explore", i === 0 ? "#0b0b0b" : "#fff", i === 0 ? "#fff" : p.ink, { h: 34, size: 13, line: p.line }))),
    n("Row", "r1", { gap: "14px" }, [mdl("black-forest-labs/flux-1.1-pro", "Faster, better FLUX Pro. Text-to-image model with excellent image quality.", "64M", "#fbc2eb", "#a6c1ee"), mdl("minimax/video-01", "Generate 6s videos with prompts or images.", "9M", "#a1c4fd", "#c2e9fb"), mdl("google/imagen-4", "Google's highest quality text-to-image model.", "7M", "#fccb90", "#d57eeb"), mdl("recraft-ai/recraft-v3", "Image generation with brand style control.", "5M", "#84fab0", "#8fd3f4")]),
  ]);
  const model = screen("model", { padding: "44px 36px", gap: "14px", width: "900px" }, [
    wt("black-forest-labs / flux-schnell", 30, p.ink, { fontWeight: "700", letterSpacing: "-0.02em" }), wt("The fastest image generation model tailored for local development and personal use.", 15, p.mute),
    n("Row", "tabs", { gap: "22px", borderBottomWidth: "1px", borderColor: p.line, paddingBottom: "10px" }, ["Playground", "API", "Examples", "README", "Versions"].map((l) => wt(l, 14, p.ink))),
    n("Row", "pg", { gap: "18px", alignItems: "stretch" }, [
      n("Stack", "inputs", { width: "380px", gap: "10px" }, [wt("Prompt", 12.5, p.mute, { fontWeight: "600" }), field("replicate", "Describe the image you want", "100%", 48, 14, p.ink, p.line, "#fff", "8px"), wt("Aspect ratio  1:1   ·   Outputs  1   ·   Seed  random", 12.5, p.mute), A(pill("Run", "model", "#0b0b0b", "#fff", { h: 44, radius: "8px", w: "100%" }), { sendFeed: "replicate" })]),
      A(n("Stack", "out", { flex: "1", minHeight: "300px", padding: "14px", borderRadius: "12px", borderWidth: "1px", borderColor: p.line, background: "#fafafa" }), { feed: "replicate", bubbleBg: "#fff", bubbleFg: p.ink }),
    ]),
  ]);
  const pricing = screen("pricing", { padding: "56px 36px", gap: "10px", width: "980px", ...AUTO }, [
    wt("Pricing", 44, p.ink, { fontWeight: "700", letterSpacing: "-0.03em" }), wt("Pay for what you use. Billed per second of compute.", 16, p.mute),
    plansRow([
      { name: "CPU", price: "Your price", per: "/sec", blurb: "Small CPU, 2 GB RAM.", feats: ["— per hour", "Pay per second"], cta: "Get started" },
      { name: "Nvidia A100 (80GB)", price: "Your price", per: "/sec", blurb: "Popular for training and inference.", feats: ["— per hour", "Pay per second"], cta: "Get started", hot: true },
      { name: "Nvidia H100", price: "Your price", per: "/sec", blurb: "Top performance for large models.", feats: ["— per hour", "Pay per second"], cta: "Get started" },
    ], p, "login", "12px"),
    wt("Display only. Buttons never take payment.", 12, p.mute, { paddingTop: "12px" }),
  ]);
  const docs = screen("docs", { padding: "50px 36px", gap: "12px", width: "720px" }, [wt("Docs", 40, p.ink, { fontWeight: "700" }), ...["Get started", "Run a model", "Create a model", "Deploy a model", "HTTP API reference", "Blog and changelog"].map((l) => lnk(l, "docs", p.ink, 16, { padding: "12px 0", borderBottomWidth: "1px", borderColor: p.line, width: "680px" }))]);
  const login = screen("login", { ...AUTO, width: "380px", marginTop: "90px", padding: "30px", gap: "12px", borderRadius: "14px", borderWidth: "1px", borderColor: p.line }, [wt("Sign in to Replicate", 24, p.ink, { fontWeight: "700", ...AUTO }), pill("Continue with GitHub", "home", "#0b0b0b", "#fff", { h: 44, radius: "8px", w: "100%" }), wt("Replicate uses GitHub to sign you in.", 12.5, p.mute, { ...AUTO }), lnk("Back", "home", p.mute, 13, { ...AUTO })]);
  return page("Replicate web template", "#fff", "column", [nav, n("Stack", "Content", { flex: "1" }, [home, explore, model, pricing, docs, login])], SANS, "home");
}

/* ------------------------------------------------------------ Midjourney */
export function midjourney(): ForgeNode {
  const p: P = { ink: "#f2f2f4", mute: "#8b8b95", line: "#26262c", bg: "#0b0b0d", card: "#141418", accent: "#fff", accentFg: "#0b0b0d" };
  const nav = (l: string, g: string, i: string) => sideItem(l, g, "#d8d8de", false, "#1a1a1f", { icon: i, size: 14 });
  const side = n("Stack", "Sidebar", { width: "210px", flex: "none", minHeight: "100%", padding: "16px 12px", gap: "2px", background: "#0f0f12", borderRightWidth: "1px", borderColor: p.line }, [
    wt("Midjourney", 17, p.ink, { fontWeight: "700", padding: "2px 12px 18px", letterSpacing: "-0.01em" }),
    nav("Explore", "explore", "compass"), nav("Create", "create", "plus"), nav("Organize", "explore", "folder"), nav("Edit", "create", "pen"), nav("Chat", "create", "message"), nav("Personalize", "plans", "sliders"), nav("Tasks", "explore", "list"), nav("Updates", "plans", "bell"),
    n("Row", "foot", { marginTop: "auto", padding: "10px 12px", gap: "8px", alignItems: "center" }, [tile("a", "26px", "26px", "#6d5ae6", "999px"), lnk("Subscribe", "plans", p.ink, 13.5)]),
  ]);
  const imgs = [["#f7971e", "#ffd200"], ["#00c6ff", "#0072ff"], ["#ee9ca7", "#ffdde1"], ["#134e5e", "#71b280"], ["#614385", "#516395"], ["#e96443", "#904e95"], ["#1d976c", "#93f9b9"], ["#2193b0", "#6dd5ed"], ["#cc2b5e", "#753a88"], ["#ff512f", "#dd2476"], ["#373b44", "#4286f4"], ["#f953c6", "#b91d73"]];
  const col = (i0: number, hs: number[]) => n("Stack", "col", { flex: "1", gap: "8px" }, hs.map((h, k) => A(tile("art", "100%", h + "px", grad(imgs[(i0 + k) % 12][0], imgs[(i0 + k) % 12][1], 150 + k * 20), "10px"), { go: "create" })));
  const bar = (feed: string, w: string) => n("Row", "Imagine bar", { ...AUTO, width: w, height: "54px", paddingX: "16px", borderRadius: "999px", background: "#1a1a1f", borderWidth: "1px", borderColor: "#34343c", alignItems: "center", gap: "12px" }, [wt("🖼", 16, p.ink), chatInput(feed, "What will you imagine?", 15, p.ink, "100%"), A(wt("Imagine", 13, p.accentFg, { height: "34px", lineHeight: "34px", paddingX: "16px", borderRadius: "999px", background: "#fff", fontWeight: "700" }), { sendFeed: feed })]);
  const explore = screen("explore", { padding: "18px 20px", gap: "14px" }, [
    bar("mjx", "560px"), n("Row", "tabs", { gap: "18px", ...AUTO }, ["Recent", "Top", "Likes", "Video", "Styles"].map((l, i) => wt(l, 14, i === 1 ? p.ink : p.mute, { fontWeight: i === 1 ? "600" : "400" }))),
    n("Row", "Grid", { gap: "8px", alignItems: "flex-start" }, [col(0, [260, 190, 300]), col(3, [200, 300, 220]), col(6, [310, 210, 230]), col(9, [230, 280, 210])]),
  ]);
  const create = screen("create", { padding: "40px 40px", gap: "18px" }, [
    wt("Create", 28, p.ink, { fontWeight: "700", ...AUTO }), bar("mjc", "680px"),
    A(n("Stack", "Results", { ...AUTO, width: "680px", gap: "8px", minHeight: "120px" }), { feed: "mjc", bubbleBg: "#1a1a1f", bubbleFg: p.ink }),
    n("Row", "options", { ...AUTO, gap: "10px" }, ["Aspect 1:1", "Stylize 100", "Chaos 0", "Weirdness 0", "Version 7"].map((l) => wt(l, 12.5, p.mute, { padding: "7px 14px", borderRadius: "999px", background: "#17171c", borderWidth: "1px", borderColor: p.line }))),
    n("Row", "Latest", { gap: "10px", ...AUTO }, [0, 1, 2, 3].map((k) => tile("img" + k, "190px", "190px", grad(imgs[k + 4][0], imgs[k + 4][1]), "12px"))),
  ]);
  const plans = screen("plans", { padding: "44px 40px", gap: "12px", width: "980px" }, [
    wt("Choose your plan", 34, p.ink, { fontWeight: "700", letterSpacing: "-0.02em" }), wt("Display only. Buttons never take payment.", 13, p.mute),
    plansRow([
      { name: "Basic", price: "Your price", per: "/month", blurb: "Try it out.", feats: ["3.3 fast GPU hours", "About 200 images", "General commercial terms"], cta: "Subscribe" },
      { name: "Standard", price: "Your price", per: "/month", blurb: "Most popular.", feats: ["15 fast GPU hours", "Unlimited relaxed images", "General commercial terms"], cta: "Subscribe", hot: true },
      { name: "Pro", price: "Your price", per: "/month", blurb: "Stealth mode.", feats: ["30 fast GPU hours", "12 concurrent jobs", "Stealth mode"], cta: "Subscribe" },
      { name: "Mega", price: "Your price", per: "/month", blurb: "Heavy use.", feats: ["60 fast GPU hours", "12 concurrent jobs", "Stealth mode"], cta: "Subscribe" },
    ], p, "explore"),
  ]);
  return page("Midjourney web template", "#0b0b0d", "row", [side, n("Stack", "Content", { flex: "1" }, [explore, create, plans])], SANS, "explore");
}

/* ------------------------------------------------------------ ElevenLabs */
export function elevenlabs(): ForgeNode {
  const p: P = { ink: "#0c0a09", mute: "#6b6560", line: "#ebe7e3", bg: "#fff", card: "#fff", accent: "#0c0a09", accentFg: "#fff" };
  const nav = topbar({ logo: A(wt("IIElevenLabs", 19, p.ink, { fontWeight: "700", letterSpacing: "-0.03em" }), { go: "home" }), links: [["Creative Platform", "tts"], ["Agents Platform", "home"], ["Developers", "docs"], ["Resources", "docs"], ["Enterprise", "pricing"], ["Pricing", "pricing"]], bg: "#fff", ink: p.ink, px: "36px", size: 14.5, right: [lnk("Log in", "login", p.ink, 14.5), pill("Sign up", "login", "#0c0a09", "#fff", { h: 38, size: 14 })] });
  const voice = (name: string, d: string, c: string) => A(n("Row", name, { gap: "12px", padding: "12px 14px", borderRadius: "12px", alignItems: "center", borderWidth: "1px", borderColor: p.line }, [tile("av", "36px", "36px", c, "999px"), n("Stack", "t", { gap: "0px", flex: "1" }, [wt(name, 14, p.ink, { fontWeight: "600" }), wt(d, 12, p.mute)]), wt("▶", 14, p.ink)]), { go: "tts" });
  const home = screen("home", { padding: "60px 36px", gap: "18px" }, [
    n("Stack", "hero", { gap: "18px", ...AUTO, width: "820px" }, [
      wt("The most realistic AI voices", 60, p.ink, { letterSpacing: "-0.04em", fontWeight: "600", lineHeight: "1.04", textAlign: "center", width: "820px" }),
      wt("Create speech, voice agents, dubbing and music with the most expressive AI audio.", 18, p.mute, { textAlign: "center", ...AUTO, width: "620px" }),
      n("Row", "ctas", { ...AUTO, gap: "12px", paddingTop: "6px" }, [pill("Get started for free", "login", "#0c0a09", "#fff", { h: 48, size: 15 }), pill("Contact sales", "pricing", "#f5f2ef", p.ink, { h: 48, size: 15 })]),
    ]),
    n("Row", "Showcase", { ...AUTO, width: "980px", gap: "16px", marginTop: "30px", alignItems: "stretch" }, [
      n("Stack", "Text to speech", { flex: "1", padding: "22px", gap: "12px", borderRadius: "20px", background: "#f7f4f1" }, [wt("Text to Speech", 16, p.ink, { fontWeight: "600" }), wt("In the ancient land of Eldoria, where the skies shimmered and the rivers sang, a young girl named Elara began her journey.", 14.5, p.ink, { lineHeight: "1.55" }), pill("▶  Play", "tts", "#0c0a09", "#fff", { h: 42, w: "120px", size: 13.5 })]),
      n("Stack", "Voices", { width: "340px", gap: "8px" }, [voice("Rachel", "Calm · American · Narration", "#f4a261"), voice("Adam", "Deep · American · Narration", "#2a9d8f"), voice("Charlotte", "Seductive · Swedish · Characters", "#e76f51"), voice("Daniel", "Authoritative · British · News", "#457b9d")]),
    ]),
  ]);
  const tts = screen("tts", { padding: "46px 36px", gap: "14px", width: "880px", ...AUTO }, [
    wt("Text to Speech", 34, p.ink, { fontWeight: "600", letterSpacing: "-0.02em" }), wt("Type text and press Generate. Previews run on your device.", 14.5, p.mute),
    n("Row", "Box", { height: "58px", paddingX: "16px", borderRadius: "14px", borderWidth: "1px", borderColor: "#d8d3ce", alignItems: "center", gap: "10px" }, [chatInput("el", "Type or paste your text here...", 15, p.ink, "100%"), A(wt("Generate speech", 13.5, "#fff", { height: "38px", lineHeight: "38px", paddingX: "18px", borderRadius: "999px", background: "#0c0a09", fontWeight: "600", whiteSpace: "nowrap" }), { sendFeed: "el" })]),
    A(n("Stack", "Generated", { gap: "8px", minHeight: "90px" }), { feed: "el", bubbleBg: "#f7f4f1", bubbleFg: p.ink }),
    n("Row", "Settings", { gap: "10px" }, ["Voice: Rachel", "Model: Eleven v3", "Stability 50%", "Similarity 75%", "Speed 1.0x"].map((l) => wt(l, 12.5, p.mute, { padding: "7px 14px", borderRadius: "999px", background: "#f7f4f1" }))),
  ]);
  const pricing = screen("pricing", { padding: "56px 36px", gap: "12px", width: "1040px", ...AUTO }, [
    wt("Pricing", 44, p.ink, { fontWeight: "600", letterSpacing: "-0.03em", ...AUTO }), wt("Display only. Buttons never take payment.", 13, p.mute, { ...AUTO }),
    plansRow([
      { name: "Free", price: "Your price", per: "/month", blurb: "Try it out.", feats: ["10k credits per month", "Text to Speech", "Up to 3 custom voices"], cta: "Get started" },
      { name: "Starter", price: "Your price", per: "/month", blurb: "For hobbyists.", feats: ["30k credits per month", "Commercial license", "Instant voice cloning"], cta: "Get started" },
      { name: "Creator", price: "Your price", per: "/month", blurb: "For creators.", feats: ["100k credits per month", "Professional voice cloning", "192 kbps audio"], cta: "Get started", hot: true },
      { name: "Pro", price: "Your price", per: "/month", blurb: "For teams.", feats: ["500k credits per month", "44.1kHz PCM output", "Priority queue"], cta: "Get started" },
    ], p, "login", "20px"),
  ]);
  const docs = screen("docs", { padding: "50px 36px", gap: "12px", width: "760px", ...AUTO }, [wt("Developers", 38, p.ink, { fontWeight: "600" }), wt("Build with the ElevenLabs API and SDKs.", 15, p.mute), ...["Quickstart", "Text to Speech API", "Agents Platform", "Speech to Text", "Sound effects"].map((l) => lnk(l, "docs", p.ink, 16, { padding: "12px 0", borderBottomWidth: "1px", borderColor: p.line, width: "720px" }))]);
  const login = screen("login", { ...AUTO, width: "380px", marginTop: "80px", padding: "30px", gap: "12px", borderRadius: "16px", borderWidth: "1px", borderColor: p.line }, [wt("Welcome back", 26, p.ink, { fontWeight: "600", ...AUTO }), field("el-login", "Email", "100%", 46, 14.5, p.ink, p.line), pill("Sign in", "home", "#0c0a09", "#fff", { h: 46, w: "100%" }), lnk("Back", "home", p.mute, 13, { ...AUTO })]);
  return page("ElevenLabs web template", "#fff", "column", [nav, n("Stack", "Content", { flex: "1" }, [home, tts, pricing, docs, login])], SANS, "home");
}
