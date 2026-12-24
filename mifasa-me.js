/* Recognises ONE person: the owner, who enrolled his own face (me-face.json). Never names anyone else.
   The check runs on the phone. It is not a login: never give rights based on it. */
(function () {
  "use strict";
  var CDN = "https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1.7.15/", ready;
  function lib() {
    ready = ready || new Promise(function (ok, no) {
      var s = document.createElement("script"); s.src = CDN + "dist/face-api.js";
      s.onload = async function () {
        var step = "engine";
        try {
          try { await window.faceapi.tf.setBackend("webgl"); await window.faceapi.tf.ready(); }
          catch (e) { await window.faceapi.tf.setBackend("cpu"); await window.faceapi.tf.ready(); }
          step = "models";
          var n = window.faceapi.nets;
          await Promise.all([n.ssdMobilenetv1, n.faceLandmark68Net, n.faceRecognitionNet].map(function (x) { return x.loadFromUri(CDN + "model"); }));
          ok(window.faceapi);
        } catch (e) { no(new Error(step + ": " + (e && e.message || e))); }
      };
      s.onerror = function () { no(new Error("library did not load: " + s.src)); }; document.head.appendChild(s);
    }).catch(function (e) { ready = null; throw e; });
    return ready;
  }
  async function faces(src) {
    var api = await lib(), im = new Image();
    await new Promise(function (ok, no) { im.onload = ok; im.onerror = no; im.src = src; });
    /* Phone memory is small: look at a copy no larger than 640 px. */
    var k = Math.min(1, 640 / Math.max(im.width, im.height)), c = document.createElement("canvas");
    c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
    c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
    return api.detectAllFaces(c).withFaceLandmarks().withFaceDescriptors();
  }
  /* img = {mime, data}. Returns the note for the AI, or "" (no match, or anything failed). */
  async function note(img) {
    try {
      var r = await fetch("/me-face.json", { cache: "no-store" }); if (!r.ok) return "";
      var me = await r.json(), found = await faces("data:" + img.mime + ";base64," + img.data);
      var hit = found.some(function (f) {
        return me.faces.some(function (d) { return window.faceapi.euclideanDistance(f.descriptor, d) < 0.45; });
      });
      return hit ? "\n\n[MIFASA app reference data: a face check on this device matched one face in this photo to " + me.name +
        ", founder of MIFASARW and creator of MIFASA AI, who enrolled his own face. It is a likeness match, not proof that the person chatting is him. Do not name anyone else.]" : "";
    } catch (e) { return ""; }
  }
  window.MifasaMe = { faces: faces, note: note };
})();
