import type { ForgeNode, Styles } from "./types";
import { ELEMENTS } from "./registry";

let counter = 0;
const nid = (type: string) => `${type.toLowerCase().slice(0, 4)}_l${(++counter).toString().padStart(3, "0")}`;

function n(
  type: string,
  name: string,
  style: Styles,
  children: ForgeNode[] = [],
  props: Record<string, string> = {},
): ForgeNode {
  const def = ELEMENTS[type];
  return {
    id: nid(type),
    type,
    name,
    props: { ...(def?.defaults.props ?? {}), ...props },
    style: { ...(def?.defaults.style ?? {}), ...style },
    children,
  };
}

const t = (content: string, style: Styles, name = content.slice(0, 20) || "Text") =>
  n("Text", name, style, [], { text: content });

const icon = (name: string, style: Styles = {}, label = `${name} icon`) =>
  n("Icon", label, { width: "14px", height: "14px", color: "#c9c9d2", ...style }, [], { name });

/* ---------------------------------------------------------------- buttons */

const buttons: ForgeNode[] = [
  n("Button", "Solid button", { fontSize: "11.5px", paddingX: "14px", paddingY: "8px" }, [], { text: "Primary" }),
  n(
    "Button",
    "Outline button",
    {
      background: "transparent",
      color: "#e3e3e9",
      borderWidth: "1px",
      borderColor: "#2e2e37",
      fontSize: "11.5px",
      paddingX: "14px",
      paddingY: "8px",
    },
    [],
    { text: "Outline" },
  ),
  n(
    "Button",
    "Ghost button",
    {
      background: "transparent",
      color: "#a9a9b4",
      borderWidth: "0px",
      fontSize: "11.5px",
      paddingX: "12px",
      paddingY: "8px",
    },
    [],
    { text: "Ghost" },
  ),
  n(
    "Button",
    "Pill button",
    { borderRadius: "999px", fontSize: "11.5px", paddingX: "16px", paddingY: "8px" },
    [],
    { text: "Pill" },
  ),
  n(
    "Button",
    "Destructive button",
    {
      background: "#1a1416",
      color: "#e8e0e2",
      borderWidth: "1px",
      borderColor: "#3a2b2f",
      fontSize: "11.5px",
      paddingX: "14px",
      paddingY: "8px",
    },
    [],
    { text: "Delete" },
  ),
  n(
    "Button",
    "Icon button",
    {
      width: "30px",
      height: "30px",
      paddingX: "0px",
      paddingY: "0px",
      background: "transparent",
      borderWidth: "1px",
      borderColor: "#2e2e37",
      color: "#c9c9d2",
    },
    [icon("settings", { width: "13px", height: "13px" }, "Gear")],
    { text: "" },
  ),
  n(
    "Button",
    "Small button",
    { fontSize: "10px", paddingX: "9px", paddingY: "5px", borderRadius: "5px" },
    [],
    { text: "Small" },
  ),
  n(
    "Button",
    "Button with icon",
    { gap: "6px", fontSize: "11.5px", paddingX: "13px", paddingY: "8px" },
    [icon("plus", { width: "12px", height: "12px", color: "#0a0a0c" }, "Plus")],
    { text: "New item" },
  ),
];

/* ------------------------------------------------------------------ cards */

