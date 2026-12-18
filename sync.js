/* HADENT – zapis planu w bazie zespołu. Dołączany do bio.html i proto.html.
   Aplikacje planów zapisują stan w localStorage; ten skrypt przechwytuje zapis
   i wysyła go do bazy (z kolejką na wypadek braku internetu). */
(function () {
  var me = document.currentScript, kind = me && me.dataset.kind;
  var KEYS = { bio: "hadent-plan-leczenia-v2", proto: "hadent-plan-chp-v1" };
  var KEY = KEYS[kind], PKEY = "hadent-pending", OKEY = "hadent-open-plan";
  var id = new URLSearchParams(location.search).get("plan");
  var hosted = /^https?:$/.test(location.protocol);
  if (!id) { if (hosted) location.replace("index.html"); return; }      // plan otwiera się tylko z listy pacjentów
  if (localStorage.getItem(OKEY) !== id) { location.replace("index.html?open=" + encodeURIComponent(id)); return; }

  var C = window.HADENT_CONFIG || {}, sb = null, token = null, timer = null, busy = false;
  try { if (window.supabase && C.url && C.anonKey) sb = window.supabase.createClient(C.url, C.anonKey); } catch (e) {}
  if (sb) {
    sb.auth.getSession().then(function (r) {
      var s = r.data && r.data.session; if (!s) { location.replace("index.html"); return; }
      token = s.access_token; if (pending()[id]) push();
    });
    sb.auth.onAuthStateChange(function (ev, s) { token = s ? s.access_token : null; });
  }

  var rawSet = Storage.prototype.setItem;
  function pending() { try { return JSON.parse(localStorage.getItem(PKEY) || "{}"); } catch (e) { return {}; } }
  function setPending(p) { rawSet.call(localStorage, PKEY, JSON.stringify(p)); }
  Storage.prototype.setItem = function (k, v) {
    rawSet.apply(this, arguments);
    if (this === localStorage && k === KEY) {
      var st = stats(), p = pending(); p[id] = { kind: kind, data: v, at: Date.now(), done: st.done, total: st.total, next: st.next }; setPending(p);
      status("wait", "Zapisywanie…"); clearTimeout(timer); timer = setTimeout(push, 1200);
    }
  };

  // postęp leczenia liczony tymi samymi funkcjami, których używa zakładka „Realizacja leczenia”
  function stats() {
    var r = { done: 0, total: 0, next: null };
    try {
      if (kind === "bio") {
        /* global orderedItems, progOf */
        orderedItems().filter(function (i) { return !/:NOTE$/.test(i.key); }).forEach(function (it) {
          var p = progOf(it.key), st = p.s || "plan"; if (st === "skip") return; r.total++;
          if (st === "done") r.done++;
          else if (!r.next) r.next = it.title + (it.tooth ? " – ząb " + it.tooth : "") + (st === "umow" && p.d ? " (umówione " + p.d.split("-").reverse().join(".") + ")" : "");
        });
      } else {
        /* global S, trackRows, stOf */
        S.stages.forEach(function (s) { trackRows(s).forEach(function (row) {
          if (row.type !== "proc") return; var st = stOf(row), p = row.prog || {}; if (st === "skip") return; r.total++;
          if (st === "done") r.done++;
          else if (!r.next) r.next = (row.name || "") + (row.teeth && row.teeth.length ? " – " + row.teeth.join(", ") : "") + (st === "umow" && p.d ? " (umówione " + p.d.split("-").reverse().join(".") + ")" : "");
        }); });
      }
    } catch (e) {}
    return r;
  }
  function body(v) {
    var d = null; try { d = JSON.parse(v); } catch (e) {}
    var st = stats();
    return { data: d, patient: (d && d.patient) || "", done: st.done, total: st.total, next_step: st.next };
  }
  function push() {
    var item = pending()[id]; if (!item) return;
    if (!sb) { status("err", "Brak połączenia z bazą – zapisano na tym urządzeniu"); return; }
    if (busy) { clearTimeout(timer); timer = setTimeout(push, 800); return; }
    busy = true; var at = item.at;
    sb.from("plans").update(body(item.data)).eq("id", id).select("id").then(function (res) {
      busy = false;
      if (res.error || !res.data || !res.data.length) {
        status("err", navigator.onLine ? "Nie zapisano w bazie – ponowię za chwilę" : "Offline – zapisano na tym urządzeniu");
        clearTimeout(timer); timer = setTimeout(push, 10000); return;
      }
      var p = pending(); if (p[id] && p[id].at === at) { delete p[id]; setPending(p); }
      status("ok", "Zapisano w bazie " + new Date().toLocaleTimeString("pl-PL", { hour: "2-digit", minute: "2-digit" }));
    }, function () { busy = false; status("err", "Offline – zapisano na tym urządzeniu"); });
  }
  // przy zamykaniu strony: ostatnia próba wysłania (keepalive)
  window.addEventListener("pagehide", function () {
    var item = pending()[id]; if (!item || !token || !C.url) return;
    try {
      fetch(C.url + "/rest/v1/plans?id=eq." + encodeURIComponent(id), { method: "PATCH", keepalive: true,
        headers: { apikey: C.anonKey, Authorization: "Bearer " + token, "Content-Type": "application/json", Prefer: "return=minimal" },
        body: JSON.stringify(body(item.data)) });
    } catch (e) {}
  });
  window.addEventListener("online", push);

  // pasek: powrót do listy pacjentów + stan zapisu
  var bar, msg;
  function status(cls, text) { if (!msg) return; bar.className = "hs-bar " + cls; msg.textContent = text; }
  document.addEventListener("DOMContentLoaded", function () {
    var css = document.createElement("style");
    css.textContent = "#resetBtn{display:none!important}" +
      ".hs-bar{position:fixed;left:12px;bottom:12px;z-index:9999;display:flex;align-items:center;gap:10px;background:#fff;border:1px solid #d9cdc8;border-radius:999px;padding:6px 8px 6px 6px;box-shadow:0 4px 16px rgba(0,0,0,.14);font:13px/1.2 system-ui,sans-serif;color:#5b4a46}" +
      ".hs-bar a{background:#622A25;color:#fff;text-decoration:none;border-radius:999px;padding:6px 12px;font-weight:600}" +
      ".hs-bar i{width:9px;height:9px;border-radius:50%;background:#9aa;display:inline-block}.hs-bar.ok i{background:#3d8b4f}.hs-bar.wait i{background:#e0a020}.hs-bar.err i{background:#c0392b}" +
      "@media print{.hs-bar{display:none!important}}";
    document.head.appendChild(css);
    bar = document.createElement("div"); bar.className = "hs-bar";
    bar.innerHTML = '<a href="index.html">← Pacjenci</a><i></i><span></span>';
    msg = bar.querySelector("span"); document.body.appendChild(bar);
    bar.querySelector("a").addEventListener("click", function (e) {
      if (pending()[id] && sb && !busy) { e.preventDefault(); push(); setTimeout(function () { location.href = "index.html"; }, 1500); }
    });
    if (pending()[id]) status("wait", "Wysyłanie zmian…"); else status("ok", "Plan zapisany w bazie");
  });
})();
