import test from "node:test";
import assert from "node:assert/strict";
import worker from "../worker/index.js";

const origin = "https://example.github.io";
const env = { ALLOWED_ORIGIN: origin, CLIENT_TOKEN: "test-only-proxy-password" };
const payload = {
  message: "Cleaner boots", closet: [{ id: "boots", name: "Boots", category: "boots", tags: [], photo: "must-not-send" }],
  rules: [], preferences: {}
};
const request = (changes = {}) => new Request("https://worker.example/", {
  method: "POST",
  headers: { Origin: origin, Authorization: `Bearer ${env.CLIENT_TOKEN}`, "Content-Type": "application/json", ...changes.headers },
  body: JSON.stringify(payload)
});

test("proxy requires authentication and the configured origin", async () => {
  assert.equal((await worker.fetch(request({ headers: { Authorization: "" } }), env)).status, 401);
  assert.equal((await worker.fetch(request({ headers: { Origin: "https://untrusted.example" } }), env)).status, 403);
  assert.equal((await worker.fetch(request(), {})).status, 503);
  const preflight = await worker.fetch(new Request("https://worker.example", { method: "OPTIONS", headers: { Origin: origin } }), env);
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get("Access-Control-Allow-Origin"), origin);
});

test("proxy strips photos and returns structured AI output without caching", async () => {
  let upstream;
  const response = await worker.fetch(request(), {
    ...env, AI: { async run(model, body) {
      upstream = body;
      return { response: JSON.stringify({ message: "Use cleaner boots.", outfit: { boots: "boots" } }) };
    } }
  });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("Cache-Control"), "no-store");
  assert.equal((await response.json()).outfit.boots, "boots");
  assert.ok(!JSON.stringify(upstream).includes("must-not-send"));
});

test("proxy exposes no provider details on malformed responses or failure", async () => {
  for (const run of [async () => ({ response: "not JSON" }), async () => { throw new Error("provider-secret-detail"); }]) {
    const response = await worker.fetch(request(), { ...env, AI: { run } });
    assert.equal(response.status, 502);
    assert.ok(!(await response.text()).includes("provider-secret-detail"));
  }
  const oversized = request({ headers: { "Content-Length": String(1024 * 1024) } });
  assert.equal((await worker.fetch(oversized, env)).status, 413);
});
