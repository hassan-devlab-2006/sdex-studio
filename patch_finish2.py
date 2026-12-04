p = 'src/app/api/mcp/route.ts'
s = open(p).read()

# make finishSite report what it tried and what failed
old = '''  let linksAdded = 0;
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
  }'''
new = '''  let linksAdded = 0;
  const errors: string[] = [];
  const row = linksRow as AnyNode | null;
  if (row) {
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
        children: [],
      };
      const r = await runOp(p, "add_node", { parentId: row.id, node });
      if (r.ok) { linksAdded += 1; covered.add(page); }
      else errors.push(`${label}: ${r.error}`);
    }
  } else errors.push("no Links row found in the navigation");'''
assert old in s
s = s.replace(old, new, 1)

old2 = '''  return { linksAdded, badgesHidden };'''
new2 = '''  return { linksAdded, badgesHidden, pages: pages.length, errors: errors.slice(0, 6) };'''
assert old2 in s
s = s.replace(old2, new2, 1)

# surface the finish report in the compose_page response
old3 = '''      return rpc(msg.id, text({ projectId: np1.id, projectKey: key1, rev: d1.rev ?? np1.rev, nodes: d1.nodes, screens: d1.pages ?? d1.screens ?? ["home"], previewUrl: shareUrl(origin(req), np1), ...(verification ? { verification } : {}),'''
new3 = '''      return rpc(msg.id, text({ projectId: np1.id, projectKey: key1, rev: d1.rev ?? np1.rev, nodes: d1.nodes, screens: d1.pages ?? d1.screens ?? ["home"], previewUrl: shareUrl(origin(req), np1), ...(verification ? { verification } : {}), ...(d1.finished ? { finished: d1.finished } : {}),'''
assert old3 in s
s = s.replace(old3, new3, 1)

open(p, 'w').write(s)
print('patched5')
