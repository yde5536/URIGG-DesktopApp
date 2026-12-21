// 칸: System.
import { T, esc, fmtMin, invoke } from '../core.js';
import { drawDock, open, refreshBig } from '../dock.js';

/* ── 칸: System (Rust system_info: CPU · 메모리 · 배터리 · 디스크 · 많이 쓰는 프로그램) ── */
export let SYS = null, sysTimer = 0;
async function sysPoll() { try { SYS = await invoke('system_info'); } catch { SYS = null; } drawDock(); if (open === 'system') refreshBig(); }
export function sysLoop(on) { clearInterval(sysTimer); if (on) { sysPoll(); sysTimer = setInterval(sysPoll, 2000); } }
if (T) setInterval(() => { if (open !== 'system' && !document.hidden) sysPoll(); }, 60_000); // 사이드바 상태용, 1분에 한 번
const gb = (b) => `${(b / 1024 ** 3).toFixed(1)} GB`;
const meter = (pct, warn) => `<span class="meter${warn ? ' is-warn' : ''}"><i style="width:${Math.max(0, Math.min(100, pct)).toFixed(1)}%"></i></span>`;
export function systemBig() {
  if (!T) return '<p class="empty">PC 정보는 앱에서만 보여요 (브라우저 미리보기).</p>';
  if (!SYS) return '<p class="empty">불러오는 중…</p>';
  const s = SYS, memPct = (s.mem_used / s.mem_total) * 100, up = s.uptime, bat = s.battery;
  const upT = up >= 86400 ? `${Math.floor(up / 86400)}일 ${Math.floor((up % 86400) / 3600)}시간` : `${Math.floor(up / 3600)}시간 ${Math.floor((up % 3600) / 60)}분`;
  return `<div class="sy">
    <section class="sy__big">
      <div class="sy__stat"><p class="sy__k">CPU</p><p class="sy__v">${Math.round(s.cpu)}<small>%</small></p>${meter(s.cpu, s.cpu > 85)}<div class="sy__cores">${s.per_core.map((c) => `<i style="--h:${Math.max(4, c)}%" title="${Math.round(c)}%"></i>`).join('')}</div></div>
      <div class="sy__stat"><p class="sy__k">메모리</p><p class="sy__v">${Math.round(memPct)}<small>%</small></p>${meter(memPct, memPct > 90)}<p class="sy__sub">${gb(s.mem_used)} / ${gb(s.mem_total)}</p></div>
      <div class="sy__stat"><p class="sy__k">배터리</p>${bat && bat.percent != null ? `<p class="sy__v">${bat.percent}<small>%</small></p>${meter(bat.percent, bat.percent <= 20 && !bat.plugged)}<p class="sy__sub">${bat.charging ? '충전 중' : bat.plugged ? '전원 연결됨' : bat.minutes_left != null ? `약 ${fmtMin(bat.minutes_left)} 남음` : '배터리 사용 중'}</p>` : '<p class="sy__v">—</p><p class="sy__sub">배터리 없음</p>'}</div>
    </section>
    <section class="sy__cols">
      <div>
        <h3>디스크</h3><ul class="sy__disks">${s.disks.map((d) => { const u = d.total ? ((d.total - d.free) / d.total) * 100 : 0; return `<li><span>${esc(d.mount)}</span>${meter(u, u > 90)}<span>${gb(d.free)} 남음 / ${gb(d.total)}</span></li>`; }).join('')}</ul>
        <h3>이 PC</h3><dl class="sy__facts"><div><dt>이름</dt><dd>${esc(s.host)}</dd></div><div><dt>Windows</dt><dd>${esc(s.os)}</dd></div><div><dt>CPU</dt><dd>${esc(s.cpu_name)} · ${s.cores}스레드</dd></div><div><dt>켜진 지</dt><dd>${upT}</dd></div></dl>
      </div>
      <div><h3>메모리를 많이 쓰는 프로그램</h3><ol class="sy__top">${s.top.map((p) => `<li><span>${esc(p.name.replace(/\.exe$/i, ''))}</span><span>${gb(p.mem)}</span></li>`).join('')}</ol><p class="sy__note">2초마다 새로 · 같은 이름은 합쳐서</p></div>
    </section>
  </div>`;
}