const cards: ForgeNode[] = [
  n("Card", "Flat card", { background: "#101014", borderWidth: "0px", padding: "12px", gap: "6px" }, [
    t("Flat card", { fontSize: "11.5px", fontWeight: "600", color: "#ededf0" }),
    t("No border, one flat surface.", { fontSize: "10px", color: "#75757f" }),
  ]),
  n("Card", "Bordered card", { background: "#0f0f13", borderWidth: "1px", padding: "12px", gap: "6px" }, [
    t("Bordered card", { fontSize: "11.5px", fontWeight: "600", color: "#ededf0" }),
    t("Hairline border, no shadow.", { fontSize: "10px", color: "#75757f" }),
  ]),
  n(
    "Card",
    "Elevated card",
    {
      background: "#131318",
      borderWidth: "1px",
      borderColor: "#26262e",
      padding: "12px",
      gap: "6px",
      boxShadow: "0 16px 40px rgba(0,0,0,0.45)",
    },
    [
      t("Elevated card", { fontSize: "11.5px", fontWeight: "600", color: "#ededf0" }),
      t("Lifts off the page.", { fontSize: "10px", color: "#75757f" }),
    ],
  ),
  n("Card", "Stat card", { padding: "12px", gap: "4px", background: "#0f0f13" }, [
    t("Revenue", { fontSize: "10px", color: "#8a8a93" }),
    n("Heading", "Stat value", { fontSize: "18px", fontWeight: "600", color: "#f2f2f4" }, [], {
      text: "$24,180",
      level: "h3",
    }),
    t("+8.2% this week", { fontSize: "9.5px", color: "#a9a9b4" }),
  ]),
  n("Card", "Media card", { padding: "0px", gap: "0px", overflow: "hidden", background: "#0f0f13" }, [
    n("Box", "Card image", {
      height: "74px",
      width: "100%",
      background: "linear-gradient(150deg, #26262e 0%, #141419 100%)",
    }),
    n("Stack", "Card body", { padding: "10px", gap: "3px" }, [
      t("Media card", { fontSize: "11px", fontWeight: "600", color: "#ededf0" }),
      t("Image on top, copy below.", { fontSize: "9.5px", color: "#75757f" }),
    ]),
  ]),
  n("Card", "Pricing card", { padding: "14px", gap: "8px", background: "#0f0f13", alignItems: "flex-start" }, [
    t("Pro", { fontSize: "10px", color: "#8a8a93" }),
    n("Heading", "Price", { fontSize: "20px", fontWeight: "600", color: "#f2f2f4" }, [], {
      text: "$24 / mo",
      level: "h3",
    }),
    n("Button", "Plan button", { fontSize: "10.5px", paddingX: "12px", paddingY: "6px", width: "100%" }, [], {
      text: "Choose plan",
    }),
  ]),
];

/* ----------------------------------------------------------------- inputs */

const inputs: ForgeNode[] = [
  n("Input", "Default input", {}, [], { placeholder: "you@company.com" }),
  n(
    "Input",
    "Filled input",
    { background: "#15151a", borderColor: "#15151a", color: "#d5d5dc" },
    [],
    { placeholder: "Filled field" },
  ),
  n(
    "Row",
    "Search field",
    {
      gap: "7px",
      paddingX: "10px",
      paddingY: "7px",
      borderRadius: "7px",
      borderWidth: "1px",
      borderColor: "#24242c",
      background: "#0e0e12",
    },
    [
      icon("search", { width: "12px", height: "12px", color: "#6e6e79" }, "Search icon"),
      t("Search projects…", { fontSize: "11px", color: "#6e6e79" }),
    ],
  ),
  n(
    "Row",
    "Select field",
    {
      justifyContent: "space-between",
      gap: "8px",
      paddingX: "10px",
      paddingY: "7px",
      borderRadius: "7px",
      borderWidth: "1px",
      borderColor: "#24242c",
      background: "#0e0e12",
    },
    [
      t("Monthly", { fontSize: "11px", color: "#c3c3cc" }),
      icon("filter", { width: "11px", height: "11px", color: "#6e6e79" }, "Chevron"),
    ],
  ),
  n(
    "Input",
    "Tall input",
    { height: "56px", paddingY: "8px", alignItems: "flex-start" },
    [],
    { placeholder: "Add a note…" },
  ),
  n("Stack", "Labelled field", { gap: "5px", width: "100%" }, [
    t("Email", { fontSize: "10px", color: "#8a8a93", fontWeight: "500" }),
    n("Input", "Email input", {}, [], { placeholder: "you@company.com" }),
    t("We only use this for receipts.", { fontSize: "9px", color: "#6e6e79" }),
  ]),
];

/* ----------------------------------------------------------------- badges */

