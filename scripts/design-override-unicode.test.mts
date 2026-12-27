import assert from "node:assert/strict";
import { mergeDesignText } from "../src/lib/codegen/design-override-text";

// 1. Plain Arabic/Unicode JSX text merges cleanly without forcing false conflicts.
const arabicSource = `// تعليق المستخدم\nconst Page = () => (<p data-forge-id="ar1">مرحبا بك</p>);\n`;
const arabicMerged = mergeDesignText(arabicSource, "ar1", "مرحبا بك", "أهلا في SDEX Studio");
assert.equal(
  arabicMerged,
  `// تعليق المستخدم\nconst Page = () => (<p data-forge-id="ar1">أهلا في SDEX Studio</p>);\n`,
);

// 2. Formatted multi-line JSX preserves surrounding indentation and newlines.
const multilineSource = `const Page = () => (\n  <p data-forge-id="ml1">\n    Old heading\n  </p>\n);\n`;
const multilineMerged = mergeDesignText(multilineSource, "ml1", "Old heading", "New heading");
assert.equal(
  multilineMerged,
  `const Page = () => (\n  <p data-forge-id="ml1">\n    New heading\n  </p>\n);\n`,
);

// 3. Special JSX characters still escape safely into string literal expressions.
const specialMerged = mergeDesignText(
  `<p data-forge-id="sp1">Old</p>`,
  "sp1",
  "Old",
  "Price {10}",
);
assert.equal(specialMerged, `<p data-forge-id="sp1">{"Price {10}"}</p>`);

// 4. Existing expression literal behavior stays intact.
const exprMerged = mergeDesignText(
  `<p data-forge-id="ex1">{"Old {copy}"}</p>`,
  "ex1",
  "Old {copy}",
  "New title",
);
assert.equal(exprMerged, `<p data-forge-id="ex1">New title</p>`);

console.log("PASS design-override-text Unicode & multiline merge regression tests");
