/* Offline queue core, same rules as logic/offline.py: append-only, send in order, stop on a dropped connection,
   remove nothing until the server answers, a resend is harmless because the server knows the client id.
   Storage is passed in (localStorage or IndexedDB wrapper later). There is no entry form yet (OPEN). */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.RigOffline = factory();
})(typeof self !== "undefined" ? self : this, function () {
  function memoryStorage() { var m = {}; return { get: function (k) { return m[k] === undefined ? null : m[k]; }, set: function (k, v) { m[k] = v; } }; }

  function createQueue(storage, key) {
    key = key || "rig_queue";
    function load() { var s = storage.get(key); return s ? JSON.parse(s) : { items: [], acked: [] }; }
    function save(st) { storage.set(key, JSON.stringify(st)); }
    return {
      add: function (r) {
        var st = load();
        if (!r.client_id) throw new Error("client_id is required");
        if (st.items.some(function (x) { return x.client_id === r.client_id; })) throw new Error("client id already used on this tablet");
        st.items.push(r); save(st);
      },
      pending: function () { var st = load(); return st.items.filter(function (x) { return st.acked.indexOf(x.client_id) < 0; }); },
      /* send(item) returns a Promise of {status}; a rejection means the connection dropped. */
      sync: function (send) {
        var self = this, out = { stored: 0, duplicate: 0, conflict: 0, stopped: false };
        var todo = self.pending();
        function step(i) {
          if (i >= todo.length) return Promise.resolve(out);
          return send(todo[i]).then(function (res) {
            var st = load(); st.acked.push(todo[i].client_id); save(st);
            if (out[res.status] === undefined) throw new Error("unknown answer " + res.status);
            out[res.status]++;
            return step(i + 1);
          }, function () { out.stopped = true; return out; });
        }
        return step(0);
      },
    };
  }
  return { createQueue: createQueue, memoryStorage: memoryStorage };
});
