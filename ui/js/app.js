// 시작점. 순서: 잠금(로그인·PIN) → 데이터 불러오기 → 화면. 단축키도 여기.
import { $, S, esc, settings, win } from './core.js';
import { buildAlerts, drawGrass, drawTimeline } from './home.js';
import { drawDdays } from './ddays.js';
import { back, drawDock, open, refreshBig } from './dock.js';
import { dismiss, toastsEl } from './timers.js';
import { body, exec, termLine } from './terminal.js';
import { refreshAll, refreshIfDue } from './data.js';
import { canOpen, lock, lockEl, started, unlock } from './lock.js';
import { applySize, checkUpdate } from './settings.js';
import { ping, schedulePing } from './panels/network.js';
import { stepVuln } from './panels/vuln.js';
import { appVer, patchText } from './panels/programs.js';
import { syncNotes } from './panels/notes.js';

/* ── 단축키 ── */
addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && lockEl.hidden) { if (!$('#settings').hidden) $('#settings').hidden = true; else if (open) back(); else if (toastsEl.lastElementChild) dismiss(toastsEl.lastElementChild); }
  if (open === 'vuln' && (e.key === 'ArrowRight' || e.key === 'ArrowLeft') && !e.target.closest('input, textarea, select')) { e.preventDefault(); stepVuln(e.key === 'ArrowRight' ? 1 : -1); }
  if (e.ctrlKey && e.key.toLowerCase() === 'l') { e.preventDefault(); lock(); }
  if (e.ctrlKey && e.key === ',') { e.preventDefault(); if (lockEl.hidden) $('#settings').hidden = false; }
  if (e.key === 'F5') { e.preventDefault(); if (started) refreshAll(); }
  if (e.key === 'F11' && win) { e.preventDefault(); win.isFullscreen().then((f) => win.setFullscreen(!f)).catch(() => {}); }
});

// 업데이트하고 처음 켰으면 이번 버전에서 바뀐 점을 터미널에 한 번
function showNewPatch() {
  if (!appVer) return;
  const K = 'urigg-hub-seen-version';
  let seen = null; try { seen = localStorage.getItem(K); localStorage.setItem(K, appVer); } catch {}
  const p = S.patches.find((x) => x.v === appVer);
  if (seen && seen !== appVer && p) termLine(`<span class="ok">v${esc(appVer)}로 업데이트했어요</span>\n${patchText(p)}\n<span class="muted">patch list · open patch 로 지난 패치까지</span>`);
}

/* ── 시작: 잠금 화면부터 ── */
export function start() {
  termLine('<span class="muted">불러오는 중…</span>', 'loading');
  refreshAll().then(() => { body.querySelector('.loading')?.remove(); exec('fetch'); showNewPatch(); });
  schedulePing(); ping();
  // 분이 바뀌는 순간에 맞춰 다시 그린다 (30초마다 아무 때나 그리면 "지금"이 최대 30초 늦었다)
  const minuteTick = () => setTimeout(() => { drawTimeline(); refreshIfDue(); minuteTick(); }, 60_000 - (Date.now() % 60_000) + 30);
  minuteTick();
  addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    drawTimeline();
    if (!refreshIfDue()) syncNotes().then((changed) => { if (changed) { drawDock(); refreshBig(true); } }).catch(() => {});
  });
  addEventListener('online', () => refreshAll());
  addEventListener('resize', drawTimeline);
  if (settings.update) setTimeout(() => checkUpdate(false).catch(() => {}), 8000);
}
applySize(settings.size, true); // 크기만. 자리는 지난번 자리 그대로 (window-state)
drawDock(); drawTimeline(); drawDdays(); buildAlerts(); drawGrass();
// 켤 때 PIN 묻기를 끄면, 이미 로그인과 PIN이 있는 PC에선 바로 연다 (로그인이 만료됐으면 잠금 화면으로)
if (!settings.startLock && Auth.hasSession() && Auth.hasPin()) canOpen().then((ok) => (ok ? unlock() : lock()), () => lock());
else lock();
