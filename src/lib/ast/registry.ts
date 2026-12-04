import type { Styles } from "./types";
import { ICONS } from "./icons";

export type PropField = {
  key: string;
  label: string;
  kind: "text" | "textarea" | "select";
  options?: string[];
};

export type ElementDef = {
  type: string;
  label: string;
  tag: string;
  category: "basic" | "layout";
  container: boolean;
  selfClosing?: boolean;
  defaults: { props?: Record<string, string>; style?: Styles };
  propFields: PropField[];
  icon: string;
};

const textField: PropField[] = [{ key: "text", label: "Text", kind: "textarea" }];

export const ELEMENTS: Record<string, ElementDef> = {
  Page: {
    type: "Page",
    label: "Page",
    tag: "div",
    category: "layout",
    container: true,
    defaults: { style: { width: "100%", minHeight: "100%", background: "#0a0a0d", color: "#f2f2f4" } },
    propFields: [],
    icon: "page",
  },
  Section: {
    type: "Section",
    label: "Section",
    tag: "section",
    category: "layout",
    container: true,
    defaults: {
      style: {
        display: "flex",
        flexDirection: "column",
        gap: "14px",
        padding: "20px",
        width: "100%",
      },
    },
    propFields: [],
    icon: "section",
  },
  Box: {
    type: "Box",
    label: "Container",
    tag: "div",
    category: "layout",
    container: true,
    defaults: { style: { display: "block" } },
    propFields: [],
    icon: "box",
  },
  Row: {
    type: "Row",
    label: "Flex row",
    tag: "div",
    category: "layout",
    container: true,
    defaults: { style: { display: "flex", flexDirection: "row", alignItems: "center", gap: "12px" } },
    propFields: [],
    icon: "row",
  },
  Stack: {
    type: "Stack",
    label: "Stack",
    tag: "div",
    category: "layout",
    container: true,
    defaults: { style: { display: "flex", flexDirection: "column", gap: "12px" } },
    propFields: [],
    icon: "stack",
  },
  Grid: {
    type: "Grid",
    label: "Grid",
    tag: "div",
    category: "layout",
    container: true,
    defaults: { style: { display: "grid", gridColumns: "2", gap: "12px" } },
    propFields: [],
    icon: "grid",
  },
  Card: {
    type: "Card",
    label: "Card",
    tag: "div",
    category: "layout",
    container: true,
    defaults: {
      style: {
        display: "flex",
        flexDirection: "column",
        gap: "10px",
        padding: "16px",
        background: "#0e0e12",
        borderColor: "#1f1f26",
        borderWidth: "1px",
        borderRadius: "10px",
      },
    },
    propFields: [],
    icon: "card",
  },
  Text: {
    type: "Text",
    label: "Text",
    tag: "p",
    category: "basic",
    container: false,
    defaults: { props: { text: "Text" }, style: { fontSize: "13px", color: "#a9a9b4", lineHeight: "1.55" } },
    propFields: textField,
    icon: "text",
  },
  Heading: {
    type: "Heading",
    label: "Heading",
    tag: "h2",
    category: "basic",
    container: false,
    defaults: {
      props: { text: "Heading", level: "h2" },
      style: { fontSize: "20px", fontWeight: "600", color: "#f2f2f4", lineHeight: "1.25" },
    },
    propFields: [
      { key: "text", label: "Text", kind: "textarea" },
      { key: "level", label: "Level", kind: "select", options: ["h1", "h2", "h3", "h4"] },
    ],
    icon: "heading",
  },
  Button: {
    type: "Button",
    label: "Button",
    tag: "button",
    category: "basic",
    container: false,
    defaults: {
      props: { text: "Button" },
      style: {
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        paddingX: "14px",
        paddingY: "8px",
        borderRadius: "7px",
        background: "#f3f3f5",
        color: "#0a0a0c",
        fontSize: "12px",
        fontWeight: "600",
        whiteSpace: "nowrap",
      },
    },
    propFields: textField,
    icon: "button",
  },
  Badge: {
    type: "Badge",
    label: "Label",
    tag: "span",
    category: "basic",
    container: false,
    defaults: {
      props: { text: "Label" },
      style: {
        display: "inline-flex",
        alignItems: "center",
        paddingX: "8px",
        paddingY: "2px",
        borderRadius: "999px",
        borderWidth: "1px",
        borderColor: "#2b2b34",
        color: "#c3c3cc",
        fontSize: "10px",
      },
    },
    propFields: textField,
    icon: "badge",
  },
  Input: {
    type: "Input",
    label: "Input",
    tag: "input",
    category: "basic",
    container: false,
    selfClosing: true,
    defaults: {
      props: { placeholder: "Placeholder" },
      style: {
        width: "100%",
        paddingX: "10px",
        paddingY: "8px",
        borderRadius: "7px",
        background: "#0e0e12",
        borderWidth: "1px",
        borderColor: "#24242c",
        color: "#8a8a95",
        fontSize: "12px",
      },
    },
    propFields: [{ key: "placeholder", label: "Placeholder", kind: "text" }],
    icon: "input",
  },
  Image: {
    type: "Image",
    label: "Image",
    tag: "div",
    category: "basic",
    container: false,
    defaults: {
      props: { src: "", alt: "Image" },
      style: {
        width: "100%",
        height: "160px",
        borderRadius: "10px",
        borderWidth: "1px",
        borderColor: "#232329",
        background: "radial-gradient(120% 100% at 30% 20%, #1d1d24 0%, #101014 55%, #0b0b0e 100%)",
      },
    },
    propFields: [
      { key: "src", label: "Image URL", kind: "text" },
      { key: "alt", label: "Alt text", kind: "text" },
    ],
    icon: "image",
  },
  Icon: {
    type: "Icon",
    label: "Icon",
    tag: "svg",
    category: "basic",
    container: false,
    defaults: {
      props: { name: "star" },
      style: { width: "16px", height: "16px", color: "#d5d5dc" },
    },
    propFields: [{ key: "name", label: "Icon", kind: "select", options: ICONS.map((icon) => icon.id) }],
    icon: "star",
  },
  Character: {
    type: "Character",
    label: "Character",
    tag: "svg",
    category: "basic",
    container: false,
    defaults: {
      props: { skin: "#eec39e", hair: "#4a2e1d", hairStyle: "short", top: "hoodie", topColor: "#3d5bd9", bottom: "jeans", bottomColor: "#2b3a67", shoes: "sneakers", shoesColor: "#f2f2f4", hat: "none", hatColor: "#d94f4f", glasses: "none", acc: "none", accColor: "#f0b429", anim: "wave", speed: "1", topTex: "", bottomTex: "", kind: "human", expr: "happy", rotate: "auto" },
      style: { width: "220px", height: "300px" },
    },
    propFields: [],
    icon: "user",
  },
  Divider: {
    type: "Divider",
    label: "Divider",
    tag: "div",
    category: "basic",
    container: false,
    selfClosing: true,
    defaults: { style: { width: "100%", height: "1px", background: "#1f1f26" } },
    propFields: [],
    icon: "divider",
  },
};

export const CONTAINER_TYPES = new Set(
  Object.values(ELEMENTS)
    .filter((el) => el.container)
    .map((el) => el.type),
);

export const ELEMENT_LIST = Object.values(ELEMENTS);
