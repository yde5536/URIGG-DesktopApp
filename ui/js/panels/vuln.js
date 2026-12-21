// 칸: KEV · CTF 도우미와 Vuln (취약점 해설).
import { S, daysAgo, esc, kstDay } from '../core.js';
import { drawDock, open, refreshBig } from '../dock.js';

/* ── 사이드바 칸 목록 ─────────────────────────
   새 칸은 여기에 한 줄 더하면 된다: 사이드바 버튼, 'open <id>' 명령, Tab 자동 완성, 날아가는 움직임이 알아서 붙는다.
   status(): 제목 옆 상태 · body(): 가운데에 크게 그릴 내용 */
export const newKev = () => S.kev.filter((v) => daysAgo(`${v.added}T12:00:00-05:00`) <= 2);
export let vulnAt = (() => { const v = +localStorage.getItem('urigg-hub-vuln'); return Number.isInteger(v) ? v : kstDay(Date.now()); })();
export const ctfLen = (e) => { const h = Math.round((Date.parse(e.finish) - Date.parse(e.start)) / 3_600_000); return h % 24 === 0 ? `${h / 24}일` : `${h}시간`; };
export const curVuln = () => S.vulns.length ? S.vulns[((vulnAt % S.vulns.length) + S.vulns.length) % S.vulns.length] : null;
export function vulnBig() {
  const v = curVuln();
  if (!v) return '<p class="empty">취약점 해설을 불러오지 못했어요.</p>';
  // 칸 전체를 쓴다: 왼쪽 이름·정보·설명, 오른쪽 어떻게 터지나·예시·막는 법, 아래 순서와 넘기기 (← → 키도)
  const list = (a) => (Array.isArray(a) ? `<ol class="vb__steps">${a.map((x) => `<li>${esc(x)}</li>`).join('')}</ol>` : `<p>${esc(a)}</p>`);
  const n = ((vulnAt % S.vulns.length) + S.vulns.length) % S.vulns.length;
  const fact = (k, val) => (val ? `<div><dt>${k}</dt><dd>${val}</dd></div>` : '');
  return `<div class="vb">
    <div class="vb__main">
      <p class="vb__alias">${esc(v.alias)}</p>
      <dl class="vb__facts">${fact('CVE', esc(v.cve))}${fact('대상', esc(v.target))}${fact('유형', esc(v.type))}${fact('공개', `${v.year}년`)}${fact('CVSS', v.cvss != null ? Number(v.cvss).toFixed(1) : '—')}${fact('분류', v.cwe ? esc(v.cwe) : '')}</dl>
      <p class="vb__desc">${esc(v.desc)}</p>
      <p class="vb__links"><a href="https://nvd.nist.gov/vuln/detail/${esc(v.cve)}">NVD ↗</a><a href="https://www.cve.org/CVERecord?id=${esc(v.cve)}">CVE.org ↗</a></p>
    </div>
    <div class="vb__more">
      ${v.flow ? `<section><h3>어떻게 터지나</h3>${list(v.flow)}</section>` : ''}
      ${v.ex ? `<section><h3>예시</h3><pre class="vb__ex">${esc(v.ex)}</pre></section>` : ''}
      ${v.fix ? `<section><h3>막는 법</h3>${list(v.fix)}</section>` : ''}
    </div>
    <div class="vb__foot">
      <span class="vb__count">${n + 1} / ${S.vulns.length}</span>
      <span class="vb__keys"><kbd>←</kbd> <kbd>→</kbd> 로 넘기기</span>
      <button type="button" class="u-btn-ghost" data-act="vuln-prev">‹ 이전</button>
      <button type="button" class="u-btn-ghost" data-act="vuln-next">다음 취약점 ›</button>
    </div>
  </div>`;
}
export function setVuln(i) {
  vulnAt = i;
  try { localStorage.setItem('urigg-hub-vuln', String(i)); } catch {}
  drawDock(); if (open === 'vuln') refreshBig();
}
export const stepVuln = (d) => { const n = S.vulns.length; if (n) setVuln((((vulnAt + d) % n) + n) % n); };
