/**
 * SDEX Studio character system. A Character is one AST node whose props describe
 * the look (skin, hair, outfit pieces) and the motion (animation preset +
 * speed). It renders to a self-contained SVG string (art + the CSS keyframes
 * it needs), so the editor preview and the exported code are identical.
 * Everything is original vector art. No outside assets, nothing leaves the
 * device.
 */

import { renderAgent } from "./agents";

export type Opt = { id: string; label: string };

export const SKINS = ["#f6d7bd", "#eec39e", "#d9a273", "#b97d52", "#8d5a3a", "#5e3b27", "#f1c9b8", "#c68a6b"];
export const HAIR_COLORS = ["#1b1b1f", "#4a2e1d", "#7a4a2a", "#c58a3f", "#e8cf8a", "#b53a2c", "#6b6f78", "#3d5bd9", "#d94f9a", "#2fa36b"];
export const CLOTH_COLORS = ["#f2f2f4", "#1b1b1f", "#3d5bd9", "#d94f4f", "#2fa36b", "#f0b429", "#8a4fe0", "#ec6bb0", "#f0793a", "#6b7280", "#14b8a6", "#7c4a2a"];

export const HAIR_STYLES: Opt[] = [
  { id: "short", label: "Short" }, { id: "long", label: "Long" }, { id: "bun", label: "Bun" },
  { id: "spiky", label: "Spiky" }, { id: "curly", label: "Curly" }, { id: "bob", label: "Bob" },
  { id: "mohawk", label: "Mohawk" }, { id: "ponytail", label: "Ponytail" }, { id: "bald", label: "Bald" },
];
export const TOPS: Opt[] = [
  { id: "tee", label: "T-shirt" }, { id: "long", label: "Long sleeve" }, { id: "hoodie", label: "Hoodie" },
  { id: "tank", label: "Tank" }, { id: "jacket", label: "Jacket" }, { id: "sweater", label: "Sweater" },
  { id: "suit", label: "Suit" }, { id: "dress", label: "Dress" }, { id: "jersey", label: "Jersey" },
  { id: "vest", label: "Vest" }, { id: "polo", label: "Polo" }, { id: "robe", label: "Robe" },
];
export const BOTTOMS: Opt[] = [
  { id: "jeans", label: "Jeans" }, { id: "shorts", label: "Shorts" }, { id: "skirt", label: "Skirt" },
  { id: "joggers", label: "Joggers" }, { id: "cargo", label: "Cargo" }, { id: "leggings", label: "Leggings" },
  { id: "bermuda", label: "Bermuda" }, { id: "none", label: "None" },
];
export const SHOES: Opt[] = [
  { id: "sneakers", label: "Sneakers" }, { id: "boots", label: "Boots" }, { id: "loafers", label: "Loafers" },
  { id: "hightops", label: "High-tops" }, { id: "sandals", label: "Sandals" }, { id: "none", label: "Barefoot" },
];
export const HATS: Opt[] = [
  { id: "none", label: "None" }, { id: "cap", label: "Cap" }, { id: "beanie", label: "Beanie" },
  { id: "crown", label: "Crown" }, { id: "wizard", label: "Wizard" }, { id: "headband", label: "Headband" },
  { id: "cowboy", label: "Cowboy" }, { id: "helmet", label: "Helmet" }, { id: "chef", label: "Chef" },
  { id: "party", label: "Party" }, { id: "tophat", label: "Top hat" }, { id: "beret", label: "Beret" }, { id: "bucket", label: "Bucket" },
];
export const GLASSES: Opt[] = [
  { id: "none", label: "None" }, { id: "round", label: "Round" }, { id: "square", label: "Square" },
  { id: "shades", label: "Shades" }, { id: "visor", label: "Visor" }, { id: "monocle", label: "Monocle" },
];
export const ACCESSORIES: Opt[] = [
  { id: "none", label: "None" }, { id: "scarf", label: "Scarf" }, { id: "backpack", label: "Backpack" },
  { id: "headphones", label: "Headphones" }, { id: "cape", label: "Cape" }, { id: "necklace", label: "Necklace" }, { id: "bowtie", label: "Bow tie" },
];
export const ANIMS: Opt[] = [
  { id: "idle", label: "Idle" }, { id: "wave", label: "Wave" }, { id: "dance", label: "Dance" },
  { id: "walk", label: "Walk" }, { id: "run", label: "Run" }, { id: "jump", label: "Jump" },
  { id: "spin", label: "Spin" }, { id: "clap", label: "Clap" }, { id: "nod", label: "Nod yes" },
  { id: "shake", label: "Shake no" }, { id: "float", label: "Float" }, { id: "wobble", label: "Wobble" },
  { id: "bounce", label: "Bounce" }, { id: "flex", label: "Flex" }, { id: "sway", label: "Sway" },
  { id: "kick", label: "Kick" }, { id: "hop", label: "Hop" }, { id: "bow", label: "Bow" },
  { id: "cheer", label: "Cheer" }, { id: "sleepy", label: "Sleepy" }, { id: "punch", label: "Punch" },
  { id: "salute", label: "Salute" }, { id: "twirl", label: "Twirl" }, { id: "moonwalk", label: "Moonwalk" },
  { id: "none", label: "Still" },
];
/** Added with the agent characters. They work on every character; the eye, antenna, tail and ring ones need an agent body. */
export const NEW_ANIMS: Opt[] = [
  { id: "blink", label: "Blink" }, { id: "scan", label: "Scan" }, { id: "think", label: "Think" },
  { id: "typing", label: "Typing" }, { id: "glitch", label: "Glitch" }, { id: "pulse", label: "Pulse" },
  { id: "shy", label: "Shy" }, { id: "dizzy", label: "Dizzy" }, { id: "hover", label: "Hover" },
  { id: "wag", label: "Tail wag" }, { id: "boot", label: "Boot up" }, { id: "peek", label: "Peek" },
];
ANIMS.splice(ANIMS.length - 1, 0, ...NEW_ANIMS);

