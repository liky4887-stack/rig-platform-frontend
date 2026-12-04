const test = require("node:test");
const assert = require("node:assert");
const path = require("path");
const P = path.join(__dirname, "..", "..", "apps", "rig_platform", "rig_platform", "public");
const M = require(path.join(P, "js", "model.js"));
const I = require(path.join(P, "js", "i18n.js"));
const sched = require(path.join(P, "data", "schedule.json"));

const rig = (n, s) => ({ name: n, rig_name: n, current_status: s });
const twelve = (status = "Idle") => Array.from({ length: 12 }, (_, i) => rig("R" + i, status));

test("no data: everything is not computed and nothing is ready", () => {
  const k = M.kpis(null);
  Object.values(k).forEach((v) => assert.strictEqual(v, M.NOT_COMPUTED));
  assert.strictEqual(M.isReady(null), false);
});

test("kpis count statuses", () => {
  const rigs = [rig("a", "Operating"), rig("b", "Operating"), rig("c", "Being prepared"), rig("d", "Idle")];
  const k = M.kpis({ rigs, expected_rigs: 12, reports: [{ docstatus: 1 }, { docstatus: 0 }], proposals: [{ status: "Pending" }, { status: "Approved" }] });
  assert.deepStrictEqual([k.rigs, k.operating, k.preparing, k.idle, k.signed, k.pending], ["4/12", 2, 1, 1, 1, 1]);
});

test("ready only with all 12 rigs and no problems", () => {
  assert.strictEqual(M.isReady({ user: "u", rigs: twelve(), expected_rigs: 12 }), true);
  assert.strictEqual(M.isReady({ user: "u", rigs: twelve().slice(1), expected_rigs: 12 }), false);
  assert.strictEqual(M.isReady({ user: "u", rigs: [...twelve().slice(1), rig("x", "Retired")], expected_rigs: 12 }), false);
});

test("submitted report without a 12 char fingerprint blocks ready", () => {
  const d = { user: "u", rigs: twelve(), expected_rigs: 12, reports: [{ name: "r1", docstatus: 1, fingerprint: "ABC" }] };
  assert.strictEqual(M.isReady(d), false);
  d.reports[0].fingerprint = "ABCDEFGHIJKL";
  assert.strictEqual(M.isReady(d), true);
});

test("flow marks exactly one active step", () => {
  const steps = M.flowSteps({ user: "u", rigs: twelve().slice(2), expected_rigs: 12 }, "en");
  assert.deepStrictEqual(steps.map((s) => s.state), ["done", "active", "todo", "todo"]);
});

test("flow text is Arabic by default and English on request", () => {
  assert.match(M.flowSteps(null)[0].title, /[\u0600-\u06FF]/);
  assert.strictEqual(M.flowSteps(null, "en")[0].title, "Connect");
});

test("gantt bars stay inside 0-100 and match the schedule file", () => {
  const bars = M.ganttBars(sched.rows, sched.months);
  assert.strictEqual(bars.length, sched.rows.length);
  bars.forEach((b) => { assert.ok(b.left >= 0 && b.left + b.width <= 100.0001, JSON.stringify(b)); });
  assert.strictEqual(sched.months, 37);
});

test("i18n: both languages have the same keys and placeholders", () => {
  const ak = Object.keys(I.S.ar).sort(), ek = Object.keys(I.S.en).sort();
  assert.deepStrictEqual(ak, ek);
  const ph = (s) => (s.match(/\{\d+\}/g) || []).sort().join();
  ak.forEach((k) => assert.strictEqual(ph(I.S.ar[k]), ph(I.S.en[k]), k));
});

test("i18n: Arabic strings contain Arabic letters, no em dash anywhere", () => {
  const keep = new Set(["page.billing", "page.decisions", "lang"]);
  Object.entries(I.S.ar).forEach(([k, v]) => { if (!/[\u0600-\u06FF]/.test(v) && !["lang"].includes(k)) assert.fail("no Arabic in " + k + ": " + v); });
  [I.S.ar, I.S.en].forEach((t) => Object.values(t).forEach((v) => assert.ok(!v.includes("\u2014"))));
});

test("i18n: default is Arabic, right to left; English is left to right", () => {
  assert.strictEqual(I.DEFAULT, "ar");
  assert.strictEqual(I.DIR.ar, "rtl");
  assert.strictEqual(I.DIR.en, "ltr");
  assert.strictEqual(I.t("ar", "st.Operating"), "قيد التشغيل");
  assert.strictEqual(I.t("en", "d.rigs_in", 3, 12), "3 of 12 rigs in the system");
  assert.strictEqual(I.t("ar", "nope"), "nope");
});

test("every status has a translation", () => {
  M.STATUSES.forEach((s) => { assert.ok(I.S.ar["st." + s]); assert.ok(I.S.en["st." + s]); });
});
