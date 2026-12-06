import assert from "node:assert/strict";
import { generateSite, classifySubject } from "../src/lib/ast/generate";

const SUBJECTS = [
  { name: "Salt & Ember", description: "a wood-fired restaurant in Hurghada serving the day's catch" },
  { name: "Marta Vidal", description: "portfolio of a freelance graphic designer working on brand identities" },
  { name: "Relay", description: "developer documentation for a webhook delivery API" },
  { name: "Rowan & Co", description: "a small clothing shop selling linen made in short runs" },
  { name: "Northbound", description: "a marketing agency that launches brands" },
  { name: "Ironwood", description: "a gym with coached small group training" },
];

const out = [];
for (const subject of SUBJECTS) {
  const built = await generateSite(subject);
  assert.ok(built, `no build for ${subject.name}`);
  const r = built!.report;
  assert.equal(r.h1, 1, `${subject.name}: h1 count ${r.h1}`);
  assert.ok(r.images > 0, `${subject.name}: zero images`);
  out.push({ archetype: r.archetype, template: r.templateId, brand: r.brand, images: r.images, h1: r.h1, sections: r.sections.length, dropped: r.dropped.length });
}
const uniq = new Set(out.map((o) => o.template));
console.log(JSON.stringify({ classified: SUBJECTS.map((s) => classifySubject(s).id), builds: out, distinctTemplates: uniq.size }, null, 1));
assert.equal(uniq.size, out.length, "two subjects shared a template");