export const CHARACTER_DEFAULTS: Record<string, string> = {
  skin: SKINS[1], hair: HAIR_COLORS[1], hairStyle: "short", top: "hoodie", topColor: "#3d5bd9",
  bottom: "jeans", bottomColor: "#2b3a67", shoes: "sneakers", shoesColor: "#f2f2f4",
  hat: "none", hatColor: "#d94f4f", glasses: "none", acc: "none", accColor: "#f0b429",
  anim: "wave", speed: "1", topTex: "", bottomTex: "",
  kind: "human", expr: "happy", bodyColor: "#3d5bd9", glowColor: "#5eead4",
};

export function pick(list: Opt[], id: string, fallback: string): string {
  return list.some((o) => o.id === id) ? id : fallback;
}
const COLOR = /^#[0-9a-fA-F]{3,8}$/;
export function col(v: string | undefined, fb: string) {
  return v && COLOR.test(v) ? v : fb;
}
export const TEX = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;

export const CSS = `
.fc *{transform-box:view-box}
@keyframes fcSwingA{0%,100%{transform:rotate(-28deg)}50%{transform:rotate(28deg)}}
@keyframes fcSwingB{0%,100%{transform:rotate(28deg)}50%{transform:rotate(-28deg)}}
@keyframes fcWave{0%,100%{transform:rotate(-140deg)}50%{transform:rotate(-175deg)}}
@keyframes fcUpL{0%,100%{transform:rotate(150deg)}50%{transform:rotate(175deg)}}
@keyframes fcUpR{0%,100%{transform:rotate(-150deg)}50%{transform:rotate(-175deg)}}
@keyframes fcBob{0%,100%{transform:translateY(0)}50%{transform:translateY(-5px)}}
@keyframes fcBobBig{0%,100%{transform:translateY(0)}50%{transform:translateY(-14px)}}
@keyframes fcJump{0%,100%{transform:translateY(0) scaleY(.96)}40%{transform:translateY(-46px) scaleY(1.03)}70%{transform:translateY(0) scaleY(.94)}}
@keyframes fcTurn{0%,100%{transform:scaleX(1)}50%{transform:scaleX(-1)}}
@keyframes fcNod{0%,100%{transform:rotate(0)}50%{transform:rotate(14deg)}}
@keyframes fcNo{0%,100%{transform:translateX(0)}25%{transform:translateX(-5px)}75%{transform:translateX(5px)}}
@keyframes fcTilt{0%,100%{transform:rotate(-5deg)}50%{transform:rotate(5deg)}}
@keyframes fcFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-22px)}}
@keyframes fcWobble{0%,100%{transform:rotate(-7deg)}50%{transform:rotate(7deg)}}
@keyframes fcSquash{0%,100%{transform:scale(1,1)}50%{transform:scale(1.08,.9)}}
@keyframes fcSway{0%,100%{transform:translateX(-10px) rotate(-3deg)}50%{transform:translateX(10px) rotate(3deg)}}
@keyframes fcClapL{0%,100%{transform:rotate(-70deg)}50%{transform:rotate(-38deg)}}
@keyframes fcClapR{0%,100%{transform:rotate(70deg)}50%{transform:rotate(38deg)}}
@keyframes fcFlexL{0%,100%{transform:rotate(100deg)}50%{transform:rotate(125deg)}}
@keyframes fcFlexR{0%,100%{transform:rotate(-100deg)}50%{transform:rotate(-125deg)}}
@keyframes fcKick{0%,60%,100%{transform:rotate(0)}30%{transform:rotate(-70deg)}}
@keyframes fcBow{0%,100%{transform:rotate(0)}50%{transform:rotate(26deg)}}
@keyframes fcDroop{0%,100%{transform:rotate(0)}50%{transform:rotate(18deg) translateY(4px)}}
@keyframes fcPunch{0%,50%,100%{transform:rotate(0)}25%{transform:rotate(-95deg)}}
@keyframes fcSalute{0%,100%{transform:rotate(-155deg)}50%{transform:rotate(-150deg)}}
@keyframes fcSlide{0%,100%{transform:translateX(-14px)}50%{transform:translateX(14px)}}
@keyframes fcShift{0%,100%{transform:rotate(-18deg)}50%{transform:rotate(18deg)}}
@keyframes fcBlink{0%,88%,100%{transform:scaleY(1)}93%{transform:scaleY(.08)}}
@keyframes fcScan{0%,100%{transform:translateX(-6px)}50%{transform:translateX(6px)}}
@keyframes fcChin{0%,100%{transform:rotate(-128deg)}50%{transform:rotate(-120deg)}}
@keyframes fcTypeL{0%,100%{transform:rotate(-4deg)}50%{transform:rotate(22deg)}}
@keyframes fcTypeR{0%,100%{transform:rotate(22deg)}50%{transform:rotate(-4deg)}}
@keyframes fcGlitch{0%,100%{transform:translate(0,0)}20%{transform:translate(-4px,1px)}40%{transform:translate(3px,-2px)}60%{transform:translate(-2px,-3px)}80%{transform:translate(4px,2px)}}
@keyframes fcPulse{0%,100%{transform:scale(1)}50%{transform:scale(1.07)}}
@keyframes fcGlow{0%,100%{opacity:.55}50%{opacity:1}}
@keyframes fcShyHead{0%,100%{transform:rotate(9deg) translateY(3px)}50%{transform:rotate(14deg) translateY(5px)}}
@keyframes fcShyL{0%,100%{transform:rotate(-24deg)}50%{transform:rotate(-30deg)}}
@keyframes fcShyR{0%,100%{transform:rotate(24deg)}50%{transform:rotate(30deg)}}
@keyframes fcSpinZ{0%{transform:rotate(0)}100%{transform:rotate(360deg)}}
@keyframes fcDizzy{0%,100%{transform:rotate(-9deg)}50%{transform:rotate(9deg)}}
@keyframes fcHover{0%,100%{transform:translateY(0) rotate(-2deg)}50%{transform:translateY(-12px) rotate(2deg)}}
@keyframes fcWag{0%,100%{transform:rotate(-22deg)}50%{transform:rotate(22deg)}}
@keyframes fcBoot{0%{transform:scale(.15,.15);opacity:0}8%{transform:scale(1.14,.88);opacity:1}16%{transform:scale(.96,1.05)}24%,100%{transform:scale(1,1);opacity:1}}
@keyframes fcPeek{0%,100%{transform:translate(34px,6px) rotate(12deg)}30%,70%{transform:translate(0,0) rotate(0)}}
@keyframes fcOrbit{0%{transform:rotate(0)}100%{transform:rotate(360deg)}}
.fc{--s:1}
.fc .a{animation-duration:calc(var(--d,1.2s)/var(--s));animation-iteration-count:infinite;animation-timing-function:ease-in-out}
.fc-idle .root{animation:fcBob 2.6s ease-in-out infinite;animation-duration:calc(2.6s/var(--s))}
.fc-idle .head{animation:fcTilt 3.4s ease-in-out infinite;animation-duration:calc(3.4s/var(--s))}
.fc-wave .armR{animation-name:fcWave;--d:.7s}.fc-wave .head{animation-name:fcTilt;--d:2s}.fc-wave .root{animation-name:fcBob;--d:2s}
.fc-dance .root{animation-name:fcSway;--d:.9s}.fc-dance .armL{animation-name:fcUpL;--d:.45s}.fc-dance .armR{animation-name:fcUpR;--d:.45s;animation-delay:.22s}.fc-dance .legL{animation-name:fcSwingA;--d:.9s}.fc-dance .legR{animation-name:fcSwingB;--d:.9s}.fc-dance .head{animation-name:fcTilt;--d:.9s}
.fc-walk .armL{animation-name:fcSwingA;--d:1.1s}.fc-walk .armR{animation-name:fcSwingB;--d:1.1s}.fc-walk .legL{animation-name:fcSwingB;--d:1.1s}.fc-walk .legR{animation-name:fcSwingA;--d:1.1s}.fc-walk .root{animation-name:fcBob;--d:.55s}
.fc-run .armL{animation-name:fcSwingA;--d:.5s}.fc-run .armR{animation-name:fcSwingB;--d:.5s}.fc-run .legL{animation-name:fcSwingB;--d:.5s}.fc-run .legR{animation-name:fcSwingA;--d:.5s}.fc-run .root{animation-name:fcBobBig;--d:.25s}
.fc-jump .root{animation-name:fcJump;--d:1s}.fc-jump .armL{animation-name:fcUpL;--d:1s}.fc-jump .armR{animation-name:fcUpR;--d:1s}
.fc-spin .root{animation-name:fcTurn;--d:1.2s}
.fc-clap .armL{animation-name:fcClapL;--d:.4s}.fc-clap .armR{animation-name:fcClapR;--d:.4s}.fc-clap .root{animation-name:fcBob;--d:.8s}
.fc-nod .head{animation-name:fcNod;--d:.8s}
.fc-shake .head{animation-name:fcNo;--d:.7s}
.fc-float .root{animation-name:fcFloat;--d:3s}.fc-float .armL{animation-name:fcSwingA;--d:3s}.fc-float .armR{animation-name:fcSwingB;--d:3s}
.fc-wobble .root{animation-name:fcWobble;--d:.6s}
.fc-bounce .root{animation-name:fcSquash;--d:.6s}
.fc-flex .armL{animation-name:fcFlexL;--d:.9s}.fc-flex .armR{animation-name:fcFlexR;--d:.9s}.fc-flex .root{animation-name:fcSquash;--d:.9s}
.fc-sway .root{animation-name:fcSway;--d:2.4s}
.fc-kick .legR{animation-name:fcKick;--d:1.1s}.fc-kick .armL{animation-name:fcSwingA;--d:1.1s}
.fc-hop .root{animation-name:fcBobBig;--d:.5s}.fc-hop .armL{animation-name:fcSwingB;--d:.5s}.fc-hop .armR{animation-name:fcSwingA;--d:.5s}
.fc-bow .root{animation-name:fcBow;--d:2.4s}.fc-bow .head{animation-name:fcNod;--d:2.4s}
.fc-cheer .root{animation-name:fcJump;--d:.8s}.fc-cheer .armL{animation-name:fcUpL;--d:.4s}.fc-cheer .armR{animation-name:fcUpR;--d:.4s}
.fc-sleepy .head{animation-name:fcDroop;--d:3s}.fc-sleepy .root{animation-name:fcBob;--d:3s}
.fc-punch .armR{animation-name:fcPunch;--d:.8s}.fc-punch .armL{animation-name:fcPunch;--d:.8s;animation-delay:.4s}.fc-punch .root{animation-name:fcSway;--d:1.6s}
.fc-salute .armR{animation-name:fcSalute;--d:2s}
.fc-twirl .root{animation-name:fcTurn;--d:.8s}.fc-twirl .armL{animation-name:fcUpL;--d:.8s}.fc-twirl .armR{animation-name:fcUpR;--d:.8s}
.fc-moonwalk .root{animation-name:fcSlide;--d:2.6s}.fc-moonwalk .legL{animation-name:fcShift;--d:.5s}.fc-moonwalk .legR{animation-name:fcShift;--d:.5s;animation-delay:.25s}.fc-moonwalk .armL{animation-name:fcSwingA;--d:.5s}.fc-moonwalk .armR{animation-name:fcSwingB;--d:.5s}
.fc-blink .eyes{animation-name:fcBlink;--d:3s}.fc-blink .root{animation-name:fcBob;--d:3.2s}
.fc-scan .eyes{animation-name:fcScan;--d:1.6s}.fc-scan .head{animation-name:fcTilt;--d:3.2s}
.fc-think .head{animation-name:fcTilt;--d:2.6s}.fc-think .armR{animation-name:fcChin;--d:2.6s}.fc-think .antenna{animation-name:fcGlow;--d:1.3s}.fc-think .eyes{animation-name:fcScan;--d:2.6s}
.fc-typing .armL{animation-name:fcTypeL;--d:.28s}.fc-typing .armR{animation-name:fcTypeR;--d:.28s}.fc-typing .head{animation-name:fcNod;--d:1.6s}.fc-typing .eyes{animation-name:fcBlink;--d:2.4s}
.fc-glitch .root{animation-name:fcGlitch;--d:.45s}.fc-glitch .eyes{animation-name:fcBlink;--d:.9s}
.fc-pulse .root{animation-name:fcPulse;--d:1.1s}.fc-pulse .glow,.fc-pulse .antenna{animation-name:fcGlow;--d:1.1s}
.fc-shy .head{animation-name:fcShyHead;--d:2.4s}.fc-shy .armL{animation-name:fcShyL;--d:2.4s}.fc-shy .armR{animation-name:fcShyR;--d:2.4s}.fc-shy .root{animation-name:fcBob;--d:2.4s}
.fc-dizzy .head{animation-name:fcDizzy;--d:.7s}.fc-dizzy .root{animation-name:fcWobble;--d:1.2s}.fc-dizzy .eyes{animation-name:fcSpinZ;--d:1s}
.fc-hover .root{animation-name:fcHover;--d:2.4s}.fc-hover .ring{animation-name:fcPulse;--d:1.2s}.fc-hover .glow{animation-name:fcGlow;--d:1.2s}
.fc-wag .tail{animation-name:fcWag;--d:.5s}.fc-wag .ear{animation-name:fcNo;--d:1.1s}.fc-wag .root{animation-name:fcBob;--d:1s}
.fc-boot .root{animation-name:fcBoot;--d:3.2s}.fc-boot .glow,.fc-boot .antenna{animation-name:fcGlow;--d:.8s}
.fc-peek .root{animation-name:fcPeek;--d:3.6s}.fc-peek .eyes{animation-name:fcScan;--d:1.8s}
.fc .ring{animation:fcOrbit 4s linear infinite;animation-duration:calc(4s/var(--s))}
.fc-glitch .root{animation-timing-function:steps(2)}.fc-boot .root{animation-timing-function:ease-out}
.fc .eyes,.fc .antenna,.fc .tail,.fc .ear,.fc .glow{animation-duration:calc(var(--d,1.2s)/var(--s));animation-iteration-count:infinite;animation-timing-function:ease-in-out}
.fc-idle .eyes,.fc-wave .eyes,.fc-nod .eyes{animation:fcBlink 4s ease-in-out infinite}
.fc-idle .root,.fc-idle .head{animation-fill-mode:none}
.fc .root,.fc .head,.fc .armL,.fc .armR,.fc .legL,.fc .legR{animation-duration:calc(var(--d,1.2s)/var(--s));animation-iteration-count:infinite;animation-timing-function:ease-in-out}
.fc-idle .root{--d:2.6s}.fc-idle .head{--d:3.4s}
@media (prefers-reduced-motion:reduce){.fc .eyes,.fc .antenna,.fc .tail,.fc .ear,.fc .ring,.fc .glow,.fc .root,.fc .head,.fc .armL,.fc .armR,.fc .legL,.fc .legR{animation:none!important}}
`.replace(/\n/g, "");


