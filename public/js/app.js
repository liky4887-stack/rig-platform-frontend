/* DOM layer. Text is always set with textContent, so data cannot inject markup. */
(function () {
  var M = window.RigModel, I = window.RigI18n;
  var saved = null;
  try { saved = localStorage.getItem("rig_lang"); } catch (e) {}
  var state = { page: "flow", data: null, schedule: null, error: null, lang: saved === "en" || saved === "ar" ? saved : I.DEFAULT };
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
    ["flow", true], ["overview", "ready"], ["fleet", "ready"], ["reports", "ready"], ["proposals", "ready"], ["schedule", true], ["decisions", false], ["billing", false],
  ];

  function kpi(label, value, cls) { return h("div", { class: "card kpi " + (cls || "") }, [h("div", { class: "v" + (value === M.NOT_COMPUTED ? " nc" : "") }, value === M.NOT_COMPUTED ? t("nc") : String(value)), h("div", { class: "l" }, label)]); }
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
      h("div", { class: "card" }, [h("strong", {}, t("ov.fleet")), pageFleetTable()]),
    ]);
  }

  function pageFleetTable() { return table([t("t.rig"), t("t.status"), t("t.pilot")], state.data.rigs.map(function (r) { return [r.rig_name || r.name, pill(r.current_status), r.is_pilot_rig ? t("yes") : ""]; })); }
  function pageFleet() { return h("div", {}, [h("h1", {}, t("fleet.title")), h("p", { class: "sub" }, t("fleet.sub")), h("div", { class: "card" }, pageFleetTable())]); }
  function pageReports() {
    return h("div", {}, [h("h1", {}, t("rep.title")), h("p", { class: "sub" }, t("rep.sub")), h("div", { class: "card" }, table([t("t.date"), t("t.rig"), t("t.tour"), t("t.daywork"), t("t.state"), t("t.fp")], state.data.reports.map(function (r) {
      return [r.report_date, r.rig, r.tour, r.total_daywork == null ? t("nc") : r.total_daywork, r.docstatus === 1 ? t("rep.signed") : r.docstatus === 2 ? t("rep.cancelled") : t("rep.draft"), r.fingerprint || ""];
    })))]);
  }
  function pageProposals() {
    return h("div", {}, [h("h1", {}, t("pr.title")), h("p", { class: "sub" }, t("pr.sub")), h("div", { class: "card" }, table([t("t.proposal"), t("t.requester"), t("t.status"), t("t.ai")], state.data.proposals.map(function (p) { return [p.proposal_text, p.requester, p.status, p.ai_drafted ? t("yes") : t("no")]; })))]);
  }
  function pageSchedule() {
    if (!state.schedule) return h("div", { class: "notice" }, t("sc.missing"));
    var bars = M.ganttBars(state.schedule.rows, state.schedule.months);
    return h("div", {}, [h("h1", {}, t("sc.title")), h("p", { class: "sub" }, t("sc.sub", state.schedule.first_label, state.schedule.last_label, state.schedule.months)),
      h("div", { class: "card gantt" }, [
        h("div", { class: "gaxis" }, [h("span", {}, state.schedule.first_label), h("span", {}, state.schedule.last_label)]),
        h("div", {}, bars.map(function (b, i) {
          var track = h("div", { class: "gtrack" }, h("div", { class: "gbar" + (i % 2 ? " alt" : ""), title: b.dates + " (L" + b.line + ")", style: "inset-inline-start:" + b.left + "%;width:" + b.width + "%" }));
          var label = h("div", { class: "glabel", title: b.label }, [h("strong", {}, b.dates), h("span", { dir: "auto" }, b.label)]);
          return h("div", { class: "grow" }, [label, track]);
        })),
      ]),
      h("div", { class: "card", style: "margin-top:14px" }, table([t("t.dates"), t("t.work"), t("t.line")], state.schedule.rows.map(function (r) { return [r.dates, r.work, "L" + r.line]; })))]);
  }

  function setLang(l) { state.lang = l; try { localStorage.setItem("rig_lang", l); } catch (e) {} applyLang(); render(); }
  function go(p) { state.page = p; render(); }
  function render() {
    var ready = M.isReady(state.data);
    var side = h("aside", { class: "side" }, [h("div", { class: "brand" }, [t("brand_a") + " ", h("b", {}, t("brand_b"))]), h("button", { class: "lang", onclick: function () { setLang(I.other(state.lang)); } }, t("lang")), h("nav", { class: "nav" }, PAGES.map(function (p) {
      var enabled = p[1] === true || (p[1] === "ready" && ready);
      return h("button", { class: state.page === p[0] ? "on" : "", disabled: !enabled, onclick: function () { go(p[0]); } }, t("page." + p[0]));
    }))]);
    var view;
    if (state.error) view = h("div", { class: "notice" }, t("load_err", state.error));
    else if (!state.data && state.page !== "schedule") view = pageFlow();
    else view = ({ flow: pageFlow, overview: pageOverview, fleet: pageFleet, reports: pageReports, proposals: pageProposals, schedule: pageSchedule }[state.page] || pageFlow)();
    var root = document.getElementById("app");
    root.replaceChildren(side, h("main", { class: "main" }, view));
  }

  function load() {
    fetch("/api/method/rig_platform.api.overview", { credentials: "same-origin" })
      .then(function (r) { if (!r.ok) throw new Error("Server answered " + r.status); return r.json(); })
      .then(function (j) { state.data = j.message; })
      .catch(function (e) { state.error = e.message; })
      .then(function () { return fetch("/assets/rig_platform/data/schedule.json").then(function (r) { return r.json(); }).then(function (s) { state.schedule = s; }).catch(function () {}); })
      .then(function () { if (M.isReady(state.data)) state.page = "overview"; render(); });
  }
  applyLang();
  render();
  load();
})();
