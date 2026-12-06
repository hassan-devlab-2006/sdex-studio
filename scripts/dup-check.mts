import { composeSite } from "../src/lib/ast/compose-sections";
const SUBJ = [
 ["Salt & Ember","a wood-fired restaurant in Hurghada serving the day's catch"],["Marta Vidal","portfolio of a freelance graphic designer"],
 ["Relay","developer documentation for a webhook delivery API"],["Loom & Thread","an online shop selling linen"],["Pilot","an app for planning your week"],
 ["Brightside","a creative agency in Cairo"],["Saltmarsh","a hotel on the Red Sea"],["Ironwood","a gym and fitness studio"],
 ["Plain","restaurant"],["Marta Vidal","portfolio of a freelance graphic designer working on brand identities"],["Kiln Bakery","a website for a neighbourhood bakery"],["Relay","developer documentation for a webhook delivery API"],["Ada Pierce","personal website of an illustrator"],
];
let bad = 0;
for (const [name, description] of SUBJ) {
  const { ast, report } = composeSite({ name, description } as never);
  const texts: string[] = [];
  const w = (n: any) => { if (n.props.text) texts.push(n.props.text); n.children.forEach(w); };
  w(ast);
  for (const t of texts) {
    if (/\b([A-Za-z']+)\s+\1\b/i.test(t)) { bad++; console.log("REPEAT", name, "|", t.slice(0, 90)); }
    if (/\b(a|an)\s+(a|an|the)\b/i.test(t)) { bad++; console.log("ARTICLE", name, "|", t.slice(0, 90)); }
    if (/\b(portfolio|documentation|website|web site|landing page) (of|for)\b/i.test(t) && /(, an? |is an? )(portfolio|documentation|website)/i.test(t)) { bad++; console.log("WRAPPER", name, "|", t.slice(0, 90)); }
    if (/\ba\s+[aeiou]/i.test(t) && /is a [aeiou]|, a [aeiou]/i.test(t)) { bad++; console.log("A-BEFORE-VOWEL", name, "|", t.slice(0, 90)); }
  }
  const hero = texts.find((t) => / (is|runs) | from /.test(t) && t.length > 60) ?? "";
  console.log(`${(report as any).archetype ?? ""} ${name}: ${texts.length} strings | ${hero.slice(0, 100)}`);
}
console.log(bad ? `FAIL ${bad}` : "no repeated words, no doubled articles");
process.exit(bad ? 1 : 0);