/** Glasses and hats share one geometry frame (head centre 100,62), so human and agent heads wear the same pieces. */
export function glassesSvg(glId: string): string {
  let out = "";
  if (glId === "round") out += `<circle cx="88" cy="64" r="9" fill="none" stroke="#1b1b1f" stroke-width="2.2"/><circle cx="112" cy="64" r="9" fill="none" stroke="#1b1b1f" stroke-width="2.2"/><line x1="97" y1="64" x2="103" y2="64" stroke="#1b1b1f" stroke-width="2.2"/>`;
  if (glId === "square") out += `<rect x="78" y="56" width="20" height="16" rx="3" fill="none" stroke="#1b1b1f" stroke-width="2.4"/><rect x="102" y="56" width="20" height="16" rx="3" fill="none" stroke="#1b1b1f" stroke-width="2.4"/><line x1="98" y1="62" x2="102" y2="62" stroke="#1b1b1f" stroke-width="2.4"/>`;
  if (glId === "shades") out += `<rect x="77" y="55" width="22" height="15" rx="6" fill="#111"/><rect x="101" y="55" width="22" height="15" rx="6" fill="#111"/><line x1="99" y1="60" x2="101" y2="60" stroke="#111" stroke-width="2.4"/>`;
  if (glId === "visor") out += `<rect x="72" y="54" width="56" height="16" rx="8" fill="#3dd5f3" opacity=".7" stroke="#1b1b1f" stroke-width="2"/>`;
  return out;
}
export function hatSvg(hatId: string, hatC: string, dark: string): string {
  let out = "";
  if (hatId === "cap") out += `<path d="M68 52 Q68 26 100 26 Q132 26 132 52z" fill="${hatC}"/><path d="M96 48 L150 52 Q150 60 96 56z" fill="${hatC}"/>`;
  if (hatId === "beanie") out += `<path d="M66 54 Q66 22 100 22 Q134 22 134 54z" fill="${hatC}"/><rect x="64" y="48" width="72" height="12" rx="6" fill="${dark}"/><circle cx="100" cy="18" r="7" fill="${hatC}"/>`;
  if (hatId === "crown") out += `<path d="M72 40 L72 18 L86 30 L100 12 L114 30 L128 18 L128 40z" fill="#f0b429" stroke="#c9901c" stroke-width="2"/><circle cx="100" cy="26" r="3.5" fill="#d94f4f"/>`;
  if (hatId === "wizard") out += `<path d="M62 44 L100 -34 L138 44z" fill="${hatC}"/><rect x="58" y="40" width="84" height="9" rx="4.5" fill="${hatC}"/><path d="M82 30 h36" stroke="#f0b429" stroke-width="4"/>`;
  if (hatId === "headband") out += `<rect x="67" y="42" width="66" height="9" rx="4.5" fill="${hatC}"/>`;
  if (hatId === "cowboy") out += `<path d="M56 46 Q100 58 144 46 Q130 44 126 28 Q100 20 74 28 Q70 44 56 46z" fill="${hatC}"/><rect x="74" y="36" width="52" height="6" fill="${dark}"/>`;
  if (hatId === "helmet") out += `<path d="M66 60 Q64 22 100 22 Q136 22 134 60z" fill="${hatC}" /><rect x="64" y="52" width="72" height="9" rx="4" fill="${dark}"/><rect x="95" y="22" width="10" height="26" fill="#fff" opacity=".5"/>`;
  if (hatId === "chef") out += `<rect x="72" y="36" width="56" height="14" fill="#fff"/><circle cx="82" cy="30" r="14" fill="#fff"/><circle cx="100" cy="22" r="16" fill="#fff"/><circle cx="118" cy="30" r="14" fill="#fff"/>`;
  if (hatId === "party") out += `<path d="M82 42 L100 -8 L118 42z" fill="${hatC}"/><circle cx="100" cy="-8" r="5" fill="#f0b429"/><path d="M88 28 l24 0 M92 16 l16 0" stroke="#fff" stroke-width="3" opacity=".8"/>`;
  return out;
}
export function headphonesSvg(accId: string, accC: string): string {
  return accId === "headphones" ? `<path d="M66 64 Q66 24 100 24 Q134 24 134 64" fill="none" stroke="${accC}" stroke-width="6"/><rect x="58" y="56" width="14" height="24" rx="6" fill="${accC}"/><rect x="128" y="56" width="14" height="24" rx="6" fill="${accC}"/>` : "";
}

