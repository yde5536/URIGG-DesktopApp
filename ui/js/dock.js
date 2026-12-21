// 사이드바와 가운데 칸. 새 칸은 PANELS에 한 줄 + DOCK_GROUPS에 id. 내용은 panels/ 아래 파일에 둔다.
import { $, S, ago, esc, hm, kst, left, reduced } from './core.js';
import { nextEnd } from './timers.js';
import { cmd, exec } from './terminal.js';
import { lockEl } from './lock.js';
import { lastMs, netBig } from './panels/network.js';
import { ctfLen, curVuln, newKev, stepVuln, vulnBig } from './panels/vuln.js';
import { ALL_DOCS, cmdsBig, docDetail, docOf, docSel, setDoc } from './panels/docs.js';
import { appVer, hubLatest, patchBig, progBig } from './panels/programs.js';
import { bindTools, toolsBig } from './panels/tools.js';
import { W, bindWeather, loadWeather, wDesc, weatherBig } from './panels/weather.js';
import { bindMemo, bindTodo, memoBig, memoCards, memos, todoBig, todos } from './panels/notes.js';
import { activityBig, loadCommits, streakDays } from './panels/activity.js';
import { SYS, sysLoop, systemBig } from './panels/system.js';

const PANELS = [
  { id: 'news', title: 'Security News', status: () => ({ text: S.news.length ? `${S.news.length}건` : '—' }),
    body: () => (S.news.length ? `<ol class="rows">${S.news.map((x) => `<li><span>${esc(x.source)}</span><a href="${esc(x.link)}">${esc(x.title)}</a><time>${ago(x.date)}</time></li>`).join('')}</ol>` : `<p class="empty">${S.got.news ? '최근 3일 안에 올라온 뉴스가 없어요.' : '뉴스를 아직 불러오지 못했어요.'}</p>`) },
  { id: 'kev', title: 'KEV', status: () => { const n = newKev().length; return n ? { text: `${n} new`, warn: true } : { text: S.kev.length ? `${S.kev.length}건` : '—' }; },
    body: () => (!S.kev.length ? '<p class="empty">KEV를 아직 불러오지 못했어요.</p>' : '') + `<ol class="rows">${S.kev.map((v) => `<li><span>${esc(v.vendor)}</span><a href="https://nvd.nist.gov/vuln/detail/${esc(v.cve)}">${v.ransomware ? '<b class="chip">랜섬웨어</b> ' : ''}${esc(v.cve)} · ${esc(v.product)}</a><time>${ago(`${v.added}T12:00:00-05:00`)}</time></li>`).join('')}</ol>` },
  { id: 'vuln', title: 'Vuln', status: () => ({ text: curVuln()?.alias || '—' }), body: () => vulnBig() },
  { id: 'ctf', title: 'CTF', status: () => ({ text: S.ctf.length ? `${S.ctf.length}개 · 초보 ${S.ctf.filter((e) => e.beginner).length}` : '—' }),
    body: () => `<ul class="rows ctf">${S.ctf.map((e) => { const live = Date.parse(e.start) <= Date.now(); return `<li><a href="${esc(e.url)}">${esc(e.title)}${e.beginner ? '<b class="chip">초보</b>' : ''}</a><time>${live ? `진행 중 · ${Math.max(0, Math.ceil((Date.parse(e.finish) - Date.now()) / 3_600_000))}시간 남음` : `${kst(Date.parse(e.start)).getUTCMonth() + 1}/${kst(Date.parse(e.start)).getUTCDate()} ${hm(e.start)} · ${ctfLen(e)}`}</time></li>`; }).join('') || `<li class="empty">${S.got.ctf ? '45일 안에 예정된 CTF가 없어요.' : 'CTF를 아직 불러오지 못했어요.'}</li>`}</ul>` },
  { id: 'tools', title: 'Tools', keep: true, status: () => ({ text: '인코딩 · 해시' }), body: () => toolsBig(), bind: (b) => bindTools(b) },
  { id: 'net', title: 'Network', status: () => { const m = lastMs(); return { text: m === undefined ? '—' : m === null ? '끊김' : `${m} ms`, warn: m === null }; }, body: () => netBig() },
  { id: 'weather', title: 'Weather', status: () => (W.now ? { text: `${Math.round(W.now.temperature_2m)}° ${wDesc(W.now.weather_code)}` } : { text: '—' }), body: () => weatherBig(), bind: (b) => bindWeather(b), onOpen: () => loadWeather().then(() => open === 'weather' && refreshBig(true)) },
  { id: 'todo', title: 'Todo', status: () => { const n = todos.filter((t) => !t.done).length; return { text: n ? `${n}개 남음` : '—' }; }, body: () => todoBig(), bind: (b) => bindTodo(b) },
  { id: 'memo', title: 'Memo', keep: true, status: () => ({ text: memos.length ? `${memos.length}개` : '—' }), body: () => memoBig(), bind: (b) => bindMemo(b), onData: (b) => { b.querySelector('#mm-grid').innerHTML = memoCards(); } },
  { id: 'activity', title: 'Activity', status: () => ({ text: `연속 ${streakDays()}일` }), body: () => activityBig(), onOpen: () => loadCommits().then(() => open === 'activity' && refreshBig(true)) },
  { id: 'system', title: 'System', keep: true, status: () => (SYS ? { text: `CPU ${Math.round(SYS.cpu)}%` } : { text: '—' }), body: () => systemBig(), onOpen: () => sysLoop(true), onClose: () => sysLoop(false) },
  // 위: 지금 쓰는 이 허브(버전·업데이트), 아래: 다른 프로그램 내려받기. 허브에서 허브를 받는 건 이상하니까
  // 패치노트: 모든 버전, 최근 것이 맨 위 (data/patches.json, 릴리스할 때마다 맨 위에 한 칸 더한다)
  { id: 'patch', title: 'Patch Notes', status: () => ({ text: S.patches[0] ? `v${S.patches[0].v}` : '—' }), body: () => patchBig() },
  { id: 'programs', title: 'Programs', status: () => (hubLatest && appVer && hubLatest !== appVer ? { text: '새 버전', warn: true } : { text: appVer ? `v${appVer}` : '—' }), body: () => progBig() },
  // 명령어 설명서. 타이머가 돌면 상태 자리에 가장 먼저 끝나는 것의 남은 시간
  { id: 'cmds', title: 'Commands', status: () => { const n = nextEnd(); return n ? { text: `⏱ ${left(n - Date.now())}` } : { text: `${ALL_DOCS.length}개` }; }, body: () => cmdsBig() },
];
// 사이드바: 비슷한 것끼리 묶고 묶음마다 작은 제목을 단다. 정의 순서와 따로 여기서만 바꾼다
const DOCK_GROUPS = [
  ['오늘', ['todo', 'weather', 'memo']],
  ['보안', ['news', 'kev', 'vuln', 'ctf', 'tools']],
  ['기록 · PC', ['activity', 'net', 'system']],
  ['허브', ['programs', 'patch', 'cmds']],
];
const ORDER = DOCK_GROUPS.flatMap(([, ids]) => ids);
PANELS.sort((a, b) => ORDER.indexOf(a.id) - ORDER.indexOf(b.id));

