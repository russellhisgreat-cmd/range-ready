import { CATEGORY_NAMES, COLOR_HEX, LOOKS, PALETTES, seedItems } from "./data.js";
import { buildOutfit, DEFAULT_SETTINGS, explainItem, inferIntent, itemType, temperatureLimits, validateAIOutfit } from "./engine.js";
import { compressImage, createBackup, LEGACY_KEY, MAX_BACKUP_BYTES, normalizeItem, normalizeRule, normalizeSettings, openCloset, validateBackup } from "./storage.js";

const $ = id => document.getElementById(id);
const escapeHTML = value => String(value).replace(/[&<>"']/g, character => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
})[character]);
const colorCode = color => COLOR_HEX[color] || "#8b806d";
const label = value => ({ lightdenim: "Light denim", darkdenim: "Dark denim", silverbelly: "Silverbelly" }[value] ||
  value.charAt(0).toUpperCase() + value.slice(1));
const uid = () => crypto.randomUUID();
let database;
let snapshot;
let outfit;
let editingId = null;
let busy = false;
const messages = [];

function notify(message, error = false) {
  const element = $("app-status");
  element.textContent = message;
  element.hidden = !message;
  element.classList.toggle("error", error);
}

async function action(callback) {
  if (busy) return;
  busy = true;
  const controls = [...document.querySelectorAll("button,input,select,textarea")];
  const previouslyDisabled = controls.map(control => control.disabled);
  controls.forEach(control => { control.disabled = true; });
  try {
    await callback();
  } catch (error) {
    console.error(error);
    notify(error.message || "The change could not be saved. Export a backup and check your browser's storage.", true);
  } finally {
    controls.forEach((control, index) => { control.disabled = previouslyDisabled[index]; });
    busy = false;
  }
}

async function commit(next) {
  snapshot = await database.save(next);
}

function showTab(tab) {
  for (const element of document.querySelectorAll("[data-view]")) element.hidden = element.dataset.view !== tab;
  for (const button of document.querySelectorAll("[data-tab]")) {
    const active = button.dataset.tab === tab;
    button.classList.toggle("active", active);
    if (active) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  }
}

function currentIds() {
  return Object.fromEntries((outfit?.entries || []).filter(entry => entry.item).map(entry => [entry.category, entry.item.id]));
}

function syncControls() {
  const settings = snapshot.settings;
  for (const [id, key] of [["palette-range", "palette"], ["accent-select", "accent"], ["weather-range", "weather"], ["polish-range", "polish"],
    ["day-notes", "notes"], ["ai-endpoint", "endpoint"]]) $(id).value = settings[key];
  $("wear-hat").checked = settings.wearHat;
  $("use-layer").checked = settings.useLayer;
  $("ai-consent").checked = settings.aiConsent;
  renderControlLabels();
}

function readControls() {
  return normalizeSettings({
    ...snapshot.settings,
    palette: Number($("palette-range").value), accent: $("accent-select").value,
    weather: Number($("weather-range").value), polish: Number($("polish-range").value),
    notes: $("day-notes").value, wearHat: $("wear-hat").checked, useLayer: $("use-layer").checked
  });
}

function renderControlLabels() {
  const palette = PALETTES[Number($("palette-range").value)];
  $("palette-name").textContent = palette.name;
  $("palette-range").setAttribute("aria-valuetext", palette.name);
  $("palette-preview").innerHTML = palette.colors.map(color => `<span class="swatch" style="background:${color}"></span>`).join("");
  $("weather-value").textContent = $("weather-range").value;
  const polish = Number($("polish-range").value);
  $("polish-value").textContent = polish < 30 ? "Work-ready" : polish > 70 ? "Polished" : "Balanced";
}

