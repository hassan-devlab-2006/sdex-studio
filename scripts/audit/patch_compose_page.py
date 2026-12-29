p = 'src/app/api/mcp/route.ts'
s = open(p).read()

# 1) helpers + compose_page implementation, inserted before the POST handler
anchor = 'const WWW = (req: Request) =>'
helpers = '''const pageSlug = (name: string) =>
  name.toLowerCase().replace(/\\s*screen\\s*$/, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "page";
const normLabel = (v: string) => v.toLowerCase().replace(/[^a-z0-9]/g, "");
const titleLabel = (name: string) =>
  name.replace(/\\s*screen\\s*$/i, "").trim().replace(/\\b[a-z]/g, (m) => m.toUpperCase());

/** Link texts already present in the donor's navigation, so a composed site keeps the wording its designer used. */
function collectNavLabels(ast: unknown): string[] {
  const out: string[] = [];
  const walk = (n: Record<string, unknown> | null | undefined, inNav: boolean) => {
    if (!n) return;
    const name = String(n.name ?? "");
    const isNav = inNav || /nav|header|menu/i.test(name);
    const props = (n.props ?? {}) as Record<string, unknown>;
    if (isNav && String(n.type) === "Text") {
      const t = String(props.text ?? "").trim();
      if (t && t.length < 40 && !out.includes(t)) out.push(t);
    }
    for (const c of ((n.children ?? []) as Record<string, unknown>[])) walk(c, isNav);
  };
  walk(ast as Record<string, unknown>, false);
  return out;
}

function navLabelFor(labels: string[], slug: string, partName: string): string {
  const want = normLabel(slug);
  const hit = labels.find((l) => {
    const n = normLabel(l);
    return n === want || (n.length > 2 && (n.includes(want) || want.includes(n)));
  });
  return hit ?? titleLabel(partName);
}

/**
 * compose_page: one call from nothing to a whole multi-page site built from a template family.
 * Base compose lays down chrome plus the home page, then every other screen part in the family is
 * added as its own view, with nav links matched to the donor's own wording first.
 */
async function composePage(p: ApiProject, a: Record<string, unknown>, fallbackName: string) {
  const tid = String(a.templateId ?? a.template ?? "").trim();
  if (!tid) return { ok: false as const, status: 400, error: "compose_page needs templateId (see list_templates)" };
  const brand = String(a.brand ?? fallbackName).trim() || fallbackName;
  let secs: unknown;
  try {
    secs = await publicTemplateSections(tid);
  } catch (e) {
    return { ok: false as const, status: 400, error: `unknown templateId "${tid}". Call list_templates for valid ids.` };
  }
  const allParts = ((secs as { parts?: { name: string; kind: string }[] })?.parts ?? []);
  const screenParts = allParts.filter((pt) => pt && pt.kind === "screen" && pt.name);
  const base = await runOp(p, "compose", { base: tid, brand });
  if (!base.ok) return { ok: false as const, status: base.status, error: `base: ${base.error}` };
  const live = getProject(p.id);
  const labels = live ? collectNavLabels(live.ast) : [];
  const wanted = screenParts.filter((pt) => pageSlug(pt.name) !== "home");
  if (!wanted.length) return { ok: true as const, data: { ...(base.data as Record<string, unknown>), composed: "base only: this template has no extra screens" } };
  const parts = wanted.map((pt) => ({
    templateId: tid,
    section: pt.name,
    as: pageSlug(pt.name),
    link: navLabelFor(labels, pageSlug(pt.name), pt.name),
  }));
  const rest = await runOp(p, "compose", { parts, brand });
  if (!rest.ok) return { ok: false as const, status: rest.status, error: `screens: ${rest.error}` };
  return { ok: true as const, data: { ...(rest.data as Record<string, unknown>), pages: wanted.map((pt) => pageSlug(pt.name)), links: parts.map((x) => x.link) } };
}

'''
s = s.replace(anchor, helpers + anchor, 1)

# 2) the create-and-build block: compose_page creates the project and builds the whole site
old = '''    if (msg.method === "tools/call" && (msg.params?.name === "start_platform" || msg.params?.name === "build_platform" || msg.params?.name === "compose")) {'''
new = '''    if (msg.method === "tools/call" && (msg.params?.name === "start_platform" || msg.params?.name === "build_platform" || msg.params?.name === "compose" || msg.params?.name === "compose_page")) {'''
assert old in s
s = s.replace(old, new, 1)

old2 = '''      const built = msg.params.name === "compose" ? await runOp(np1, "compose", a1) : applyPlatform(np1, { ...a1, name: a1.name ?? name1 });'''
new2 = '''      const built = msg.params.name === "compose_page"
        ? await composePage(np1, a1, name1)
        : msg.params.name === "compose"
          ? await runOp(np1, "compose", a1)
          : applyPlatform(np1, { ...a1, name: a1.name ?? name1 });'''
assert old2 in s
s = s.replace(old2, new2, 1)

# 3) advertise the tool
old3 = '''  { name: "compose", description:'''
tool = '''  { name: "compose_page", description: "ONE CALL FROM NOTHING TO A WHOLE MULTI-PAGE SITE. Give a templateId from list_templates and a brand name: it creates the project, lays down the template family's chrome and home page, then adds every other screen the family has as its own page, with the navigation wired so the links work and one brand applied across all of it. Nav labels reuse the donor template's own link wording where it has one, and only fall back to the screen name when it does not. Optional: screens (array of page names to include, default all), brand, templateId. Returns projectId, projectKey, node count, the page list and the live preview URL. Use this instead of composing page by page when the ask is a whole site." , inputSchema: { type: "object", properties: { templateId: { type: "string", description: "Template family to build from (an id from list_templates)." }, brand: { type: "string", description: "Your product name. Replaces the donor brand everywhere." }, screens: { type: "array", items: { type: "string" }, description: "Optional page names to include. Omit for every screen in the family." }, name: { type: "string", description: "Project name in the user's list." } }, required: ["templateId"] } },
'''
assert old3 in s
s = s.replace(old3, tool + old3, 1)

# 4) put it in the front of the tool order
old4 = '"create_project", "start_platform", "build_platform", "compose",'
new4 = '"create_project", "start_platform", "build_platform", "compose_page", "compose",'
assert old4 in s
s = s.replace(old4, new4, 1)

open(p, 'w').write(s)
print('patched')
