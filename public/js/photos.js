/* Report photos on the tablet (owner decision: 1280 px, IndexedDB queue, max 5 per report, attached to the draft after sync).
   fitSize and canAdd are pure and tested in node. compress, the IndexedDB store and upload run in the browser only. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.RigPhotos = factory();
})(typeof self !== "undefined" ? self : this, function () {
  var MAX_SIDE = 1280, MAX_PHOTOS = 5, QUALITY = 0.8;

  function fitSize(w, h, max) {
    max = max || MAX_SIDE;
    if (!(w > 0) || !(h > 0)) throw new Error("bad size");
    var s = Math.min(1, max / Math.max(w, h));
    return { w: Math.max(1, Math.round(w * s)), h: Math.max(1, Math.round(h * s)) };
  }
  function canAdd(have, adding) { return Math.max(0, MAX_PHOTOS - have) >= adding ? adding : Math.max(0, MAX_PHOTOS - have); }

  function compress(file) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        try {
          var d = fitSize(img.naturalWidth, img.naturalHeight), c = document.createElement("canvas");
          c.width = d.w; c.height = d.h; c.getContext("2d").drawImage(img, 0, 0, d.w, d.h);
          c.toBlob(function (b) { URL.revokeObjectURL(url); b ? resolve(b) : reject(new Error("compress failed")); }, "image/jpeg", QUALITY);
        } catch (e) { reject(e); }
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error("not an image")); };
      img.src = url;
    });
  }

  function open() {
    return new Promise(function (resolve, reject) {
      var r = indexedDB.open("rig_photos", 1);
      r.onupgradeneeded = function () { r.result.createObjectStore("photos", { keyPath: "id" }); };
      r.onsuccess = function () { resolve(r.result); };
      r.onerror = function () { reject(r.error); };
    });
  }
  function tx(mode, fn) {
    return open().then(function (db) { return new Promise(function (resolve, reject) {
      var t = db.transaction("photos", mode), s = t.objectStore("photos"), out = fn(s);
      t.oncomplete = function () { resolve(out && out.result !== undefined ? out.result : undefined); db.close(); };
      t.onerror = function () { reject(t.error); db.close(); };
    }); });
  }
  function put(clientId, slot, blob) { return tx("readwrite", function (s) { s.put({ id: clientId + "#" + slot, client_id: clientId, slot: slot, blob: blob }); }); }
  function all() { return tx("readonly", function (s) { return s.getAll(); }); }
  function remove(id) { return tx("readwrite", function (s) { s.delete(id); }); }

  /* Upload every stored photo. A stored/duplicate/locked/rejected answer removes it (nothing more to do); no_report or a network error keeps it. */
  function syncAll(csrf) {
    var sent = 0, kept = 0, rejected = [];
    return all().then(function (rows) {
      function step(i) {
        if (i >= rows.length) return Promise.resolve({ sent: sent, kept: kept, rejected: rejected });
        var r = rows[i], fd = new FormData();
        fd.append("client_id", r.client_id); fd.append("slot", r.slot); fd.append("file", r.blob, r.client_id + "-" + r.slot + ".jpg");
        return fetch("/api/method/rig_platform.api.attach_photo", { method: "POST", credentials: "same-origin", headers: { "X-Frappe-CSRF-Token": csrf || "", Accept: "application/json" }, body: fd })
          .then(function (res) { if (!res.ok) throw new Error("HTTP " + res.status); return res.json(); })
          .then(function (j) { if (j.message && j.message.status !== "no_report") { if (j.message.status === "rejected") rejected.push(j.message.reason || "rejected"); else sent++; return remove(r.id); } kept++; })
          .then(function () { return step(i + 1); }, function () { kept += rows.length - i; return { sent: sent, kept: kept, rejected: rejected, stopped: true }; });
      }
      return step(0);
    });
  }
  return { fitSize: fitSize, canAdd: canAdd, compress: compress, put: put, all: all, remove: remove, syncAll: syncAll, MAX_PHOTOS: MAX_PHOTOS, MAX_SIDE: MAX_SIDE };
});
