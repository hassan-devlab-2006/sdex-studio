/**
 * The section kit: real page sections, authored here, parameterised by a project's design direction.
 *
 * Nothing here is lifted from a template. Each section is written to stand on its own: a spacing
 * rhythm, a type scale that holds, images cropped to one ratio, and rows that stack on a phone
 * (the renderer's own [data-forge-cols] rule stacks any Row with two or more children).
 *
 * Only style keys the renderer keeps are used: background (not backgroundColor), width/height in
 * percentages or px, padding, gap, border{Color,Width,Style}, fontFamily and type sizes. There is no
 * flex-grow, no grid template and no background-image, so columns are widths inside a wrapping row.
 */
import type { ForgeNode } from "./types";

export type Design = {
  display: string;
  body: string;
  bg: string;
  surface: string;
  alt: string;
  text: string;
  muted: string;
  border: string;
  accent: string;
  accentText: string;
  radius: number;
  gap: number;
  dark: boolean;
};

export type Item = { title: string; body: string; meta?: string };
export type Quote = { quote: string; name: string; role: string };
export type Faq = { q: string; a: string };
export type Tier = { name: string; note: string; features: string[] };

export type Copy = {
  eyebrow: string;
  headline: string;
  sub: string;
  cta: string;
  cta2: string;
  /** Where the two calls to action go. A button that navigates is a link; one that does not is a dead end. */
  ctaTo?: string;
  cta2To?: string;
  /** An interior page opens on its own title and its own sentence, never on the home page's headline. */
  pageTitle?: string;
  pageSub?: string;
  pageBody?: string;
  items: Item[];
  quotes: Quote[];
  faq: Faq[];
  tiers: Tier[];
  proof: string[];
  contact: string[];
  code: string[];
  legal: string;
  heads?: Record<string, string>;
};

/** One page of the site: the screen id the links point at, and the label the nav shows. */
export type PageLink = { id: string; label: string };

export type Ctx = { d: Design; brand: string; copy: Copy; photos: Photo[]; pages: PageLink[] };
export type Photo = { src: string; caption: string };

let seq = 0;
const id = (tag: string) => `sec_${tag}_${(seq += 1)}`;

const el = (type: string, name: string, style: Record<string, string>, props: Record<string, string> = {}, children: ForgeNode[] = []): ForgeNode => ({
  id: id(type.toLowerCase()),
  type,
  name,
  props,
  style,
  children,
});

const t = (text: string, style: Record<string, string>, name = text.slice(0, 20) || "Text") => el("Text", name, style, { text });

/** A page section: full width, generous vertical rhythm, its own background. */
const section = (name: string, d: Design, children: ForgeNode[], bg?: string, pad = "96px") =>
  el("Section", name, { display: "flex", flexDirection: "column", alignItems: "stretch", gap: `${d.gap}px`, width: "100%", padding: `${pad} 0`, background: bg ?? d.bg }, {}, children);

/** The measure every section shares: one container width, one gutter. */
const wrap = (d: Design, children: ForgeNode[], gap = "28px") =>
  el("Stack", "Container", { display: "flex", flexDirection: "column", alignItems: "stretch", gap, width: "100%", maxWidth: "1120px", margin: "0 auto", padding: "0 32px" }, {}, children);

const row = (d: Design, children: ForgeNode[], gap = "24px", name = "Row") =>
  el("Row", name, { display: "flex", flexDirection: "row", flexWrap: "wrap", alignItems: "stretch", gap, width: "100%" }, {}, children);

const col = (d: Design, children: ForgeNode[], width = "100%", gap = "16px", name = "Column") =>
  el("Stack", name, { display: "flex", flexDirection: "column", alignItems: "stretch", gap, width }, {}, children);

const heading = (text: string, d: Design, size: string, level = "h2") =>
  el("Heading", level === "h1" ? "Title" : "Heading", { fontFamily: d.display, fontSize: size, fontWeight: "600", lineHeight: level === "h1" ? "1.03" : "1.1", letterSpacing: "-0.02em", color: d.text }, { text, level });

const body = (text: string, d: Design, size = "17px") =>
  t(text, { fontFamily: d.body, fontSize: size, lineHeight: "1.6", color: d.muted });

const eyebrow = (text: string, d: Design) =>
  t(text.toUpperCase(), { fontFamily: d.body, fontSize: "12px", fontWeight: "600", letterSpacing: "0.12em", color: d.accent });

