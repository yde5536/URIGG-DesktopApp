// 칸: Tools.
import { esc } from '../core.js';
import { FLY } from '../dock.js';

/* ── 칸: Tools (글을 넣으면 여러 변환이 한꺼번에, 옆에 진법 · 서브넷 · 권한) ── */
let toolText = '', toolCopies = [];
const toolSide = { num: '', cidr: '', chmod: '' };
const tkv = (rows) => `<dl class="tk__kv">${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`;
const tbad = (s) => `<p class="tk__bad">${s}</p>`;
export function toolsBig() {
  const mini = (k, label, ph) => `<label class="tk__mini"><span>${label}</span><input data-tool="${k}" value="${esc(toolSide[k])}" placeholder="${ph}" spellcheck="false" autocomplete="off"></label><div class="tk__res" id="tk-${k}"></div>`;
  return `<div class="tk">
    <section class="tk__main">
      <textarea class="tk__in" data-tool="text" placeholder="여기에 글을 넣으면 아래에 바로 바뀌어요 · Base64 · URL · Hex · ROT13 · HTML · 해시 · 풀기" spellcheck="false">${esc(toolText)}</textarea>
      <div class="tk__out" id="tk-out"></div>
    </section>
    <aside class="tk__side">${mini('num', '진법 바꾸기', '255 · 0xff · 0b1010')}${mini('cidr', '서브넷', '192.168.0.0/24')}${mini('chmod', '리눅스 권한', '755 · rwxr-x---')}</aside>
  </div>`;
}
async function renderToolText(b) {
  const s = toolText, out = b.querySelector('#tk-out');
  if (!out) return;
  if (!s) { out.innerHTML = '<p class="empty">위 칸에 글을 넣어 보세요. 풀 수 있는 것(Base64 · Hex · URL · HTML · JWT)은 풀린 결과도 같이 나와요.</p>'; return; }
  const rows = [], add = (k, v) => { if (v != null && v !== '') rows.push([k, v]); };
  const bu = Tools.b64bytes(s), bt = bu && Tools.text(bu); if (bt != null && bt && bt !== s) add('Base64 풀기', bt);
  if (/%[0-9a-f]{2}/i.test(s)) { try { add('URL 풀기', decodeURIComponent(s)); } catch {} }
  const hx = Tools.hexbytes(s), ht = hx && Tools.text(hx); if (ht) add('Hex 풀기', ht);
  if (/&(#x?[0-9a-f]+|[a-z]+);/i.test(s)) add('HTML 풀기', Tools.htmlDecode(s));
  const j = Tools.jwt(s); if (j) add('JWT 내용', JSON.stringify(j.payload));
  add('Base64', Tools.b64enc(s)); add('URL 인코딩', encodeURIComponent(s)); add('Hex', Tools.hexOf(Tools.bytes(s)).match(/../g).join(' '));
  add('ROT13', Tools.rot(s, 13)); add('HTML 엔티티', Tools.htmlEncode(s));
  const h = await Tools.hashes(s);
  if (s !== toolText) return; // 그새 더 입력했으면 버린다
  for (const [k, v] of Object.entries(h)) add(k, v);
  toolCopies = rows.map((r) => r[1]);
  out.innerHTML = rows.map(([k, v], i) => `<div class="tk__row${k.endsWith('풀기') || k === 'JWT 내용' ? ' is-decoded' : ''}"><span class="tk__k">${k}</span><code>${esc(v)}</code><button type="button" class="tk__copy" data-copy="${i}">복사</button></div>`).join('');
}
function renderToolSide(b, k) {
  const v = toolSide[k].trim(), el = b.querySelector(`#tk-${k}`);
  if (!el) return;
  if (!v) { el.innerHTML = ''; return; }
  if (k === 'num') { const n = Tools.numBases(v); el.innerHTML = n ? tkv([['10진', n.dec], ['16진', n.hex], ['2진', n.bin], ['8진', n.oct]]) : tbad('정수를 넣어 주세요'); }
  if (k === 'cidr') { const [a, m] = v.split(/\s+/), r = Tools.cidr(a, m); el.innerHTML = !r ? tbad('192.168.0.0/24 또는 IP와 마스크') : r.error ? tbad(r.error) : tkv([['네트워크', r.net], ['브로드캐스트', r.bc], ['범위', `${r.first} ~ ${r.last}`], ['개수', r.hosts.toLocaleString()], ['마스크', r.mask], ['종류', r.kind]]); }
  if (k === 'chmod') { const r = Tools.chmod(v); el.innerHTML = r ? tkv([['숫자', r.num], ['기호', r.sym], ...r.who.map((w) => [w.who, [w.r && '읽기', w.w && '쓰기', w.x && '실행', w.special].filter(Boolean).join(' · ') || '없음']), ...(r.mean ? [['뜻', r.mean]] : [])]) : tbad('755 또는 rwxr-x---'); }
}
export function bindTools(b) {
  let t = 0;
  b.addEventListener('input', (e) => {
    const k = e.target.dataset.tool; if (!k) return;
    if (k === 'text') { toolText = e.target.value; clearTimeout(t); t = setTimeout(() => renderToolText(b), 120); }
    else { toolSide[k] = e.target.value; renderToolSide(b, k); }
  });
  b.addEventListener('click', (e) => {
    const c = e.target.closest('[data-copy]'); if (!c) return;
    navigator.clipboard?.writeText(toolCopies[+c.dataset.copy]).then(() => { c.textContent = '복사됨'; setTimeout(() => { c.textContent = '복사'; }, 1200); }).catch(() => {});
  });
  renderToolText(b); Object.keys(toolSide).forEach((k) => renderToolSide(b, k));
  setTimeout(() => b.querySelector('.tk__in')?.focus(), FLY);
}
