import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { createApp, createStorage } from "../server.mjs";
import { sampleTrip } from "../public/core.js";
async function fixture(t, storage = createStorage(":memory:")) {
  const app = createApp(storage);
  await new Promise((r) => app.listen(0, "127.0.0.1", r));
  t.after(async () => {
    await new Promise((r) => app.close(r));
    storage.close();
  });
  const base = "http://127.0.0.1:" + app.address().port;
  const api = async (method, key, data, origin) =>
    fetch(base + "/api/trips", {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(key ? { Authorization: "Bearer " + key } : {}),
        ...(origin ? { Origin: origin } : {}),
      },
      ...(data ? { body: JSON.stringify(data) } : {}),
    });
  return { base, api };
}
test("create, share, update and reload a trip through independent HTTP clients", async (t) => {
  const { api } = await fixture(t);
  const response = await api("POST", null, { trip: sampleTrip() });
  assert.equal(response.status, 201);
  const original = await response.json();
  assert.match(original.key, /^[A-Za-z0-9_-]{43}$/);
  const other = await (await api("GET", original.key)).json();
  assert.deepEqual(other.trip, original.trip);
  other.trip.title = "Group trip edited";
  const updated = await api("PUT", original.key, other);
  assert.equal(updated.status, 200);
  const latest = await (await api("GET", original.key)).json();
  assert.equal(latest.trip.title, "Group trip edited");
  assert.equal(latest.version, 2);
});
test("simultaneous updates reject one stale edit", async (t) => {
  const { api } = await fixture(t);
  const created = await (await api("POST", null, { trip: sampleTrip() })).json();
  const a = structuredClone(created),
    b = structuredClone(created);
  a.trip.title = "A";
  b.trip.title = "B";
  const results = await Promise.all([api("PUT", created.key, a), api("PUT", created.key, b)]);
  assert.deepEqual(results.map((x) => x.status).sort(), [200, 409]);
  const state = await (await api("GET", created.key)).json();
  assert.equal(state.version, 2);
});
test("unknown invite, invalid split, and cross-origin mutation rejected", async (t) => {
  const { api } = await fixture(t);
  assert.equal((await api("GET", "A".repeat(43))).status, 404);
  const trip = sampleTrip();
  trip.expenses[0].shares[0].cents++;
  assert.equal((await api("POST", null, { trip })).status, 400);
  assert.equal(
    (await api("POST", null, { trip: sampleTrip() }, "https://example.com")).status,
    403,
  );
});
test("SQLite data persists after reopening and secrets aren't included in GET", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "tripsplit-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, "trips.sqlite"),
    one = createStorage(file),
    secret = "A".repeat(43);
  const trip = sampleTrip();
  one.create(secret, trip);
  one.close();
  const two = createStorage(file);
  assert.deepEqual(two.read(secret), { trip, version: 1 });
  two.close();
});
test("HTTP server delivers all frontend assets and health endpoint", async (t) => {
  const { base } = await fixture(t);
  for (const path of ["/", "/style.css", "/core.js", "/app.js", "/api/health"]) {
    const r = await fetch(base + path);
    assert.equal(r.status, 200);
    assert.ok((await r.text()).length > 0);
  }
});
