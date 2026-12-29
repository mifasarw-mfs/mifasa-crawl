/* MIFASA login (ubushake). Shyira <script src="mifasa-login.js" defer></script> muri index.html */
(function () {
  const API = 'https://mifasa-llm.mifasarw.workers.dev';
  const KEY = 'mifasaUser';
  const ERR = { bad_input: 'Uzuza neza. Ijambo ry’ibanga ni nibura inyuguti 8.', exists: 'Iyo nimero cyangwa email isanzwe ifite konti.',
    bad_login: 'ID, nimero/email cyangwa ijambo ry’ibanga si byo.', locked: 'Wagerageje kenshi. Ongera ejo.', limit: 'Wagerageje kenshi. Ongera ejo.',
    bad_code: 'Code si yo cyangwa yarangiye.', no_mail: 'Code yoherezwa kuri email gusa. Koresha code yo kugaruza, cyangwa ubaze MIFASARW.', mail_failed: 'Email ntiyoherejwe. Ongera ugerageze.' };
  const get = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch (e) { return null; } };
  const put = u => {
    try {
      u ? localStorage.setItem(KEY, JSON.stringify(u)) : localStorage.removeItem(KEY);
      u ? localStorage.setItem('mifasa_user_name', u.name.split(' ')[0]) : localStorage.removeItem('mifasa_user_name');
    } catch (e) {}
    window.dispatchEvent(new CustomEvent('mifasa-user', { detail: u }));
  };
  const inApp = () => /; wv\)/.test(navigator.userAgent);

  function oneSignal(id, contact) {  // id = null bisobanura logout
    if (inApp()) { location.href = id ? 'mifasa-login://' + id + '?c=' + encodeURIComponent(contact || '') : 'mifasa-logout://x'; return; }
    window.OneSignalDeferred = window.OneSignalDeferred || [];
    OneSignalDeferred.push(async os => {
      if (!id) return os.logout();
      await os.login(id);
      if (contact) await (contact.includes('@') ? os.User.addEmail(contact) : os.User.addSms(contact));
    });
  }

  async function call(data) {
    const r = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
    const j = await r.json();
    if (!r.ok) throw Object.assign(new Error(ERR[j.error] || 'Habaye ikibazo, ongera ugerageze.'), { code: j.error });
    return j;
  }

  const btn = document.createElement('button');
  btn.style.cssText = 'position:fixed;left:12px;bottom:calc(84px + env(safe-area-inset-bottom,0px));z-index:2147483000;padding:10px 14px;border:0;border-radius:24px;background:#e63946;color:#fff;font-weight:bold';
  const box = document.createElement('dialog');
  box.style.cssText = 'width:min(90vw,340px);border:0;border-radius:14px;padding:18px';
  box.innerHTML = `<style>.ml input,.ml button{display:block;width:100%;box-sizing:border-box;margin:8px 0;padding:11px;font-size:16px}</style>
  <div class="ml"><b id="mlT">Konti ya MIFASARW</b>
  <div id="mlOut"><input id="mlWho" placeholder="ID, telefone cyangwa email (kwinjira)">
  <input id="mlPw" type="password" placeholder="Ijambo ry’ibanga"><button id="mlIn">Injira</button>
  <button id="mlForgot">Nibagiwe ijambo ry’ibanga</button>
  <div id="mlRec" hidden><p id="mlAsk"></p><input id="mlRWho" placeholder="Email, telefone cyangwa ID">
  <button id="mlSend">Ohereza code kuri email</button><input id="mlCode" placeholder="Code (ya email cyangwa yo kugaruza)">
  <input id="mlRName" placeholder="Izina ryawe (niba iriho atari ryo)"><input id="mlRPw" type="password" placeholder="Ijambo ry’ibanga rishya (8+)">
  <button id="mlReset">Subirana konti</button></div>
  <hr><small>Uri mushya? Uzuza ibi n’ijambo ry’ibanga:</small>
  <input id="mlName" placeholder="Izina"><input id="mlContact" placeholder="Telefone cyangwa email"><button id="mlUp">Fungura konti</button>
  <small>Izina na telefone/email bibikwa kugira ngo tugufashe kugaruza konti. Izina na telefone/email bihabwa na OneSignal, serivisi twoherezaho ubutumwa.</small></div>
  <div id="mlMe"><p id="mlInfo"></p><input id="mlOld" type="password" placeholder="Ijambo ry’ibanga risanzwe">
  <input id="mlNew" type="password" placeholder="Irishya (8+)"><button id="mlCh">Hindura ijambo ry’ibanga</button><button id="mlEx">Sohoka</button></div>
  <p id="mlMsg" style="white-space:pre-line"></p><button id="mlX">Funga</button></div>`;
  const nav = document.querySelector('body > nav');
  if (nav) { btn.style.cssText = 'padding:8px 14px;border:1px solid #fff;border-radius:24px;background:#fff;color:#c1121f;font-weight:bold'; nav.prepend(btn); document.body.append(box); }
  else document.body.append(btn, box);
  const $ = i => box.querySelector('#' + i);
  const say = t => { $('mlMsg').textContent = t; };

  function paint() {
    const u = get();
    btn.textContent = u ? '👤 ' + u.name.split(' ')[0].slice(0, 14) : '👤 Injira';
    $('mlOut').hidden = !!u; $('mlMe').hidden = !u;
    if (u) $('mlInfo').textContent = u.name + ' · ID yawe: ' + u.id;
  }
  function enter(j) {
    put({ id: j.id, name: j.name, push: j.push }); oneSignal(j.push, j.contact); paint();
    box.querySelectorAll('input').forEach(i => i.value = '');
  }
  const run = fn => async () => { say('…'); try { await fn(); } catch (e) { say(e.message); } };

  btn.onclick = () => { say(''); paint(); box.showModal(); };
  $('mlX').onclick = () => box.close();
  $('mlIn').onclick = run(async () => {
    const j = await call({ action: 'user_login', who: $('mlWho').value, password: $('mlPw').value });
    enter(j); say(j.temp ? 'Winjiye. Hindura ijambo ry’ibanga ry’agateganyo nonaha.' : 'Winjiye neza.');
  });
  $('mlUp').onclick = run(async () => {
    let j;
    try { j = await call({ action: 'user_signup', name: $('mlName').value, contact: $('mlContact').value, password: $('mlPw').value }); }
    catch (e) {
      if (e.code !== 'exists') throw e;
      recover($('mlContact').value, 'Iyi email/telefone isanzwe ifite konti. Niba ari wowe wayifunguye, injira n’ijambo ry’ibanga. Niba utibuka cyangwa atari wowe, yisubize hano ukoresheje code.');
      say(''); return;
    }
    enter(j); say('Konti yafunguwe.\nID: ' + j.id + '\nCODE yo kugaruza: ' + j.recovery + '\nBIKORERE SCREENSHOT: code ntizongera kwerekanwa.');
  });
  function recover(who, text) { $('mlRec').hidden = false; $('mlRWho').value = who; $('mlAsk').textContent = text; $('mlRec').scrollIntoView(); }
  $('mlForgot').onclick = () => recover($('mlWho').value, 'Andika email cyangwa telefone ya konti.');
  $('mlSend').onclick = run(async () => {
    await call({ action: 'user_code', who: $('mlRWho').value });
    say('Niba iyo email ifite konti, code yoherejwe. Reba no muri Spam.');
  });
  $('mlReset').onclick = run(async () => {
    const j = await call({ action: 'user_recover', who: $('mlRWho').value, code: $('mlCode').value, name: $('mlRName').value, newPassword: $('mlRPw').value });
    $('mlRec').hidden = true; enter(j);
    say('Konti uyisubiranye.\nID: ' + j.id + '\nCODE nshya yo kugaruza: ' + j.recovery + '\nBIKORERE SCREENSHOT.');
  });
  $('mlCh').onclick = run(async () => {
    await call({ action: 'user_password', who: get().id, password: $('mlOld').value, newPassword: $('mlNew').value });
    $('mlOld').value = $('mlNew').value = ''; say('Ijambo ry’ibanga ryahindutse.');
  });
  $('mlEx').onclick = () => { put(null); oneSignal(null); paint(); say('Wasohotse.'); };
  paint();
})();
