p = 'src/app/api/mcp/route.ts'
s = open(p).read()

helper = '''/** Post-build verification: what an agent cannot see for itself. */
function verifyProject(ast: unknown, brand: string) {
  const warnings: { rule: string; nodeId?: string; detail: string; fix: string }[] = [];
  let nodes = 0;
  let text = 0;
  const pages = new Set<string>();
  const brandLower = brand.trim().toLowerCase();
  const walk = (n: Record<string, unknown> | null | undefined) => {
    if (!n) return;
    nodes += 1;
    const name = String(n.name ?? "");
    const props = (n.props ?? {}) as Record<string, unknown>;
    const style = (n.style ?? {}) as Record<string, unknown>;
    if (/\\bscreen\\s*$/i.test(name)) pages.add(pageSlug(name));
    if (String(n.type) === "Text") {
      text += 1;
      const value = String(props.text ?? "").trim();
      if (!value) warnings.push({ rule: "empty-text", nodeId: String(n.id ?? ""), detail: `text node "${name}" has no copy`, fix: "update_node with props.text, or remove_node" });
      if (brandLower && /claude|linear|stripe|vercel/i.test(value) && !value.toLowerCase().includes(brandLower))
        warnings.push({ rule: "donor-brand", nodeId: String(n.id ?? ""), detail: `"${value.slice(0, 40)}" still names another brand`, fix: "update_node with props.text, or compose_page with brand" });
    }
    if (String(n.type) === "Image") {
      const src = String(props.src ?? props.url ?? "");
      if (!src) warnings.push({ rule: "missing-image", nodeId: String(n.id ?? ""), detail: `image "${name}" has no src`, fix: "update_node with props.src pointing at a real https image" });
    }
    for (const key of ["color", "background", "borderColor"]) {
      const v = String(style[key] ?? "");
      if (/^#[0-9a-fA-F]{6}$/.test(v) && warnings.length < 40) {
        // raw hex is fine, but flag it once per node so a token pass can find it
        warnings.push({ rule: "raw-hex", nodeId: String(n.id ?? ""), detail: `${key} is ${v}`, fix: "leave it, or retheme the project to change it everywhere" });
      }
    }
    for (const c of ((n.children ?? []) as Record<string, unknown>[])) walk(c);
  };
  walk(ast as Record<string, unknown>);
  const counts: Record<string, number> = {};
  for (const w of warnings) counts[w.rule] = (counts[w.rule] ?? 0) + 1;
  return {
    nodes,
    textNodes: text,
    pages: [...pages].filter((v) => v && v !== "page"),
    warnings: warnings.slice(0, 20),
    warningCounts: counts,
    clean: warnings.filter((w) => w.rule !== "raw-hex").length === 0,
  };
}

'''
anchor = 'const WWW = (req: Request) =>'
assert anchor in s
s = s.replace(anchor, helper + anchor, 1)

# attach verification to compose_page's response
old = '''      const d1 = built.data as { rev?: number; nodes?: number; screens?: unknown; pages?: string[] };'''
new = '''      const d1 = built.data as { rev?: number; nodes?: number; screens?: unknown; pages?: string[] };
      const finalTree = getProject(np1.id)?.ast;
      const verification = msg.params.name === "compose_page" && finalTree ? verifyProject(finalTree, String(a1.brand ?? name1)) : undefined;'''
assert old in s
s = s.replace(old, new, 1)

old2 = '''      return rpc(msg.id, text({ projectId: np1.id, projectKey: key1, rev: d1.rev ?? np1.rev, nodes: d1.nodes, screens: d1.pages ?? d1.screens ?? ["home"], previewUrl: shareUrl(origin(req), np1), how: "Pass projectId and projectKey as extra arguments on update_node, get_project, render_preview, export_code and the other project tools. Store the key now: it is shown once. previewUrl is the read-only link to hand to the person who asked for the build: it opens the built site with no key and no sign-in." }));'''
new2 = '''      return rpc(msg.id, text({ projectId: np1.id, projectKey: key1, rev: d1.rev ?? np1.rev, nodes: d1.nodes, screens: d1.pages ?? d1.screens ?? ["home"], previewUrl: shareUrl(origin(req), np1), ...(verification ? { verification } : {}), how: "Pass projectId and projectKey as extra arguments on update_node, get_project, render_preview, export_code and the other project tools. Store the key now: it is shown once. previewUrl is the read-only link to hand to the person who asked for the build: it opens the built site with no key and no sign-in." }));'''
assert old2 in s
s = s.replace(old2, new2, 1)

open(p, 'w').write(s)
print('patched3')
