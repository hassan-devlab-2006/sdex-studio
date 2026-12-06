# Storage: what the app keeps, what it costs, and how to move it

Written 2026-12-06 while the Vercel Blob store was suspended (Hobby plan, 2,000 advanced operations a
month, 2,057 used). Nothing here is a migration plan that has been executed: the live app still runs on
blob, and this document is the shape a replacement has to fit.

## 1. One interface

`src/lib/server/storage.ts` is the only module that talks to a storage provider. It exports:

```ts
type Store = {
  backend: "blob" | "fs" | "memory";
  put(pathname, body, options?): Promise<PutResult>;
  get(pathname, options?): Promise<GetResult>;
  del(pathname): Promise<void>;
  list(options?): Promise<ListResult>;
};
```

and picks an implementation from `STORAGE_BACKEND` (`blob`, `fs`, `memory`). With the variable unset the
behaviour is what it always was: blob when `BLOB_READ_WRITE_TOKEN` is present, the machine's own data
folder otherwise. The four exported functions (`put`, `get`, `del`, `list`) delegate to the chosen
backend, so no call site changed shape. `storageOps()` counts calls per verb: that is the unit providers
bill, and it is what we ran out of.

Call sites moved behind the interface (13 modules, all of them): `store.ts` (projects, quota counters,
workspace membership), `sessions.ts` (editor sessions, claims), `importProject.ts` (repo bundles, their
record, the dialog registry), `agentKeys.ts`, `machine.ts`, `envs.ts`, `tasks.ts`, `reports.ts`,
`oauth.ts` (the create-once nonce marker), `src/server/api/mcp.ts` (uploads), `src/server/api/upload.ts`,
`src/server/api/img/[id].ts`, `src/server/api/v1/import.ts`.

Moved, with a caveat:

- `oauth.ts` used to call `@vercel/blob` directly for one atomic create-once write. It now calls
  `put(..., { allowOverwrite: false })`. **A replacement backend must reject a second put to an existing
  key**, or the OAuth code-replay protection silently weakens to per-instance memory.

Could not be moved cleanly:

- `list()` pagination: blob returns `{ blobs, cursor, hasMore }`, the filesystem walk returns everything
  at once. The interface normalises both to `{ blobs, hasMore, cursor? }`, so a backend that cannot
  paginate still satisfies it; one that can must honour `cursor`.
- Nothing else: no call site uses a provider-only feature (no public URLs, no CDN transforms, no
  metadata search). The app stores opaque bytes under a pathname and reads them back by that pathname.

## 2. What is stored

Measured on the live store at 2026-12-06 12:23 EET: **951 objects, 49.34 MB (51,741,094 bytes)**.

| Prefix | Key shape | Value shape | Typical size | Objects | Total | Read pattern |
| --- | --- | --- | --- | --- | --- | --- |
| `projects/` | `projects/<p_id>.json` | ApiProject: `{id, name, ast, key{salt,hash}, sync, rev, createdAt, updatedAt, lastUsed?, owner?, ws?, trashedAt?, share?, theme?, versions[], history[], redo?}` | 450 KB - 1.09 MB (mean ~68 KB) | 456 | 30.9 MB | every project open, every share link, every agent call |
| `sessions/` | `sessions/<c_id>.json` | editor session: `{id, rev, updatedAt, projects[]}` where each project carries its own tree | 5 KB - 1.17 MB (largest object in the store) | 92 | 20.6 MB | editor load, and a poll every 5 s while a tab is open |
| `imports/` | `imports/<imp_id>/bundle.json`, `imports/<imp_id>/meta.json`, `imports/registry/<session>.json` | bundle `{id, files{path: text}}`; meta `{id, owner, savedAt, expiresAt, kept, skipped}`; registry `[{name, dir, files[]}]` | 7 KB bundle, 150 B meta | 6 | 15 KB | on `import_read` after a cold start; registry on every dialog read |
| `backups/` | `backups/<name>.json` | exported snapshots | 75 KB each | 2 | 0.15 MB | rarely |
| `agent-keys/` | `agent-keys/<session>.json` | `{key hash, createdAt, ...}` | 143 B | 14 | 2 KB | per agent call |
| `machines/` | `machines/<m_id>.json` | `{id, owner, status, ...}` | 900 B | 14 | 13 KB | per machine call |
| `envs/` | `envs/<e_id>.json` | `{id, projectId, vars[]}` | 1.4 KB | 8 | 11 KB | per env call |
| `tasks/` | `tasks/<t_id>.json` | `{id, projectId, status, ...}` | 400 B | 4 | 1.6 KB | per task call, plus a `list` |
| `claims/` | `claims/<projectId>.json` | `{session, until}` | 70 B | 14 | 1 KB | per agent write |
| `reports/` | `reports/<session>.json` | array of step rows | 1 KB | 2 | 2 KB | rarely |
| `quota/` | `quota/<owner>/<timestamp>` | `"1"` | 1 B | 216 | 216 B | one `list` per create |
| `ws/` | `ws/<w_id>/<p_id>` | `"1"` | 1 B | 74 | 74 B | one `list` per workspace read |
| `oauth-used/` | `oauth-used/<sha256(code)>` | `"1"` | 1 B | 9 | 9 B | one create-once put per sign-in |
| `uploads/` | `uploads/<id>` | image bytes | up to 1 MB | 39 | 6.8 KB | on render |

