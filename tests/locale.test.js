import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import en from "../src/en.json" with { type: "json" };
import { tr } from "../src/i18n.js";
import { fieldNames } from "../src/routes.js";
import { caption, tipNames } from "../src/panels.js";
import { create, fleet } from "../src/flight.js";
import { regional } from "../src/fields.js";
const Han = /[\u4e00-\u9fff]/;
test("All user-facing source strings have an English entry", () => {
  for (const file of readdirSync("src").filter((f) => f.endsWith(".js"))) {
    const code = readFileSync("src/" + file, "utf8");
    for (const [, key] of code.matchAll(/"([^"\n]*[\u4e00-\u9fff][^"\n]*)"/g)) {
      assert.ok(
        Object.hasOwn(en, key),
        file + " has no translation for " + key,
      );
    }
  }
  for (const [key, text] of Object.entries(en)) {
    assert.ok(text.trim().length && !Han.test(text), key);
  }
});
test("Airport names and cockpit tooltips follow the active locale", () => {
  const f = create(fleet[0], regional[0].r);
  const initial = globalThis.document;
  try {
    globalThis.document = { documentElement: { lang: "en" } };
    assert.equal(Object.keys(fieldNames).length, 23);
    for (const airport of Object.values(fieldNames))
      assert.doesNotMatch(tr(airport), Han);
    for (const id of Object.keys(tipNames))
      assert.doesNotMatch(caption(f, id), Han);
    assert.match(caption(f, "wiper"), /Wipers/);
    globalThis.document.documentElement.lang = "zh-CN";
    assert.match(caption(f, "wiper"), /雨刷/);
  } finally {
    if (initial === undefined) delete globalThis.document;
    else globalThis.document = initial;
  }
});
