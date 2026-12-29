# Changelog

## 0.1.0

The first version that can open a real project and edit it without taking it over.

### Added

- **A linked folder.** Bind a project to a folder of real files. The canvas reads them, every element
  carries an id that resolves to one file and one node, and an edit rewrites that one span - the rest of
  the file comes back byte for byte. Writes are atomic, the previous version is kept beside the file,
  the folder is watched, and undo puts the earlier text back through the same path.
- **A source preview** that runs the project's own code, with click-to-edit writing back to the file.
- **An agent that edits the document**, not a screenshot: it reads the page outline, node detail and a
  search across the tree, then edits text, styles, layout, components and pages. Deletes ask first.
- **A ghost cursor, a step list and an activity drawer** so a run can be followed with the eyes.
- **Your own model**: Gemini, Agnes, Anthropic or any OpenAI-compatible endpoint, with the key in a
  header and the request made by the desktop app itself.
- **Eyes with the price beside the switch**: a compact structural read of the canvas, and a diff between
  two looks.
- **Design and code in both directions**: import a folder, a repository or a template; export React,
  TypeScript and Tailwind, or a runnable Next.js project.
- **A parts library, templates and brands**, two seeded sites on first run, style isolation between
  projects, design tokens and right-to-left layouts.

### Changed

- Undo of a linked edit is a write, and refuses rather than overwriting a newer file on disk.
- A hosted preview of a linked project says it is read-only and why, instead of failing a click later.
- Binding a folder never writes ids into the repository; they live in memory and in the preview.
- The repository root holds the project and nothing else: the one-off audits and patch scripts moved to
  `scripts/audit/`.
- One package manager: npm, with `package-lock.json` as the only lockfile.

### Fixed

- A linked edit reflowed the opening tag it touched and left the rest of the file reformatted; it now
  splices the span and leaves every other byte alone.
- A text edit on an element whose child was an expression reported success and wrote nothing.
- A folder whose entry file has nothing to draw is refused in words a person can act on, naming the file
  it opened and what to do next.
