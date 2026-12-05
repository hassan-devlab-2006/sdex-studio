/**
 * Agent characters: friendly robot and mascot buddies. They share the human
 * character's frame (head centre 100,62, ground at y 278) and its part classes
 * (root, head, armL, armR, legL, legR), so every animation preset, every hat
 * and every pair of glasses works on them too. Original vector art only.
 */
import { CSS, ACCESSORIES, ANIMS, GLASSES, HATS, SKINS, col, glassesSvg, hatSvg, headphonesSvg, pick, type Opt } from "./character";

export const AGENT_KINDS: Opt[] = [
  { id: "human", label: "Human" }, { id: "bolt", label: "Bolt (robot)" }, { id: "blob", label: "Blobby" },
  { id: "chibi", label: "Chibi" }, { id: "orb", label: "Orb" }, { id: "catbot", label: "Cat-bot" },
  { id: "cube", label: "Cube" }, { id: "ghost", label: "Ghosty" },
  { id: "dotty", label: "Dotty" }, { id: "pinchy", label: "Pinchy (pixel crab)" }, { id: "bitpet", label: "Bitpet (pixel pet)" },
  { id: "fluff", label: "Fluffo (plush yeti)" }, { id: "bun", label: "Bun (plush bunny)" }, { id: "gizmo", label: "Gizmo (one-eye pet)" },
];
export const EXPRESSIONS: Opt[] = [
  { id: "happy", label: "Happy" }, { id: "calm", label: "Calm" }, { id: "wow", label: "Wow" },
  { id: "sleepy", label: "Sleepy" }, { id: "wink", label: "Wink" }, { id: "love", label: "Love" },
  { id: "cool", label: "Cool" }, { id: "focus", label: "Focus" },
];
/** Default body color per agent type, so a fresh pick looks right before any editing. */
export const AGENT_BODY: Record<string, string> = {
  bolt: "#e8ecf4", blob: "#7bd88f", chibi: "#f2f2f4", orb: "#c9d6ff", catbot: "#ffd6a5", cube: "#ffcf5c", ghost: "#f4f4fb", dotty: "#ff8a5c", pinchy: "#e8643c", bitpet: "#6ec1ff", fluff: "#eef3fb", bun: "#f6d9e6", gizmo: "#ffd166",
};

