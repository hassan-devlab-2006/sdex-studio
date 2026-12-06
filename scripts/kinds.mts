import { readFileSync } from "node:fs";
import { PIECE_KINDS, PIECE_COUNT, configurePartsLoader, loadKind } from "../src/lib/ast/pieces/index";

configurePartsLoader(async (kindId) => JSON.parse(readFileSync("public/parts/" + kindId + ".json", "utf8")));
console.log("total", PIECE_COUNT, "kinds", PIECE_KINDS.length);
console.log(PIECE_KINDS.map((k) => k.id + " (" + k.count + ") " + k.name + " - " + k.blurb).join("\n"));
const hero = await loadKind(PIECE_KINDS[0].id);
const v = hero.variants[0];
const tree = v.build();
const shape = (n: any, d = 0): string => "  ".repeat(d) + n.type + " / " + n.name + " / " + JSON.stringify(Object.keys(n.props).slice(0, 4)) + (n.props.text ? " text=" + String(n.props.text).slice(0, 30) : "") + (n.props.src ? " src=" + String(n.props.src).slice(0, 30) : "");
console.log("SAMPLE", hero.id, v.id, v.name, v.from, v.trail, v.nodes);
console.log(shape(tree));
console.log(tree.children.slice(0, 6).map((c: any) => shape(c, 1)).join("\n"));