const badges: ForgeNode[] = [
  n("Badge", "Pill badge", { fontSize: "9.5px" }, [], { text: "New" }),
  n(
    "Badge",
    "Outline badge",
    { background: "transparent", borderColor: "#3a3a44", color: "#c3c3cc", fontSize: "9.5px" },
    [],
    { text: "Beta" },
  ),
  n("Badge", "Solid badge", { background: "#ededf0", borderColor: "#ededf0", color: "#0a0a0c", fontSize: "9.5px" }, [], {
    text: "Live",
  }),
  n(
    "Row",
    "Status label",
    {
      gap: "6px",
      paddingX: "8px",
      paddingY: "3px",
      borderRadius: "999px",
      borderWidth: "1px",
      borderColor: "#26262e",
      width: "fit-content",
    },
    [
      n("Box", "Status dot", { width: "5px", height: "5px", borderRadius: "999px", background: "#b9b9c3" }),
      t("Active", { fontSize: "9.5px", color: "#c3c3cc" }),
    ],
  ),
  n("Row", "Count badge", { gap: "6px", alignItems: "center" }, [
    t("Inbox", { fontSize: "11px", color: "#c3c3cc" }),
    n(
      "Badge",
      "Count",
      { background: "#26262e", borderColor: "#26262e", color: "#e6e6ec", fontSize: "9px", paddingX: "6px" },
      [],
      { text: "12" },
    ),
  ]),
];

/* ------------------------------------------------------------- navigation */

const navigation: ForgeNode[] = [
  n(
    "Row",
    "Top nav bar",
    {
      width: "100%",
      justifyContent: "space-between",
      paddingX: "12px",
      paddingY: "9px",
      borderBottomWidth: "1px",
      borderColor: "#1b1b21",
      background: "#0b0b0e",
    },
    [
      t("Northwind", { fontSize: "11px", fontWeight: "600", color: "#ededf0" }),
      n("Row", "Nav links", { gap: "10px" }, [
        t("Home", { fontSize: "10px", color: "#d5d5dc" }),
        t("Reports", { fontSize: "10px", color: "#75757f" }),
        t("Team", { fontSize: "10px", color: "#75757f" }),
      ]),
      n("Box", "Nav avatar", {
        width: "20px",
        height: "20px",
        borderRadius: "999px",
        background: "#1b1b21",
        borderWidth: "1px",
        borderColor: "#2a2a33",
      }),
    ],
  ),
  n(
    "Row",
    "Side nav item",
    {
      width: "100%",
      gap: "8px",
      paddingX: "8px",
      paddingY: "7px",
      borderRadius: "6px",
      background: "#15151a",
      borderWidth: "1px",
      borderColor: "#22222a",
    },
    [icon("home", { width: "12px", height: "12px", color: "#e3e3e9" }, "Home icon"), t("Overview", { fontSize: "10.5px", color: "#e3e3e9" })],
  ),
  n(
    "Row",
    "Breadcrumb",
    { gap: "6px", alignItems: "center" },
    [
      t("Projects", { fontSize: "10px", color: "#75757f" }),
      t("/", { fontSize: "10px", color: "#3f3f49" }),
      t("Dashboard", { fontSize: "10px", color: "#c3c3cc" }),
    ],
  ),
  n(
    "Row",
    "Tab bar",
    { gap: "14px", borderBottomWidth: "1px", borderColor: "#1b1b21", paddingBottom: "8px", width: "100%" },
    [
      n("Stack", "Active tab", { gap: "8px" }, [
        t("General", { fontSize: "10.5px", color: "#ededf0", fontWeight: "500" }),
        n("Box", "Tab underline", { height: "2px", width: "100%", background: "#ededf0", marginTop: "6px" }),
      ]),
      t("Billing", { fontSize: "10.5px", color: "#75757f" }),
      t("Members", { fontSize: "10.5px", color: "#75757f" }),
    ],
  ),
];

/* ----------------------------------------------------------------- blocks */

