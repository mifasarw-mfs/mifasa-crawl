/* MIFASA login (ubushake). Shyira <script src="mifasa-login.js" defer></script> muri index.html */
(function () {
  const API = 'https://mifasa-llm.mifasarw.workers.dev';
  const KEY = 'mifasaUser';
  const ERR = { bad_input: ['Uzuza neza. Ijambo ry’ibanga ni nibura inyuguti 8.', 'Check the fields. The password needs at least 8 characters.'],
    exists: ['Iyo nimero cyangwa email isanzwe ifite konti.', 'That phone number or email already has an account.'],
    bad_login: ['ID, nimero/email cyangwa ijambo ry’ibanga si byo.', 'Wrong ID, phone/email or password.'],
    locked: ['Wagerageje kenshi. Ongera ejo.', 'Too many tries. Try again tomorrow.'], limit: ['Wagerageje kenshi. Ongera ejo.', 'Too many tries. Try again tomorrow.'],
    bad_code: ['Code si yo cyangwa yarangiye.', 'The code is wrong or has expired.'],
    no_mail: ['Code yoherezwa kuri email gusa. Koresha code yo kugaruza, cyangwa ubaze MIFASARW.', 'Codes are sent by email only. Use your recovery code, or contact MIFASARW.'],
    mail_failed: ['Email ntiyoherejwe. Ongera ugerageze.', 'The email was not sent. Please try again.'] };
  const CK = 'mifasa_chats_v3', MK = 'mifasa_memory_v1', META = 'mifasa_sync_meta', OWNER = 'mifasa_chats_owner';
  const ls = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const setLs = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} };
  const parse = (s, d) => { try { return JSON.parse(s) || d; } catch (e) { return d; } };
  const lang = () => (window.currentLang || ls('siteLang')) === 'en' ? 'en' : 'rw';
  const T = (rw, en) => lang() === 'en' ? en : rw;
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
      os.User.setLanguage(lang());
      if (contact) await (contact.includes('@') ? os.User.addEmail(contact) : os.User.addSms(contact));
    });
  }

  async function call(data) {
    const r = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ lang: lang(), ...data }) });
    const j = await r.json();
    if (!r.ok) throw Object.assign(new Error(T(...(ERR[j.error] || ['Habaye ikibazo, ongera ugerageze.', 'Something went wrong, please try again.']))), { code: j.error });
    return j;
  }

  const btn = document.createElement('button');
  btn.style.cssText = 'position:fixed;left:12px;bottom:calc(84px + env(safe-area-inset-bottom,0px));z-index:2147483000;padding:10px 14px;border:0;border-radius:24px;background:#e63946;color:#fff;font-weight:bold';
  const box = document.createElement('dialog');
  box.style.cssText = 'width:min(90vw,340px);border:0;border-radius:14px;padding:18px';
  box.innerHTML = `<style>.ml input,.ml button{display:block;width:100%;box-sizing:border-box;margin:8px 0;padding:11px;font-size:16px}</style>
  <div class="ml"><b id="mlT" data-rw="Konti ya MIFASARW" data-en="MIFASARW account">Konti ya MIFASARW</b>
  <div id="mlOut"><input id="mlWho" data-phrw="ID, telefone cyangwa email (kwinjira)" data-phen="ID, phone or email (sign in)" placeholder="ID, telefone cyangwa email (kwinjira)">
  <input id="mlPw" type="password" data-phrw="Ijambo ry’ibanga" data-phen="Password" placeholder="Ijambo ry’ibanga"><button id="mlIn" data-rw="Injira" data-en="Sign in">Injira</button>
  <button id="mlForgot" data-rw="Nibagiwe ijambo ry’ibanga" data-en="I forgot my password">Nibagiwe ijambo ry’ibanga</button>
  <div id="mlRec" hidden><p id="mlAsk"></p><input id="mlRWho" data-phrw="Email, telefone cyangwa ID" data-phen="Email, phone or ID" placeholder="Email, telefone cyangwa ID">
  <button id="mlSend" data-rw="Ohereza code kuri email" data-en="Email me a code">Ohereza code kuri email</button><input id="mlCode" data-phrw="Code (ya email cyangwa yo kugaruza)" data-phen="Code (from email, or recovery code)" placeholder="Code (ya email cyangwa yo kugaruza)">
  <input id="mlRName" data-phrw="Izina ryawe (niba iriho atari ryo)" data-phen="Your name (if the current one is wrong)" placeholder="Izina ryawe (niba iriho atari ryo)"><input id="mlRPw" type="password" data-phrw="Ijambo ry’ibanga rishya (8+)" data-phen="New password (8+)" placeholder="Ijambo ry’ibanga rishya (8+)">
  <button id="mlReset" data-rw="Subirana konti" data-en="Recover account">Subirana konti</button></div>
  <hr><small data-rw="Uri mushya? Uzuza ibi n’ijambo ry’ibanga:" data-en="New here? Fill these in, plus a password above:">Uri mushya? Uzuza ibi n’ijambo ry’ibanga:</small>
  <input id="mlName" data-phrw="Izina" data-phen="Name" placeholder="Izina"><input id="mlContact" data-phrw="Telefone cyangwa email" data-phen="Phone or email" placeholder="Telefone cyangwa email"><button id="mlUp" data-rw="Fungura konti" data-en="Create account">Fungura konti</button>
  <small data-rw="Izina na telefone/email bibikwa kugira ngo tugufashe kugaruza konti. Izina na telefone/email bihabwa na OneSignal, serivisi twoherezaho ubutumwa. Iyo winjiye, ibiganiro byawe n’ibyo AI yibuka kuri wowe na byo bibikwa kuri konti." data-en="Your name and phone/email are kept to help you recover the account, and are shared with OneSignal, our messaging service. When signed in, your chats and what the AI remembers about you are also saved to your account.">Izina na telefone/email bibikwa kugira ngo tugufashe kugaruza konti. Izina na telefone/email bihabwa na OneSignal, serivisi twoherezaho ubutumwa. Iyo winjiye, ibiganiro byawe n’ibyo AI yibuka kuri wowe na byo bibikwa kuri konti.</small></div>
  <div id="mlMe"><p id="mlInfo"></p><input id="mlOld" type="password" data-phrw="Ijambo ry’ibanga risanzwe" data-phen="Current password" placeholder="Ijambo ry’ibanga risanzwe">
  <input id="mlNew" type="password" data-phrw="Irishya (8+)" data-phen="New one (8+)" placeholder="Irishya (8+)"><button id="mlCh" data-rw="Hindura ijambo ry’ibanga" data-en="Change password">Hindura ijambo ry’ibanga</button><button id="mlEx" data-rw="Sohoka" data-en="Sign out">Sohoka</button></div>
  <p id="mlMsg" style="white-space:pre-line"></p><button id="mlX" data-rw="Funga" data-en="Close">Funga</button></div>`;
  const nav = document.querySelector('body > nav');
  if (nav) { btn.style.cssText = 'padding:8px 14px;border:1px solid #fff;border-radius:24px;background:#fff;color:#c1121f;font-weight:bold'; nav.prepend(btn); document.body.append(box); }
  else document.body.append(btn, box);
  const $ = i => box.querySelector('#' + i);
  const say = t => { $('mlMsg').textContent = t; };

  function paint() {
    const u = get(), en = lang() === 'en';
    box.querySelectorAll('[data-rw]').forEach(e => e.textContent = e.getAttribute(en ? 'data-en' : 'data-rw'));
    box.querySelectorAll('[data-phrw]').forEach(e => e.placeholder = e.getAttribute(en ? 'data-phen' : 'data-phrw'));
    btn.textContent = u ? '👤 ' + u.name.split(' ')[0].slice(0, 14) : T('👤 Injira', '👤 Sign in');
    $('mlOut').hidden = !!u; $('mlMe').hidden = !u;
    if (u) $('mlInfo').textContent = u.name + T(' · ID yawe: ', ' · Your ID: ') + u.id;
  }
  function enter(j) {
    const owner = ls(OWNER);
    if (owner && owner !== j.id) wipe();                 // indi konti kuri telefone imwe: ntituvange ibiganiro
    setLs(OWNER, j.id);
    if (!ls('siteLang') && j.lang) setLs('siteLang', j.lang);
    put({ id: j.id, name: j.name, push: j.push, token: j.token }); oneSignal(j.push, j.contact); paint(); sync();
    box.querySelectorAll('input').forEach(i => i.value = '');
  }
  const run = fn => async () => { say('…'); try { await fn(); } catch (e) { say(e.message); } };

  btn.onclick = () => {
    say(''); paint();
    if (get() && !get().token) say(T('Kugira ngo ibiganiro bibikwe kuri konti, kanda Sohoka hanyuma wongere winjire.', 'To save your chats to your account, sign out and sign in again.'));
    box.showModal();
  };
  $('mlX').onclick = () => box.close();
  $('mlIn').onclick = run(async () => {
    const j = await call({ action: 'user_login', who: $('mlWho').value, password: $('mlPw').value });
    enter(j); say(j.temp ? T('Winjiye. Hindura ijambo ry’ibanga ry’agateganyo nonaha.', 'Signed in. Change your temporary password now.') : T('Winjiye neza.', 'Signed in.'));
  });
  $('mlUp').onclick = run(async () => {
    let j;
    try { j = await call({ action: 'user_signup', name: $('mlName').value, contact: $('mlContact').value, password: $('mlPw').value }); }
    catch (e) {
      if (e.code !== 'exists') throw e;
      recover($('mlContact').value, T('Iyi email/telefone isanzwe ifite konti. Niba ari wowe wayifunguye, injira n’ijambo ry’ibanga. Niba utibuka cyangwa atari wowe, yisubize hano ukoresheje code.', 'This email/phone already has an account. If it is yours, sign in with your password. If you forgot it, recover it here with a code.'));
      say(''); return;
    }
    enter(j); say(T('Konti yafunguwe.\nID: ', 'Account created.\nID: ') + j.id + T('\nCODE yo kugaruza: ', '\nRecovery CODE: ') + j.recovery + T('\nBIKORERE SCREENSHOT: code ntizongera kwerekanwa.', '\nTAKE A SCREENSHOT: the code will not be shown again.'));
  });
  function recover(who, text) { $('mlRec').hidden = false; $('mlRWho').value = who; $('mlAsk').textContent = text; $('mlRec').scrollIntoView(); }
  $('mlForgot').onclick = () => recover($('mlWho').value, T('Andika email cyangwa telefone ya konti.', 'Enter the account email or phone.'));
  $('mlSend').onclick = run(async () => {
    await call({ action: 'user_code', who: $('mlRWho').value });
    say(T('Niba iyo email ifite konti, code yoherejwe. Reba no muri Spam.', 'If that email has an account, a code was sent. Check Spam too.'));
  });
  $('mlReset').onclick = run(async () => {
    const j = await call({ action: 'user_recover', who: $('mlRWho').value, code: $('mlCode').value, name: $('mlRName').value, newPassword: $('mlRPw').value });
    $('mlRec').hidden = true; enter(j);
    say(T('Konti uyisubiranye.\nID: ', 'Account recovered.\nID: ') + j.id + T('\nCODE nshya yo kugaruza: ', '\nNew recovery CODE: ') + j.recovery + T('\nBIKORERE SCREENSHOT.', '\nTAKE A SCREENSHOT.'));
  });
  $('mlCh').onclick = run(async () => {
    const j = await call({ action: 'user_password', who: get().id, password: $('mlOld').value, newPassword: $('mlNew').value });
    put({ ...get(), token: j.token });
    $('mlOld').value = $('mlNew').value = ''; say(T('Ijambo ry’ibanga ryahindutse.', 'Password changed.'));
  });
  $('mlEx').onclick = run(async () => {
    const had = !!(get() && get().token), saved = had && await sync();
    if (had && !saved && !confirm(T('Ibiganiro bya nyuma ntibirabikwa kuri konti. Gusohoka bizabisiba kuri iyi telefone. Komeza?', 'Your latest chats are not saved to your account yet. Signing out will delete them from this phone. Continue?'))) { say(''); return; }
    put(null); oneSignal(null); if (had) wipe(); paint();   // nta token: ibiganiro bitarabikwa ntibisibwa
    say(T('Wasohotse.', 'Signed out.'));
  });

  /* ---------- kubika kuri konti ---------- */
  function wipe() {
    [CK, MK, META, OWNER, 'mifasa_user_name', 'mifasa_active_v3'].forEach(k => setLs(k, null));
    window.dispatchEvent(new CustomEvent('mifasa-chats'));
  }
  let busy = null, lastSeen = null;
  const state = () => (ls(CK) || '') + '|' + (ls(MK) || '') + '|' + lang();
  function sync() {                                   // true = byabitswe
    if (busy) return busy.then(sync);
    const u = get();
    if (!u || !u.token) return Promise.resolve(false);
    busy = (async () => {
      const snap = state(), meta = parse(ls(META), {}), del = {}, now = Date.now();
      const local = parse(ls(CK), []).filter(c => c.msgs && c.msgs.length);
      if (ls(MK) !== null) local.push({ id: 'mem', v: ls(MK) });
      const items = local.map(c => {
        const body = { ...c }; delete body.u;
        const h = JSON.stringify(body), m = meta[c.id];
        return { ...body, u: m && m.h === h ? m.u : m ? now : (+String(c.id).slice(1) || now) };
      });
      Object.keys(meta).forEach(id => { if (!items.some(x => x.id === id)) del[id] = now; });
      try {
        const j = await call({ action: 'user_sync', token: u.token, items, del });
        if (state() !== snap || !get()) return false;      // hari icyahindutse hagati aho: tuzongera
        const next = {}, chats = [];
        j.items.forEach(x => {
          const body = { ...x }; delete body.u;
          next[x.id] = { h: JSON.stringify(body), u: x.u };
          if (x.id === 'mem') setLs(MK, x.v); else chats.push(body);
        });
        const changed = JSON.stringify(chats) !== JSON.stringify(parse(ls(CK), []).filter(c => c.msgs && c.msgs.length));
        setLs(CK, JSON.stringify(chats)); setLs(META, JSON.stringify(next)); lastSeen = state();
        if (changed) window.dispatchEvent(new CustomEvent('mifasa-chats'));
        return true;
      } catch (e) {
        if (e.code === 'session') { put({ ...u, token: null }); paint(); }
        return false;
      }
    })().finally(() => { busy = null; });
    return busy;
  }
  setInterval(() => { if (!document.hidden && state() !== lastSeen) sync(); }, 30000);
  document.addEventListener('visibilitychange', () => { if (state() !== lastSeen || !document.hidden) sync(); });

  /* ---------- MIFASA AI imenya izina ryawe ---------- */
  const ASK_NAME = /(\bnitwa nde\b|\bmfite ?irihe zina\b|\bizina ryanjye (ni irihe|ni nde|urarizi)\b|\buzi izina ryanjye\b|\buranzi\b\??$|\bwhat(?:'|’| i)?s my name\b|\bdo you know my name\b|\bwho am i\b)/i;
  let tries = 0;
  const hook = setInterval(() => {
    const ai = window.MifasaAI;
    if (ai && ai.askAsync && !ai.askAsync.mifasaName) {
      const prev = ai.askAsync;
      ai.askAsync = async function (q, n) {
        const u = get();
        if (u && ASK_NAME.test(String(q).trim())) {
          const d = document.createElement('div');
          d.textContent = /[a-z]/i.test(q) && /name|who am/i.test(q) ? '🤖 Your name is ' + u.name + '.' : '🤖 Witwa ' + u.name + '.';
          return { items: [], corrected: '', html: d.outerHTML };
        }
        return prev.apply(this, arguments);
      };
      ai.askAsync.mifasaName = true;
    }
    if (++tries > 60) clearInterval(hook);
  }, 500);

  paint();
  if (get() && !get().token) btn.textContent += ' ⚠️';
  sync();
})();
