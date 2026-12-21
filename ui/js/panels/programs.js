// 칸: Programs · Patch Notes.
import { S, T, esc, md, settings, ymd } from '../core.js';
import { drawDock, open, refreshBig } from '../dock.js';

export let appVer = null, hubLatest = null, hubChecked = 0;
T?.app?.getVersion?.().then((v) => { appVer = v; drawDock(); });
// 허브 최신 릴리스 (GitHub 공개 API, 로그인 없이 시간당 60번이라 칸을 열 때만, 10분에 한 번)
function loadHubLatest() {
  if (Date.now() - hubChecked < 10 * 60_000) return;
  hubChecked = Date.now();
  Store.local('https://api.github.com/repos/yde5536/URIGG-DesktopApp/releases/latest').then((r) => { if (!r?.tag_name) { hubChecked = Date.now() - 9 * 60_000; return; } hubLatest = r.tag_name.replace(/^v/, ''); drawDock(); if (open === 'programs') refreshBig(true); }); // 실패하면 1분 뒤부터 다시
}
/* ── 칸: Patch Notes — 버전마다 카드 하나, 최근 것이 맨 위. 지금 쓰는 버전에 표시 ── */
const patchCard = (p) => `<article class="pn__card${p.v === appVer ? ' is-now' : ''}"><header><b>v${esc(p.v)}</b><span class="pn__kind${p.kind === '기능' ? ' is-feat' : ''}">${esc(p.kind)}</span><span class="pn__title">${esc(p.title)}</span>${p.v === appVer ? '<span class="pn__now">지금 버전</span>' : ''}<time>${esc(p.date)}</time></header><ul>${p.items.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></article>`;
export function patchBig() { return S.patches.length ? `<div class="pn">${S.patches.map(patchCard).join('')}</div>` : '<p class="empty">패치노트를 불러오지 못했어요</p>'; }
export const patchText = (p) => `<b>v${esc(p.v)}</b>  ${esc(p.title)}  <span class="muted">${esc(p.date)} · ${esc(p.kind)}${p.v === appVer ? ' · 지금 버전' : ''}</span>\n${p.items.map((x) => `  · ${esc(x)}`).join('\n')}`;

export function progBig() {
  loadHubLatest(); loadApps();
  const newer = hubLatest && appVer && hubLatest !== appVer;
  const state = !appVer ? '브라우저 미리보기라 버전이 없어요' : !hubLatest ? '최신 버전 확인 중…' : newer ? `<span class="is-warn">새 버전 v${esc(hubLatest)}이 있어요</span>` : '최신 버전이에요';
  return `<div class="pg">
    <section class="pg__self">
      <img src="brand/logo/emblem-320.webp" alt="" width="84" height="84">
      <div class="pg__info">
        <p class="pg__crumb">지금 쓰는 프로그램</p>
        <p class="pg__name">Security.log HUB</p>
        <dl class="pg__facts">
          <div><dt>버전</dt><dd>${appVer ? `v${esc(appVer)}` : '—'} · ${state}</dd></div>
          <div><dt>자동 업데이트</dt><dd>${settings.update ? '켜짐 · 켤 때 확인하고 받아서 다시 시작해요' : '꺼짐 (설정에서 켜기)'}</dd></div>
          <div><dt>설치 위치</dt><dd>이 PC 사용자 폴더 · Windows</dd></div>
        </dl>
        <p class="pg__acts"><button type="button" class="u-btn" data-act="hub-update">${newer ? '지금 업데이트' : '업데이트 확인'}</button><a class="u-btn-ghost" href="https://github.com/yde5536/URIGG-DesktopApp/releases">변경 기록 ↗</a></p>
      </div>
    </section>
    <h3 class="pg__head">다른 프로그램</h3>
    <ul class="pg__list">${APPS.map(appRow).join('')}</ul>
  </div>`;
}
/* 다른 프로그램: 새 프로그램은 한 줄 추가. 버전은 칸을 열 때마다 GitHub 최신 릴리스에서 바로 읽는다 (5분에 한 번)
   file = 릴리스에 늘 같은 이름으로 올라가는 설치 파일 (releases/latest/download/<file>) */
const APPS = [
  { repo: 'URIGG-ClaudeCalender', name: '코워크 캘린더', icon: 'images/calendar-icon-96.webp', file: 'CoworkCalendar-setup.exe', desc: '대화로 짠 일정을 위젯·아이폰에 띄우는 캘린더' },
  { repo: 'URIGG-ACCLapTimer', name: 'URIGG 랩노트', icon: 'images/acc-laptimer-icon-128.png', file: 'AccLapTimer-setup.exe', desc: 'ACC를 달리면 랩타임을 자동으로 기록하고 정리 · 비교' },
];
const appRel = {};
let appsChecked = 0;
function loadApps() {
  if (Date.now() - appsChecked < 5 * 60_000) return;
  appsChecked = Date.now();
  for (const a of APPS) Store.local(`https://api.github.com/repos/yde5536/${a.repo}/releases/latest`).then((r) => {
    if (!r?.tag_name) { appsChecked = Date.now() - 4 * 60_000; return; }
    if (appRel[a.repo]?.tag === r.tag_name) return;
    appRel[a.repo] = { tag: r.tag_name, at: r.published_at };
    if (open === 'programs') refreshBig(true);
  });
}
const appRow = (a) => {
  const rel = appRel[a.repo] || (a.repo === 'URIGG-ClaudeCalender' && S.release ? { tag: S.release.tag, at: S.release.publishedAt } : null);
  const ver = rel ? `${esc(rel.tag)}${rel.at ? ` · ${md(ymd(Date.parse(rel.at)))} 나옴` : ''}` : '버전 확인 중…';
  return `<li><img src="${a.icon}" alt="" width="44" height="44" style="border-radius:10px"><p><b>${esc(a.name)}</b><span>${ver} · Windows · ${esc(a.desc)}</span></p><span class="pg__btns"><a class="u-btn-ghost" href="https://github.com/yde5536/${a.repo}/releases">변경 기록 ↗</a><a class="u-btn" href="https://github.com/yde5536/${a.repo}/releases/latest/download/${a.file}">다운로드</a></span></li>`;
};
