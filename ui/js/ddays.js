// D-day: 큰 숫자, 목록, 추가, 이름 자동완성.
import { $, DAY, S, daysTo, ddLabel, esc, md, ymd } from './core.js';
import { buildAlerts } from './home.js';
import { drawDock } from './dock.js';
import { termLine } from './terminal.js';

/* ── D-day (Supabase ddays 표, 웹사이트와 같은 데이터) ── */
export const mainDd = () => S.ddays.find((d) => d.is_main) || [...S.ddays].sort((a, b) => a.target.localeCompare(b.target)).find((d) => daysTo(d.target) >= 0) || S.ddays[0];
export function drawDdays() {
  const m = mainDd();
  $('#dday-main').textContent = m ? ddLabel(daysTo(m.target)) : '—';
  $('#dday-name').textContent = m ? `${m.title} · ${md(m.target)}` : (S.loggedIn ? 'D-day 없음' : '');
  $('#dday-name').title = $('#dday-name').textContent; // 두 줄을 넘어 잘리면 마우스를 올려 전체 보기
  $('#dday-big').innerHTML = m
    ? `<p class="dday__big">${ddLabel(daysTo(m.target))}</p><div><p class="dday__name">${esc(m.title)}</p><p class="dday__date">${md(m.target)}${m.is_main ? ' · 메인' : ''}</p></div>`
    : `<p class="dday__date">${S.loggedIn ? 'D-day가 없어요. 아래에서 추가하세요.' : '로그인하면 D-day가 보여요.'}</p>`;
  $('#dday-list').innerHTML = S.ddays.filter((d) => d !== m).sort((a, b) => a.target.localeCompare(b.target))
    .map((d) => `<li data-id="${esc(d.id)}" class="${daysTo(d.target) < 0 ? 'is-past' : ''}"><b>${ddLabel(daysTo(d.target))}</b><span>${esc(d.title)}</span><time>${md(d.target)}</time><button type="button" class="dday__btn" data-act="main">메인</button><button type="button" class="dday__btn" data-act="del" aria-label="삭제">×</button></li>`).join('');
}
async function loadDdays() { try { S.ddays = (await Auth.rest('ddays?select=id,title,target,is_main&order=target.asc')) || []; } catch {} drawDdays(); drawDock(); buildAlerts(); }
$('#dday-list').addEventListener('click', async (e) => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  const id = b.closest('li').dataset.id;
  try {
    if (b.dataset.act === 'main') { await Auth.rest('ddays?is_main=is.true', { method: 'PATCH', body: JSON.stringify({ is_main: false }) }); await Auth.rest(`ddays?id=eq.${id}`, { method: 'PATCH', body: JSON.stringify({ is_main: true }) }); }
    else await Auth.rest(`ddays?id=eq.${id}`, { method: 'DELETE' });
  } catch { termLine('<span class="warn">D-day를 바꾸지 못했어요</span>'); }
  loadDdays();
});
export async function addDday(title, target) { await Auth.rest('ddays', { method: 'POST', body: JSON.stringify({ title, target, is_main: !S.ddays.length }) }); await loadDdays(); }
$('#dday-date-in').value = ymd(Date.now() + 7 * DAY);

/* D-day 이름 자동완성: 캘린더(events 표)의 오늘 이후 일정에서 찾아, 고르면 이름과 날짜를 채운다 (웹사이트 dday.js와 같은 방식) */
const ddName = $('#dday-name-in'), ddDate = $('#dday-date-in'), sug = $('#dday-sug');
let hits = [], pick = -1, sugTimer = 0, ask = 0;
const closeSug = () => { sug.hidden = true; sug.innerHTML = ''; hits = []; pick = -1; ddName.setAttribute('aria-expanded', 'false'); };
const drawSug = () => {
  sug.innerHTML = hits.length
    ? hits.map((h, i) => `<li role="option" aria-selected="${i === pick}" data-i="${i}"><b>${esc(h.emoji || '·')}</b><span>${esc(h.title)}</span><time>${md(h.date)}</time></li>`).join('')
    : '<li class="is-empty" role="option" aria-disabled="true">캘린더에 맞는 일정이 없어요</li>';
  sug.hidden = false; ddName.setAttribute('aria-expanded', 'true');
};
const choose = (i) => { const h = hits[i]; if (!h) return; ddName.value = h.title.slice(0, 60); ddDate.value = h.date; closeSug(); };
async function suggest() {
  const q = ddName.value.trim().replace(/[*,()%\\]/g, ''), n = ++ask; // 검색 문법 글자는 빼고
  if (!q || !S.loggedIn) return closeSug();
  try {
    const from = encodeURIComponent(`${ymd()}T00:00:00+09:00`);
    const rows = await Auth.rest(`events?select=title,emoji,start_at&title=ilike.*${encodeURIComponent(q)}*&start_at=gte.${from}&order=start_at.asc&limit=30`);
    if (n !== ask) return; // 그새 더 입력했으면 버린다
    const seen = new Set(); // 같은 이름이 반복되면 가장 가까운 날짜 하나만
    hits = (rows || []).filter((r) => !seen.has(r.title) && seen.add(r.title)).slice(0, 8).map((r) => ({ ...r, date: ymd(Date.parse(r.start_at)) }));
    pick = -1; drawSug();
  } catch { closeSug(); }
}
ddName.addEventListener('input', () => { clearTimeout(sugTimer); sugTimer = setTimeout(suggest, 220); });
ddName.addEventListener('keydown', (e) => {
  if (sug.hidden || !hits.length) return;
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); pick = (pick + (e.key === 'ArrowDown' ? 1 : -1) + hits.length) % hits.length; drawSug(); }
  else if (e.key === 'Enter' && pick >= 0) { e.preventDefault(); choose(pick); }
  else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeSug(); }
});
// 클릭이 입력칸의 blur보다 먼저 처리되도록 mousedown에서 고른다
sug.addEventListener('mousedown', (e) => { const li = e.target.closest('[data-i]'); if (li) { e.preventDefault(); choose(+li.dataset.i); } });
ddName.addEventListener('blur', () => setTimeout(closeSug, 120));
$('#dday-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const name = $('#dday-name-in').value.trim(), date = $('#dday-date-in').value;
  if (!name || !date) return;
  try { await addDday(name, date); $('#dday-name-in').value = ''; } catch { termLine('<span class="warn">D-day를 추가하지 못했어요 (로그인 확인)</span>'); }
});
