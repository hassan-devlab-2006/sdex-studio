p = 'src/app/api/mcp/route.ts'
s = open(p).read()

helper = '''/**
 * Finish a composed site: every page gets a nav link, and a count badge sitting at zero is hidden.
 * Runs on the real tree so it works for any donor family, not just the one it was written against.
 */
async function finishSite(p: ApiProject) {
  const live = getProject(p.id);
  if (!live) return { linksAdded: 0, badgesHidden: 0 };
  type AnyNode = { id: string; type: string; name: string; props?: Record<string, unknown>; style?: Record<string, unknown>; children?: AnyNode[] };
  const root = live.ast as unknown as AnyNode;
  const pages: string[] = [];
  const zeros: string[] = [];
  let linksRow: AnyNode | null = null;
  const findLinks = (n: AnyNode, inNav: boolean) => {
    const isNav = inNav || /nav|header/i.test(n.name || "");
    if (isNav && /^links$/i.test(n.name || "") && n.type === "Row" && !linksRow) linksRow = n;
    for (const c of n.children ?? []) findLinks(c, isNav);
  };
  const scan = (n: AnyNode) => {
    if (/\\bscreen\\s*$/i.test(n.name || "")) pages.push(pageSlug(n.name));
    if (n.type === "Text" && String(n.props?.text ?? "").trim() === "0") zeros.push(n.id);
    for (const c of n.children ?? []) scan(c);
  };
  findLinks(root, false);
  scan(root);
  let linksAdded = 0;
  if (linksRow) {
    const row = linksRow as AnyNode;
    const existing = (row.children ?? []).filter((c) => c.type === "Text");
    const tpl = existing[0];
    const covered = new Set(existing.map((c) => String(c.props?.go ?? pageSlug(c.name || ""))));
    for (const page of pages) {
      if (!page || page === "page" || covered.has(page)) continue;
      const label = titleLabel(page);
      const node = {
        type: "Text",
        name: label,
        props: { ...(tpl?.props ?? {}), text: label, go: page },
        style: { ...(tpl?.style ?? {}) },
      };
      const r = await runOp(p, "add_node", { parentId: row.id, node });
      if (r.ok) { linksAdded += 1; covered.add(page); }
    }
  }
  let badgesHidden = 0;
  for (const id of zeros.slice(0, 6)) {
    const r = await runOp(p, "update_node", { nodeId: id, style: { display: "none" } });
    if (r.ok) badgesHidden += 1;
  }
  return { linksAdded, badgesHidden };
}

'''
anchor = 'const WWW = (req: Request) =>'
assert anchor in s
s = s.replace(anchor, helper + anchor, 1)

# run it at the end of composePage, before each return path
old = '''  if (!wanted.length) {
    const pages = [...have].filter((v) => v && v !== "page");
    return { ok: true as const, data: { ...(base.data as Record<string, unknown>), pages, composed: "base family already carries every screen" } };
  }'''
new = '''  if (!wanted.length) {
    const finished = await finishSite(p);
    const cur = getProject(p.id);
    const pages = [...have].filter((v) => v && v !== "page");
    return { ok: true as const, data: { ...(base.data as Record<string, unknown>), nodes: cur ? countNodes(cur.ast) : (base.data as { nodes?: number }).nodes, pages, finished, composed: "base family already carries every screen" } };
  }'''
assert old in s
s = s.replace(old, new, 1)

old2 = '''  const allPages = [...have, ...wanted.map((pt) => pageSlug(pt.name))].filter((v) => v && v !== "page");
  return { ok: true as const, data: { ...(rest.data as Record<string, unknown>), pages: allPages, links: parts.map((x) => x.link) } };'''
new2 = '''  const finished = await finishSite(p);
  const cur = getProject(p.id);
  const allPages = [...have, ...wanted.map((pt) => pageSlug(pt.name))].filter((v) => v && v !== "page");
  return { ok: true as const, data: { ...(rest.data as Record<string, unknown>), nodes: cur ? countNodes(cur.ast) : (rest.data as { nodes?: number }).nodes, pages: allPages, links: parts.map((x) => x.link), finished } };'''
assert old2 in s
s = s.replace(old2, new2, 1)

open(p, 'w').write(s)
print('patched4')
