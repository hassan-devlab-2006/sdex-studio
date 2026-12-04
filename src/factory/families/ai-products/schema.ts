/**
 * Chat family schema: chat apps, AI assistants and agent platforms.
 * One brand = one JSON file (see sample/discord.json and brand.schema.json).
 * Family-owned file. The integrator wires it into the library; do not edit shared files.
 *
 * Honesty model (same spirit as the food family):
 * - verified: yes = every fact (prices, features, copy, counts) was seen on a source listed in
 *   assets.sources. partial = some. no = the brand is real but the copy is generic. Never invent.
 * - v (per feature / plan / community) is true ONLY for items seen on a listed source.
 * - messages in app.groups use lines the brand itself publishes (site, screenshots, news). No visible disclaimer text anywhere.
 */
export type ChatMode = "workspace" | "assistant" | "agent";
export const CHAT_MODE_LABELS: Record<ChatMode, string> = {
  workspace: "Team & community chat",
  assistant: "AI assistant",
  agent: "Agent platform",
};

export type Theme = {
  bg: string; ink: string; mute: string; line: string; card: string;
  accent: string; accentFg: string; navBg: string; navInk: string; heroBg: string; heroInk: string;
  ctaBg?: string; ctaFg?: string; radius: string; font: string; fontFamily?: string; headFont?: string; headWeight?: string; caps: boolean; variant: "split" | "center" | "dark";
};

/** One message in a channel or conversation. Demo content: neutral text only, no brand claims. */
export type ChatMsg = { author: string; role: string; text: string; time: string };
/** A channel (workspace), conversation (assistant) or agent thread (agent). label is the real display title; name stays the slug. */
export type ChatChannel = { name: string; topic: string; label?: string; messages: ChatMsg[] };
/** A labelled group of channels, e.g. "Text channels" or "Chats". */
export type ChatGroup = { label: string; channels: ChatChannel[] };
/** A member row: name, role and presence. No image, because a person is never stood in for by a stock portrait or a letter tile. */
export type Member = { name: string; role: string; state: "online" | "idle" | "busy" | "offline" };
export type Model = { name: string; note: string };
/** A public community/server card for the explore page. members and online are the exact counts seen on the source. v true only if seen. */
export type Community = { name: string; blurb: string; members: string; online: string; image?: string; v: boolean };
export type Feature = { title: string; body: string; v: boolean; image?: string };
export type Plan = { name: string; price: string; per: string; blurb: string; feats: string[]; cta: string; hot?: boolean; v: boolean };
export type Faq = { q: string; a: string };
export type AssetRef = { what: string; url: string };

export type ChatBrand = {
  id: string; domain: "ai-products"; name: string; country: string; site: string; blurb: string;
  mode: ChatMode;
  /** yes = every plan, feature, community and copy line was seen on a listed source. partial = some. no = brand is real but copy is generic. Never invent. */
  verified: "yes" | "partial" | "no";
  note: string;
  theme: Theme;
  logo: { text: string; image?: string; /** image is a full lockup that already carries the name */ wide?: boolean; ratio?: number };
  hero: { headline: string; sub: string; cta: string; cta2: string; image?: string; ctaPage?: string; cta2Page?: string; imageH?: number; imageFit?: "cover" | "contain" };
  /** Optional per-brand page structure. Titles render only when given (taken from the real site); nothing is invented. */
  home?: { order?: ("features" | "communities")[]; layout?: "cards" | "rows"; featuresTitle?: string; communitiesTitle?: string; plansTitle?: string; exploreTitle?: string; downloadTitle?: string; downloadBtn?: string };
  /** Marketing nav labels the real site uses, mapped to generator pages: explore, plans, download, safety, app. */
  nav: { label: string; page: string; go?: string }[];
  app: {
    /** Product name shown in the app chrome. */
    product: string;
    /** Workspace / server / account name shown at the top of the app. */
    space: string;
    /** 1-2 letter monogram for the rail tile. */
    /** Label above the member list, e.g. "Members". */
    membersLabel: string;
    /** Channel/chat name prefix. Default "#"; "" for none. */
    prefix?: string;
    /** true: composer placeholder is used exactly as given. */
    composerPlain?: boolean;
    /** Composer placeholder, e.g. "Message". The generator appends the channel name. */
    composer: string;
    groups: ChatGroup[];
    members: Member[];
    /** assistant / agent modes: selectable models. */
    models?: Model[];
    /** assistant mode: suggestion chips on the home screen; chip i opens conversation i. */
    prompts?: string[];
    /** agent mode: toggleable tools on the builder page. */
    tools?: { name: string; on: boolean }[];
    /** agent mode: a real example task and its output shown on the builder page. Omit to hide the test-run section. */
    testRun?: { task: string; output: string };
  };
  features: Feature[];
  plans: Plan[];
  faq: Faq[];
  communities: Community[];
  download: { platform: string; note: string }[];
  about: { title: string; body: string };
  /** Brand assets (logo, photos) used for display only. Set stripAssets=true to turn them all into placeholders before any sale. */
  assets: { sources: AssetRef[]; missing: string[] };
};