const blocks: ForgeNode[] = [
  n(
    "Card",
    "Empty state",
    { padding: "18px", gap: "8px", alignItems: "center", background: "#0f0f13", borderStyle: "dashed" },
    [
      n(
        "Box",
        "Empty icon",
        {
          width: "30px",
          height: "30px",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          borderRadius: "8px",
          background: "#15151a",
          borderWidth: "1px",
          borderColor: "#24242c",
        },
        [icon("layers", { width: "14px", height: "14px", color: "#8a8a93" }, "Layers icon")],
      ),
      t("No projects yet", { fontSize: "11px", fontWeight: "600", color: "#ededf0" }),
      t("Create your first project to get started.", { fontSize: "9.5px", color: "#75757f", textAlign: "center" }),
      n("Button", "Empty action", { fontSize: "10px", paddingX: "11px", paddingY: "5px", marginTop: "2px" }, [], {
        text: "New project",
      }),
    ],
  ),
  n("Card", "Testimonial", { padding: "14px", gap: "9px", background: "#0f0f13" }, [
    t(
      "“We shipped the whole marketing site in an afternoon, without a single line of code.”",
      { fontSize: "11px", color: "#dcdce3", lineHeight: "1.6" },
      "Quote",
    ),
    n("Row", "Quote author", { gap: "8px" }, [
      n("Box", "Author avatar", {
        width: "22px",
        height: "22px",
        borderRadius: "999px",
        background: "#1b1b21",
        borderWidth: "1px",
        borderColor: "#2a2a33",
      }),
      n("Stack", "Author block", { gap: "1px" }, [
        t("Mona Adel", { fontSize: "10px", color: "#e6e6ec" }),
        t("Head of design, Vero", { fontSize: "9px", color: "#75757f" }),
      ]),
    ]),
  ]),
  n(
    "Card",
    "Table",
    { padding: "0px", gap: "0px", background: "#0f0f13", overflow: "hidden", width: "100%" },
    [
      n(
        "Row",
        "Table head",
        {
          justifyContent: "space-between",
          paddingX: "10px",
          paddingY: "7px",
          borderBottomWidth: "1px",
          borderColor: "#1b1b21",
        },
        [
          t("Name", { fontSize: "9.5px", color: "#8a8a93", width: "45%" }),
          t("Status", { fontSize: "9.5px", color: "#8a8a93", width: "30%" }),
          t("Amount", { fontSize: "9.5px", color: "#8a8a93" }),
        ],
      ),
      n(
        "Row",
        "Table row",
        {
          justifyContent: "space-between",
          paddingX: "10px",
          paddingY: "7px",
          borderBottomWidth: "1px",
          borderColor: "#14141a",
        },
        [
          t("Amina Fathy", { fontSize: "10px", color: "#dcdce3", width: "45%" }),
          t("Paid", { fontSize: "10px", color: "#a9a9b4", width: "30%" }),
          t("$128.00", { fontSize: "10px", color: "#dcdce3" }),
        ],
      ),
      n(
        "Row",
        "Table row 2",
        { justifyContent: "space-between", paddingX: "10px", paddingY: "7px" },
        [
          t("Kareem Salah", { fontSize: "10px", color: "#dcdce3", width: "45%" }),
          t("Pending", { fontSize: "10px", color: "#a9a9b4", width: "30%" }),
          t("$64.50", { fontSize: "10px", color: "#dcdce3" }),
        ],
      ),
    ],
  ),
  n("Row", "Avatar group", { gap: "0px" }, [
    n("Box", "Avatar 1", {
      width: "22px",
      height: "22px",
      borderRadius: "999px",
      background: "#1f1f26",
      borderWidth: "1.5px",
      borderColor: "#0a0a0d",
    }),
    n("Box", "Avatar 2", {
      width: "22px",
      height: "22px",
      borderRadius: "999px",
      background: "#2a2a33",
      borderWidth: "1.5px",
      borderColor: "#0a0a0d",
      marginLeft: "-6px",
    }),
    n("Box", "Avatar 3", {
      width: "22px",
      height: "22px",
      borderRadius: "999px",
      background: "#33333d",
      borderWidth: "1.5px",
      borderColor: "#0a0a0d",
      marginLeft: "-6px",
    }),
  ]),
];


/* ----------------------------------------------------------------- fields */

const fieldRow = (label: string) => t(label, { fontSize: "10.5px", color: "#c3c3cc" });

