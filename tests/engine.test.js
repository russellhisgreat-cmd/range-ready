import test from "node:test";
import assert from "node:assert/strict";
import { seedItems, LOOKS } from "../data.js";
import { buildOutfit, DEFAULT_SETTINGS, eligible, itemType, validateAIOutfit } from "../engine.js";
import { createBackup, normalizeItem, normalizeSettings, validateBackup } from "../storage.js";

const settings = changes => ({ ...DEFAULT_SETTINGS, locks: {}, ...changes });
const rule = (kind, itemIds, text = "A preference") => ({ id: kind, kind, itemIds, text, createdAt: "2026-01-01T00:00:00.000Z" });

test("weather rules hold across every look and temperature boundary", () => {
  for (const weather of [-20, 25, 40, 54, 55, 59, 60, 74, 75, 95]) {
    for (const look of LOOKS) {
      const result = buildOutfit(seedItems, settings({ weather, look: look.id }));
      for (const { item } of result.entries) if (item) assert.ok(eligible(item, weather));
      const hat = result.entries.find(entry => entry.category === "hat").item;
      if (weather < 60 && hat) assert.notEqual(itemType(hat), "straw");
      const shirt = result.entries.find(entry => entry.category === "shirt").item;
      if (weather < 55 && shirt) assert.notEqual(itemType(shirt), "short");
      const layer = result.entries.find(entry => entry.category === "layer");
      if (weather <= 40) {
        assert.ok(layer.item);
        assert.equal(itemType(layer.item), "jacket");
        assert.ok(layer.item.warmth >= 2);
      }
      if (weather >= 75) assert.ok(layer.optional && !layer.item);
    }
  }
});

test("locks never bypass cold-weather or rejection rules", () => {
  const result = buildOutfit(seedItems, settings({ weather: 40, locks: { hat: "hat-straw-patches" } }));
  assert.notEqual(result.entries[0].item?.id, "hat-straw-patches");
  assert.ok(result.warnings.some(warning => warning.includes("selection")));
  const cold = buildOutfit(seedItems, settings({ weather: 40, useLayer: false }));
  assert.ok(cold.entries.find(entry => entry.category === "layer").item);
  const rejected = buildOutfit(seedItems, settings({ locks: { boots: "boots-beck" } }),
    [rule("avoid-item", ["boots-beck"])]);
  assert.notEqual(rejected.entries.find(entry => entry.category === "boots").item?.id, "boots-beck");
});

test("no suitable cold-weather piece leaves a gap instead of substituting a vest", () => {
  const items = seedItems.filter(item => item.category !== "layer" || itemType(item) === "vest");
  const result = buildOutfit(items, settings({ weather: 40 }));
  assert.equal(result.entries.find(entry => entry.category === "layer").item, null);
  assert.ok(result.warnings.some(warning => warning.includes("No suitable")));
});

test("saved pairing rejections override explicitly locked pairs", () => {
  const result = buildOutfit(seedItems, settings({ locks: { boots: "boots-beck", belt: "belt-nfr" } }),
    [rule("avoid-pair", ["boots-beck", "belt-nfr"])]);
  const ids = result.entries.map(entry => entry.item?.id);
  assert.ok(!(ids.includes("boots-beck") && ids.includes("belt-nfr")));
});

test("supported text memory is applied and results are deterministic", () => {
  const config = settings({ weather: 80 });
  const rules = [rule("note", [], "Never wear straw. I prefer simpler details.")];
  const first = buildOutfit(seedItems, config, rules);
  assert.notEqual(itemType(first.entries[0].item), "straw");
  assert.deepEqual(first, buildOutfit(seedItems, config, rules));
});

test("warmer and cleaner commands influence selections", () => {
  const warmer = buildOutfit(seedItems, settings({ weather: 40, notes: "make this warmer" }));
  assert.equal(warmer.entries.find(entry => entry.category === "layer").item.warmth, 3);
  const cleaner = buildOutfit(seedItems, settings({ notes: "cleaner boots", look: "night" }));
  assert.equal(cleaner.entries.find(entry => entry.category === "boots").item.id, "boots-beck");
  const alreadyClean = buildOutfit(seedItems, settings({ notes: "swap the boots for something cleaner", look: "night" }),
    [], { boots: "boots-beck" });
  assert.equal(alreadyClean.entries.find(entry => entry.category === "boots").item.id, "boots-beck");
});

test("AI selections must exist, match category, weather, toggles, locks and memory", () => {
  assert.throws(() => validateAIOutfit({ hat: "hat-straw-patches" }, seedItems, settings({ weather: 40 }), []));
  assert.throws(() => validateAIOutfit({ boots: "shirt-ely" }, seedItems, settings(), []));
  assert.throws(() => validateAIOutfit({ hat: "made-up" }, seedItems, settings(), []));
  assert.throws(() => validateAIOutfit({ hat: "hat-rk-black" }, seedItems, settings({ wearHat: false }), []));
  assert.throws(() => validateAIOutfit({ boots: "boots-beck" }, seedItems,
    settings({ locks: { boots: "boots-allens" } }), []));
  assert.throws(() => validateAIOutfit({ boots: "boots-beck" }, seedItems, settings(), [rule("avoid-item", ["boots-beck"])]));
  const valid = validateAIOutfit({ boots: "boots-beck" }, seedItems, settings({ look: "night" }), []);
  assert.equal(valid.entries.find(entry => entry.category === "boots").item.id, "boots-beck");
});

test("backups round trip photos, rules and preferences and accept legacy closets", () => {
  const photo = "data:image/png;base64,AAAA";
  const items = seedItems.map((item, index) => normalizeItem({ ...item, photo: index ? "" : photo }));
  const rules = [rule("avoid-pair", ["boots-beck", "belt-nfr"])];
  const input = { items, rules, settings: settings({ weather: 40, notes: "keep it simple" }) };
  const exported = createBackup(input);
  assert.deepEqual(validateBackup(JSON.parse(JSON.stringify(exported))), input);
  const legacy = validateBackup({ items: seedItems, settings: { palette: 2, weather: 40 } });
  assert.equal(legacy.items.length, 30);
  assert.equal(legacy.settings.palette, 2);
  assert.deepEqual(legacy.rules, []);
});

test("invalid backups are rejected before touching storage", () => {
  for (const invalid of [
    { items: [...seedItems, seedItems[0]] },
    { items: [{ ...seedItems[0], category: "script" }] },
    { items: [{ ...seedItems[0], photo: "javascript:alert(1)" }] },
    { items: seedItems, settings: { weather: "40" } },
    { items: seedItems, settings: { palette: 1.5 } },
    { items: seedItems, rules: {} },
    { items: seedItems, rules: [rule("avoid-item", ["missing"])] },
    { app: "range-ready", version: 99, items: seedItems },
    { items: [{ ...seedItems[0], minTemp: 70, maxTemp: 40 }] }
  ]) assert.throws(() => validateBackup(invalid));
  for (const endpoint of ["http://example.com", "https://key@example.com", "https://example.com?key=secret"]) {
    assert.throws(() => normalizeSettings({ endpoint }));
  }
});