/** props.go is what the renderer turns into a real link to that screen, in the editor and in a shared page. */
const go = (n: ForgeNode, to?: string): ForgeNode => {
  if (to) n.props = { ...n.props, go: to };
  return n;
};

const navCta = (d: Design, copy: Copy, fallback?: string): ForgeNode => {
  const b = button(copy.cta, d, "solid");
  b.style = { ...b.style, whiteSpace: "nowrap", flexShrink: "0" };
  return go(b, copy.ctaTo ?? fallback);
};

const button = (label: string, d: Design, kind: "solid" | "ghost" = "solid") =>
  el(
    "Box",
    "Button",
    {
      display: "flex",
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      padding: "14px 22px",
      borderRadius: `${d.radius}px`,
      background: kind === "solid" ? d.accent : d.surface,
      borderColor: kind === "solid" ? d.accent : d.border,
      borderWidth: "1px",
      borderStyle: "solid",
    },
    {},
    [t(label, { fontFamily: d.body, fontSize: "15px", fontWeight: "600", color: kind === "solid" ? d.accentText : d.text })],
  );

/** Buttons for a band that is filled with the accent colour: the accent itself cannot be the button fill there. */
const bandButton = (label: string, d: Design, kind: "solid" | "ghost" = "solid") =>
  el(
    "Box",
    "Button",
    {
      display: "flex",
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      padding: "14px 22px",
      borderRadius: `${d.radius}px`,
      background: kind === "solid" ? d.accentText : "transparent",
      borderColor: d.accentText,
      borderWidth: "1px",
      borderStyle: "solid",
    },
    {},
    [t(label, { fontFamily: d.body, fontSize: "15px", fontWeight: "600", color: kind === "solid" ? d.accent : d.accentText })],
  );

const picture = (src: string, d: Design, height: string, width = "100%") =>
  el("Image", "Image", { width, height, objectFit: "cover", objectPosition: "center top", borderRadius: `${d.radius}px`, background: d.alt, overflow: "hidden" }, { src, alt: "" });

const card = (d: Design, children: ForgeNode[], pad = "28px") =>
  el(
    "Card",
    "Card",
    {
      display: "flex",
      flexDirection: "column",
      alignItems: "stretch",
      gap: "12px",
      padding: pad,
      width: "100%",
      background: d.surface,
      borderColor: d.border,
      borderWidth: "1px",
      borderStyle: "solid",
      borderRadius: `${d.radius}px`,
    },
    {},
    children,
  );

/* ------------------------------- the sections ------------------------------- */

