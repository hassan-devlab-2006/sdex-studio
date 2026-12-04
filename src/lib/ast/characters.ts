import { uid, type ForgeNode } from "./types";
import { ELEMENTS } from "./registry";

/** Reference-style and original 2D characters. Each has a static PNG and an animated SVG. */
export type Char2D = { id: string; name: string; group: string; credit: string; animated: boolean };

const OPENAI = "Style inspired by OpenAI Dots. Design belongs to OpenAI.";
const CLAUDE = "Style inspired by Clawd. Design belongs to Anthropic (Claude).";
const CODEX = "Style inspired by Codex Pets. Design belongs to OpenAI Codex.";
const META = "Style inspired by Muse Jolly. Design belongs to Meta.";
const SDEX = "SDEX Studio original.";

const ref = (id: string, name: string, group: string, credit: string): Char2D => ({ id, name, group, credit, animated: true });
export const CHARS2D: Char2D[] = [
  ref("dots-yellow", "Dots Yellow", "Dots", OPENAI), ref("dots-blue", "Dots Blue", "Dots", OPENAI), ref("dots-pink", "Dots Pink", "Dots", OPENAI),
  ref("dots-green", "Dots Green", "Dots", OPENAI), ref("dots-cream", "Dots Cream", "Dots", OPENAI),
  ref("clawd", "Clawd", "Clawd", CLAUDE), ref("clawd-pink", "Clawd Sunset", "Clawd", CLAUDE),
  ref("codex-blue", "Codex Blue", "Codex Pets", CODEX), ref("codex-seedy", "Seedy", "Codex Pets", CODEX), ref("codex-bsod", "BSOD", "Codex Pets", CODEX),
  ref("jolly", "Jolly", "Jolly", META),
  ref("grok", "Grok", "Grok", "Grok-style bot, original SDEX drawing inspired by xAI Grok"),
  ...["puff", "mochi", "tri", "cloud", "bunny", "kit", "drop", "sprout", "boo", "pom", "beanie", "phones", "bear"].map((n) => ({
    id: "plush-" + n, name: "Plush " + n[0].toUpperCase() + n.slice(1), group: "SDEX Plush", credit: SDEX, animated: false })),
];
export const CHAR2D_GROUPS = ["Dots", "Clawd", "Codex Pets", "Jolly", "SDEX Plush"];

export function charNode(c: Char2D, animated = true): ForgeNode {
  const def = ELEMENTS.Character;
  return {
    id: uid("char"), type: "Character", name: c.name,
    props: { ...(def.defaults.props ?? {}), ...(c.id.startsWith("plush-") ? { kind: "plush", plush: c.id.slice(6) } : { kind: "flat" }), flat: c.id, still: animated && c.animated ? "0" : "1", anim: "bounce", speed: "1", credit: c.credit.replace(/[^a-zA-Z0-9 .\-]/g, "").slice(0, 120) },
    style: { ...(def.defaults.style ?? {}), width: "200px", height: "220px" },
    children: [],
  };
}
