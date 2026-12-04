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
    style: {
      display: "flex", flexDirection: "column", gap: "12px", padding: "24px",
      background: "#101014", borderColor: "#26262e", borderWidth: "1px", borderRadius: "14px",
      boxShadow: "0 1px 0 rgba(255,255,255,0.04) inset, 0 18px 44px -16px rgba(0,0,0,0.60)",
    },
  },
  Text: { style: { fontSize: "15px", color: "#a9a9b4", lineHeight: "1.6" } },
  Heading: { style: { fontSize: "28px", fontWeight: "700", color: "#f2f2f4", lineHeight: "1.15", letterSpacing: "-0.02em" } },
  Button: {
    style: {
      display: "inline-flex", alignItems: "center", justifyContent: "center", paddingX: "20px", paddingY: "11px",
      borderRadius: "10px", background: "#f3f3f5", color: "#0a0a0c", fontSize: "14px", fontWeight: "600",
      whiteSpace: "nowrap", boxShadow: "0 6px 18px rgba(0,0,0,0.35)",
    },
  },
  Badge: {
    style: {
      display: "inline-flex", alignItems: "center", paddingX: "12px", paddingY: "4px", borderRadius: "999px",
      borderWidth: "1px", borderColor: "#26262e", background: "#101014", color: "#c3c3cc", fontSize: "12px", fontWeight: "500",
    },
  },
  Input: {
    style: {
      width: "100%", paddingX: "14px", paddingY: "12px", borderRadius: "10px", background: "#101014",
      borderWidth: "1px", borderColor: "#26262e", color: "#8a8a93", fontSize: "14px",
    },
  },
  Image: {
    style: {
      width: "100%", height: "220px", borderRadius: "14px", borderWidth: "1px", borderColor: "#26262e",
      background: "radial-gradient(120% 100% at 30% 20%, #1d1d24 0%, #101014 55%, #0b0b0e 100%)",
      boxShadow: "0 1px 0 rgba(255,255,255,0.05) inset, 0 22px 48px -14px rgba(0,0,0,0.62)",
    },
  },
};
