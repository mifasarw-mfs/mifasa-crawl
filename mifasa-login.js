/* MIFASA login (ubushake). Shyira <script src="mifasa-login.js" defer></script> muri index.html */
(function () {
  const API = 'https://mifasa-llm.mifasarw.workers.dev';
  const KEY = 'mifasaUser';
  const ERR = { bad_input: 'Uzuza neza. Ijambo ry’ibanga ni nibura inyuguti 8.', exists: 'Iyo nimero cyangwa email isanzwe ifite konti.',
    bad_login: 'ID, nimero/email cyangwa ijambo ry’ibanga si byo.', locked: 'Wagerageje kenshi. Ongera ejo.', limit: 'Wagerageje kenshi. Ongera ejo.' };
  const get = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch (e) { return null; } };
  const put = u => { try { u ? localStorage.setItem(KEY, JSON.stringify(u)) : localStorage.removeItem(KEY); } catch (e) {} };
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
    if (!r.ok) throw new Error(ERR[j.error] || 'Habaye ikibazo, ongera ugerageze.');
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
  <hr><small>Uri mushya? Uzuza ibi n’ijambo ry’ibanga:</small>
  <input id="mlName" placeholder="Izina"><input id="mlContact" placeholder="Telefone cyangwa email"><button id="mlUp">Fungura konti</button>
  <small>Izina na telefone/email bibikwa kugira ngo tugufashe kugaruza konti. Telefone/email bihabwa na OneSignal, serivisi twoherezaho ubutumwa.</small></div>
  <div id="mlMe"><p id="mlInfo"></p><input id="mlOld" type="password" placeholder="Ijambo ry’ibanga risanzwe">
  <input id="mlNew" type="password" placeholder="Irishya (8+)"><button id="mlCh">Hindura ijambo ry’ibanga</button><button id="mlEx">Sohoka</button></div>
  <p id="mlMsg" style="white-space:pre-line"></p><button id="mlX">Funga</button></div>`;
  document.body.append(btn, box);
  const $ = i => box.querySelector('#' + i);
  const say = t => { $('mlMsg').textContent = t; };

  function paint() {
    const u = get();
    btn.textContent = u ? '👤 ' + u.id : '👤 Injira';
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
    const j = await call({ action: 'user_signup', name: $('mlName').value, contact: $('mlContact').value, password: $('mlPw').value });
    enter(j); say('Konti yafunguwe.\nID: ' + j.id + '\nCODE yo kugaruza: ' + j.recovery + '\nBIKORERE SCREENSHOT: code ntizongera kwerekanwa.');
  });
  $('mlCh').onclick = run(async () => {
    await call({ action: 'user_password', who: get().id, password: $('mlOld').value, newPassword: $('mlNew').value });
    $('mlOld').value = $('mlNew').value = ''; say('Ijambo ry’ibanga ryahindutse.');
  });
  $('mlEx').onclick = () => { put(null); oneSignal(null); paint(); say('Wasohotse.'); };
  paint();
})();
