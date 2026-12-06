import type { ForgeNode, Styles } from "../types";
import { ELEMENTS } from "../registry";

/**
 * The vocabulary the piece catalogue is written in.
 *
 * Every piece is a plain node tree of registered element types, exactly like the elements in
 * element-styles.ts, so it inserts, takes children, drags and exports with no new machinery.
 * Colours are the project theme's own tokens: when a piece lands in a project, retheme() maps
 * them onto that project's palette. Anything a piece needs beyond a token (a status dot, a chart
 * bar) is drawn as shape and weight, so a re-coloured piece never loses its meaning.
 */
export const C = {
  canvas: "#0a0a0d",
  surface: "#101014",
  raised: "#1b1b21",
  border: "#26262e",
  line: "#1f1f26",
  text: "#f2f2f4",
  muted: "#8a8a93",
  dim: "#6b6b76",
  accent: "#f3f3f5",
  onAccent: "#0a0a0c",
  green: "#3ecf8e",
  amber: "#f0b429",
  red: "#ef5b5b",
} as const;

let seq = 0;
const pid = (type: string) => `${type.toLowerCase().slice(0, 4)}_k${(++seq).toString(36)}`;

/** A node of a registered type, with registry defaults under the piece's own style and props. */
export function n(
  type: string,
  name: string,
  style: Styles = {},
  children: ForgeNode[] = [],
  props: Record<string, string> = {},
): ForgeNode {
  const def = ELEMENTS[type];
  if (!def) throw new Error(`piece used an unregistered element: ${type}`);
  return {
    id: pid(type),
    type,
    name,
    props: { ...(def.defaults.props ?? {}), ...props },
    style: { ...(def.defaults.style ?? {}), ...style },
    children,
  };
}

const short = (text: string) => (text.length > 24 ? `${text.slice(0, 21)}...` : text) || "Text";

export const t = (text: string, style: Styles = {}, name?: string) =>
  n("Text", name ?? short(text), { color: C.muted, fontSize: "11px", lineHeight: "1.5", ...style }, [], { text });

export const h = (text: string, style: Styles = {}, name?: string) =>
  n("Heading", name ?? short(text), { color: C.text, fontSize: "14px", fontWeight: "600", lineHeight: "1.3", ...style }, [], {
    text,
    level: "h3",
  });

export const icon = (name: string, style: Styles = {}, label?: string) =>
  n("Icon", label ?? `${name} icon`, { width: "14px", height: "14px", color: C.muted, ...style }, [], { name });

export const btn = (text: string, style: Styles = {}, props: Record<string, string> = {}) =>
  n(
    "Button",
    short(text),
    {
      background: C.accent,
      color: C.onAccent,
      borderWidth: "0px",
      borderRadius: "8px",
      fontSize: "11px",
      fontWeight: "600",
      paddingX: "12px",
      paddingY: "7px",
      ...style,
    },
    [],
    { text, ...props },
  );

export const ghostBtn = (text: string, style: Styles = {}) =>
  btn(text, { background: "transparent", color: C.text, borderWidth: "1px", borderColor: C.border, fontWeight: "500", ...style });

export const quietBtn = (text: string, style: Styles = {}) =>
  btn(text, { background: "transparent", color: C.muted, borderWidth: "0px", fontWeight: "500", paddingX: "8px", ...style });

/** A square button holding one icon: the workhorse of every toolbar. */
export const iconBtn = (name: string, style: Styles = {}) =>
  n(
    "Box",
    `${name} button`,
    {
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      width: "24px",
      height: "24px",
      borderRadius: "6px",
      borderWidth: "1px",
      borderColor: C.border,
      background: C.surface,
      ...style,
    },
    [icon(name, { width: "12px", height: "12px", color: C.muted })],
  );

export const badge = (text: string, style: Styles = {}) =>
  n(
    "Badge",
    short(text),
    {
      background: C.surface,
      borderColor: C.border,
      borderWidth: "1px",
      color: C.muted,
      fontSize: "9px",
      paddingX: "7px",
      paddingY: "2px",
      borderRadius: "999px",
      ...style,
    },
    [],
    { text },
  );

