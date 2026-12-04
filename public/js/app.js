/* DOM layer. Text is always set with textContent, so data cannot inject markup. */
(function () {
  var M = window.RigModel, I = window.RigI18n;
  var saved = null;
  try { saved = localStorage.getItem("rig_lang"); } catch (e) {}
  var state = { page: "flow", data: null, schedule: null, items: null, error: null, lang: saved === "en" || saved === "ar" ? saved : I.DEFAULT };
  function t() { return I.t.apply(null, [state.lang].concat([].slice.call(arguments))); }
  function applyLang() { document.documentElement.lang = state.lang; document.documentElement.dir = I.DIR[state.lang]; }

  function h(tag, attrs, kids) {
    var e = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === "class") e.className = attrs[k];
      else if (k === "onclick") e.addEventListener("click", attrs[k]);
      else if (k === "disabled") e.disabled = !!attrs[k];
      else e.setAttribute(k, attrs[k]);
    });
    [].concat(kids === undefined ? [] : kids).forEach(function (c) { e.appendChild(typeof c === "string" || typeof c === "number" ? document.createTextNode(String(c)) : c); });
    return e;
  }

  var PAGES = [
    ["flow", true], ["overview", "ready"], ["fleet", "ready"], ["reports", "ready"], ["proposals", "ready"], ["schedule", true], ["decisions", true], ["billing", false],
  ];

  function kpi(label, value, cls) { return h("div", { class: "card kpi " + (cls || "") }, [h("div", { class: "v" + (value === M.NOT_COMPUTED ? " nc" : "") + (String(value).length > 8 && value !== M.NOT_COMPUTED ? " sm" : "") }, value === M.NOT_COMPUTED ? t("nc") : String(value)), h("div", { class: "l" }, label)]); }
  function pill(s) { return h("span", { class: "pill " + M.statusClass(s) }, s ? t("st." + s) : t("none")); }
  function table(head, rows) {
    if (!rows.length) return h("div", { class: "empty" }, t("empty"));
    return h("table", {}, [h("thead", {}, h("tr", {}, head.map(function (x) { return h("th", {}, x); }))), h("tbody", {}, rows.map(function (r) { return h("tr", {}, r.map(function (c) { return h("td", {}, c); })); }))]);
  }

  function pageFlow() {
    var steps = M.flowSteps(state.data, state.lang);
    var probs = state.data ? M.problems(state.data, state.lang) : [];
    return h("div", {}, [
      h("h1", {}, t("flow.title")), h("p", { class: "sub" }, t("flow.sub")),
      h("div", { class: "stepper" }, steps.map(function (s, i) { return h("div", { class: "step " + s.state }, [h("div", {}, [h("span", { class: "n" }, i + 1), s.title]), h("div", { class: "d" }, s.detail)]); })),
      probs.length ? h("div", { class: "notice" }, probs.join(" | ")) : "",
      h("button", { class: "btn", disabled: !M.isReady(state.data), onclick: function () { go("overview"); } }, t("flow.open")),
    ]);
  }

  function pageOverview() {
    var k = M.kpis(state.data);
    return h("div", {}, [
      h("h1", {}, t("ov.title")), h("p", { class: "sub" }, t("ov.sub")),
      h("div", { class: "cards" }, [kpi(t("k.rigs"), k.rigs), kpi(t("k.operating"), k.operating, "teal"), kpi(t("k.preparing"), k.preparing), kpi(t("k.idle"), k.idle), kpi(t("k.signed"), k.signed, "teal"), kpi(t("k.pending"), k.pending, "coral")]),
      mixCard(), planCard(),
      h("div", { class: "card" }, [h("strong", {}, t("ov.fleet")), pageFleetTable()]),
    ]);
  }

  function mixCard() {
    var sh = M.fleetShares(state.data.rigs);
    if (!sh) return "";
    var bar = h("div", { class: "mix" }, sh.filter(function (x) { return x.count; }).map(function (x) { return h("div", { class: "seg " + M.statusClass(x.status), style: "width:" + x.pct + "%", title: t("st." + x.status) + ": " + x.count }, String(x.count)); }));
    var legend = h("div", { class: "legend" }, sh.map(function (x) { return h("span", {}, [h("i", { class: "dot " + M.statusClass(x.status) }), t("st." + x.status) + " " + x.count]); }));
    return h("div", { class: "card", style: "margin-bottom:14px" }, [h("strong", {}, t("ov.mix")), bar, legend]);
  }
  function planCard() {
    if (!state.schedule) return "";
    var p = M.planPosition(state.schedule, new Date());
    if (!p) return "";
    var line = p.before_kickoff ? t("plan.before", M.localizeDates(state.schedule.first_label, state.lang)) : p.finished ? t("plan.done") : t("plan.in", p.month, state.schedule.months);
    var next = p.next ? [h("div", { class: "sub", style: "margin:6px 0 0" }, t("plan.next", M.localizeDates(p.next.dates, state.lang) + " (L" + p.next.line + ")")), h("div", { class: "sub", style: "margin:2px 0 0", dir: "auto" }, p.next.work)] : "";
    return h("div", { class: "card", style: "margin-bottom:14px" }, [h("strong", {}, t("ov.plan")), h("div", { class: "planline" }, line)].concat(next));
  }
  function pageFleetTable() { return table([t("t.rig"), t("t.status"), t("t.pilot")], state.data.rigs.map(function (r) { return [r.rig_name || r.name, pill(r.current_status), r.is_pilot_rig ? t("yes") : ""]; })); }
  function pageFleet() { return h("div", {}, [h("h1", {}, t("fleet.title")), h("p", { class: "sub" }, t("fleet.sub")), h("div", { class: "card" }, pageFleetTable())]); }
  function pageReports() {
    var rs = M.reportSummary(state.data.reports);
    var body = [h("h1", {}, t("rep.title")), h("p", { class: "sub" }, t("rep.sub")),
      h("div", { class: "cards" }, [kpi(t("rep.k.total"), rs.total), kpi(t("rep.k.signed"), rs.signed, "teal"), kpi(t("rep.k.draft"), rs.draft), kpi(t("rep.k.daywork"), rs.total ? rs.daywork : M.NOT_COMPUTED), kpi(t("rep.k.last"), rs.last_date || M.NOT_COMPUTED)])];
    if (!rs.total) { body.push(h("div", { class: "card empty" }, t("rep.none"))); return h("div", {}, body); }
    body.push(h("div", { class: "card" }, table([t("t.date"), t("t.rig"), t("t.tour"), t("t.daywork"), t("t.state"), t("t.fp")], state.data.reports.map(function (r) {
      var st = r.docstatus === 1 ? ["ok", t("rep.signed")] : r.docstatus === 2 ? ["bad", t("rep.cancelled")] : ["warn", t("rep.draft")];
      return [r.report_date, r.rig, r.tour, r.total_daywork == null ? t("nc") : r.total_daywork, h("span", { class: "pill " + st[0] }, st[1]), r.fingerprint ? h("code", { class: "fp" }, r.fingerprint) : ""];
    }))));
    return h("div", {}, body);
  }
  function pageProposals() {
    return h("div", {}, [h("h1", {}, t("pr.title")), h("p", { class: "sub" }, t("pr.sub")), h("div", { class: "card" }, table([t("t.proposal"), t("t.requester"), t("t.status"), t("t.ai")], state.data.proposals.map(function (p) { return [p.proposal_text, p.requester, p.status, p.ai_drafted ? t("yes") : t("no")]; })))]);
  }
  function pageSchedule() {
    if (!state.schedule) return h("div", { class: "notice" }, t("sc.missing"));
    var bars = M.ganttBars(state.schedule.rows, state.schedule.months);
    return h("div", {}, [h("h1", {}, t("sc.title")), h("p", { class: "sub" }, t("sc.sub", M.localizeDates(state.schedule.first_label, state.lang), M.localizeDates(state.schedule.last_label, state.lang), state.schedule.months)),
      h("div", { class: "notice", style: "background:var(--teal-soft);color:#0b6b60" }, t("sc.note")),
      h("div", { class: "card gantt" }, [
        h("div", { class: "gaxis" }, [h("span", {}, M.localizeDates(state.schedule.first_label, state.lang)), h("span", {}, M.localizeDates(state.schedule.last_label, state.lang))]),
        h("div", {}, bars.map(function (b, i) {
          var track = h("div", { class: "gtrack" }, h("div", { class: "gbar" + (i % 2 ? " alt" : ""), title: M.localizeDates(b.dates, state.lang) + " (L" + b.line + ")", style: "inset-inline-start:" + b.left + "%;width:" + b.width + "%" }));
          var label = h("div", { class: "glabel", title: b.label }, [h("strong", {}, M.localizeDates(b.dates, state.lang)), h("span", { dir: "auto" }, b.label)]);
          return h("div", { class: "grow" }, [label, track]);
        })),
      ]),
      h("div", { class: "card", style: "margin-top:14px" }, table([t("t.dates"), t("t.work"), t("t.line")], state.schedule.rows.map(function (r) { return [M.localizeDates(r.dates, state.lang), h("span", { dir: "auto" }, r.work), "L" + r.line]; })))]);
  }

  function setLang(l) { state.lang = l; try { localStorage.setItem("rig_lang", l); } catch (e) {} applyLang(); render(); }
  function pageDecisions() {
    if (!state.items) return h("div", { class: "notice" }, t("dec.missing"));
    var today = new Date();
    var c = M.itemCounts(state.items.items, today);
    var cls = { overdue: "bad", soon: "warn", later: "idle", none: "idle", closed: "ok" };
    var rows = state.items.items.slice().sort(function (x, y) { return (x.due || "9999") < (y.due || "9999") ? -1 : 1; }).map(function (it) {
      var ds = M.dueState(it, today);
      return [it.id, t("kind." + it.kind), h("span", { dir: "auto" }, it.title), h("span", { dir: "auto" }, it.who), h("span", { class: "num" }, it.due || ""), h("span", { class: "pill " + cls[ds] }, t("due." + ds)), h("span", { dir: "auto" }, it.status), "L" + it.line];
    });
    return h("div", {}, [h("h1", {}, t("dec.title")), h("p", { class: "sub" }, t("dec.sub", state.items.review_date)),
      h("div", { class: "cards" }, [kpi(t("dec.k.overdue"), c.overdue, "coral"), kpi(t("dec.k.soon"), c.soon), kpi(t("dec.k.later"), c.later + c.none), kpi(t("dec.k.closed"), c.closed, "teal")]),
      h("div", { class: "card" }, table([t("t.id"), t("t.kind"), t("t.title"), t("t.who"), t("t.due"), t("t.state"), t("t.rstatus"), t("t.line")], rows))]);
  }
  function go(p) { state.page = p; render(); }
  function render() {
    var ready = M.isReady(state.data);
    var side = h("aside", { class: "side" }, [h("div", { class: "brand" }, [t("brand_a") + " ", h("b", {}, t("brand_b"))]), h("button", { class: "lang", onclick: function () { setLang(I.other(state.lang)); } }, t("lang")), h("nav", { class: "nav" }, PAGES.map(function (p) {
      var enabled = p[1] === true || (p[1] === "ready" && ready);
      return h("button", { class: state.page === p[0] ? "on" : "", disabled: !enabled, onclick: function () { go(p[0]); } }, t("page." + p[0]));
    }))]);
    var view;
    if (state.error) view = h("div", { class: "notice" }, t("load_err", state.error));
    else if (!state.data && state.page !== "schedule" && state.page !== "decisions") view = pageFlow();
    else view = ({ flow: pageFlow, overview: pageOverview, fleet: pageFleet, reports: pageReports, proposals: pageProposals, schedule: pageSchedule, decisions: pageDecisions }[state.page] || pageFlow)();
    var root = document.getElementById("app");
    root.replaceChildren(side, h("main", { class: "main" }, view));
  }

  function load() {
    fetch("/api/method/rig_platform.api.overview", { credentials: "same-origin" })
      .then(function (r) { if (!r.ok) throw new Error("Server answered " + r.status); return r.json(); })
      .then(function (j) { state.data = j.message; })
      .catch(function (e) { state.error = e.message; })
      .then(function () { return fetch("/assets/rig_platform/data/schedule.json").then(function (r) { return r.json(); }).then(function (s) { state.schedule = s; }).catch(function () {}); })
      .then(function () { return fetch("/assets/rig_platform/data/items.json").then(function (r) { return r.json(); }).then(function (s) { state.items = s; }).catch(function () {}); })
      .then(function () { if (M.isReady(state.data)) state.page = "overview"; render(); });
  }
  applyLang();
  render();
  load();
})();
