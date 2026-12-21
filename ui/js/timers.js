// 타이머 · 알람 · 뽀모도로 · 공부 시간(이 PC에만)과 끝났을 때 올라오는 카드.
import { $, esc, fmtDur, fmtMin, hmOf, load, reduced, save, ymd } from './core.js';
import { drawDock } from './dock.js';

/* ── 카드 알림: 가운데 칸 아래쪽에 한 장씩 올라온다. 소리는 내지 않는다. 닫을 때까지 남는다 ── */
export const toastsEl = $('#toasts');
function toast({ kind, title, text = '', snooze }) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.setAttribute('role', 'status');
  el.innerHTML = `<p class="toast__head"><span>${esc(kind)}</span><time>${hmOf(Date.now())}</time></p><p class="toast__title">${esc(title)}</p>${text ? `<p class="toast__text">${esc(text)}</p>` : ''}<p class="toast__acts">${snooze ? '<button type="button" class="u-btn-ghost" data-t="snooze">+5분</button>' : ''}<button type="button" class="u-btn-ghost" data-t="close">닫기</button></p>`;
  el.addEventListener('click', (e) => { const b = e.target.closest('[data-t]'); if (!b) return; if (b.dataset.t === 'snooze') snooze(); dismiss(el); });
  toastsEl.append(el);
  while (toastsEl.children.length > 4) toastsEl.firstElementChild.remove();
  if (!reduced) el.animate([{ transform: 'translateY(28px) scale(0.96)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 380, easing: 'cubic-bezier(0.2, 0.9, 0.25, 1)' });
}
export function dismiss(el) {
  if (reduced) return el.remove();
  el.animate([{ opacity: 1 }, { opacity: 0, transform: 'translateY(14px) scale(0.98)' }], { duration: 200, fill: 'forwards' }).onfinish = () => el.remove();
}
export const TM_KEY = 'urigg-hub-timers', PO_KEY = 'urigg-hub-pomo', ST_KEY = 'urigg-hub-study';
export let timers = load(TM_KEY, []); // { kind: 'timer'|'alarm', end, label, ms, study }
export const setTimers = (list) => { timers = list; save(TM_KEY, timers); drawDock(); };
export const setPomo = (p) => { pomo = p; save(PO_KEY, pomo); drawDock(); };
export let pomo = load(PO_KEY, null); // { focus, rest, total, round, phase: 'focus'|'rest', end }
export const study = load(ST_KEY, { days: {}, running: null });
// 알람은 몇 시간 뒤일 수 있어 빼고, 타이머와 뽀모도로만
export const nextEnd = () => { const v = Math.min(...timers.filter((t) => t.kind === 'timer').map((t) => t.end), pomo ? pomo.end : Infinity); return Number.isFinite(v) ? v : null; };
export const addStudy = (min, day = ymd()) => { study.days[day] = Math.max(0, (study.days[day] || 0) + min); save(ST_KEY, study); };
export function addTimer(ms, label = '', kind = 'timer', asStudy = false, end = Date.now() + ms) {
  timers.push({ kind, end, label, ms, study: asStudy }); timers.sort((a, b) => a.end - b.end); save(TM_KEY, timers); drawDock();
}
function pomoStep(now) {
  const late = now - pomo.end > 120_000; // 허브가 꺼져 있던 사이에 지난 것
  if (pomo.phase === 'focus') {
    addStudy(pomo.focus, ymd(pomo.end));
    if (late) { toast({ kind: '뽀모도로', title: '허브가 꺼져 있는 동안 멈췄어요', text: `집중 ${pomo.round}/${pomo.total}까지 공부 시간에 더했어요` }); pomo = null; }
    else if (pomo.round >= pomo.total) { toast({ kind: '뽀모도로', title: `집중 ${pomo.total}번 모두 끝`, text: `${fmtMin(pomo.focus * pomo.total)}을 공부 시간에 더했어요` }); pomo = null; }
    else { pomo.phase = 'rest'; pomo.end += pomo.rest * 60_000; toast({ kind: '뽀모도로', title: `집중 ${pomo.round}/${pomo.total} 끝`, text: `${pomo.rest}분 쉬어요` }); }
  } else if (late) { toast({ kind: '뽀모도로', title: '허브가 꺼져 있는 동안 멈췄어요', text: `집중 ${pomo.round}/${pomo.total}까지 했어요` }); pomo = null; }
  else { pomo.round++; pomo.phase = 'focus'; pomo.end += pomo.focus * 60_000; toast({ kind: '뽀모도로', title: `휴식 끝 · 집중 ${pomo.round}/${pomo.total}`, text: `${pomo.focus}분 집중해요` }); }
  save(PO_KEY, pomo);
}
let ticking = false;
function tickTimers() {
  const now = Date.now(), due = timers.filter((t) => t.end <= now);
  if (due.length) {
    timers = timers.filter((t) => t.end > now); save(TM_KEY, timers);
    for (const t of due) {
      const late = now - t.end > 90_000 ? `허브가 꺼져 있어서 ${fmtDur(now - t.end)} 늦게 알려요` : '';
      if (t.study) addStudy(t.ms / 60_000, ymd(t.end));
      const again = () => addTimer(5 * 60_000, t.label);
      if (t.kind === 'alarm') toast({ kind: '알람', title: t.label || `${hmOf(t.end)} 알람`, text: late || `${hmOf(t.end)}이에요`, snooze: again });
      else toast({ kind: '타이머', title: `${t.label || fmtDur(t.ms)} 끝`, text: late || (t.label ? `${fmtDur(t.ms)} 타이머` : '') + (t.study ? ' · 공부 시간에 더했어요' : ''), snooze: again });
    }
  }
  if (pomo && pomo.end <= now) pomoStep(now);
  const running = !!nextEnd();
  if (running || ticking) drawDock(); // 사이드바 Commands 옆 남은 시간
  ticking = running;
}
setInterval(tickTimers, 1000);
