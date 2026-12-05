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

`claimedBy` is reserved on the record and not yet set by any route: the claim route is the piece
still to build. Everything the claim needs is already in place — the record is addressed by id
alone, the id is stable, and the versions live inside it, so a claim is a field write and not a
migration.

## Why not a login

The person asked for the opposite of an account gate: open the link and it works. The session id
gives the same continuity a login would (same work after a reload, on the same browser) without
putting a form in front of the canvas. If real accounts ever arrive, they attach to sessions the
same way a claim does.
