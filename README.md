<div align="center">

# SDEX Studio

**Design it on a canvas. Hand it to an agent. Leave with the code.**

A Windows desktop studio for building websites: the pages you draw, the pages an agent edits, and the
React project on your disk are the same thing.

[![CI](https://github.com/hassan-devlab-2006/sdex-studio/actions/workflows/ci.yml/badge.svg)](https://github.com/hassan-devlab-2006/sdex-studio/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Node 20+](https://img.shields.io/badge/node-20%2B-brightgreen.svg)](package.json)

</div>

![The SDEX Studio editor: two sites open side by side, the layer tree on the left, the inspector on the
right](docs/screenshots/editor.png)

---

**Contents:** [It builds websites](#it-builds-websites-not-pictures) ·
[The idea](#the-idea) · [Design on a canvas](#design-on-a-canvas) ·
[Edit with an agent](#edit-with-an-agent) · [Design and code](#move-between-design-and-code) ·
[Linked folder](#link-a-project-to-a-folder-of-real-files) · [Run the real thing](#run-the-real-thing) ·
[What it saves you](#what-it-saves-you) · [On Windows](#on-windows) · [Get started](#get-started)

## It builds websites, not pictures

This is a website builder. What you make here is a site - several pages, navigation between them, real
sections and components - and it leaves as a project you can run, deploy and keep working on.

A canvas is how you make it, not what you get. Nothing in the studio stops at a mockup:

- **Pages are real.** A project holds as many pages as the site needs. Create them, name them, plan a set
  of them, and move between them on the canvas.
- **What you see is what runs.** The preview runs your project's own code, so the page you approve is the
  page the browser gets.
- **What you export is a website.** A runnable Next.js project, or React, TypeScript and Tailwind files to
  drop into one you already have. Ordinary files, no runtime of ours in them.
- **It works on sites that already exist**, not only new ones: import a folder or a repository, or bind
  one in place and edit it visually without forking it.

## The idea

Most design tools end at a picture, and most code editors have no picture at all. Between them sits a
handoff: someone rebuilds the design by hand, the two drift apart, and every change after that is a
translation.

SDEX Studio closes that gap by removing the two sides. There is one document - a tree of pages, sections
and elements - and everything else is a view of it: the canvas, the layers, the inspector, the code
panel, the exported files, and the files in a folder you linked. A click, a keystroke, an agent's turn or
a change in your own editor all produce the same kind of change, with one undo step and one history.

So the studio is useful at any point in the work: at the start when there is nothing, in the middle when
there is a design nobody has built, and at the end when there is a real project you want to keep editing
visually without giving up your code.

## How it works

```
your click ─┐
your keys  ─┼─▶ the document ─▶ the canvas, the layers, the inspector
agent turn ─┤                 ─▶ the code panel, the export
your file  ─┘                 ─▶ the file on disk, when the project is linked
```

One document. Every surface is a projection of it. That is the whole architecture, and it is why nothing
has to be reconciled.

---

## Design on a canvas

- **A site, page by page.** The canvas holds the pages of the site you are building; switch between them,
  add one, and see the whole thing as the site it is.
- **Direct manipulation.** Click to select, drag to move, resize from the handles, reorder with
  Alt+Up/Down. Shift-click or marquee to select many blocks at once.
- **A layer tree that matches the page.** Pages, sections and elements, nested the way they sit on
  screen. Rename, duplicate, delete, reorder.
- **An inspector for the thing you selected.** Layout, spacing, typography, colour, borders, effects -
  the properties that block actually has, not a wall of everything.
- **A parts library.** Thousands of ready-made sections, heroes, headings, cards, navigation, pricing and
  footers, ready to drop in and edit as your own.
- **Templates and brands.** Start from a finished page, or from a brand's palette and type.
- **Two sites on the first run**, so the gesture the studio is built on - dragging a section from one
  site into another - is available immediately.
- **Style isolation.** A section dragged in from another project keeps its own stylesheet and does not
  leak into the page it lands on.
- **Design tokens.** Colour, type and spacing in three layers, so a change to a token moves everything
  that reads it. Right-to-left layouts are handled by the same tokens.

## Edit with an agent

![The agent panel: ask for a change in words, connect a model you own](docs/screenshots/agent.png)

Ask for a change in words. The agent works on the document, not on a screenshot of it.

**What the agent can do**

It reads before it writes: the page outline, a node's detail and children, a search across the tree, a
workspace overview. Then it edits: text content, styles, layout, inserting and duplicating components,
adding sections, moving elements, creating and renaming pages, planning a set of pages. Anything it
deletes is asked about first.

Its tools are the same ones exposed over MCP, so what the agent can do inside the studio is what it can
do from anywhere else - one registry, one set of safety tiers.

**What you see while it works**

- A **ghost cursor** that lights the block the agent is touching, so you can follow it with your eyes
  instead of reading a log.
- A **step list** fed by the same events, showing what it is doing in order.
- An **activity drawer** with the whole run, kept after it ends.
- Every change it makes is **one undo step**, exactly like a change you made by hand.

**Your model, your key**

- Gemini, Agnes, Anthropic, or any OpenAI-compatible endpoint - including Ollama and LM Studio running
  on your own machine, and hosted routers.
- The desktop app calls the provider directly, with the key in a header and never in a URL.
- With no model connected, the chat says so in a sentence instead of failing.

**Eyes, on by default**

The agent can look at the rendered page: a compact structural read of the canvas, and a diff between two
looks, so it can verify its own work instead of guessing. The cost of a look is written next to the
switch that turns it on, so it is a choice you make with the price in front of you, not a line on a bill.

## Move between design and code

- **Import what you already have.** A folder, a repository, or a template file you downloaded. It becomes
  blocks you can edit, with your own text kept over the generated text where both exist.
- **Two directions, one document.** Change the design and the code follows. Change the code and the canvas
  follows.
- **Export real files.** React, TypeScript and Tailwind, or a runnable Next.js project, as a folder or a
  zip. Every export path is the same one, so what you download is what the app previews.
- **A code panel beside the canvas** with the source for the selection.

## Link a project to a folder of real files

This is what makes the studio usable on a codebase you already care about.

- **Bind a folder.** The canvas reads its own files. Nothing is copied, and nothing is generated into it.
- **Click an element, get its source.** Every element carries an id that resolves to one file and one
  node, so a click on the canvas is a click on that exact line of that exact file.
- **Edits are spliced, not regenerated.** A text or style change replaces that one span and leaves every
  other byte alone: your indentation, your quote style, your comments, your formatting.
- **Writes are atomic**, with the previous version kept beside the file. Nothing is written through a
  symlink, and nothing is written outside the folder you linked.
- **Undo is a write too.** Undo and redo put the earlier or later text back through the same path. If the
  file changed on disk since, the undo is refused rather than overwriting your newer work.
- **The folder is watched.** Change a file in your own editor and the canvas re-reads it.
- **Your repository stays clean.** The ids live in memory and in the preview, never in your git diff, and
  every export path strips them.

## Run the real thing

- **A source preview** that runs your project's own code, separate from the design canvas, so you see the
  app as it actually behaves - logic, data, and all.
- **Click to edit in the preview.** Pick an element, change its text, write it back to its file.
- **A Windows desktop app** that owns the disk: a native folder picker, the file reads and writes, the
  folder watch, and a packaged `.exe` installer built in CI.

## What it saves you

- **The rebuild.** No one has to translate a design into a first draft of code, because the design is
  already a document that exports code.
- **The drift.** A change made visually and a change made in code are the same change, so there is no
  second version to keep in sync.
- **The waiting.** The agent edits the real document while you watch, so the first draft arrives without
  a handoff in the middle.
- **The risk.** Edits to your files are atomic, backed up, reversible, and confined to the folder you
  linked.
- **The lock-in.** What you export is React, TypeScript and Tailwind in ordinary files. Nothing here is
  required to run them.

## Keep it yours

- **Local first.** The studio runs on your machine, against your files, with your key.
- **Your key stays yours.** Stored on the machine, sent in a header, never in a URL.
- **No account needed** to design, edit or export.

---

## On Windows

The app ships for **Windows 10 and 11, 64-bit**. There is nothing else to install: the runtime is inside
the package.

- **Installer.** `SDEX Studio Setup <version>.exe` from the repository's releases page. Per-user by
  default, so it needs no administrator, and it lets you choose the folder.
- **Microsoft Store.** The same app as an MSIX package, for the machines where that is the way software
  arrives.
- **Uninstall** from Settings -> Apps, like any other Windows app. Your projects and keys stay where you
  put them.
- **Building the installer yourself:** `npm run electron:pack` on Windows, or let the Windows installer
  workflow build it on a runner and attach the `.exe` to the release.

## Get started

```bash
npm install
npm run dev            # http://127.0.0.1:3100
```

The product is the Windows desktop app, which is where folder linking and the source preview live. It
runs the same studio inside an Electron shell with access to your disk:

```bash
npm run electron:dev      # the desktop app, in development
npm run electron:pack     # a Windows installer, via electron-builder
```

The browser build is the development surface: same editor, no disk access, so linking a folder and the
source preview are off there.

## Keyboard

| Keys | What it does |
| --- | --- |
| Click, Shift-click, drag on empty canvas | Select one, many, or a marquee |
| Drag, arrow keys | Move the selection |
| Alt+Up / Alt+Down | Move the block within its parent |
| Cmd/Ctrl+Z, Cmd/Ctrl+Shift+Z | Undo, redo |
| Cmd/Ctrl+S | Save |
| Delete | Delete the selection, with an ask |

## Checks

```bash
npm run lint          # tsc --noEmit
npm test              # the unit suites in scripts/
npm run lint:eslint   # ESLint
```

npm is the package manager: `package-lock.json` is the only lockfile, and CI installs with `npm ci`.

Pull requests run the type check and the unit suites. Every feature ships with the checks that prove it,
including the ones only a real file on disk can prove.

## The map

- `docs/architecture.md` - the tree, the four flows, where the state lives, and the rules the codebase
  keeps.
- `docs/linked-folder.md` - binding a project to real files: ids, splicing, atomic writes, watching,
  undo.
- `docs/STARTER.md` - the brief for building a new family generator.
- `docs/DEPLOY-NOTES.md` - deployment notes, including the Biome baseline.
- `scripts/audit/` - the one-off audits, scans and patch scripts, kept out of the root.

## Built with

Next.js, React, TypeScript and Tailwind; an Electron shell packaged for Windows; and a small set of
focused libraries wherever a good one already exists - `@babel/parser` and `magic-string` for splicing edits into
real files, `write-file-atomic` for writes that cannot leave a half file behind, `chokidar` for watching
a folder.
