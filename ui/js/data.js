// 데이터 불러오기와 다시 불러올 때 정하기.
import { DAY, S, daysAgo, ymd } from './core.js';
import { buildAlerts, drawGrass, drawKeyword, drawTimeline } from './home.js';
import { drawDdays } from './ddays.js';
import { drawDock, refreshBig } from './dock.js';
import { loadWeather } from './panels/weather.js';
import { syncNotes } from './panels/notes.js';

/* ── 데이터 불러오기 ── */
async function loadPublic() {
  const [news, kev, ctf, gh, blog, net] = await Promise.all([Store.api('news'), Store.api('kev'), Store.api('ctf'), Store.api('github'), Store.api('blog'), Store.net()]);
  // 못 받은 것은 전에 받아 둔 것을 그대로 둔다
  if (news?.items) { S.news = news.items; S.got.news = true; }
  if (kev?.items) S.kev = kev.items;
  if (ctf?.events) { S.ctf = ctf.events; S.got.ctf = true; }
  S.news = S.news.filter((n) => /^https?:/.test(n.link) && daysAgo(n.date) <= 3);
  S.ctf = S.ctf.filter((e) => Date.parse(e.finish) > Date.now());
  S.activity = gh?.activity || S.activity; S.release = gh?.release || S.release;
  S.posts = blog?.posts || S.posts;
  S.net = net || S.net;
  return !!(news || kev || ctf || gh);
}
async function loadPrivate() {
  const s = await Auth.session();
  S.loggedIn = !Auth.expired();
  if (!S.loggedIn) { S.events = []; S.ddays = []; return true; }
  if (!s) return false; // 인터넷 문제: 받아 둔 것을 그대로 둔다
  let ok = true;
  const from = `${ymd()}T00:00:00+09:00`, to = `${ymd(Date.now() + 2 * DAY)}T00:00:00+09:00`;
  try { S.events = (await Auth.rest(`events?select=title,emoji,start_at,all_day&start_at=gte.${encodeURIComponent(from)}&start_at=lt.${encodeURIComponent(to)}&order=start_at.asc&limit=50`)) || []; } catch { ok = false; }
  try { S.ddays = (await Auth.rest('ddays?select=id,title,target,is_main&order=target.asc')) || []; } catch { ok = false; }
  await syncNotes().catch(() => {});
  return ok;
}
// keep: 입력 중인 글을 지우지 않도록 데이터가 바뀌어도 저절로 다시 그리지 않는 칸 (Tools)
export function drawAll() { drawDock(); drawTimeline(); drawDdays(); buildAlerts(); drawGrass(); drawKeyword(); refreshBig(true); }
// 전부 새로 받기. 이미 받는 중이면 그것을 같이 기다린다. 다 받았으면 true
// 다음 때(nextAt): 잘 되면 30분 뒤, 안 되면 1·2·4…분 뒤, 날짜가 바뀌거나 인터넷이 다시 되면 바로
let refreshing = null, nextAt = 0, failedTimes = 0, shownDay = '';
export function refreshAll() {
  refreshing ||= Promise.all([loadPublic().then(async (ok) => { await loadWeather(true); return ok; }), loadPrivate()]).then((r) => r.every(Boolean), () => false).then((ok) => {
    failedTimes = ok ? 0 : failedTimes + 1;
    nextAt = Date.now() + (ok ? 30 : Math.min(30, 2 ** (failedTimes - 1))) * 60_000;
    shownDay = ymd(); refreshing = null; drawAll();
    return ok;
  }); // 날씨는 IP 위치(S.net)를 받은 다음
  return refreshing;
}
export const refreshIfDue = () => { if (document.hidden || (Date.now() < nextAt && shownDay === ymd())) return false; refreshAll(); return true; };
Promise.all([Store.local('data/keywords.json'), Store.local('data/vulns.json'), Store.local('data/patches.json')]).then(([k, v, pn]) => { S.keywords = k || []; S.vulns = v || []; S.patches = pn || []; drawKeyword(); drawDock(); });
