// Original soft plush blob characters. Procedural SVG -> PNG, no third-party art.
import sharp from "sharp";
const defs = (id, c1, c2) => `
<radialGradient id="g${id}" cx="38%" cy="30%" r="80%"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></radialGradient>
<filter id="f${id}" x="-20%" y="-20%" width="140%" height="140%"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="${id.length*7+id.charCodeAt(0)}" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="3.2"/></filter>
<filter id="s${id}"><feGaussianBlur stdDeviation="4"/></filter>`;
const face = (cx, cy, gap = 17, ink = "#1b1b22", blush = "#ff8fa3") => `
<ellipse cx="${cx - gap - 9}" cy="${cy + 11}" rx="8" ry="5.5" fill="${blush}" opacity=".55"/><ellipse cx="${cx + gap + 9}" cy="${cy + 11}" rx="8" ry="5.5" fill="${blush}" opacity=".55"/>
<ellipse cx="${cx - gap}" cy="${cy}" rx="4.6" ry="5.4" fill="${ink}"/><ellipse cx="${cx + gap}" cy="${cy}" rx="4.6" ry="5.4" fill="${ink}"/>
<circle cx="${cx - gap + 1.5}" cy="${cy - 1.8}" r="1.5" fill="#fff"/><circle cx="${cx + gap + 1.5}" cy="${cy - 1.8}" r="1.5" fill="#fff"/>
<path d="M${cx - 6} ${cy + 9} Q${cx} ${cy + 15} ${cx + 6} ${cy + 9}" stroke="${ink}" stroke-width="2.4" fill="none" stroke-linecap="round"/>`;
const body = (id, d, extra = "") => `<path d="${d}" fill="url(#g${id})" filter="url(#f${id})"/>${extra}`;
const C = {
  puff: ["#fff3de", "#f1d3a4", (i) => body(i, "M100 40C142 40 168 70 168 108C168 150 138 172 100 172C62 172 32 150 32 108C32 70 58 40 100 40Z", face(100, 108)), 0],
  mochi: ["#ffd3df", "#f4a1ba", (i) => body(i, "M100 62C146 60 174 84 174 120C174 154 146 172 100 172C54 172 26 154 26 120C26 84 54 64 100 62Z", `<ellipse cx="62" cy="84" rx="22" ry="12" fill="#fff" opacity=".28"/>` + face(100, 118)), 0],
  tri: ["#ffe27a", "#f5b829", (i) => body(i, "M100 34C116 34 128 46 142 70L170 130C180 152 164 172 140 172L60 172C36 172 20 152 30 130L58 70C72 46 84 34 100 34Z", face(100, 118, 16)) + `<g fill="none" stroke="#2a2a33" stroke-width="3"><circle cx="82" cy="118" r="12"/><circle cx="118" cy="118" r="12"/><path d="M94 118h12"/></g>`, 0],
  cloud: ["#c9e4ff", "#7fb5f0", (i) => body(i, "M62 160C34 160 24 128 46 114C40 88 70 70 92 82C104 56 150 62 154 94C184 96 188 150 156 160Z", face(100, 118, 17)), 0],
  bunny: ["#e5dcff", "#b3a2f0", (i) => body(i, "M70 20C84 20 90 50 88 72L112 72C110 50 116 20 130 20C146 20 146 60 136 80C160 92 172 114 168 140C162 166 132 174 100 174C68 174 38 166 32 140C28 114 40 92 64 80C54 60 54 20 70 20Z", face(100, 124)), 0],
  kit: ["#c6f5e0", "#6fd3a8", (i) => body(i, "M42 52C54 40 70 56 76 68C92 62 108 62 124 68C130 56 146 40 158 52C168 72 164 90 160 102C176 132 150 172 100 172C50 172 24 132 40 102C36 90 32 72 42 52Z", face(100, 118)), 0],
  drop: ["#a6f0e6", "#43c6b5", (i) => body(i, "M100 24C116 54 164 92 164 126C164 154 136 174 100 174C64 174 36 154 36 126C36 92 84 54 100 24Z", face(100, 128, 15)), 0],
  sprout: ["#d6f5b0", "#8fd45c", (i) => `<path d="M100 56C100 40 104 30 118 26" stroke="#5cae3c" stroke-width="5" fill="none" stroke-linecap="round"/><ellipse cx="124" cy="30" rx="16" ry="8" transform="rotate(-24 124 30)" fill="#7ccf50"/>` + body(i, "M100 54C144 54 170 82 170 116C170 152 140 174 100 174C60 174 30 152 30 116C30 82 56 54 100 54Z", face(100, 118)), 0],
  boo: ["#ffffff", "#d8d8ee", (i) => body(i, "M100 28C140 28 164 58 164 100L164 160C156 150 148 176 138 164C128 154 118 178 100 166C82 178 72 154 62 164C52 176 44 150 36 160L36 100C36 58 60 28 100 28Z", face(100, 96)), 0],
  pom: ["#ffc59a", "#f2884f", (i) => body(i, "M100 44C146 44 172 76 172 112C172 152 140 172 100 172C60 172 28 152 28 112C28 76 54 44 100 44Z", face(100, 108)) + `<g><path d="M100 158L80 148L80 170Z" fill="#2b2b35"/><path d="M100 158L120 148L120 170Z" fill="#2b2b35"/><circle cx="100" cy="158" r="5" fill="#3b3b48"/></g>`, 0],
  beanie: ["#ffb3a8", "#ee7c6b", (i) => body(i, "M100 50C148 50 172 82 172 118C172 154 142 172 100 172C58 172 28 154 28 118C28 82 52 50 100 50Z", face(100, 120)) + `<path d="M40 100C40 62 68 38 100 38C132 38 160 62 160 100Z" fill="#3a3f66"/><rect x="36" y="94" width="128" height="14" rx="7" fill="#4b5189"/><circle cx="100" cy="34" r="9" fill="#e9ecff"/>`, 0],
  phones: ["#fbe3ff", "#e29af0", (i) => body(i, "M100 46C146 46 172 78 172 114C172 152 140 172 100 172C60 172 28 152 28 114C28 78 54 46 100 46Z", face(100, 112)) + `<path d="M34 112C30 56 70 34 100 34C130 34 170 56 166 112" stroke="#2b2b35" stroke-width="7" fill="none" stroke-linecap="round"/><rect x="22" y="96" width="20" height="36" rx="10" fill="#3b3b48"/><rect x="158" y="96" width="20" height="36" rx="10" fill="#3b3b48"/>`, 0],
  bear: ["#e9cfae", "#c79a66", (i) => `<circle cx="50" cy="58" r="20" fill="#d3ae7f" filter="url(#f${i})"/><circle cx="150" cy="58" r="20" fill="#d3ae7f" filter="url(#f${i})"/>` + body(i, "M100 46C146 46 172 78 172 114C172 152 140 172 100 172C60 172 28 152 28 114C28 78 54 46 100 46Z", `<ellipse cx="100" cy="126" rx="26" ry="19" fill="#f6e6cf"/>` + face(100, 108)), 0],
};
import fs from "fs";
fs.mkdirSync("public/mascots", { recursive: true });
for (const [name, [c1, c2, draw]] of Object.entries(C)) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="512" height="512"><defs>${defs(name, c1, c2)}</defs><ellipse cx="100" cy="178" rx="52" ry="8" fill="#000" opacity=".28" filter="url(#s${name})"/>${draw(name)}</svg>`;
  await sharp(Buffer.from(svg)).png().toFile(`public/mascots/plush-${name}.png`);
}
console.log(Object.keys(C).join(","));