/** Piece geometry. Arms and legs hang from pivots so presets can rotate them. */
export function renderCharacter(props: Record<string, string>, seed = "c"): string {
  const p = { ...CHARACTER_DEFAULTS, ...props };
  if (p.kind && p.kind !== "human") return renderAgent(p, seed);
  const skin = col(p.skin, SKINS[1]);
  const hair = col(p.hair, HAIR_COLORS[1]);
  const topId = pick(TOPS, p.top, "tee");
  const botId = pick(BOTTOMS, p.bottom, "jeans");
  const shoeId = pick(SHOES, p.shoes, "sneakers");
  const hatId = pick(HATS, p.hat, "none");
  const glId = pick(GLASSES, p.glasses, "none");
  const accId = pick(ACCESSORIES, p.acc, "none");
  const hsId = pick(HAIR_STYLES, p.hairStyle, "short");
  const anim = pick(ANIMS, p.anim, "idle");
  const speed = Math.max(0.25, Math.min(3, parseFloat(p.speed) || 1));
  const topC = col(p.topColor, "#3d5bd9");
  const botC = col(p.bottomColor, "#2b3a67");
  const shoeC = col(p.shoesColor, "#f2f2f4");
  const hatC = col(p.hatColor, "#d94f4f");
  const accC = col(p.accColor, "#f0b429");
  const id = seed.replace(/[^a-zA-Z0-9]/g, "").slice(0, 24) || "c";
  const topTex = TEX.test(p.topTex ?? "") ? p.topTex : "";
  const botTex = TEX.test(p.bottomTex ?? "") ? p.bottomTex : "";
  const topFill = topTex ? `url(#tt${id})` : topC;
  const botFill = botTex ? `url(#bt${id})` : botC;
  const dark = "rgba(0,0,0,.18)";
  const defs =
    (topTex ? `<pattern id="tt${id}" width="200" height="300" patternUnits="userSpaceOnUse"><image href="${topTex}" x="55" y="85" width="90" height="95" preserveAspectRatio="xMidYMid slice"/></pattern>` : "") +
    (botTex ? `<pattern id="bt${id}" width="200" height="300" patternUnits="userSpaceOnUse"><image href="${botTex}" x="60" y="160" width="80" height="90" preserveAspectRatio="xMidYMid slice"/></pattern>` : "");

  // behind-body accessories
  let behind = "";
  if (accId === "cape") behind = `<path d="M72 100 L128 100 L146 236 Q100 252 54 236 Z" fill="${accC}"/><path d="M72 100 L128 100 L134 130 L66 130Z" fill="${dark}"/>`;
  if (accId === "backpack") behind = `<rect x="58" y="104" width="84" height="74" rx="14" fill="${accC}"/><rect x="66" y="150" width="68" height="24" rx="8" fill="${dark}"/>`;

  // legs
  const legs = (side: "L" | "R") => {
    const x = side === "L" ? 78 : 108;
    const px = side === "L" ? 85 : 115;
    let g = `<rect x="${x}" y="168" width="14" height="84" rx="6" fill="${skin}"/>`;
    if (botId !== "none" && botId !== "skirt") {
      const len = botId === "shorts" ? 38 : botId === "bermuda" ? 58 : 82;
      g += `<rect x="${x - 1.5}" y="166" width="17" height="${len}" rx="5" fill="${botFill}"/>`;
      if (botId === "joggers") g += `<rect x="${x - 2}" y="${166 + len - 8}" width="18" height="9" rx="4" fill="${dark}"/>`;
      if (botId === "cargo") g += `<rect x="${x}" y="196" width="13" height="16" rx="3" fill="${dark}"/>`;
      if (botId === "jeans") g += `<line x1="${x + 7}" y1="190" x2="${x + 7}" y2="${166 + len - 4}" stroke="${dark}" stroke-width="1.5"/>`;
    }
    // shoes
    const sx = side === "L" ? 70 : 104;
    if (shoeId === "sneakers") g += `<path d="M${sx} 252 h30 q4 0 4 6 v4 h-38 v-4 q0-6 4-6z" fill="${shoeC}"/><rect x="${sx}" y="259" width="38" height="4" rx="2" fill="#fff" opacity=".85"/>`;
    if (shoeId === "boots") g += `<path d="M${sx + 2} 236 h22 v22 q10 2 10 8 h-38 v-4 q0-4 6-6z" fill="${shoeC}"/>`;
    if (shoeId === "loafers") g += `<path d="M${sx} 254 h30 q6 0 6 6 v3 h-38 v-3 q0-6 2-6z" fill="${shoeC}"/><rect x="${sx + 8}" y="256" width="10" height="3" rx="1.5" fill="${dark}"/>`;
    if (shoeId === "hightops") g += `<path d="M${sx + 2} 242 h24 v16 q10 2 10 8 h-38 v-4 q0-4 4-6z" fill="${shoeC}"/><rect x="${sx + 4}" y="246" width="20" height="3" fill="#fff" opacity=".8"/>`;
    if (shoeId === "sandals") g += `<path d="M${sx} 258 h34 v5 h-34z" fill="${shoeC}"/><line x1="${sx + 8}" y1="252" x2="${sx + 14}" y2="258" stroke="${shoeC}" stroke-width="3"/>`;
    if (shoeId === "none") g += `<ellipse cx="${px}" cy="258" rx="14" ry="6" fill="${skin}"/>`;
    return `<g class="leg${side}" style="transform-origin:${px}px 172px">${g}</g>`;
  };

  const skirt = botId === "skirt" ? `<path d="M68 166 L132 166 L142 214 L58 214 Z" fill="${botFill}"/><path d="M68 166 L132 166 L134 176 L66 176Z" fill="${dark}"/>` : "";

  // torso + sleeves
  const longSleeve = ["long", "hoodie", "jacket", "sweater", "suit", "robe"].includes(topId);
  const shortSleeve = ["tee", "jersey", "polo", "dress", "vest"].includes(topId);
  const sleeveLen = longSleeve ? 62 : shortSleeve ? 26 : 0;
  const arm = (side: "L" | "R") => {
    const x = side === "L" ? 56 : 132;
    const px = side === "L" ? 62 : 138;
    let g = `<rect x="${x}" y="98" width="12" height="66" rx="6" fill="${skin}"/><circle cx="${x + 6}" cy="166" r="7" fill="${skin}"/>`;
    if (sleeveLen) g += `<rect x="${x - 2}" y="96" width="16" height="${sleeveLen}" rx="7" fill="${topFill}"/>`;
    if (topId === "jersey") g += `<rect x="${x - 2}" y="${96 + sleeveLen - 6}" width="16" height="6" fill="${dark}"/>`;
    return `<g class="arm${side}" style="transform-origin:${px}px 104px">${g}</g>`;
  };
  const hemY = topId === "dress" ? 214 : topId === "robe" ? 226 : topId === "jacket" || topId === "suit" ? 184 : 178;
  const torsoW = topId === "dress" ? `M70 98 h60 l10 ${hemY - 98} h-80z` : `M70 98 h60 v${hemY - 98} h-60z`;
  let torso = `<path d="${torsoW}" fill="${topFill}"/>`;
  if (topId === "hoodie") torso += `<path d="M82 98 Q100 118 118 98 L118 108 Q100 126 82 108Z" fill="${dark}"/><rect x="84" y="150" width="32" height="20" rx="6" fill="${dark}"/><line x1="94" y1="116" x2="94" y2="134" stroke="#fff" stroke-width="2" opacity=".8"/><line x1="106" y1="116" x2="106" y2="134" stroke="#fff" stroke-width="2" opacity=".8"/>`;
  if (topId === "jacket") torso += `<line x1="100" y1="98" x2="100" y2="${hemY}" stroke="${dark}" stroke-width="3"/><path d="M86 98 L100 124 L114 98z" fill="${dark}"/>`;
  if (topId === "sweater") torso += `<rect x="70" y="130" width="60" height="6" fill="#fff" opacity=".55"/><rect x="70" y="146" width="60" height="6" fill="#fff" opacity=".55"/><rect x="70" y="${hemY - 8}" width="60" height="8" fill="${dark}"/>`;
  if (topId === "suit") torso += `<path d="M86 98 L100 150 L114 98z" fill="#fff"/><path d="M96 104 h8 l3 40 l-7 6 l-7 -6z" fill="#d94f4f"/><line x1="100" y1="150" x2="100" y2="${hemY}" stroke="${dark}" stroke-width="2.5"/>`;
  if (topId === "jersey") torso += `<text x="100" y="146" text-anchor="middle" font-family="Arial,sans-serif" font-weight="700" font-size="30" fill="#fff" opacity=".9">7</text>`;
  if (topId === "polo") torso += `<path d="M88 98 L100 112 L112 98z" fill="${dark}"/><circle cx="100" cy="118" r="2" fill="#fff"/><circle cx="100" cy="128" r="2" fill="#fff"/>`;
  if (topId === "vest") torso += `<path d="M70 98 h60 v80 h-60z" fill="${dark}" opacity=".35"/><line x1="100" y1="98" x2="100" y2="178" stroke="${dark}" stroke-width="2.5"/>`;
  if (topId === "robe") torso += `<path d="M84 98 L100 150 L116 98" fill="none" stroke="${dark}" stroke-width="5"/><rect x="70" y="150" width="60" height="7" fill="${dark}"/>`;
  if (topId === "dress") torso += `<rect x="70" y="140" width="60" height="6" fill="${dark}"/>`;
  if (topId === "tank") torso += `<path d="M70 98 h12 q18 22 36 0 h12 v10 h-60z" fill="${skin}"/>`;
  if (topId === "tee" || topId === "long") torso += `<path d="M86 98 Q100 112 114 98 L114 102 Q100 116 86 102z" fill="${dark}"/>`;

  // neck + head
  let acc = "";
  if (accId === "scarf") acc = `<rect x="80" y="88" width="40" height="14" rx="6" fill="${accC}"/><rect x="104" y="96" width="12" height="38" rx="5" fill="${accC}"/>`;
  if (accId === "necklace") acc = `<path d="M84 100 Q100 128 116 100" fill="none" stroke="${accC}" stroke-width="3"/><circle cx="100" cy="116" r="4.5" fill="${accC}"/>`;

  const head = (() => {
    let g = `<rect x="90" y="86" width="20" height="14" fill="${skin}"/>`;
    // back hair
    if (hsId === "long") g += `<path d="M66 60 Q66 24 100 24 Q134 24 134 60 L138 130 L118 120 L82 120 L62 130Z" fill="${hair}"/>`;
    if (hsId === "ponytail") g += `<path d="M126 44 Q160 50 154 96 Q148 80 128 70z" fill="${hair}"/>`;
    if (hsId === "bun") g += `<circle cx="100" cy="22" r="14" fill="${hair}"/>`;
    g += `<ellipse cx="68" cy="64" rx="5" ry="8" fill="${skin}"/><ellipse cx="132" cy="64" rx="5" ry="8" fill="${skin}"/>`;
    g += `<circle cx="100" cy="62" r="32" fill="${skin}"/>`;
    // front hair
    if (hsId === "short") g += `<path d="M68 58 Q66 28 100 28 Q134 28 132 58 Q120 44 100 46 Q80 44 68 58z" fill="${hair}"/>`;
    if (hsId === "long") g += `<path d="M68 58 Q66 28 100 28 Q134 28 132 58 Q118 40 100 44 Q82 40 68 58z" fill="${hair}"/>`;
    if (hsId === "bun" || hsId === "ponytail") g += `<path d="M68 58 Q66 28 100 28 Q134 28 132 58 Q114 42 100 46 Q86 42 68 58z" fill="${hair}"/>`;
    if (hsId === "spiky") g += `<path d="M66 58 L70 28 L84 42 L92 20 L102 40 L114 18 L120 40 L134 28 L134 58 Q118 44 100 46 Q82 44 66 58z" fill="${hair}"/>`;
    if (hsId === "curly") g += [72, 86, 100, 114, 128].map((x, i) => `<circle cx="${x}" cy="${i % 2 ? 34 : 38}" r="12" fill="${hair}"/>`).join("") + `<circle cx="68" cy="52" r="9" fill="${hair}"/><circle cx="132" cy="52" r="9" fill="${hair}"/>`;
    if (hsId === "bob") g += `<path d="M64 84 Q60 26 100 26 Q140 26 136 84 L124 84 L124 58 Q100 40 76 58 L76 84z" fill="${hair}"/>`;
    if (hsId === "mohawk") g += `<path d="M92 36 L96 8 L104 8 L108 36z" fill="${hair}"/>`;
    // face
    g += `<g class="eyes" style="transform-origin:100px 64px"><ellipse cx="88" cy="64" rx="3.4" ry="4.6" fill="#1b1b1f"/><ellipse cx="112" cy="64" rx="3.4" ry="4.6" fill="#1b1b1f"/></g>`;
    g += `<path d="M90 78 Q100 88 110 78" fill="none" stroke="#1b1b1f" stroke-width="2.6" stroke-linecap="round"/>`;
    g += `<circle cx="80" cy="74" r="5" fill="#ff7a8a" opacity=".25"/><circle cx="120" cy="74" r="5" fill="#ff7a8a" opacity=".25"/>`;
    g += glassesSvg(glId);
    g += hatSvg(hatId, hatC, dark);
    if (accId === "headphones") g += `<path d="M66 64 Q66 24 100 24 Q134 24 134 64" fill="none" stroke="${accC}" stroke-width="6"/><rect x="58" y="56" width="14" height="24" rx="6" fill="${accC}"/><rect x="128" y="56" width="14" height="24" rx="6" fill="${accC}"/>`;
    return `<g class="head" style="transform-origin:100px 96px">${g}</g>`;
  })();

  const shadow = `<ellipse cx="100" cy="278" rx="${anim === "float" || anim === "jump" || anim === "cheer" ? 30 : 44}" ry="7" fill="rgba(0,0,0,.28)"/>`;
  const body = `<g class="root" style="transform-origin:100px 280px">${behind}${legs("L")}${legs("R")}${skirt}${arm("L")}${torso}${arm("R")}${acc}${head}</g>`;
  return `<style>${CSS}</style><defs>${defs}</defs><g class="fc fc-${anim}" style="--s:${speed}">${shadow}${body}</g>`;
}

export const CHARACTER_VIEWBOX = "0 -40 200 330";

/** Pull the dominant fabric colour out of a photo's pixel data (central area, ignores near-white backdrops). */
export function dominantColor(data: Uint8ClampedArray): string {
  const buckets = new Map<string, { n: number; r: number; g: number; b: number }>();
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i], g = data[i + 1], b = data[i + 2], a = data[i + 3];
    if (a < 200) continue;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    if (mn > 238) continue; // blank backdrop
    const key = `${r >> 5},${g >> 5},${b >> 5}`;
    const e = buckets.get(key) ?? { n: 0, r: 0, g: 0, b: 0 };
    e.n += 1; e.r += r; e.g += g; e.b += b;
    buckets.set(key, e);
    void mx;
  }
  let best: { n: number; r: number; g: number; b: number } | null = null;
  buckets.forEach((e) => { if (!best || e.n > best.n) best = e; });
  const e = best as { n: number; r: number; g: number; b: number } | null;
  if (!e) return "#808080";
  const h = (v: number) => Math.round(v / e.n).toString(16).padStart(2, "0");
  return `#${h(e.r)}${h(e.g)}${h(e.b)}`;
}
