# The tree

One Next.js app that runs two ways: in a browser for development, and inside the Windows desktop shell
that is the product, where it can reach the person's own files. Everything that draws is in `src/components`; everything that decides is in `src/lib`;
everything that touches the disk, the network or another program is behind `src/server` or `electron`.

```
sdex-studio/
├── src/
│   ├── app/                 Next routes and the page shell (32 files)
│   ├── components/
│   │   └── editor/          the editor itself (63 files)
│   │       ├── Editor.tsx           the document: projects, selection, history, linked writes
│   │       ├── Chrome.tsx           top bar and status bar: Link folder, Versions, Preview, Export
│   │       ├── Canvas.tsx           the design surface and its drag sessions
│   │       ├── ProjectRuntimePreview.tsx   the real-source preview, and the click bridge
│   │       ├── AgentChat.tsx        the agent's conversation, split out of the editor
│   │       └── ImportDialog.tsx     a folder, a repository, or a downloaded template
│   ├── lib/
│   │   ├── ast/             the document model: blocks, styles, tokens, order keys
│   │   ├── codegen/         design -> code, and code -> design, in both directions
│   │   ├── editor/          undo log, drag state, first run, style isolation, dom lookup
│   │   ├── agent/           the turn loop, the tools, approval, the provider wire
│   │   ├── linked/          a project bound to a folder of real files   (docs/linked-folder.md)
│   │   ├── import/          someone else's project, turned into a canvas
│   │   ├── mascot/          the 3D characters
│   │   ├── assets/          asset packs
│   │   └── server/          install token, the shell, preview hosting
│   ├── server/api/
│   │   ├── router.ts        one entry for the whole API, by pattern
│   │   └── v1/              the handlers: agent, projects, linked, host, previews, workspaces
│   ├── factory/             the generator: brands, briefs, families, section recipes
│   └── brands/
├── electron/                main.cjs, preload.cjs, linked-folder.cjs   (5 files)
├── scripts/                 every test suite and the build scripts     (531 files)
├── docs/                    linked-folder.md, architecture.md
├── public/                  what the app serves: the agent's runtime script, brand fonts,
│                            brand images, brand logos
├── brands/                  brand media used by the factory
├── vendor/                  third-party pieces kept in the repo (dyad-pro)
└── package.json
```

## The four flows worth knowing

1. **A design edit.** Canvas change -> `ast` -> `codegen/react` -> the export, or, on a linked project,
   `linked/transform` splices the one node in the one file and the shell writes it atomically.
2. **Someone else's code.** `import/` and `codegen/code-to-canvas` turn a project into blocks; the
   Design/Code split keeps the person's own text over the generated text where both exist.
3. **An agent turn.** `agent/turn` runs the loop, `agent/tools` is the registry both the app and MCP use,
   `agent/approval` holds anything that deletes, and the desktop app calls the provider itself.
4. **A folder.** `linked/` derives an id per element, the preview runs an instrumented copy, a click comes
   back as an id, and the edit is spliced and written. Nothing is written into the person's repository
   until they change something.

## Where the state lives

- The document: `ForgeProject[]` in the editor, saved through `/api/v1/projects`.
- The history: `editor/undoLog` - a log of what changed, with a snapshot only where a snapshot is the
  cheaper answer. A linked write belongs in that log as a write, not as a canvas change.
- The folder: the person's disk is the truth for a linked project. The canvas, the ids and the file are
  re-read after every write so they cannot drift.

## Rules this codebase keeps

- Nothing claims to be saved until storage confirms it.
- A refusal is shown in the words it came with; it is never swallowed.
- A change that cannot be made without destroying what someone wrote is refused, not approximated.
- Every write to a person's file is atomic, keeps the previous version beside it, and never follows a
  symlink or climbs out of the folder.
