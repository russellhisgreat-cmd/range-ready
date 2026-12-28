# Range Ready

A mobile-first, static Progressive Web App for your Western closet. No build step, dependencies, temporary ports, or paid hosting are required. The included 30-piece registry and weather/coordinated-color calculator are retained.

## What works without an AI account

- Weather-aware, coordinated outfits; look presets, color-spectrum slider, accent picker, category locks, hat/layer toggles and daily notes.
- Add/edit/delete pieces, label colors and construction, change photos, camera capture, temperature overrides.
- Photos compressed to JPEG (up to 1,200 px longest edge, quality 0.76); IndexedDB, not localStorage, stores the closet, photos, preferences and rules.
- Explicit item and pairing rejections enforced in future outfits; local stylist understands warmer, cleaner, simpler, avoid straw, and swap boots. Free-text notes remain available for the optional AI, but are not general AI reasoning.
- Offline calculator, closet, local stylist, rules and backup tools after the shell has been cached.
- JSON import/export includes all photos, saved preferences and rules. Chat history is session-only. The proxy access password is never persisted or exported.

## First: protect an existing closet

**A different web address cannot access your old address's browser storage.** Publishing to GitHub Pages does not automatically transfer changes made in the preview.

1. If your old calculator is available, use its **Export existing closet** button. It exports the original `range-ready-closet-v1` value, including pictures and preferences.
2. If the old version doesn't have that button, `migration.html` is a standalone exporter that can be served **at the original site's origin**. Merely opening it at your new Pages URL cannot reach the old data. Recovering an unavailable old preview may require restoring that original origin long enough to export; the new app never depends on it.
3. Keep the downloaded JSON. Open the permanent app → **Settings → Import Closet (JSON)**. Review the piece/rule count and confirm replacement.
4. Verify names, pictures and preferences before discarding anything. Export a fresh backup from the new app.

On the **same origin**, first-run startup automatically migrates the original localStorage registry if no IndexedDB closet exists. It commits the new database first, leaves localStorage untouched, and refuses to seed over an invalid old record. Empty closets stay empty. Import accepts the original `{items, settings}` JSON and new versioned backups.

Safari and an installed iOS web app can use different storage contexts. If the installed app starts with presets, import the backup inside the installed app. Keep using the permanent address and do not clear website data. IndexedDB has browser-managed quotas and is **not a cloud backup**; iOS can evict data. Settings lets you request persistent storage, but the browser may decline.

## Deploy for free on GitHub Pages

This project is ready for **Deploy from a branch**. No GitHub Actions workflow is necessary.

1. Create a GitHub repository named `range-ready`. A public repo supports GitHub Pages on GitHub Free. Avoid including real secrets, wardrobe backup JSON files, or private photos in it. The preloaded labels are public app source; edit `data.js` first if you don't want those labels published.
2. Put this directory's contents at the repository root, including `.nojekyll`, `icons/`, and all JS modules. Do **not** upload a ZIP without extracting it. Required published files:
   - `index.html`, `styles.css`, `app.js`, `data.js`, `engine.js`, `storage.js`
   - `manifest.json`, `service-worker.js`, `icons/`, `.nojekyll`
   - `migration.html`, `README.md`
3. From this directory, push to your new, empty repo (replace `YOUR-USERNAME`):

   ```sh
   git init
   git add .
   git commit -m "Publish Range Ready PWA"
   git branch -M main
   git remote add origin https://github.com/YOUR-USERNAME/range-ready.git
   git push -u origin main
   ```

   Or use GitHub's **Add file → Upload files** interface, retaining subfolders.
4. In the repository, open **Settings → Pages → Build and deployment**.
5. Select **Source: Deploy from a branch**, **Branch: main**, **Folder: / (root)**, then **Save**.
6. Wait for the Pages deployment to finish. Open **`https://YOUR-USERNAME.github.io/range-ready/`**. Use HTTPS and the trailing slash. This is the permanent address—not a forwarded preview URL.
7. Open Settings in the app and import your old closet backup, if any.
8. For future releases, change the `v1` cache version in `service-worker.js` whenever shell files change, commit, and push. The new worker waits until old app windows close before activating; close all Range Ready tabs/Home Screen windows and reopen. A cached app can continue using an old version until that happens.

All asset, manifest, scope and worker paths are relative, so project Pages paths and custom domains work without changing a hard-coded `/` base path.

## Install on your iPhone

