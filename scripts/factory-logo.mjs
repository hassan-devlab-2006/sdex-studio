// FROZEN. Find a real logo for a brand. Usage: node scripts/factory-logo.mjs "Starbucks"
// 1) simple-icons (CC0 icon + official colour). 2) Wikimedia Commons search. Prints JSON: {source, image, hex?, sourceUrl}
const name = process.argv[2]; if (!name) { console.error('usage: factory-logo.mjs "<brand>"'); process.exit(1); }
const UA = { 'User-Agent': 'sdex-factory/1.0 (logo lookup)' };
const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
const list = await (await fetch('https://cdn.jsdelivr.net/npm/simple-icons@latest/data/simple-icons.json')).json();
const hit = list.find((i) => norm(i.title) === norm(name));
if (hit) {
  const slug = hit.slug || norm(hit.title);
  const r = await fetch(`https://cdn.jsdelivr.net/npm/simple-icons@latest/icons/${slug}.svg`);
  if (r.ok) {
    let svg = await r.text(); svg = svg.replace('<svg ', `<svg fill="#${hit.hex}" `);
    console.log(JSON.stringify({ source: 'simple-icons', image: 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64'), hex: '#' + hit.hex, sourceUrl: `https://simpleicons.org/?q=${encodeURIComponent(hit.title)}`, note: 'CC0 icon, official colour' })); process.exit(0);
  }
}
const q = new URLSearchParams({ action: 'query', list: 'search', srsearch: name + ' logo', srnamespace: '6', srlimit: '5', format: 'json' });
const j = await (await fetch('https://commons.wikimedia.org/w/api.php?' + q, { headers: UA })).json();
const files = (j.query?.search ?? []).map((s) => s.title.replace(/^File:/, ''));
const pick = files.find((f) => /\.svg$/i.test(f) && norm(f).includes(norm(name).slice(0, 5))) || files.find((f) => norm(f).includes(norm(name).slice(0, 5)));
if (pick) console.log(JSON.stringify({ source: 'wikimedia-commons', image: 'https://commons.wikimedia.org/wiki/Special:FilePath/' + encodeURIComponent(pick.replace(/ /g, '_')), sourceUrl: 'https://commons.wikimedia.org/wiki/File:' + encodeURIComponent(pick.replace(/ /g, '_')), candidates: files, note: 'check the file really is this brand logo before using' }));
else console.log(JSON.stringify({ source: 'none', candidates: files, note: 'no logo found: use logo.text only and list "logo" in assets.missing' }));
