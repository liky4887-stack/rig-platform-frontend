const test = require("node:test");
const assert = require("node:assert");
const path = require("path");
const P = path.join(__dirname, "..", "..", "public");
const M = require(path.join(P, "js", "model.js"));
const I = require(path.join(P, "js", "i18n.js"));
// Synthetic unit-test rows, not generated backend reference data.
const sched = {kick_year: 2027, kick_month: 2, months: 5, first_label:"Feb 2027", rows:[
  {start:1,end:2,work:"Test preparation",dates:"Feb-Mar 2027",line:1},
  {start:3,end:5,work:"Test delivery",dates:"Apr-Jun 2027",line:2}
]};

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

test("gantt bars stay inside 0-100 and cover the synthetic schedule", () => {
  const bars = M.ganttBars(sched.rows, sched.months);
  assert.strictEqual(bars.length, sched.rows.length);
  bars.forEach((b) => { assert.ok(b.left >= 0 && b.left + b.width <= 100.0001, JSON.stringify(b)); });
  assert.strictEqual(bars[0].left, 0);
  assert.strictEqual(bars.at(-1).left + bars.at(-1).width, 100);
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

test("month names localize to Arabic only in Arabic and leave other text alone", () => {
  assert.strictEqual(M.localizeDates("Oct 2029-Feb 2030", "ar"), "أكتوبر 2029-فبراير 2030");
  assert.strictEqual(M.localizeDates("Feb-Mar 2027", "en"), "Feb-Mar 2027");
  assert.strictEqual(M.localizeDates("Checkpoint 2 on Aug 31", "ar"), "Checkpoint 2 on أغسطس 31");
  assert.strictEqual(M.localizeDates("May 2030", "ar"), "مايو 2030");
});

test("every schedule date label localizes with no English month left", () => {
  sched.rows.forEach((r) => { assert.ok(!/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b/.test(M.localizeDates(r.dates, "ar")), r.dates); });
  assert.ok(!/[A-Z][a-z]{2} \d{4}/.test(M.localizeDates(sched.first_label, "ar")));
});

test("fleet shares add to 100 and are null with no rigs", () => {
  assert.strictEqual(M.fleetShares([]), null);
  const sh = M.fleetShares([rig("a", "Operating"), rig("b", "Idle"), rig("c", "Idle"), rig("d", "Being prepared")]);
  assert.strictEqual(Math.round(sh.reduce((s, x) => s + x.pct, 0)), 100);
  assert.strictEqual(sh.find((x) => x.status === "Idle").count, 2);
});

test("report summary counts states and sums daywork", () => {
  const s = M.reportSummary([{ docstatus: 1, total_daywork: 8, report_date: "2027-05-01" }, { docstatus: 0, total_daywork: 2.5, report_date: "2027-05-03" }, { docstatus: 2, total_daywork: null, report_date: "2027-04-01" }]);
  assert.deepStrictEqual([s.total, s.signed, s.draft, s.cancelled, s.daywork, s.last_date], [3, 1, 1, 1, 10.5, "2027-05-03"]);
});

test("plan position: before kickoff, inside, finished", () => {
  assert.strictEqual(sched.kick_year, 2027);
  const before = M.planPosition(sched, new Date(2026, 11, 4));
  assert.strictEqual(before.before_kickoff, true);
  assert.strictEqual(before.next.start, 1);
  assert.strictEqual(M.planPosition(sched, new Date(2027, 1, 15)).month, 1);
  assert.strictEqual(M.planPosition(sched, new Date(2027, 3, 1)).next.start, 3);
  assert.strictEqual(M.planPosition(sched, new Date(2031, 0, 1)).finished, true);
});

test("plan position is null when the schedule has no numeric kickoff", () => {
  assert.strictEqual(M.planPosition({ rows: [], months: 37 }, new Date()), null);
  assert.strictEqual(M.planPosition(null, new Date()), null);
});

const items = {items:[
  {id:"TEST-DECISION",line:1,kind:"decision",status:"Open",due:"2026-12-01"},
  {id:"TEST-APPROVAL",line:2,kind:"approval",status:"Approved",due:null},
  {id:"TEST-ACTION",line:3,kind:"action",status:"Open",due:null}
]};

test("due state: overdue, soon, later, none, closed", () => {
  const today = new Date(2026, 11, 4);
  assert.strictEqual(M.dueState({ status: "Open", due: "2026-12-01" }, today), "overdue");
  assert.strictEqual(M.dueState({ status: "Open", due: "2026-12-11" }, today), "soon");
  assert.strictEqual(M.dueState({ status: "Open", due: "2026-12-12" }, today), "later");
  assert.strictEqual(M.dueState({ status: "Open", due: null }, today), "none");
  assert.strictEqual(M.dueState({ status: "Approved", due: "2026-01-01" }, today), "closed");
});

test("item counts add up to the number of items", () => {
  const c = M.itemCounts(items.items, new Date(2026, 11, 4));
  assert.strictEqual(Object.values(c).reduce((a, b) => a + b, 0), items.items.length);
});

test("tablet form: validation keys and the built report", () => {
  const M = require(require("path").join(__dirname, "..", "..", "public", "js", "model.js"));
  const ok = { rig: "DEMO-1", report_date: "2027-05-02", tour: "Tour 1", tour_start: "2027-05-02T00:00", tour_end: "2027-05-02T12:00", hours_contractor_dp: "6", activities: [{ start_time: "2027-05-02T00:00", end_time: "2027-05-02T06:00", operation_code: "2" }, {}] };
  assert.deepStrictEqual(M.validateForm(ok), []);
  const r = M.buildReport(ok, "tab-1");
  assert.strictEqual(r.client_id, "tab-1");
  const f = JSON.parse(r.fields);
  assert.strictEqual(f.tour_start, "2027-05-02 00:00:00");
  assert.strictEqual(f.activities.length, 1);
  assert.strictEqual(f.activities[0].operation_code, 2);
  assert.strictEqual(f.hours_contractor_dp, 6);
  assert.deepStrictEqual(M.validateForm({ activities: [] }), ["rig", "date", "tour", "tour_time"]);
  assert.deepStrictEqual(M.validateForm({ ...ok, tour_end: "2027-05-01T12:00" }), ["tour_order"]);
  assert.deepStrictEqual(M.validateForm({ ...ok, activities: [{ start_time: "2027-05-02T01:00" }] }), ["act_incomplete:0"]);
  assert.deepStrictEqual(M.validateForm({ ...ok, activities: [{ start_time: "2027-05-02T05:00", end_time: "2027-05-02T01:00", operation_code: "2" }] }), ["act_order:0"]);
});

test("parallel run: no verdict without a threshold or an external amount", () => {
  assert.deepStrictEqual(M.parallelDiff(1050, 1000, 5), { pct: 5, within: true });
  assert.deepStrictEqual(M.parallelDiff(1100, 1000, 5), { pct: 10, within: false });
  assert.deepStrictEqual(M.parallelDiff(900, 1000, ""), { pct: -10, within: null });
  assert.deepStrictEqual(M.parallelDiff(null, 1000, 5), { pct: null, within: null });
  assert.deepStrictEqual(M.parallelDiff(1000, "", 5), { pct: null, within: null });
  assert.deepStrictEqual(M.parallelDiff(1000, 0, 5), { pct: null, within: null });
});

test("rigsTree groups rows per rig, splits crew, drops rigless rows", () => {
  const d = {
    rigs: [rig("DEMO-1", "Operating"), rig("DEMO-2", "Idle")],
    books: [{ rig: "DEMO-1", title: "b1" }],
    parts: [{ rig: "DEMO-1", part_code: "P1" }, { rig: "", part_code: "PX" }],
    pms: [{ rig: "DEMO-2", equipment: "E1" }],
    crew: [
      { rig: "DEMO-1", person_name: "A", status: "On board" },
      { rig: "DEMO-1", person_name: "B", status: "Off rig" },
      { rig: "DEMO-2", person_name: "C", status: "Off rig" },
      { rig: "", person_name: "D", status: "On board" },
    ],
    repairs: [{ rig: "DEMO-1", equipment: "E1" }],
  };
  const t = M.rigsTree(d);
  assert.strictEqual(t.length, 2);
  assert.strictEqual(t[0].rig.rig_name, "DEMO-1");
  assert.strictEqual(t[0].books.length, 1);
  assert.strictEqual(t[0].parts.length, 1);
  assert.deepStrictEqual(t[0].crew_on.map((c) => c.person_name), ["A"]);
  assert.deepStrictEqual(t[0].crew_off.map((c) => c.person_name), ["B"]);
  // an off-rig person belongs to their home rig's Off rig branch (rig link = home rig, status = the split)
  assert.deepStrictEqual(t[1].crew_off.map((c) => c.person_name), ["C"]);
  assert.strictEqual(t[1].crew_on.length, 0);
  assert.strictEqual(t[0].repairs.length, 1);
  assert.strictEqual(t[1].pms.length, 1);
  assert.strictEqual(t[1].books.length, 0);
  assert.deepStrictEqual(M.rigsTree(null), []);
  assert.deepStrictEqual(M.rigsTree({}), []);
});
