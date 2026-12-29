// The shell's half of a linked folder: read the sources, write one file atomically.
//
// Same rule as the app's own writer - bytes to a temporary file beside the target, flushed, then
// renamed, with the previous content kept - written here because the main process cannot import the
// app's TypeScript. Both are kept small so they can be read against each other.

const fs = require("node:fs/promises");
const path = require("node:path");

const EXTENSIONS = [".tsx", ".jsx", ".ts", ".js", ".css", ".html"];
const LIMITS = { maxFiles: 200, maxFileBytes: 512 * 1024, maxTotalBytes: 8 * 1024 * 1024, maxDepth: 8 };
const IGNORED = new Set(["node_modules", ".git", ".next", "dist", "build", "out", ".turbo", "coverage"]);

async function readLinkedFolder(root) {
  const files = [];
  const skipped = [];
  let total = 0;

  const walk = async (dir, depth) => {
    if (depth > LIMITS.maxDepth) return;
    let entries;
    try {
      entries = await fs.readdir(dir, { withFileTypes: true });
    } catch (error) {
      skipped.push({ path: dir, reason: error.message });
      return;
    }
    for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
      const full = path.join(dir, entry.name);
      const relative = path.relative(root, full).split(path.sep).join("/");
      if (entry.isDirectory()) {
        if (IGNORED.has(entry.name) || entry.name.startsWith(".")) continue;
        await walk(full, depth + 1);
        continue;
      }
      if (!entry.isFile()) continue;
      if (!EXTENSIONS.some((extension) => entry.name.toLowerCase().endsWith(extension))) continue;
      if (files.length >= LIMITS.maxFiles) {
        skipped.push({ path: relative, reason: "too many files" });
        continue;
      }
      try {
        const stat = await fs.stat(full);
        if (stat.size > LIMITS.maxFileBytes || total + stat.size > LIMITS.maxTotalBytes) {
          skipped.push({ path: relative, reason: "too large" });
          continue;
        }
        total += stat.size;
        files.push({ path: relative, text: await fs.readFile(full, "utf8") });
      } catch (error) {
        skipped.push({ path: relative, reason: error.message });
      }
    }
  };

  await walk(root, 0);
  return { files, skipped };
}

async function writeAtomic(target, content) {
  const dir = path.dirname(target);
  await fs.mkdir(dir, { recursive: true });
  const temporary = path.join(dir, `.${path.basename(target)}.${process.pid}.${Date.now()}.tmp`);
  const handle = await fs.open(temporary, "w");
  try {
    await handle.writeFile(content, "utf8");
    await handle.sync();
  } finally {
    await handle.close();
  }
  try {
    await fs.copyFile(target, `${target}.bak`);
  } catch {
    /* nothing to keep */
  }
  await fs.rename(temporary, target);
  return { ok: true };
}

module.exports = { readLinkedFolder, writeAtomic };
