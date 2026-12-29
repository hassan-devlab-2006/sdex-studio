# SDEX Studio

**Build a web page by hand or with an agent, and leave with real code.**

SDEX Studio is a desktop design studio for people who ship. You draw on a real canvas, or you ask an
agent in words, and either way the result is a React and TypeScript project you can run, read and own -
not a picture of one.

---

## One document, many views

Everything in the studio is a view of the same document: the canvas, the layers tree, the properties
inspector, the code panel and the exported files. A change made by a click, a keystroke, an agent or a
file on disk is the same change, with one undo step and one history.

That is why the pieces stay in agreement. There is no "design version" and "code version" to reconcile.

## What you can do

### Design on a canvas

- **Direct manipulation.** Click to select, drag to move, resize from the handles, reorder with
  Alt+Up/Down. Shift-click or marquee to select many blocks at once.
- **A real layer tree.** Pages, sections and elements, nested the way they are on screen. Rename,
  duplicate, delete, hide.
- **An inspector that matches the block.** Layout, spacing, typography, colour, borders, effects - the
  properties the selected thing actually has, not a wall of everything.
- **A parts library.** Thousands of ready-made sections, headings, cards, heroes, navigation, pricing
  and footer blocks you can drop in and edit.
- **Templates and brands.** Start from a finished page, or from a brand's own palette and type.
- **Two sites on first run**, so the first gesture - dragging a section from one site into another -
  is available immediately.

### Edit with an agent

- **Your own model.** Gemini, Agnes, or any OpenAI-compatible endpoint, including Ollama and LM Studio
  running on your own machine.
- **The agent edits the document, not a screenshot.** It reads the tree with tools, writes through the
  same commit path a button press uses, and every change it makes is one undo step.
- **You can watch it work.** A ghost cursor lights the block it is touching, a step list shows what it
  is doing, and an activity drawer keeps the whole run.
- **Approval where it matters.** Anything that deletes asks first.
- **Eyes on, with the cost beside it.** The agent can look at the rendered page; the price of that look
  is written next to the switch rather than discovered on a bill.
- **One tool registry** behind both the app and MCP, so what the agent can do here is what it can do
  anywhere.

### Move between design and code

- **Import what you already have.** A folder, a repository, or a template file you downloaded. The
  project becomes blocks you can edit.
- **Two directions, one document.** Change the design and the code follows; change the code and the
  canvas follows. Where both have text, your text is kept over the generated text.
- **Export real files.** React, TypeScript and Tailwind, or a runnable Next.js project, as a folder or
  a zip.
- **A code panel beside the canvas**, with the source for what you have selected.

### Link a project to a folder of real files

This is the part that makes the studio usable on a codebase you already care about.

- **Bind a folder** and the canvas reads its own files. Nothing is copied, nothing is generated into it.
- **Click an element, get its source.** Every element carries an id that resolves to one file and one
  node, so a click on the canvas is a click on that exact line.
- **Edits are spliced, not regenerated.** A text or style change replaces that one span and leaves every
  other byte of your file alone - your indentation, your quote style, your comments, your formatting.
- **Writes are atomic**, with the previous version kept beside the file. Nothing is written through a
  symlink, and nothing is written outside the folder you linked.
- **Undo is a write too.** Undo and redo put the earlier or later text back through the same path, and
  if the file changed on disk since, the undo is refused rather than overwriting your newer work.
- **The folder is watched.** Change a file in your own editor and the canvas re-reads it.
- **Your repository stays clean.** The ids live in memory and in the preview, never in your git diff,
  and every export path strips them.

### Run the real thing

- **A source preview** that runs your project's own code, separate from the design canvas, so you can
  see the app as it actually behaves.
- **Click to edit in the preview**: pick an element, change its text, write it back to the file.
- **A desktop shell** that owns the disk: a native folder picker, the file reads and writes, the folder
  watch, and a packaged installer.

### Keep it yours

- **Local first.** The studio runs on your machine, against your files, with your key.
- **Your key stays yours.** It is stored on the machine, sent in a header, and never placed in a URL.
- **No account required** to design, edit or export.

## Get started

```bash
npm install
npm run dev            # http://127.0.0.1:3100
```

The desktop shell, which is where folder linking and the source preview live:

```bash
npm run electron:dev
npm run electron:pack     # a Windows installer, via electron-builder
```

## Keyboard

| Keys | What it does |
| --- | --- |
| Click, Shift-click, drag on empty canvas | Select one, many, or a marquee |
| Drag, arrow keys | Move the selection |
| Alt+Up / Alt+Down | Move the block in its parent |
| Cmd/Ctrl+Z, Cmd/Ctrl+Shift+Z | Undo, redo |
| Cmd/Ctrl+S | Save |
| Delete | Delete the selection, with an ask |

## Checks

```bash
npm run lint          # tsc --noEmit
npm test              # the unit suites in scripts/
npm run lint:eslint   # ESLint
```

Pull requests run the type check and the unit suites. Every feature ships with the checks that prove it,
including the ones that only a real file on disk can prove.

## How the code is arranged

`docs/architecture.md` is the map: the tree, the four flows (a design edit, someone else's code, an agent
turn, a linked folder), where the state lives, and the rules the codebase keeps.

`docs/linked-folder.md` is the deep dive on binding a project to real files.

## Built with

Next.js, React, TypeScript and Tailwind, an Electron shell for the desktop, and a small set of focused
libraries where a good one already exists: `@babel/parser` and `magic-string` for splicing edits into
real files, `write-file-atomic` for writes that cannot leave a half file, `chokidar` for watching a
folder.
