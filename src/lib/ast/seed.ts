import type { ForgeNode, ForgeProject, Styles } from "./types";
import { ELEMENTS } from "./registry";

let counter = 0;
const nid = (type: string) => `${type.toLowerCase().slice(0, 4)}_${(++counter).toString().padStart(3, "0")}`;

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

const text = (content: string, style: Styles, name = content.slice(0, 22) || "Text") =>
  node("Text", name, style, [], { text: content });

const heading = (content: string, style: Styles, name = content.slice(0, 22) || "Heading", level = "h2") =>
  node("Heading", name, style, [], { text: content, level });

const navItem = (label: string, active = false) =>
  text(label, {
    height: "27px",
    display: "flex",
    alignItems: "center",
    paddingX: "8px",
    borderRadius: "5px",
    fontSize: "10.5px",
    color: active ? "#eaeaee" : "#75757f",
    background: active ? "#15151a" : "transparent",
    whiteSpace: "nowrap",
  }, label);

function sidebar(logo: string, items: [string, boolean][], activeIndex = 0) {
  return node(
    "Stack",
    "Sidebar",
    {
      width: "150px",
      minHeight: "100%",
      padding: "11px 9px",
      gap: "2px",
      background: "#09090b",
      borderColor: "#16161b",
      borderRightWidth: "1px",
    },
    [
      node("Row", "Brand", { gap: "8px", marginBottom: "12px" }, [
        node(
          "Box",
          "Logo",
          {
            width: "24px",
            height: "24px",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            borderRadius: "6px",
            background: "#141419",
            borderWidth: "1px",
            borderColor: "#2b2b34",
          },
          [text(logo, { fontSize: "9px", color: "#cfcfd8" }, "Logo mark")],
        ),
      ]),
      ...items.map(([label, active], i) => navItem(label, i === activeIndex)),
    ],
  );
}

function statCard(label: string, value: string, delta: string) {
  return node(
    "Card",
    label,
    {
      padding: "9px 10px",
      gap: "3px",
      borderRadius: "8px",
      background: "#0d0d11",
      borderColor: "#1c1c23",
    },
    [
      text(label, { fontSize: "8.5px", color: "#6d6d78" }, `${label} label`),
      heading(value, { fontSize: "15px", fontWeight: "600", marginTop: "2px" }, `${label} value`, "h3"),
      text(delta, { fontSize: "8px", color: "#7d7d88" }, `${label} delta`),
    ],
  );
}

function chartBars() {
  const heights = ["30px", "46px", "38px", "58px", "51px", "68px", "61px", "82px"];
  return node(
    "Row",
    "Bars",
    { alignItems: "end", gap: "5px", height: "88px", marginTop: "6px" },
    heights.map((h, i) =>
      node("Box", `Bar ${i + 1}`, {
        flex: "1",
        height: h,
        background: i === heights.length - 1 ? "#d9d9e1" : "#24242c",
        borderRadius: "3px 3px 0px 0px",
      }),
    ),
  );
}

function tableRow(cells: string[], head = false) {
  return node(
    "Row",
    head ? "Table header" : `Order ${cells[0]}`,
    {
      justifyContent: "between",
      paddingY: "6px",
      borderColor: "#16161b",
      borderTopWidth: head ? "0px" : "1px",
      gap: "8px",
    },
    cells.map((cell, i) => {
      const style: Styles = {
        fontSize: head ? "8px" : "9px",
        color: head ? "#5e5e69" : i === 0 ? "#8d8d98" : "#b6b6c0",
        letterSpacing: head ? "0.07em" : "0",
        textAlign: i === 3 ? "right" : "left",
      };
      if (head) style.textTransform = "uppercase";
      if (i === 3) style.width = "70px";
      return text(cell, style, `${head ? "Header" : "Cell"} ${i + 1}`);
    }),
  );
}