function renderCategoryControls() {
  $("category-controls").innerHTML = Object.entries(CATEGORY_NAMES).map(([category, name]) => `
    <div class="field"><label for="lock-${category}">${name}</label>
      <select id="lock-${category}" data-lock="${category}">
        <option value="">Auto / recommend</option>
        ${snapshot.items.filter(item => item.category === category).map(item =>
          `<option value="${escapeHTML(item.id)}" ${snapshot.settings.locks[category] === item.id ? "selected" : ""}>${escapeHTML(item.name)}</option>`
        ).join("")}
      </select>
      <button type="button" class="edit-item" data-add-category="${category}">+ Add ${name.toLowerCase()}</button>
    </div>`).join("");
}

function iconSVG(category, color) {
  const fill = colorCode(color);
  const paths = {
    hat: `<path d="M7 42q23-13 46 0-23 8-46 0Zm13-8q1-20 10-18 9-2 10 18Z"/><path d="M22 30h16" fill="none"/>`,
    shirt: `<path d="m20 13 10 4 10-4 10 9-7 8-4-4v24H21V26l-4 4-7-8Z"/><path d="M30 18v32" fill="none"/>`,
    jeans: `<path d="M18 12h24l-2 17 4 22H32l-2-17-2 17H16l4-22Z"/><path d="M19 18h22M30 18v15" fill="none"/>`,
    boots: `<path d="M17 13h12v24l14 7q8 5 3 9H12q-6-3 0-7l5-4Z"/><path d="M17 21h12M16 48h29" fill="none"/>`,
    belt: `<path d="M9 22h42v18H9Z"/><path d="M25 25h10v12H25Z" fill="#c7ad7d"/>`,
    layer: `<path d="m20 13 10 4 10-4 10 10-6 7-5-5v25H21V25l-5 5-6-7Z"/><path d="M30 18v32" fill="none"/>`
  };
  return `<svg viewBox="0 0 60 60" aria-hidden="true" fill="${fill}" stroke="#443d31" stroke-width="2" stroke-linejoin="round">${paths[category]}</svg>`;
}

function renderOutfit() {
  const settings = snapshot.settings;
  const look = LOOKS.find(entry => entry.id === settings.look);
  $("outfit-title").textContent = look.title;
  $("look-tag").textContent = look.label.toUpperCase();
  $("outfit-subtitle").textContent = `${look.label} · ${PALETTES[settings.palette].name} · ${settings.weather}°F`;
  $("weather-temp").textContent = `${settings.weather}°`;
  $("weather-tip-title").textContent = settings.weather <= 40 ? "Cold-weather coverage" : settings.weather >= 75 ? "Keep it breathable" : "Removable layers";
  $("weather-tip").textContent = settings.weather <= 40
    ? "No vest-only outer layer; straw and short sleeves are excluded by default. Allow for wind and activity."
    : settings.weather >= 75 ? "Insulated layers are left off. Choose breathable pieces and sun protection."
      : "Layer for changing conditions; check wind and rain before heading out.";
  $("lookboard").innerHTML = outfit.entries.map(({ category, item, optional }) => `
    <div class="look-piece">
      <div class="piece-icon">${item ? item.photo
        ? `<img src="${item.photo}" alt="${escapeHTML(item.name)}">`
        : iconSVG(category, item.color) : optional ? "—" : "+"}</div>
      <div class="piece-category">${CATEGORY_NAMES[category]}</div>
      <div class="piece-label">${item ? escapeHTML(item.name) : optional ? "Skip today" : "No suitable piece"}</div>
      ${item ? `<div class="piece-color"><span class="swatch" style="background:${colorCode(item.color)}"></span>${label(item.color)}</div>` : ""}
    </div>`).join("");
  $("outfit-list").innerHTML = outfit.entries.map(({ category, item, optional }) => `
    <div class="list-item"><span class="swatch" style="background:${item ? colorCode(item.color) : "#ddd"}"></span><div>
      <strong>${CATEGORY_NAMES[category]}${item ? ` · ${label(item.color)}` : ""}</strong>
      <small>${item ? escapeHTML(item.name) : optional ? "Not needed for today's settings." : "No compatible registered piece. Add a piece or adjust conflicting rules."}</small>
      ${item ? `<small><b>Why:</b> ${escapeHTML(explainItem(item, settings))}</small>` : ""}
    </div></div>`).join("");
  $("wear-note").textContent = [
    "Weather eligibility comes first. The calculator then balances your look, color families, belt/boot harmony, statement details, and saved rules.",
    ...outfit.warnings
  ].join(" ");
  const selected = outfit.entries.filter(entry => entry.item);
  $("reject-first").innerHTML = `<option value="">Select a piece</option>` + selected.map(entry =>
    `<option value="${escapeHTML(entry.item.id)}">${escapeHTML(entry.item.name)}</option>`).join("");
  $("reject-second").innerHTML = `<option value="">Just reject this piece</option>` + selected.map(entry =>
    `<option value="${escapeHTML(entry.item.id)}">${escapeHTML(entry.item.name)}</option>`).join("");
}

