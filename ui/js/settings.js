// 창 버튼, 설정 판, 업데이트 확인.
import { $, S, T, esc, invoke, saveSettings, settings, win } from './core.js';
import { termLine } from './terminal.js';
import { drawAll } from './data.js';
import { lock, lockEl } from './lock.js';

/* ── 창 버튼 ── */
$('#win-min').onclick = () => win?.minimize();
$('#win-max').onclick = () => win?.toggleMaximize();
$('#win-close').onclick = () => { if (!win) return; if (settings.close === 'tray') win.hide(); else invoke('plugin:process|exit', { code: 0 }).catch(() => win.close()); };
// 끄는 자리(data-tauri-drag-region)의 두 번 누르기는 Tauri가 이미 처리한다. 여기서 또 하면 커졌다 바로 돌아온다
$('.bar').addEventListener('dblclick', (e) => { if (!e.target.closest('button') && !e.target.hasAttribute('data-tauri-drag-region')) win?.toggleMaximize(); });
// Alt+F4 · 작업 표시줄의 '창 닫기'도 설정의 '닫기 버튼'을 따른다
win?.onCloseRequested?.((e) => { if (settings.close === 'tray') { e.preventDefault(); win.hide(); } })?.catch?.(() => {});

/* ── 설정 ── */
$('#btn-settings').onclick = () => { if (lockEl.hidden) $('#settings').hidden = !$('#settings').hidden; };
$('#settings-close').onclick = () => { $('#settings').hidden = true; };
$('#set-size').value = settings.size; $('#set-close').value = settings.close; $('#set-idle').value = String(settings.idle); $('#set-startlock').checked = settings.startLock; $('#set-update').checked = settings.update;
export const applySize = async (v, atStart) => {
  if (!v || !win) return;
  if (atStart && await win.isMaximized().catch(() => false)) return; // 최대화해 둔 창은 그대로
  const [w, h] = v.split('x').map(Number), L = T.dpi?.LogicalSize || T.window?.LogicalSize;
  if (L) win.setSize(new L(w, h)).then(() => { if (!atStart) return win.center(); }).catch(() => {});
};
$('#set-size').onchange = (e) => { settings.size = e.target.value; saveSettings(); applySize(settings.size); };
$('#set-close').onchange = (e) => { settings.close = e.target.value; saveSettings(); };
$('#set-idle').onchange = (e) => { settings.idle = +e.target.value; saveSettings(); };
$('#set-startlock').onchange = (e) => { settings.startLock = e.target.checked; saveSettings(); };
$('#set-update').onchange = (e) => { settings.update = e.target.checked; saveSettings(); };
invoke('plugin:autostart|is_enabled').then((on) => { $('#set-autostart').checked = !!on; }).catch(() => { $('#set-autostart').disabled = true; });
$('#set-autostart').onchange = (e) => invoke(`plugin:autostart|${e.target.checked ? 'enable' : 'disable'}`).catch(() => {});
$('#set-logout').onclick = () => { Auth.signOut(); S.loggedIn = false; S.events = []; S.ddays = []; drawAll(); $('#cal-frame').contentWindow?.location.reload(); lock(); };
export const checkUpdate = (manual) => invoke('check_update').then((r) => {
  const [state, v] = String(r).split(':');
  $('#set-version').textContent = state === 'latest' ? `${v} · 최신` : `${v}로 업데이트 중…`;
  if (manual && state === 'latest') termLine(`<span class="ok">✓</span> 최신 버전이에요 (${esc(v)})`);
  return { state, version: v };
}).catch((err) => { if (manual) termLine(`<span class="warn">업데이트 확인 실패</span> <span class="muted">${esc(String(err))}</span>`); else throw new Error(`업데이트 확인 실패: ${err}`); });
T?.app?.getVersion?.().then((v) => { $('#set-version').textContent = v; });
$('#set-check').onclick = () => checkUpdate(true);
