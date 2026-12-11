MIFASA FACES - GUHUZA AMAFOTO ASA N'INKURU ZIFITANYE ISANO
===========================================================

ICYO IKORA
- Buri foto y'inkuru nshya: ishakisha isura (1 cyangwa 2 gusa; amafoto y'imbaga arasimbukwa), igakora "igikumwe cy'isura" (imibare 128), igereranya n'izindi, hanyuma IFOTO IRASIBWA. Nta foto ibikwa.
- Inkuru zifite isura imwe zishyirwa mu itsinda rimwe -> MIFASA AI yongeraho "Wasoma n'ibi bifitanye isano" (inkuru zivuga umuntu umwe).
- UWO MENYA N'ISURA: abantu BOHEREJE AMAFOTO YABO BWITE gusa (consent), nka wowe.
- ABANDI: baraterana mu matsinda gusa (nta zina). Itsinda ribona izina GUSA iyo imitwe y'inkuru 3+ ivuga izina rimwe (60%+). Ntibigera bivuga umuntu ukoresheje isura yonyine.
- Amatsinda adafite izina asibwa nyuma y'iminsi 30.

DOSIYE ZO GUSHYIRA (mu mizi ya repo, nta folder)
  crawl-faces.js   enroll-faces.js   faces-engine.js   upload-faces.js
  .github/workflows/crawl.yml   (isimbura iya kera; reba "NIBA crawl.yml YAWE YAHINDUTSE" hasi)
  script.js  (isimbura iya kera, irimo na Noheli + gahunda yo guhuza n'amatsinda y'isura)
  -> Niba ukoresha parts/ : shyiramo ubwoko-bwa-parts/298-faces.js na apply-faces.js, ukore  node apply-faces.js  (aho gusimbuza script.js)

GUTANGA ISURA YAWE (intambwe ya 1)
1. Fata amafoto 3 kugeza kuri 5 ESHANU y'isura yawe: urumuri rwiza, ureba imbere, ISURA IMWE GUSA ku ifoto (wowe wenyine), nta kirahure cy'izuba.
2. Yitwe:   face-Izina_Ryawe-1.jpg , face-Izina_Ryawe-2.jpg , face-Izina_Ryawe-3.jpg   (umwanya = underscore, urugero face-Jean_Claude-1.jpg)
3. GitHub -> repo -> Add file -> Upload files -> shyiramo amafoto (mu mizi) -> Commit.
4. Workflow itangira yonyine (cyangwa Actions -> mifasa-crawl -> Run workflow). Mu log ya "FACES - enrol" uzabona "enrolled <Izina>".
5. Amafoto ahita asibwa muri repo; hasigara imibare gusa muri faces-known.json.
   ICYITONDERWA: GitHub ibika amateka (history). Niba repo ari PUBLIC, amafoto ashobora kuba akiboneka mu mateka ya commit. Niba ubishaka, tuma repo iba PRIVATE mbere yo kuyashyiramo.
   Ifoto itemewe (urugero ifite isura 3) irasigara kandi ikabwirwa muri log: iyisimbuze.

GUKOSORA / KWIBAGIRWA (faces-corrections.json mu mizi ya repo)
  { "rename": {"c0007":"Izina ryiza"}, "forget": ["c0009"], "merge": [["c0003","c0004"]], "forgetPerson": ["p-izina-ryawe"] }
  rename = guhindura izina ry'itsinda | forget = gusiba itsinda | merge = guhuza amatsinda abiri | forgetPerson = kwibagirwa umuntu wiyandikishije burundu

NIBA crawl.yml YAWE YAHINDUTSE
  Niba warahinduye crawl.yml nyuma y'iyo nakoresheje, ntuyisimbuze. Ongeramo ibi gusa:
  1) muri push -> paths: "crawl-faces.js", "enroll-faces.js", "faces-engine.js", "upload-faces.js", "faces-corrections.json", "face-*.jpg", "face-*.jpeg", "face-*.png"
  2) mbere ya "Keep the new files in the repo": steps 3 za "FACES - ..." (install, enrol, group)
  3) muri "Keep the new files": git add faces-known.json faces-clusters.json faces-seen.json crawl-faces.json  +  git add -A -- 'face-*.jpg' 'face-*.jpeg' 'face-*.png'
  4) nyuma ya "Upload STORIES ONLY ... HUB": step "Upload the faces file" (node upload-faces.js)

IBYO IGIHE KIRIMO / IMIKORERE
- Ikora buri saha (hamwe na slow mode), ireba amafoto ~100+ ku isaha, ikajya mbere ku mashya. Backlog ya mbere ishobora gufata amasaha make.
- Amafoto ya WebP/AVIF arasimbukwa kuri ubu (JPG na PNG gusa).
- Faces zifite isura isa cyane zishobora guhuzwa nabi (itsinda risa ariko atari umuntu umwe). Koresha "merge/forget/rename".
- Ubu ni Intambwe ya 1. Ikurikira: urupapuro rw'abantu (people.html), no gushyira amazina muri MIFASA AI (ibibazo nka "inkuru za <izina>").