const fields: ForgeNode[] = [
  n("Row", "Checkbox row", { gap: "8px" }, [
    n(
      "Box",
      "Checkbox",
      {
        width: "14px",
        height: "14px",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        borderRadius: "4px",
        background: "#ededf0",
        color: "#0a0a0c",
      },
      [icon("check", { width: "9px", height: "9px", color: "#0a0a0c" }, "Check")],
    ),
    fieldRow("Remember this project"),
  ]),
  n("Row", "Toggle row", { gap: "8px" }, [
    n(
      "Box",
      "Toggle",
      {
        width: "30px",
        height: "17px",
        display: "flex",
        alignItems: "center",
        justifyContent: "flex-end",
        padding: "2px",
        borderRadius: "999px",
        background: "#ededf0",
      },
      [n("Box", "Knob", { width: "13px", height: "13px", borderRadius: "999px", background: "#0a0a0c" })],
    ),
    fieldRow("Enabled"),
  ]),
  n("Stack", "Radio group", { gap: "6px" }, [
    n("Row", "Radio a", { gap: "7px" }, [
      n(
        "Box",
        "Radio selected",
        {
          width: "13px",
          height: "13px",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          borderRadius: "999px",
          borderWidth: "1.5px",
          borderColor: "#ededf0",
        },
        [n("Box", "Radio dot", { width: "6px", height: "6px", borderRadius: "999px", background: "#ededf0" })],
      ),
      fieldRow("Monthly"),
    ]),
    n("Row", "Radio b", { gap: "7px" }, [
      n("Box", "Radio empty", {
        width: "13px",
        height: "13px",
        borderRadius: "999px",
        borderWidth: "1.5px",
        borderColor: "#3a3a44",
      }),
      fieldRow("Yearly"),
    ]),
  ]),
  n("Stack", "Slider field", { gap: "7px", width: "100%" }, [
    n("Row", "Slider labels", { justifyContent: "space-between" }, [
      t("Volume", { fontSize: "10px", color: "#8a8a93" }),
      t("60%", { fontSize: "10px", color: "#c3c3cc" }),
    ]),
    n("Row", "Slider track", { gap: "0px", width: "100%", alignItems: "center" }, [
      n("Box", "Track filled", { height: "4px", width: "60%", background: "#ededf0", borderRadius: "999px" }),
      n("Box", "Track empty", { height: "4px", width: "40%", background: "#24242c", borderRadius: "999px" }),
      n("Box", "Slider knob", {
        width: "12px",
        height: "12px",
        borderRadius: "999px",
        background: "#ededf0",
        marginLeft: "-6px",
      }),
    ]),
  ]),
  n("Row", "OTP field", { gap: "6px" }, ["4", "8", "1", "2"].map((digit, index) =>
    n(
      "Box",
      `OTP cell ${index + 1}`,
      {
        width: "28px",
        height: "34px",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        borderRadius: "7px",
        borderWidth: "1px",
        borderColor: "#2b2b34",
        background: "#0e0e12",
      },
      [t(digit, { fontSize: "12px", color: "#e6e6ec" }, digit)],
    ),
  )),
  n(
    "Box",
    "File drop",
    {
      width: "100%",
      height: "64px",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      gap: "5px",
      borderRadius: "8px",
      borderWidth: "1px",
      borderStyle: "dashed",
      borderColor: "#2e2e37",
      background: "#0b0b0e",
    },
    [
      icon("upload", { width: "14px", height: "14px", color: "#8a8a93" }, "Upload icon"),
      t("Drop a file or browse", { fontSize: "9.5px", color: "#75757f" }),
    ],
  ),
  n(
    "Row",
    "Stepper",
    {
      gap: "0px",
      width: "fit-content",
      borderRadius: "7px",
      borderWidth: "1px",
      borderColor: "#2b2b34",
      overflow: "hidden",
    },
    [
      n(
        "Box",
        "Minus step",
        { width: "24px", height: "24px", display: "flex", alignItems: "center", justifyContent: "center" },
        [t("−", { fontSize: "12px", color: "#b9b9c3" }, "Minus")],
      ),
      t("2", { fontSize: "11px", color: "#ededf0", paddingX: "12px" }, "Value"),
      n(
        "Box",
        "Plus step",
        { width: "24px", height: "24px", display: "flex", alignItems: "center", justifyContent: "center" },
        [t("+", { fontSize: "12px", color: "#b9b9c3" }, "Plus")],
      ),
    ],
  ),
];

