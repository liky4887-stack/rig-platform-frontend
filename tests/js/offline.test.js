const test = require("node:test");
const assert = require("node:assert");
const path = require("path");
const O = require(path.join(__dirname, "..", "..", "apps", "rig_platform", "rig_platform", "public", "js", "offline.js"));

function fakeServer() {
  const byId = new Set(), bySlot = new Map(); let failNext = 0;
  return {
    failNext: (n) => { failNext = n; },
    stored: () => byId.size,
    send: (r) => {
      if (failNext > 0) { failNext--; return Promise.reject(new Error("offline")); }
      if (byId.has(r.client_id)) return Promise.resolve({ status: "duplicate" });
      const slot = [r.rig, r.report_date, r.tour].join("|");
      if (bySlot.has(slot)) return Promise.resolve({ status: "conflict" });
      byId.add(r.client_id); bySlot.set(slot, r.client_id);
      return Promise.resolve({ status: "stored" });
    },
  };
}
const mk = (n, d = 1) => ({ client_id: "c" + n, rig: "R1", report_date: "2027-01-0" + d, tour: "Tour " + n });

test("7 days offline, 21 reports, one dropped connection, nothing lost, retry changes nothing", async () => {
  const q = O.createQueue(O.memoryStorage()), s = fakeServer();
  let n = 0;
  for (let d = 1; d <= 7; d++) for (let t = 1; t <= 3; t++) { n++; q.add({ client_id: "c" + n, rig: "R1", report_date: "2027-01-0" + d, tour: "Tour " + t }); }
  s.failNext(1);
  const first = await q.sync(s.send);
  assert.strictEqual(first.stopped, true);
  const second = await q.sync(s.send);
  assert.strictEqual(second.stopped, false);
  const third = await q.sync(s.send);
  assert.deepStrictEqual(third, { stored: 0, duplicate: 0, conflict: 0, stopped: false });
  assert.strictEqual(s.stored(), 21);
  assert.strictEqual(q.pending().length, 0);
});

test("a dropped connection keeps the item pending", async () => {
  const q = O.createQueue(O.memoryStorage()), s = fakeServer();
  q.add(mk(1)); s.failNext(1);
  await q.sync(s.send);
  assert.strictEqual(q.pending().length, 1);
});

test("same slot with a new client id is a conflict, not an overwrite", async () => {
  const q = O.createQueue(O.memoryStorage()), s = fakeServer();
  q.add(mk(1)); q.add({ ...mk(1), client_id: "other" });
  const r = await q.sync(s.send);
  assert.deepStrictEqual([r.stored, r.conflict], [1, 1]);
  assert.strictEqual(s.stored(), 1);
});

test("queue survives a restart (state lives in storage)", async () => {
  const st = O.memoryStorage();
  O.createQueue(st).add(mk(1));
  assert.strictEqual(O.createQueue(st).pending().length, 1);
});

test("duplicate client id on the tablet and missing id are refused", () => {
  const q = O.createQueue(O.memoryStorage());
  q.add(mk(1));
  assert.throws(() => q.add(mk(1)), /already used/);
  assert.throws(() => q.add({ rig: "R1" }), /required/);
});
