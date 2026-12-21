// 할 일 · 메모 (Supabase로 여러 PC가 같이, sync.js)와 그 칸들.
import { DAY, S, esc, hm, hmOf, load, md, save, ymd } from '../core.js';
import { drawDock, refreshBig } from '../dock.js';

const MEMO_KEY = 'urigg-hub-memo', TODO_KEY = 'urigg-hub-todo';
export let memos = load(MEMO_KEY, []), todos = load(TODO_KEY, []);
// 예전 버전에서 만든 id 없는 항목: 동기화 전에 붙여야 한다 (안 그러면 합칠 때 서로 덮어쓴다)
if (Sync.ensureIds(todos)) save(TODO_KEY, todos);
if (Sync.ensureIds(memos)) save(MEMO_KEY, memos);
// 할 일·메모: 이 PC에 먼저 저장하고, 잠깐 뒤 바뀐 것만 Supabase에 올린다
const later = {};
const pushSoon = (kind, list) => { clearTimeout(later[kind]); later[kind] = setTimeout(() => Sync.push(kind, list), 400); };
export const saveTodos = () => { Sync.ensureIds(todos); save(TODO_KEY, todos); pushSoon('todo', () => todos); };
export const saveMemos = () => { Sync.ensureIds(memos); save(MEMO_KEY, memos); pushSoon('memo', () => memos); };
export const setTodos = (list) => { todos = list; saveTodos(); };
export const setMemos = (list) => { memos = list; saveMemos(); };
// 받아 와서 합치고, 못 올린 것은 올린다. 바뀐 게 있으면 true
export async function syncNotes() {
  const before = JSON.stringify([todos, memos]);
  await Promise.all([
    Sync.sync('todo', () => todos, (t) => { todos = t.sort((a, b) => a.t - b.t); save(TODO_KEY, todos); }),
    Sync.sync('memo', () => memos, (m) => { memos = m.sort((a, b) => b.t - a.t); save(MEMO_KEY, memos); }),
  ]);
  return JSON.stringify([todos, memos]) !== before;
}
export const tooLong = (s) => [...s].length > Sync.MAX;

/* ── 칸: Todo (오늘 캘린더 일정 + 할 일, 눌러서 체크) ── */
export function todoBig() {
  const today = ymd(), tmr = ymd(Date.now() + DAY);
  const evRow = (e) => { const past = !e.all_day && Date.parse(e.start_at) < Date.now(); return `<li class="${past ? 'is-past' : ''}"><time>${e.all_day ? '종일' : hm(e.start_at)}</time><span>${esc(e.emoji ? `${e.emoji} ` : '')}${esc(e.title)}</span></li>`; };
  const evToday = S.events.filter((e) => ymd(Date.parse(e.start_at)) === today), evTmr = S.events.filter((e) => ymd(Date.parse(e.start_at)) === tmr);
  const remain = todos.filter((t) => !t.done).length;
  return `<div class="td">
    <section>
      <h3>오늘 일정 <span>${md(today)} · 캘린더</span></h3>
      <ul class="td__ev">${!S.loggedIn ? '<li class="empty">로그인하면 보여요</li>' : evToday.map(evRow).join('') || '<li class="empty">오늘 일정이 없어요</li>'}</ul>
      ${evTmr.length ? `<h3>내일 <span>${md(tmr)}</span></h3><ul class="td__ev">${evTmr.map(evRow).join('')}</ul>` : ''}
    </section>
    <section>
      <h3>할 일 <span>${todos.length ? (remain ? `${remain}개 남음` : '다 했어요') : ''}</span></h3>
      <form class="td__add" data-form="todo"><input name="t" maxlength="200" placeholder="할 일 추가 (Enter)" autocomplete="off"><button class="u-btn" type="submit">추가</button></form>
      <ul class="td__list">${todos.map((t) => `<li class="${t.done ? 'is-done' : ''}"><button type="button" class="td__check" data-todo="toggle" data-i="${esc(t.id)}" aria-pressed="${t.done}" aria-label="끝냄 표시">${t.done ? '✓' : ''}</button><span>${esc(t.text)}</span><button type="button" class="td__del" data-todo="del" data-i="${esc(t.id)}" aria-label="지우기">×</button></li>`).join('') || '<li class="empty">할 일이 없어요</li>'}</ul>
      ${todos.some((t) => t.done) ? '<button type="button" class="u-btn-ghost td__clear" data-todo="clear">끝낸 것 지우기</button>' : ''}
    </section>
  </div>`;
}
export function bindTodo(b) {
  b.addEventListener('submit', (e) => {
    const f = e.target.closest('[data-form="todo"]'); if (!f) return;
    e.preventDefault();
    const v = f.t.value.trim(); if (!v) return;
    todos.push({ text: v, done: false, t: Date.now() }); saveTodos(); refreshBig(); drawDock();
    b.querySelector('[data-form="todo"] input')?.focus();
  });
  b.addEventListener('click', (e) => {
    const x = e.target.closest('[data-todo]'); if (!x) return;
    // 번호가 아니라 id로 찾는다: 그 사이 동기화로 순서가 바뀌어도 누른 그것만
    const k = x.dataset.todo, t = todos.find((y) => y.id === x.dataset.i);
    if (k === 'toggle') { if (t) t.done = !t.done; } else if (k === 'del') todos = todos.filter((y) => y !== t); else todos = todos.filter((y) => !y.done);
    saveTodos(); refreshBig(); drawDock();
  });
}

/* ── 칸: Memo (카드로, 검색) ── */
let memoQ = '';
export function memoCards() {
  const q = memoQ.trim().toLowerCase(), list = memos.filter((m) => !q || m.text.toLowerCase().includes(q));
  return list.map((m) => `<article class="mm__card"><p>${esc(m.text)}</p><footer><time>${md(ymd(m.t))} ${hmOf(m.t)}</time><button type="button" data-memo="del" data-i="${esc(m.id)}" aria-label="지우기">×</button></footer></article>`).join('') || `<p class="empty">${q ? '찾은 메모가 없어요' : '메모가 없어요. 위에 적어 보세요.'}</p>`;
}
export function memoBig() {
  return `<div class="mm">
    <form class="mm__add" data-form="memo"><textarea name="m" rows="2" maxlength="2000" placeholder="메모 (Ctrl+Enter로 저장)"></textarea><button class="u-btn" type="submit">저장</button></form>
    <input class="mm__search" data-memo="q" value="${esc(memoQ)}" placeholder="메모 검색" autocomplete="off">
    <div class="mm__grid" id="mm-grid">${memoCards()}</div>
  </div>`;
}
export function bindMemo(b) {
  const grid = () => { b.querySelector('#mm-grid').innerHTML = memoCards(); drawDock(); };
  const add = (f) => { const v = f.m.value.trim(); if (!v) return; memos.unshift({ text: v, t: Date.now() }); saveMemos(); f.m.value = ''; grid(); };
  b.addEventListener('submit', (e) => { const f = e.target.closest('[data-form="memo"]'); if (!f) return; e.preventDefault(); add(f); });
  b.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.ctrlKey && e.target.name === 'm') { e.preventDefault(); add(e.target.form); } });
  b.addEventListener('input', (e) => { if (e.target.dataset.memo === 'q') { memoQ = e.target.value; grid(); } });
  b.addEventListener('click', (e) => { const x = e.target.closest('[data-memo="del"]'); if (!x) return; memos = memos.filter((m) => m.id !== x.dataset.i); saveMemos(); grid(); });
}