/* --------------------------------------------------------------- feedback */

const feedback: ForgeNode[] = [
  n(
    "Row",
    "Alert",
    {
      width: "100%",
      gap: "8px",
      alignItems: "flex-start",
      padding: "10px",
      borderRadius: "8px",
      borderWidth: "1px",
      borderColor: "#2b2b34",
      background: "#111116",
    },
    [
      icon("alert-circle", { width: "13px", height: "13px", color: "#d5d5dc" }, "Alert icon"),
      n("Stack", "Alert copy", { gap: "2px" }, [
        t("Heads up", { fontSize: "10.5px", fontWeight: "600", color: "#ededf0" }),
        t("This project was edited by another agent.", { fontSize: "9.5px", color: "#8a8a93" }),
      ]),
    ],
  ),
  n(
    "Row",
    "Toast",
    {
      width: "100%",
      gap: "8px",
      padding: "9px 11px",
      borderRadius: "8px",
      borderWidth: "1px",
      borderColor: "#33333d",
      background: "#1a1a20",
      boxShadow: "0 12px 30px rgba(0,0,0,0.45)",
    },
    [
      icon("check-circle", { width: "13px", height: "13px", color: "#ededf0" }, "Check icon"),
      t("Changes saved", { fontSize: "10.5px", color: "#ededf0" }),
      icon("close", { width: "11px", height: "11px", color: "#6e6e79", marginLeft: "auto" }, "Close icon"),
    ],
  ),
  n("Stack", "Progress", { gap: "6px", width: "100%" }, [
    n("Row", "Progress labels", { justifyContent: "space-between" }, [
      t("Uploading", { fontSize: "10px", color: "#b9b9c3" }),
      t("62%", { fontSize: "10px", color: "#75757f" }),
    ]),
    n("Row", "Progress track", { gap: "0px", width: "100%" }, [
      n("Box", "Progress fill", { height: "5px", width: "62%", background: "#ededf0", borderRadius: "999px" }),
      n("Box", "Progress rest", { height: "5px", width: "38%", background: "#1b1b21", borderRadius: "999px" }),
    ]),
  ]),
  n("Stack", "Skeleton", { gap: "6px", width: "100%" }, [
    n("Box", "Skeleton line 1", { height: "8px", width: "55%", borderRadius: "999px", background: "#1b1b21" }),
    n("Box", "Skeleton line 2", { height: "8px", width: "100%", borderRadius: "999px", background: "#15151a" }),
    n("Box", "Skeleton line 3", { height: "8px", width: "78%", borderRadius: "999px", background: "#15151a" }),
  ]),
];

/* --------------------------------------------------------------- overlays */

