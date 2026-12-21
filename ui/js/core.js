// 공용 도구: 글자·시간 도우미, Tauri 연결, 설정, 받아 온 데이터(S), localStorage. 다른 파일을 부르지 않는다.

export const $ = (s) => document.querySelector(s);
export const esc = (s = '') => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const two = (n) => String(n).padStart(2, '0');
export const DAY = 86_400_000, KST = 9 * 3_600_000;
export const kst = (t = Date.now()) => new Date(t + KST); // 한국 시간을 UTC 필드로 읽는다 (getUTC*)
export const ymd = (t = Date.now()) => kst(t).toISOString().slice(0, 10);
export const kstDay = (t) => Math.floor((t + KST) / DAY);
export const daysAgo = (iso) => kstDay(Date.now()) - kstDay(Date.parse(iso));
export const ago = (iso) => { const d = daysAgo(iso); return d <= 0 ? '오늘' : d === 1 ? '어제' : `${d}일 전`; };
export const daysTo = (date) => Math.round((Date.parse(`${date}T00:00:00+09:00`) - Date.parse(`${ymd()}T00:00:00+09:00`)) / DAY);
export const ddLabel = (n) => (n === 0 ? 'D-DAY' : n > 0 ? `D-${n}` : `D+${-n}`);
export const md = (date) => { const [, m, d] = date.split('-').map(Number); return `${m}월 ${d}일`; };
export const hm = (iso) => { const t = kst(Date.parse(iso)); return `${two(t.getUTCHours())}:${two(t.getUTCMinutes())}`; };
export const WEEK = ['일', '월', '화', '수', '목', '금', '토'];
export const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ── Tauri (브라우저로 열면 없음: 미리보기에서도 화면은 돌아가게) ── */
export const T = window.__TAURI__;
export const invoke = (cmd, args) => (T ? T.core.invoke(cmd, args) : Promise.reject(new Error('no tauri')));
export const win = T?.window?.getCurrentWindow?.();
export const openUrl = (url) => (T ? invoke('plugin:opener|open_url', { url }) : window.open(url, '_blank', 'noopener'));
// 바깥 링크는 앱 안이 아니라 기본 브라우저로
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="http"]');
  if (!a) return;
  e.preventDefault();
  openUrl(a.href);
});
document.addEventListener('auxclick', (e) => { const a = e.button === 1 && e.target.closest('a[href^="http"]'); if (a) { e.preventDefault(); openUrl(a.href); } }); // 휠 클릭도

/* ── 설정 (이 PC에만) ── */
const SET_KEY = 'urigg-hub-settings';
let savedSet = {}; try { savedSet = JSON.parse(localStorage.getItem(SET_KEY) || '{}'); } catch {}
export const settings = { size: '', close: 'tray', idle: 30, startLock: true, update: true, ...savedSet };
export const saveSettings = () => localStorage.setItem(SET_KEY, JSON.stringify(settings));

/* ── 데이터 ── */
export const S = { news: [], kev: [], ctf: [], activity: {}, release: null, posts: [], net: null, events: [], ddays: [], vulns: [], keywords: [], patches: [], loggedIn: false, got: {} }; // got: 한 번이라도 받아 온 것 (없음과 못 받음을 구분)
export const hmOf = (t) => { const k = kst(t); return `${two(k.getUTCHours())}:${two(k.getUTCMinutes())}`; };

/* ── 타이머 · 알람 · 뽀모도로 · 공부 시간(이 PC에만) · 메모 · 할 일(Supabase로 여러 PC가 같이, sync.js) ── */
export const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
export const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
export const left = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)), h = Math.floor(s / 3600); return h ? `${h}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}` : `${two(Math.floor(s / 60))}:${two(s % 60)}`; };
export const fmtMin = (m) => { m = Math.round(m); const h = Math.floor(m / 60); return h ? `${h}시간${m % 60 ? ` ${m % 60}분` : ''}` : `${m}분`; };
export const fmtDur = (ms) => { const s = Math.round(ms / 1000); return s < 60 ? `${s}초` : s < 3600 && s % 60 ? `${Math.floor(s / 60)}분 ${s % 60}초` : fmtMin(ms / 60_000); };
