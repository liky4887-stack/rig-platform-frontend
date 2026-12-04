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

  return { STATUSES: STATUSES, NOT_COMPUTED: NOT_COMPUTED, kpis: kpis, problems: problems, flowSteps: flowSteps, isReady: isReady, ganttBars: ganttBars, statusClass: statusClass };
});