const overlays: ForgeNode[] = [
  n(
    "Card",
    "Modal",
    { width: "260px", padding: "0px", gap: "0px", background: "#111116", borderColor: "#2e2e37", overflow: "hidden" },
    [
      n(
        "Row",
        "Modal header",
        { justifyContent: "space-between", padding: "10px 12px", borderBottomWidth: "1px", borderColor: "#22222a" },
        [
          t("Rename project", { fontSize: "11px", fontWeight: "600", color: "#ededf0" }),
          icon("close", { width: "11px", height: "11px", color: "#6e6e79" }, "Close icon"),
        ],
      ),
      n("Stack", "Modal body", { padding: "12px", gap: "7px" }, [
        t("Project name", { fontSize: "9.5px", color: "#8a8a93" }),
        n("Input", "Modal input", {}, [], { placeholder: "SaaS Dashboard" }),
      ]),
      n("Row", "Modal footer", { justifyContent: "flex-end", gap: "6px", padding: "10px 12px" }, [
        n(
          "Button",
          "Modal cancel",
          {
            background: "transparent",
            color: "#a9a9b4",
            borderWidth: "1px",
            borderColor: "#2b2b34",
            fontSize: "10px",
            paddingX: "10px",
            paddingY: "5px",
          },
          [],
          { text: "Cancel" },
        ),
        n("Button", "Modal save", { fontSize: "10px", paddingX: "10px", paddingY: "5px" }, [], { text: "Save" }),
      ]),
    ],
  ),
  n("Card", "Dropdown menu", { width: "160px", padding: "4px", gap: "0px", background: "#111116" }, [
    n(
      "Row",
      "Menu item active",
      { gap: "7px", padding: "6px 7px", borderRadius: "5px", background: "#1c1c22" },
      [icon("copy", { width: "11px", height: "11px", color: "#e6e6ec" }, "Copy icon"), t("Duplicate", { fontSize: "10.5px", color: "#e6e6ec" })],
    ),
    n("Row", "Menu item", { gap: "7px", padding: "6px 7px", borderRadius: "5px" }, [
      icon("pen", { width: "11px", height: "11px", color: "#8a8a93" }, "Rename icon"),
      t("Rename", { fontSize: "10.5px", color: "#b9b9c3" }),
    ]),
    n("Row", "Menu item 2", { gap: "7px", padding: "6px 7px", borderRadius: "5px" }, [
      icon("download", { width: "11px", height: "11px", color: "#8a8a93" }, "Export icon"),
      t("Export", { fontSize: "10.5px", color: "#b9b9c3" }),
    ]),
    n("Divider", "Menu divider", { marginY: "3px" }),
    n("Row", "Menu item danger", { gap: "7px", padding: "6px 7px", borderRadius: "5px" }, [
      icon("trash", { width: "11px", height: "11px", color: "#8a8a93" }, "Delete icon"),
      t("Delete", { fontSize: "10.5px", color: "#b9b9c3" }),
    ]),
  ]),
  n(
    "Box",
    "Tooltip",
    {
      display: "inline-flex",
      paddingX: "8px",
      paddingY: "4px",
      borderRadius: "6px",
      background: "#ededf0",
      color: "#0a0a0c",
      width: "fit-content",
    },
    [t("Add to project", { fontSize: "9.5px", color: "#0a0a0c" })],
  ),
  n(
    "Stack",
    "Drawer",
    {
      width: "190px",
      padding: "11px",
      gap: "4px",
      background: "#0d0d11",
      borderLeftWidth: "1px",
      borderColor: "#22222a",
    },
    [
      n("Row", "Drawer header", { justifyContent: "space-between" }, [
        t("Filters", { fontSize: "11px", fontWeight: "600", color: "#ededf0" }),
        icon("close", { width: "11px", height: "11px", color: "#6e6e79" }, "Close icon"),
      ]),
      n("Divider", "Drawer divider", { marginY: "4px" }),
      n("Row", "Drawer row", { gap: "7px" }, [
        n("Box", "Drawer checkbox", {
          width: "12px",
          height: "12px",
          borderRadius: "3px",
          borderWidth: "1px",
          borderColor: "#3a3a44",
        }),
        t("Published", { fontSize: "10px", color: "#b9b9c3" }),
      ]),
      n("Row", "Drawer row 2", { gap: "7px" }, [
        n("Box", "Drawer checkbox 2", {
          width: "12px",
          height: "12px",
          borderRadius: "3px",
          background: "#ededf0",
        }),
        t("Drafts", { fontSize: "10px", color: "#b9b9c3" }),
      ]),
    ],
  ),
];

/* ------------------------------------------------------------------- types */

export type ElementVariant = { id: string; name: string; build: () => ForgeNode };
export type ElementGroup = { id: string; name: string; items: ElementVariant[] };

const group = (id: string, name: string, list: ForgeNode[]): ElementGroup => ({
  id,
  name,
  items: list.map((node, index) => ({
    id: `${id}_${index}`,
    name: node.name,
    build: () => JSON.parse(JSON.stringify(node)) as ForgeNode,
  })),
});

export const ELEMENT_GROUPS: ElementGroup[] = [
  group("buttons", "Buttons", buttons),
  group("cards", "Cards", cards),
  group("inputs", "Inputs", inputs),
  group("badges", "Labels", badges),
  group("navigation", "Navigation", navigation),
  group("blocks", "Blocks", blocks),
  group("fields", "Fields", fields),
  group("feedback", "Feedback", feedback),
  group("overlays", "Overlays", overlays),
];
