// 칸: Network. 지연 시간을 30초마다 재고 최근 30분을 그린다.
import { S, esc } from '../core.js';
import { drawDock, open, refreshBig } from '../dock.js';

/* ── 지연 시간: 매분 0초·30초, 최근 30분을 이 PC에 저장 ── */
const PING_KEY = 'urigg-hub-ping', WINDOW = 30 * 60_000;
let pings = [];
try { pings = JSON.parse(localStorage.getItem(PING_KEY) || '[]').filter((p) => Date.now() - p.t < WINDOW && (p.ms == null || p.ms < 5000)); } catch {}
const okMs = () => pings.filter((p) => p.ms != null).map((p) => p.ms);
export const lastMs = () => { const p = pings[pings.length - 1]; return p ? (p.ms == null ? null : Math.round(p.ms)) : undefined; };
export const ping = async () => {
  if (document.hidden) return;
  const at = Date.now(), ms = navigator.onLine ? await Store.ping() : null;
  if (Date.now() - at > 8000) return; // 재는 사이 창이 멈췄다 풀린 것
  pings.push({ t: at, ms }); pings = pings.filter((p) => Date.now() - p.t < WINDOW);
  try { localStorage.setItem(PING_KEY, JSON.stringify(pings)); } catch {}
  drawDock();
  if (open === 'net') refreshBig(true);
};
export const schedulePing = () => setTimeout(() => { ping(); schedulePing(); }, 30_000 - (Date.now() % 30_000) + 20);
export function netBig() {
  const n = S.net, ms = okMs(), W = 600, H = 200, max = Math.max(50, Math.ceil(Math.max(0, ...ms) / 50) * 50);
  const x = (t) => ((t - (Date.now() - WINDOW)) / WINDOW) * W, y = (v) => H - 4 - (Math.min(v, max) / max) * (H - 8);
  let d = '', pen = false, gaps = '';
  for (const p of pings) { if (p.ms == null) { pen = false; gaps += `<line class="gap" x1="${x(p.t)}" x2="${x(p.t)}" y1="0" y2="${H}"/>`; continue; } d += `${pen ? 'L' : 'M'}${x(p.t).toFixed(1)} ${y(p.ms).toFixed(1)}`; pen = true; }
  const avg = ms.length ? Math.round(ms.reduce((a, b) => a + b, 0) / ms.length) : 0;
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const vpn = n && ((n.timezone && tz !== n.timezone) || /cloud|hosting|server|vpn|proxy|amazon|aws|google|microsoft|azure|digitalocean|linode|ovh|hetzner|vultr|m247|datacamp|proton|nord|mullvad|surfshark/i.test(n.isp || ''));
  const c = navigator.connection;
  return `<div class="netbig">
    <dl>
      <div><dt>공인 IP</dt><dd class="ip">${esc(n?.ip || '—')}</dd></div>
      <div><dt>통신사</dt><dd>${esc(n?.isp || '—')}${n?.asn ? ` <span style="color:var(--u-muted)">AS${n.asn}</span>` : ''}</dd></div>
      <div><dt>위치</dt><dd>${esc([n?.city, n?.country].filter(Boolean).join(', ') || '—')}</dd></div>
      <div><dt>VPN·프록시</dt><dd>${n ? (vpn ? '사용 중 (추정)' : '안 씀 (추정)') : '—'}</dd></div>
      <div><dt>연결</dt><dd>${esc([n?.http, n?.tls, n?.colo && `Cloudflare ${n.colo}`].filter(Boolean).join(' · ') || '—')}</dd></div>
      ${c?.effectiveType ? `<div><dt>브라우저</dt><dd>${esc(`${c.effectiveType.toUpperCase()} · 지연 ${c.rtt}ms · ${c.downlink}Mbps`)}</dd></div>` : ''}
    </dl>
    <div class="chart">
      <div class="chart__head"><span>지연 시간 · 최근 30분 · 30초마다</span><b>${lastMs() == null ? (lastMs() === null ? '끊김' : '—') : `${lastMs()} ms`}</b></div>
      <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><line class="grid" x1="0" x2="${W}" y1="4" y2="4"/><line class="grid" x1="0" x2="${W}" y1="${H - 4}" y2="${H - 4}"/>${gaps}<path class="line" d="${d}"/></svg>
      <p class="chart__stats">${ms.length ? `최저 ${Math.round(Math.min(...ms))} · 평균 ${avg} · 최고 ${Math.round(Math.max(...ms))} ms · 눈금 ${max} ms` : '30초마다 재요'} · 점선은 끊긴 때</p>
    </div>
  </div>`;
}
