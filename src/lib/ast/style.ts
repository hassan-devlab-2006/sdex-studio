import type { CSSProperties } from "react";
import type { Styles } from "./types";

type Rule = {
  tw: (value: string) => string | null;
  css: (value: string) => [string, string] | null;
};

const same = (prefix: string, prop: string): Rule => ({
  tw: (v) => (v ? `${prefix}-[${v.replace(/\s+/g, "_")}]` : null),
  css: (v) => (v ? [prop, v] : null),
});

const CHOICES: Record<string, { tw: Record<string, string>; css?: Record<string, string> }> = {
  display: {
    tw: { flex: "flex", grid: "grid", block: "block", "inline-block": "inline-block", none: "hidden" },
    css: { flex: "flex", grid: "grid", block: "block", "inline-block": "inline-block", none: "none" },
  },
  flexDirection: {
    tw: { row: "flex-row", column: "flex-col" },
    css: { row: "row", column: "column" },
  },
  alignItems: {
    tw: { "flex-start": "items-start", start: "items-start", center: "items-center", "flex-end": "items-end", end: "items-end", stretch: "items-stretch", baseline: "items-baseline" },
    css: { start: "flex-start", end: "flex-end" },
  },
  justifyContent: {
    tw: { "flex-start": "justify-start", start: "justify-start", center: "justify-center", "flex-end": "justify-end", end: "justify-end", "space-between": "justify-between", between: "justify-between", "space-around": "justify-around" },
    css: { start: "flex-start", end: "flex-end", between: "space-between" },
  },
  flexWrap: { tw: { wrap: "flex-wrap", nowrap: "flex-nowrap" }, css: { wrap: "wrap", nowrap: "nowrap" } },
  textAlign: {
    tw: { left: "text-left", center: "text-center", right: "text-right", justify: "text-justify" },
    css: { left: "left", center: "center", right: "right", justify: "justify" },
  },
  textTransform: { tw: { uppercase: "uppercase", lowercase: "lowercase", capitalize: "capitalize" }, css: { uppercase: "uppercase", lowercase: "lowercase", capitalize: "capitalize" } },
  overflow: { tw: { hidden: "overflow-hidden", auto: "overflow-auto", visible: "overflow-visible" }, css: { hidden: "hidden", auto: "auto", visible: "visible" } },
  position: { tw: { relative: "relative", absolute: "absolute", fixed: "fixed", sticky: "sticky" }, css: { relative: "relative", absolute: "absolute", fixed: "fixed", sticky: "sticky" } },
  flex: { tw: { "1": "flex-1", auto: "flex-auto", none: "flex-none" }, css: { "1": "1 1 0%", auto: "1 1 auto", none: "none" } },
  cursor: { tw: { pointer: "cursor-pointer", default: "cursor-default" }, css: { pointer: "pointer", default: "default" } },
  whiteSpace: { tw: { nowrap: "whitespace-nowrap", normal: "whitespace-normal", pre: "whitespace-pre" }, css: { nowrap: "nowrap", normal: "normal", pre: "pre" } },
  objectFit: { tw: { cover: "object-cover", contain: "object-contain", fill: "object-fill", none: "object-none" }, css: { cover: "cover", contain: "contain", fill: "fill", none: "none" } },
};