export const chip = (text: string, active = false, style: Styles = {}) =>
  n(
    "Box",
    `${text} chip`,
    {
      display: "inline-flex",
      alignItems: "center",
      gap: "5px",
      paddingX: "9px",
      paddingY: "4px",
      borderRadius: "999px",
      borderWidth: "1px",
      borderColor: active ? C.accent : C.border,
      background: active ? C.accent : "transparent",
      ...style,
    },
    [t(text, { fontSize: "10px", color: active ? C.onAccent : C.muted, fontWeight: active ? "600" : "500" })],
  );

export const input = (placeholder: string, style: Styles = {}) =>
  n(
    "Input",
    placeholder,
    {
      width: "100%",
      background: C.surface,
      borderColor: C.border,
      borderWidth: "1px",
      borderRadius: "8px",
      color: C.muted,
      fontSize: "11px",
      paddingX: "10px",
      paddingY: "8px",
      ...style,
    },
    [],
    { placeholder },
  );

/** A labelled field: the label, the control, and an optional hint under it. */
export const field = (label: string, placeholder: string, hint?: string, style: Styles = {}) =>
  n("Stack", `${label} field`, { gap: "5px", width: "100%", ...style }, [
    t(label, { fontSize: "10px", color: C.muted, fontWeight: "500" }),
    input(placeholder),
    ...(hint ? [t(hint, { fontSize: "9px", color: C.dim })] : []),
  ]);

export const divider = (style: Styles = {}) => n("Divider", "Divider", { background: C.line, height: "1px", width: "100%", ...style });

export const avatar = (initials: string, size = "22px", style: Styles = {}) =>
  n(
    "Box",
    `Avatar ${initials}`,
    {
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      width: size,
      height: size,
      flex: "none",
      borderRadius: "999px",
      background: C.raised,
      borderWidth: "1px",
      borderColor: C.border,
      ...style,
    },
    [t(initials, { fontSize: "8.5px", fontWeight: "600", color: C.muted, letterSpacing: "0.02em" })],
  );

export const avatarStack = (initials: string[], size = "20px") =>
  n(
    "Row",
    "Avatar group",
    { gap: "0px", alignItems: "center", width: "fit-content" },
    initials.map((i) => avatar(i, size, { marginLeft: "-6px", borderColor: C.surface })),
  );

export const toggle = (on = true) =>
  n(
    "Box",
    on ? "Toggle on" : "Toggle off",
    {
      display: "flex",
      alignItems: "center",
      justifyContent: on ? "flex-end" : "flex-start",
      width: "28px",
      height: "16px",
      flex: "none",
      padding: "2px",
      borderRadius: "999px",
      background: on ? C.accent : C.raised,
      borderWidth: on ? "0px" : "1px",
      borderColor: C.border,
    },
    [n("Box", "Knob", { width: "12px", height: "12px", borderRadius: "999px", background: on ? C.onAccent : C.dim })],
  );

export const checkbox = (on = true) =>
  n(
    "Box",
    on ? "Checkbox checked" : "Checkbox",
    {
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      width: "13px",
      height: "13px",
      flex: "none",
      borderRadius: "4px",
      background: on ? C.accent : "transparent",
      borderWidth: on ? "0px" : "1px",
      borderColor: C.border,
    },
    on ? [icon("check", { width: "9px", height: "9px", color: C.onAccent })] : [],
  );

export const radio = (on = false) =>
  n(
    "Box",
    on ? "Radio selected" : "Radio",
    {
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      width: "13px",
      height: "13px",
      flex: "none",
      borderRadius: "999px",
      borderWidth: "1.5px",
      borderColor: on ? C.accent : C.border,
    },
    on ? [n("Box", "Radio dot", { width: "6px", height: "6px", borderRadius: "999px", background: C.accent })] : [],
  );

export const dot = (color: string = C.green, size = "6px") =>
  n("Box", "Status dot", { width: size, height: size, flex: "none", borderRadius: "999px", background: color });

