import type { ForgeNode, Styles } from "./types";
import { ELEMENTS } from "./registry";

let counter = 0;
const nid = (type: string) => `${type.toLowerCase().slice(0, 4)}_t${(++counter).toString().padStart(3, "0")}`;

function node(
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

const text = (content: string, style: Styles, name = content.slice(0, 24) || "Text") =>
  node("Text", name, style, [], { text: content });

const heading = (
  content: string,
  style: Styles,
  name = content.slice(0, 24) || "Heading",
  level = "h2",
) => node("Heading", name, style, [], { text: content, level });

const muted = { fontSize: "10.5px", color: "#75757f", lineHeight: "1.5" };
const label = { fontSize: "10.5px", color: "#8a8a93", fontWeight: "500" };

/* ---------------------------------------------------------------- analytics */

function analytics(): ForgeNode {
  const kpi = (title: string, value: string, delta: string, up: boolean) =>
    node(
      "Card",
      title,
      { flex: "1", padding: "12px", gap: "5px", borderRadius: "9px", background: "#0f0f13" },
      [
        text(title, { ...label }),
        heading(value, { fontSize: "19px", fontWeight: "600", color: "#f2f2f4" }, title, "h3"),
        text(delta, {
          fontSize: "10px",
          color: up ? "#c9c9d2" : "#6d6d78",
          display: "flex",
          alignItems: "center",
          gap: "4px",
        }),
      ],
    );

  const bar = (h: number) =>
    node("Box", "Bar", {
      flex: "1",
      height: `${h}px`,
      borderRadius: "2px",
      background: h > 80 ? "#8f8f9c" : "#2a2a33",
    });

  const legend = (name: string, value: string) =>
    node("Row", "Legend row", { justifyContent: "space-between", gap: "10px" }, [
      node("Row", "Legend key", { gap: "6px" }, [
        node("Box", "Dot", { width: "6px", height: "6px", borderRadius: "999px", background: "#8f8f9c" }),
        text(name, { ...muted }),
      ]),
      text(value, { fontSize: "10.5px", color: "#d5d5dc" }),
    ]);

  const orderRow = (id: string, customer: string, amount: string, status: string) =>
    node(
      "Row",
      `Order ${id}`,
      {
        paddingX: "12px",
        paddingY: "9px",
        borderBottomWidth: "1px",
        borderColor: "#14141a",
        justifyContent: "space-between",
      },
      [
        text(id, { fontSize: "11px", color: "#d5d5dc", width: "90px" }),
        text(customer, { fontSize: "11px", color: "#a9a9b4", flex: "1" }),
        text(status, {
          fontSize: "9.5px",
          color: "#c3c3cc",
          paddingX: "7px",
          paddingY: "2px",
          borderRadius: "999px",
          borderWidth: "1px",
          borderColor: "#26262e",
        }),
        text(amount, { fontSize: "11px", color: "#d5d5dc", width: "60px", textAlign: "right" }),
      ],
    );

  return node(
    "Page",
    "Analytics template",
    {
      width: "100%",
      minHeight: "100%",
      background: "#0a0a0c",
      color: "#ededf0",
      display: "flex",
      flexDirection: "column",
    },
    [
      node(
        "Row",
        "Top bar",
        {
          height: "52px",
          flex: "none",
          paddingX: "18px",
          justifyContent: "space-between",
          borderBottomWidth: "1px",
          borderColor: "#16161b",
          background: "#08080a",
        },
        [
          node("Row", "Brand", { gap: "8px" }, [
            node(
              "Box",
              "Logo mark",
              {
                width: "22px",
                height: "22px",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                borderRadius: "6px",
                background: "#ededf0",
                color: "#0a0a0c",
                fontSize: "11px",
                fontWeight: "700",
              },
              [text("N", { fontSize: "11px", fontWeight: "700", color: "#0a0a0c" }, "N")],
            ),
            text("Northwind", { fontSize: "12px", fontWeight: "600", color: "#ededf0" }),
          ]),
          node("Row", "Nav links", { gap: "2px" }, [
            text("Overview", {
              fontSize: "10.5px",
              color: "#eaeaee",
              paddingX: "8px",
              paddingY: "5px",
              borderRadius: "5px",
              background: "#15151a",
            }),
            text("Reports", {
              fontSize: "10.5px",
              color: "#75757f",
              paddingX: "8px",
              paddingY: "5px",
            }),
            text("Funnels", { fontSize: "10.5px", color: "#75757f", paddingX: "8px", paddingY: "5px" }),
            text("Settings", { fontSize: "10.5px", color: "#75757f", paddingX: "8px", paddingY: "5px" }),
          ]),
          node("Row", "Account", { gap: "8px" }, [
            text("hi@northwind.io", { ...muted }),
            node(
              "Box",
              "Avatar",
              {
                width: "24px",
                height: "24px",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                borderRadius: "999px",
                background: "#1b1b21",
                borderWidth: "1px",
                borderColor: "#26262e",
              },
              [text("HA", { fontSize: "9px", color: "#c3c3cc" }, "HA")],
            ),
          ]),
        ],
      ),
      node("Box", "Body", { padding: "18px", display: "flex", flexDirection: "column", gap: "14px" }, [
        node(
          "Row",
          "Page header",
          { justifyContent: "space-between", alignItems: "flex-end", gap: "12px" },
          [
            node("Stack", "Title block", { gap: "4px" }, [
              heading("Overview", { fontSize: "20px", fontWeight: "600", color: "#f2f2f4" }, "Overview", "h1"),
              text("Last 30 days · updated 2 minutes ago", { ...muted }),
            ]),
            node("Row", "Header actions", { gap: "8px" }, [
              node(
                "Button",
                "Export button",
                {
                  background: "transparent",
                  color: "#c3c3cc",
                  borderWidth: "1px",
                  borderColor: "#26262e",
                  fontSize: "11px",
                  paddingX: "11px",
                  paddingY: "6px",
                },
                [],
                { text: "Export" },
              ),
              node("Button", "New report button", { fontSize: "11px", paddingX: "11px", paddingY: "6px" }, [], {
                text: "New report",
              }),
            ]),
          ],
        ),
        node("Row", "KPI row", { gap: "12px", alignItems: "stretch" }, [
          kpi("Revenue", "$48,290", "+12.4% vs last month", true),
          kpi("Active users", "12,884", "+3.1% vs last month", true),
          kpi("Churn", "1.9%", "-0.4% vs last month", false),
          kpi("Avg. order", "$86.40", "+1.2% vs last month", true),
        ]),
        node("Row", "Chart row", { gap: "12px", alignItems: "stretch" }, [
          node(
            "Card",
            "Revenue chart",
            { flex: "2", padding: "13px", gap: "12px", borderRadius: "9px", background: "#0f0f13" },
            [
              node("Row", "Chart header", { justifyContent: "space-between" }, [
                text("Revenue", { fontSize: "11.5px", fontWeight: "600", color: "#ededf0" }),
                node("Row", "Chart legend", { gap: "10px" }, [
                  node("Row", "Legend a", { gap: "5px" }, [
                    node("Box", "Swatch a", {
                      width: "6px",
                      height: "6px",
                      borderRadius: "999px",
                      background: "#8f8f9c",
                    }),
                    text("This month", { ...muted }),
                  ]),
                  node("Row", "Legend b", { gap: "5px" }, [
                    node("Box", "Swatch b", {
                      width: "6px",
                      height: "6px",
                      borderRadius: "999px",
                      background: "#2a2a33",
                    }),
                    text("Last month", { ...muted }),
                  ]),
                ]),
              ]),
              node(
                "Row",
                "Bars",
                { height: "132px", alignItems: "flex-end", gap: "5px", paddingTop: "8px" },
                [92, 74, 110, 88, 126, 96, 104, 68, 118, 84, 132, 100].map(bar),
              ),
              node("Row", "Axis labels", { justifyContent: "space-between" }, [
                text("1 Nov", { fontSize: "9px", color: "#5c5c66" }),
                text("8 Nov", { fontSize: "9px", color: "#5c5c66" }),
                text("15 Nov", { fontSize: "9px", color: "#5c5c66" }),
                text("22 Nov", { fontSize: "9px", color: "#5c5c66" }),
                text("30 Nov", { fontSize: "9px", color: "#5c5c66" }),
              ]),
            ],
          ),
          node(
            "Card",
            "Traffic split",
            { flex: "1", padding: "13px", gap: "11px", borderRadius: "9px", background: "#0f0f13" },
            [
              text("Traffic split", { fontSize: "11.5px", fontWeight: "600", color: "#ededf0" }),
              legend("Direct", "42%"),
              legend("Search", "31%"),
              legend("Social", "17%"),
              legend("Referral", "10%"),
              node("Divider", "Split divider", {}),
              text("Sessions are up 8.2% week over week.", { ...muted }),
            ],
          ),
        ]),
        node(
          "Card",
          "Recent orders",
          { padding: "0px", gap: "0px", borderRadius: "9px", background: "#0f0f13", overflow: "hidden" },
          [
            node(
              "Row",
              "Table header",
              {
                justifyContent: "space-between",
                paddingX: "12px",
                paddingY: "10px",
                borderBottomWidth: "1px",
                borderColor: "#1b1b21",
              },
              [
                text("Recent orders", { fontSize: "11.5px", fontWeight: "600", color: "#ededf0" }),
                text("View all", { fontSize: "10px", color: "#75757f" }),
              ],
            ),
            orderRow("#4021", "Amina Fathy", "Paid", "$128.00"),
            orderRow("#4020", "Kareem Salah", "Pending", "$64.50"),
            orderRow("#4019", "Nour Adel", "Paid", "$212.00"),
          ],
        ),
      ]),
    ],
  );
}

/* --------------------------------------------------------------- storefront */

function storefront(): ForgeNode {
  const navLink = (l: string) => text(l, { fontSize: "11px", color: "#4a4a52" }, l);

  const product = (name: string, price: string) =>
    node("Stack", name, { gap: "7px" }, [
      node("Box", "Product image", {
        height: "150px",
        borderRadius: "8px",
        background: "linear-gradient(160deg, #ececef 0%, #dededf 100%)",
        borderWidth: "1px",
        borderColor: "#e4e4e7",
      }),
      node("Stack", "Product info", { gap: "3px" }, [
        text(name, { fontSize: "11.5px", color: "#141417", fontWeight: "500" }),
        text(price, { fontSize: "11px", color: "#75757f" }),
        node("Row", "Swatches", { gap: "4px", marginTop: "2px" }, [
          node("Box", "Swatch stone", {
            width: "9px",
            height: "9px",
            borderRadius: "999px",
            background: "#c9c9cd",
          }),
          node("Box", "Swatch ink", {
            width: "9px",
            height: "9px",
            borderRadius: "999px",
            background: "#2a2a30",
          }),
          node("Box", "Swatch bone", {
            width: "9px",
            height: "9px",
            borderRadius: "999px",
            background: "#efeff1",
            borderWidth: "1px",
            borderColor: "#d8d8dc",
          }),
        ]),
      ]),
    ]);

  return node(
    "Page",
    "Storefront template",
    {
      width: "100%",
      minHeight: "100%",
      background: "#fafafa",
      color: "#141417",
      display: "flex",
      flexDirection: "column",
    },
    [
      node(
        "Row",
        "Announcement bar",
        {
          height: "30px",
          flex: "none",
          justifyContent: "center",
          background: "#101014",
        },
        [text("Free shipping over $80 — orders ship in 24h", { fontSize: "10px", color: "#ededf0" })],
      ),
      node(
        "Row",
        "Site header",
        {
          height: "60px",
          flex: "none",
          paddingX: "24px",
          justifyContent: "space-between",
          background: "#ffffff",
          borderBottomWidth: "1px",
          borderColor: "#e6e6e9",
        },
        [
          text("MONO", { fontSize: "14px", fontWeight: "700", letterSpacing: "2.4px", color: "#141417" }, "MONO"),
          node("Row", "Header nav", { gap: "18px" }, [navLink("Shop"), navLink("New in"), navLink("Journal")]),
          node("Row", "Header icons", { gap: "12px" }, [
            node("Icon", "Search icon", { color: "#3a3a42" }, [], { name: "search" }),
            node("Icon", "Account icon", { color: "#3a3a42" }, [], { name: "user" }),
            node("Icon", "Cart icon", { color: "#3a3a42" }, [], { name: "cart" }),
          ]),
        ],
      ),
      node(
        "Row",
        "Hero",
        {
          padding: "38px 24px",
          gap: "30px",
          alignItems: "center",
          background: "#ffffff",
          borderBottomWidth: "1px",
          borderColor: "#ececef",
        },
        [
          node("Stack", "Hero copy", { flex: "1", gap: "13px", alignItems: "flex-start", maxWidth: "400px" }, [
            node(
              "Badge",
              "Season badge",
              { color: "#4a4a52", borderColor: "#dcdce0", fontSize: "9.5px" },
              [],
              { text: "New season" },
            ),
            heading(
              "Quiet clothes for loud days",
              { fontSize: "30px", fontWeight: "600", color: "#101013", lineHeight: "1.15" },
              "Hero headline",
              "h1",
            ),
            text(
              "Heavyweight cotton, cut once and cut right. Made in small runs, restocked rarely.",
              { fontSize: "12.5px", color: "#55555f", lineHeight: "1.6" },
              "Hero paragraph",
            ),
            node("Row", "Hero actions", { gap: "8px", marginTop: "4px" }, [
              node(
                "Button",
                "Shop button",
                { background: "#101014", color: "#f4f4f6", fontSize: "11.5px", paddingX: "16px", paddingY: "9px" },
                [],
                { text: "Shop the collection" },
              ),
              node(
                "Button",
                "Lookbook button",
                {
                  background: "transparent",
                  color: "#141417",
                  borderWidth: "1px",
                  borderColor: "#d8d8dc",
                  fontSize: "11.5px",
                  paddingX: "16px",
                  paddingY: "9px",
                },
                [],
                { text: "Lookbook" },
              ),
            ]),
          ]),
          node(
            "Box",
            "Hero image",
            {
              flex: "1",
              height: "290px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              borderRadius: "10px",
              background: "linear-gradient(150deg, #ececef 0%, #dcdce0 100%)",
              borderWidth: "1px",
              borderColor: "#e2e2e6",
            },
            [node("Icon", "Image placeholder", { width: "34px", height: "34px", color: "#a8a8b2" }, [], { name: "image" })],
          ),
        ],
      ),
      node("Box", "Product section", { padding: "26px 24px", display: "flex", flexDirection: "column", gap: "14px" }, [
        node("Row", "Section header", { justifyContent: "space-between" }, [
          heading("Featured", { fontSize: "17px", fontWeight: "600", color: "#141417" }, "Featured heading"),
          text("View all", { fontSize: "10.5px", color: "#75757f" }),
        ]),
        node("Grid", "Product grid", { gridColumns: "4", gap: "14px" }, [
          product("Heavy tee — stone", "$48"),
          product("Boxy overshirt", "$124"),
          product("Wide trouser", "$96"),
          product("Knit cap", "$38"),
        ]),
      ]),
      node(
        "Row",
        "Footer",
        {
          padding: "18px 24px",
          justifyContent: "space-between",
          background: "#ffffff",
          borderTopWidth: "1px",
          borderColor: "#e6e6e9",
        },
        [
          text("© 2026 Mono Studio", { fontSize: "10px", color: "#8a8a93" }),
          node("Row", "Footer links", { gap: "16px" }, [
            text("Shipping", { fontSize: "10px", color: "#8a8a93" }),
            text("Returns", { fontSize: "10px", color: "#8a8a93" }),
            text("Contact", { fontSize: "10px", color: "#8a8a93" }),
          ]),
        ],
      ),
    ],
  );
}

/* -------------------------------------------------------------- admin panel */

function admin(): ForgeNode {
  const sideItem = (l: string, active = false) =>
    text(l, {
      fontSize: "11px",
      color: active ? "#eaeaee" : "#75757f",
      paddingX: "8px",
      paddingY: "6px",
      borderRadius: "5px",
      background: active ? "#15151a" : "transparent",
    });

  const field = (l: string, value: string) =>
    node("Stack", `${l} field`, { gap: "5px", flex: "1" }, [
      text(l, { ...label }),
      node("Input", `${l} input`, {}, [], { placeholder: value }),
    ]);

  return node(
    "Page",
    "Admin template",
    {
      width: "100%",
      minHeight: "100%",
      background: "#0a0a0c",
      color: "#ededf0",
      display: "flex",
      flexDirection: "row",
    },
    [
      node(
        "Stack",
        "Side panel",
        {
          width: "186px",
          flex: "none",
          minHeight: "100%",
          padding: "14px 11px",
          gap: "2px",
          background: "#08080a",
          borderRightWidth: "1px",
          borderColor: "#16161b",
        },
        [
          node("Row", "Panel brand", { gap: "8px", marginBottom: "14px" }, [
            node("Box", "Brand mark", {
              width: "22px",
              height: "22px",
              borderRadius: "6px",
              background: "#ededf0",
            }),
            text("Console", { fontSize: "12px", fontWeight: "600", color: "#ededf0" }),
          ]),
          sideItem("Overview"),
          sideItem("Customers"),
          sideItem("Orders"),
          sideItem("Products"),
          sideItem("Settings", true),
          node("Divider", "Panel divider", { marginTop: "12px", marginBottom: "10px" }),
          node("Row", "Panel user", { gap: "8px" }, [
            node("Box", "User avatar", {
              width: "22px",
              height: "22px",
              borderRadius: "999px",
              background: "#1b1b21",
              borderWidth: "1px",
              borderColor: "#26262e",
            }),
            text("Alex M.", { fontSize: "10.5px", color: "#a9a9b4" }),
          ]),
        ],
      ),
      node("Box", "Settings main", { flex: "1", padding: "22px", display: "flex", flexDirection: "column", gap: "16px" }, [
        node("Stack", "Settings header", { gap: "4px" }, [
          heading("Settings", { fontSize: "19px", fontWeight: "600", color: "#f2f2f4" }, "Settings heading", "h1"),
          text("Manage your workspace, billing and access.", { ...muted }),
        ]),
        node("Row", "Tabs", { gap: "16px", borderBottomWidth: "1px", borderColor: "#16161b", paddingBottom: "9px" }, [
          text("General", { fontSize: "11px", color: "#ededf0", fontWeight: "500" }),
          text("Billing", { fontSize: "11px", color: "#75757f" }),
          text("Members", { fontSize: "11px", color: "#75757f" }),
          text("Webhooks", { fontSize: "11px", color: "#75757f" }),
        ]),
        node(
          "Card",
          "Workspace card",
          { padding: "16px", gap: "14px", borderRadius: "9px", background: "#0f0f13" },
          [
            text("Workspace", { fontSize: "12px", fontWeight: "600", color: "#ededf0" }),
            node("Row", "Fields row", { gap: "12px", alignItems: "flex-start" }, [
              field("Workspace name", "Northwind Labs"),
              field("Support email", "help@northwind.io"),
            ]),
            node("Row", "Form actions", { gap: "8px", justifyContent: "flex-end" }, [
              node(
                "Button",
                "Cancel button",
                {
                  background: "transparent",
                  color: "#a9a9b4",
                  borderWidth: "1px",
                  borderColor: "#26262e",
                  fontSize: "11px",
                  paddingX: "12px",
                  paddingY: "6px",
                },
                [],
                { text: "Cancel" },
              ),
              node("Button", "Save button", { fontSize: "11px", paddingX: "12px", paddingY: "6px" }, [], {
                text: "Save changes",
              }),
            ]),
          ],
        ),
        node(
          "Card",
          "Danger zone",
          { padding: "16px", borderRadius: "9px", background: "#0f0f13", borderColor: "#2a2024" },
          [
            node("Row", "Danger row", { justifyContent: "space-between", alignItems: "center", gap: "16px" }, [
              node("Stack", "Danger copy", { gap: "3px" }, [
                text("Delete workspace", { fontSize: "11.5px", color: "#ededf0", fontWeight: "500" }),
                text("Removes every project, member and API key. This cannot be undone.", { ...muted }),
              ]),
              node(
                "Button",
                "Delete button",
                {
                  background: "transparent",
                  color: "#d8d8de",
                  borderWidth: "1px",
                  borderColor: "#3a3a44",
                  fontSize: "11px",
                  paddingX: "12px",
                  paddingY: "6px",
                },
                [],
                { text: "Delete" },
              ),
            ]),
          ],
        ),
      ]),
    ],
  );
}


/* ------------------------------------------------------------ landing page */

function landing(): ForgeNode {
  const feature = (title: string, body: string, iconName: string) =>
    node("Card", title, { flex: "1", padding: "13px", gap: "7px", background: "#0f0f13" }, [
      node(
        "Box",
        `${title} icon box`,
        {
          width: "26px",
          height: "26px",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          borderRadius: "7px",
          background: "#16161b",
          borderWidth: "1px",
          borderColor: "#26262e",
        },
        [node("Icon", `${title} icon`, { width: "13px", height: "13px", color: "#d5d5dc" }, [], { name: iconName })],
      ),
      text(title, { fontSize: "11.5px", fontWeight: "600", color: "#ededf0" }),
      text(body, { fontSize: "10px", color: "#75757f", lineHeight: "1.6" }),
    ]);

  return node(
    "Page",
    "Landing template",
    {
      width: "100%",
      minHeight: "100%",
      background: "#08080a",
      color: "#ededf0",
      display: "flex",
      flexDirection: "column",
    },
    [
      node(
        "Row",
        "Landing nav",
        {
          height: "56px",
          flex: "none",
          paddingX: "26px",
          justifyContent: "space-between",
          borderBottomWidth: "1px",
          borderColor: "#16161b",
        },
        [
          node("Row", "Wordmark", { gap: "8px" }, [
            node("Box", "Wordmark mark", { width: "18px", height: "18px", borderRadius: "5px", background: "#ededf0" }),
            text("Monolith", { fontSize: "12px", fontWeight: "600", color: "#ededf0" }),
          ]),
          node("Row", "Landing links", { gap: "16px" }, [
            text("Product", { fontSize: "10.5px", color: "#8a8a93" }),
            text("Pricing", { fontSize: "10.5px", color: "#8a8a93" }),
            text("Docs", { fontSize: "10.5px", color: "#8a8a93" }),
          ]),
          node("Button", "Landing cta", { fontSize: "10.5px", paddingX: "12px", paddingY: "6px" }, [], {
            text: "Start free",
          }),
        ],
      ),
      node(
        "Stack",
        "Landing hero",
        { padding: "54px 26px 40px", gap: "14px", alignItems: "center", textAlign: "center" },
        [
          node("Badge", "Hero badge", { fontSize: "9.5px" }, [], { text: "v2 is live" }),
          heading(
            "Build the interface, not the boilerplate",
            { fontSize: "34px", fontWeight: "600", color: "#f2f2f4", lineHeight: "1.12", maxWidth: "560px", textAlign: "center" },
            "Landing headline",
            "h1",
          ),
          text(
            "A visual editor for real React. Compose screens, keep the AST, ship clean Tailwind.",
            { fontSize: "13px", color: "#8a8a93", maxWidth: "430px", textAlign: "center", lineHeight: "1.65" },
            "Landing subhead",
          ),
          node("Row", "Hero actions", { gap: "8px", marginTop: "6px" }, [
            node("Button", "Hero primary", { fontSize: "11.5px", paddingX: "16px", paddingY: "9px" }, [], {
              text: "Open the editor",
            }),
            node(
              "Button",
              "Hero secondary",
              {
                background: "transparent",
                color: "#d5d5dc",
                borderWidth: "1px",
                borderColor: "#2b2b34",
                fontSize: "11.5px",
                paddingX: "16px",
                paddingY: "9px",
              },
              [],
              { text: "See how it works" },
            ),
          ]),
        ],
      ),
      node(
        "Box",
        "Product shot",
        { marginX: "26px", height: "230px", borderRadius: "10px", borderWidth: "1px", borderColor: "#1d1d22", background: "linear-gradient(160deg, #16161b 0%, #0d0d11 100%)", display: "flex", alignItems: "center", justifyContent: "center" },
        [node("Icon", "Shot placeholder", { width: "30px", height: "30px", color: "#3f3f49" }, [], { name: "layout" })],
      ),
      node("Row", "Features", { padding: "30px 26px", gap: "12px", alignItems: "stretch" }, [
        feature("Visual AST", "Every screen is a JSON tree you can read, diff and version.", "layers"),
        feature("Real code out", "Export a Next.js app with clean components and Tailwind.", "code"),
        feature("Agents welcome", "An MCP bridge lets other tools edit the same tree.", "cpu"),
      ]),
      node(
        "Row",
        "Landing footer",
        { padding: "18px 26px", justifyContent: "space-between", borderTopWidth: "1px", borderColor: "#16161b" },
        [
          text("© 2026 Monolith", { fontSize: "10px", color: "#5f5f69" }),
          node("Row", "Footer links", { gap: "14px" }, [
            text("Privacy", { fontSize: "10px", color: "#5f5f69" }),
            text("Terms", { fontSize: "10px", color: "#5f5f69" }),
            text("Status", { fontSize: "10px", color: "#5f5f69" }),
          ]),
        ],
      ),
    ],
  );
}

/* ------------------------------------------------------------- chat layout */

function chatWorkspace(): ForgeNode {
  const thread = (name: string, preview: string, time: string, active = false) =>
    node(
      "Row",
      name,
      {
        gap: "8px",
        padding: "8px",
        borderRadius: "7px",
        background: active ? "#15151a" : "transparent",
        borderWidth: "1px",
        borderColor: active ? "#22222a" : "transparent",
      },
      [
        node("Box", `${name} avatar`, {
          width: "22px",
          height: "22px",
          borderRadius: "999px",
          background: "#22222a",
          borderWidth: "1px",
          borderColor: "#2e2e37",
        }),
        node("Stack", `${name} text`, { gap: "2px", flex: "1" }, [
          node("Row", "Thread top", { justifyContent: "space-between" }, [
            text(name, { fontSize: "10.5px", color: active ? "#ededf0" : "#c3c3cc" }),
            text(time, { fontSize: "8.5px", color: "#5f5f69" }),
          ]),
          text(preview, { fontSize: "9.5px", color: "#6e6e79" }),
        ]),
      ],
    );

  const bubble = (body: string, mine = false) =>
    node(
      "Box",
      mine ? "Outgoing bubble" : "Incoming bubble",
      {
        paddingX: "10px",
        paddingY: "7px",
        borderRadius: "9px",
        background: mine ? "#ededf0" : "#15151a",
        color: mine ? "#0a0a0c" : "#d5d5dc",
        maxWidth: "260px",
        alignSelf: mine ? "flex-end" : "flex-start",
        borderWidth: mine ? "0px" : "1px",
        borderColor: "#22222a",
      },
      [text(body, { fontSize: "10.5px", color: mine ? "#0a0a0c" : "#d5d5dc", lineHeight: "1.5" }, body.slice(0, 18))],
    );

  return node(
    "Page",
    "Chat template",
    {
      width: "100%",
      minHeight: "100%",
      background: "#08080a",
      color: "#ededf0",
      display: "flex",
      flexDirection: "row",
    },
    [
      node(
        "Stack",
        "Thread list",
        {
          width: "200px",
          flex: "none",
          padding: "12px 10px",
          gap: "4px",
          background: "#060608",
          borderRightWidth: "1px",
          borderColor: "#16161b",
        },
        [
          node("Row", "Thread search", { gap: "7px", padding: "7px 8px", borderRadius: "6px", background: "#0f0f13", borderWidth: "1px", borderColor: "#1d1d22", marginBottom: "6px" }, [
            node("Icon", "Search icon", { width: "11px", height: "11px", color: "#5f5f69" }, [], { name: "search" }),
            text("Search", { fontSize: "10px", color: "#5f5f69" }),
          ]),
          thread("Design team", "Nadia: the export is clean now", "2m", true),
          thread("Amina Fathy", "Sent the revised grid", "18m"),
          thread("Build bot", "Deploy 214 succeeded", "1h"),
          thread("Kareem Salah", "Can you check the hero?", "3h"),
        ],
      ),
      node("Stack", "Conversation", { flex: "1", padding: "14px", gap: "9px" }, [
        node("Row", "Conversation header", { justifyContent: "space-between", borderBottomWidth: "1px", borderColor: "#16161b", paddingBottom: "10px" }, [
          node("Stack", "Header text", { gap: "2px" }, [
            text("Design team", { fontSize: "12px", fontWeight: "600", color: "#ededf0" }),
            text("4 members · 2 online", { fontSize: "9.5px", color: "#6e6e79" }),
          ]),
          node("Row", "Header actions", { gap: "8px" }, [
            node("Icon", "Call icon", { width: "13px", height: "13px", color: "#8a8a93" }, [], { name: "phone" }),
            node("Icon", "More icon", { width: "13px", height: "13px", color: "#8a8a93" }, [], { name: "more-horizontal" }),
          ]),
        ]),
        node("Stack", "Messages", { gap: "8px", flex: "1" }, [
          bubble("The dashboard section is in. Want me to swap the chart for a table?"),
          bubble("Yes, and keep the KPI row on top.", true),
          bubble("Done. Export is clean now: 9 files, builds on the first try.", true),
          bubble("Perfect, sending it to the client."),
        ]),
        node(
          "Row",
          "Composer",
          {
            gap: "8px",
            padding: "8px 10px",
            borderRadius: "9px",
            borderWidth: "1px",
            borderColor: "#22222a",
            background: "#0f0f13",
          },
          [
            text("Write a message…", { fontSize: "10.5px", color: "#5f5f69", flex: "1" }),
            node("Icon", "Attach icon", { width: "12px", height: "12px", color: "#6e6e79" }, [], { name: "folder" }),
            node("Icon", "Send icon", { width: "12px", height: "12px", color: "#ededf0" }, [], { name: "send" }),
          ],
        ),
      ]),
    ],
  );
}

/* -------------------------------------------------------------------- types */

export type Template = {
  id: string;
  name: string;
  blurb: string;
  kind: string;
  build: () => ForgeNode;
};

export const TEMPLATES: Template[] = [
  {
    id: "tpl_analytics",
    name: "Analytics dashboard",
    blurb: "Top bar, KPI row, revenue chart, traffic split and an orders table.",
    kind: "Dashboard",
    build: analytics,
  },
  {
    id: "tpl_storefront",
    name: "Storefront",
    blurb: "Announcement bar, hero, four-up product grid and footer.",
    kind: "Commerce",
    build: storefront,
  },
  {
    id: "tpl_landing",
    name: "Landing page",
    blurb: "Nav, hero with two calls to action, product shot, three features, footer.",
    kind: "Marketing",
    build: landing,
  },
  {
    id: "tpl_chat",
    name: "Chat workspace",
    blurb: "Thread list, conversation header, message bubbles and a composer.",
    kind: "App",
    build: chatWorkspace,
  },
  {
    id: "tpl_admin",
    name: "Admin settings",
    blurb: "Side panel, tabbed settings form and a danger zone card.",
    kind: "App",
    build: admin,
  },
];

export function buildTemplate(id: string): ForgeNode | null {
  const tpl = TEMPLATES.find((t) => t.id === id);
  return tpl ? tpl.build() : null;
}

export type TemplatePart = {
  node: ForgeNode;
  depth: number;
  /** Short path label, e.g. "KPI row / Revenue". */
  trail: string;
};

/**
 * Every meaningful sub-part of a template, so the user can lift one piece
 * (a stat card, a side panel) into their own project with one click.
 * Layout shells and their named children down to depth 3, plus any card-like
 * block at depth 4 so nested panels stay reachable.
 */
export function templateParts(root: ForgeNode): TemplatePart[] {
  const out: TemplatePart[] = [];
  const walk = (node: ForgeNode, depth: number, trail: string) => {
    if (depth > 0) {
      const interesting =
        depth <= 2 ||
        node.type === "Card" ||
        node.type === "Grid" ||
        node.type === "Icon" ||
        node.type === "Button" ||
        node.type === "Badge" ||
        node.type === "Heading";
      if (interesting) {
        out.push({ node, depth, trail });
      }
    }
    if (depth >= 4) return;
    node.children.forEach((child) => walk(child, depth + 1, trail ? `${trail} / ${child.name}` : child.name));
  };
  walk(root, 0, "");
  return out;
}
