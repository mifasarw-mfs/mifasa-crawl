const fs = require("fs");
let src = fs.readFileSync("script.js", "utf8");
const end = src.lastIndexOf("})();");
src = src.slice(0, end) + "\nwindow.__articleTest={mifasaHubAnswer,MIFASA_HUB};\n" + src.slice(end);

const storage = {};
global.localStorage = {
  getItem: key => storage[key] ?? null,
  setItem: (key, value) => { storage[key] = String(value); },
  removeItem: key => { delete storage[key]; }
};
const days = Array.from({ length: 45 }, (_, i) => new Date(Date.UTC(2026, 11, 19) - i * 864e5).toISOString().slice(0, 10));
const day = days[0], shareId = "MN202612_solar_test";
let llmRequest = null;
const archive = d => ({
  articles: [{
    title_rw: "Gahunda y'izuba izageza umuriro ku ngo zo mu cyaro",
    title_en: "Rwanda solar programme will connect rural households",
    summary_rw: "Gahunda izageza amashanyarazi ku ngo zo mu cyaro.",
    summary_en: "The solar programme will connect rural households to electricity.",
    date: d + "T08:00:00Z",
    link: "https://example.rw/solar-programme",
    source: "KT Press",
    share_id: d === day ? shareId : "MN_" + d,
    category: "news"
  }]
});
const fullText = "Rwanda's solar programme will connect 200,000 rural households to electricity by 2028. The programme is being delivered with support from local energy companies. Officials said the project will prioritize homes that are not connected to the national grid.";
global.fetch = async (url, options = {}) => {
  const u = String(url);
  if (u === "http://llm") {
    llmRequest = JSON.parse(options.body);
    return { ok: true, status: 200, json: async () => ({ text: "The story says 200,000 households will receive electricity by 2028." }) };
  }
  if (u.endsWith("news-archive/index.json")) return { ok: true, json: async () => days };
  const a = u.match(/news-archive\/(\d{4}-\d{2}-\d{2})\.json/);
  if (a) return { ok: true, json: async () => archive(a[1]) };
  const f = u.match(/news-full\/(\d{4}-\d{2}-\d{2})\.json/);
  if (f && f[1] === day) return { ok: true, json: async () => ({ items: { [shareId]: { w: 40, t: fullText } } }) };
  return { ok: false, status: 404, json: async () => ({}) };
};
global.window = { MIFASA_API_ONLY: true, location: { search: "", href: "http://x/", origin: "http://x" } };
global.document = { body: null, documentElement: {}, addEventListener() {}, getElementById: () => null, querySelectorAll: () => [], createElement: () => ({}), hidden: false };
global.location = window.location;
global.navigator = {};
const log = console.log;
console.log = () => {};
try { (0, eval)(src); } catch (e) {}
console.log = log;

const ok = (name, value) => log((value ? "PASS " : "FAIL ") + name);
const plain = result => String(result && result.html || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
if (!window.__articleTest || !window.MifasaAI) {
  log("FAIL MIFASA AI harness did not load");
  process.exit(1);
}
setTimeout(() => { log("FAIL test timed out"); process.exit(1); }, 30000).unref();
(async () => {
  await window.MifasaAI.hubLoad(5, true);
  const summary = await window.__articleTest.mifasaHubAnswer("Summarize the Rwanda solar programme article");
  const summaryText = plain(summary);
  ok("summary uses full story text", !!summary && summary.articleGrounded && /200,000 rural households/.test(summaryText));
  ok("summary links to its source", !!summary && summary.article.link === "https://example.rw/solar-programme");

  const answer = await window.__articleTest.mifasaHubAnswer("How many rural households will the solar programme connect?");
  ok("fact answer is grounded in the article", !!answer && answer.articleGrounded && /200,000/.test(plain(answer)));

  window.MIFASA_LLM_URL = "http://llm";
  const remote = await window.MifasaAI.hubAnswer("Summarize the Rwanda solar programme article");
  const fullContext = llmRequest && llmRequest.context.find(x => x.src === "news_full");
  ok("external AI receives full article text", !!fullContext && /200,000 rural households/.test(fullContext.text));
  ok("external answer cites the story and discloses sending its text", !!remote && /solar-programme/.test(remote.html) && /sent to the external AI/.test(remote.html));
  delete window.MIFASA_LLM_URL;

  window.MifasaAI.resetConversation();
  const chat = await window.MifasaAI.askAsync("Summarize the Rwanda solar programme article");
  ok("chat flow uses the full article answer", !!chat && chat.articleGrounded && /200,000/.test(plain(chat)));
  process.exit(summary && answer && chat && summary.articleGrounded && answer.articleGrounded && chat.articleGrounded && /200,000/.test(plain(answer)) && /200,000/.test(plain(chat)) ? 0 : 1);
})().catch(e => { log("FAIL " + e.message); process.exit(1); });
