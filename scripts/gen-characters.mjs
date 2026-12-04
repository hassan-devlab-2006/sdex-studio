// Reference-style mascots: static PNG + animated SVG per character. Procedural, no third-party files.
import sharp from "sharp";
import fs from "fs";
const OUT = "public/characters";
fs.mkdirSync(OUT, { recursive: true });
const CSS = `<style>
.bob{animation:bob 2.6s ease-in-out infinite;transform-box:fill-box;transform-origin:50% 100%}
@keyframes bob{0%,100%{transform:translateY(0) scale(1,1)}50%{transform:translateY(-6px) scale(1.015,.985)}}
.blink{animation:blink 4.2s infinite;transform-box:fill-box;transform-origin:50% 50%}
@keyframes blink{0%,91%,100%{transform:scaleY(1)}94%{transform:scaleY(.08)}}
.wave{animation:wave 1.5s ease-in-out infinite;transform-box:fill-box;transform-origin:20% 90%}
@keyframes wave{0%,100%{transform:rotate(-6deg)}50%{transform:rotate(16deg)}}
.legs{animation:legs 1.1s steps(2,end) infinite;transform-box:fill-box;transform-origin:50% 0}
@keyframes legs{0%{transform:scaleY(1)}50%{transform:scaleY(.8)}100%{transform:scaleY(1)}}
.arms{animation:arms 1.3s steps(2,end) infinite}
@keyframes arms{0%,100%{transform:translateY(0)}50%{transform:translateY(-4px)}}
.glow{animation:glow 2s ease-in-out infinite}@keyframes glow{50%{opacity:.55}}
</style>`;
const felt = (id, k = 4) => `<filter id="f${id}" x="-15%" y="-15%" width="130%" height="130%"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="3" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="${k}"/></filter>`;
const grad = (id, a, b) => `<radialGradient id="g${id}" cx="36%" cy="28%" r="85%"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></radialGradient>`;
const shadow = `<filter id="sh"><feGaussianBlur stdDeviation="4"/></filter><ellipse cx="100" cy="182" rx="54" ry="7" fill="#000" opacity=".3" filter="url(#sh)"/>`;
const eyes = (cx, cy, gap = 17, r = 5) => `<g class="blink"><ellipse cx="${cx - gap}" cy="${cy}" rx="${r}" ry="${r + 1}" fill="#17171d"/><ellipse cx="${cx + gap}" cy="${cy}" rx="${r}" ry="${r + 1}" fill="#17171d"/><circle cx="${cx - gap + 1.6}" cy="${cy - 2}" r="1.5" fill="#fff"/><circle cx="${cx + gap + 1.6}" cy="${cy - 2}" r="1.5" fill="#fff"/></g>`;
const closed = (cx, cy, gap = 17) => `<g stroke="#17171d" stroke-width="3" fill="none" stroke-linecap="round"><path d="M${cx - gap - 7} ${cy} Q${cx - gap} ${cy + 7} ${cx - gap + 7} ${cy}"/><path d="M${cx + gap - 7} ${cy} Q${cx + gap} ${cy + 7} ${cx + gap + 7} ${cy}"/></g>`;
const cheeks = (cx, cy, gap = 26, c = "#ff8fa3") => `<ellipse cx="${cx - gap}" cy="${cy}" rx="8" ry="5.5" fill="${c}" opacity=".55"/><ellipse cx="${cx + gap}" cy="${cy}" rx="8" ry="5.5" fill="${c}" opacity=".55"/>`;
const smile = (cx, cy, w = 7) => `<path d="M${cx - w} ${cy} Q${cx} ${cy + 7} ${cx + w} ${cy}" stroke="#17171d" stroke-width="2.6" fill="none" stroke-linecap="round"/>`;
const body = (id, d, a, b, k = 4) => `<defs>${grad(id, a, b)}${felt(id, k)}</defs><path d="${d}" fill="url(#g${id})" filter="url(#f${id})"/>`;
const ROUND = "M100 44C146 44 172 76 172 112C172 152 140 174 100 174C60 174 28 152 28 112C28 76 54 44 100 44Z";