1. Open the permanent HTTPS Pages address **in Safari**.
2. Tap **Share → Add to Home Screen** (you may need to scroll the share actions).
3. Keep the name **Range Ready**, enable **Open as Web App** if your iOS version shows it, and tap **Add**.
4. Open the new Home Screen icon while online once; wait for the app to finish loading. It launches standalone, with the supplied Apple touch icon.
5. Import your backup here too if Safari and the installed app don't share the same closet. Test opening it in Airplane Mode after that first successful online load.
6. Delete the old temporary-preview Home Screen shortcut to avoid opening the wrong address.

## Optional AI stylist: Cloudflare Worker

The app's **Generate Outfit** button is always local. Only sending a chat with consent and an endpoint configured makes an AI request. Every such request includes the full closet metadata (no photo bytes), all saved rules, current preferences/outfit, and recent conversation. The response can suggest registered item IDs; the client validates category, weather, toggles, locks and rejection rules before applying it. Invalid, unavailable or timed-out AI responses visibly fall back to local rules.

The `worker/` folder is a functioning proxy example. A Worker can run on Cloudflare's free hosting tier. Workers AI has a limited free allowance; availability, limits and pricing can change. Optional OpenAI usage is billed separately. A free frontend does not imply unlimited free AI.

1. Create a Cloudflare account and a Worker using `worker/index.js`. Either use the dashboard editor or deploy from the `worker/` directory with Cloudflare's Wrangler CLI after installing it separately.
2. Set `ALLOWED_ORIGIN` to your exact Pages **origin**, e.g. `https://YOUR-USERNAME.github.io` (no `/range-ready/` path and no trailing slash).
3. Add a **secret** named `CLIENT_TOKEN`: a long, unique password for your personal app. Never commit it, embed it in frontend source, or use your provider API key as this password.
4. Add a **Workers AI binding** named `AI` in the Worker settings (or use the included `wrangler.toml`, which declares it). The example uses `@cf/meta/llama-3.1-8b-instruct`. If unavailable in your account, select an available text model and adapt its response format as needed.
5. Alternatively, add the **secret** `OPENAI_API_KEY`; the example then uses OpenAI instead of the binding. Optionally set `OPENAI_MODEL` to an available model supporting Chat Completions JSON mode. Never put this API key into GitHub Pages or the app.
6. Deploy the Worker. Set Cloudflare usage alerts/limits and rate limiting appropriate to your account before sharing access. The password prevents anonymous usage, but this small example has **no per-user quotas or production abuse protection**. CORS is not authentication. Anyone with the proxy password can use it outside your app.
7. In Range Ready → **Settings**, enter the Worker HTTPS URL, enter the separate proxy access password (session-only), check sharing consent, and save.
8. Ask the Stylist a question. Your closet stays local except for metadata explicitly sent in chat. The Worker does not log or persist wardrobe data, but the selected AI provider processes that data under its own terms.

If you prefer Vercel, implement the same contract in a serverless function; the static frontend does not depend on Cloudflare. Do not proxy directly to an AI provider from the public frontend.

### Proxy contract

`POST` JSON over HTTPS with `Authorization: Bearer <personal proxy password>`. Support `OPTIONS` for the Pages origin and allow `Content-Type, Authorization`. Return `Cache-Control: no-store`; never return provider credentials.

Request fields: `message`, `closet` (all piece metadata, no photos), `rules`, `preferences`, `currentOutfit`, `history`, `constraints`.

Response example (use actual registered IDs):

```json
{
  "message": "I chose your cleaner boots and kept the belt in the same brown family.",
  "outfit": { "boots": "boots-beck", "belt": "belt-montana" }
}
```

`outfit` can be partial or omitted for advice only. Return a JSON error with a non-2xx status for authentication, quota or provider failures. The example enforces a 512 KiB request limit; very large closets/rule sets may exceed it and will visibly use local mode. Configure provider context/usage limits to match your needs.

## Local checks and project layout

```sh
npm test
```

Tests use the built-in Node test runner; no dependency installation is needed. Browser verification should include IndexedDB reload, a photo round trip, backup validation and transactional import, 40°F straw exclusion, pairing rejections, mobile overflow, manifest icons, offline reload at a project subpath, AI error fallback, and proxy authentication. Test offline only **after** the service worker has installed and controls the page. A `file://` launch cannot provide normal service-worker functionality.

- `data.js`: original preset registry, colors and looks.
- `engine.js`: deterministic weather, coordination and rule engine; checks AI selections.
- `storage.js`: IndexedDB transactions, backup validation and photo compression.
- `app.js`: mobile UI, item editor, chat and preference persistence.
- `worker/`: optional server-side proxy; no secrets included.
- `tools/make-icons.py`: regenerates the original PNG icons using Python's standard library.

Unknown item colors were assumed in the old calculator; correct them in the editor. Temperature limits are editable assumptions, not a safety guarantee. “Style Memory” is inspectable local feedback—not model training, account sync, or cloud memory.
