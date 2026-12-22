/* Keeps ?lang=fr / ?lang=sw in the address bar. Load BEFORE script.js. */
(function () {
  "use strict";
  var KEY = "mifasa_ui_extra";
  function extra() { try { var v = localStorage.getItem(KEY); return v === "fr" || v === "sw" ? v : null; } catch (e) { return null; } }
  var inside = document.referrer.indexOf(location.origin + "/") === 0;
  try {
    var u = new URL(location.href), q = u.searchParams.get("lang");
    if (q === "fr" || q === "sw") {            // shared French/Kiswahili link
      localStorage.setItem(KEY, q);
      localStorage.setItem("siteLang", "en");  // script.js only knows rw/en
      localStorage.setItem("mifasa_response_lang", q);
      u.searchParams.set("lang", "en");
      history.replaceState(history.state, "", u.href);
    } else if ((q === "rw" || q === "en") && !inside && extra()) {   // outside rw/en link wins
      localStorage.removeItem(KEY);
      localStorage.setItem("siteLang", q);
      localStorage.setItem("mifasa_response_lang", "auto");
    }
  } catch (e) {}

  function show() {
    var x = extra(); if (!x) return;
    try {
      var u = new URL(location.href);
      if (u.searchParams.get("lang") === x) return;
      u.searchParams.set("lang", x);
      history.replaceState(history.state, "", u.href);
    } catch (e) {}
  }
  window.addEventListener("load", function () {
    setTimeout(function () {
      show();
      ["pushState", "replaceState"].forEach(function (name) {
        var old = history[name], busy = false;
        history[name] = function () {
          var r = old.apply(history, arguments);
          if (!busy) { busy = true; show(); busy = false; }
          return r;
        };
      });
    }, 300);
  });
})();