function shade(hex: string, amt: number): string {
  const h = hex.replace("#", "");
  const f = h.length === 3 ? h.split("").map((c) => c + c).join("") : h.slice(0, 6);
  const n = parseInt(f, 16);
  const ch = (v: number) => Math.max(0, Math.min(255, Math.round(v + amt * (amt < 0 ? v : 255 - v))));
  const r = ch((n >> 16) & 255), g = ch((n >> 8) & 255), b = ch(n & 255);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

/** Eyes and mouth for a screen face, centred on (100, cy). */
function face(expr: string, ink: string, cy: number, gap = 12, size = 1): string {
  const x1 = 100 - gap, x2 = 100 + gap;
  const r = 4.6 * size;
  let eyes = "";
  switch (expr) {
    case "calm": eyes = `<circle cx="${x1}" cy="${cy}" r="${r}" fill="${ink}"/><circle cx="${x2}" cy="${cy}" r="${r}" fill="${ink}"/>`; break;
    case "wow": eyes = `<circle cx="${x1}" cy="${cy}" r="${r * 1.5}" fill="${ink}"/><circle cx="${x2}" cy="${cy}" r="${r * 1.5}" fill="${ink}"/><circle cx="${x1 + 1.5}" cy="${cy - 2}" r="${r * 0.45}" fill="#fff"/><circle cx="${x2 + 1.5}" cy="${cy - 2}" r="${r * 0.45}" fill="#fff"/>`; break;
    case "sleepy": eyes = `<path d="M${x1 - 6} ${cy} h12 M${x2 - 6} ${cy} h12" stroke="${ink}" stroke-width="3.4" stroke-linecap="round"/>`; break;
    case "wink": eyes = `<circle cx="${x1}" cy="${cy}" r="${r}" fill="${ink}"/><path d="M${x2 - 6} ${cy + 2} q6 -8 12 0" fill="none" stroke="${ink}" stroke-width="3.2" stroke-linecap="round"/>`; break;
    case "love": eyes = [x1, x2].map((x) => `<path d="M${x} ${cy + 6} c-9 -6 -8 -14 -2 -14 c3 0 2 3 2 3 c0 0 -1 -3 2 -3 c6 0 7 8 -2 14z" fill="${ink}"/>`).join(""); break;
    case "cool": eyes = `<rect x="${x1 - 9}" y="${cy - 5}" width="18" height="10" rx="4" fill="${ink}"/><rect x="${x2 - 9}" y="${cy - 5}" width="18" height="10" rx="4" fill="${ink}"/><path d="M${x1 + 9} ${cy - 1} h${x2 - x1 - 18}" stroke="${ink}" stroke-width="2.4"/>`; break;
    case "focus": eyes = `<path d="M${x1 - 6} ${cy - 3} l12 3 l-12 3z M${x2 + 6} ${cy - 3} l-12 3 l12 3z" fill="${ink}"/>`; break;
    default: eyes = `<path d="M${x1 - 6} ${cy + 2} q6 -9 12 0" fill="none" stroke="${ink}" stroke-width="3.4" stroke-linecap="round"/><path d="M${x2 - 6} ${cy + 2} q6 -9 12 0" fill="none" stroke="${ink}" stroke-width="3.4" stroke-linecap="round"/>`;
  }
  const mouth = expr === "wow" ? `<ellipse cx="100" cy="${cy + 15}" rx="4" ry="5" fill="${ink}"/>` : expr === "sleepy" ? `<path d="M95 ${cy + 14} h10" stroke="${ink}" stroke-width="2.6" stroke-linecap="round"/>` : `<path d="M${95} ${cy + 12} q5 6 10 0" fill="none" stroke="${ink}" stroke-width="2.6" stroke-linecap="round"/>`;
  return `<g class="eyes" style="transform-origin:100px ${cy}px">${eyes}</g>${mouth}`;
}

export function renderAgent(p: Record<string, string>, seed = "c"): string {
  const kind = ["bolt", "blob", "chibi", "orb", "catbot", "cube", "ghost"].includes(p.kind) ? p.kind : "bolt";
  const body = col(p.bodyColor, AGENT_BODY[kind]);
  const dk = shade(body, -0.16);
  const lt = shade(body, 0.5);
  const glow = col(p.glowColor, "#5eead4");
  const expr = EXPR_IDS.includes(p.expr) ? p.expr : "happy";
  const hatId = pick(HATS, p.hat, "none");
  const glId = pick(GLASSES, p.glasses, "none");
  const accId = pick(ACCESSORIES, p.acc, "none");
  const anim = pick(ANIMS, p.anim, "idle");
  const speed = Math.max(0.25, Math.min(3, parseFloat(p.speed) || 1));
  const hatC = col(p.hatColor, "#d94f4f");
  const accC = col(p.accColor, "#f0b429");
  const shade2 = "rgba(0,0,0,.18)";
  const plate = "#14161f";
  const skin = col(p.skin, SKINS[1]);
  const hair = col(p.hair, "#4a2e1d");
  void seed;

  const limb = (cls: string, x: number, y: number, w: number, h: number, fill: string, px: number, py: number, hand?: string) =>
    `<g class="${cls}" style="transform-origin:${px}px ${py}px"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${w / 2}" fill="${fill}"/>${hand ?? ""}</g>`;

  // scarf / cape / backpack / necklace share the human accessory art, positioned for the torso at y~100-170
  const accBehind = accId === "cape" ? `<path d="M74 104 L126 104 L142 230 Q100 246 58 230 Z" fill="${accC}"/>` : accId === "backpack" ? `<rect x="60" y="104" width="80" height="64" rx="16" fill="${accC}"/>` : "";
  const accFront = accId === "scarf" ? `<rect x="78" y="92" width="44" height="14" rx="7" fill="${accC}"/><rect x="104" y="100" width="12" height="34" rx="5" fill="${accC}"/>` : accId === "necklace" ? `<path d="M84 104 Q100 130 116 104" fill="none" stroke="${accC}" stroke-width="3"/><circle cx="100" cy="118" r="4.5" fill="${accC}"/>` : "";
  const worn = (dy: number) => `<g transform="translate(0 ${dy})">${glassesSvg(glId)}${hatSvg(hatId, hatC, shade2)}${headphonesSvg(accId, accC)}</g>`;

  let legs = "", arms = "", torso = "", head = "", behind = "", extra = "";
  let shadowW = 44;

  if (kind === "bolt") {
    legs = limb("legL", 80, 164, 14, 86, dk, 87, 168, `<rect x="74" y="244" width="28" height="14" rx="7" fill="${body}"/>`) + limb("legR", 106, 164, 14, 86, dk, 113, 168, `<rect x="98" y="244" width="28" height="14" rx="7" fill="${body}"/>`);
    arms = limb("armL", 56, 104, 13, 50, dk, 62, 108, `<circle cx="62" cy="158" r="8" fill="${body}"/>`) + limb("armR", 131, 104, 13, 50, dk, 138, 108, `<circle cx="138" cy="158" r="8" fill="${body}"/>`);
    torso = `<rect x="72" y="96" width="56" height="76" rx="22" fill="${body}"/><rect x="72" y="146" width="56" height="26" rx="13" fill="${shade2}"/><circle cx="100" cy="126" r="9" fill="${plate}"/><circle class="glow" cx="100" cy="126" r="5" fill="${glow}"/>`;
    head = `<g class="head" style="transform-origin:100px 96px"><rect x="92" y="86" width="16" height="14" fill="${dk}"/><line x1="100" y1="28" x2="100" y2="12" stroke="${dk}" stroke-width="4" stroke-linecap="round"/><circle class="antenna" cx="100" cy="10" r="6" fill="${glow}" style="transform-origin:100px 28px"/><circle cx="62" cy="60" r="8" fill="${dk}"/><circle cx="138" cy="60" r="8" fill="${dk}"/><rect x="64" y="28" width="72" height="66" rx="26" fill="${body}"/><rect x="64" y="28" width="72" height="22" rx="22" fill="${lt}" opacity=".55"/><rect x="72" y="38" width="56" height="46" rx="19" fill="${plate}"/>${face(expr, glow, 60, 13)}${worn(0)}</g>`;
  } else if (kind === "blob") {
    shadowW = 52;
    legs = `<g class="legL" style="transform-origin:82px 236px"><ellipse cx="82" cy="250" rx="16" ry="9" fill="${dk}"/></g><g class="legR" style="transform-origin:118px 236px"><ellipse cx="118" cy="250" rx="16" ry="9" fill="${dk}"/></g>`;
    arms = `<g class="armL" style="transform-origin:62px 150px"><ellipse cx="54" cy="168" rx="9" ry="15" fill="${dk}"/></g><g class="armR" style="transform-origin:138px 150px"><ellipse cx="146" cy="168" rx="9" ry="15" fill="${dk}"/></g>`;
    torso = `<path d="M56 140 Q52 52 100 42 Q148 52 144 140 Q150 246 100 252 Q50 246 56 140Z" fill="${body}"/><path d="M68 70 Q76 50 96 48" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".5"/><ellipse cx="100" cy="206" rx="30" ry="22" fill="${lt}" opacity=".55"/>`;
    head = `<g class="head" style="transform-origin:100px 130px"><path class="antenna" d="M100 44 Q96 26 106 20 Q116 30 100 44z" fill="${glow}" style="transform-origin:100px 44px"/>${face(expr, "#1b1b1f", 104, 20, 1.25)}<circle cx="70" cy="122" r="9" fill="#ff7a8a" opacity=".35"/><circle cx="130" cy="122" r="9" fill="#ff7a8a" opacity=".35"/>${worn(18)}</g>`;
  } else if (kind === "chibi") {
    legs = limb("legL", 82, 176, 14, 70, hair, 89, 180, `<ellipse cx="86" cy="250" rx="15" ry="8" fill="${dk}"/>`) + limb("legR", 104, 176, 14, 70, hair, 111, 180, `<ellipse cx="114" cy="250" rx="15" ry="8" fill="${dk}"/>`);
    arms = limb("armL", 62, 124, 12, 44, skin, 68, 128) + limb("armR", 126, 124, 12, 44, skin, 132, 128);
    torso = `<rect x="76" y="118" width="48" height="64" rx="18" fill="${body}"/><rect x="76" y="160" width="48" height="22" rx="11" fill="${shade2}"/>`;
    head = `<g class="head" style="transform-origin:100px 112px"><rect x="92" y="104" width="16" height="12" fill="${skin}"/><circle cx="100" cy="66" r="48" fill="${skin}"/><path d="M52 62 Q50 14 100 14 Q150 14 148 62 Q130 36 100 40 Q70 36 52 62z" fill="${hair}"/><path d="M52 62 Q50 90 62 100 L62 70z M148 62 Q150 90 138 100 L138 70z" fill="${hair}"/><g class="eyes" style="transform-origin:100px 74px"><ellipse cx="82" cy="74" rx="7" ry="9" fill="#1b1b1f"/><ellipse cx="118" cy="74" rx="7" ry="9" fill="#1b1b1f"/><circle cx="84.5" cy="70" r="3" fill="#fff"/><circle cx="120.5" cy="70" r="3" fill="#fff"/></g><path d="M92 92 Q100 99 108 92" fill="none" stroke="#1b1b1f" stroke-width="2.6" stroke-linecap="round"/><circle cx="68" cy="88" r="6" fill="#ff7a8a" opacity=".35"/><circle cx="132" cy="88" r="6" fill="#ff7a8a" opacity=".35"/><path d="M50 74 Q50 40 100 40 Q150 40 150 74" fill="none" stroke="${glow}" stroke-width="5"/><rect x="42" y="66" width="14" height="26" rx="7" fill="${glow}"/><rect x="144" y="66" width="14" height="26" rx="7" fill="${glow}"/><path d="M50 90 Q58 112 82 110" fill="none" stroke="${glow}" stroke-width="3"/><circle class="antenna" cx="84" cy="110" r="4" fill="#fff" style="transform-origin:84px 110px"/>${worn(-8)}</g>`;
  } else if (kind === "orb") {
    shadowW = 30;
    arms = `<g class="armL" style="transform-origin:100px 150px"><circle cx="40" cy="160" r="11" fill="${dk}"/></g><g class="armR" style="transform-origin:100px 150px"><circle cx="160" cy="160" r="11" fill="${dk}"/></g>`;
    behind = `<ellipse class="glow" cx="100" cy="236" rx="26" ry="8" fill="${glow}" opacity=".7"/><path d="M82 206 L118 206 L108 236 L92 236z" fill="${glow}" opacity=".35"/>`;
    torso = `<g class="ring" style="transform-origin:100px 150px"><ellipse cx="100" cy="150" rx="74" ry="14" fill="none" stroke="${glow}" stroke-width="4" opacity=".8"/></g>`;
    head = `<g class="head" style="transform-origin:100px 150px"><circle cx="100" cy="150" r="56" fill="${body}"/><path d="M60 128 Q68 96 98 94" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity=".6"/><ellipse cx="100" cy="150" rx="40" ry="28" fill="${plate}"/><g transform="translate(0 88)">${face(expr, glow, 60, 13)}</g><path class="antenna" d="M100 94 L100 80" stroke="${dk}" stroke-width="4" stroke-linecap="round" style="transform-origin:100px 94px"/><circle class="antenna" cx="100" cy="76" r="5.5" fill="${glow}" style="transform-origin:100px 94px"/>${worn(66)}</g>`;
  } else if (kind === "catbot") {
    legs = limb("legL", 80, 164, 15, 86, dk, 87, 168, `<ellipse cx="86" cy="252" rx="17" ry="8" fill="${body}"/>`) + limb("legR", 105, 164, 15, 86, dk, 113, 168, `<ellipse cx="114" cy="252" rx="17" ry="8" fill="${body}"/>`);
    arms = limb("armL", 56, 106, 13, 50, dk, 62, 110, `<circle cx="62" cy="160" r="8" fill="${body}"/>`) + limb("armR", 131, 106, 13, 50, dk, 138, 110, `<circle cx="138" cy="160" r="8" fill="${body}"/>`);
    behind = `<g class="tail" style="transform-origin:122px 170px"><path d="M122 170 Q172 170 166 120 Q164 104 176 100" fill="none" stroke="${dk}" stroke-width="12" stroke-linecap="round"/></g>${accBehind}`;
    torso = `<rect x="74" y="98" width="52" height="74" rx="22" fill="${body}"/><ellipse cx="100" cy="146" rx="18" ry="22" fill="${lt}" opacity=".7"/><circle cx="100" cy="106" r="6" fill="${glow}"/><circle cx="100" cy="106" r="2.4" fill="#fff"/>`;
    head = `<g class="head" style="transform-origin:100px 96px"><g class="ear" style="transform-origin:76px 38px"><path d="M62 44 L66 10 L92 34z" fill="${body}"/><path d="M68 36 L70 20 L84 33z" fill="#ff9fb2"/></g><g class="ear" style="transform-origin:124px 38px"><path d="M138 44 L134 10 L108 34z" fill="${body}"/><path d="M132 36 L130 20 L116 33z" fill="#ff9fb2"/></g><rect x="60" y="28" width="80" height="64" rx="30" fill="${body}"/><rect x="68" y="38" width="64" height="44" rx="22" fill="${plate}"/>${face(expr, glow, 58, 13)}<path d="M96 70 h8 l-4 5z" fill="#ff9fb2"/><path d="M52 66 l14 3 M52 76 l14 -2 M148 66 l-14 3 M148 76 l-14 -2" stroke="${dk}" stroke-width="2.2" stroke-linecap="round"/><rect x="82" y="88" width="36" height="8" rx="4" fill="${accC}"/><circle cx="100" cy="98" r="4" fill="#f0b429"/>${worn(0)}</g>`;
  } else if (kind === "cube") {
    legs = limb("legL", 82, 168, 10, 84, dk, 87, 172, `<rect x="74" y="246" width="26" height="12" rx="3" fill="${body}"/>`) + limb("legR", 108, 168, 10, 84, dk, 113, 172, `<rect x="100" y="246" width="26" height="12" rx="3" fill="${body}"/>`);
    arms = limb("armL", 52, 104, 9, 56, dk, 56, 108, `<rect x="48" y="156" width="17" height="14" rx="3" fill="${body}"/>`) + limb("armR", 139, 104, 9, 56, dk, 143, 108, `<rect x="135" y="156" width="17" height="14" rx="3" fill="${body}"/>`);
    torso = `<rect x="78" y="92" width="44" height="80" rx="8" fill="${dk}"/><rect x="86" y="108" width="28" height="12" rx="3" fill="${plate}"/><rect x="88" y="111" width="${8 + (expr === "wow" ? 14 : 6)}" height="6" rx="2" fill="${glow}"/>`;
    const px = (x: number, y: number, w = 8, h = 8) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="1.5" fill="${glow}"/>`;
    const eyes = expr === "sleepy" ? px(78, 62, 14, 4) + px(108, 62, 14, 4) : expr === "wow" ? px(76, 52, 14, 14) + px(110, 52, 14, 14) : expr === "love" ? px(76, 54, 6, 6) + px(82, 50, 6, 6) + px(88, 54, 6, 6) + px(82, 60, 6, 6) + px(106, 54, 6, 6) + px(112, 50, 6, 6) + px(118, 54, 6, 6) + px(112, 60, 6, 6) : expr === "wink" ? px(78, 54, 10, 10) + px(108, 62, 14, 4) : px(78, 54, 10, 10) + px(112, 54, 10, 10);
    const mouth = expr === "sleepy" ? px(94, 78, 12, 4) : px(86, 76, 6, 6) + px(92, 80, 16, 4) + px(108, 76, 6, 6);
    head = `<g class="head" style="transform-origin:100px 96px"><polygon points="62,34 78,18 138,18 122,34" fill="${lt}"/><polygon points="122,34 138,18 138,78 122,94" fill="${dk}"/><rect x="62" y="34" width="60" height="60" rx="6" fill="${body}"/><rect x="70" y="42" width="44" height="44" rx="5" fill="${plate}" transform="translate(0 0)"/><g class="eyes" style="transform-origin:92px 60px">${eyes}</g>${mouth}<line x1="100" y1="18" x2="100" y2="6" stroke="${dk}" stroke-width="4"/><rect class="antenna" x="94" y="-2" width="12" height="10" rx="2" fill="${glow}" style="transform-origin:100px 18px"/>${worn(0)}</g>`;
    shadowW = 40;
  } else {
    // ghost
    shadowW = 34;
    arms = `<g class="armL" style="transform-origin:66px 130px"><path d="M62 130 Q40 140 46 164 Q56 150 66 150z" fill="${body}"/></g><g class="armR" style="transform-origin:134px 130px"><path d="M138 130 Q160 140 154 164 Q144 150 134 150z" fill="${body}"/></g>`;
    behind = `<ellipse class="glow" cx="100" cy="270" rx="34" ry="6" fill="${glow}" opacity=".35"/>`;
    torso = `<path d="M60 130 Q54 40 100 34 Q146 40 140 130 L140 236 Q128 222 118 238 Q108 222 100 238 Q92 222 82 238 Q72 222 60 236Z" fill="${body}"/><path d="M70 76 Q76 52 98 46" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".7"/><path d="M60 200 L60 236 Q72 222 82 238 L82 200z" fill="${shade2}" opacity=".5"/>`;
    head = `<g class="head" style="transform-origin:100px 120px"><g class="eyes" style="transform-origin:100px 96px"><ellipse cx="82" cy="96" rx="7.5" ry="11" fill="#1b1b1f"/><ellipse cx="118" cy="96" rx="7.5" ry="11" fill="#1b1b1f"/><circle cx="85" cy="91" r="3.2" fill="#fff"/><circle cx="121" cy="91" r="3.2" fill="#fff"/></g><ellipse cx="100" cy="120" rx="6" ry="${expr === "wow" ? 8 : 5}" fill="#1b1b1f"/><circle cx="68" cy="112" r="8" fill="#ff7a8a" opacity=".35"/><circle cx="132" cy="112" r="8" fill="#ff7a8a" opacity=".35"/>${worn(12)}</g>`;
  }
  void accFront;
  const front = kind === "bolt" || kind === "catbot" || kind === "chibi" || kind === "cube" ? accFront : "";
  const behindAll = kind === "catbot" ? behind : accBehind + behind;
  const root = `<g class="root" style="transform-origin:100px 280px">${behindAll}${legs}${arms}${torso}${front}${head}${extra}</g>`;
  const shadow = `<ellipse cx="100" cy="278" rx="${anim === "float" || anim === "hover" || anim === "jump" || kind === "orb" || kind === "ghost" ? shadowW * 0.7 : shadowW}" ry="7" fill="rgba(0,0,0,.28)"/>`;
  return `<style>${CSS}</style><g class="fc fc-${anim}" style="--s:${speed}">${shadow}${root}</g>`;
}

const EXPR_IDS = EXPRESSIONS.map((e) => e.id);

/** Outfits for the family characters (dotty, pinchy, bitpet, gizmo, fluff, bun). */
export const FAMILY_KINDS = ["dotty", "pinchy", "bitpet", "gizmo", "fluff", "bun"];
export const OUTFITS: Opt[] = [
  { id: "none", label: "None" }, { id: "tee", label: "T-shirt" }, { id: "hoodie", label: "Hoodie" }, { id: "sweater", label: "Sweater" },
  { id: "overalls", label: "Overalls" }, { id: "suit", label: "Suit and tie" }, { id: "tux", label: "Tuxedo" },
];