export const SECTIONS = {
  nav(ctx: Ctx): ForgeNode {
    const { d, brand, copy, pages } = ctx;
    return el(
      "Row",
      "Nav",
      { display: "flex", flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: "24px", width: "100%", maxWidth: "1120px", margin: "0 auto", padding: "20px 32px" },
      {},
      [
        // A two word wordmark must stay on one line: without this the brand column squeezes and wraps.
        t(brand, { fontFamily: d.display, fontSize: "20px", fontWeight: "600", color: d.text, letterSpacing: "-0.01em", whiteSpace: "nowrap" }, "Brand"),
        row(d, pages.map((p) => go(t(p.label, { fontFamily: d.body, fontSize: "15px", color: d.muted }, p.label), p.id)), "28px", "Links"),
        // The nav action is one line at every width: as a flex child it was being squeezed and broke
        // "Book a table" across two lines in the corner of every page.
        navCta(d, copy, pages[0]?.id),
      ],
    );
  },

  heroSplit(ctx: Ctx): ForgeNode {
    const { d, copy, photos } = ctx;
    const media = photos[0] ? [picture(photos[0].src, d, "440px")] : [];
    return section(
      "Hero split",
      d,
      [
        wrap(d, [
          row(d, [
            col(d, [eyebrow(copy.eyebrow, d), heading(copy.headline, d, "56px", "h1"), body(copy.sub, d, "18px"), row(d, [go(button(copy.cta, d), copy.ctaTo), go(button(copy.cta2, d, "ghost"), copy.cta2To)], "12px", "Actions")], media.length ? "48%" : "100%", "20px", "Hero copy"),
            ...(media.length ? [col(d, media, "48%", "16px", "Hero media")] : []),
          ], "4%"),
        ]),
      ],
      d.bg,
      "72px",
    );
  },

  heroCentered(ctx: Ctx): ForgeNode {
    const { d, copy, photos } = ctx;
    // Without a photograph the hero closes on its own buttons instead of leaving a hole under the type.
    const has = Boolean(photos[0]);
    return section(
      "Hero centered",
      d,
      [
        wrap(d, [
          col(
            d,
            [
              eyebrow(copy.eyebrow, d),
              heading(copy.headline, d, "60px", "h1"),
              body(copy.sub, d, "19px"),
              row(d, [go(button(copy.cta, d), copy.ctaTo), go(button(copy.cta2, d, "ghost"), copy.cta2To)], "12px", "Actions"),
            ],
            "760px",
            "20px",
            "Hero copy",
          ),
          ...(has ? [picture(photos[0].src, d, "420px")] : []),
        ], has ? "36px" : "8px"),
      ],
      d.bg,
      has ? "80px" : "52px",
    );
  },

  heroBand(ctx: Ctx): ForgeNode {
    const { d, copy, photos } = ctx;
    return section(
      "Hero band",
      d,
      [
        wrap(d, [
          row(d, [
            col(d, [eyebrow(copy.eyebrow, d), heading(copy.headline, d, "52px", "h1"), body(copy.sub, d, "18px"), row(d, [go(button(copy.cta, d), copy.ctaTo), go(button(copy.cta2, d, "ghost"), copy.cta2To)], "12px", "Actions")], photos[1] ? "52%" : "100%", "18px", "Hero copy"),
            ...(photos[1] ? [col(d, [picture(photos[1].src, d, "360px")], "44%", "16px", "Hero media")] : []),
          ], "4%"),
        ]),
      ],
      d.alt,
      "72px",
    );
  },

  proof(ctx: Ctx): ForgeNode {
    const { d, copy } = ctx;
    return section(
      "Proof strip",
      d,
      [
        wrap(d, [
          row(
            d,
            copy.proof.map((line) => t(line, { fontFamily: d.body, fontSize: "13px", fontWeight: "600", letterSpacing: "0.1em", color: d.muted, textTransform: "uppercase" })),
            "40px",
            "Proof",
          ),
        ], "12px"),
      ],
      d.surface,
      "40px",
    );
  },

  features(ctx: Ctx): ForgeNode {
    const { d, copy } = ctx;
    return section(
      "Features",
      d,
      [
        wrap(d, [
          col(d, [eyebrow(copy.eyebrow, d), heading(copy.heads?.features ?? copy.headline, d, "38px")], "640px", "12px", "Section head"),
          row(
            d,
            copy.items.slice(0, 3).map((item) =>
              el("Card", "Card", { display: "flex", flexDirection: "column", gap: "10px", padding: "28px", width: "31%", background: d.surface, borderColor: d.border, borderWidth: "1px", borderStyle: "solid", borderRadius: `${d.radius}px` }, {}, [
                t(item.title, { fontFamily: d.display, fontSize: "20px", fontWeight: "600", color: d.text, lineHeight: "1.25" }),
                body(item.body, d, "15px"),
              ]),
            ),
            "3.5%",
          ),
        ], "40px"),
      ],
      d.bg,
    );
  },

  splits(ctx: Ctx): ForgeNode {
    const { d, copy, photos } = ctx;
    const pair = (item: Item, src: string | undefined, flip: boolean) => {
      const media = src ? [col(d, [picture(src, d, "340px")], "46%", "16px", "Media")] : [];
      const text = col(d, [heading(item.title, d, "32px"), body(item.body, d), row(d, [go(button(copy.cta2, d, "ghost"), copy.cta2To)], "12px", "Actions")], media.length ? "46%" : "100%", "16px", "Copy");
      return row(d, flip && media.length ? [media[0], text] : [text, ...media], "8%", "Split");
    };
    return section("Splits", d, [wrap(d, [pair(copy.items[1] ?? copy.items[0], photos[0]?.src, false), pair(copy.items[2] ?? copy.items[0], photos[1]?.src, true)], "72px")], d.alt);
  },

  gallery(ctx: Ctx): ForgeNode {
    const { d, copy, photos } = ctx;
    const tiles = photos.slice(0, 3);
    return section(
      "Gallery",
      d,
      [
        wrap(d, [
          row(d, [col(d, [eyebrow(copy.eyebrow, d), heading(copy.heads?.gallery ?? "Selected work", d, "38px")], "70%", "12px", "Section head")], "0", "Head row"),
          row(
            d,
            tiles.map((photo) =>
              col(d, [picture(photo.src, d, "320px"), t(photo.caption, { fontFamily: d.body, fontSize: "15px", fontWeight: "600", color: d.text, lineHeight: "1.4" })], "31%", "10px", "Tile"),
            ),
            "3.5%",
          ),
        ], "32px"),
      ],
      d.bg,
    );
  },

  priceList(ctx: Ctx): ForgeNode {
    const { d, copy } = ctx;
    return section(
      "Price list",
      d,
      [
        wrap(d, [
          col(d, [eyebrow(copy.eyebrow, d), heading(copy.heads?.priceList ?? "Menu", d, "38px")], "640px", "12px", "Section head"),
          ...copy.items.slice(1, 6).map((item) =>
            el(
              "Row",
              "Menu row",
              { display: "flex", flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: "24px", width: "100%", padding: "18px 0", borderColor: d.border, borderWidth: "0px", borderStyle: "solid" },
              {},
              [
                col(d, [t(item.title, { fontFamily: d.display, fontSize: "19px", fontWeight: "600", color: d.text }), body(item.body, d, "14px")], "70%", "4px", "Dish"),
                t(item.meta ?? "", { fontFamily: d.body, fontSize: "15px", color: d.muted }),
              ],
            ),
          ),
        ], "8px"),
      ],
      d.alt,
    );
  },

  testimonial(ctx: Ctx): ForgeNode {
    const { d, copy } = ctx;
    const q = copy.quotes[0];
    return section(
      "Testimonial",
      d,
      [
        wrap(d, [
          t(`"${q.quote}"`, { fontFamily: d.display, fontSize: "30px", lineHeight: "1.35", color: d.text, letterSpacing: "-0.01em" }),
          row(d, [t(q.name, { fontFamily: d.body, fontSize: "15px", fontWeight: "600", color: d.text }), t(q.role, { fontFamily: d.body, fontSize: "15px", color: d.muted })], "10px", "Attribution"),
        ], "24px"),
      ],
      d.surface,
    );
  },

  pricing(ctx: Ctx): ForgeNode {
    const { d, copy } = ctx;
    return section(
      "Pricing",
      d,
      [
        wrap(d, [
          col(d, [eyebrow(copy.eyebrow, d), heading(copy.heads?.pricing ?? "Plans", d, "38px")], "640px", "12px", "Section head"),
          row(
            d,
            copy.tiers.slice(0, 3).map((tier, i) =>
              el("Card", "Tier", { display: "flex", flexDirection: "column", gap: "12px", padding: "30px", width: "31%", background: i === 1 ? d.alt : d.surface, borderColor: i === 1 ? d.accent : d.border, borderWidth: "1px", borderStyle: "solid", borderRadius: `${d.radius}px` }, {}, [
                t(tier.name, { fontFamily: d.display, fontSize: "22px", fontWeight: "600", color: d.text }),
                t(tier.note, { fontFamily: d.body, fontSize: "15px", color: d.muted }),
                ...tier.features.map((f) => t(f, { fontFamily: d.body, fontSize: "15px", color: d.text, lineHeight: "1.5" })),
                go(button(copy.cta, d, i === 1 ? "solid" : "ghost"), copy.ctaTo),
              ]),
            ),
            "3.5%",
          ),
        ], "40px"),
      ],
      d.bg,
    );
  },

  faq(ctx: Ctx): ForgeNode {
    const { d, copy } = ctx;
    return section(
      "FAQ",
      d,
      [
        wrap(d, [
          col(d, [eyebrow(copy.eyebrow, d), heading(copy.heads?.faq ?? "Questions", d, "38px")], "640px", "12px", "Section head"),
          ...copy.faq.slice(0, 4).map((f) =>
            col(d, [t(f.q, { fontFamily: d.display, fontSize: "19px", fontWeight: "600", color: d.text }), body(f.a, d, "15px")], "100%", "8px", "QA"),
          ),
        ], "28px"),
      ],
      d.alt,
    );
  },

  cta(ctx: Ctx): ForgeNode {
    const { d, copy } = ctx;
    return section(
      "CTA band",
      d,
      [
        wrap(d, [
          col(d, [(() => { const h = heading(copy.heads?.cta ?? copy.headline, d, "40px", "h2"); h.style = { ...h.style, color: d.accentText }; return h; })(), t(copy.heads?.ctaSub ?? copy.sub, { fontFamily: d.body, fontSize: "17px", lineHeight: "1.6", color: d.accentText, opacity: "0.9" })], "640px", "16px", "CTA copy"),
          row(d, [go(bandButton(copy.cta, d), copy.ctaTo), go(bandButton(copy.cta2, d, "ghost"), copy.cta2To)], "12px", "Actions"),
        ], "24px"),
      ],
      d.accent,
    );
  },

  articles(ctx: Ctx): ForgeNode {
    const { d, copy, photos } = ctx;
    const entries = photos.slice(0, 3);
    return section(
      "Articles",
      d,
      [
        wrap(d, [
          col(d, [eyebrow(copy.eyebrow, d), heading(copy.heads?.articles ?? "Latest", d, "38px")], "640px", "12px", "Section head"),
          row(
            d,
            entries.map((photo) =>
              col(d, [picture(photo.src, d, "220px"), t(photo.caption, { fontFamily: d.display, fontSize: "19px", fontWeight: "600", color: d.text, lineHeight: "1.3" })], "31%", "12px", "Entry"),
            ),
            "3.5%",
          ),
        ], "32px"),
      ],
      d.bg,
    );
  },

  contact(ctx: Ctx): ForgeNode {
    const { d, copy } = ctx;
    return section(
      "Contact",
      d,
      [
        wrap(d, [
          row(d, [
            col(d, [eyebrow(copy.eyebrow, d), heading(copy.heads?.contact ?? "Visit", d, "34px"), body(copy.sub, d, "16px")], "52%", "16px", "Contact copy"),
            col(d, copy.contact.map((line) => t(line, { fontFamily: d.body, fontSize: "16px", color: d.text, lineHeight: "1.7" })), "44%", "8px", "Details"),
          ], "4%"),
          row(d, [button(copy.cta, d)], "12px", "Actions"),
        ], "24px"),
      ],
      d.alt,
    );
  },

  code(ctx: Ctx): ForgeNode {
    const { d, copy } = ctx;
    return section(
      "Code",
      d,
      [
        wrap(d, [
          col(d, [eyebrow(copy.eyebrow, d), heading(copy.heads?.code ?? "Quickstart", d, "34px"), body(copy.pageBody || copy.sub, d, "16px")], "100%", "12px", "Section head"),
          el(
            "Box",
            "Code block",
            { display: "flex", flexDirection: "column", gap: "6px", width: "100%", padding: "24px", borderRadius: `${d.radius}px`, background: d.dark ? "#0a0d12" : "#14161b" },
            {},
            copy.code.map((line) => t(line, { fontFamily: "'Menlo', 'Consolas', monospace", fontSize: "13.5px", lineHeight: "1.7", color: "#e6edf3" })),
          ),
        ], "24px"),
      ],
      d.bg,
    );
  },

  footer(ctx: Ctx): ForgeNode {
    const { d, brand, copy, pages } = ctx;
    // Only pages that exist become links. A footer column of words that look like links and go nowhere
    // is the same broken promise as a nav item that does nothing, so the other columns are plain text.
    const columns: ForgeNode[] = [
      col(
        d,
        [
          t("PAGES", { fontFamily: d.body, fontSize: "12px", fontWeight: "600", letterSpacing: "0.1em", color: d.muted }),
          ...pages.map((p) => go(t(p.label, { fontFamily: d.body, fontSize: "14px", color: d.text, lineHeight: "1.9" }, p.label), p.id)),
        ],
        "22%",
        "6px",
        "Column",
      ),
    ];
    if (copy.contact.length) {
      columns.push(
        col(
          d,
          [
            t("CONTACT", { fontFamily: d.body, fontSize: "12px", fontWeight: "600", letterSpacing: "0.1em", color: d.muted }),
            ...copy.contact.map((line) => t(line, { fontFamily: d.body, fontSize: "14px", color: d.muted, lineHeight: "1.9" })),
          ],
          "30%",
          "6px",
          "Column",
        ),
      );
    }
    return section(
      "Footer",
      d,
      [
        wrap(d, [
          row(d, [col(d, [t(brand, { fontFamily: d.display, fontSize: "20px", fontWeight: "600", color: d.text })], "28%", "8px", "Brand"), ...columns], "4%"),
          t(copy.legal, { fontFamily: d.body, fontSize: "13px", color: d.muted }),
        ], "36px"),
      ],
      d.surface,
      "56px",
    );
  },

  /** An interior page opens on its own h1, so every page has exactly one and none repeats the home headline. */
  pageHead(ctx: Ctx): ForgeNode {
    const { d, copy } = ctx;
    return section(
      "Page head",
      d,
      [
        wrap(d, [
          col(d, [eyebrow(copy.eyebrow, d), heading(copy.pageTitle ?? copy.headline, d, "54px", "h1"), body(copy.pageSub ?? copy.sub, d, "19px")], "820px", "18px", "Page copy"),
        ], "8px"),
      ],
      d.bg,
      "64px",
    );
  },

  /** The long form of the story: real paragraphs beside one photograph, for an about page. */
  story(ctx: Ctx): ForgeNode {
    const { d, copy, photos } = ctx;
    const paras = (copy.pageBody ?? copy.sub).split("\n\n").filter((p) => p.trim());
    const media = photos[0]
      ? [col(d, [picture(photos[0].src, d, "400px"), t(photos[0].caption, { fontFamily: d.body, fontSize: "14px", color: d.muted, lineHeight: "1.5" })], "42%", "10px", "Media")]
      : [];
    return section(
      "Story",
      d,
      [
        wrap(d, [
          row(d, [
            col(d, [heading(copy.heads?.story ?? "The story", d, "34px"), ...paras.map((p) => body(p, d, "17px"))], media.length ? "52%" : "760px", "16px", "Story copy"),
            ...media,
          ], "6%"),
        ], "20px"),
      ],
      d.alt,
    );
  },

  /** A dated changelog: the date is the row's own column, so the entries read as a history. */
  entries(ctx: Ctx): ForgeNode {
    const { d, copy } = ctx;
    return section(
      "Changelog",
      d,
      [
        wrap(d, [
          col(d, [eyebrow(copy.eyebrow, d), heading(copy.heads?.entries ?? "Changelog", d, "38px")], "640px", "12px", "Section head"),
          ...copy.items.slice(0, 5).map((item) =>
            el(
              "Row",
              "Entry",
              { display: "flex", flexDirection: "row", alignItems: "flex-start", gap: "28px", width: "100%", padding: "22px 0", borderBottomWidth: "1px", borderColor: d.border, borderStyle: "solid" },
              {},
              [
                t(item.meta ?? "", { fontFamily: d.body, fontSize: "12.5px", fontWeight: "600", letterSpacing: "0.08em", textTransform: "uppercase", color: d.muted, width: "150px" }),
                col(d, [t(item.title, { fontFamily: d.display, fontSize: "20px", fontWeight: "600", color: d.text }), body(item.body, d, "15px")], "72%", "6px", "Entry copy"),
              ],
            ),
          ),
        ], "8px"),
      ],
      d.bg,
    );
  },

  /** A reference list: the signature on the left in monospace, the description on the right. */
  endpoints(ctx: Ctx): ForgeNode {
    const { d, copy } = ctx;
    return section(
      "Endpoints",
      d,
      [
        wrap(d, [
          col(d, [eyebrow(copy.eyebrow, d), heading(copy.heads?.endpoints ?? "Reference", d, "38px")], "640px", "12px", "Section head"),
          ...copy.items.slice(0, 6).map((item) =>
            el(
              "Row",
              "Endpoint",
              { display: "flex", flexDirection: "row", alignItems: "flex-start", gap: "28px", width: "100%", padding: "20px 0", borderBottomWidth: "1px", borderColor: d.border, borderStyle: "solid" },
              {},
              [
                t(item.title, { fontFamily: "'Menlo', 'Consolas', monospace", fontSize: "13.5px", fontWeight: "600", color: d.text, width: "40%", lineHeight: "1.6" }),
                col(d, [body(item.body, d, "15px"), ...(item.meta ? [t(item.meta, { fontFamily: d.body, fontSize: "13px", color: d.muted })] : [])], "56%", "4px", "Endpoint copy"),
              ],
            ),
          ),
        ], "8px"),
      ],
      d.alt,
    );
  },
} as const;

export type SectionName = keyof typeof SECTIONS;