const C = {};
// ---- Dots style (soft felt blobs). Design inspiration: OpenAI Dots.
C["dots-yellow"] = { group: "Dots", name: "Dots Yellow", draw: () => body("y", "M100 30C118 30 130 46 144 72L172 132C182 154 166 174 142 174L58 174C34 174 18 154 28 132L56 72C70 46 82 30 100 30Z", "#ffe680", "#f4b92b") + eyes(100, 112, 16, 4.4) + `<g fill="none" stroke="#1d1d24" stroke-width="3.4"><circle cx="82" cy="112" r="14"/><circle cx="118" cy="112" r="14"/><path d="M96 111h8"/></g>` + smile(100, 134) + `<path d="M100 160L78 150L78 172Z M100 160L122 150L122 172Z" fill="#1d1d24"/><circle cx="100" cy="160" r="5" fill="#2e2e38"/>` };
C["dots-blue"] = { group: "Dots", name: "Dots Blue", draw: () => body("b", "M64 168C30 168 20 130 44 114C38 82 74 62 98 76C112 46 160 56 164 94C190 100 192 152 160 168Z", "#8fc2ff", "#3f86e8") + closed(100, 114, 20) + cheeks(100, 128, 32, "#9ec9ff") + smile(100, 132, 6) + `<path d="M62 70C62 52 82 40 104 42C124 44 140 54 138 68Z" fill="#26262f"/><circle cx="100" cy="40" r="5" fill="#26262f"/>` };
C["dots-pink"] = { group: "Dots", name: "Dots Pink", draw: () => body("p", "M100 66C118 36 172 42 172 88C172 124 136 152 100 178C64 152 28 124 28 88C28 42 82 36 100 66Z", "#ff7ad0", "#e23db4", 5) + `<g class="blink"><rect x="52" y="82" width="42" height="26" rx="12" fill="#14141a"/><rect x="106" y="82" width="42" height="26" rx="12" fill="#14141a"/><path d="M94 92h12" stroke="#14141a" stroke-width="4"/><path d="M60 88h14" stroke="#555" stroke-width="3" stroke-linecap="round"/><path d="M114 88h14" stroke="#555" stroke-width="3" stroke-linecap="round"/></g>` + smile(100, 128, 8) };
C["dots-green"] = { group: "Dots", name: "Dots Green", draw: () => body("g", "M100 58C146 58 172 86 172 120C172 156 142 174 100 174C58 174 28 156 28 120C28 86 54 58 100 58Z", "#b7f08a", "#4fbf4f") + `<circle cx="70" cy="60" r="20" fill="#7fd855" filter="url(#fg)"/><circle cx="130" cy="60" r="20" fill="#7fd855" filter="url(#fg)"/><circle cx="70" cy="60" r="12" fill="#fff"/><circle cx="130" cy="60" r="12" fill="#fff"/><g class="blink"><circle cx="72" cy="62" r="6.5" fill="#17171d"/><circle cx="128" cy="62" r="6.5" fill="#17171d"/></g>` + cheeks(100, 124, 34) + `<path d="M84 122 Q100 138 116 122" stroke="#17171d" stroke-width="3" fill="none" stroke-linecap="round"/>` };
C["dots-cream"] = { group: "Dots", name: "Dots Cream", draw: () => body("c", ROUND, "#fff6e4", "#ecd2a6") + eyes(100, 114, 16, 4.4) + cheeks(100, 128) + smile(100, 128, 6) + `<path d="M34 112C30 56 70 34 100 34C130 34 170 56 166 112" stroke="#2b2b35" stroke-width="7" fill="none" stroke-linecap="round"/><rect x="22" y="96" width="20" height="36" rx="10" fill="#3b3b48"/><rect x="158" y="96" width="20" height="36" rx="10" fill="#3b3b48"/>` };
// ---- Pixel creature. Design inspiration: Anthropic Claude "Clawd".
const px = (x, y, w, h, c) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}" shape-rendering="crispEdges"/>`;
C["clawd"] = { group: "Clawd", name: "Clawd", pixel: true, draw: () => {
  const o = "#d97757", d = "#c4663f";
  return `<g class="arms">${px(18, 98, 22, 26, o)}${px(160, 98, 22, 26, o)}</g>` + px(36, 70, 128, 62, o) + px(36, 120, 128, 12, d) +
    `<g class="blink">${px(68, 88, 12, 18, "#111")}${px(120, 88, 12, 18, "#111")}</g>` +
    `<g class="legs">${px(50, 132, 12, 34, o)}${px(78, 132, 12, 34, o)}${px(110, 132, 12, 34, o)}${px(138, 132, 12, 34, o)}</g>`; } };
