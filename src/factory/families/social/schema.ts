/**
 * Social family: one brand JSON -> a multi-page social app template.
 * Data file lives in this folder under brands/<id>.json. See brief.md for the rules.
 *
 * Verified facts only: product name, site, colours, logo, nav labels, button labels,
 * tab labels and the tagline must be seen on a source listed in assets.sources.
 * Feed posts, threads, counts, tags and account names are real copy read from the
 * brand's own public pages or public API, listed in assets.sources. Nothing is invented.
 */

export type SocialLayout = "feed" | "photo" | "forum" | "professional" | "blog" | "topics";

export type SocialTheme = {
  bg: string;
  ink: string;
  mute: string;
  line: string;
  card: string;
  accent: string;
  accentFg: string;
  navBg: string;
  navInk: string;
  heroBg: string;
  heroInk: string;
  radius: string;
  font: "sans" | "serif" | "mono";
  variant: "light" | "dark";
};

export type SocialNavKey =
  | "home"
  | "explore"
  | "notifications"
  | "messages"
  | "profile"
  | "settings"
  | "bookmarks"
  | "feeds"
  | "lists"
  | "network"
  | "jobs";

export type SocialLabels = {
  home: string;
  explore: string;
  notifications: string;
  messages: string;
  profile: string;
  settings: string;
  bookmarks: string;
  feeds: string;
  lists: string;
  network: string;
  jobs: string;
  post: string;
  /** Page title above a single post; falls back to `post` when the brand uses the same word for both. */
  postPage?: string;
  /** Sign-up link on the login screen; falls back to `join` when the brand uses one word for both. */
  signUp?: string;
  /** Topics layout: the three column headings, for example Replies, Views, Activity. */
  columns?: [string, string, string];
  composer: string;
  reply: string;
  like: string;
  repost: string;
  share: string;
  save: string;
  follow: string;
  following: string;
  followers: string;
  editProfile: string;
  search: string;
  trending: string;
  discoverFeeds: string;
  homeTabs: [string, string];
  profileTabs: string[];
  signIn: string;
  join: string;
  joined: string;
  community: string;
};

/** counts are display strings exactly as the template shows them ("1,284", "12.4k"). */
export type SocialPost = {
  author: string;
  handle: string;
  time: string;
  text: string;
  likes: string;
  replies: string;
  reposts: string;
  image?: string;
  pinned?: boolean;
  /** Blog layout: bold heading above the text, total notes line, and the post's own tags (shown as #tag). */
  title?: string;
  notes?: string;
  tags?: string[];
  /** Topics layout: category name and view count shown in the topic table. */
  category?: string;
  views?: string;
};

export type SocialReply = { author: string; handle: string; time: string; text: string; likes: string };

export type SocialBrand = {
  id: string;
  family: "social";
  layout: SocialLayout;
  name: string;
  country: string;
  site: string;
  blurb: string;
  /** yes = every UI label and colour was seen on a listed source; partial = most; no = brand is real, labels are generic. Never invent. */
  verified: "yes" | "partial" | "no";
  note: string;
  theme: SocialTheme;
  logo: { text: string; image?: string };
  /** Portrait photos for the demo people, by display name. A person without a photo keeps an initials circle. */
  avatars: { name: string; image: string }[];
  /** Photos for the profile media grid (and any post without its own image). */
  photos: string[];
  hero: { headline: string; sub: string; cta: string; cta2: string };
  labels: SocialLabels;
  nav: SocialNavKey[];
  posts: SocialPost[];
  thread: { title: string; community: string; author: string; handle: string; time: string; body: string; votes: string; comments: SocialReply[] };
  profile: { name: string; handle: string; bio: string; location: string; joined: string; followers: string; following: string; postCount: string; posts?: SocialPost[]; banner?: string };
  /** Blog layout: the two Explore tabs (labels and the real posts shown under each). */
  explore?: { tabs: [string, string]; first: SocialPost[]; second: SocialPost[] };
  notifications: { kind: "like" | "reply" | "follow" | "repost" | "mention"; who: string; text: string; time: string }[];
  chats: { name: string; handle: string; snippet: string; time: string; unread?: boolean }[];
  conversation: { from: "them" | "me"; text: string }[];
  trends: { title: string; meta: string }[];
  feeds: { name: string; by: string; desc: string }[];
  lists: { name: string; members: string; desc: string }[];
  suggestions: { name: string; handle: string; desc: string }[];
  communities: { name: string; members: string; desc: string; banner?: string }[];
  jobs: { title: string; company: string; place: string; posted: string }[];
  about: { title: string; body: string };
  /** Brand assets (logo) used for display only. Set stripAssets=true to drop them all before any sale. */
  assets: { sources: { what: string; url: string }[]; missing: string[] };
};

export const SOCIAL_LAYOUTS: SocialLayout[] = ["feed", "photo", "forum", "professional", "blog", "topics"];

export const LAYOUT_LABELS: Record<SocialLayout, string> = {
  feed: "Microblog feed",
  photo: "Photo and visual feed",
  forum: "Community forum and threads",
  professional: "Professional network",
  blog: "Blog network: post cards with tags and notes",
  topics: "Topic table: title, category, replies, views, activity",
};
