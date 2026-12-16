/* Maintenance branch of the rig tree. All workflow rules and authority live on the server. */
(function () {
  var BASE = "/api/method/rig_platform.maintenance.";

  function newKey() {
    var bytes = window.crypto.getRandomValues(new Uint8Array(16));
    bytes[6] = (bytes[6] & 15) | 64;
    bytes[8] = (bytes[8] & 63) | 128;
    return Array.from(bytes, function (b) { return b.toString(16).padStart(2, "0"); }).join("");
  }

  function error(j, status) {
    try {
      var first = JSON.parse(j._server_messages || "[]")[0];
      if (first) return JSON.parse(first).message.replace(/<[^>]*>/g, "");
    } catch (_) {}
    return "HTTP " + status;
  }

  async function call(action, payload, post) {
    var opts = { credentials: "same-origin", cache: "no-store", headers: { Accept: "application/json" } };
    var url = BASE + action;
    if (post) {
      opts.method = "POST";
      opts.headers["Content-Type"] = "application/json";
      opts.headers["X-Frappe-CSRF-Token"] = window.rig_csrf || "";
      opts.body = JSON.stringify(payload);
    } else {
      url += "?" + new URLSearchParams(payload);
    }
    var res = await fetch(url, opts), data = await res.json();
    if (!res.ok || !data.message) throw new Error(error(data, res.status));
    return data.message;
  }

  window.RigMaintenance = function (h, t, render) {
    var byRig = Object.create(null);
    function model(rig) {
      return byRig[rig] || (byRig[rig] = { data: null, err: null, busy: false, loading: false, form: {}, reasons: Object.create(null) });
    }
    async function load(rig) {
      var s = model(rig);
      if (s.loading) return;
      s.loading = true;
      try {
        s.data = await call("rig_orders", { rig: rig }, false);
        if (s.data.csrf_token) {
          window.rig_csrf = s.data.csrf_token;
          delete s.data.csrf_token;
        }
        s.err = null;
      }
      catch (e) { s.err = e.message; }
      finally { s.loading = false; render(); }
    }
    async function mutate(rig, action, payload, messageKey) {
      var s = model(rig);
      if (s.busy) return;
      s.busy = true; s.failure = null; s.success = null; render();
      try {
        var order = await call(action, payload, true);
        if (action === "request_parts") s.form = {};
        if (action === "reverse_parts") delete s.reasons[payload.name];
        s.success = [messageKey, order.name];
        await load(rig);
      } catch (e) { s.failure = e.message; }
      finally { s.busy = false; render(); }
    }
    function label(key, element) { return h("label", { class: "fld" }, [t(key), element]); }
    function choices(id, values, value, display, update, busy) {
      var element = h("select", { id: id, disabled: busy, required: "required", onchange: function (e) { update(e.target.value); } },
        [h("option", { value: "" }, t("mw.choose"))].concat(values.map(function (r) { return h("option", { value: String(r.name) }, display(r)); })));
      element.value = value || "";
      return element;
    }
    function draftForm(rig, s) {
      var f = s.form, d = s.data;
      if (!d.configured) return h("p", { class: "notice" }, t("mw.setup"));
      if (!d.rules.length || !d.reports.length) return h("p", { class: "notice" }, t("mw.prereq"));
      function input(id, name, attrs) {
        var element = h("input", Object.assign({ id: id, required: "required", disabled: s.busy,
          oninput: function (e) { f[name] = e.target.value; } }, attrs));
        element.value = f[name] || "";
        return element;
      }
      var work = h("textarea", { id: "mw-summary", rows: "3", required: "required", maxlength: "1000", disabled: s.busy,
        oninput: function (e) { f.work_summary = e.target.value; } });
      work.value = f.work_summary || "";
      var currentReport = d.reports.find(function (r) { return String(r.name) === f.daily_report; });
      return h("form", { class: "form card mw-card", id: "mw-request", onsubmit: function (event) {
        event.preventDefault();
        if (!f.request_id) f.request_id = newKey();
        mutate(rig, "request_parts", Object.assign({ rig: rig }, f, { item: f.item.trim() }), "mw.requested");
      } }, [
        h("h4", {}, t("mw.new")),
        h("p", { class: "sub" }, [t("mw.from"), " ", h("bdi", {}, d.warehouse)]),
        h("div", { class: "grid2" }, [
          label("mw.rule", choices("mw-rule", d.rules, f.maintenance_rule, function (r) { return r.equipment + " · " + r.asset; }, function (v) { f.maintenance_rule = v; }, s.busy)),
          label("mw.report", choices("mw-report", d.reports, f.daily_report, function (r) { return r.report_date + " · " + r.tour; }, function (v) { f.daily_report = v; f.activity_ref = ""; render(); }, s.busy)),
          label("mw.activity", choices("mw-activity", currentReport ? currentReport.activities : [], f.activity_ref, function (r) { return "#" + r.idx + " · " + String(r.start_time).slice(11, 16) + "–" + String(r.end_time).slice(11, 16) + " · " + r.operation_code; }, function (v) { f.activity_ref = v; }, s.busy || !currentReport)),
          label("mw.item", input("mw-item", "item", { type: "text", maxlength: "140", dir: "auto" })),
          label("mw.quantity", input("mw-quantity", "quantity", { type: "number", min: "1", max: "1000000", step: "1" })),
        ]),
        label("mw.summary", work),
        h("div", { class: "btnrow" }, h("button", { class: "btn", type: "submit", disabled: s.busy }, t("mw.request"))),
      ]);
    }
    function orderCard(rig, s, order) {
      var reversed = order.reversal, posted = order.docstatus === 1, permitted = s.data.can_post && s.data.user !== order.owner;
      var code = h("bdi", {}, order.name);
      function row(key, val) { return [h("dt", {}, t(key)), h("dd", {}, h("bdi", {}, val == null ? "" : String(val)))]; }
      var details = [row("mw.asset", order.asset), row("mw.report", order.daily_report), row("mw.activity", order.activity_ref), row("mw.part", order.item),
        row("mw.quantity", order.quantity + " " + order.stock_uom), row("mw.warehouse", order.warehouse),
        row("mw.expense", order.expense_account), row("mw.center", order.cost_center), row("mw.owner", order.owner)].flat();
      if (posted) details.push.apply(details, [row("mw.stock", order.stock_entry), row("mw.cost", order.posted_cost + " " + order.currency), row("mw.approver", order.approval_user), row("mw.approved_at", order.approved_at)].flat());
      if (reversed) details.push.apply(details, [row("mw.return", reversed.stock_entry), row("mw.reversed_cost", reversed.reversed_cost + " " + order.currency), row("mw.by", reversed.owner), row("mw.reversed_at", reversed.creation), row("mw.reason", reversed.reason)].flat());
      var children = [h("h4", {}, [code, " ", h("span", { class: "pill " + (posted ? "ok" : "warn") }, t(reversed ? "mw.reversed" : posted ? "mw.posted" : "mw.pending"))]),
        h("p", { dir: "auto" }, order.work_summary), h("dl", { class: "mw-details" }, details)];
      if (permitted && !posted) children.push(h("button", { class: "btn mw-approve", disabled: s.busy, onclick: function () {
        if (window.confirm(t("mw.confirm_issue", order.quantity + " " + order.stock_uom, order.item, order.warehouse)))
          mutate(rig, "approve_parts", { name: order.name }, "mw.approved");
      } }, t("mw.approve")));
      if (permitted && posted && !reversed) {
        var reason = h("input", { class: "mw-reason", type: "text", dir: "auto", required: "required", maxlength: "1000", disabled: s.busy,
          oninput: function (e) { s.reasons[order.name] = e.target.value; } });
        reason.value = s.reasons[order.name] || "";
        children.push(h("form", { class: "mw-return-form", onsubmit: function (e) {
          e.preventDefault();
          if (window.confirm(t("mw.confirm_return"))) mutate(rig, "reverse_parts", { name: order.name, reason: reason.value }, "mw.returned");
        } }, [label("mw.reason", reason), h("div", { class: "btnrow" }, h("button", { class: "btn alt mw-reverse", type: "submit", disabled: s.busy }, t("mw.reverse")))]));
      }
      return h("article", { class: "form card mw-card", "data-order": order.name }, children);
    }
    function view(rig) {
      var s = model(rig), children = [h("p", { class: "sub" }, t("mw.intro"))];
      if (s.success) children.push(h("p", { class: "notice", role: "status", id: "mw-outcome" }, t(s.success[0], s.success[1])));
      if (s.failure) children.push(h("p", { class: "notice", role: "alert" }, t("mw.error", s.failure)));
      if (s.err) children.push(h("p", { class: "notice", role: "alert" }, t("load_err", s.err)),
        h("button", { class: "btn alt", onclick: function () { load(rig); } }, t("mw.reload")));
      if (!s.data) {
        if (!s.err) children.push(h("p", { class: "notice", role: "status" }, t("loading")));
        return h("div", { class: "mw" }, children);
      }
      if (s.data.can_request) children.push(draftForm(rig, s));
      if (!s.data.orders.length) children.push(h("p", { class: "empty" }, t("mw.empty")));
      else children.push(h("h4", {}, t("mw.recent")));
      s.data.orders.forEach(function (o) { children.push(orderCard(rig, s, o)); });
      return h("div", { class: "mw" }, children);
    }
    return { load: load, view: view };
  };
})();
