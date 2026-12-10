
/* ---------------------------------------------------------- */
/* 290. SEASON: Christmas + New Year wishes from MIFASA        */
/*  - a small dismissible banner on the home page (10 Dec -    */
/*    10 Jan, Kigali time), remembered per phase and year       */
/*  - the AI adds the wish to its "Muraho / Hello" greeting     */
/* ---------------------------------------------------------- */
function mifasaSeasonInfo() {
  try {
    const d = kigaliNow(), m = d.getMonth() + 1, day = d.getDate(), y = d.getFullYear();
    const next = m === 12 ? y + 1 : y;
    let phase = "";
    if (m === 12 && day >= 10 && day <= 24) phase = "soon";
    else if (m === 12 && (day === 25 || day === 26)) phase = "xmas";
    else if ((m === 12 && day >= 27) || (m === 1 && day <= 10)) phase = "ny";
    if (!phase) return null;
    const T = {
      soon: {
        rw: `🎄 Noheli iregereje! MIFASA ibifurije Noheli nziza n'Umwaka Mushya muhire ${next}. Murakoze cyane ku bufatanye bwanyu no gushyigikira MIFASARW, ndetse no kuri YouTube na TikTok. Mugire amahoro, ubuzima bwiza n'ibyishimo mu miryango yanyu. 🎁`,
        en: `🎄 Christmas is near! MIFASA wishes you a Merry Christmas and a Happy New Year ${next}. Thank you so much for your partnership and for supporting MIFASARW, and also on YouTube and TikTok. May you have peace, good health and joy with your families. 🎁`
      },
      xmas: {
        rw: `🎅 Noheli nziza! MIFASA ibifurije Noheli nziza n'Umwaka Mushya muhire ${next}. Murakoze cyane ku bufatanye bwanyu no gushyigikira MIFASARW, ndetse no kuri YouTube na TikTok. Mubone amahoro, ubuzima bwiza, ibyishimo no gusabana n'abo mukunda. 🎄`,
        en: `🎅 Merry Christmas! MIFASA wishes you a Merry Christmas and a Happy New Year ${next}. Thank you so much for your partnership and for supporting MIFASARW, and also on YouTube and TikTok. May you find peace, good health, joy and time with the people you love. 🎄`
      },
      ny: {
        rw: `🎆 Umwaka Mushya muhire ${next}! MIFASA ibifurije umwaka wuzuye amahoro, ubuzima bwiza, ibyishimo n'intsinzi. Murakoze cyane ku bufatanye bwanyu no gushyigikira MIFASARW, ndetse no kuri YouTube na TikTok. Tuzakomezanya muri uyu mwaka! 🥳`,
        en: `🎆 Happy New Year ${next}! MIFASA wishes you a year full of peace, good health, joy and success. Thank you so much for your partnership and for supporting MIFASARW, and also on YouTube and TikTok. Let's keep going together this year! 🥳`
      }
    };
    return { phase, year: next, key: "mifasa_season_" + next + "_" + phase, rw: T[phase].rw, en: T[phase].en };
  } catch (e) { return null; }
}

function mifasaSeasonBanner() {
  try {
    if (typeof document === "undefined" || !document.body || window.top !== window) return;
    if (!/(^|\/)(index\.html)?$/i.test(location.pathname) || document.getElementById("mifasaSeason")) return;
    const s = mifasaSeasonInfo(); if (!s) return;
    try { if (localStorage.getItem(s.key) === "1") return; } catch (e) {}
    const box = document.createElement("div");
    box.id = "mifasaSeason"; box.setAttribute("role", "status");
    box.style.cssText = "display:flex;align-items:flex-start;gap:10px;margin:8px auto;max-width:960px;padding:12px 14px;border-radius:14px;background:linear-gradient(90deg,#0b7a4b,#c0392b);color:#fff;font:15px/1.45 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;box-shadow:0 2px 10px rgba(0,0,0,.18)";
    const msg = document.createElement("div"); msg.style.flex = "1";
    msg.textContent = currentLang === "en" ? s.en : s.rw;
    const x = document.createElement("button");
    x.type = "button"; x.textContent = "✕"; x.setAttribute("aria-label", currentLang === "en" ? "Close" : "Funga");
    x.style.cssText = "background:rgba(255,255,255,.2);color:#fff;border:0;border-radius:8px;padding:4px 10px;cursor:pointer;font-size:14px";
    x.addEventListener("click", () => { try { localStorage.setItem(s.key, "1"); } catch (e) {} box.remove(); });
    box.appendChild(msg); box.appendChild(x);
    document.body.insertBefore(box, document.body.firstChild);
  } catch (e) { /* a greeting must never break the page */ }
}

const __mifasaGreetOrig = getMifasaGreeting;
getMifasaGreeting = function (value) {
  const r = __mifasaGreetOrig(value);
  try {
    if (!r || r.type !== "greeting") return r;
    const hit = detectGreeting(value), s = mifasaSeasonInfo();
    if (!hit || hit.id !== "hello" || !s) return r;
    return Object.assign({}, r, { text_rw: r.text_rw + "\n\n" + s.rw, text_en: r.text_en + "\n\n" + s.en });
  } catch (e) { return r; }
};

if (typeof document !== "undefined") {
  const __go = () => setTimeout(mifasaSeasonBanner, 900);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", __go); else __go();
}
