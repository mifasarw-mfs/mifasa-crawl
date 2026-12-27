const $=id=>document.getElementById(id);
let songs=[],song=null,yt=null,audio=null,lines=[],active=-1,marks=[],rows=[];
const lyricsName=s=>s.lyrics||(/amajoro/i.test(s.title)?'amajoro.txt':'amagambo.txt');
const ytId=u=>(String(u||'').match(/(?:v=|youtu\.be\/|shorts\/|embed\/|live\/)([\w-]{11})/)||[])[1];
const json=f=>fetch(f,{cache:'no-cache'}).then(r=>r.ok?r.json():null).catch(()=>null);
const time=()=>audio?audio.currentTime:yt&&yt.getCurrentTime?yt.getCurrentTime():0;
function seek(t){if(audio){audio.currentTime=t;audio.play()}else if(yt&&yt.seekTo){yt.seekTo(t,true);yt.playVideo()}}
function parse(text){
  const secs=s=>s.replace(',','.').split(':').reduce((t,x)=>t*60+ +x,0);
  text=text.replace(/^\uFEFF/,'').replace(/\r/g,'');
  if(!text.includes('-->'))return /^\s*</.test(text)?[]:text.split('\n').map(t=>t.trim()).filter(Boolean).map(t=>({a:0,z:0,t}));
  return text.split(/\n\s*\n/).map(b=>{const l=b.split('\n'),i=l.findIndex(x=>x.includes('-->'));if(i<0)return null;
    const [a,z]=l[i].split('-->').map(x=>secs(x.trim().split(' ')[0]));return{a,z,t:l.slice(i+1).join('\n').trim()}}).filter(c=>c&&c.t);
}
let apiReady;
function api(){return apiReady||(apiReady=new Promise((ok,fail)=>{
  window.onYouTubeIframeAPIReady=ok;const s=document.createElement('script');s.src='https://www.youtube.com/iframe_api';
  s.onerror=()=>{apiReady=null;fail()};document.head.appendChild(s)}))}
