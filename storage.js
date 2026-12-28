import { ACCENTS, CATEGORY_NAMES, COLOR_HEX, LOOKS, PALETTES } from "./data.js";
import { DEFAULT_SETTINGS } from "./engine.js";

export const LEGACY_KEY = "range-ready-closet-v1";
export const MAX_BACKUP_BYTES = 100 * 1024 * 1024;
const PHOTO = /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/;
const TYPES = ["auto", "felt", "straw", "cap", "long", "short", "jacket", "vest"];

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function text(value, max, label, allowEmpty = false) {
  assert(typeof value === "string" && value.length <= max && (allowEmpty || value.trim()), `Invalid ${label}.`);
  return value.trim();
}

function number(value, min, max, label) {
  assert(typeof value === "number" && Number.isFinite(value) && value >= min && value <= max, `Invalid ${label}.`);
  return value;
}

export function normalizeSettings(input = {}) {
  assert(input && typeof input === "object" && !Array.isArray(input), "Invalid preferences.");
  const result = { ...DEFAULT_SETTINGS, locks: {} };
  if (input.look !== undefined) {
    assert(LOOKS.some(look => look.id === input.look), "Invalid look.");
    result.look = input.look;
  }
  for (const [key, min, max] of [["palette", 0, PALETTES.length - 1], ["weather", -50, 130], ["polish", 0, 100]]) {
    if (input[key] !== undefined) result[key] = number(input[key], min, max, key);
  }
  assert(Number.isInteger(result.palette), "Palette must be a whole number.");
  if (input.accent !== undefined) {
    assert(Object.hasOwn(ACCENTS, input.accent), "Invalid accent.");
    result.accent = input.accent;
  }
  for (const key of ["wearHat", "useLayer", "aiConsent"]) {
    if (input[key] !== undefined) {
      assert(typeof input[key] === "boolean", `Invalid ${key}.`);
      result[key] = input[key];
    }
  }
  for (const [key, max] of [["notes", 2000], ["endpoint", 2048]]) {
    if (input[key] !== undefined) result[key] = text(input[key], max, key, true);
  }
  if (result.endpoint) {
    const url = new URL(result.endpoint);
    assert(url.protocol === "https:" && !url.username && !url.password && !url.search && !url.hash,
      "Use an HTTPS proxy URL without credentials, query parameters, or a fragment.");
  }
  if (input.locks !== undefined) {
    assert(input.locks && typeof input.locks === "object" && !Array.isArray(input.locks), "Invalid category selections.");
    for (const [category, id] of Object.entries(input.locks)) {
      assert(Object.hasOwn(CATEGORY_NAMES, category), "Unknown category selection.");
      if (id) result.locks[category] = text(id, 120, "selected item ID");
    }
  }
  return result;
}

export function normalizeItem(input) {
  assert(input && typeof input === "object" && !Array.isArray(input), "Invalid closet piece.");
  assert(Object.hasOwn(CATEGORY_NAMES, input.category), "Unknown piece category.");
  assert(Object.hasOwn(COLOR_HEX, input.color), "Unknown main color.");
  const item = {
    id: text(input.id, 120, "piece ID"),
    name: text(input.name, 240, "piece name"),
    category: input.category,
    color: input.color,
    accent: input.accent ?? "none",
    warmth: number(input.warmth ?? 0, 0, 3, "warmth"),
    type: input.type ?? "auto",
    minTemp: input.minTemp ?? null,
    maxTemp: input.maxTemp ?? null,
    tags: [],
    photo: input.photo || ""
  };
  assert(item.accent === "none" || Object.hasOwn(ACCENTS, item.accent), "Unknown accent.");
  assert(TYPES.includes(item.type), "Unknown piece construction.");
  assert(Number.isInteger(item.warmth), "Warmth must be a whole number.");
  for (const key of ["minTemp", "maxTemp"]) if (item[key] !== null) number(item[key], -50, 130, key);
  assert(item.minTemp === null || item.maxTemp === null || item.minTemp <= item.maxTemp,
    "Minimum temperature must not exceed maximum.");
  assert(Array.isArray(input.tags || []) && (input.tags || []).length <= 50, "Invalid style tags.");
  item.tags = (input.tags || []).map(tag => text(tag, 80, "style tag").toLowerCase());
  assert(typeof item.photo === "string" && item.photo.length <= 6 * 1024 * 1024 &&
    (!item.photo || PHOTO.test(item.photo)), "Photo must be a JPEG, PNG, or WebP data URL under 6 MB.");
  return item;
}

