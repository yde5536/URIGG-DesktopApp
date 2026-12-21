// 첫 화면: 시계 · 제목 · 오늘 타임라인 · 알림 · 잔디 · 키워드.
import { $, DAY, S, WEEK, ago, daysAgo, daysTo, ddLabel, esc, hm, kst, kstDay, md, reduced, two, ymd } from './core.js';
import { newKev } from './panels/vuln.js';
import { streakDays, yearGrass } from './panels/activity.js';

/* ── 시계 · 날짜 · 지지직 제목 ── */
const tick = () => {
  const t = kst(), clock = `${two(t.getUTCHours())}:${two(t.getUTCMinutes())}:${two(t.getUTCSeconds())}`;
  $('#clock').textContent = clock;
  $('#lock-clock').textContent = clock.slice(0, 5);
  $('#date').textContent = `${t.getUTCMonth() + 1}월 ${t.getUTCDate()}일 ${WEEK[t.getUTCDay()]}요일`;
};
tick(); setInterval(tick, 1000);
const GLYPHS = '!<>-_\\/[]{}=+*^?#', title = $('#title');
const scramble = (to) => {
  const len = Math.max(title.textContent.length, to.length), t0 = performance.now();
  const step = (now) => {
    const k = Math.min(1, (now - t0) / 700);
    title.textContent = [...Array(len)].map((_, i) => (i < to.length * k ? to[i] || '' : GLYPHS[(Math.random() * GLYPHS.length) | 0])).join('');
    if (k < 1) requestAnimationFrame(step); else title.textContent = to;
  };
  requestAnimationFrame(step);
};
let titleAt = 1; const TITLES = ['URIGG', 'Security.log HUB'];
setInterval(() => { if (!document.hidden) { titleAt = 1 - titleAt; scramble(TITLES[titleAt]); } }, 15000);

/* ── 타임라인: '지금'은 위 1/3에 고정, 일정이 위로 흐른다 (1시간 = 44px) ── */
const tl = $('#timeline'), PX_H = 44;
export function drawTimeline() {
  const t = kst(), now = t.getUTCHours() * 60 + t.getUTCMinutes(), nowY = tl.clientHeight * 0.33;
  const y = (min) => nowY + ((min - now) / 60) * PX_H;
  const today = ymd(), tomorrow = ymd(Date.now() + DAY);
  const todays = S.events.filter((e) => ymd(Date.parse(e.start_at)) === today);
  $('#allday').innerHTML = todays.filter((e) => e.all_day).map((e) => `<span>종일 · ${esc(e.emoji ? `${e.emoji} ` : '')}${esc(e.title)}</span>`).join('');
  let html = '';
  for (const h of [0, 3, 6, 9, 12, 15, 18, 21, 24].filter((hh) => Math.abs(hh * 60 - now) > 30)) html += `<div class="tl__item is-day" style="top:${y(h * 60)}px"><i></i><time>${two(h % 24)}:00</time><span>${h === 24 ? '내일' : ''}</span></div>`;
  for (const e of todays.filter((x) => !x.all_day)) {
    const at = hm(e.start_at), [hh, mm] = at.split(':').map(Number), min = hh * 60 + mm;
    html += `<div class="tl__item${min < now ? ' is-past' : ''}" style="top:${y(min)}px"><i></i><time>${at}</time><span>${esc(e.title)}</span></div>`;
  }
  S.events.filter((e) => ymd(Date.parse(e.start_at)) === tomorrow).slice(0, 4).forEach((e, i) => { html += `<div class="tl__item" style="top:${y(24 * 60 + 60 + i * 40)}px"><i></i><time>내일</time><span>${esc(e.title)}</span></div>`; });
  if (!S.loggedIn) html += `<div class="tl__item is-day" style="top:${nowY + 60}px"><i></i><time></time><span>로그인하면 오늘 일정이 보여요</span></div>`;
  html += `<div class="tl__now"><i></i><b>지금 ${two(t.getUTCHours())}:${two(t.getUTCMinutes())}</b></div>`;
  tl.innerHTML = html;
}

/* ── 알림 (웹사이트 알림과 같은 규칙) ── */
const URGENT = /긴급|제로데이|0-?day|zero-day|critical|치명|CVSS\s*(9|10)|actively exploited|악용 중/i;
export function buildAlerts() {
  const a = [];
  for (const n of S.news.filter((x) => daysAgo(x.date) <= 2 && URGENT.test(x.title)).slice(0, 3)) a.push({ warn: true, text: `${n.source} · ${n.title}`, time: ago(n.date), href: n.link });
  const nk = newKev(); if (nk.length) a.push({ warn: true, text: `KEV 새 항목 ${nk.length} · ${nk[0].vendor} ${nk[0].product}`, time: ago(`${nk[0].added}T12:00:00-05:00`), href: 'https://www.cisa.gov/known-exploited-vulnerabilities-catalog' });
  for (const e of S.ctf.filter((x) => x.beginner && !x.onsite && Date.parse(x.start) - Date.now() <= 7 * DAY).slice(0, 2)) a.push({ warn: true, text: `${e.title} · 초보 CTF가 곧 시작해요`, time: `${kst(Date.parse(e.start)).getUTCMonth() + 1}/${kst(Date.parse(e.start)).getUTCDate()}`, href: e.url });
  for (const d of S.ddays.filter((x) => [0, 1].includes(daysTo(x.target)))) a.push({ text: `${d.title} ${ddLabel(daysTo(d.target))}`, time: md(d.target) });
  if (S.release && daysAgo(S.release.publishedAt) <= 3) a.push({ text: `코워크 캘린더 ${S.release.tag} 나왔어요`, time: ago(S.release.publishedAt), href: S.release.url });
  if (S.posts[0]) { const d = daysAgo(S.posts[0].date); if (d >= 14) a.push({ text: `블로그에 ${d}일째 새 글이 없어요`, time: '새 글 쓰기', href: 'https://urigg-security.tistory.com/manage/newpost' }); }
  $('#alert-rows').innerHTML = a.length ? a.map((x) => { const inner = `<b>${x.warn ? '!' : '·'}</b><span>${esc(x.text)}</span><time>${esc(x.time || '')}</time>`; return `<li class="${x.warn ? 'is-warn' : ''}">${x.href ? `<a href="${esc(x.href)}" style="display:contents">${inner}</a>` : inner}</li>`; }).join('') : '<li class="empty">새 알림이 없어요</li>';
  const warn = a.filter((x) => x.warn).length;
  for (const el of [$('#alert-count'), $('#bar-count')]) { el.textContent = warn; el.hidden = !warn; }
}
$('#btn-alerts').onclick = () => $('#alerts-section').scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' });

/* ── 잔디 (53주 전체, 칸 너비 안에서 칸 크기가 줄어든다) ── */
export function drawGrass() {
  const y = yearGrass();
  $('#grass').innerHTML = y.cells;
  $('#g-streak').textContent = `${streakDays()}일`; $('#g-week').textContent = y.week.toLocaleString(); $('#g-total').textContent = y.total.toLocaleString();
}

/* ── 오늘의 키워드 ── */
export function drawKeyword() {
  const k = S.keywords.length ? S.keywords[kstDay(Date.now()) % S.keywords.length] : null;
  $('#kw-term').textContent = k?.[0] || '—'; $('#kw-name').textContent = k?.[1] || ''; $('#kw-desc').textContent = k?.[2] || '';
}
