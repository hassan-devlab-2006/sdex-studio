const B = "https://sdex-studio.vercel.app";
const codes = [];
for (let i = 0; i < 61; i++) {
  const r = await fetch(`${B}/api/v1/projects`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: "zz-qc-" + i }) });
  const t = await r.text();
  let tag = "";
  try { const j = JSON.parse(t); tag = j.error ? j.error.slice(0, 28) : ""; } catch {}
  codes.push(r.status + (tag ? `(${tag})` : ""));
}
const summary = codes.reduce((m, c) => (m[c] = (m[c] || 0) + 1, m), {});
console.log(JSON.stringify(summary));
console.log(codes.slice(18, 24).join(" | "));
