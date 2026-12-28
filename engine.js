import { ACCENTS, CATEGORY_NAMES, LOOKS, PALETTES } from "./data.js";

export const DEFAULT_SETTINGS = {
  look: "everyday", palette: 1, accent: "cream", weather: 55, polish: 40,
  notes: "", wearHat: true, useLayer: true, locks: {}, endpoint: "", aiConsent: false
};

export function itemType(item) {
  if (item.type && item.type !== "auto") return item.type;
  const text = `${item.name} ${(item.tags || []).join(" ")}`.toLowerCase();
  if (item.category === "hat") return /straw/.test(text) ? "straw" : /cap|trucker/.test(text) ? "cap" : "felt";
  if (item.category === "shirt") return /short.sleeve|summer/.test(text) ? "short" : "long";
  if (item.category === "layer") return /vest/.test(text) ? "vest" : "jacket";
  return "auto";
}

export function temperatureLimits(item) {
  const type = itemType(item);
  const min = type === "straw" ? 60 : type === "short" ? 55 : -50;
  const max = item.category === "layer"
    ? Number(item.warmth) >= 3 ? 45 : Number(item.warmth) >= 2 ? 60 : 74
    : 130;
  return [item.minTemp ?? min, item.maxTemp ?? max];
}

export function eligible(item, temperature) {
  const [min, max] = temperatureLimits(item);
  if (temperature < min || temperature > max) return false;
  if (item.category === "layer" && temperature <= 40 &&
      (itemType(item) === "vest" || Number(item.warmth) < 2)) return false;
  return true;
}

export function colorFamily(color) {
  if (["brown", "chocolate", "leather", "ostrich", "tan", "beige"].includes(color)) return "earth";
  if (["denim", "lightdenim", "darkdenim", "navy"].includes(color)) return "blue";
  if (["olive", "green"].includes(color)) return "green";
  if (["cream", "white", "gray", "steel", "silverbelly", "black", "straw"].includes(color)) return "neutral";
  return color;
}

function ruleAllows(entries, rules) {
  const ids = new Set(entries.filter(entry => entry.item).map(entry => entry.item.id));
  return rules.every(rule => {
    if (rule.kind === "avoid-item") return !ids.has(rule.itemIds[0]);
    if (rule.kind === "avoid-pair") return !rule.itemIds.every(id => ids.has(id));
    return true;
  });
}

