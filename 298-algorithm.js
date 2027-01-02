/* ---------------------------------------------------------- */
/* 298. ALGORITHM: amakuru atondekwa hakurikijwe umusomyi     */
/* Needs: renderNextNewsPage attachCardAudioHandlers          */
/*        renderCardHTML mifasaHomeNews readLS writeLS        */
/* data-sid ku ikarita ishyirwaho na 300-translator.js        */
/* ---------------------------------------------------------- */
/* ---------- ALGORITHM Y'AMAKURU: bishya + ibyo usoma + ibitarasomwa ---------- */
/* Byose bibikwa muri telefone y'umusomyi gusa (mifasa_news). */
const MIFASA_TASTE_KEY = "mifasa_news", MIFASA_RANK_WINDOW = 200;
let mifasaFeedSrc = null, mifasaFeedList = [];
function mifasaTasteRead() {
  const t = readLS(MIFASA_TASTE_KEY, null);
  return t && t.seen && t.cat && t.src ? t : { seen: {}, cat: {}, src: {} };
}
function mifasaLearn(article, points) {
  if (!article) return;
  const t = mifasaTasteRead();
  const add = (map, key) => { if (key) map[key] = Math.min(8, (map[key] || 0) + points); };
  add(t.cat, String(article.category || ""));
  add(t.src, String(article.source || ""));
  t.seen[article.share_id] = 1;
  const keys = Object.keys(t.seen);
  keys.slice(0, Math.max(0, keys.length - 400)).forEach(k => { delete t.seen[k]; });
  writeLS(MIFASA_TASTE_KEY, t);
}
function mifasaRankNews(list, taste, now) {
  const scored = list.slice(0, MIFASA_RANK_WINDOW).map((a, i) => {
    const days = a._ts ? Math.max(0, (now - a._ts) / 864e5) : 30;
    const liked = Math.min(1.5, (taste.cat[a.category] || 0) * 0.25) + Math.min(1.5, (taste.src[a.source] || 0) * 0.25);
    return { a, i, score: 4 * Math.pow(0.5, days / 2) + liked - (taste.seen[a.share_id] ? 2 : 0) };
  });
  scored.sort((x, y) => y.score - x.score || x.i - y.i);
  const out = [];
  while (scored.length) {
    // isoko rimwe ntirirenza inkuru 2 zikurikirana
    const one = out[out.length - 1], two = out[out.length - 2];
    let i = 0;
    while (i < scored.length - 1 && one && two && one.source && one.source === two.source && scored[i].a.source === one.source) i++;
    out.push(scored.splice(i, 1)[0].a);
  }
  return out.concat(list.slice(MIFASA_RANK_WINDOW));
}
/* Order is fixed until the news data changes, so infinite scroll never repeats or skips a story. */
function mifasaFeedNews() {
  const home = mifasaHomeNews();
  if (mifasaFeedSrc !== home) { mifasaFeedSrc = home; mifasaFeedList = mifasaRankNews(home, mifasaTasteRead(), Date.now()); }
  return mifasaFeedList;
}

renderNextNewsPage = function () {
  if (!latestNewsBox) return;
  const nextBatch = mifasaFeedNews().slice(mifasaRenderedCount, mifasaRenderedCount + MIFASA_PAGE_SIZE);
  if (nextBatch.length === 0) return;
  latestNewsBox.insertAdjacentHTML("beforeend", nextBatch.map(renderCardHTML).join(""));
  mifasaRenderedCount += nextBatch.length;
  attachCardAudioHandlers(latestNewsBox);
};

const __algoAttach = attachCardAudioHandlers;
attachCardAudioHandlers = function (container) {
  if (container && !container.dataset.algoBound) {
    container.dataset.algoBound = "1";
    container.addEventListener("click", event => {
      const hit = event.target.closest && event.target.closest("a, [data-play-card], .mf-vid, [data-audio-id], [data-share-id], [data-card-ai] button");
      const card = hit && hit.closest("[data-sid]");
      if (!card) return;
      const story = allNews.find(a => String(a.share_id) === card.getAttribute("data-sid"));
      mifasaLearn(story, hit.matches("[data-share-id]") ? 2 : 1);
      if (story && story.video && window.MifasaTaste) window.MifasaTaste.like({ src: story.source }, 0.5);
    });
  }
  __algoAttach(container);
};