const RULES: Record<string, Rule> = {
  background: {
    tw: (v) => (v ? `bg-[${v.replace(/\s+/g, "_")}]` : null),
    css: (v) => (v ? ["background", v] : null),
  },
  color: {
    tw: (v) => (v ? `text-[${v.replace(/\s+/g, "_")}]` : null),
    css: (v) => (v ? ["color", v] : null),
  },
  borderColor: {
    tw: (v) => (v ? `border-[${v.replace(/\s+/g, "_")}]` : null),
    css: (v) => (v ? ["borderColor", v] : null),
  },
  objectPosition: {
    tw: (v) => (v ? `object-[${v.replace(/\s+/g, "_")}]` : null),
    css: (v) => (v ? ["objectPosition", v] : null),
  },
  borderWidth: {
    tw: (v) => (v ? `border-[${v}]` : null),
    css: (v) => (v ? ["borderWidth", v] : null),
  },
  borderTopWidth: same("border-t", "borderTopWidth"),
  borderRightWidth: same("border-r", "borderRightWidth"),
  borderBottomWidth: same("border-b", "borderBottomWidth"),
  borderLeftWidth: same("border-l", "borderLeftWidth"),
  borderStyle: {
    tw: () => null,
    css: (v) => (v ? ["borderStyle", v] : null),
  },
  borderRadius: {
    tw: (v) => (v ? `rounded-[${v}]` : null),
    css: (v) => (v ? ["borderRadius", v] : null),
  },
  padding: same("p", "padding"),
  paddingX: same("px", "paddingLeft"),
  paddingY: same("py", "paddingTop"),
  paddingTop: same("pt", "paddingTop"),
  paddingRight: same("pr", "paddingRight"),
  paddingBottom: same("pb", "paddingBottom"),
  paddingLeft: same("pl", "paddingLeft"),
  margin: same("m", "margin"),
  marginTop: same("mt", "marginTop"),
  marginBottom: same("mb", "marginBottom"),
  marginLeft: same("ml", "marginLeft"),
  marginRight: same("mr", "marginRight"),
  gap: same("gap", "gap"),
  width: same("w", "width"),
  height: same("h", "height"),
  minHeight: same("min-h", "minHeight"),
  maxWidth: same("max-w", "maxWidth"),
  fontFamily: {
    tw: (v) => (v ? `[font-family:${v.replace(/\s+/g, "_")}]` : null),
    css: (v) => (v ? ["fontFamily", v] : null),
  },
  fontSize: same("text", "fontSize"),
  fontWeight: same("font", "fontWeight"),
  lineHeight: same("leading", "lineHeight"),
  letterSpacing: same("tracking", "letterSpacing"),
  direction: {
    tw: (v) => (v ? `[direction:${v}]` : null),
    css: (v) => (v ? ["direction", v] : null),
  },
  opacity: same("opacity", "opacity"),
  top: same("top", "top"),
  right: same("right", "right"),
  bottom: same("bottom", "bottom"),
  left: same("left", "left"),
  boxShadow: {
    tw: (v) => (v ? `shadow-[${v.replace(/\s+/g, "_")}]` : null),
    css: (v) => (v ? ["boxShadow", v] : null),
  },
  backdropFilter: {
    tw: (v) => (v ? `backdrop-blur-[${v.replace(/\s+/g, "_")}]` : null),
    css: (v) => (v ? ["backdropFilter", v] : null),
  },
  gridColumns: {
    // Only a count is a real Tailwind class: anything else would print a class that does not exist.
    tw: (v) => (/^\d{1,2}$/.test(v) ? `grid-cols-${v}` : null),
    css: (v) => (v ? ["gridTemplateColumns", `repeat(${v}, minmax(0, 1fr))`] : null),
  },
};

const CSS_PROP: Record<string, string> = {
  paddingX: "paddingLeft",
  paddingY: "paddingTop",
  gap: "gap",
};

export function styleToCss(style: Styles): CSSProperties {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(style)) {
    if (!value) continue;
    const choice = CHOICES[key];
    if (choice) {
      const cssValue = choice.css ? (choice.css[value] ?? (/^[a-z-]+$/.test(value) ? value : undefined)) : choice.tw[value];
      if (cssValue) {
        out[CSS_PROP[key] ?? key] = cssValue;
        if (key === "paddingX") out.paddingRight = cssValue;
        if (key === "paddingY") out.paddingBottom = cssValue;
      }
      continue;
    }
    const rule = RULES[key];
    if (!rule) continue;
    const pair = rule.css(value);
    if (pair) out[pair[0]] = pair[1];
    if (key === "paddingX") out.paddingRight = value;
    if (key === "paddingY") out.paddingBottom = value;
  }
  const hasBorder = Object.keys(out).some((key) => /^border(Top|Right|Bottom|Left)?Width$/.test(key));
  if (hasBorder && !out.borderStyle) out.borderStyle = "solid";
  return out as CSSProperties;
}

export function styleToClasses(style: Styles): string {
  const classes: string[] = [];
  for (const [key, value] of Object.entries(style)) {
    if (!value) continue;
    const choice = CHOICES[key];
    if (choice) {
      const cls = choice.tw[value];
      if (cls) classes.push(cls);
      continue;
    }
    const rule = RULES[key];
    if (!rule) continue;
    const cls = rule.tw(value);
    if (cls) classes.push(cls);
  }
  return Array.from(new Set(classes)).join(" ");
}

export const STYLE_FIELDS: { key: string; label: string; kind: "number" | "select" | "text"; unit?: string; options?: string[] }[] = [
  { key: "width", label: "Width", kind: "text", unit: "px/%" },
  { key: "height", label: "Height", kind: "text", unit: "px/auto" },
  { key: "padding", label: "Padding", kind: "text", unit: "px" },
  { key: "margin", label: "Margin", kind: "text", unit: "px" },
  { key: "gap", label: "Gap", kind: "text", unit: "px" },
  { key: "display", label: "Display", kind: "select", options: ["", "flex", "grid", "block", "inline-block", "none"] },
  { key: "flexDirection", label: "Direction", kind: "select", options: ["", "row", "column"] },
  { key: "alignItems", label: "Align items", kind: "select", options: ["", "start", "center", "end", "stretch"] },
  { key: "justifyContent", label: "Justify", kind: "select", options: ["", "start", "center", "end", "between"] },
  { key: "gridColumns", label: "Grid columns", kind: "select", options: ["", "1", "2", "3", "4", "5", "6"] },
];