export const bar = (width: string, color: string = C.raised, height = "5px") =>
  n("Box", "Bar", { width, height, flex: "none", borderRadius: "999px", background: color });

export const skeleton = (width: string, height = "8px", style: Styles = {}) =>
  n("Box", "Skeleton", { width, height, borderRadius: "4px", background: C.raised, opacity: "0.7", ...style });

export const kbd = (label: string) =>
  n(
    "Box",
    `Key ${label}`,
    {
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      width: "16px",
      paddingX: "4px",
      paddingY: "1px",
      borderRadius: "4px",
      borderWidth: "1px",
      borderColor: C.border,
      background: C.surface,
    },
    [t(label, { fontSize: "8.5px", color: C.dim, fontWeight: "500" })],
  );

export const panel = (name: string, children: ForgeNode[], style: Styles = {}) =>
  n(
    "Card",
    name,
    {
      display: "flex",
      flexDirection: "column",
      width: "320px",
      padding: "14px",
      gap: "10px",
      background: C.surface,
      borderWidth: "1px",
      borderColor: C.border,
      borderRadius: "12px",
      ...style,
    },
    children,
  );

export const row = (name: string, children: ForgeNode[], style: Styles = {}) =>
  n("Row", name, { display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", width: "100%", ...style }, children);

export const stack = (name: string, children: ForgeNode[], style: Styles = {}) =>
  n("Stack", name, { display: "flex", flexDirection: "column", gap: "8px", width: "100%", ...style }, children);

export const grid = (name: string, children: ForgeNode[], columns = "2", style: Styles = {}) =>
  n("Grid", name, { display: "grid", gridColumns: columns, gap: "8px", width: "100%", ...style }, children);

/** A section caption inside a panel: small, quiet, above its group of rows. */
export const caption = (text: string) =>
  t(text, { fontSize: "9px", fontWeight: "600", letterSpacing: "0.08em", textTransform: "uppercase", color: C.dim });

/** One sidebar or menu row. */
export const navRow = (
  label: string,
  opts: { iconName?: string; active?: boolean; count?: string; chevron?: boolean; danger?: boolean; style?: Styles } = {},
) => {
  const { iconName, active, count, chevron, danger, style } = opts;
  return n(
    "Row",
    label,
    {
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      gap: "8px",
      width: "100%",
      paddingX: "8px",
      paddingY: "6px",
      borderRadius: "7px",
      background: active ? C.raised : "transparent",
      ...style,
    },
    [
      n("Row", "Leading", { gap: "7px", alignItems: "center", width: "fit-content" }, [
        ...(iconName ? [icon(iconName, { width: "12px", height: "12px", color: active ? C.text : C.muted })] : []),
        t(label, { fontSize: "10.5px", color: danger ? C.red : active ? C.text : C.muted, fontWeight: active ? "600" : "500" }),
      ]),
      n("Row", "Trailing", { gap: "6px", alignItems: "center", width: "fit-content" }, [
        ...(count ? [badge(count, { fontSize: "8.5px", paddingX: "5px", paddingY: "0px" })] : []),
        ...(chevron ? [icon("chevron-right", { width: "10px", height: "10px", color: C.dim })] : []),
      ]),
    ],
  );
};

/** A list row with a leading icon tile, a title and a subtitle, and an optional trailing element. */
export const listRow = (
  name: string,
  title: string,
  subtitle: string | null,
  opts: { iconName?: string; trailing?: ForgeNode[]; style?: Styles } = {},
) => {
  const { iconName, trailing, style } = opts;
  return n(
    "Row",
    name,
    { display: "flex", alignItems: "center", justifyContent: "space-between", gap: "9px", width: "100%", ...style },
    [
      n("Row", "Leading", { gap: "8px", alignItems: "center", width: "100%" }, [
        ...(iconName
          ? [
              n(
                "Box",
                "Icon tile",
                {
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: "24px",
                  height: "24px",
                  flex: "none",
                  borderRadius: "7px",
                  background: C.raised,
                },
                [icon(iconName, { width: "12px", height: "12px", color: C.muted })],
              ),
            ]
          : []),
        n("Stack", "Text", { gap: "1px", width: "100%" }, [
          t(title, { fontSize: "10.5px", color: C.text, fontWeight: "500" }),
          ...(subtitle ? [t(subtitle, { fontSize: "9px", color: C.dim })] : []),
        ]),
      ]),
      ...(trailing ?? []),
    ],
  );
};

/** A single stat: caption, value, delta. The unit every dashboard is built from. */
export const statBlock = (
  label: string,
  value: string,
  delta?: string,
  opts: { width?: string; style?: Styles } = {},
) => {
  const { width, style } = opts;
  return n(
    "Card",
    `${label} stat`,
    {
      display: "flex",
      flexDirection: "column",
      gap: "3px",
      width: width ?? "100%",
      padding: "10px",
      background: C.surface,
      borderWidth: "1px",
      borderColor: C.border,
      borderRadius: "10px",
      ...style,
    },
    [
      t(label, { fontSize: "9px", color: C.dim, fontWeight: "500" }),
      h(value, { fontSize: "17px", fontWeight: "600", letterSpacing: "-0.01em" }),
      ...(delta ? [t(delta, { fontSize: "9px", color: C.muted })] : []),
    ],
  );
};

/** A row of bars, drawn from node heights: the smallest honest chart the tree can hold. */
export const sparkbars = (heights: string[], width = "100%", height = "40px") =>
  n(
    "Row",
    "Sparkline",
    { display: "flex", alignItems: "flex-end", gap: "3px", width, height, justifyContent: "space-between" },
    heights.map((value, index) =>
      n("Box", `Bar ${index + 1}`, {
        flex: "1",
        height: value,
        borderRadius: "2px 2px 0px 0px",
        background: index === heights.length - 1 ? C.accent : C.raised,
      }),
    ),
  );

export const progress = (pct: string, style: Styles = {}) =>
  n("Box", "Progress track", { width: "100%", height: "5px", borderRadius: "999px", background: C.raised, overflow: "hidden", ...style }, [
    n("Box", "Progress fill", { width: pct, height: "100%", borderRadius: "999px", background: C.accent }),
  ]);

/** A window-like frame: a small chrome bar over a body. Chat, editors and previews start here. */
export const frame = (name: string, chrome: ForgeNode[], body: ForgeNode, style: Styles = {}) =>
  n(
    "Card",
    name,
    {
      display: "flex",
      flexDirection: "column",
      width: "320px",
      padding: "0px",
      gap: "0px",
      background: C.surface,
      borderWidth: "1px",
      borderColor: C.border,
      borderRadius: "12px",
      overflow: "hidden",
      ...style,
    },
    [
      n(
        "Row",
        "Frame header",
        {
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "8px",
          width: "100%",
          paddingX: "12px",
          paddingY: "9px",
          borderBottomWidth: "1px",
          borderColor: C.line,
        },
        chrome,
      ),
      body,
    ],
  );

/** Composer / input bar pinned at the bottom of a chat or comment panel. */
export const composer = (placeholder: string, style: Styles = {}) =>
  n(
    "Row",
    "Composer",
    {
      display: "flex",
      alignItems: "center",
      gap: "7px",
      width: "100%",
      paddingX: "10px",
      paddingY: "9px",
      borderTopWidth: "1px",
      borderColor: C.line,
      ...style,
    },
    [
      iconBtn("plus", { width: "22px", height: "22px", background: "transparent" }),
      input(placeholder, { flex: "1", paddingY: "6px", fontSize: "10.5px" }),
      iconBtn("send", { width: "22px", height: "22px", background: C.accent, borderColor: C.accent }),
    ],
  );

export type PieceVariant = { id: string; name: string; build: () => ForgeNode };
export type PieceKind = { id: string; name: string; blurb: string; variants: PieceVariant[] };

/** Collect a kind's variants from a plain list of builders, keeping ids stable. */
export const variants = (kindId: string, list: { name: string; build: () => ForgeNode }[]): PieceVariant[] =>
  list.map((item, index) => ({ id: `${kindId}-${index + 1}`, name: item.name, build: item.build }));
