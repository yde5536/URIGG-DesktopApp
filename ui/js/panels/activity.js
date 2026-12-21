// 칸: Activity.
import { DAY, S, ago, daysAgo, esc, hm, kst, md, ymd } from '../core.js';

/* ── 칸: Activity (잔디 크게 + 최근 커밋 + 저장소별) ──
   GitHub 공개 이벤트에는 2025년부터 커밋 메시지가 빠져서, 최근에 푸시한 공개 저장소 몇 개의 커밋 목록을 직접 읽는다 (10분에 한 번) */
let commits = [], commitsAt = 0;
export async function loadCommits() {
  if (Date.now() - commitsAt < 10 * 60_000) return;
  commitsAt = Date.now();
  const ev = await Store.local('https://api.github.com/users/yde5536/events/public?per_page=100');
  if (!Array.isArray(ev)) { commitsAt = Date.now() - 9 * 60_000; return; } // 실패하면 1분 뒤부터 다시
  const repos = [...new Set(ev.filter((e) => e.type === 'PushEvent').map((e) => e.repo.name))].slice(0, 5);
  const lists = await Promise.all(repos.map((r) => Store.local(`https://api.github.com/repos/${r}/commits?per_page=20`).then((c) => (Array.isArray(c) ? c : [])
    .filter((x) => x.author?.type !== 'Bot' && !/\[bot\]/i.test(x.commit?.author?.name || '')) // 매시간 도는 캘린더 자동 커밋 같은 것은 뺀다
    .map((x) => ({ repo: r.split('/')[1], msg: x.commit.message.split('\n')[0], date: x.commit.author?.date || x.commit.committer?.date, url: x.html_url })))));
  commits = lists.flat().sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
}
export function streakDays() { const days = S.activity || {}; let s = 0; for (let d = days[ymd()] ? 0 : 1; days[ymd(Date.now() - d * DAY)]; d++) s++; return s; }
// 지난 53주 잔디와 합계 (첫 화면 아래의 잔디도 같이 쓴다)
export function yearGrass() {
  const days = S.activity || {}, last = 52 * 7 + kst().getUTCDay(), start = Date.now() - last * DAY, mon = ymd().slice(0, 7);
  const y = { cells: '', total: 0, week: 0, month: 0, active: 0, best: ['', 0] };
  for (let i = 0; i <= last; i++) {
    const key = ymd(start + i * DAY), n = days[key] || 0;
    y.total += n; if (i >= 52 * 7) y.week += n; if (key.startsWith(mon)) y.month += n; if (n) y.active++; if (n > y.best[1]) y.best = [key, n];
    y.cells += `<i class="${n === 0 ? '' : n === 1 ? 'l1' : n <= 3 ? 'l2' : 'l3'}" title="${key} · ${n} commits"></i>`;
  }
  return y;
}
export function activityBig() {
  const { cells, total, week, month, active, best } = yearGrass();
  const byRepo = Object.entries(commits.reduce((m, c) => ((m[c.repo] = (m[c.repo] || 0) + 1), m), {})).sort((a, b) => b[1] - a[1]), top = byRepo[0]?.[1] || 1;
  const when = (iso) => (daysAgo(iso) <= 0 ? hm(iso) : ago(iso));
  return `<div class="ac">
    <section class="ac__grass"><div class="ac__grid">${cells}</div>
      <dl class="ac__stats"><div><dt>연속</dt><dd>${streakDays()}일</dd></div><div><dt>이번 주</dt><dd>${week}</dd></div><div><dt>이번 달</dt><dd>${month}</dd></div><div><dt>1년</dt><dd>${total.toLocaleString()}</dd></div><div><dt>커밋한 날</dt><dd>${active}일</dd></div><div><dt>가장 많은 날</dt><dd>${best[1] ? `${md(best[0])} · ${best[1]}` : '—'}</dd></div></dl>
    </section>
    <section class="ac__cols">
      <div><h3>최근 커밋 <span>공개 저장소</span></h3><ol class="rows ac__commits">${commits.slice(0, 14).map((c) => `<li><span>${esc(c.repo)}</span><a href="${esc(c.url)}">${esc(c.msg)}</a><time>${when(c.date)}</time></li>`).join('') || `<li class="empty">${commitsAt ? '불러오지 못했어요' : '불러오는 중…'}</li>`}</ol></div>
      <div><h3>저장소별 <span>최근 커밋 기준</span></h3><ul class="ac__repos">${byRepo.map(([r, n]) => `<li><span>${esc(r)}</span><span class="meter"><i style="width:${(n / top) * 100}%"></i></span><b>${n}</b></li>`).join('')}</ul></div>
    </section>
  </div>`;
}