Two things worth saying plainly: **no project carries a copy of the photo library** (the images are files
in the app's `public/brandimg`, referenced by path), and the size of a project record is its node tree
plus the undo history and saved versions inside the same JSON.

## 3. What one normal workload costs today

Counted from the code paths (the store is suspended, so these are not live measurements):

| Action | Store operations |
| --- | --- |
| Share link opened (one page) | 1 get (`hydrate`) |
| Editor opened | 1 get (session) + 1 get per project record opened |
| Editor left open, untouched | 720 gets/hour: `sessionMeta()` every 5 s (`Editor.tsx`) |
| Studio pane left open | 3,000 gets/hour: `pull()` every 1.2 s (`Studio.tsx`) |
| One node edit (`update_node`, drag, text change) | 1 put of the whole record: 450 KB - 1.09 MB |
| A 40-step agent edit run | 40 puts of the whole record |
| `build_platform` | 2 puts (create + build), 3 with the durability flush |
| `import_repo` | 2 puts (bundle + meta) + 1 list (sweep) |
| `create_project` | 1 put + 1 put per quota entry + 1 list |
| Agent call on a project | 1 get (hydrate) + 1 put per change |

The two polls are the reason 2,000 operations did not last a month: one open Studio tab alone spends the
monthly allowance in 40 minutes. The 1 MB whole-record writes are the second reason.

## 4. A Redis-shaped backend, same workload

`put` -> `SET`, `get` -> `GET`, `del` -> `DEL`, `list` -> `SCAN MATCH prefix*`. One call in, one call out:
the interface needs no adapter beyond that, and the operation *count* is identical unless the app stops
asking. What changes is what a free tier counts (Redis providers usually count commands, some count
requests and bandwidth), and how cheap a small value is: a 1 MB SET is the same one command as a 1 KB SET,
so splitting the record is free on Redis and expensive on blob (where bytes and duration matter).

Cheapest correct design, in order of how much it saves:

1. **Stop polling.** Replace the 1.2 s and 5 s polls with a version counter read from instance memory, or
   a conditional GET answered `304` (no body, and on Redis it is one `GET` of a tiny key). An idle tab
   should cost zero operations.
2. **Coalesce writes.** One write per project per 1-2 s window, flushed at the end of the request. The
   batch machinery (`beginBatch`/`endBatch`) already does this for `compose` and `apply_ops`; extend it to
   every mutation. A 40-step agent run becomes 1-2 writes instead of 40.
3. **Split the record.** `proj:<id>:meta` (name, rev, share token, keys), `proj:<id>:ast` (the tree),
   `proj:<id>:hist` (undo stack + versions). A keystroke writes only `ast`; a rename writes only `meta`;
   the undo stack is written on `save_version`, not on every edit. Today all three ride in one 1 MB JSON.
4. **Hot state in instance memory.** A read served from memory costs nothing; write through to the store.
   The `seen`/`chain` maps in `store.ts` are the beginning of this.
5. **Counters, not objects.** `quota/<owner>/<ts>` is one object per create (216 today). One key per owner
   holding a count and a window is one read and one write.
6. **Never write on a read path.** `hydrate` re-saves its local copy on every read; that is disk only and
   costs no store operation, but it is worth keeping that way.

With 1, 2 and 3, the same day's work (three sites built, twelve pages viewed, a handful of imports) is on
the order of 30-50 operations instead of thousands.

## 5. What breaks without a store

A Vercel function's disk is per-instance and thrown away, so with no shared store:

- share links: the project record is what `/s/<id>` reads, so every link 404s on any instance that did not
  create the project (this is exactly what happened today)
- agents: a second call from a different instance cannot find the project, so `get_project`,
  `import_read`, `update_node` and the rest fail with "projectId/projectKey not valid"
- the editor: a session lives in the store, so a reload on another instance starts empty
- imports: the clone is on `/tmp`, so the bundle is the only durable copy
- OAuth replay protection, agent keys, machines, envs, tasks, claims, reports, create quotas

What could live on disk alone: everything, on the desktop build, which already runs entirely from
`FORGE_DATA_DIR` with no provider at all. On the deployed app, disk-only means "works while the same
instance is warm", which is not a product.
