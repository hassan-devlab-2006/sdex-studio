# SDEX Studio

A desktop app for building web pages by hand or with an agent, then exporting real code.

One document, one tree. The page you see, the layers panel, the properties inspector and the exported
React files are all views of the same AST, so a change made by a click, a keystroke or an agent is the
same change, with one undo step and one commit.

## What is in it

- **Canvas editor.** Click to select, drag to move, resize from the handles, Alt+Up/Down to reorder
  from the keyboard. Multi-select with shift or a marquee.
- **An agent that edits the tree.** Connect a model you own - Gemini, Agnes, or any
  OpenAI-compatible endpoint (Ollama and LM Studio included) - and ask for a change in words. The
  agent reads the document with tools, writes through the same commit path as a button press, and
  lights the block it is touching while it works.
- **Export.** Real React, TypeScript and Tailwind files, or a runnable Next.js project.

## Run it

```bash
npm install
npm run dev          # http://127.0.0.1:3100
```

The desktop shell:

```bash
npm run electron:dev
npm run electron:pack   # a Windows installer, via electron-builder
```

## Checks

```bash
npm run lint         # tsc --noEmit
npm test             # the unit suites in scripts/
npm run lint:eslint  # ESLint, after `npm install`
```

## Connecting a model

Open the agent pane, paste a key from Google AI Studio or Agnes, or choose **Connect Ollama, LM
Studio or another endpoint** and give a base URL (`http://localhost:11434/v1`) and a model name. The
key is kept on the server for the session and never reaches the page. The **Eyes** switch lets the
agent see a picture of the window as well as the tree; it is off by default because a frame is re-sent
on every turn of a run.

## Layout

```
src/app/          routes and the page shell
src/components/   the editor, the canvas, the agent pane
src/lib/ast/      the tree, the operations on it, presets
src/lib/agent/    providers, tools, the run loop, the wire adapters
src/lib/codegen/  export: the tree becomes files
src/server/       the API the app talks to
electron/         the desktop shell
scripts/          tests, build helpers; scripts/probes/ holds one-off investigations
```

## Measurements

`npx tsx scripts/perf-phase1.mts` and `npx tsx scripts/perf-phase2.mts` print what an edit costs and
what a captured frame weighs. They are the numbers the performance work was decided on.

## License

MIT. See LICENSE.