C["clawd-pink"] = { group: "Clawd", name: "Clawd Sunset", pixel: true, draw: () => C["clawd"].draw().replaceAll("#d9775a", "#e8946e").replaceAll("#b95f45", "#c97a56") };
// ---- Small robot pets. Design inspiration: OpenAI Codex pets.
C["codex-blue"] = { group: "Codex Pets", name: "Codex Blue", draw: () => `<defs>${grad("cbh", "#8db4ff", "#3f6df0")}</defs>` +
  `<circle cx="44" cy="90" r="13" fill="url(#gcbh)"/><circle cx="156" cy="90" r="13" fill="url(#gcbh)"/>` +
  `<path d="M100 30C112 22 126 28 130 38C146 34 166 46 166 70C166 82 164 92 160 100C150 128 128 136 100 136C72 136 50 128 40 100C36 92 34 82 34 70C34 46 54 34 70 38C74 28 88 22 100 30Z" fill="url(#gcbh)"/>` +
  `<rect x="50" y="60" width="100" height="56" rx="28" fill="#14183a"/>` +
  `<g class="blink" fill="none" stroke="#e8f1ff" stroke-width="5" stroke-linecap="round"><path d="M72 92Q80 82 88 92"/><path d="M112 92Q120 82 128 92"/></g>` +
  `<path d="M94 104Q100 109 106 104" stroke="#9ec5ff" stroke-width="3" fill="none" stroke-linecap="round"/>` +
  `<rect x="76" y="134" width="48" height="34" rx="16" fill="url(#gcbh)"/><rect x="72" y="164" width="22" height="12" rx="6" fill="#2f55d6"/><rect x="106" y="164" width="22" height="12" rx="6" fill="#2f55d6"/>` };
