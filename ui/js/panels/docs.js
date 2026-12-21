// 칸: Commands (명령어 설명서). 내용은 cmd-docs.js.
import { esc } from '../core.js';

/* Commands 칸: 왼쪽 챕터별 목록(이름 + 한 줄), 오른쪽 누른 명령어의 사용법·옵션·예시 */
export const ALL_DOCS = CMD_DOCS.flatMap((c) => c.groups.flatMap((g) => g.cmds.map((d) => ({ ...d, chapter: c.chapter, group: g.name }))));
export const docOf = (n) => ALL_DOCS.find((d) => d.name === n);
export let docSel = ALL_DOCS[0].name;
export const setDoc = (name) => { docSel = name; };
export function cmdsBig() {
  return `<div class="cb">
    <nav class="cb__index" aria-label="명령어 목록">${CMD_DOCS.map((c) => `<section><h3 class="cb__chapter">${esc(c.chapter)}</h3>${c.groups.map((g) => `<p class="cb__group">${esc(g.name)}</p><ul>${g.cmds.map((d) => `<li><button type="button" class="cb__cmd${d.name === docSel ? ' is-on' : ''}" data-doc="${d.name}"><code>${d.name}</code><span>${esc(d.short)}</span></button></li>`).join('')}</ul>`).join('')}</section>`).join('')}</nav>
    <article class="cb__detail">${docDetail(docOf(docSel))}</article>
  </div>`;
}
export function docDetail(d) {
  return `<p class="cb__crumb">${esc(d.chapter)} · ${esc(d.group)}</p>
    <h3 class="cb__name"><code>${d.name}</code></h3>
    <p class="cb__short">${esc(d.short)}</p>
    <h4>사용법</h4><pre class="cb__usage">${d.usage.map(esc).join('\n')}</pre>
    ${d.opts.length ? `<h4>옵션</h4><dl class="cb__opts">${d.opts.map(([k, v]) => `<div><dt><code>${esc(k)}</code></dt><dd>${esc(v)}</dd></div>`).join('')}</dl>` : ''}
    ${d.ex.length ? `<h4>예시 <span>누르면 터미널 입력칸에 넣어요</span></h4><div class="cb__ex">${d.ex.map((x) => `<button type="button" data-ex="${esc(x)}"><code>${esc(x)}</code></button>`).join('')}</div>` : ''}
    ${d.notes.length ? `<h4>참고</h4><ul class="cb__notes">${d.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}`;
}
