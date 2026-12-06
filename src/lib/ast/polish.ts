import type { Styles } from "./types";

/**
 * Considered starting styles for new elements: a real type scale, comfortable
 * padding, soft depth. Used by the editor's component palette, the page
 * sections and describeComponents (what agents copy). The base registry
 * defaults stay as they are because every brand template builds on them.
 */
export const POLISH: Record<string, { props?: Record<string, string>; style: Styles }> = {
  Section: { style: { display: "flex", flexDirection: "column", gap: "24px", padding: "64px 40px", width: "100%" } },
  Card: {
    // No fill: a card is a hairline and some padding. A translucent fill would read as a mid grey to
    // the ink rule, and a solid one would fight every page it is dropped on.
    style: {
      display: "flex", flexDirection: "column", gap: "12px", padding: "24px",
      borderColor: "rgba(128,128,128,0.28)", borderWidth: "1px", borderRadius: "12px",
    },
  },
  Text: { style: { fontSize: "15px", color: "#a9a9b4", lineHeight: "1.6" } },
  Heading: { style: { fontSize: "28px", fontWeight: "700", color: "#f2f2f4", lineHeight: "1.15", letterSpacing: "-0.02em" } },
  Button: {
    style: {
      display: "inline-flex", alignItems: "center", justifyContent: "center", paddingX: "16px", paddingY: "10px",
      borderRadius: "8px", background: "#5b5bd6", color: "#fffffe", fontSize: "14px", fontWeight: "500",
      whiteSpace: "nowrap",
    },
  },
  Badge: {
    style: {
      display: "inline-flex", alignItems: "center", paddingX: "10px", paddingY: "3px", borderRadius: "999px",
      borderWidth: "1px", borderColor: "rgba(128,128,128,0.28)", color: "inherit", fontSize: "12px", fontWeight: "500",
    },
  },
  Input: {
    style: {
      width: "100%", paddingX: "12px", paddingY: "10px", borderRadius: "8px",
      borderWidth: "1px", borderColor: "rgba(128,128,128,0.28)", color: "inherit", fontSize: "14px",
    },
  },
  Image: {
    style: {
      width: "100%", height: "220px", borderRadius: "12px", borderWidth: "1px", borderColor: "rgba(128,128,128,0.28)",
      background: "rgba(128,128,128,0.14)",
    },
  },
};