/* Continuous play; after 45 minutes without a tap, ask before going on. */
let auto=false,touched=Date.now();
addEventListener('click',()=>touched=Date.now(),true);
function next(){
  if(!$('cont').checked||songs.length<2)return;
  if(Date.now()-touched>45*60e3){$('now').textContent='Umaze iminota 45 wumva. Fata akaruhuko, cyangwa uhitemo indirimbo ukomeze.';return}
  auto=true;play(songs[(songs.indexOf(song)+1)%songs.length]);
}
async function play(s){
  song=s;marks=[];rows=[];$('tap').disabled=true;$('edit').textContent='';
  if(yt&&yt.destroy)yt.destroy();yt=null;audio=null;$('player').textContent='';
  $('now').textContent=s.title;$('share').hidden=false;
  [...$('songs').children].forEach((b,i)=>b.className=songs[i]===s?'on':'');
  lines=[];active=-1;$('lyrics').textContent='';$('lyrics').hidden=true;
  const file=lyricsName(s),note=$('note');note.textContent='';
  fetch(file,{cache:'no-store'}).then(r=>r.ok?r.text():'').catch(()=>'').then(text=>{
    if(song!==s||lines.length)return;let list=parse(text);
    if(!list.length){
      try{list=parse(localStorage.getItem('mfLyrics:'+file)||'')}catch(e){}
      note.textContent=list.length?'Aya magambo ari muri telefone yawe gusa. Shyira '+file+' kuri Neocities ngo n’abandi bayabone.':'Nta magambo aboneka: dosiye '+file+' ntiri kuri Neocities.';
    }
    if(list.length)setLines(list);
  });
  const id=ytId(s.url);
  if(id){
    const d=document.createElement('div');$('player').appendChild(d);
    try{await api();if(song!==s)return;yt=new YT.Player(d,{videoId:id,playerVars:{playsinline:1,rel:0,autoplay:auto?1:0},events:{onStateChange:e=>{if(e.data===0&&song===s)next()}}})}
    catch(e){$('now').textContent='YouTube ntiboneka. Reba internet.'}
  }else{audio=document.createElement('audio');audio.controls=true;audio.src=s.url;audio.autoplay=auto;audio.onended=()=>{if(song===s)next()};$('player').appendChild(audio)}
}
setInterval(()=>{
  if(!lines.length)return;const t=time(),i=lines.findIndex(c=>t>=c.a&&t<c.z);
  if(i===active)return;active=i;
  [...$('lyrics').children].forEach((p,k)=>p.className=k===i?'on':'');
  const p=$('lyrics').children[i];if(p)$('lyrics').scrollTo({top:p.offsetTop-$('lyrics').offsetTop-$('lyrics').clientHeight/3,behavior:'smooth'});
},250);
$('share').onclick=()=>{
  const link=location.href.split('?')[0]+'?s='+songs.indexOf(song),text='Umva "'+song.title+'" ya MIFASA';
  if(navigator.share)navigator.share({title:song.title,text,url:link}).catch(()=>{});
  else location.href='https://wa.me/?text='+encodeURIComponent(text+' '+link);
};
/* Owner: record the moment each line starts, then save a lyrics file. */
$('begin').onclick=()=>{
  rows=$('words').value.split('\n').map(x=>x.trim()).filter(Boolean);
  if(!song||!rows.length||!(audio||(yt&&yt.seekTo))){$('msg').textContent='Banza uhitemo indirimbo, wandike n’amagambo.';return}
  marks=[];setLines([]);seek(0);$('tap').disabled=false;$('msg').textContent='Ukurikira: '+rows[0];
};
$('tap').onclick=()=>{
  marks.push(time());
  setLines(marks.map((a,i)=>({a,z:i+1<marks.length?marks[i+1]:a+6,t:rows[i]})));
  if(marks.length>=rows.length){$('tap').disabled=true;$('msg').textContent='Byarangiye. Kosora niba bikenewe, hanyuma ubike.'}
  else $('msg').textContent='Ukurikira: '+rows[marks.length];
};
/* Shows the lines in the player and, for the owner, in the editor. */
function setLines(list){
  lines=list.sort((x,y)=>x.a-y.a);active=-1;$('lyrics').hidden=!lines.length;$('lyrics').textContent='';$('edit').textContent='';
  lines.forEach((c,i)=>{
    const p=document.createElement('p');p.textContent=c.t;p.onclick=()=>seek(c.a);$('lyrics').appendChild(p);
    const r=document.createElement('div');r.className='row';
    const add=(tag,props)=>r.appendChild(Object.assign(document.createElement(tag),props));
    const move=t=>{const length=c.z-c.a;c.a=Math.max(0,t);c.z=c.a+length;if(i&&lines[i-1].z>c.a)lines[i-1].z=c.a;setLines(lines)};
    add('input',{type:'number',step:'0.1',min:'0',value:c.a.toFixed(1),onchange:e=>move(+e.target.value||0)});
    add('button',{type:'button',textContent:'⏱',title:'Igihe cy’ubu',onclick:()=>move(time())});
    add('button',{type:'button',textContent:'▶',title:'Umva',onclick:()=>seek(c.a)});
    add('button',{type:'button',textContent:'✕',title:'Siba',onclick:()=>{lines.splice(i,1);setLines(lines)}});
    add('input',{className:'w',value:c.t,onchange:e=>{c.t=e.target.value;p.textContent=c.t}});
    $('edit').appendChild(r);
  });
}
$('addline').onclick=()=>{if(!song)return;const a=time();setLines([...lines,{a,z:a+4,t:'Andika hano'}])};
/* 12 kHz mono WAV keeps a 4.5 minute song under the Worker's size limit. */
async function wavOf(file){
  const ac=new AudioContext(),buf=await ac.decodeAudioData(await file.arrayBuffer());ac.close();
  if(buf.duration>270)throw new Error('Indirimbo irenze iminota 4 n’igice.');
  const off=new OfflineAudioContext(1,Math.ceil(buf.duration*12000),12000),src=off.createBufferSource();src.buffer=buf;src.connect(off.destination);src.start();
  const d=(await off.startRendering()).getChannelData(0),b=new DataView(new ArrayBuffer(44+d.length*2)),str=(o,t)=>[...t].forEach((c,i)=>b.setUint8(o+i,c.charCodeAt(0)));
  str(0,'RIFF');b.setUint32(4,36+d.length*2,true);str(8,'WAVEfmt ');b.setUint32(16,16,true);b.setUint16(20,1,true);b.setUint16(22,1,true);b.setUint32(24,12000,true);b.setUint32(28,24000,true);b.setUint16(32,2,true);b.setUint16(34,16,true);str(36,'data');b.setUint32(40,d.length*2,true);
  d.forEach((x,i)=>b.setInt16(44+i*2,Math.max(-1,Math.min(1,x))*32767,true));
  const u=new Uint8Array(b.buffer);let t='';for(let i=0;i<u.length;i+=32768)t+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(t);
}
const ERR={owner_only:'Ongera winjire muri Owner mode (/owner muri MIFASA AI).',owner_invalid:'Ongera winjire muri Owner mode.',no_gemini_key:'Muri Cloudflare nta GEMINI_API_KEY ihari.',busy:'Gemini irahuze cyangwa yanze. Ongera ugerageze nyuma.'};
$('ai').onclick=async()=>{
  const f=$('songfile').files[0],s=song,video=s&&!f?ytId(s.url):'';
  if(!s||(!f&&!video)){$('msg').textContent='Banza uhitemo indirimbo n’iyo dosiye yayo.';return}
  if(lines.length&&!confirm('Amagambo ahari azasimburwa. Urakomeza?'))return;
  $('ai').disabled=true;$('msg').textContent='AI irimo kumva indirimbo...';
  try{
    const o=JSON.parse(localStorage.getItem('mifasa_owner_v1')||'{}');
    const r=await fetch('https://mifasa-llm.mifasarw.workers.dev/',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'lyrics',owner:o.t,words:$('words').value,...(video?{video}:{audio:{mime:'audio/wav',data:await wavOf(f)}})})});
    const d=await r.json();
    if(!d.lines)throw new Error((ERR[d.error]||'Byanze. Reba ko washyizemo worker.js nshya.')+(d.detail?' ['+d.detail+']':''));
    if(song===s){setLines(d.lines.map(x=>({a:x.a,z:x.b,t:x.t})));$('msg').textContent='Byarangiye. Umva, ukosore, hanyuma ubike.'}
  }catch(e){$('msg').textContent=e instanceof TypeError?'Kohereza byanze (internet cyangwa dosiye nini). Ongera ugerageze.':e.message||'Byanze.'}
  $('ai').disabled=false;
};
const stamp=s=>{const ms=Math.round(s*1000),p=(n,l=2)=>String(n).padStart(l,'0');return p(ms/36e5|0)+':'+p((ms/6e4|0)%60)+':'+p((ms/1000|0)%60)+','+p(ms%1000,3)};
const toText=()=>lines.every(c=>!c.z)?lines.map(c=>c.t).join('\n'):lines.map((c,i)=>(i+1)+'\n'+stamp(c.a)+' --> '+stamp(c.z)+'\n'+c.t+'\n').join('\n');
function keep(){
  if(!lines.length){$('msg').textContent='Nta magambo ahari.';return ''}
  const out=toText();try{localStorage.setItem('mfLyrics:'+lyricsName(song),out)}catch(e){}return out;
}
$('save').onclick=()=>{
  const out=keep(),name=song&&lyricsName(song);if(!out)return;
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([out],{type:'text/plain'}));a.download=name;document.body.appendChild(a);a.click();a.remove();
  $('msg').textContent='Shyira iyo dosiye kuri Neocities, uyihe izina '+name+' (app ishobora kuyibika mu rindi zina).';
};
$('copy').onclick=async()=>{
  const out=keep();if(!out)return;
  try{await navigator.clipboard.writeText(out);$('msg').textContent='Byakoporowe. Muri Neocities kora dosiye '+lyricsName(song)+', ushyiremo (Paste), ubike.'}
  catch(e){$('words').value=out;$('words').select();$('msg').textContent='Koporora ibiri mu gasanduku, ubishyire muri dosiye '+lyricsName(song)+'.'}
};
/* Typed or pasted words appear at once, without AI. */
$('show').onclick=()=>{
  const list=parse($('words').value);
  if(!song||!list.length){$('msg').textContent='Banza uhitemo indirimbo, wandike cyangwa ushyiremo amagambo.';return}
  setLines(list);keep();$('msg').textContent='Arahari. Ubu kanda 📋 Koporora.';
};
try{const o=JSON.parse(localStorage.getItem('mifasa_owner_v1'));$('maker').hidden=!(o&&o.exp>Date.now())}catch(e){}
/* songs.json first; without it, MIFASA videos found in videos.json. */
(async()=>{
  const mine=await json('songs.json');
  songs=((mine&&mine.songs)||[]).filter(s=>s.title&&s.url);
  if(!songs.length){
    const v=await json('videos.json');
    songs=((v&&v.videos)||[]).filter(x=>/amajoro|mifasa mizero/i.test(x.title||'')&&ytId(x.url||x.link))
      .map(x=>({title:x.title,url:x.url||x.link,lyrics:/amajoro/i.test(x.title)?'amajoro.txt':''}));
  }
  $('songs').textContent=songs.length?'':'Nta ndirimbo ndabona. Ongeramo dosiye songs.json.';
  songs.forEach(s=>{const b=document.createElement('button');b.type='button';b.textContent='🎵 '+s.title;b.onclick=()=>play(s);$('songs').appendChild(b)});
  const n=new URLSearchParams(location.search).get('s');
  if(songs.length)play(songs[n!==null&&songs[+n]?+n:0]);
})();
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
