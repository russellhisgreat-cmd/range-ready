import test from "node:test";
import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import vm from "node:vm";

test("service worker caches a complete project-subpath shell and never intercepts AI requests", async () => {
  const scope = "https://example.github.io/range-ready/";
  const handlers = {};
  const entries = new Map();
  const deleted = [];
  const cacheNames = ["range-ready-shell-/other-app/-v1", "range-ready-shell-/range-ready/-v0"];
  const cache = {
    async addAll(urls) {
      for (const url of urls) {
        assert.ok(url.startsWith(scope));
        const path = new URL(url).pathname.replace("/range-ready/", "") || "index.html";
        const file = new URL(`../${path}`, import.meta.url);
        assert.ok((await stat(file)).isFile(), `${path} must exist for offline installation`);
        entries.set(url, new Response(await readFile(file)));
      }
    }
  };
  const caches = {
    async open() { return cache; },
    async keys() { return cacheNames; },
    async delete(name) { deleted.push(name); },
    async match(url) { return entries.get(typeof url === "string" ? url : url.url)?.clone(); }
  };
  const context = {
    self: {
      registration: { scope }, location: new URL(scope),
      clients: { async claim() {} },
      addEventListener(name, callback) { handlers[name] = callback; }
    },
    caches, URL, Response,
    fetch: async () => { throw new Error("Offline"); }
  };
  vm.runInNewContext(await readFile(new URL("../service-worker.js", import.meta.url), "utf8"), context);
  let installation;
  handlers.install({ waitUntil(promise) { installation = promise; } });
  await installation;
  let activation;
  handlers.activate({ waitUntil(promise) { activation = promise; } });
  await activation;
  assert.deepEqual(deleted, ["range-ready-shell-/range-ready/-v0"]);
  let offlineResponse;
  handlers.fetch({
    request: { url: scope, method: "GET", mode: "navigate" },
    respondWith(promise) { offlineResponse = promise; }
  });
  assert.ok((await (await offlineResponse).text()).includes('src="./app.js"'));
  let intercepted = false;
  handlers.fetch({
    request: { url: "https://worker.example/", method: "POST" },
    respondWith() { intercepted = true; }
  });
  handlers.fetch({
    request: { url: "https://example.github.io/other-app/", method: "GET", mode: "navigate" },
    respondWith() { intercepted = true; }
  });
  assert.equal(intercepted, false);
});
