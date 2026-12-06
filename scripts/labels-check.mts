import { composeSite } from "../src/lib/ast/compose-sections";
import { screenLabels, previewBar } from "../src/lib/share";

for (const subject of [
  { name: "Salt & Ember", description: "a wood-fired restaurant in Hurghada serving the day's catch" },
  { name: "Marta Vidal", description: "portfolio of a freelance graphic designer working on brand identities" },
  { name: "Relay", description: "developer documentation for a webhook delivery API" },
]) {
  const { ast } = composeSite(subject as never);
  console.log(subject.name, JSON.stringify(screenLabels(ast)));
}

// A single-page tree must produce no bar at all.
const one = { id: "root", type: "Page", name: "One", props: {}, style: {}, children: [
  { id: "a", type: "Row", name: "Hero split", props: { view: "home" }, style: {}, children: [] },
] } as never;
const items = screenLabels(one);
console.log("single page items:", JSON.stringify(items), "bar:", JSON.stringify(previewBar("p_x", "t", items, "home")));

const { ast } = composeSite({ name: "Salt & Ember", description: "wood-fired restaurant in Hurghada" } as never);
const items2 = screenLabels(ast);
const bar = previewBar("p_x", "tok", items2, "menu");
console.log("bar length", bar.length);
console.log("chips:", [...bar.matchAll(/>([A-Za-z ]+)<\/a>/g)].map((m) => m[1]).join(" | "));
console.log("active:", bar.includes('background:#f2f2f4;color:#18181a">Menu<') ? "Menu highlighted" : "MISSING");
console.log("section names leaked:", /Hero split|Page head/.test(bar) ? "YES" : "no");
