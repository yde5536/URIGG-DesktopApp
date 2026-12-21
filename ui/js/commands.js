// 터미널 명령어. 새 명령어는 CMDS에 하나 + cmd-docs.js에 설명 하나.
import { $, DAY, S, T, WEEK, ago, daysTo, ddLabel, esc, fmtDur, fmtMin, hm, hmOf, invoke, kst, kstDay, left, md, openUrl, save, two, win, ymd } from './core.js';
import { addDday, mainDd } from './ddays.js';
import { IDS, open, summon } from './dock.js';
import { ST_KEY, addStudy, addTimer, nextEnd, pomo, setPomo, setTimers, study, timers } from './timers.js';
import { body, clearHistory, history, termLine } from './terminal.js';
import { refreshAll } from './data.js';
import { lock } from './lock.js';
import { checkUpdate } from './settings.js';
import { lastMs } from './panels/network.js';
import { ctfLen, newKev, setVuln, vulnAt } from './panels/vuln.js';
import { docOf } from './panels/docs.js';
import { appVer, hubLatest, patchText } from './panels/programs.js';
import { memos, saveMemos, saveTodos, setMemos, setTodos, todos, tooLong } from './panels/notes.js';

const kv = (rows) => `<span class="kv">${rows.map(([k, v]) => `<span class="kv__k">${k}</span><span>${v}</span>`).join('')}</span>`;
const opts = (rest, names) => { const on = {}; let r = rest; for (;;) { const m = r.match(/^(-[a-z]+)(?:\s+|$)/i); if (!m || !names.includes(m[1])) break; on[m[1]] = true; r = r.slice(m[0].length); } return [on, r]; };
const usage = (name) => `<span class="warn">사용법:</span> ${docOf(name).usage.map(esc).join('  ·  ')}  <span class="muted">(help ${name})</span>`;
export const warnLine = (s) => `<span class="warn">${s}</span>`;
const nextEvent = () => { const now = Date.now(); return S.events.filter((e) => !e.all_day && Date.parse(e.start_at) > now)[0]; };
export const CMDS = {
  help: (a) => {
    if (a[0]) {
      const d = docOf(a[0]);
      if (!d) return warnLine(`help: 모르는 명령어 '${esc(a[0])}'`);
      return `<b>${d.name}</b>  <span class="muted">${esc(d.chapter)} · ${esc(d.group)}</span>\n${esc(d.short)}\n\n<span class="ok">사용법</span>\n${d.usage.map((u) => `  ${esc(u)}`).join('\n')}${d.opts.length ? `\n\n<span class="ok">옵션</span>${kv(d.opts.map(([k, v]) => [esc(k), esc(v)]))}` : ''}${d.ex.length ? `\n<span class="ok">예시</span>\n${d.ex.map((x) => `  ${esc(x)}`).join('\n')}` : ''}${d.notes.length ? `\n\n${d.notes.map((n) => `<span class="muted">· ${esc(n)}</span>`).join('\n')}` : ''}`;
    }
    return CMD_DOCS.map((c) => `<span class="chap">${esc(c.chapter)}</span>\n${kv(c.groups.map((g) => [esc(g.name), g.cmds.map((d) => d.name).join('  ')]))}`).join('') + '<span class="muted">help &lt;명령어&gt; 자세히 · open cmds 설명서 칸</span>';
  },
  fetch: () => {
    const nx = nextEvent(), m = mainDd(), nk = newKev();
    let inTime = ''; if (nx) { const d = Math.round((Date.parse(nx.start_at) - Date.now()) / 60000); inTime = d >= 60 ? `${Math.floor(d / 60)}시간 ${d % 60}분 뒤` : `${d}분 뒤`; }
    const row = (k, v) => `<span class="ff__k">${k}</span><span>${v}</span>`, t = kst();
    return `<div class="ff"><img src="brand/logo/emblem-320.webp" alt="" width="112" height="112"><div class="ff__info"><p class="ff__title"><b>urigg</b>@<b>hub</b></p><p class="ff__rule"></p>${[
      row('날짜', `${t.getUTCMonth() + 1}월 ${t.getUTCDate()}일 ${WEEK[t.getUTCDay()]}요일`),
      row('버전', appVer ? `v${esc(appVer)}${hubLatest && hubLatest !== appVer ? ` · <span class="warn">새 버전 v${esc(hubLatest)}</span>` : (S.patches.find((p) => p.v === appVer) ? ` · <span class="muted">${esc(S.patches.find((p) => p.v === appVer).title)}</span>` : '')}` : '<span class="muted">미리보기</span>'),
      row('다음 일정', nx ? `<b>${esc(nx.title)}</b> · ${hm(nx.start_at)} (${inTime})` : (S.loggedIn ? '오늘 남은 일정 없음' : '로그인 필요')),
      row('D-day', m ? `${esc(m.title)} <b>${ddLabel(daysTo(m.target))}</b>` : '—'),
      row('KEV', nk.length ? `<span class="warn">새 항목 ${nk.length}</span> · ${esc(nk[0].vendor)} ${esc(nk[0].product)}` : `새 항목 없음 · 최근 ${S.kev.length}건`),
      row('CTF', `${S.ctf.length}개 예정 · <span class="ok">초보 ${S.ctf.filter((e) => e.beginner).length}</span>`),
      row('키워드', esc(S.keywords.length ? S.keywords[kstDay(Date.now()) % S.keywords.length][0] : '—')),
      row('네트워크', `${esc(S.net?.ip || '—')}${lastMs() ? ` · ${lastMs()} ms` : ''}`),
      ...(todos.some((x) => !x.done) ? [row('할 일', `${todos.filter((x) => !x.done).length}개 남음 · ${esc(todos.find((x) => !x.done).text)}`)] : []),
      ...(nextEnd() ? [row('타이머', `${left(nextEnd() - Date.now())} 남음`)] : []),
      ...(study.days[ymd()] ? [row('공부', fmtMin(study.days[ymd()]))] : []),
    ].join('')}</div></div>`;
  },
  today: () => { const today = ymd(), ev = S.events.filter((e) => ymd(Date.parse(e.start_at)) === today); return ev.length ? ev.map((e) => `${e.all_day ? ' 종일' : hm(e.start_at)}  ${esc(e.title)}`).join('\n') : (S.loggedIn ? '오늘 일정이 없어요' : '<span class="muted">로그인이 필요해요</span>'); },
  dday: (a) => {
    if (a[0] === 'add') {
      const date = a.at(-1), name = a.slice(1, -1).join(' ');
      const real = /^\d{4}-\d{2}-\d{2}$/.test(date) && Date.parse(`${date}T00:00:00Z`); // 2월 31일 같은 날도 거른다
      if (!name || !real || new Date(real).toISOString().slice(0, 10) !== date) return '<span class="warn">사용법: dday add 이름 YYYY-MM-DD</span>';
      addDday(name, date).then(() => termLine(`<span class="ok">✓</span> D-day 추가: ${esc(name)} · ${ddLabel(daysTo(date))}`)).catch(() => termLine('<span class="warn">추가하지 못했어요 (로그인 확인)</span>'));
      return '<span class="muted">추가하는 중…</span>';
    }
    return S.ddays.length ? [...S.ddays].sort((x, y) => x.target.localeCompare(y.target)).map((d) => `${ddLabel(daysTo(d.target)).padEnd(6)}  ${esc(d.title)}${d.is_main ? ' · 메인' : ''}  <span class="muted">${d.target}</span>`).join('\n') : 'D-day가 없어요';
  },
  kw: (a, rest) => {
    const show = (k) => `<b>${esc(k[0])}</b>  <span class="muted">${esc(k[1])}</span>\n${esc(k[2])}`;
    if (rest) { const q = rest.toLowerCase(), hit = S.keywords.filter((k) => k.join(' ').toLowerCase().includes(q)); return hit.length ? hit.slice(0, 6).map(show).join('\n\n') : `키워드 사전에 '${esc(rest)}'가 없어요`; }
    const k = S.keywords[kstDay(Date.now()) % (S.keywords.length || 1)]; return k ? show(k) : '—';
  },
  ip: () => `${esc(S.net?.ip || '—')}  <span class="muted">${esc(S.net?.isp || '')}</span>`,
  ping: () => { const m = lastMs(); return m === undefined ? '아직 잰 값이 없어요' : m === null ? warnLine('끊겼어요 (마지막으로 쟀을 때 답이 없었어요)') : `cloudflare  ${m} ms`; },
  open: (a) => {
    const k = a[0];
    if (['cal', 'calendar', 'today', 'alerts', 'kw', 'keyword', 'grass', 'dday'].includes(k)) return '그건 가운데로 불러오지 않아요. 아래로 스크롤하면 있어요.';
    if (!IDS.includes(k)) return `<span class="warn">open: 모르는 칸 '${esc(k || '')}'</span>  <span class="muted">${IDS.join(' · ')}</span>`;
    setTimeout(() => summon(k), 40);
    return `<span class="muted">${k} → 가운데 · Esc로 돌아와요</span>`;
  },
  lock: () => { setTimeout(lock, 150); return '<span class="muted">잠그는 중…</span>'; },
  clear: () => { body.querySelectorAll('p:not(.term__input):not(.hint), .ff').forEach((p) => p.remove()); return null; },

  /* 일상: 기본 */
  update: () => {
    if (!T) return warnLine('앱에서만 돼요 (브라우저 미리보기)');
    // 새 버전이 있으면 받는 동안 답이 없다가 그대로 다시 시작하므로, 그 안내를 먼저 찍는다
    termLine('<span class="muted">확인하는 중… 새 버전이 있으면 받아서 저절로 다시 시작해요</span>');
    return checkUpdate(false).then((r) => (r?.state === 'latest' ? `<span class="ok">✓</span> 최신 버전이에요 (v${esc(r.version)})` : '<span class="muted">새 버전을 받는 중이에요. 다 받으면 저절로 다시 시작해요</span>'));
  },
  // patch: 최근 패치 · patch <버전> · patch list
  patch: (a) => {
    if (!S.patches.length) return warnLine('패치노트를 불러오지 못했어요');
    if (a[0] === 'list') return S.patches.map((p) => `${`v${p.v}`.padEnd(8)}${esc(p.title)}  <span class="muted">${esc(p.date)}${p.v === appVer ? ' · 지금' : ''}</span>`).join('\n') + '\n<span class="muted">patch &lt;버전&gt; 자세히 · open patch 로 탭</span>';
    if (a[0]) { const v = a[0].replace(/^v/i, ''), p = S.patches.find((x) => x.v === v); return p ? patchText(p) : warnLine(`v${esc(v)} 패치노트가 없어요 · patch list 로 목록`); }
    return patchText(S.patches[0]);
  },
  version: () => `<b>Security.log HUB</b> v${esc(appVer || '?')}${hubLatest && appVer && hubLatest !== appVer ? `  <span class="warn">새 버전 v${esc(hubLatest)} · update로 받기</span>` : ''}\n<span class="muted">Tauri 2 · ${esc(navigator.userAgent.match(/Edg\/[\d.]+/)?.[0]?.replace('Edg/', 'WebView2 ') || 'browser')}</span>`,
  reload: () => refreshAll().then((ok) => (ok ? '<span class="ok">✓</span> 뉴스 · KEV · CTF · 일정 · D-day를 새로 불러왔어요' : warnLine('다 불러오지 못했어요. 인터넷을 확인해 주세요 (받아 둔 것은 그대로예요)'))),
  settings: () => { $('#settings').hidden = false; return '<span class="muted">설정을 열었어요 · Esc로 닫기</span>'; },
  whoami: () => (Auth.email() ? `${esc(Auth.email())}  <span class="muted">urigg@hub</span>` : '<span class="muted">로그인하지 않았어요</span>'),
  date: () => { const t = kst(); return `${t.getUTCFullYear()}년 ${t.getUTCMonth() + 1}월 ${t.getUTCDate()}일 ${WEEK[t.getUTCDay()]}요일 ${two(t.getUTCHours())}:${two(t.getUTCMinutes())}:${two(t.getUTCSeconds())} KST`; },
  uptime: () => `허브를 켠 지 ${fmtDur(performance.now())}  <span class="muted">${hmOf(Date.now() - performance.now())}부터</span>`,
  history: (a) => {
    if (a[0] === 'clear') { clearHistory(); return '<span class="ok">✓</span> 명령 기록을 지웠어요'; }
    return history.length ? history.map((h, i) => `${String(i + 1).padStart(3)}  ${esc(h)}`).join('\n') : '<span class="muted">아직 친 명령이 없어요</span>';
  },
  echo: (a, rest) => esc(rest),
  hide: () => { if (!win) return warnLine('앱에서만 돼요'); setTimeout(() => win.hide(), 150); return '<span class="muted">트레이로 숨겨요 · 트레이 아이콘을 누르면 돌아와요</span>'; },
  exit: () => CMDS.hide(),
  quit: () => { if (!T) return warnLine('앱에서만 돼요'); setTimeout(() => invoke('plugin:process|exit', { code: 0 }).catch(() => win?.close()), 300); return '<span class="muted">허브를 끝내요</span>'; },

  /* 일상: 시간 · 공부 */
  timer: (a) => {
    const own = timers.filter((t) => t.kind === 'timer');
    if (!a.length) return own.length ? own.map((t, i) => `${i + 1}  <b>${left(t.end - Date.now())}</b> 남음  ${esc(t.label || '')}  <span class="muted">${fmtDur(t.ms)}${t.study ? ' · 공부' : ''}</span>`).join('\n') : '<span class="muted">돌아가는 타이머가 없어요</span>';
    if (a[0] === 'stop') { setTimers(timers.filter((t) => t.kind !== 'timer')); return `<span class="ok">✓</span> 타이머 ${own.length}개를 껐어요`; }
    if (a[0] === 'rm') { const t = own[+a[1] - 1]; if (!t) return warnLine('그 번호의 타이머가 없어요 (timer로 확인)'); setTimers(timers.filter((x) => x !== t)); return `<span class="ok">✓</span> 껐어요: ${esc(t.label || fmtDur(t.ms))}`; }
    const ms = Tools.duration(a[0]);
    if (!ms || ms > 24 * 3_600_000) return usage('timer');
    const asStudy = a.includes('-s'), label = a.slice(1).filter((x) => x !== '-s').join(' ');
    addTimer(ms, label, 'timer', asStudy);
    return `<span class="ok">✓</span> ${fmtDur(ms)} 타이머${label ? ` · ${esc(label)}` : ''}  <span class="muted">${hmOf(Date.now() + ms)}에 카드로 알려요${asStudy ? ' · 공부 시간에 더해요' : ''}</span>`;
  },
  alarm: (a) => {
    const own = timers.filter((t) => t.kind === 'alarm');
    if (!a.length) return own.length ? own.map((t, i) => `${i + 1}  <b>${hmOf(t.end)}</b>${ymd(t.end) !== ymd() ? ' <span class="muted">내일</span>' : ''}  ${esc(t.label || '')}`).join('\n') : '<span class="muted">맞춰 둔 알람이 없어요</span>';
    if (a[0] === 'stop') { setTimers(timers.filter((t) => t.kind !== 'alarm')); return `<span class="ok">✓</span> 알람 ${own.length}개를 껐어요`; }
    if (a[0] === 'rm') { const t = own[+a[1] - 1]; if (!t) return warnLine('그 번호의 알람이 없어요 (alarm으로 확인)'); setTimers(timers.filter((x) => x !== t)); return `<span class="ok">✓</span> 껐어요: ${hmOf(t.end)} ${esc(t.label || '')}`; }
    const m = a[0].match(/^(\d{1,2}):(\d{2})$/);
    if (!m || +m[1] > 23 || +m[2] > 59) return usage('alarm');
    let end = Date.parse(`${ymd()}T${two(+m[1])}:${m[2]}:00+09:00`);
    if (end <= Date.now()) end += DAY;
    const label = a.slice(1).join(' ');
    addTimer(end - Date.now(), label, 'alarm', false, end);
    return `<span class="ok">✓</span> ${ymd(end) !== ymd() ? '내일 ' : ''}${hmOf(end)} 알람${label ? ` · ${esc(label)}` : ''}  <span class="muted">${fmtDur(end - Date.now())} 뒤</span>`;
  },
  pomo: (a) => {
    if (a[0] === 'stop') { if (!pomo) return '<span class="muted">돌아가는 뽀모도로가 없어요</span>'; const r = pomo.round - (pomo.phase === 'focus' ? 1 : 0); setPomo(null); return `<span class="ok">✓</span> 뽀모도로를 멈췄어요${r ? `  <span class="muted">마친 집중 ${r}번은 공부 시간에 남아요</span>` : ''}`; }
    if (pomo && !a.length) return `${pomo.phase === 'focus' ? '<b>집중</b>' : '<b>휴식</b>'} ${pomo.round}/${pomo.total}  ${left(pomo.end - Date.now())} 남음  <span class="muted">${pomo.focus}분 집중 · ${pomo.rest}분 휴식 · pomo stop으로 멈추기</span>`;
    if (pomo) return warnLine('이미 돌아가는 중이에요. pomo stop으로 멈춘 다음 다시 시작하세요');
    const [f = 25, r = 5, n = 4] = a.map(Number);
    if (![f, r, n].every((x) => Number.isInteger(x) && x > 0) || f > 180 || r > 60 || n > 12) return usage('pomo');
    setPomo({ focus: f, rest: r, total: n, round: 1, phase: 'focus', end: Date.now() + f * 60_000 });
    return `<span class="ok">✓</span> 뽀모도로 시작: ${f}분 집중 · ${r}분 휴식 × ${n}  <span class="muted">바뀔 때마다 카드로 알려요</span>`;
  },
  study: (a) => {
    if (a[0] === 'start') { if (study.running) return warnLine(`이미 재는 중이에요 (${esc(study.running.label || '공부')}). study stop으로 멈추세요`); study.running = { t0: Date.now(), label: a.slice(1).join(' ') }; save(ST_KEY, study); return `<span class="ok">✓</span> 재기 시작${study.running.label ? `: ${esc(study.running.label)}` : ''}  <span class="muted">study stop으로 멈춰요</span>`; }
    if (a[0] === 'stop') { if (!study.running) return '<span class="muted">재고 있는 게 없어요</span>'; const min = (Date.now() - study.running.t0) / 60_000; study.running = null; addStudy(min); return `<span class="ok">✓</span> ${fmtMin(min)} 더했어요 · 오늘 ${fmtMin(study.days[ymd()] || 0)}`; }
    if (a[0] === 'add') { const n = Number(a[1]); if (!Number.isFinite(n) || !n) return usage('study'); addStudy(n); return `<span class="ok">✓</span> ${n > 0 ? '더했어요' : '뺐어요'} · 오늘 ${fmtMin(study.days[ymd()] || 0)}`; }
    if (a.length) return usage('study');
    const t = kst(), mon = (t.getUTCDay() + 6) % 7, run = study.running ? (Date.now() - study.running.t0) / 60_000 : 0;
    const day = (i) => ymd(Date.now() - i * DAY), mins = (i) => (study.days[day(i)] || 0) + (i === 0 ? run : 0);
    const week = [...Array(mon + 1)].reduce((s, _, i) => s + mins(i), 0);
    const last7 = [6, 5, 4, 3, 2, 1, 0].map((i) => [WEEK[kst(Date.now() - i * DAY).getUTCDay()], mins(i)]), top = Math.max(60, ...last7.map((x) => x[1]));
    return kv([
      ['오늘', `<b>${fmtMin(mins(0))}</b>${study.running ? ` <span class="muted">(재는 중${study.running.label ? `: ${esc(study.running.label)}` : ''} ${left(run * 60_000)})</span>` : ''}`],
      ['이번 주', fmtMin(week)],
      ['최근 7일', last7.map(([w, m]) => `${w} <span class="bar">${'█'.repeat(Math.round((m / top) * 14)) || '·'}</span> <span class="muted">${fmtMin(m)}</span>`).join('\n')],
    ]);
  },

  /* 일상: 메모 · 할 일 · 계산 */
  todo: (a, rest) => {
    const list = () => (todos.length ? todos.map((t, i) => `${i + 1}  ${t.done ? '<span class="ok">✓</span>' : '□'}  ${t.done ? `<span class="muted">${esc(t.text)}</span>` : esc(t.text)}`).join('\n') : '<span class="muted">할 일이 없어요. todo &lt;내용&gt;으로 추가해요</span>');
    // 목록 위에 오늘 캘린더 일정도 (보기만, 끝난 시각 일정은 흐리게). 번호는 할 일에만
    const agenda = () => {
      const today = ymd(), ev = S.events.filter((e) => ymd(Date.parse(e.start_at)) === today);
      if (!S.loggedIn) return '';
      const rows = ev.map((e) => { const past = !e.all_day && Date.parse(e.start_at) < Date.now(); const s = `${e.all_day ? '종일 ' : hm(e.start_at)}  ${esc(e.emoji ? `${e.emoji} ` : '')}${esc(e.title)}`; return `   ${past ? `<span class="muted">${s}</span>` : s}`; });
      return `<span class="ok">오늘 일정</span>\n${rows.length ? rows.join('\n') : '   <span class="muted">없어요</span>'}\n<span class="ok">할 일</span>\n`;
    };
    if (!a.length) return agenda() + list();
    if (a[0] === 'rm' && a.length === 2) { const i = +a[1] - 1; if (!todos[i]) return warnLine('그 번호가 없어요'); todos.splice(i, 1); saveTodos(); return list(); }
    if (a[0] === 'clear' && a.length === 1) { setTodos(todos.filter((t) => !t.done)); return list(); }
    if (tooLong(rest)) return warnLine(`너무 길어요 (${Sync.MAX}자까지)`);
    todos.push({ text: rest, done: false, t: Date.now() }); saveTodos();
    return `<span class="ok">✓</span> ${todos.length}번에 추가: ${esc(rest)}`;
  },
  done: (a) => { const i = +a[0] - 1; if (!todos[i]) return usage('done'); todos[i].done = !todos[i].done; saveTodos(); return todos[i].done ? `<span class="ok">✓</span> 끝: ${esc(todos[i].text)}  <span class="muted">남은 할 일 ${todos.filter((x) => !x.done).length}개</span>` : `되돌렸어요: ${esc(todos[i].text)}`; },
  memo: (a, rest) => {
    const list = () => (memos.length ? memos.map((m, i) => `${i + 1}  ${esc(m.text)}  <span class="muted">${md(ymd(m.t))} ${hmOf(m.t)}</span>`).join('\n') : '<span class="muted">메모가 없어요. memo &lt;내용&gt;으로 적어요</span>');
    if (!a.length) return list();
    if (a[0] === 'rm' && a.length === 2) { const i = +a[1] - 1; if (!memos[i]) return warnLine('그 번호가 없어요'); memos.splice(i, 1); saveMemos(); return list(); }
    if (a[0] === 'clear' && a.length === 1) { const n = memos.length; setMemos([]); return `<span class="ok">✓</span> 메모 ${n}개를 지웠어요`; }
    if (tooLong(rest)) return warnLine(`너무 길어요 (${Sync.MAX}자까지)`);
    memos.unshift({ text: rest, t: Date.now() }); saveMemos();
    return `<span class="ok">✓</span> 적었어요  <span class="muted">memo로 목록</span>`;
  },
  calc: (a, rest) => { if (!rest) return usage('calc'); try { return `${esc(rest)} = <b>${Tools.fmt(Tools.calc(rest))}</b>`; } catch (err) { return warnLine(`calc: ${esc(err.message)}`); } },

  /* 보안 공부: 인코딩 */
  b64: (a, rest) => {
    const [o, s] = opts(rest, ['-d', '-u']);
    if (!s) return usage('b64');
    if (!o['-d']) return esc(Tools.b64enc(s, o['-u']));
    const u = Tools.b64bytes(s); if (!u) return warnLine('Base64가 아니에요');
    const t = Tools.text(u); return t != null ? esc(t) : `<span class="muted">글자가 아니라 16진수로 보여요</span>\n${Tools.hexOf(u)}`;
  },
  url: (a, rest) => {
    const [o, s] = opts(rest, ['-d', '-a']);
    if (!s) return usage('url');
    if (o['-d']) { try { return esc(decodeURIComponent(s)); } catch { return warnLine('URL 인코딩이 깨져 있어요'); } }
    return esc(o['-a'] ? Tools.urlAll(s) : encodeURIComponent(s));
  },
  hex: (a, rest) => {
    const [o, s] = opts(rest, ['-d', '-n']);
    if (!s) return usage('hex');
    if (o['-n']) { const n = Tools.numBases(s); return n ? kv([['10진', n.dec], ['16진', n.hex], ['2진', n.bin], ['8진', n.oct]]) : warnLine('정수를 넣어 주세요 (255, 0xff, 0b1010)'); }
    if (o['-d']) { const u = Tools.hexbytes(s); if (!u) return warnLine('16진수가 아니에요 (짝수 자리여야 해요)'); const t = Tools.text(u); return t != null ? esc(t) : warnLine('글자로 풀리지 않아요'); }
    return Tools.hexOf(Tools.bytes(s)).match(/../g).join(' ');
  },
  rot: (a, rest) => {
    const m = rest.match(/^-n\s+(-?\d+)\s+([\s\S]+)$/);
    if (m) return esc(Tools.rot(m[2], +m[1]));
    if (!rest) return usage('rot');
    return `<b>ROT13</b>  ${esc(Tools.rot(rest, 13))}\n${kv([...Array(25)].map((_, i) => [`+${i + 1}`, esc(Tools.rot(rest, i + 1))]))}`;
  },
  decode: (a, rest) => {
    if (!rest) return usage('decode');
    const c = Tools.decode(rest);
    if (!c.some((x) => !x.weak)) return `<span class="muted">알아본 인코딩이 없어요</span>\n<b>ROT13이라면</b>  ${esc(Tools.rot(rest, 13))}`;
    return kv(c.map((x) => [x.weak ? `<span class="muted">${x.type}</span>` : x.type, `${x.weak ? `<span class="muted">${esc(x.value)}</span>` : `<b>${esc(x.value)}</b>`}${x.note ? `  <span class="muted">${x.note}</span>` : ''}${x.then ? `\n<span class="muted">→ 한 번 더 (${x.then.type})</span>  <b>${esc(x.then.value)}</b>` : ''}`]));
  },

  /* 보안 공부: 해시 · 토큰 */
  hash: (a, rest) => {
    const [o, s] = opts(rest, ['-id']);
    if (!s) return usage('hash');
    if (o['-id']) { const k = Tools.hashId(s); return k.length ? `짐작: <b>${k.join(' · ')}</b>  <span class="muted">(${s.trim().length}자, 길이와 앞머리로만 본 것)</span>` : '<span class="muted">알아본 해시 모양이 아니에요</span>'; }
    return Tools.hashes(s).then((h) => kv(Object.entries(h).map(([k, v]) => [k, v])));
  },
  jwt: (a, rest) => {
    if (!rest) return usage('jwt');
    const j = Tools.jwt(rest); if (!j) return warnLine('JWT가 아니에요 (점으로 나뉜 세 덩어리, 앞 두 개는 Base64 JSON)');
    const when = (k) => { const v = j.payload[k]; if (typeof v !== 'number') return null; const t = v * 1000; return `${ymd(t)} ${hmOf(t)}`; };
    const exp = j.payload.exp;
    const rows = [['header', `<span class="code">${esc(JSON.stringify(j.header, null, 2))}</span>`], ['payload', `<span class="code">${esc(JSON.stringify(j.payload, null, 2))}</span>`]];
    if (when('iat')) rows.push(['발급 iat', when('iat')]);
    if (when('nbf')) rows.push(['시작 nbf', when('nbf')]);
    if (when('exp')) rows.push(['만료 exp', `${when('exp')}  ${exp * 1000 < Date.now() ? warnLine('만료됨') : `<span class="ok">${fmtDur(exp * 1000 - Date.now())} 남음</span>`}`]);
    rows.push(['서명', j.sigLen ? `${j.sigLen}자 <span class="muted">(확인 안 함)</span>` : warnLine('없음')]);
    const alg = String(j.header.alg || '').toLowerCase();
    return kv(rows) + (alg === 'none' ? warnLine('⚠ alg: none · 서명 없는 토큰이에요. 이걸 받아 주는 서버는 누구나 토큰을 위조할 수 있어요') : '');
  },

  /* 보안 공부: 네트워크 · 리눅스 */
  cidr: (a) => {
    if (!a.length) return usage('cidr');
    const r = Tools.cidr(a[0], a[1]);
    if (!r) return usage('cidr');
    if (r.error) return warnLine(r.error);
    return kv([['입력', `${esc(r.ip)}/${r.prefix}  <span class="muted">${r.kind}</span>`], ['네트워크', r.net], ['브로드캐스트', r.bc], ['쓸 수 있는 범위', `${r.first} ~ ${r.last}`], ['호스트 수', r.hosts.toLocaleString()], ['서브넷 마스크', `${r.mask}  <span class="muted">${r.bin}</span>`], ['와일드카드', r.wild]]);
  },
  chmod: (a) => {
    const r = a[0] && Tools.chmod(a[0]);
    if (!r) return usage('chmod');
    const yes = (b) => (b ? '<span class="ok">✓</span>' : '<span class="muted">·</span>');
    return `<b>${r.num}</b>  =  <b>${r.sym}</b>${r.mean ? `  <span class="muted">${r.mean}</span>` : ''}\n${kv([['', '읽기 r  쓰기 w  실행 x'], ...r.who.map((w) => [w.who, `  ${yes(w.r)}       ${yes(w.w)}       ${yes(w.x)}${w.special ? `   <span class="warn">${w.special}</span>` : ''}`])])}`;
  },

  /* 찾기 */
  find: (a, rest) => {
    if (!rest) return usage('find');
    const q = rest.toLowerCase(), has = (...xs) => xs.filter(Boolean).join(' ').toLowerCase().includes(q);
    const link = (href, s) => `<a href="${esc(href)}">${esc(s)}</a>`;
    const groups = [
      ['뉴스', S.news.filter((x) => has(x.title, x.source)).map((x) => `${link(x.link, x.title)} <span class="muted">${esc(x.source)} · ${ago(x.date)}</span>`)],
      ['KEV', S.kev.filter((v) => has(v.cve, v.vendor, v.product)).map((v) => `${link(`https://nvd.nist.gov/vuln/detail/${v.cve}`, `${v.cve} · ${v.vendor} ${v.product}`)}`)],
      ['CTF', S.ctf.filter((e) => has(e.title)).map((e) => `${link(e.url, e.title)}${e.beginner ? ' <span class="ok">초보</span>' : ''}`)],
      ['Vuln', S.vulns.map((v, i) => [v, i]).filter(([v]) => has(v.alias, v.cve, v.target, v.type, v.desc)).map(([v, i]) => `${esc(v.alias)} <span class="muted">${esc(v.cve)} · vuln ${i + 1}</span>`)],
      ['키워드', S.keywords.filter((k) => has(...k)).map((k) => `${esc(k[0])} <span class="muted">${esc(k[1])}</span>`)],
      ['메모', memos.filter((m) => has(m.text)).map((m) => `${esc(m.text)} <span class="muted">${md(ymd(m.t))}</span>`)],
      ['할 일', todos.filter((t) => has(t.text)).map((t) => `${t.done ? '✓ ' : ''}${esc(t.text)}`)],
    ].filter(([, r]) => r.length);
    if (!groups.length) return `<span class="muted">'${esc(rest)}'로 찾은 게 없어요</span>`;
    return groups.map(([k, r]) => `<span class="ok">${k}</span> <span class="muted">${r.length}</span>\n${r.slice(0, 5).map((x) => `  ${x}`).join('\n')}${r.length > 5 ? `\n  <span class="muted">… ${r.length - 5}개 더</span>` : ''}`).join('\n');
  },
  cve: (a) => {
    const m = (a[0] || '').match(/^(?:cve-)?(\d{4}-\d{4,})$/i);
    if (!m) return usage('cve');
    const id = `CVE-${m[1]}`, k = S.kev.find((v) => v.cve === id), vi = S.vulns.findIndex((v) => v.cve === id);
    return kv([
      ['KEV', k ? `${warnLine('있음')} · ${esc(k.vendor)} ${esc(k.product)} · ${k.added} 추가${k.ransomware ? ' · 랜섬웨어에 쓰임' : ''}` : '<span class="muted">최근 20건에는 없어요</span>'],
      ['Vuln 해설', vi >= 0 ? `<b>${esc(S.vulns[vi].alias)}</b>  <span class="muted">vuln ${vi + 1} 로 열기</span>` : '<span class="muted">없어요</span>'],
      ['링크', `<a href="https://nvd.nist.gov/vuln/detail/${id}">NVD ↗</a>  <a href="https://www.cve.org/CVERecord?id=${id}">CVE.org ↗</a>`],
    ]);
  },
  vuln: (a, rest) => {
    if (!S.vulns.length) return warnLine('취약점 해설을 아직 못 불러왔어요');
    if (a[0] === 'ls') return S.vulns.map((v, i) => `${String(i + 1).padStart(2)}  ${esc(v.alias)}  <span class="muted">${esc(v.cve)}</span>`).join('\n');
    let i = -1;
    if (!rest) i = ((vulnAt % S.vulns.length) + S.vulns.length) % S.vulns.length;
    else if (/^\d+$/.test(rest)) i = +rest - 1;
    else { const q = rest.toLowerCase().replace(/^cve-/, ''); i = S.vulns.findIndex((v) => v.cve.toLowerCase().replace(/^cve-/, '') === q); if (i < 0) i = S.vulns.findIndex((v) => `${v.alias} ${v.target}`.toLowerCase().includes(q)); }
    if (!S.vulns[i]) return warnLine(`'${esc(rest)}'에 맞는 해설이 없어요  <span class="muted">vuln ls로 목록</span>`);
    setVuln(i);
    if (open !== 'vuln') setTimeout(() => summon('vuln'), 40);
    return `<span class="muted">${esc(S.vulns[i].alias)} → 가운데 · ← → 로 넘기기 · Esc로 돌아와요</span>`;
  },
  ctf: (a) => {
    const f = a[0], now = Date.now();
    const list = S.ctf.filter((e) => (f === 'beginner' ? e.beginner : f === 'week' ? Date.parse(e.start) - now <= 7 * DAY && Date.parse(e.start) > now : f === 'live' ? Date.parse(e.start) <= now : true));
    if (f && !['beginner', 'week', 'live'].includes(f)) return usage('ctf');
    if (!list.length) return '<span class="muted">맞는 CTF가 없어요</span>';
    return list.slice(0, 10).map((e) => { const s = kst(Date.parse(e.start)), live = Date.parse(e.start) <= now; return `${live ? '<span class="ok">진행 중</span>' : `${s.getUTCMonth() + 1}/${s.getUTCDate()} ${hm(e.start)}`}  <a href="${esc(e.url)}">${esc(e.title)}</a>${e.beginner ? ' <span class="ok">초보</span>' : ''}  <span class="muted">${ctfLen(e)}</span>`; }).join('\n');
  },
  g: (a, rest) => { if (!rest) return usage('g'); openUrl(`https://www.google.com/search?q=${encodeURIComponent(rest)}`); return `<span class="muted">브라우저에서 검색: ${esc(rest)}</span>`; },
};