C["codex-seedy"] = { group: "Codex Pets", name: "Seedy", draw: () => `<path d="M100 44C100 30 106 22 118 18" stroke="#4aa23a" stroke-width="5" fill="none" stroke-linecap="round"/><ellipse cx="124" cy="22" rx="15" ry="8" transform="rotate(-22 124 22)" fill="#6fcf4f"/><ellipse cx="82" cy="30" rx="13" ry="7" transform="rotate(24 82 30)" fill="#8fe06a"/>` + body("sd", "M100 44C142 44 164 70 164 100C164 134 138 156 100 156C62 156 36 134 36 100C36 70 58 44 100 44Z", "#fff0cf", "#e9c98d") + `<rect x="54" y="72" width="92" height="52" rx="24" fill="#2a2a33"/>` + `<g class="blink"><ellipse cx="82" cy="98" rx="6" ry="8" fill="#ffe9a8"/><ellipse cx="118" cy="98" rx="6" ry="8" fill="#ffe9a8"/></g>` + `<rect x="74" y="156" width="52" height="20" rx="10" fill="#d9b574"/>` };
C["codex-bsod"] = { group: "Codex Pets", name: "BSOD", draw: () => body("bs", "M100 40C142 40 164 64 164 96L164 140C164 158 148 170 128 170L72 170C52 170 36 158 36 140L36 96C36 64 58 40 100 40Z", "#ffffff", "#c9d8f2") + `<rect x="52" y="64" width="96" height="70" rx="12" fill="#2c6bed"/>` + `<g class="glow" fill="#fff"><rect x="68" y="84" width="10" height="16" rx="2"/><rect x="122" y="84" width="10" height="16" rx="2"/><path d="M84 116 Q100 108 116 116" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round"/></g>` + `<rect x="94" y="22" width="12" height="20" rx="6" fill="#9fb3d9"/><circle cx="100" cy="20" r="7" fill="#ff6b6b"/>` };
// ---- Furry hooded creature. Design inspiration: Meta Muse "Jolly".
C["jolly"] = { group: "Jolly", name: "Jolly", fur: true, draw: () =>
  `<defs>${grad("jf", "#f7e9d6", "#d9bf9c")}<filter id="ffur" x="-20%" y="-20%" width="140%" height="140%"><feTurbulence type="fractalNoise" baseFrequency="0.45" numOctaves="3" seed="8" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="9"/></filter>${grad("jh", "#fbe4cf", "#ecc7a6")}</defs>` +
  `<path d="M34 176C30 120 42 84 100 84C158 84 170 120 166 176Z" fill="url(#gjf)" filter="url(#ffur)"/>` +
  `<ellipse cx="100" cy="92" rx="66" ry="64" fill="url(#gjf)" filter="url(#ffur)"/>` +
  `<ellipse cx="100" cy="100" rx="44" ry="40" fill="url(#gjh)"/>` + `<ellipse cx="68" cy="112" rx="11" ry="8" fill="#ff8fa3" opacity=".6"/><ellipse cx="132" cy="112" rx="11" ry="8" fill="#ff8fa3" opacity=".6"/>` +
  `<g class="blink"><ellipse cx="82" cy="98" rx="6" ry="7" fill="#15151b"/><ellipse cx="118" cy="98" rx="6" ry="7" fill="#15151b"/><circle cx="84" cy="95" r="1.8" fill="#fff"/><circle cx="120" cy="95" r="1.8" fill="#fff"/></g>` +
  `<path d="M92 116 Q100 124 108 116" stroke="#15151b" stroke-width="2.8" fill="none" stroke-linecap="round"/>` +
  `<g class="wave"><ellipse cx="160" cy="132" rx="14" ry="18" fill="url(#gjf)" filter="url(#ffur)"/><ellipse cx="156" cy="106" rx="5.5" ry="15" transform="rotate(-8 156 106)" fill="url(#gjf)" filter="url(#ffur)"/><ellipse cx="170" cy="108" rx="5.5" ry="15" transform="rotate(12 170 108)" fill="url(#gjf)" filter="url(#ffur)"/></g>` };

C["grok"] = { group: "Grok", name: "Grok", draw: () => `<defs>${grad("gk", "#3a3a44", "#0b0b0f")}</defs><path d="M100 28C146 28 176 60 176 104C176 148 146 174 100 174C54 174 24 148 24 104C24 60 54 28 100 28Z" fill="url(#ggk)"/>` +
  `<ellipse cx="100" cy="104" rx="52" ry="46" fill="none" stroke="#f4f4f6" stroke-width="7"/><path d="M58 150L146 58" stroke="#f4f4f6" stroke-width="9" stroke-linecap="round"/>` +
  `<g class="blink"><ellipse cx="82" cy="94" rx="6" ry="8" fill="#f4f4f6"/><ellipse cx="118" cy="94" rx="6" ry="8" fill="#f4f4f6"/></g>` + `<path d="M88 122Q100 130 112 122" stroke="#f4f4f6" stroke-width="3.5" fill="none" stroke-linecap="round"/>` };

const meta = [];
for (const [id, c] of Object.entries(C)) {
  const inner = c.draw();
  const frame = c.pixel ? "" : shadow;
  const svg = (anim) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="400" height="400">${anim ? CSS : ""}${frame}<g class="bob">${inner}</g></svg>`;
  fs.writeFileSync(`${OUT}/${id}.svg`, svg(true));
  await sharp(Buffer.from(svg(false)), { density: 144 }).resize(512, 512).png().toFile(`${OUT}/${id}.png`);
  meta.push(id);
}
console.log(meta.join(","));
