/* Pure UI logic, no DOM. Tested with node (tests/js/model.test.js). Own code, nothing copied from any other project. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.RigModel = factory();
})(typeof self !== "undefined" ? self : this, function () {
  var STATUSES = ["Operating", "Being prepared", "Idle"]; // review L42
  var NOT_COMPUTED = "not computed"; // internal token; the UI shows t("nc")

  function countBy(list, key) {
    var out = {};
    list.forEach(function (x) { out[x[key]] = (out[x[key]] || 0) + 1; });
    return out;
  }

  function kpis(data) {
    if (!data || !Array.isArray(data.rigs)) {
      return { rigs: NOT_COMPUTED, operating: NOT_COMPUTED, preparing: NOT_COMPUTED, idle: NOT_COMPUTED, signed: NOT_COMPUTED, pending: NOT_COMPUTED };
    }
    var c = countBy(data.rigs, "current_status");
    var reports = data.reports || [];
    var props = data.proposals || [];
    return {
      rigs: data.rigs.length + "/" + (data.expected_rigs || 12),
      operating: c["Operating"] || 0,
      preparing: c["Being prepared"] || 0,
      idle: c["Idle"] || 0,
      signed: reports.filter(function (r) { return r.docstatus === 1; }).length,
      pending: props.filter(function (p) { return p.status === "Pending"; }).length,
    };
  }

  function tr(lang) {
    var I = (typeof module === "object" && module.exports) ? require("./i18n.js") : root_i18n();
    return function () { return I.t.apply(null, [lang].concat([].slice.call(arguments))); };
  }
  function root_i18n() { return (typeof self !== "undefined" ? self : window).RigI18n; }

  function problems(data, lang) {
    var t = tr(lang || "ar");
    var out = [];
    (data.rigs || []).forEach(function (r) {
      if (STATUSES.indexOf(r.current_status) < 0) out.push(t("p.status", r.name, r.current_status || ""));
    });
    (data.reports || []).forEach(function (r) {
      if (r.docstatus === 1 && (!r.fingerprint || r.fingerprint.length < 12)) out.push(t("p.fp", r.name));
    });
    return out;
  }

  /* Guided flow: Connect, Load rigs, Verify, Ready. State is derived from data, nothing is assumed. */
  function flowSteps(data, lang) {
    var t = tr(lang || "ar");
    var connected = !!(data && Array.isArray(data.rigs));
    var expected = (data && data.expected_rigs) || 12;
    var loaded = connected && data.rigs.length === expected;
    var probs = connected ? problems(data, lang) : [];
    var verified = loaded && probs.length === 0;
    var steps = [
      { id: "connect", title: t("step.connect"), done: connected, detail: connected ? t("d.signed_in", data.user) : t("d.no_data") },
      { id: "rigs", title: t("step.rigs"), done: loaded, detail: connected ? t("d.rigs_in", data.rigs.length, expected) : t("d.waiting") },
      { id: "verify", title: t("step.verify"), done: verified, detail: !loaded ? t("d.needs_all", expected) : probs.length ? t("d.problems", probs.length) : t("d.all_pass") },
      { id: "ready", title: t("step.ready"), done: verified, detail: verified ? t("d.unlocked") : t("d.not_ready") },
    ];
    var active = steps.findIndex(function (s) { return !s.done; });
    steps.forEach(function (s, i) { s.state = s.done ? "done" : i === active ? "active" : "todo"; });
    return steps;
  }

  function isReady(data) { return flowSteps(data, "en").every(function (s) { return s.done; }); }

  /* Gantt: rows {start,end} in schedule months 1..total, returns left and width in percent. */
  function ganttBars(rows, total) {
    return rows.map(function (r) {
      return { left: ((r.start - 1) / total) * 100, width: ((r.end - r.start + 1) / total) * 100, label: r.work, dates: r.dates, line: r.line };
    });
  }

  function statusClass(s) { return s === "Operating" ? "ok" : s === "Being prepared" ? "warn" : s === "Idle" ? "idle" : "bad"; }

  var MONTHS_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  var MONTHS_AR = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];

  /* Month names in a date label like "Oct 2029-Feb 2030". Only the month words change; the rest of the text is left alone. */
  function localizeDates(text, lang) {
    if (lang !== "ar") return text;
    return String(text).replace(/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b/g, function (x) { return MONTHS_AR[MONTHS_EN.indexOf(x)]; });
  }

  /* Share of each status in percent of the rigs loaded; nothing when no rig is loaded. */
  function fleetShares(rigs) {
    var n = (rigs || []).length;
    if (!n) return null;
    var c = countBy(rigs, "current_status");
    return STATUSES.map(function (s) { return { status: s, count: c[s] || 0, pct: ((c[s] || 0) / n) * 100 }; });
  }

  function reportSummary(reports) {
    var out = { total: 0, signed: 0, draft: 0, cancelled: 0, daywork: 0, last_date: null };
    (reports || []).forEach(function (r) {
      out.total++;
      if (r.docstatus === 1) out.signed++; else if (r.docstatus === 2) out.cancelled++; else out.draft++;
      if (typeof r.total_daywork === "number") out.daywork += r.total_daywork;
      if (r.report_date && (!out.last_date || r.report_date > out.last_date)) out.last_date = r.report_date;
    });
    return out;
  }

  /* Where "today" sits in the review's schedule. month <= 0 means before kickoff. Rows come from the review file. */
  function planPosition(schedule, today) {
    if (!schedule || typeof schedule.kick_year !== "number" || typeof schedule.kick_month !== "number") return null;
    var month = (today.getFullYear() - schedule.kick_year) * 12 + (today.getMonth() + 1 - schedule.kick_month) + 1;
    var next = null;
    for (var i = 0; i < schedule.rows.length; i++) { if (schedule.rows[i].end >= month) { next = schedule.rows[i]; break; } }
    return { month: month, before_kickoff: month < 1, finished: month > schedule.months, next: next };
  }

  /* Due state of a review item against a date: overdue, soon (within 7 days), later, none. Closed statuses never count as overdue. */
  var CLOSED = ["Approved", "Done", "Closed", "Deferred on purpose"];
  function dueState(item, today) {
    if (CLOSED.indexOf(item.status) >= 0) return "closed";
    if (!item.due) return "none";
    var d = new Date(item.due + "T00:00:00");
    var t0 = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    var days = Math.round((d - t0) / 86400000);
    return days < 0 ? "overdue" : days <= 7 ? "soon" : "later";
  }
  function itemCounts(items, today) {
    var out = { overdue: 0, soon: 0, later: 0, none: 0, closed: 0 };
    items.forEach(function (i) { out[dueState(i, today)]++; });
    return out;
  }


  /* Tablet form. dt() turns a datetime-local value into the Frappe format. Errors are keys, the UI translates them. */
  function dt(v) { return v ? v.replace("T", " ") + (v.length === 16 ? ":00" : "") : ""; }
  function validateForm(f) {
    var e = [];
    if (!f.rig) e.push("rig");
    if (!f.report_date) e.push("date");
    if (!f.tour) e.push("tour");
    if (!f.tour_start || !f.tour_end) e.push("tour_time");
    else if (dt(f.tour_end) <= dt(f.tour_start)) e.push("tour_order");
    (f.activities || []).forEach(function (a, i) {
      if (!a.start_time && !a.end_time && !a.operation_code && !a.remarks) return; // empty row, skipped
      if (!a.start_time || !a.end_time || a.operation_code === "" || a.operation_code === undefined) e.push("act_incomplete:" + i);
      else if (dt(a.end_time) <= dt(a.start_time)) e.push("act_order:" + i);
    });
    return e;
  }
  function buildReport(f, clientId) {
    var acts = (f.activities || []).filter(function (a) { return a.start_time || a.end_time || a.operation_code || a.remarks; }).map(function (a) {
      var o = { start_time: dt(a.start_time), end_time: dt(a.end_time), operation_code: parseInt(a.operation_code, 10) };
      if (a.remarks) o.remarks = a.remarks;
      return o;
    });
    var fields = { tour_start: dt(f.tour_start), tour_end: dt(f.tour_end), activities: acts };
    if (f.hours_contractor_dp !== "" && f.hours_contractor_dp !== undefined) fields.hours_contractor_dp = parseFloat(f.hours_contractor_dp);
    return { client_id: clientId, rig: f.rig, report_date: f.report_date, tour: f.tour, fields: JSON.stringify(fields) };
  }

  /* Parallel run (review L127): system amount against the amount from the current process. The threshold is D10, OPEN, so the user enters it;
     with no threshold or no external amount there is no verdict. Returns null fields rather than a guess. */
  function parallelDiff(system, external, thresholdPct) {
    var num = function (v) { return v === "" || v === null || v === undefined || isNaN(Number(v)) ? null : Number(v); };
    system = num(system); external = num(external); thresholdPct = num(thresholdPct);
    if (system === null || external === null || external === 0) return { pct: null, within: null };
    var pct = Math.round(((system - external) / external) * 10000) / 100;
    return { pct: pct, within: thresholdPct === null ? null : Math.abs(pct) <= thresholdPct };
  }

  /* Standalone rigs dashboard (owner's sketch 2026-12-03): group the flat API rows per rig.
     Branch order is fixed by the sketch: equipment (books, parts, pms), crew (on board, off rig),
     then location, status, type, MR history. Rows with an empty rig stay out of every rig node. */
  function rigsTree(data) {
    var out = [];
    if (!data || !Array.isArray(data.rigs)) return out;
    var by = function (list) {
      var m = {};
      (list || []).forEach(function (x) { if (x.rig) (m[x.rig] = m[x.rig] || []).push(x); });
      return m;
    };
    var books = by(data.books), parts = by(data.parts), pms = by(data.pms), repairs = by(data.repairs);
    var crewOn = {}, crewOff = {};
    (data.crew || []).forEach(function (c) {
      var m = c.status === "On board" ? crewOn : crewOff;
      if (c.rig) (m[c.rig] = m[c.rig] || []).push(c);
    });
    data.rigs.forEach(function (r) {
      out.push({
        rig: r,
        books: books[r.name] || [],
        parts: parts[r.name] || [],
        pms: pms[r.name] || [],
        crew_on: crewOn[r.name] || [],
        crew_off: crewOff[r.name] || [],
        repairs: repairs[r.name] || [],
      });
    });
    return out;
  }

  return { parallelDiff: parallelDiff, validateForm: validateForm, buildReport: buildReport, dueState: dueState, itemCounts: itemCounts, localizeDates: localizeDates, fleetShares: fleetShares, reportSummary: reportSummary, planPosition: planPosition, STATUSES: STATUSES, NOT_COMPUTED: NOT_COMPUTED, kpis: kpis, problems: problems, flowSteps: flowSteps, isReady: isReady, ganttBars: ganttBars, statusClass: statusClass, rigsTree: rigsTree };
});
