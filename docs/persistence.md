# Where the editor's work lives

The editor has no sign-in on purpose. Anyone who opens the link gets a working editor, and their
work is saved on the server under an anonymous session id. This note says how that works and how a
session can be claimed later without moving any data.

## The shape

- **Session id.** A random `c_…` id, made in the browser on first use and kept in localStorage.
  It is a handle, not a credential: it identifies a record, it does not unlock anyone else's.
- **The record.** `sessions/<id>.json` in the blob store (a local file when no blob token is set,
  which is only the case in development). It holds the projects, the editor's ui state
  (active project, open tabs, home), a revision counter, and the versions.
- **The browser cache.** `localStorage` still holds the projects and ui, but only as a copy. On
  mount the editor reads the server record and adopts it; the cache is what it falls back to when
  the record cannot be reached.
- **Saves.** `PUT /api/v1/sync` writes the projects and ui. The first save creates the record; every
  later save updates the same one. A save that cannot reach the server is reported as a failure in
  the status bar (`Not saved: …`) and the change stays marked unsaved, because the cache is not the
  record.
- **Versions.** The versions panel writes through the same route with a `version` field. The version
  is stored in the record, so it survives a reload and is not tied to the browser. Twenty per
  project are kept, newest first.

## Claiming a session later

Nothing about a session is tied to a browser beyond the id, so a key can adopt one:

1. The person opens the editor and takes a connection code for the project (the existing agent
   flow, `POST /api/v1/projects`, which already returns a key and a sync token).
2. The server sets `claimedBy` on the session record to the key's hash. The record does not move,
   no data is copied, no project id changes. The same `sessions/<id>.json` simply gains an owner.
3. From then on the record can be read and written with that key as well as with the session id, so
   an agent can read the person's actual work and the person keeps editing the same thing.

The claim route is built: `POST /api/v1/sync/claim { session, projectId, key }`. It checks the key
against the project, sets `claimedBy` on the record to that project id, and writes
`claims/<projectId>.json` so the record can be found from the key alone. Nothing moves: the record
keeps its id, its projects and its versions, and only gains an owner.

The editor does this by itself when a project key exists (Agents screen, connect an agent), and
says so on screen: "The agent can read and write the work in this editor."

With a claim in place, an agent can reach the person's own work:

- `GET /api/v1/sync?project=<projectId>` with `Authorization: Bearer <key>` reads the record.
- `PUT /api/v1/sync?project=<projectId>` with the same key writes it, and takes the same revision
  guard as the browser, so a write built on an older revision is refused with 409.
- MCP tools `session_read` and `session_write` do the same thing with `projectId` and `projectKey`.
- The editor polls the record's revision every five seconds and takes a newer one when it has
  nothing unsaved, so an agent's write shows up in the canvas instead of behind a conflict.

## Why not a login

The person asked for the opposite of an account gate: open the link and it works. The session id
gives the same continuity a login would (same work after a reload, on the same browser) without
putting a form in front of the canvas. If real accounts ever arrive, they attach to sessions the
same way a claim does.
