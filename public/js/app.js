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
      else if (/^on/.test(k) && typeof attrs[k] === "function") e.addEventListener(k.slice(2), attrs[k]);
      else if (k === "selected") e.selected = !!attrs[k];
      else if (k === "disabled") e.disabled = !!attrs[k];
      else e.setAttribute(k, attrs[k]);
    });
    [].concat(kids === undefined ? [] : kids).forEach(function (c) { e.appendChild(typeof c === "string" || typeof c === "number" ? document.createTextNode(String(c)) : c); });
    return e;
  }

  var maintenance = window.RigMaintenance(h, t, render);

  var PAGES = [
    ["flow", true], ["overview", true], ["fleet", true], ["reports", true], ["proposals", true], ["schedule", true], ["decisions", true], ["tablet", true], ["billing", true], ["automation", true], ["kpi", true], ["operations", true], ["health", true], ["import", true], ["documents", true], ["work", true], ["audit", true], ["rigs", true],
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
      h("button", { class: "btn", onclick: function () { go("overview"); } }, t("flow.open")),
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

  /* Standalone rigs dashboard from the owner's sketch (2026-12-03): a tree on one side, the selected branch on the other.
     Branch order matches the sketch. Grouping is pure (model.js rigsTree); this only renders it. */
  function pageRigs() {
    var o = state.tree, head = [h("h1", {}, t("rt.title")), h("p", { class: "sub" }, t("rt.sub"))];
    if (o.err) return h("div", {}, head.concat(h("div", { class: "notice" }, t("load_err", o.err))));
    if (!o.data) return h("div", {}, head.concat(h("div", { class: "notice" }, t("loading"))));
    var nodes = M.rigsTree(o.data);
    if (!nodes.length) return h("div", {}, head.concat(h("div", { class: "empty" }, t("empty"))));
    if (!o.sel || !nodes.some(function (n) { return n.rig.name === o.sel.rig; })) o.sel = { rig: nodes[0].rig.name, leaf: "books" };
    var cur = nodes.find(function (n) { return n.rig.name === o.sel.rig; });
    function leafBtn(n, leaf, count) {
      return h("button", { "data-leaf": leaf, class: "rt-leaf" + (o.sel.leaf === leaf ? " on" : ""), onclick: function () { o.sel = { rig: n.rig.name, leaf: leaf }; if (leaf === "maintenance") maintenance.load(n.rig.name); render(); } }, t("rt.l." + leaf) + (count === null ? "" : " (" + count + ")"));
    }
    var treeKids = [h("div", { class: "rt-root" }, t("rt.root"))];
    nodes.forEach(function (n) {
      treeKids.push(h("button", { class: "rt-rig" + (o.sel.rig === n.rig.name ? " on" : ""), onclick: function () { o.sel = { rig: n.rig.name, leaf: o.sel.leaf }; if (o.sel.leaf === "maintenance") maintenance.load(n.rig.name); render(); } }, n.rig.rig_name || n.rig.name));
      if (o.sel.rig !== n.rig.name) return;
      treeKids.push(h("div", { class: "rt-grp" }, t("rt.b.equipment")));
      treeKids.push(leafBtn(n, "books", n.books.length), leafBtn(n, "parts", n.parts.length), leafBtn(n, "pms", n.pms.length));
      treeKids.push(h("div", { class: "rt-grp" }, t("rt.b.crew")));
      treeKids.push(leafBtn(n, "onboard", n.crew_on.length), leafBtn(n, "offrig", n.crew_off.length));
      treeKids.push(leafBtn(n, "location", null), leafBtn(n, "status", null), leafBtn(n, "type", null), leafBtn(n, "mr", n.repairs.length), leafBtn(n, "maintenance", null));
    });
    var empty = h("div", { class: "empty" }, t("empty")), leaf = o.sel.leaf, panel = empty;
    if (leaf === "books" && cur.books.length) panel = table([t("dc.t.title"), t("dc.t.kind"), t("dc.t.rev")], cur.books.map(function (b) { return [b.title, b.doc_kind, h("span", { class: "num" }, b.revision || "")]; }));
    else if (leaf === "parts" && cur.parts.length) panel = table([t("op.t.part"), t("op.t.onhand"), t("op.t.level")], cur.parts.map(function (p) { return [p.part_name || p.part_code, h("span", { class: "num" }, p.on_hand), h("span", { class: "num" }, p.reorder_level)]; }));
    else if (leaf === "pms" && cur.pms.length) panel = table([t("op.t.equip"), t("op.t.interval"), t("rt.t.last")], cur.pms.map(function (m) { return [m.equipment, h("span", { class: "num" }, m.interval_hours), m.last_service_date || t("nc")]; }));
    else if (leaf === "onboard" || leaf === "offrig") {
      var cl = leaf === "onboard" ? cur.crew_on : cur.crew_off;
      if (cl.length) panel = table([t("rt.t.name"), t("rt.t.position")], cl.map(function (c) { return [c.person_name, c.position || ""]; }));
    } else if (leaf === "location") panel = h("p", { class: "planline" }, cur.rig.location || t("nc"));
    else if (leaf === "status") panel = h("p", {}, pill(cur.rig.current_status));
    else if (leaf === "type") {
      var tv = cur.rig.rig_type || "";
      // translate the fixed option set; a value outside it (free text later) shows as stored, never a raw i18n key
      panel = h("p", { class: "planline" }, tv ? ((I.S[state.lang] || {})["rt.type." + tv.replace(/\W+/g, "_")] || tv) : t("nc"));
    }
    else if (leaf === "mr" && cur.repairs.length) panel = table([t("t.date"), t("op.t.equip"), t("op.t.down"), t("op.t.cost")], cur.repairs.map(function (r) { return [r.repair_date, r.equipment, h("span", { class: "num" }, r.downtime_hours === null || r.downtime_hours === undefined ? t("nc") : r.downtime_hours), h("span", { class: "num" }, r.repair_cost === null || r.repair_cost === undefined ? t("nc") : r.repair_cost)]; }));
    if (leaf === "maintenance") panel = maintenance.view(cur.rig.name);
    return h("div", {}, head.concat([h("div", { class: "rt-wrap" }, [h("div", { class: "card rt-tree" }, treeKids), h("div", { class: "card rt-panel" }, [h("h3", {}, t("rt.l." + leaf)), panel])])]));
  }
  function pageReports() {
    var rs = M.reportSummary(state.data.reports);
    var body = [h("h1", {}, t("rep.title")), h("p", { class: "sub" }, t("rep.sub")),
      h("div", { class: "cards" }, [kpi(t("rep.k.total"), rs.total), kpi(t("rep.k.signed"), rs.signed, "teal"), kpi(t("rep.k.draft"), rs.draft), kpi(t("rep.k.daywork"), rs.total ? rs.daywork : M.NOT_COMPUTED), kpi(t("rep.k.last"), rs.last_date || M.NOT_COMPUTED)])];
    if (!rs.total) { body.push(h("div", { class: "card empty" }, t("rep.none"))); return h("div", {}, body); }
    body.push(h("div", { class: "btnrow" }, [h("a", { class: "btn alt", id: "x-xlsx", style: "text-decoration:none", href: "/api/method/rig_platform.api.export_reports_xlsx" }, t("ex.xlsx")), h("a", { class: "btn alt", id: "x-csv", style: "text-decoration:none", href: "/api/method/rig_platform.api.export_reports_csv" }, t("ex.csv"))]));
    body.push(h("div", { class: "card" }, table([t("t.date"), t("t.rig"), t("t.tour"), t("t.daywork"), t("t.state"), t("t.fp"), t("tb.photos"), t("ex.xml")], state.data.reports.map(function (r) {
      var st = r.docstatus === 1 ? ["ok", t("rep.signed")] : r.docstatus === 2 ? ["bad", t("rep.cancelled")] : ["warn", t("rep.draft")];
      return [r.report_date, r.rig, r.tour, r.total_daywork == null ? t("nc") : r.total_daywork, h("span", { class: "pill " + st[0] }, st[1]), r.fingerprint ? h("code", { class: "fp" }, r.fingerprint) : "", (state.phc.data ? h("span", { class: "num" }, state.phc.data[String(r.name)] || 0) : ""), r.docstatus === 1 ? h("a", { class: "xml-link", href: "/api/method/rig_platform.api.export_ddr_xml?name=" + encodeURIComponent(r.name) }, "XML") : ""];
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

  function setLang(l) { if (state.page === "tablet" && typeof collect === "function") collect(); state.lang = l; try { localStorage.setItem("rig_lang", l); } catch (e) {} applyLang(); render(); }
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

  var TOURS = ["Tour 1", "Tour 2", "Tour 3"];
  var storage = { get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
  var queue = window.RigOffline.createQueue(storage, "rig_queue");
  var lastSync = null, draftSaved = null;
  try { lastSync = localStorage.getItem("rig_last_sync"); draftSaved = JSON.parse(localStorage.getItem("rig_form_draft") || "null"); } catch (e) {}
  state.tab = { photos: [], photoPending: 0, form: { rig: "", report_date: "", tour: "Tour 1", tour_start: "", tour_end: "", hours_contractor_dp: "", activities: [{}] }, msg: null, errs: [] };
  if (draftSaved && draftSaved.activities && draftSaved.activities.length) state.tab.form = draftSaved;
  document.addEventListener("input", function (e) {
    if (state.page !== "tablet" || !e.target || !/^(f-|a-)/.test(e.target.id || "")) return;
    collect(); try { localStorage.setItem("rig_form_draft", JSON.stringify(state.tab.form)); } catch (x) {}
  });
  document.addEventListener("change", function (e) {
    if (state.page !== "tablet" || !e.target || e.target.id !== "f-photos" || !window.RigPhotos) return;
    var files = [].slice.call(e.target.files || []), room = window.RigPhotos.canAdd(state.tab.photos.length, files.length);
    collect();
    files.slice(0, room).reduce(function (p, f) { return p.then(function () { return window.RigPhotos.compress(f).then(function (b) { state.tab.photos.push(b); }); }); }, Promise.resolve())
      .catch(function () { state.tab.msg = { bad: true, text: t("tb.photo_bad") }; }).then(function () { if (files.length > room) state.tab.msg = { bad: true, text: t("tb.photo_max", window.RigPhotos.MAX_PHOTOS) }; render(); });
  });
  function refreshPhotoPending() { if (!window.RigPhotos || !window.indexedDB) return; window.RigPhotos.all().then(function (r) { state.tab.photoPending = r.length; if (state.page === "tablet") render(); }).catch(function () {}); }
  function sendOne(r) {
    var body = new URLSearchParams(); Object.keys(r).forEach(function (k) { body.append(k, r[k]); });
    return fetch("/api/method/rig_platform.api.receive_report", { method: "POST", credentials: "same-origin", headers: { "X-Frappe-CSRF-Token": window.rig_csrf || "", Accept: "application/json" }, body: body })
      .then(function (res) { if (!res.ok) throw new Error("HTTP " + res.status); return res.json(); }).then(function (j) { return j.message; });
  }
  function syncNow() {
    return queue.sync(sendOne).then(function (o) { if (!o.stopped && window.RigPhotos && window.indexedDB) return window.RigPhotos.syncAll(window.rig_csrf).then(function (ps) { o.photo_rejected = ps.rejected || []; return o; }, function () { return o; }); return o; }).then(function (o) { refreshPhotoPending(); if (!o.stopped) { lastSync = new Date().toISOString(); try { localStorage.setItem("rig_last_sync", lastSync); } catch (x) {} } state.tab.msg = o.stopped ? { bad: true, text: t("tb.stopped") } : o.photo_rejected && o.photo_rejected.length ? { bad: true, text: t("tb.photo_rej", o.photo_rejected.map(function (c) { return t("tb.photo_rej." + c) === ("tb.photo_rej." + c) ? c : t("tb.photo_rej." + c); }).join(", ")) } : { text: t("tb.ok", o.stored, o.duplicate, o.conflict) }; render(); });
  }
  function collect() {
    var g = function (id) { var e = document.getElementById(id); return e ? e.value : ""; }, f = state.tab.form;
    f.rig = g("f-rig"); f.report_date = g("f-date"); f.tour = g("f-tour") || f.tour; f.tour_start = g("f-start"); f.tour_end = g("f-end"); f.hours_contractor_dp = g("f-hours");
    f.activities = f.activities.map(function (_, i) { return { start_time: g("a-start-" + i), end_time: g("a-end-" + i), operation_code: g("a-code-" + i), remarks: g("a-rem-" + i) }; });
  }
  function fieldRow(label, id, type, val, extra) { return h("label", { class: "fld" }, [h("span", {}, label), h("input", Object.assign({ id: id, type: type, value: val || "" }, extra || {}))]); }
  function pageTablet() {
    var f = state.tab.form, rigs = (state.data && state.data.rigs) || [];
    var rigSel = h("select", { id: "f-rig" }, [h("option", { value: "" }, "")].concat(rigs.map(function (r) { var o = h("option", { value: r.name }, r.rig_name || r.name); if (r.name === f.rig) o.selected = true; return o; })));
    var tourSel = h("select", { id: "f-tour" }, TOURS.map(function (x) { var o = h("option", { value: x }, x); if (x === f.tour) o.selected = true; return o; }));
    var acts = f.activities.map(function (a, i) {
      return h("div", { class: "actrow" }, [fieldRow(t("tb.a.start"), "a-start-" + i, "datetime-local", a.start_time), fieldRow(t("tb.a.end"), "a-end-" + i, "datetime-local", a.end_time), fieldRow(t("tb.a.code"), "a-code-" + i, "number", a.operation_code, { min: "1", step: "1" }), fieldRow(t("tb.a.rem"), "a-rem-" + i, "text", a.remarks)]);
    });
    var errs = state.tab.errs.map(function (k) { var p = k.split(":"); return h("div", { class: "notice" }, t("tb.err." + p[0], p[1] === undefined ? "" : String(Number(p[1]) + 1))); });
    function submit() {
      collect(); state.tab.errs = M.validateForm(f); state.tab.msg = null;
      if (state.tab.errs.length) { render(); return; }
      var id = "tab-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8);
      queue.add(M.buildReport(f, id)); state.tab.msg = { text: t("tb.saved_local") };
      var ph = state.tab.photos; state.tab.photos = [];
      var stored = window.RigPhotos && window.indexedDB ? ph.reduce(function (p, b, i) { return p.then(function () { return window.RigPhotos.put(id, i, b); }); }, Promise.resolve()) : Promise.resolve();
      f.activities = [{}]; f.tour_start = f.tour_end = f.hours_contractor_dp = ""; try { localStorage.removeItem("rig_form_draft"); } catch (x) {} stored.catch(function () {}).then(function () { render(); return syncNow(); });
    }
    return h("div", {}, [h("h1", {}, t("tb.title")), h("p", { class: "sub" }, t("tb.sub")), h("div", { class: "card form" }, [].concat(errs, [
      h("div", { class: "grid2" }, [h("label", { class: "fld" }, [h("span", {}, t("tb.rig")), rigSel]), fieldRow(t("tb.date"), "f-date", "date", f.report_date), h("label", { class: "fld" }, [h("span", {}, t("tb.tour")), tourSel]), fieldRow(t("tb.hours"), "f-hours", "number", f.hours_contractor_dp, { min: "0", step: "0.25" }), fieldRow(t("tb.start"), "f-start", "datetime-local", f.tour_start), fieldRow(t("tb.end"), "f-end", "datetime-local", f.tour_end)]),
      h("h3", {}, t("tb.acts"))], acts, [
      h("div", { class: "photos" }, [h("h3", {}, t("tb.photos")), h("input", { id: "f-photos", type: "file", accept: "image/*", multiple: "multiple" }), h("p", { class: "sub", id: "tb-photo-n" }, t("tb.photo_n", state.tab.photos.length, (window.RigPhotos || {}).MAX_PHOTOS || 5, state.tab.photoPending)), h("p", { class: "sub" }, t("tb.photo_note"))]),
      h("div", { class: "btnrow" }, [h("button", { class: "btn alt", id: "b-add", onclick: function () { collect(); f.activities.push({}); render(); } }, t("tb.addrow")), h("button", { class: "btn", id: "b-save", onclick: submit }, t("tb.save")), h("button", { class: "btn alt", id: "b-sync", onclick: function () { syncNow(); } }, t("tb.sendnow"))]),
      h("p", { class: "sub", id: "tb-pending" }, t("tb.pending", queue.pending().length) + " | " + t("tb.lastsync", lastSync ? lastSync.slice(0, 16).replace("T", " ") : t("tb.never"))),
      h("p", { class: "sub" }, t("tb.autosave")),
      state.tab.msg ? h("div", { class: "notice" + (state.tab.msg.bad ? "" : " okmsg"), id: "tb-msg" }, state.tab.msg.text) : h("span")]))]);
  }

  state.bill = { data: null, ext: "", thr: "", res: null, err: null };
  function loadBilling() {
    fetch("/api/method/rig_platform.api.billing_summary", { credentials: "same-origin" })
      .then(function (r) { if (!r.ok) throw new Error("Server answered " + r.status); return r.json(); })
      .then(function (j) { state.bill.data = j.message; }).catch(function (e) { state.bill.err = e.message; }).then(function () { if (state.page === "billing") render(); });
  }
  function pageBilling() {
    var b = state.bill;
    if (b.err) return h("div", { class: "notice" }, t("load_err", b.err));
    if (!b.data) return h("div", { class: "notice" }, t("loading"));
    var d = b.data, nc = t("nc");
    var rows = d.rows.map(function (r) { return [r.rig, r.rate_tier, h("span", { class: "num" }, r.hours), r.rate === null ? nc : h("span", { class: "num" }, r.rate), r.amount === null ? nc : h("span", { class: "num" }, r.amount)]; });
    var verdict = null;
    if (b.res) {
      verdict = !d.amount_complete || b.res.pct === null ? [t("bl.par.na"), "idle"] : [t("bl.par.diff", b.res.pct), b.res.within === null ? "idle" : b.res.within ? "ok" : "bad"];
    }
    var extIn = h("input", { id: "p-ext", type: "number", step: "any", value: b.ext }), thrIn = h("input", { id: "p-thr", type: "number", min: "0", step: "any", value: b.thr });
    var calc = function () { b.ext = extIn.value; b.thr = thrIn.value; b.res = M.parallelDiff(d.amount_complete ? d.total_amount : null, b.ext, b.thr); render(); };
    var tail = [];
    if (verdict) {
      tail.push(h("span", { class: "pill " + verdict[1], id: "p-res" }, verdict[0]));
      if (d.amount_complete && b.res.pct !== null) tail.push(h("span", { class: "pill " + (b.res.within === null ? "idle" : b.res.within ? "ok" : "bad") }, b.res.within === null ? t("bl.par.nothr") : b.res.within ? t("bl.par.in") : t("bl.par.out")));
    }
    return h("div", {}, [h("h1", {}, t("bl.title")), h("p", { class: "sub" }, t("bl.sub")),
      h("div", { class: "cards" }, [kpi(t("bl.k.hours"), d.total_hours, "teal"), kpi(t(d.amount_complete ? "bl.k.amount" : "bl.k.amount_part"), d.total_amount === null ? M.NOT_COMPUTED : d.total_amount), kpi(t("bl.k.norate"), d.rows_without_rate, d.rows_without_rate ? "coral" : "")]),
      d.rows.length && !d.amount_complete ? h("div", { class: "notice" }, t("bl.partial")) : "",
      h("div", { class: "card" }, d.rows.length ? table([t("t.rig"), t("bl.t.tier"), t("bl.t.hours"), t("bl.t.rate"), t("bl.t.amount")], rows) : h("div", { class: "empty" }, t("bl.none"))),
      h("div", { class: "card form", style: "margin-top:14px" }, [h("h3", {}, t("bl.par.title")), h("p", { class: "sub" }, t("bl.par.sub")),
        h("div", { class: "grid2" }, [h("label", { class: "fld" }, [h("span", {}, t("bl.par.ext")), extIn]), h("label", { class: "fld" }, [h("span", {}, t("bl.par.thr")), thrIn])]),
        h("div", { class: "btnrow" }, [h("button", { class: "btn", id: "p-calc", onclick: calc }, t("bl.par.calc"))].concat(tail))])]);
  }

  state.auto = { data: null, kind: "daily", err: null, runErr: null };
  function loadAuto() {
    fetch("/api/method/rig_platform.api.automation_overview", { credentials: "same-origin" })
      .then(function (r) { if (!r.ok) throw new Error("Server answered " + r.status); return r.json(); })
      .then(function (j) { state.auto.data = j.message; state.auto.err = null; }).catch(function (e) { state.auto.err = e.message; }).then(function () { if (state.page === "automation") render(); });
  }
  function runAuto() {
    var k = state.auto.kind === "daily" ? "Daily" : "Weekly", body = new URLSearchParams(); body.append("kind", k);
    fetch("/api/method/rig_platform.api.run_rollup", { method: "POST", credentials: "same-origin", headers: { "X-Frappe-CSRF-Token": window.rig_csrf || "", Accept: "application/json" }, body: body })
      .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); }).then(function () { state.auto.runErr = null; loadAuto(); })
      .catch(function (e) { state.auto.runErr = e.message; render(); });
  }
  function pageAutomation() {
    var a = state.auto, head = [h("h1", {}, t("au.title")), h("p", { class: "sub" }, t("au.sub")), h("div", { class: "notice okmsg", id: "au-boundary" }, t("au.boundary"))];
    if (a.err) return h("div", {}, head.concat(h("div", { class: "notice" }, t("load_err", a.err))));
    if (!a.data) return h("div", {}, head.concat(h("div", { class: "notice" }, t("loading"))));
    var rec = a.data[a.kind], tabs = h("div", { class: "btnrow" }, ["daily", "weekly"].map(function (k) { return h("button", { class: "btn" + (a.kind === k ? "" : " alt"), id: "au-" + k, onclick: function () { a.kind = k; render(); } }, t("au." + k)); }).concat(
      a.data.can_run ? [h("button", { class: "btn", id: "au-run", onclick: runAuto }, t("au.run"))] : [h("span", { class: "sub" }, t("au.can_not"))]));
    var out = head.concat([tabs]);
    if (a.kind === "weekly") out.push(h("div", { class: "btnrow" }, [h("a", { class: "btn alt", id: "x-pack", style: "text-decoration:none", href: "/api/method/rig_platform.api.weekly_pack_pdf" }, t("ex.pack")), h("span", { class: "sub" }, t("ex.pack_note"))]));
    if (a.runErr) out.push(h("div", { class: "notice" }, t("au.run_err", a.runErr)));
    if (!rec) { out.push(h("div", { class: "card empty" }, t("au.none"))); return h("div", {}, out); }
    var s = rec.summary, sevCls = { high: "bad", medium: "warn", info: "idle" }, roleName = function (r) { return r === "Rig Company Man" ? t("role.cm") : t("role.ap"); };
    var count = function (code) { var x = s.alerts.filter(function (y) { return y.code === code; })[0]; return x ? x.count : 0; };
    out.push(h("p", { class: "sub" }, t("au.period", s.period_start, s.period_end) + " | " + t("au.gen", String(rec.generated_on).slice(0, 16))));
    out.push(h("div", { class: "cards" }, [kpi(t("au.k.alerts"), s.alerts.length, s.alerts.length ? "coral" : "teal"), kpi(t("au.k.missing"), s.missing_reports.length), kpi(t("au.k.drafts"), s.unsigned_drafts.length), kpi(t("au.k.overdue"), s.overdue_items.length), kpi(t("au.k.pending"), s.proposals_pending)]));
    out.push(h("div", { class: "card form" }, [h("h3", {}, t("au.alerts"))].concat(s.alerts.length ? s.alerts.map(function (x) {
      return h("div", { class: "alertrow" }, [h("span", { class: "pill " + sevCls[x.severity] }, t("sev." + x.severity)), h("span", { dir: "auto" }, t("alert." + x.code)), h("span", { class: "num" }, x.count), h("span", { class: "sub" }, t("au.to", x.roles.map(roleName).join("، ")))]);
    }) : [h("div", { class: "empty" }, t("au.noalerts"))])));
    var hrs = Object.keys(s.hours_per_rig).map(function (k) { return [k, h("span", { class: "num" }, s.hours_per_rig[k])]; });
    var mix = Object.keys(s.status_mix).map(function (k) { return [k === "none" ? t("none") : t("st." + k), h("span", { class: "num" }, s.status_mix[k])]; });
    var miss = s.missing_reports.slice(0, 12).map(function (m) { return [m.rig, h("span", { class: "num" }, m.date), h("span", { class: "num" }, m.tour)]; });
    var aging = Object.keys(s.draft_aging).map(function (k) { return [h("span", { class: "num" }, k), h("span", { class: "num" }, s.draft_aging[k])]; });
    var over = s.overdue_items.slice(0, 8).map(function (i) { return [i.id, h("span", { dir: "auto" }, i.title), h("span", { class: "num" }, i.due)]; });
    var b = s.billing;
    out.push(h("div", { class: "grid2 wide" }, [
      h("div", { class: "card form" }, [h("h3", {}, t("au.h.hours")), hrs.length ? table([t("t.rig"), t("bl.t.hours")], hrs) : h("div", { class: "empty" }, t("au.nohours"))]),
      h("div", { class: "card form" }, [h("h3", {}, t("au.h.mix")), table([t("t.status"), "#"], mix)]),
      h("div", { class: "card form" }, [h("h3", {}, t("au.h.missing")), miss.length ? table([t("t.rig"), t("t.date"), t("t.tour")], miss) : h("div", { class: "empty" }, t("au.noalerts")), s.missing_reports.length > 12 ? h("p", { class: "sub" }, t("au.more", s.missing_reports.length - 12)) : ""]),
      h("div", { class: "card form" }, [h("h3", {}, t("au.h.aging")), table([t("t.date"), "#"], aging), h("h3", { style: "margin-top:14px" }, t("au.h.bill")), h("p", { class: "sub" }, t("au.bill_line", b.total_hours === null ? t("nc") : b.total_hours, b.total_amount === null ? t("nc") : b.total_amount))]),
    ]));
    out.push(h("div", { class: "card form", style: "margin-top:14px" }, [h("h3", {}, t("au.h.overdue")), over.length ? table([t("t.id"), t("t.title"), t("t.due")], over) : h("div", { class: "empty" }, t("au.noalerts")), s.overdue_items.length > 8 ? h("p", { class: "sub" }, t("au.more", s.overdue_items.length - 8)) : "", h("p", { class: "sub" }, t("au.tracker"))]));
    return h("div", {}, out);
  }

  state.kpi = { data: null, err: null }; state.ops = { data: null, err: null }; state.health = { data: null, err: null }; state.docs = { data: null, err: null }; state.work = { data: null, err: null }; state.audit = { data: null, err: null }; state.qual = { data: null, err: null }; state.phc = { data: null, err: null }; state.tree = { data: null, err: null, sel: null }; state.wit = { text: "", res: null, msg: null }; state.imp = { dt: "Rig", text: "", res: null, msg: null, can: false };
  function getJson(method, key) {
    fetch("/api/method/rig_platform.api." + method, { credentials: "same-origin" })
      .then(function (r) { if (!r.ok) throw new Error("Server answered " + r.status); return r.json(); })
      .then(function (j) { state[key].data = j.message; state[key].err = null; }).catch(function (e) { state[key].err = e.message; }).then(function () { render(); });
  }
  function deskLink(path, label) { return h("a", { class: "btn alt", href: "/app/" + path, style: "display:inline-block;text-decoration:none" }, label); }
  function pct(v) { return v === null || v === undefined ? t("nc") : h("span", { class: "num" }, v + "%"); }
  function pageKpi() {
    var k = state.kpi, head = [h("h1", {}, t("kpi.title")), h("p", { class: "sub" }, t("kpi.sub"))];
    if (k.err) return h("div", {}, head.concat(h("div", { class: "notice" }, t("load_err", k.err))));
    if (!k.data) return h("div", {}, head.concat(h("div", { class: "notice" }, t("loading"))));
    var f = k.data.fleet;
    if (!k.data.mapped_codes) head.push(h("div", { class: "notice" }, t("kpi.nomap")));
    else if (f.unmapped) head.push(h("div", { class: "notice" }, t("kpi.partial")));
    var rows = Object.keys(k.data.rigs).map(function (r) { var x = k.data.rigs[r]; return [r, pct(x.utilisation_pct), pct(x.npt_pct), h("span", { class: "num" }, x.Productive), h("span", { class: "num" }, x.Standby), h("span", { class: "num" }, x.Down), h("span", { class: "num" }, x.Other), h("span", { class: "num" }, x.unmapped), h("span", { class: "num" }, x.logged_hours)]; });
    return h("div", {}, head.concat([h("div", { class: "cards" }, [kpi(t("kpi.k.util"), f.utilisation_pct === null ? M.NOT_COMPUTED : f.utilisation_pct + "%", "teal"), kpi(t("kpi.k.npt"), f.npt_pct === null ? M.NOT_COMPUTED : f.npt_pct + "%", "coral"), kpi(t("kpi.k.logged"), f.logged_hours), kpi(t("kpi.k.unmapped"), f.unmapped)]),
      h("div", { class: "card" }, rows.length ? table([t("t.rig"), t("kpi.t.util"), t("kpi.t.npt"), t("kpi.t.prod"), t("kpi.t.standby"), t("kpi.t.down"), t("kpi.t.other"), t("kpi.t.unmapped"), t("bl.t.hours")], rows) : h("div", { class: "empty" }, t("empty"))),
      h("div", { class: "btnrow" }, [deskLink("code-class", t("kpi.desk"))])]));
  }
  var STP = { ok: "ok", valid: "ok", soon: "warn", expiring: "warn", due: "bad", expired: "bad", unknown: "idle" };
  function stPill(s, low) { return h("span", { class: "pill " + (low ? "bad" : STP[s] || "idle") }, t("op." + (low ? "low" : s === "ok" ? "okk" : s))); }
  function pageHealth() {
    var o = state.health, head = [h("h1", {}, t("hl.title")), h("p", { class: "sub" }, t("hl.sub"))];
    if (o.err) return h("div", {}, head.concat(h("div", { class: "notice" }, t("load_err", o.err))));
    if (!o.data) return h("div", {}, head.concat(h("div", { class: "notice" }, t("loading"))));
    var rows = o.data.checks.map(function (c) { return [t("hl.c." + c.code), c.value === null || c.value === undefined ? t("nc") : h("span", { class: "num" }, c.value), h("span", { class: "pill " + (c.status === "ok" ? "ok" : c.status === "bad" ? "bad" : "warn") }, t("hl.s." + c.status))]; });
    return h("div", {}, head.concat([h("p", { class: "sub" }, t("op.asof", o.data.as_of)), h("div", { class: "card form" }, [table([t("hl.t.check"), t("hl.t.value"), t("t.state")], rows), h("p", { class: "sub" }, t("hl.note"))]), qualityCard()]));
  }
  function qualityCard() {
    var q = state.qual, body;
    if (q.err) body = h("div", { class: "notice" }, t("load_err", q.err));
    else if (!q.data) body = h("div", { class: "notice" }, t("loading"));
    else {
      var n = function (v, suf) { return v === null || v === undefined ? t("nc") : h("span", { class: "num" }, v + (suf || "")); };
      body = h("div", {}, [table([t("t.rig"), t("t.state"), t("dq.t.reports"), t("dq.t.expected"), t("dq.t.cov"), t("dq.t.signed"), t("dq.t.score")], q.data.rigs.map(function (x) { return [x.rig, x.status === "none" ? t("none") : t("st." + x.status), n(x.reports), n(x.expected), n(x.coverage_pct, "%"), n(x.signed_pct, "%"), n(x.score, "%")]; })), h("p", { class: "sub" }, t("dq.note", q.data.window_days))]);
    }
    return h("div", { class: "card form", style: "margin-top:14px" }, [h("h3", {}, t("dq.title")), body]);
  }
  function pageAudit() {
    var o = state.audit, head = [h("h1", {}, t("au2.title")), h("p", { class: "sub" }, t("au2.sub"))];
    if (o.err) return h("div", {}, head.concat(h("div", { class: "notice" }, t("load_err", o.err))));
    if (!o.data) return h("div", {}, head.concat(h("div", { class: "notice" }, t("loading"))));
    var rows = o.data.rows.map(function (x) { return [h("span", { class: "num" }, x.when), h("span", { dir: "ltr" }, x.who), x.doctype, x.name, h("span", { dir: "ltr" }, x.fields.join(", "))]; });
    return h("div", {}, head.concat([h("div", { class: "card form" }, [table([t("au2.t.when"), t("au2.t.who"), t("au2.t.type"), t("au2.t.name"), t("au2.t.fields")], rows), h("p", { class: "sub" }, t("au2.tracked", o.data.tracked.length))])]));
  }
  var IMPORT_TYPES = ["Rig", "Rate Tier", "Code Class", "Crew Certificate", "Spare Part"];
  var IMPORT_HEAD = { "Rig": "rig_name,current_status,is_pilot_rig", "Rate Tier": "tier_name,rate", "Code Class": "code,activity_class", "Crew Certificate": "person_name,certificate_kind,certificate_number,expiry_date,rig", "Spare Part": "part_code,part_name,rig,on_hand,reorder_level,unit_cost" };
  function runImport(commit) {
    var body = new URLSearchParams({ doctype: state.imp.dt, text: state.imp.text, commit: commit ? "1" : "0" });
    fetch("/api/method/rig_platform.api.import_csv", { method: "POST", credentials: "same-origin", headers: { "X-Frappe-CSRF-Token": window.rig_csrf || "" }, body: body })
      .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.exception || ("Server answered " + r.status)); return j; }); })
      .then(function (j) { state.imp.res = j.message; state.imp.msg = null; }).catch(function (e) { state.imp.res = null; state.imp.msg = e.message; }).then(render);
  }
  var DOCST = { valid: "ok", expiring: "warn", expired: "bad", no_expiry: "idle" };
  function pageWork() {
    var o = state.work, head = [h("h1", {}, t("wk.title")), h("p", { class: "sub" }, t("wk.sub"))];
    if (o.err) return h("div", {}, head.concat(h("div", { class: "notice" }, t("load_err", o.err))));
    if (!o.data) return h("div", {}, head.concat(h("div", { class: "notice" }, t("loading"))));
    var d = o.data, sevc = { high: "bad", medium: "warn", info: "idle" };
    var card = function (title, body) { return h("div", { class: "card form", style: "margin-bottom:14px" }, [h("h3", {}, title), body]); };
    var out = head.concat([h("p", { class: "sub" }, t("wk.role." + d.role) + " | " + t("op.asof", d.as_of))]);
    out.push(card(t("wk.alerts"), d.alerts.length ? table([t("wk.t.alert"), t("op.t.count"), t("wk.t.sev")], d.alerts.map(function (a) { return [t("alert." + a.code), h("span", { class: "num" }, a.count), h("span", { class: "pill " + sevc[a.severity] }, t("wk.sev." + a.severity))]; })) : h("div", { class: "empty" }, t("wk.none"))));
    if (d.missing) out.push(card(t("wk.missing", d.missing_total), d.missing.length ? table([t("t.date"), t("t.rig"), t("t.tour")], d.missing.map(function (m) { return [m.date, m.rig, m.tour]; })) : h("div", { class: "empty" }, t("wk.none"))));
    if (d.drafts) out.push(card(t("wk.drafts"), d.drafts.length ? table([t("t.date"), t("t.rig"), t("t.tour"), t("wk.t.age")], d.drafts.map(function (m) { return [m.date, m.rig, m.tour, h("span", { class: "num" }, m.age_days)]; })) : h("div", { class: "empty" }, t("wk.none"))));
    if (d.overdue) out.push(card(t("wk.overdue", d.overdue_total) + " | " + t("wk.pending", d.proposals_pending), d.overdue.length ? table(["ID", t("t.title"), t("wk.t.due")], d.overdue.map(function (m) { return [m.id, h("span", { dir: "auto" }, m.title), h("span", { class: "num" }, m.due)]; })) : h("div", { class: "empty" }, t("wk.none"))));
    return h("div", {}, out);
  }
  function pageDocuments() {
    var o = state.docs, head = [h("h1", {}, t("dc.title")), h("p", { class: "sub" }, t(state.clientOnly ? "dc.sub_client" : "dc.sub"))];
    if (o.err) return h("div", {}, head.concat(h("div", { class: "notice" }, t("load_err", o.err))));
    if (!o.data) return h("div", {}, head.concat(h("div", { class: "notice" }, t("loading"))));
    var rows = o.data.rows.map(function (x) { return [x.title, x.doc_kind, h("span", { class: "num" }, x.revision), x.valid_until ? h("span", { class: "num" }, x.valid_until) : t("dc.noexp"), h("span", { class: "pill " + DOCST[x.status] }, t("dc.s." + x.status)), x.file ? h("a", { href: x.file }, t("dc.open")) : ""]; });
    return h("div", {}, head.concat([h("p", { class: "sub" }, t("op.asof", o.data.as_of)), h("div", { class: "card form" }, [table([t("dc.t.title"), t("dc.t.kind"), t("dc.t.rev"), t("dc.t.valid"), t("t.state"), t("dc.t.file")], rows)].concat(state.clientOnly ? [] : [h("div", { class: "btnrow" }, [deskLink("controlled-document", t("op.desk"))])]))]));
  }
  function runWitsml() {
    var body = new URLSearchParams({ text: state.wit.text });
    fetch("/api/method/rig_platform.api.witsml_preview", { method: "POST", credentials: "same-origin", headers: { "X-Frappe-CSRF-Token": window.rig_csrf || "" }, body: body })
      .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.exception || ("Server answered " + r.status)); return j; }); })
      .then(function (j) { state.wit.res = j.message; state.wit.msg = null; }).catch(function (e) { state.wit.res = null; state.wit.msg = e.message; }).then(render);
  }
  function witsmlCard() {
    var w = state.wit, out = [];
    if (w.msg) out.push(h("div", { class: "notice" }, t("load_err", w.msg)));
    if (w.res && !w.res.ok) out.push(h("div", { class: "notice" }, t("wi.e." + w.res.error)));
    if (w.res && w.res.ok) w.res.logs.forEach(function (l) {
      out.push(h("p", { class: "sub" }, t("wi.log", l.name || "-", l.rows)));
      out.push(table([t("wi.t.curve"), t("wi.t.unit"), t("wi.t.count"), t("wi.t.min"), t("wi.t.max"), t("wi.t.last")], l.curves.map(function (c) { var n = function (v) { return h("span", { class: "num" }, v === null ? t("nc") : v); }; return [h("span", { dir: "ltr" }, c.mnemonic), c.unit, n(c.count), n(c.min), n(c.max), n(c.last)]; })));
    });
    if (w.res && w.res.ok) {
      if (!w.res.mapped.length) out.push(h("p", { class: "sub" }, t("wi.nomap")));
      else { out.push(h("p", { class: "sub" }, t("wi.map"))); out.push(table([t("wi.t.curve"), t("wi.t.unit"), t("wi.t.min"), t("wi.t.max"), t("wi.t.last")], w.res.mapped.map(function (m) { var n = function (v) { return h("span", { class: "num" }, v === null ? t("wi.nf") : v); }; return [m.platform_field + " = " + m.mnemonic, m.unit || "", n(m.min), n(m.max), n(m.last)]; }))); }
    }
    var ta = h("textarea", { rows: 6, dir: "ltr", id: "wi-text", style: "width:100%;font-family:monospace", placeholder: "<logs><log>...</log></logs>", oninput: function (e) { w.text = e.target.value; } }, w.text);
    return h("div", { class: "card form", style: "margin-top:14px" }, [h("h3", {}, t("wi.title")), h("p", { class: "sub" }, t("wi.sub")), ta, h("div", { class: "btnrow" }, [h("button", { class: "btn alt", id: "wi-run", onclick: runWitsml }, t("wi.run"))])].concat(out));
  }
  function pageImport() {
    var im = state.imp, head = [h("h1", {}, t("im.title")), h("p", { class: "sub" }, t("im.sub"))];
    var sel = h("select", { onchange: function (e) { im.dt = e.target.value; im.res = null; render(); } }, IMPORT_TYPES.map(function (x) { return h("option", { value: x, selected: x === im.dt }, x); }));
    var ta = h("textarea", { rows: 8, dir: "ltr", style: "width:100%;font-family:monospace", placeholder: IMPORT_HEAD[im.dt], oninput: function (e) { im.text = e.target.value; } }, im.text);
    var res = im.res, out = [];
    if (im.msg) out.push(h("div", { class: "notice" }, t("load_err", im.msg)));
    if (res) {
      if (res.errors.length) out.push(table([t("im.t.line"), t("im.t.field"), t("im.t.problem")], res.errors.map(function (e) { return [e.line, e.field || "", t("im.e." + e.code)]; })));
      else out.push(h("div", { class: "notice ok" }, res.inserted ? t("im.done", res.inserted) : t("im.valid", res.count)));
    }
    return h("div", {}, head.concat([h("div", { class: "card form" }, [h("label", {}, t("im.type")), sel, h("p", { class: "sub", dir: "ltr" }, t("im.cols") + " " + IMPORT_HEAD[im.dt]), ta,
      h("div", { class: "btnrow" }, [h("button", { class: "btn alt", onclick: function () { runImport(false); } }, t("im.check")), h("button", { class: "btn", disabled: !(res && !res.errors.length && !res.inserted), onclick: function () { runImport(true); } }, t("im.commit"))]), ].concat(out)), witsmlCard()]));
  }
  function pageOperations() {
    var o = state.ops, head = [h("h1", {}, t("op.title")), h("p", { class: "sub" }, t("op.sub"))];
    if (o.err) return h("div", {}, head.concat(h("div", { class: "notice" }, t("load_err", o.err))));
    if (!o.data) return h("div", {}, head.concat(h("div", { class: "notice" }, t("loading"))));
    var d = o.data, sec = function (title, tbl, path) { return h("div", { class: "card form", style: "margin-bottom:14px" }, [h("h3", {}, title), tbl, h("div", { class: "btnrow" }, [deskLink(path, t("op.desk"))])]); };
    var n = function (v) { return h("span", { class: "num" }, v === null || v === undefined ? t("nc") : v); };
    var sp = d.spares.map(function (x) { return [x.part_code, x.part_name || "", x.rig || "", n(x.on_hand), n(x.reorder_level), n(x.value), stPill(x.low ? "" : "ok", x.low)]; });
    var mt = d.maintenance.map(function (x) { return [x.rig, x.equipment + (x.asset_name ? " (" + x.asset_name + ")" : ""), n(x.hours_since), n(x.interval_hours), n(x.pct === null ? null : x.pct + "%"), stPill(x.status)]; });
    var ce = d.certs.map(function (x) { return [x.person_name, x.certificate_kind, h("span", { class: "num" }, x.expiry_date), n(x.days_left), stPill(x.status)]; });
    var empty = h("div", { class: "empty" }, t("op.empty"));
    var hs = d.hse, hseRows = Object.keys(hs.by_kind).map(function (k) { return [k, n(hs.by_kind[k])]; });
    var rep = d.repeat_failures.map(function (x) { return [x.rig, x.equipment, n(x.count)]; });
    var rc = Object.keys(d.repair_costs).map(function (k) { var x = d.repair_costs[k]; return [k, n(x.repairs), n(x.cost || null), n(x.without_cost), n(x.downtime_hours)]; });
    return h("div", {}, head.concat([h("p", { class: "sub" }, t("op.asof", d.as_of)),
      sec(t("op.h.spares"), sp.length ? table([t("op.t.part"), t("t.title"), t("t.rig"), t("op.t.onhand"), t("op.t.level"), t("op.t.value"), t("t.state")], sp) : empty, "spare-part"),
      sec(t("op.h.maint"), mt.length ? table([t("t.rig"), t("op.t.equip"), t("op.t.hours"), t("op.t.interval"), "%", t("t.state")], mt) : empty, "maintenance-rule"),
      sec(t("op.h.hse"), h("div", {}, [h("div", { class: "cards" }, [kpi(t("op.hse.total"), hs.total), kpi(t("op.hse.lost"), hs.lost_days), kpi(t("op.hse.since"), hs.days_since_lost_time === null ? t("op.hse.norec") : hs.days_since_lost_time), kpi(t("op.hse.open"), hs.open, hs.open ? "coral" : "")]), table([t("op.hse_kind"), t("op.t.count")], hseRows), h("p", { class: "sub" }, t("op.hse_note"))]), "hse-incident"),
      sec(t("op.h.repeat"), rep.length ? table([t("t.rig"), t("op.t.equip"), t("op.t.count")], rep) : h("div", { class: "empty" }, t("op.repeat_none")), "repair-log"),
      sec(t("op.h.repairs"), rc.length ? table([t("t.rig"), t("op.t.repairs"), t("op.t.cost"), t("op.t.nocost"), t("op.t.down")], rc) : empty, "repair-log"),
      sec(t("op.h.certs"), ce.length ? table([t("op.t.person"), t("op.t.cert"), t("op.t.expiry"), t("op.t.left"), t("t.state")], ce) : empty, "crew-certificate")]));
  }
  function go(p) { if (p === "rigs") getJson("rigs_tree", "tree"); if (p === "kpi") getJson("npt_summary", "kpi"); if (p === "health") getJson("system_health", "health"); if (p === "documents") getJson("documents_overview", "docs"); if (p === "work") getJson("my_work", "work"); if (p === "audit") getJson("change_log", "audit"); if (p === "health") getJson("quality_summary", "qual"); if (p === "reports") getJson("report_photo_counts", "phc"); if (p === "operations") getJson("operations_overview", "ops"); if (p === "automation") loadAuto(); if (p === "billing") loadBilling(); state.page = p; render(); }
  function render() {
    var ready = M.isReady(state.data);
    var side = h("aside", { class: "side" }, [h("div", { class: "brand" }, [t("brand_a") + " ", h("b", {}, t("brand_b"))]), h("button", { class: "lang", onclick: function () { setLang(I.other(state.lang)); } }, t("lang")), h("nav", { class: "nav" }, PAGES.filter(function (p) { return !state.clientOnly || p[0] === "documents"; }).map(function (p) {
      var enabled = p[1] === true || (p[1] === "ready" && ready);
      return h("button", { "data-page": p[0], class: state.page === p[0] ? "on" : "", disabled: !enabled, onclick: function () { go(p[0]); } }, t("page." + p[0]));
    }))]);
    var view, gated = { overview: 1, proposals: 1, reports: 1 };
    if (state.error && state.page !== "billing" && state.page !== "tablet" && state.page !== "automation" && state.page !== "kpi" && state.page !== "operations" && state.page !== "health" && state.page !== "import" && state.page !== "documents" && state.page !== "work" && state.page !== "audit" && state.page !== "rigs") view = h("div", { class: "notice" }, t("load_err", state.error));
    else if (gated[state.page] && !ready) view = h("div", {}, [h("div", { class: "notice" }, t("gate.notice")), h("button", { class: "btn", onclick: function () { go("flow"); } }, t("gate.go"))]);
    else if (state.page === "fleet" && !state.data) view = h("div", { class: "notice" }, t("load_err", state.error || "-"));
    else if (state.error) view = h("div", { class: "notice" }, t("load_err", state.error));
    else if (!state.data && ["schedule", "decisions", "billing", "tablet", "automation", "kpi", "operations", "health", "import", "documents", "work", "audit", "rigs"].indexOf(state.page) < 0) view = pageFlow();
    else view = ({ flow: pageFlow, overview: pageOverview, fleet: pageFleet, reports: pageReports, proposals: pageProposals, schedule: pageSchedule, decisions: pageDecisions, tablet: pageTablet, billing: pageBilling, automation: pageAutomation, kpi: pageKpi, operations: pageOperations, health: pageHealth, import: pageImport, documents: pageDocuments, work: pageWork, audit: pageAudit, rigs: pageRigs }[state.page] || pageFlow)();
    var root = document.getElementById("app");
    root.replaceChildren(side, h("main", { class: "main" }, view));
  }

  function load() {
    // who am I first: a client-only user must never call the internal overview (it would answer 403)
    fetch("/api/method/rig_platform.api.my_home", { credentials: "same-origin" }).then(function (r) { return r.json(); }).then(function (j) { state.home = j.message.home; state.clientOnly = !!j.message.client_only; }).catch(function () {})
      .then(function () {
        if (state.clientOnly) return null;
        return fetch("/api/method/rig_platform.api.overview", { credentials: "same-origin" })
          .then(function (r) { if (!r.ok) throw new Error("Server answered " + r.status); return r.json(); })
          .then(function (j) { state.data = j.message; })
          .catch(function (e) { state.error = e.message; })
          .then(function () { return fetch("/assets/rig_platform/data/schedule.json").then(function (r) { return r.json(); }).then(function (s) { state.schedule = s; }).catch(function () {}); })
          .then(function () { return fetch("/assets/rig_platform/data/items.json").then(function (r) { return r.json(); }).then(function (s) { state.items = s; }).catch(function () {}); });
      })
      .then(function () { if (state.clientOnly) state.page = "documents"; else if (M.isReady(state.data)) state.page = state.home || "overview"; if (state.page === "tablet" || state.page === "decisions" || state.page === "documents" || state.page === "work") go(state.page); render(); });
  }
  applyLang();
  render();
  load();
})();
