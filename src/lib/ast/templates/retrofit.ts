import type { ForgeNode } from "../types";
import { KIT } from "./composer";
const { n, wt, A, pricingView, loginView, AUTO, SANS } = KIT;

export type Plan = { name: string; price: string; per: string; blurb: string; feats: string[]; cta: string; hot?: boolean };
export type Meta = { product: string; accent: string; plans: Plan[]; title?: string; sub?: string; about?: string[] };

const lum = (hex: string) => {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return 1;
  let h = m[1];
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const mix = (hex: string, to: number, amt: number) => {
  let h = hex.replace("#", "");
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  const c = [0, 2, 4].map((i) => Math.round(parseInt(h.slice(i, i + 2), 16) * (1 - amt) + to * amt));
  return "#" + c.map((x) => x.toString(16).padStart(2, "0")).join("");
};

const PRICING = /^(pricing|plans?|plans (and|&) pricing|see plans.*|upgrade.*|buy .*|get (pro|plus|max|premium|team).*|subscribe.*|view pricing|compare plans)$/i;
const LOGIN = /^(log ?in|sign ?in|sign ?up|sign up for free|get started.*|start (building|for free|now|free|coding|creating|a project).*|try .*|create (an )?account|join .*|download.*|install.*|use .* for free|request .*|book a demo|get a demo|get app|open app|launch.*|continue.*)$/i;
const ABOUT = /^(docs|documentation|changelog|blog|resources|learn|community|enterprise|contact.*|about( us)?|careers|support|help|research|news|company|customers|solutions|product|features|models|api( platform)?|developers|security|safety|stories|events|jobs|status|legal|privacy|terms|trust.*|apps?|business|education|gallery|use cases|templates|integrations|partners|press|updates?)$/i;

function walk(node: ForgeNode, fn: (n: ForgeNode, parent: ForgeNode | null) => void, parent: ForgeNode | null = null) {
  fn(node, parent);
  for (const c of node.children) walk(c, fn, node);
}

export function retrofit(root: ForgeNode, meta: Meta): ForgeNode {
  if (root.props.view0) return root; // already a multi-screen template: its own screens stay
  // 1) wire labels to screens
  walk(root, (node) => {
    if (node.props.go || node.props.toggle || node.props.set || node.props.sendFeed || node.props.chat) return;
    const label = (node.type === "Text" || node.type === "Button" || node.type === "Heading" ? node.props.text : "")?.replace(/[\u2192\u2197\u2198\u25be\u25b8>\u00bb\u203a]/g, "").replace(/\s+/g, " ").trim() ?? "";
    if (!label || label.length > 34 || node.children.length) return;
    if (PRICING.test(label)) node.props.go = "pricing";
    else if (LOGIN.test(label)) node.props.go = "login";
    else if (ABOUT.test(label)) node.props.go = "about";
  });

  // fallback: app-style UIs with no pricing link get one on their plan/account label
  let hasPricing = false;
  walk(root, (nd) => { if (nd.props.go === "pricing") hasPricing = true; });
  if (!hasPricing) {
    let set = false;
    walk(root, (nd) => {
      const tx = (nd.props.text ?? "").trim();
      if (!set && nd.type === "Text" && !nd.props.go && /^(\w+ plan|upgrade.*|free plan|pro plan|usage|credits)$/i.test(tx)) { nd.props.go = "pricing"; set = true; }
    });
  }

  let hasPricing2 = false;
  walk(root, (nd) => { if (nd.props.go === "pricing") hasPricing2 = true; });
  let addChip = false;
  if (!hasPricing2) {
    let set = false;
    walk(root, (nd) => {
      const tx = (nd.props.text ?? "").trim();
      if (!set && (nd.type === "Text" || nd.type === "Button") && !nd.props.go && tx.length < 28 && /(upgrade|supergrok|get pro|try pro|premium|\bpro\b|\bplus\b|\bmax\b|subscribe)/i.test(tx)) { nd.props.go = "pricing"; set = true; }
    });
    addChip = !set;
  }

  // 2) make chat inputs type and send
  let feedId = 0;
  const inputs: { node: ForgeNode; chain: ForgeNode[] }[] = [];
  const stack: ForgeNode[] = [];
  const visit = (node: ForgeNode) => {
    stack.push(node);
    if (node.type === "Input" && !node.props.chat) inputs.push({ node, chain: [...stack] });
    node.children.forEach(visit);
    stack.pop();
  };
  visit(root);
  if (!inputs.length) {
    // no real Input: turn the first prompt-looking placeholder text into a typing field
    const PROMPT = /^(\u2315\s*search|how can i|ask |message |what (do|should|will|can)|describe|type |write |build |search|where should|plan,|let's build|tell |chat |create a |send |what's on|talk to|start typing|enter a|reply)/i;
    let done = false;
    const stack2: ForgeNode[] = [];
    const scan = (node: ForgeNode) => {
      stack2.push(node);
      const tx = (node.props.text ?? "").trim();
      if (!done && node.type === "Text" && tx.length > 6 && tx.length < 90 && PROMPT.test(tx) && !node.props.go && !(parseFloat(String(node.style.fontSize ?? "0")) >= 26)) {
        done = true;
        node.type = "Input";
        node.props = { placeholder: tx.replace(/[.\u2026]+$/, ""), type: "text" };
        node.style = { ...node.style, background: "transparent", borderWidth: "0px", padding: "0px", outline: "none", width: node.style.width ?? "100%", height: "28px", fontFamily: node.style.fontFamily ?? "inherit" } as typeof node.style;
        inputs.push({ node, chain: [...stack2] });
      }
      node.children.forEach(scan);
      stack2.pop();
    };
    scan(root);
  }
  for (const { node, chain } of inputs.slice(0, 2)) {
    const feed = `${meta.product.toLowerCase().replace(/[^a-z]/g, "")}${++feedId}`;
    node.props.chat = feed;
    // composer = ancestor whose parent is a vertical container with siblings
    let idx = chain.length - 2;
    while (idx > 0) {
      const par = chain[idx - 1];
      if (par.children.length >= 2 && par.type !== "Row" && par.style.flexDirection !== "row") break;
      idx--;
    }
    const composer = chain[Math.max(idx, 1)];
    const parent = chain[Math.max(idx, 1) - 1];
    const lightBg = lum(String(root.style.background ?? "#fff")) > 0.5;
    const feedNode = A(n("Stack", "Messages", { ...AUTO, width: "100%", maxWidth: "760px", gap: "6px", minHeight: "0px" }), { feed, bubbleBg: lightBg ? "#f1f1f1" : "#2a2a2f", bubbleFg: lightBg ? "#111" : "#f2f2f4" });
    const at = parent.children.indexOf(composer);
    parent.children.splice(Math.max(at, 0), 0, feedNode);
    walk(composer, (c) => {
      const tx = (c.props.text ?? "").trim();
      if (!c.props.sendFeed && !c.props.go && ((c.type === "Text" && /^(\u2191|\u2192|send|\u27a4|\u25b6|run|ask)$/i.test(tx)) || (c.type === "Icon" && /^(send|arrow-up|arrow-right|corner-down-left)$/.test(c.props.name ?? "")))) c.props.sendFeed = feed;
    });
  }

  // 3) wrap the original UI as the home screen and add the other screens
  const dir = (root.style.flexDirection as string) ?? "column";
  const home = A(n("Box", "Home screen", { width: "100%", flex: "1", minHeight: "100%", display: "flex", flexDirection: dir, alignItems: "stretch", ...(dir === "column" ? {} : {}) }, root.children), { view: "home" });
  const bgRaw = String(root.style.background ?? "#ffffff");
  const bg = /^#[0-9a-f]{3,6}$/i.test(bgRaw) ? bgRaw : "#ffffff";
  const dark = lum(bg) < 0.4;
  const th = { bg, ink: dark ? "#f2f2f4" : "#111114", mute: dark ? "#9a9aa4" : "#6b6b75", line: dark ? mix(bg, 255, 0.14) : mix(bg, 0, 0.1), card: dark ? mix(bg, 255, 0.05) : mix(bg, 255, 0.5), accent: meta.accent, accentFg: lum(meta.accent) > 0.6 ? "#111" : "#fff", font: String(root.style.fontFamily ?? SANS) };
  const back = (v: string, kids: ForgeNode[]) => A(n("Stack", v + " screen", { width: "100%", flex: "1", minHeight: "100%", background: th.bg, fontFamily: th.font, alignItems: "stretch" }, [
    n("Row", "Back bar", { width: "100%", height: "54px", flex: "none", paddingX: "28px", alignItems: "center", borderBottomWidth: "1px", borderColor: th.line }, [A(wt("\u2190  " + meta.product, 14.5, th.ink, { fontWeight: "600" }), { go: "home" })]),
    ...kids,
  ]), { view: v });
  const strip = (x: ForgeNode) => { delete x.props.view; return x; };
  const pricingScreen = back("pricing", [strip(pricingView("", meta.title ?? "Pricing", meta.sub ?? "Compare plans.", meta.plans, th, "login"))]);
  const loginScreen = back("login", [strip(loginView("", meta.product, th, "home"))]);
  const about = back("about", [
    n("Stack", "About body", { ...AUTO, width: "720px", paddingTop: "56px", gap: "14px" }, [
      wt(meta.about?.[0] ?? `About ${meta.product}`, 34, th.ink, { fontWeight: "700", letterSpacing: "-0.02em" }),
      wt(meta.about?.[1] ?? `Explore the ${meta.product} web interface. Use the navigation to move between screens.`, 15.5, th.mute, { lineHeight: "1.65" }),
      ...["Getting started", "Product updates", "Security and privacy", "Contact"].map((l) => A(wt(l, 15, th.ink, { padding: "16px 18px", borderRadius: "12px", borderWidth: "1px", borderColor: th.line, background: th.card }), { go: "home" })),
    ]),
  ]);
  root.props = { ...root.props, view0: "home" };
  root.style = { ...root.style, display: "flex", flexDirection: "column" } as typeof root.style;
  if (addChip) {
    root.style = { ...root.style, position: "relative" } as typeof root.style;
    home.children.push(A(wt("Plans & pricing", 12.5, th.mute, { position: "absolute", bottom: "14px", right: "18px", paddingX: "12px", height: "30px", lineHeight: "28px", borderRadius: "999px", borderWidth: "1px", borderColor: th.line, background: th.bg }), { go: "pricing" }));
  }
  root.children = [home, pricingScreen, loginScreen, about];
  return root;
}