/* 사이드바 그리기 */
const dock = $('#dock');
export function drawDock() {
  if (!dock.children.length) {
    const item = (p) => `<li><button type="button" class="dock__item" data-id="${p.id}"><b>${esc(p.title)}</b><span></span></button></li>`;
    dock.innerHTML = DOCK_GROUPS.map(([name, ids]) => `<li class="dock__group" aria-hidden="true">${esc(name)}</li>${ids.map((id) => item(PANELS.find((p) => p.id === id))).join('')}`).join('');
  }
  for (const p of PANELS) { const s = p.status(), sp = dock.querySelector(`[data-id="${p.id}"] span`); sp.textContent = s.text; sp.className = s.warn ? 'is-warn' : ''; }
}
dock.addEventListener('click', (e) => { const b = e.target.closest('.dock__item'); if (b) summon(b.dataset.id); });

/* 불러오기: 사이드바 버튼 자리에서 터미널 자리로 날아가며 커진다. Esc면 같은 시간의 부드러운 곡선으로 돌아간다 */
export const stage = $('#stage'), FLY = 420;
export let open = null, flying = false;
const flyFrames = (from, to) => [
  { transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width}, ${from.height / to.height})`, opacity: 0.6 },
  { transform: 'none', opacity: 1 },
];
// 열린 칸 다시 그리기. auto(데이터가 저절로 바뀐 때)면 쓰던 글을 지우지 않게: keep 칸은 onData만, 입력 중인 칸은 그대로 둔다
export function refreshBig(auto) {
  const el = stage.querySelector('.big__body'), p = PANELS.find((x) => x.id === open);
  if (!el || !p) return;
  if (auto) {
    if (p.keep) return p.onData?.(el);
    const typing = [...el.querySelectorAll('input, textarea')].some((i) => i === document.activeElement || i.value !== i.defaultValue);
    if (typing) return;
  }
  // 안쪽 목록을 스크롤해 둔 자리를 지킨다
  const all = () => [el, ...el.querySelectorAll('*')], tops = all().map((x) => x.scrollTop);
  el.innerHTML = p.body();
  if (tops.some(Boolean)) all().forEach((x, i) => { if (tops[i]) x.scrollTop = tops[i]; });
}
export function summon(id) {
  const p = PANELS.find((x) => x.id === id);
  if (!p || flying || open === id) return;
  if (open) back(true);
  const btn = dock.querySelector(`[data-id="${id}"]`), el = document.createElement('article');
  el.className = 'u-tile big';
  el.innerHTML = `<div class="u-tile__head"><h2 class="u-tile__title" style="font-size:1.75rem">${esc(p.title)}</h2><button type="button" class="big__esc"><kbd>Esc</kbd> 터미널로</button></div><div class="big__body">${p.body()}</div>`;
  el.querySelector('.big__esc').onclick = () => back();
  el.addEventListener('click', (e) => {
    if (e.target.closest('[data-act="vuln-next"]')) stepVuln(1);
    if (e.target.closest('[data-act="vuln-prev"]')) stepVuln(-1);
    const d = e.target.closest('[data-doc]');
    if (d) {
      setDoc(d.dataset.doc);
      el.querySelectorAll('.cb__cmd').forEach((b) => b.classList.toggle('is-on', b === d));
      const det = el.querySelector('.cb__detail'); det.innerHTML = docDetail(docOf(docSel)); det.scrollTop = 0;
    }
    if (e.target.closest('[data-act="hub-update"]')) { back(); exec('update'); }
    const x = e.target.closest('[data-ex]');
    if (x) { back(); cmd.value = x.dataset.ex; }
  });
  document.activeElement?.blur?.(); // 터미널 입력칸이 ← → 키를 가져가지 않게
  stage.append(el); stage.classList.add('is-summoned'); btn.classList.add('is-away'); open = id;
  // 입력칸이 있는 칸: bind는 .big__body에 한 번만 이벤트를 단다 (안쪽을 다시 그려도 남는다). onOpen은 데이터 받기·주기적 갱신 시작
  p.bind?.(el.querySelector('.big__body'));
  p.onOpen?.();
  if (!reduced) {
    flying = true;
    el.animate(flyFrames(btn.getBoundingClientRect(), el.getBoundingClientRect()), { duration: FLY, easing: 'cubic-bezier(0.2, 0.9, 0.25, 1)' }).onfinish = () => { flying = false; };
    el.querySelector('.big__body').animate([{ opacity: 0 }, { opacity: 0, offset: 0.5 }, { opacity: 1 }], { duration: FLY });
  }
}
export function back(instant) {
  if (!open) return;
  const el = stage.querySelector('.big'), btn = dock.querySelector(`[data-id="${open}"]`);
  PANELS.find((x) => x.id === open)?.onClose?.();
  open = null; stage.classList.remove('is-summoned');
  const done = () => { el.remove(); btn.classList.remove('is-away'); if (lockEl.hidden) cmd.focus(); };
  if (reduced || instant) { flying = false; return done(); }
  flying = true;
  el.querySelector('.big__body').animate([{ opacity: 1 }, { opacity: 0, offset: 0.35 }, { opacity: 0 }], { duration: FLY + 60, fill: 'forwards' });
  el.animate(flyFrames(btn.getBoundingClientRect(), el.getBoundingClientRect()).reverse(), { duration: FLY + 60, easing: 'cubic-bezier(0.45, 0, 0.2, 1)', fill: 'forwards' }).onfinish = () => { flying = false; done(); };
}
export const IDS = PANELS.map((p) => p.id);
