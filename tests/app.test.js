const test = require("node:test");
const assert = require("node:assert/strict");
const { seedData, seedCases, verifyChain, statusOf, detectAnomalies, integrityScore, makeEvent } = require("../js/app.js");

const NOW = Date.now();
const batteries = seedData(NOW);

test("seed fleet has 12 batteries, each with a valid hash chain", () => {
  assert.equal(batteries.length, 12);
  for (const b of batteries) assert.equal(verifyChain(b.events).ok, true, b.id);
  assert.equal(integrityScore(batteries), 100);
});

test("statuses cover station, driver, service, missing and damaged", () => {
  const statuses = new Set(batteries.map(statusOf));
  for (const s of ["at-station", "with-driver", "in-service", "missing", "damaged"])
    assert.ok(statuses.has(s), s);
});

test("tampering with an event breaks verification", () => {
  const b = JSON.parse(JSON.stringify(batteries[0]));
  b.events[0].soc = 1; // quietly edit history
  const v = verifyChain(b.events);
  assert.equal(v.ok, false);
  assert.equal(v.reason, "hash-mismatch");
});

test("custodian gap is detected", () => {
  const b = JSON.parse(JSON.stringify(batteries[0]));
  const last = b.events[b.events.length - 1];
  b.events.push(makeEvent(b.id, "Someone Else", last.to, last.station, 50, "good", new Date().toISOString(), "", last.hash));
  assert.equal(verifyChain(b.events).reason, "custodian-gap");
});

test("anomaly engine flags overdue, SoC cliff and repeat damage", () => {
  const types = new Set(detectAnomalies(batteries, NOW).map(a => a.type));
  assert.ok(types.has("Overdue custody"), [...types].join(","));
  assert.ok(types.has("SoC cliff"));
  assert.ok(types.has("Repeat damage"));
});

test("cases open automatically for missing/damaged batteries", () => {
  const cases = seedCases(batteries);
  assert.ok(cases.length >= 2);
  assert.ok(cases.every(c => c.status === "open" && c.checklist.length === 4));
});

test("new handover extends chain and stays verifiable", () => {
  const b = JSON.parse(JSON.stringify(batteries[1]));
  const last = b.events[b.events.length - 1];
  b.events.push(makeEvent(b.id, last.to, "Priya Nair (DRV-1275)", "Connaught Place", 97, "good", new Date().toISOString(), "Swap", last.hash));
  assert.equal(verifyChain(b.events).ok, true);
  assert.equal(statusOf(b), "with-driver");
});