function dashboardProject(): ForgeProject {
  const page = node("Page", "Page", { background: "#0a0a0d", padding: "0px" }, [
    node(
      "Row",
      "App shell",
      { alignItems: "stretch", gap: "0px", minHeight: "560px", background: "#0a0a0d" },
      [
        sidebar("F", [["Dashboard", true], ["Analytics", false], ["Products", false], ["Customers", false], ["Settings", false]]),
        node("Stack", "Main", { flex: "1", padding: "14px", gap: "10px", minWidth: "0px" }, [
          node("Row", "Top bar", { justifyContent: "between" }, [
            node(
              "Box",
              "Search field",
              {
                width: "220px",
                height: "26px",
                display: "flex",
                alignItems: "center",
                paddingX: "9px",
                borderRadius: "6px",
                background: "#0e0e12",
                borderWidth: "1px",
                borderColor: "#1e1e25",
              },
              [text("Search…", { fontSize: "9.5px", color: "#5a5a64" }, "Search placeholder")],
            ),
            node("Row", "Account", { gap: "8px" }, [
              node(
                "Box",
                "Avatar",
                {
                  width: "22px",
                  height: "22px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  borderRadius: "999px",
                  background: "#1a1a20",
                  borderWidth: "1px",
                  borderColor: "#2d2d36",
                },
                [text("A", { fontSize: "8px", color: "#c3c3cc" }, "Avatar initials")],
              ),
            ]),
          ]),
          node("Stack", "Page heading", { gap: "4px", marginTop: "4px" }, [
            heading("Welcome back, Ahmed", { fontSize: "17px", fontWeight: "600", color: "#f2f2f4" }, "Welcome heading"),
            text("Here's what's happening with your store today.", { fontSize: "10px", color: "#6f6f7a" }, "Welcome subtext"),
          ]),
          node("Row", "Stats and chart", { alignItems: "stretch", gap: "10px", marginTop: "4px" }, [
            node("Grid", "Stats", { flex: "1", gridColumns: "2", gap: "8px" }, [
              statCard("Total Sales", "$24,780", "+12.5% vs last week"),
              statCard("Total Users", "8,430", "+8.2% vs last week"),
              statCard("Total Orders", "1,250", "+14.7% vs last week"),
              statCard("Revenue", "$48,320", "+11.3% vs last week"),
            ]),
            node(
              "Card",
              "Revenue chart",
              { width: "280px", padding: "10px 11px", gap: "6px", borderRadius: "8px", background: "#0d0d11", borderColor: "#1c1c23" },
              [
                node("Row", "Chart header", { justifyContent: "between" }, [
                  text("Revenue overview", { fontSize: "10px", fontWeight: "550", color: "#dedee5" }, "Chart title"),
                  node("Badge", "Range", { fontSize: "8px", color: "#8a8a95", paddingX: "6px", paddingY: "2px" }, [], { text: "Last 30 days" }),
                ]),
                chartBars(),
                node("Row", "Axis", { justifyContent: "between", marginTop: "4px" }, [
                  text("Nov 1", { fontSize: "7.5px", color: "#4f4f59" }, "Axis start"),
                  text("Nov 29", { fontSize: "7.5px", color: "#4f4f59" }, "Axis end"),
                ]),
              ],
            ),
          ]),
          node(
            "Card",
            "Latest orders",
            { marginTop: "2px", padding: "6px 11px 4px", gap: "0px", borderRadius: "8px", background: "#0d0d11", borderColor: "#1c1c23" },
            [
              tableRow(["Order", "Customer", "Status", "Total"], true),
              tableRow(["#4821", "Amina Khalil", "Paid", "$240.00"]),
              tableRow(["#4820", "Youssef Hassan", "Paid", "$88.00"]),
              tableRow(["#4819", "Mariam Adel", "Pending", "$412.50"]),
            ],
          ),
        ]),
      ],
    ),
  ]);

  return { id: "proj_dashboard", name: "SaaS Dashboard", ast: page };
}

function storeProject(): ForgeProject {
  const page = node("Page", "Page", { background: "#0a0a0d", padding: "0px" }, [
    node("Row", "Store shell", { alignItems: "stretch", gap: "0px", minHeight: "330px", background: "#0a0a0d" }, [
      sidebar("S", [["Home", true], ["Shop", false], ["Categories", false], ["About", false], ["Contact", false]]),
      node(
        "Row",
        "Hero",
        { flex: "1", alignItems: "center", gap: "24px", padding: "26px 28px", background: "#0a0a0d" },
        [
          node("Stack", "Hero copy", { gap: "10px", maxWidth: "340px", alignItems: "start" }, [
            node("Badge", "Collection badge", { fontSize: "8.5px", color: "#b6b6c0", paddingX: "8px", paddingY: "3px" }, [], {
              text: "New collection",
            }),
            heading(
              "Upgrade Your Style Today",
              { fontSize: "30px", fontWeight: "600", lineHeight: "1.1", letterSpacing: "-0.03em", marginTop: "4px" },
              "Hero heading",
            ),
            text(
              "Discover premium products with unbeatable prices. Free shipping on every order over $50.",
              { fontSize: "11px", color: "#8a8a95", lineHeight: "1.55" },
              "Hero paragraph",
            ),
            node(
              "Button",
              "Shop now",
              { marginTop: "8px", height: "32px", paddingX: "16px", borderRadius: "6px", fontSize: "11px", width: "fit-content" },
              [],
              { text: "Shop now" },
            ),
          ]),
          node(
            "Image",
            "Product image",
            {
              width: "300px",
              height: "270px",
              borderRadius: "16px",
              borderColor: "#1a1a20",
              background: "radial-gradient(120% 100% at 70% 40%, #22222a 0%, #121216 45%, #0a0a0d 80%)",
            },
          ),
        ],
      ),
    ]),
  ]);

  return { id: "proj_store", name: "E-Commerce UI", ast: page };
}

export function seedProjects(): ForgeProject[] {
  counter = 0;
  return [dashboardProject(), storeProject()];
}