function renderRegistry() {
  $("item-count").textContent = `${snapshot.items.length} pieces`;
  const filter = $("closet-filter").value;
  const items = snapshot.items.filter(item => !filter || item.category === filter);
  $("registry-list").innerHTML = items.length ? items.map(item => `
    <div class="registry-item">
      ${item.photo ? `<img class="registry-photo" src="${item.photo}" alt="" loading="lazy">`
        : `<div class="registry-photo"><span class="swatch" style="background:${colorCode(item.color)}"></span></div>`}
      <div><div class="registry-name">${escapeHTML(item.name)}</div>
      <div class="registry-meta">${CATEGORY_NAMES[item.category]} · ${label(item.color)} · ${itemType(item)}</div></div>
      <div class="item-actions"><button type="button" class="edit-item" data-edit="${escapeHTML(item.id)}" aria-label="Edit ${escapeHTML(item.name)}">Edit</button>
      <button type="button" class="delete-item" data-delete="${escapeHTML(item.id)}" aria-label="Remove ${escapeHTML(item.name)}">×</button></div>
    </div>`).join("") : `<p class="empty">No pieces in this category. Add one below.</p>`;
}

function renderRules() {
  $("rules-list").innerHTML = snapshot.rules.length ? snapshot.rules.map(rule => `
    <div class="rule-row"><div><strong>${rule.kind === "note" ? "Preference" : "Rejection"}</strong><p>${escapeHTML(rule.text)}</p></div>
    <button class="delete-item" type="button" data-delete-rule="${escapeHTML(rule.id)}" aria-label="Delete rule: ${escapeHTML(rule.text)}">×</button></div>
  `).join("") : `<p class="hint">No saved rules yet.</p>`;
}

function render() {
  $("looks").innerHTML = LOOKS.map(look =>
    `<button type="button" class="look-button ${look.id === snapshot.settings.look ? "active" : ""}" data-look="${look.id}" aria-pressed="${look.id === snapshot.settings.look}">${look.label}</button>`).join("");
  renderCategoryControls();
  renderRegistry();
  renderRules();
  renderOutfit();
  $("chat-mode").textContent = snapshot.settings.endpoint && snapshot.settings.aiConsent
    ? "AI endpoint enabled. Closet metadata and saved rules are shared only when you send a chat message. Photos stay local."
    : "Local stylist: weather rules and supported commands work offline. Configure an optional AI endpoint in Settings.";
}

async function calculate() {
  await commit({ ...snapshot, settings: readControls() });
  outfit = buildOutfit(snapshot.items, snapshot.settings, snapshot.rules, currentIds());
  render();
}

function resetEditor() {
  editingId = null;
  $("add-item-form").reset();
  $("form-heading").textContent = "+ Add a piece to the registry";
  $("save-piece").textContent = "Save piece";
  $("cancel-edit").hidden = true;
  $("existing-photo").replaceChildren();
  $("form-status").textContent = "";
}

