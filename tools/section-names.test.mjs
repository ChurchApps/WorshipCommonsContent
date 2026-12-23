// The section-heading rule, over the examples the site and the Api test too: node --test tools/section-names.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import * as fs from "node:fs";
import { draftForm, parseChordproStanzas, sectionLabelOf } from "./lib.mjs";
import { isSectionName, sectionKind } from "./section-names.mjs";

const EXAMPLES = JSON.parse(fs.readFileSync(new URL("../section-names.examples.json", import.meta.url), "utf8"));

for (const [language, headings] of Object.entries(EXAMPLES.headings)) {
  test(`${language} headings are labels of the right kind`, () => {
    for (const [line, kind] of Object.entries(headings)) {
      assert.ok(isSectionName(line), line);
      assert.ok(sectionLabelOf(line), line);
      assert.equal(sectionKind(line), kind, line);
    }
  });
}

test("a lyric that starts with or resembles a section name stays a lyric", () => {
  for (const [language, lines] of Object.entries(EXAMPLES.lyrics)) for (const line of lines) assert.ok(!isSectionName(line), `${language}: ${line}`);
  for (const line of ["Coro de ángeles cantó", "Strophen singen wir", "Coro celestial"]) assert.equal(sectionLabelOf(line), null, line);
});

test("a chart keeps its writer's labels, in the form and in its stanzas", () => {
  const chart = "Einleitung\n[Dm]\n\nStrophe 1\n[Dm]Von Propheten vorhergesagt\n\nRefrain 1\nEr konnte eine Million\n\nStrophe 2\nChor der Engel singt";
  assert.deepEqual(draftForm(chart).defaultOrder, ["Einleitung", "Strophe 1", "Refrain 1", "Strophe 2"]);
  assert.deepEqual(parseChordproStanzas(chart).map(s => s.label), ["Einleitung", "Strophe 1", "Refrain 1", "Strophe 2"]);
});

test("a long line that is not a heading is turned down at once", () => {
  const start = performance.now();
  for (const t of ["1", "x ", "1x", "coro ", "五", "- "]) isSectionName(t.repeat(200) + "!"), isSectionName(t.repeat(Math.floor(58 / t.length)) + "!");
  assert.ok(performance.now() - start < 1000);
});
