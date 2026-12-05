import { uid, type ForgeNode } from "./types";
import { ELEMENTS } from "./registry";

/**
 * Store build character cast.
 *
 * The web build's cast also lists Dots, Clawd, Codex Pets and Jolly, which are other companies'
 * character designs. None of those ids exist here, so the Store build cannot offer them. The plush
 * set, which is SDEX Studio's own work, is what ships until an original cast replaces the rest.
 */
export type Char2D = { id: string; name: string; group: string; credit: string; animated: boolean };

const SDEX = "SDEX Studio original.";
const PLUSH = ["puff", "mochi", "tri", "cloud", "bunny", "kit", "drop", "sprout", "boo", "pom", "beanie", "phones", "bear"];

export const CHARS2D: Char2D[] = PLUSH.map((n) => ({
  id: "plush-" + n,
  name: "Plush " + n[0].toUpperCase() + n.slice(1),
  group: "SDEX Plush",
  credit: SDEX,
  animated: false,
}));

export const CHAR2D_GROUPS = ["SDEX Plush"];

export function charNode(c: Char2D, animated = true): ForgeNode {
  const def = ELEMENTS.Character;
  return {
    id: uid("char"),
    type: "Character",
    name: c.name,
    props: {
      ...(def.defaults.props ?? {}),
      kind: "plush",
      plush: c.id.slice(6),
      flat: c.id,
      still: animated && c.animated ? "0" : "1",
      anim: "bounce",
      speed: "1",
      credit: c.credit,
    },
    style: { ...(def.defaults.style ?? {}) },
    children: [],
  } as ForgeNode;
}