export function normalizeRule(input) {
  assert(input && typeof input === "object" && !Array.isArray(input), "Invalid style rule.");
  assert(["note", "avoid-item", "avoid-pair"].includes(input.kind), "Unknown style rule kind.");
  const rule = {
    id: text(input.id, 120, "rule ID"),
    kind: input.kind,
    text: text(input.text, 2000, "rule"),
    createdAt: text(input.createdAt, 64, "rule date"),
    itemIds: []
  };
  assert(!Number.isNaN(Date.parse(rule.createdAt)), "Invalid rule date.");
  if (rule.kind !== "note") {
    assert(Array.isArray(input.itemIds) && input.itemIds.length === (rule.kind === "avoid-pair" ? 2 : 1),
      "Invalid rule item references.");
    rule.itemIds = input.itemIds.map(id => text(id, 120, "rule item ID"));
    assert(new Set(rule.itemIds).size === rule.itemIds.length, "A pairing needs two different pieces.");
  }
  return rule;
}

export function validateBackup(input) {
  assert(input && typeof input === "object" && !Array.isArray(input), "Backup must be a JSON object.");
  if (input.app !== undefined) assert(input.app === "range-ready" && input.version === 1, "Unsupported backup format.");
  assert(Array.isArray(input.items) && input.items.length <= 2000, "Backup must contain at most 2,000 closet pieces.");
  const items = input.items.map(normalizeItem);
  assert(new Set(items.map(item => item.id)).size === items.length, "Backup contains duplicate piece IDs.");
  assert(Array.isArray(input.rules ?? []), "Style rules must be a list.");
  const rules = (input.rules ?? []).map(normalizeRule);
  assert(rules.length <= 2000 && new Set(rules.map(rule => rule.id)).size === rules.length, "Invalid or duplicate style rules.");
  const settings = normalizeSettings(input.settings);
  const ids = new Set(items.map(item => item.id));
  for (const [category, id] of Object.entries(settings.locks)) {
    assert(ids.has(id) && items.some(item => item.id === id && item.category === category), "Selected item is missing or in the wrong category.");
  }
  for (const rule of rules) assert(rule.itemIds.every(id => ids.has(id)), "Style rule refers to a missing piece.");
  return { items, settings, rules };
}

export function createBackup(snapshot) {
  return { app: "range-ready", version: 1, exportedAt: new Date().toISOString(), ...validateBackup(snapshot) };
}

function request(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function completion(transaction) {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = resolve;
    transaction.onabort = () => reject(transaction.error || new Error("Storage transaction was aborted."));
    transaction.onerror = () => reject(transaction.error || new Error("Storage transaction failed."));
  });
}

export async function openCloset() {
  const opening = indexedDB.open("range-ready", 1);
  opening.onupgradeneeded = () => {
    for (const name of ["items", "rules", "meta"]) opening.result.createObjectStore(name, { keyPath: "id" });
  };
  const db = await request(opening);
  db.onversionchange = () => db.close();
  return {
    async load() {
      const tx = db.transaction(["items", "rules", "meta"], "readonly");
      const done = completion(tx);
      const [items, rules, meta] = await Promise.all([
        request(tx.objectStore("items").getAll()),
        request(tx.objectStore("rules").getAll()),
        request(tx.objectStore("meta").get("settings"))
      ]);
      await done;
      return meta ? validateBackup({ items, rules, settings: meta.value }) : null;
    },
    async save(snapshot) {
      const clean = validateBackup(snapshot);
      const tx = db.transaction(["items", "rules", "meta"], "readwrite");
      const done = completion(tx);
      for (const name of ["items", "rules"]) {
        const store = tx.objectStore(name);
        store.clear();
        for (const entry of clean[name]) store.put(entry);
      }
      tx.objectStore("meta").put({ id: "settings", value: clean.settings });
      await done;
      return clean;
    },
    close() { db.close(); }
  };
}

export async function compressImage(file) {
  if (!file) return "";
  if (!file.type.startsWith("image/")) throw new Error("Choose an image file.");
  if (file.size > 40 * 1024 * 1024) throw new Error("Choose a photo smaller than 40 MB.");
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const scale = Math.min(1, 1200 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("This browser could not prepare the photo.");
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.76);
  } catch (error) {
    throw new Error(`Could not process this photo. Try a JPEG/PNG export if HEIC is unsupported. ${error.message}`);
  } finally {
    URL.revokeObjectURL(url);
  }
}
