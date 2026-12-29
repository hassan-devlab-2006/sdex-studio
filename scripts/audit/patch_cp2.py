p = 'src/app/api/mcp/route.ts'
s = open(p).read()

old = '''  const live = getProject(p.id);
  const labels = live ? collectNavLabels(live.ast) : [];
  const wanted = screenParts.filter((pt) => pageSlug(pt.name) !== "home");'''
new = '''  const live = getProject(p.id);
  const labels = live ? collectNavLabels(live.ast) : [];
  // The base template already brings its whole family in as views; only add screens it does not have.
  const have = new Set<string>();
  const seen = (n: Record<string, unknown> | null | undefined) => {
    if (!n) return;
    const nm = String(n.name ?? "");
    if (/\\bscreen\\s*$/i.test(nm)) have.add(pageSlug(nm));
    for (const c of ((n.children ?? []) as Record<string, unknown>[])) seen(c);
  };
  seen(live?.ast as unknown as Record<string, unknown>);
  const wanted = screenParts.filter((pt) => !have.has(pageSlug(pt.name)));'''
assert old in s
s = s.replace(old, new, 1)

old2 = '''  if (!wanted.length) return { ok: true as const, data: { ...(base.data as Record<string, unknown>), composed: "base only: this template has no extra screens" } };'''
new2 = '''  if (!wanted.length) {
    const pages = [...have].filter((v) => v && v !== "page");
    return { ok: true as const, data: { ...(base.data as Record<string, unknown>), pages, composed: "base family already carries every screen" } };
  }'''
assert old2 in s
s = s.replace(old2, new2, 1)

old3 = '''  return { ok: true as const, data: { ...(rest.data as Record<string, unknown>), pages: wanted.map((pt) => pageSlug(pt.name)), links: parts.map((x) => x.link) } };'''
new3 = '''  const allPages = [...have, ...wanted.map((pt) => pageSlug(pt.name))].filter((v) => v && v !== "page");
  return { ok: true as const, data: { ...(rest.data as Record<string, unknown>), pages: allPages, links: parts.map((x) => x.link) } };'''
assert old3 in s
s = s.replace(old3, new3, 1)

# report the real page list in the compose_page response
old4 = '''      const d1 = built.data as { rev?: number; nodes?: number; screens?: string[] };'''
new4 = '''      const d1 = built.data as { rev?: number; nodes?: number; screens?: unknown; pages?: string[] };'''
assert old4 in s
s = s.replace(old4, new4, 1)

old5 = '''screens: d1.screens ?? ["home", "pricing", "signin", "signup", "dashboard", "projects", "settings"]'''
new5 = '''screens: d1.pages ?? d1.screens ?? ["home"]'''
assert old5 in s
s = s.replace(old5, new5, 1)

open(p, 'w').write(s)
print('patched2')