function editItem(id) {
  const item = snapshot.items.find(entry => entry.id === id);
  if (!item) return;
  resetEditor();
  editingId = id;
  for (const [field, key] of [["item-category", "category"], ["item-name", "name"], ["item-color", "color"],
    ["item-accent", "accent"], ["item-warmth", "warmth"], ["item-type", "type"], ["item-min-temp", "minTemp"], ["item-max-temp", "maxTemp"]]) {
    $(field).value = item[key] ?? "";
  }
  $("item-tags").value = item.tags.join(", ");
  if (item.photo) {
    const image = new Image();
    image.src = item.photo;
    image.alt = "Current photo";
    image.className = "photo-preview";
    $("existing-photo").append(image);
  }
  $("form-heading").textContent = "Edit wardrobe piece";
  $("save-piece").textContent = "Save changes";
  $("cancel-edit").hidden = false;
  $("form-status").textContent = "Keep the photo, select a replacement, or check Remove.";
  $("add-details").open = true;
  showTab("closet");
  $("item-name").focus();
}

function downloadJSON(value, name) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(value, null, 2)], { type: "application/json" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

async function exportCloset() {
  downloadJSON(createBackup(snapshot), `range-ready-closet-${new Date().toISOString().slice(0, 10)}.json`);
  notify("Backup prepared, including photos, preferences and rules. Save the download somewhere safe.");
}

function newRule(kind, text, itemIds = []) {
  return normalizeRule({ id: uid(), kind, text, itemIds, createdAt: new Date().toISOString() });
}

function addMessage(role, text) {
  messages.push({ role, content: text });
  const bubble = document.createElement("div");
  bubble.className = `chat-bubble ${role}`;
  const heading = document.createElement("strong");
  heading.textContent = role === "user" ? "You" : "Stylist";
  const body = document.createElement("p");
  body.textContent = text;
  bubble.append(heading, body);
  $("chat-log").append(bubble);
  bubble.scrollIntoView({ block: "nearest", behavior: "smooth" });
}

function localResponse(message, fallbackReason = "") {
  const intent = inferIntent(message);
  const supported = Object.values(intent).some(Boolean);
  const locked = Object.keys(snapshot.settings.locks).length > 0;
  return `${fallbackReason ? `${fallbackReason} Using local mode. ` : "Local stylist: "}${
    supported ? "I recalculated using the supported warmth, polish, simplicity, or swap request. A piece can stay the same if it is already the best eligible option."
      : "I can't interpret that request locally. I've kept the weather-aware recommendation; a configured AI endpoint can interpret broader preferences."
  }${locked ? " Explicit category selections remain locked; set them to Auto if you want to swap those pieces." : ""} ${
    outfit.warnings.length ? outfit.warnings.join(" ") : "Open Outfit to see the result and item explanations."
  }`;
}

async function requestAI(message, calculationSettings) {
  const { endpoint, aiConsent, ...preferences } = calculationSettings;
  if (!endpoint || !aiConsent) throw new Error("AI is not configured or sharing permission is off.");
  const token = $("proxy-token").value.trim();
  if (!token) throw new Error("Enter your proxy access password in Settings for this session.");
  const closet = snapshot.items.map(({ photo, ...item }) => ({
    ...item, effectiveType: itemType(item), temperatureLimits: temperatureLimits(item)
  }));
  const response = await fetch(endpoint, {
    method: "POST",
    credentials: "omit",
    cache: "no-store",
    headers: { "Content-Type": "application/json", "Authorization": `Bearer ${token}` },
    signal: AbortSignal.timeout(30000),
    body: JSON.stringify({
      message, closet, rules: snapshot.rules, preferences,
      currentOutfit: currentIds(), history: messages.slice(-12),
      constraints: "Use only registered IDs, obey category, temperature, toggles, locks and rejection rules. Return message and outfit (category:itemId). Never invent pieces or change memory."
    })
  });
  if (!response.ok) throw new Error(`AI endpoint returned HTTP ${response.status}.`);
  const raw = await response.text();
  if (raw.length > 24000) throw new Error("AI response was too large.");
  let result;
  try { result = JSON.parse(raw); } catch { throw new Error("AI endpoint did not return valid JSON."); }
  if (!result || typeof result.message !== "string" || !result.message.trim() || result.message.length > 12000) {
    throw new Error("AI endpoint returned an invalid message.");
  }
  let refinement;
  if (result.outfit !== undefined) refinement = validateAIOutfit(result.outfit, snapshot.items, calculationSettings, snapshot.rules);
  return { message: result.message, refinement };
}

function bindEvents() {
  for (const [chosen, other] of [["item-photo", "item-camera"], ["item-camera", "item-photo"]]) {
    $(chosen).addEventListener("change", () => {
      if ($(chosen).files.length) {
        $(other).value = "";
        $("remove-photo").checked = false;
      }
    });
  }
  document.querySelectorAll("[data-tab]").forEach(button => button.addEventListener("click", () => showTab(button.dataset.tab)));
  $("looks").addEventListener("click", event => {
    const button = event.target.closest("[data-look]");
    if (button) action(async () => {
      await commit({ ...snapshot, settings: { ...readControls(), look: button.dataset.look } });
      outfit = buildOutfit(snapshot.items, snapshot.settings, snapshot.rules);
      render();
    });
  });
  for (const id of ["palette-range", "weather-range", "polish-range"]) $(id).addEventListener("input", renderControlLabels);
  for (const id of ["palette-range", "weather-range", "polish-range", "accent-select", "wear-hat", "use-layer", "day-notes"]) {
    $(id).addEventListener("change", () => action(calculate));
  }
  $("generate-button").addEventListener("click", () => action(calculate));
  $("category-controls").addEventListener("change", event => {
    const category = event.target.dataset.lock;
    if (category) action(async () => {
      const locks = { ...snapshot.settings.locks };
      if (event.target.value) locks[category] = event.target.value;
      else delete locks[category];
      await commit({ ...snapshot, settings: { ...readControls(), locks } });
      outfit = buildOutfit(snapshot.items, snapshot.settings, snapshot.rules);
      render();
    });
  });
  $("category-controls").addEventListener("click", event => {
    const button = event.target.closest("[data-add-category]");
    if (!button) return;
    resetEditor();
    $("item-category").value = button.dataset.addCategory;
    $("add-details").open = true;
    showTab("closet");
    $("item-name").focus();
  });
  $("closet-filter").addEventListener("change", renderRegistry);
  $("cancel-edit").addEventListener("click", resetEditor);
  $("registry-list").addEventListener("click", event => {
    const edit = event.target.closest("[data-edit]");
    if (edit) { editItem(edit.dataset.edit); return; }
    const remove = event.target.closest("[data-delete]");
    if (!remove) return;
    const item = snapshot.items.find(entry => entry.id === remove.dataset.delete);
    if (!confirm(`Delete "${item.name}" and any rejection rules referring to it?`)) return;
    action(async () => {
      const locks = { ...snapshot.settings.locks };
      for (const key of Object.keys(locks)) if (locks[key] === item.id) delete locks[key];
      await commit({
        ...snapshot, items: snapshot.items.filter(entry => entry.id !== item.id),
        rules: snapshot.rules.filter(rule => !rule.itemIds.includes(item.id)),
        settings: { ...snapshot.settings, locks }
      });
      if (editingId === item.id) resetEditor();
      outfit = buildOutfit(snapshot.items, snapshot.settings, snapshot.rules);
      render();
      notify("Piece removed.");
    });
  });
  $("add-item-form").addEventListener("submit", event => {
    event.preventDefault();
    action(async () => {
      const original = snapshot.items.find(item => item.id === editingId);
      const file = $("item-photo").files[0] || $("item-camera").files[0];
      const photo = file ? await compressImage(file) : $("remove-photo").checked ? "" : original?.photo || "";
      const item = normalizeItem({
        id: editingId || uid(), category: $("item-category").value, name: $("item-name").value,
        color: $("item-color").value, accent: $("item-accent").value, warmth: Number($("item-warmth").value),
        type: $("item-type").value, minTemp: $("item-min-temp").value === "" ? null : Number($("item-min-temp").value),
        maxTemp: $("item-max-temp").value === "" ? null : Number($("item-max-temp").value),
        tags: $("item-tags").value.split(",").map(tag => tag.trim()).filter(Boolean), photo
      });
      const settings = structuredClone(snapshot.settings);
      if (original && original.category !== item.category) delete settings.locks[original.category];
      await commit({ ...snapshot, settings, items: editingId
        ? snapshot.items.map(entry => entry.id === editingId ? item : entry) : [item, ...snapshot.items] });
      resetEditor();
      outfit = buildOutfit(snapshot.items, snapshot.settings, snapshot.rules);
      render();
      notify("Wardrobe piece saved in IndexedDB.");
    });
  });
  $("export-closet").addEventListener("click", () => action(exportCloset));
  $("import-button").addEventListener("click", () => $("import-file").click());
  $("import-file").addEventListener("change", event => {
    const file = event.target.files[0];
    if (!file) return;
    action(async () => {
      try {
        if (file.size > MAX_BACKUP_BYTES) throw new Error("This backup is larger than 100 MB.");
        const clean = validateBackup(JSON.parse(await file.text()));
        if (!confirm(`Replace this closet with ${clean.items.length} pieces and ${clean.rules.length} rules? Cancel and Export first if you need a backup.`)) return;
        // A transferred endpoint must receive fresh consent on this device.
        clean.settings.aiConsent = false;
        await commit(clean);
        messages.length = 0;
        $("chat-log").replaceChildren();
        $("proxy-token").value = "";
        resetEditor();
        syncControls();
        outfit = buildOutfit(snapshot.items, snapshot.settings, snapshot.rules);
        render();
        notify("Closet, photos, preferences and rules imported. AI sharing was reset; review the endpoint before enabling it.");
      } finally {
        $("import-file").value = "";
      }
    });
  });
  $("persist-storage").addEventListener("click", () => action(async () => {
    const granted = await navigator.storage?.persist?.();
    $("storage-status").textContent = granted
      ? "Persistent storage granted. Still export regular backups."
      : "This browser did not grant persistent storage. The closet still works; export regular backups.";
  }));
  $("ai-settings").addEventListener("submit", event => {
    event.preventDefault();
    action(async () => {
      const settings = normalizeSettings({
        ...snapshot.settings, endpoint: $("ai-endpoint").value.trim(), aiConsent: $("ai-consent").checked
      });
      if (settings.aiConsent && !settings.endpoint) throw new Error("Enter an HTTPS endpoint before enabling AI sharing.");
      await commit({ ...snapshot, settings });
      render();
      notify("Connection settings saved. The proxy password stays in memory for this session only.");
    });
  });
  $("rule-form").addEventListener("submit", event => {
    event.preventDefault();
    action(async () => {
      await commit({ ...snapshot, rules: [...snapshot.rules, newRule("note", $("rule-text").value)] });
      $("rule-form").reset();
      outfit = buildOutfit(snapshot.items, snapshot.settings, snapshot.rules);
      render();
      notify("Style rule saved.");
    });
  });
  $("rules-list").addEventListener("click", event => {
    const button = event.target.closest("[data-delete-rule]");
    if (button) action(async () => {
      await commit({ ...snapshot, rules: snapshot.rules.filter(rule => rule.id !== button.dataset.deleteRule) });
      outfit = buildOutfit(snapshot.items, snapshot.settings, snapshot.rules);
      render();
      notify("Style rule removed.");
    });
  });
  $("reject-form").addEventListener("submit", event => {
    event.preventDefault();
    action(async () => {
      const first = $("reject-first").value;
      const second = $("reject-second").value;
      if (!first || first === second) throw new Error("Select a piece, or select two different pieces for a pairing rejection.");
      const ids = second ? [first, second] : [first];
      const names = ids.map(id => snapshot.items.find(item => item.id === id).name);
      const text = `${second ? "Avoid pairing" : "Avoid"}: ${names.join(" + ")}. ${$("reject-note").value}`;
      const rule = newRule(second ? "avoid-pair" : "avoid-item", text, ids);
      await commit({ ...snapshot, rules: [...snapshot.rules, rule] });
      outfit = buildOutfit(snapshot.items, snapshot.settings, snapshot.rules);
      render();
      notify("Rejection saved and applied to future outfits.");
    });
  });
  $("chat-form").addEventListener("submit", event => {
    event.preventDefault();
    action(async () => {
      const message = $("chat-message").value.trim();
      if (!message) throw new Error("Type a question or preference.");
      if ($("remember-feedback").checked) {
        await commit({ ...snapshot, rules: [...snapshot.rules, newRule("note", message)] });
      }
      addMessage("user", message);
      $("chat-message").value = "";
      const settings = { ...snapshot.settings, notes: `${snapshot.settings.notes} ${message}` };
      outfit = buildOutfit(snapshot.items, settings, snapshot.rules, currentIds());
      if (snapshot.settings.endpoint && snapshot.settings.aiConsent && navigator.onLine) {
        try {
          const response = await requestAI(message, settings);
          if (response.refinement) outfit = response.refinement;
          addMessage("assistant", response.message);
        } catch (error) {
          console.warn("AI unavailable; using local rules.", error);
          addMessage("assistant", localResponse(message, `AI unavailable: ${error.message}`));
        }
      } else {
        addMessage("assistant", localResponse(message,
          snapshot.settings.endpoint && snapshot.settings.aiConsent ? "You are offline." : ""));
      }
      render();
    });
  });
  for (const event of ["online", "offline"]) window.addEventListener(event, updateConnection);
}

function updateConnection() {
  $("connection-status").textContent = navigator.onLine ? "On-device closet" : "Offline · local stylist";
}

async function initialize() {
  database = await openCloset();
  snapshot = await database.load();
  if (!snapshot) {
    let legacy = null;
    try { legacy = localStorage.getItem(LEGACY_KEY); }
    catch (error) { notify(`Cannot read old localStorage: ${error.message}. Import a backup if needed.`, true); }
    if (legacy !== null) {
      // Do not seed over invalid legacy data; leave it intact and surface the error.
      snapshot = await database.save(validateBackup(JSON.parse(legacy)));
      notify("Existing localStorage closet migrated to IndexedDB. The original copy was left untouched. Export a backup now.");
    } else {
      snapshot = await database.save({ items: seedItems, rules: [], settings: DEFAULT_SETTINGS });
      notify("Original preset closet loaded. To bring edits from the temporary address, export there and import in Settings.");
    }
  }
  $("item-category").innerHTML = Object.entries(CATEGORY_NAMES).map(([value, name]) => `<option value="${value}">${name}</option>`).join("");
  $("closet-filter").innerHTML += Object.entries(CATEGORY_NAMES).map(([value, name]) => `<option value="${value}">${name}</option>`).join("");
  $("item-color").innerHTML = Object.keys(COLOR_HEX).map(color => `<option value="${color}">${label(color)}</option>`).join("");
  syncControls();
  outfit = buildOutfit(snapshot.items, snapshot.settings, snapshot.rules);
  bindEvents();
  render();
  updateConnection();
  $("today-label").textContent = new Intl.DateTimeFormat(undefined, { weekday: "long", month: "short", day: "numeric" }).format(new Date());
  if ("serviceWorker" in navigator) {
    try {
      const registration = await navigator.serviceWorker.register("./service-worker.js");
      registration.addEventListener("updatefound", () => {
        const worker = registration.installing;
        worker?.addEventListener("statechange", () => {
          if (worker.state === "installed" && navigator.serviceWorker.controller) {
            notify("An app update is ready. Close all Range Ready windows and reopen to use it.");
          }
        });
      });
    } catch (error) {
      notify(`Offline shell could not be installed: ${error.message}. The online app still works.`, true);
    }
  }
}

initialize().catch(error => {
  console.error(error);
  notify(`Range Ready could not open your closet: ${error.message}. No stored data was overwritten. Check storage permissions and reload. Do not clear the old site's data before exporting it.`, true);
  document.querySelectorAll("button,input,select,textarea").forEach(control => { control.disabled = true; });
});
