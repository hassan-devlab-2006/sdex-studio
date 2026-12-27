/**
 * The Gemini wire adapter, checked without a key or a network.
 *
 * What is asserted here is the part that cannot be seen from the pane: the shape of the request. A
 * schema keyword Gemini does not know, an empty `required`, a call with no matching function response
 * or two turns of the same role in a row all come back as one 400 for every turn of the run, which
 * reads to the person as the provider refusing to work at all.
 */

import assert from "node:assert/strict";
import { geminiContents, geminiSchema, geminiTools, type GeminiTurn } from "../src/lib/agent/gemini";
import { READ_TOOLS } from "../src/lib/agent/tools";
import { WRITE_TOOLS } from "../src/lib/agent/writeTools";

let passed = 0;
const t = (name: string, fn: () => void) => {
  fn();
  passed += 1;
  console.log("ok  ", name);
};

const asObject = (value: unknown) => value as Record<string, unknown>;
const propertiesOf = (value: unknown) => asObject(asObject(value).properties);

t("a schema keeps only what Gemini knows", () => {
  const mapped = geminiSchema({
    type: "object",
    $schema: "http://json-schema.org/draft-07/schema#",
    additionalProperties: false,
    properties: { query: { type: "string", description: "what to look for" } },
    required: ["query"],
  });
  assert.deepEqual(mapped, {
    type: "object",
    properties: { query: { description: "what to look for", type: "string" } },
    required: ["query"],
  });
  assert.ok(!JSON.stringify(mapped).includes("additionalProperties"));
  assert.ok(!JSON.stringify(mapped).includes("$schema"));
});

t("an empty required list is dropped, not sent", () => {
  const mapped = asObject(geminiSchema({ type: "object", properties: {}, required: [] }));
  assert.deepEqual(mapped.properties, {});
  assert.ok(!("required" in mapped));
});

t("a required name that no longer exists is dropped", () => {
  const mapped = asObject(geminiSchema({ type: "object", properties: { a: { type: "string" } }, required: ["a", "gone"] }));
  assert.deepEqual(mapped.required, ["a"]);
});

t("a free-form object still carries properties", () => {
  const mapped = asObject(geminiSchema({ type: "object" }));
  assert.equal(mapped.type, "object");
  assert.deepEqual(mapped.properties, {});
});

t("nested arrays of objects survive", () => {
  const mapped = asObject(
    geminiSchema({
      type: "object",
      properties: {
        stats: { type: "array", items: { type: "object", properties: { value: { type: "string" }, label: { type: "string" } }, required: ["value", "label"] } },
        scope: { type: "string", enum: ["page", "project"] },
      },
      required: ["stats"],
    }),
  );
  const stats = asObject(propertiesOf(mapped).stats);
  assert.equal(stats.type, "array");
  const items = asObject(stats.items);
  assert.deepEqual(Object.keys(propertiesOf(items)).sort(), ["label", "value"]);
  assert.deepEqual(items.required, ["value", "label"]);
  assert.deepEqual(asObject(propertiesOf(mapped).scope).enum, ["page", "project"]);
});

t("no tools declared when there is nothing to call", () => {
  assert.equal(geminiTools([]), undefined);
});

t("every real tool maps to a declaration Gemini accepts", () => {
  const declarations = geminiTools([...READ_TOOLS, ...WRITE_TOOLS]) as { functionDeclarations: Record<string, unknown>[] }[];
  assert.equal(declarations.length, 1);
  const list = declarations[0]!.functionDeclarations;
  assert.equal(list.length, READ_TOOLS.length + WRITE_TOOLS.length);
  for (const declaration of list) {
    assert.equal(typeof declaration.name, "string");
    assert.equal(typeof declaration.description, "string");
    assert.equal(asObject(declaration.parameters).type, "object");
    assert.ok(asObject(declaration.parameters).properties, `${String(declaration.name)} has no properties`);
    const serialized = JSON.stringify(declaration);
    for (const forbidden of ["additionalProperties", "$schema", "$ref", "oneOf", "allOf"]) {
      assert.ok(!serialized.includes(forbidden), `${String(declaration.name)} carries ${forbidden}`);
    }
  }
});

t("a conversation becomes user and model turns that alternate", () => {
  const turns: GeminiTurn[] = [
    { role: "user", text: "make the hero shorter" },
    { role: "assistant", text: "I will edit the hero.", toolCalls: [{ id: "edit_content-1", name: "edit_content", arguments: '{"node_id":"n1","text":"Hi"}' }] },
    { role: "tool", toolCallId: "edit_content-1", text: '{"changed":"n1"}' },
    { role: "user", text: "and the button" },
  ];
  const contents = geminiContents(turns);
  assert.deepEqual(
    contents.map((c) => c.role),
    ["user", "model", "user"],
  );
  const model = contents[1]!.parts;
  assert.deepEqual(model[0], { text: "I will edit the hero." });
  assert.deepEqual(model[1], { functionCall: { name: "edit_content", args: { node_id: "n1", text: "Hi" } } });
  // The tool answer rides on the user turn that follows it, named after the call it answers.
  const answer = asObject(contents[2]!.parts[0]);
  assert.deepEqual(answer.functionResponse, { name: "edit_content", response: { changed: "n1" } });
});

t("two answers in a row merge into one user turn", () => {
  const turns: GeminiTurn[] = [
    { role: "user", text: "build it" },
    { role: "assistant", text: "", toolCalls: [
      { id: "add_section-1", name: "add_section", arguments: '{"preset":"sec-hero"}' },
      { id: "add_section-2", name: "add_section", arguments: '{"preset":"sec-footer"}' },
    ] },
    { role: "tool", toolCallId: "add_section-1", text: '{"id":"n1"}' },
    { role: "tool", toolCallId: "add_section-2", text: '{"id":"n2"}' },
  ];
  const contents = geminiContents(turns);
  assert.deepEqual(contents.map((c) => c.role), ["user", "model", "user"]);
  assert.equal(contents[2]!.parts.length, 2);
  assert.equal(asObject(asObject(contents[2]!.parts[1]).functionResponse).name, "add_section");
});

t("an empty assistant turn sends no empty text part", () => {
  const contents = geminiContents([
    { role: "user", text: "go" },
    { role: "assistant", text: "", toolCalls: [{ id: "show_page-1", name: "show_page", arguments: "{}" }] },
  ]);
  assert.equal(contents[1]!.parts.length, 1);
  assert.ok("functionCall" in asObject(contents[1]!.parts[0]));
});

t("an answer that is not an object is wrapped, never sent bare", () => {
  const contents = geminiContents([
    { role: "user", text: "go" },
    { role: "assistant", text: "", toolCalls: [{ id: "x-1", name: "x", arguments: "" }] },
    { role: "tool", toolCallId: "x-1", text: "not json at all" },
  ]);
  assert.deepEqual(asObject(asObject(contents[1]!.parts[0]).functionCall).args, {});
  assert.deepEqual(asObject(asObject(contents[2]!.parts[0]).functionResponse).response, { result: "not json at all" });
});

t("an answer whose id names no call still gets a name", () => {
  const contents = geminiContents([
    { role: "user", text: "go" },
    { role: "tool", toolCallId: "inspect_page-1726", text: '{"ok":true}' },
  ]);
  // The answer lands on the user turn above it, so the two never sit apart as separate user turns.
  assert.equal(contents.length, 1);
  assert.equal(contents[0]!.parts.length, 2);
  assert.deepEqual(asObject(asObject(contents[0]!.parts[1]).functionResponse).name, "inspect_page");
});

console.log(`\n${passed} checks passed`);
