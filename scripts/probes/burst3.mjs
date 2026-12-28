const B = "https://sdex-studio.vercel.app";
const out = [];
for (let i = 0; i < 18; i++) {
  const r = await fetch(`${B}/api/v1/projects`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: "zz-qc2-" + i }) });
  const t = await r.text();
  let tag = ""; try { const j = JSON.parse(t); tag = j.error ? j.error.slice(0, 34) : ""; } catch {}
  out.push(r.status + (tag ? `(${tag})` : ""));
  await new Promise(r => setTimeout(r, 1200));
}
console.log(out.join("\n"));
