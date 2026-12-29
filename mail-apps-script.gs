// MIFASARW: kohereza code kuri email ukoresheje Gmail yawe.
// Project Settings > Script properties: ongeramo KEY (ijambo ry'ibanga rirerire wihitiyemo).
function doPost(e) {
  var out = function (ok) { return ContentService.createTextOutput(JSON.stringify({ ok: ok })).setMimeType(ContentService.MimeType.JSON); };
  try {
    var d = JSON.parse(e.postData.contents);
    var key = PropertiesService.getScriptProperties().getProperty("KEY");
    if (!key || d.key !== key) return out(false);
    MailApp.sendEmail({ to: d.to, subject: d.subject, htmlBody: d.html, name: "MIFASARW" });
    return out(true);
  } catch (err) { return out(false); }
}