export function inferIntent(text) {
  const lower = text.toLowerCase();
  return {
    warmer: /\b(warmer|warmth|cold|freezing)\b/.test(lower),
    cleaner: /\b(cleaner|dressier|polished|night out)\b/.test(lower),
    simpler: /\b(simpler|quieter|less flashy|subtle|plain|no bold)\b/.test(lower),
    swapBoots: /\b(swap|replace|change)\b.*\bboots?\b|\bdifferent boots?\b/.test(lower),
    noStraw: /\b(no|avoid|never|don't|do not)\b.*\bstraw\b/.test(lower)
  };
}

function preferences(settings, rules) {
  const text = [settings.notes, ...rules.filter(rule => rule.kind === "note").map(rule => rule.text)].join(" ");
  return inferIntent(text);
}

function scoreItem(item, settings, intent, previous) {
  const look = LOOKS.find(entry => entry.id === settings.look) || LOOKS[4];
  const tags = item.tags || [];
  const text = `${item.name} ${tags.join(" ")}`.toLowerCase();
  let score = look.tags.filter(tag => tags.includes(tag)).length * 2.8;
  if (PALETTES[settings.palette].keys.includes(item.color)) score += 3;
  if (ACCENTS[settings.accent]?.includes(item.color) || item.accent === settings.accent) score += 1.6;
  const polish = intent.cleaner ? 90 : Math.max(look.minPolish || 0,
    Math.min(look.maxPolish ?? 100, settings.polish));
  if (polish < 25 && /ostrich|dress/.test(text)) score -= 2;
  if (polish > 70 && /work|worn|oil-stained/.test(text)) score -= 1.4;
  if (polish > 60 && /clean|polished|dress|town/.test(text)) score += 3;
  if (item.category === "boots" && (settings.look === "night" || intent.cleaner) &&
      /ostrich|polished|dress|clean/.test(text)) score += 5;
  if (intent.swapBoots && !intent.cleaner && item.category === "boots" && item.id === previous?.boots) score -= 100;
  if (intent.simpler && tags.includes("bold")) score -= 15;
  if (item.category === "layer") {
    const warmth = Number(item.warmth || 0);
    score += settings.weather < 35 ? warmth * 2.1 : settings.weather < 55 ? warmth * 1.1 : -warmth * .3;
    if (intent.warmer) score += warmth * 12 + (itemType(item) === "jacket" ? 10 : 0);
  }
  if (settings.look === "ranch" && item.category === "hat" && itemType(item) === "cap") score += 1.5;
  if (settings.weather >= 75 && item.category === "hat") score += itemType(item) === "felt" ? -5 : 3;
  if (settings.weather >= 80 && itemType(item) === "short") score += 4;
  return score;
}

function coordinatedScore(entries) {
  const items = entries.map(entry => entry.item).filter(Boolean);
  const boots = items.find(item => item.category === "boots");
  const belt = items.find(item => item.category === "belt");
  let score = boots && belt ? colorFamily(boots.color) === colorFamily(belt.color) ? 4 : -2 : 0;
  const bold = items.filter(item => item.tags?.includes("bold")).length;
  score -= Math.max(0, bold - 1) * 8;
  const shirt = items.find(item => item.category === "shirt");
  const jeans = items.find(item => item.category === "jeans");
  if (shirt && jeans && shirt.color === jeans.color) score -= 3;
  const families = new Set(items.map(item => colorFamily(item.color)).filter(family => family !== "neutral"));
  return score - Math.max(0, families.size - 3) * 4;
}

export function buildOutfit(items, settings, rules = [], previous = {}) {
  const intent = preferences(settings, rules);
  const warnings = [];
  let candidates = [{ entries: [], base: 0, total: 0 }];
  for (const category of Object.keys(CATEGORY_NAMES)) {
    const locked = settings.locks?.[category];
    const skipped = category === "hat" && !settings.wearHat ||
      category === "layer" && (settings.weather >= 75 || !settings.useLayer && settings.weather > 40);
    let options = [];
    if (skipped) {
      options = [{ category, item: null, optional: true }];
      if (locked) warnings.push(`${CATEGORY_NAMES[category]} selection skipped by the weather or category toggle.`);
    } else {
      const pool = items.filter(item => item.category === category && eligible(item, settings.weather) &&
        !(intent.noStraw && itemType(item) === "straw") &&
        ruleAllows([{ item }], rules));
      const selected = locked && pool.find(item => item.id === locked);
      if (locked && !selected) warnings.push(`${CATEGORY_NAMES[category]} selection is unavailable or conflicts with weather/style rules.`);
      options = (selected ? [selected] : pool).map(item => ({ category, item, optional: false }));
      if (!options.length) {
        warnings.push(`No suitable ${CATEGORY_NAMES[category].toLowerCase()} for ${settings.weather}°F. Add or edit a piece.`);
        options = [{ category, item: null, optional: false }];
      }
    }
    let expanded = [];
    for (const candidate of candidates) for (const option of options) {
      const entries = [...candidate.entries, option];
      if (!ruleAllows(entries, rules)) continue;
      const base = candidate.base + (option.item ? scoreItem(option.item, settings, intent, previous) : 0);
      expanded.push({ entries, base, total: base + coordinatedScore(entries) });
    }
    if (!expanded.length) {
      warnings.push(`No compatible ${CATEGORY_NAMES[category].toLowerCase()} satisfies your saved pairing rules. This slot is left empty.`);
      expanded = candidates.map(candidate => ({
        ...candidate, entries: [...candidate.entries, { category, item: null, optional: false }]
      }));
    }
    expanded.sort((a, b) => b.total - a.total);
    candidates = expanded.slice(0, 80);
  }
  if (settings.weather <= 40 && !settings.useLayer) warnings.push("Cold-weather protection overrides the outer-layer toggle.");
  if (settings.weather <= 25) warnings.push("Add thermal layers, warm gloves and suitable headwear; this six-piece outfit alone is not a full cold-weather system.");
  return { entries: candidates[0].entries, warnings, intent };
}

export function explainItem(item, settings) {
  const reasons = [];
  const type = itemType(item);
  if (item.category === "hat") reasons.push(type === "straw" ? "straw is allowed only within its warm-weather limits"
    : type === "felt" ? "felt gives a structured finish without a cold-weather straw choice" : "a practical, low-key cap");
  if (item.category === "shirt") reasons.push(type === "short" ? "short sleeves suit the warmer weather" : "long sleeves provide a versatile base");
  if (item.category === "layer") reasons.push(`${type === "vest" ? "removable vest" : "full sleeve coverage"}, warmth ${item.warmth || 0}/3`);
  if (PALETTES[settings.palette].keys.includes(item.color)) reasons.push(`fits the ${PALETTES[settings.palette].name.toLowerCase()} palette`);
  if (item.accent === settings.accent || ACCENTS[settings.accent]?.includes(item.color)) reasons.push(`echoes the ${settings.accent} accent`);
  const look = LOOKS.find(entry => entry.id === settings.look) || LOOKS[4];
  if (look.tags.some(tag => item.tags?.includes(tag))) reasons.push(`suits the ${look.label.toLowerCase()} brief`);
  return (reasons.join("; ") || "a compatible option from your closet") + ".";
}

export function validateAIOutfit(ids, items, settings, rules) {
  if (!ids || typeof ids !== "object" || Array.isArray(ids)) throw new Error("AI outfit must be a category-to-item-ID object.");
  for (const [category, id] of Object.entries(ids)) {
    if (settings.locks?.[category] && settings.locks[category] !== id) {
      throw new Error(`AI selection conflicts with your locked ${category}.`);
    }
    const item = items.find(entry => entry.id === id && entry.category === category);
    if (!Object.hasOwn(CATEGORY_NAMES, category) || !item || !eligible(item, settings.weather)) {
      throw new Error(`AI returned an unknown or weather-inappropriate ${category}.`);
    }
  }
  const result = buildOutfit(items, { ...settings, locks: { ...settings.locks, ...ids } }, rules);
  for (const [category, id] of Object.entries(ids)) {
    if (result.entries.find(entry => entry.category === category)?.item?.id !== id) {
      throw new Error("AI outfit conflicts with your toggles or saved style rules.");
    }
  }
  return result;
}
