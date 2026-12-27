/* Indimi: Ikinyarwanda (umwimerere), English, Kiswahili, Français. */
let mfLang='rw';
try{mfLang=localStorage.getItem('mfLang')||'rw'}catch(e){}
(()=>{
  const D={"Byose":["All","Zote","Tout"],"Amakuru":["News","Habari","Actualités"],"Amafoto":["Photos","Picha","Photos"],"Videos":["Videos","Video","Vidéos"],"Zose":["All","Zote","Toutes"],"❤️ Nabitse":["❤️ Saved","❤️ Zilizohifadhiwa","❤️ Enregistrés"],"🎮 Udukino":["🎮 Games","🎮 Michezo","🎮 Jeux"],"⌂ Ahabanza":["⌂ Home","⌂ Mwanzo","⌂ Accueil"],"Shakisha cyangwa ubaze, ukande Enter...":["Search or ask, then press Enter...","Tafuta au uliza, kisha bonyeza Enter...","Cherchez ou demandez, puis Entrée..."],"Shakisha videos...":["Search videos...","Tafuta video...","Chercher des vidéos..."],"Biraza...":["Loading...","Inapakia...","Chargement..."],"Iyandikishe":["Sign up","Jisajili","S’inscrire"],"Reba ibindi":["Show more","Ona zaidi","Voir plus"],"Siba ibyo app yize":["Reset recommendations","Futa mapendekezo","Réinitialiser les suggestions"],"Iyandikishe kuri MIFASARW":["Sign up to MIFASARW","Jisajili kwenye MIFASARW","S’inscrire à MIFASARW"],"Izina ryawe":["Your name","Jina lako","Votre nom"],"Itariki y’amavuko":["Date of birth","Tarehe ya kuzaliwa","Date de naissance"],"Umunsi":["Day","Siku","Jour"],"Ukwezi":["Month","Mwezi","Mois"],"Umwaka":["Year","Mwaka","Année"],"Mutarama":["January","Januari","Janvier"],"Gashyantare":["February","Februari","Février"],"Werurwe":["March","Machi","Mars"],"Mata":["April","Aprili","Avril"],"Gicurasi":["May","Mei","Mai"],"Kamena":["June","Juni","Juin"],"Nyakanga":["July","Julai","Juillet"],"Kanama":["August","Agosti","Août"],"Nzeri":["September","Septemba","Septembre"],"Ukwakira":["October","Oktoba","Octobre"],"Ugushyingo":["November","Novemba","Novembre"],"Ukuboza":["December","Desemba","Décembre"],"Komeza":["Continue","Endelea","Continuer"],"Komeza utiyandikishije":["Continue without signing up","Endelea bila kujisajili","Continuer sans inscription"],"Bibikwa muri telefone yawe gusa.":["Stored only on your phone.","Huhifadhiwa kwenye simu yako tu.","Enregistré uniquement sur votre téléphone."],"Andika izina n’itariki y’amavuko byuzuye.":["Enter your name and full date of birth.","Andika jina na tarehe kamili ya kuzaliwa.","Saisissez votre nom et votre date de naissance complète."],"📤 Sangiza":["📤 Share","📤 Shiriki","📤 Partager"],"✨ Sobanura":["✨ Explain","✨ Eleza","✨ Expliquer"],"MIFASA AI iratekereza...":["MIFASA AI is thinking...","MIFASA AI inafikiri...","MIFASA AI réfléchit..."],"Nta gisubizo cyabonetse.":["No answer found.","Hakuna jibu.","Aucune réponse."],"MIFASA AI ntiboneka ubu. Ongera ugerageze.":["MIFASA AI is unavailable. Try again.","MIFASA AI haipatikani. Jaribu tena.","MIFASA AI est indisponible. Réessayez."],"Nta cyabonetse.":["Nothing found.","Hakuna kilichopatikana.","Aucun résultat."],"✨ Baza MIFASA AI":["✨ Ask MIFASA AI","✨ Uliza MIFASA AI","✨ Demander à MIFASA AI"],"📲 Tumira inshuti":["📲 Invite a friend","📲 Alika rafiki","📲 Inviter un ami"],"📢 Yamamaza hano":["📢 Advertise here","📢 Tangaza hapa","📢 Annoncez ici"],"🐍 Inzoka":["🐍 Snake","🐍 Nyoka","🐍 Serpent"],"🧠 Ibuka":["🧠 Memory","🧠 Kumbukumbu","🧠 Mémoire"],"Hitamo umukino.":["Choose a game.","Chagua mchezo.","Choisissez un jeu."],"Kurura urutoki cyangwa ukande imyambi.":["Swipe or press the arrows.","Telezesha au bonyeza mishale.","Glissez ou appuyez sur les flèches."],"Ni wowe ❌. Tangira!":["You are ❌. Start!","Wewe ni ❌. Anza!","Vous êtes ❌. Commencez !"],"Watsinze! 🎉":["You win! 🎉","Umeshinda! 🎉","Gagné ! 🎉"],"Telefone iratsinze.":["The phone wins.","Simu imeshinda.","Le téléphone gagne."],"Muranganyije.":["Draw.","Sare.","Égalité."],"Shaka amashusho asa.":["Find the matching pictures.","Tafuta picha zinazofanana.","Trouvez les paires."]};
  const i=['en','sw','fr'].indexOf(mfLang);
  window.mfAsk=()=>['Sobanura muri make mu Kinyarwanda: ','Explain briefly in English: ','Eleza kwa ufupi kwa Kiswahili: ','Explique brièvement en français : '][i+1];
  const tr=s=>{const k=s.trim(),v=Object.hasOwn(D,k)&&D[k][i];return v?s.replace(k,()=>v):s};
  /* Titles of news and videos are left as published. */
  function walk(n){
    if(n.nodeType===3){if(n.parentElement&&n.parentElement.closest('h3,small,.ai,script,style'))return;const v=tr(n.data);if(v!==n.data)n.data=v;return}
    if(n.nodeType!==1)return;
    if(n.placeholder)n.placeholder=tr(n.placeholder);
    n.childNodes.forEach(walk);
  }
  addEventListener('DOMContentLoaded',()=>{
    const s=document.createElement('select');s.setAttribute('aria-label','Language');
    s.style.cssText='flex:none;display:block;margin:6px 10px 0 auto;padding:6px';
    [['rw','Kinyarwanda'],['en','English'],['sw','Kiswahili'],['fr','Français']].forEach(([v,t])=>s.add(new Option(t,v)));
    s.value=mfLang;
    s.onchange=()=>{try{localStorage.setItem('mfLang',s.value)}catch(e){}location.reload()};
    document.body.prepend(s);
    /* The sign-up screen covers the page, so it gets its own copy. */
    const join=document.getElementById('join');
    if(join){const c=s.cloneNode(true);c.value=mfLang;c.onchange=()=>{s.value=c.value;s.onchange()};join.prepend(c)}
    if(i<0)return;
    document.documentElement.lang=mfLang;
    walk(document.body);
    new MutationObserver(list=>list.forEach(m=>m.type==='characterData'?walk(m.target):m.addedNodes.forEach(walk))).observe(document.body,{subtree:true,childList:true,characterData:true});
    const a=window.alert.bind(window);window.alert=m=>a(tr(String(m)));
  });
})();
