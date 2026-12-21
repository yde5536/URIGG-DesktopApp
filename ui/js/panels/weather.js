// 칸: Weather.
import { S, WEEK, esc, saveSettings, settings } from '../core.js';
import { drawDock, refreshBig } from '../dock.js';

/* ── 칸: Weather (Open-Meteo, 키 없음. 위치는 IP로 찾은 도시, 직접 바꿀 수 있음) ── */
export const W = { now: null, hourly: null, daily: null, air: null, at: 0, place: '' };
const WCODE = { 0: '맑음', 1: '대체로 맑음', 2: '구름 조금', 3: '흐림', 45: '안개', 48: '안개', 51: '이슬비', 53: '이슬비', 55: '이슬비', 56: '어는 이슬비', 57: '어는 이슬비', 61: '비', 63: '비', 65: '강한 비', 66: '어는 비', 67: '어는 비', 71: '눈', 73: '눈', 75: '많은 눈', 77: '싸락눈', 80: '소나기', 81: '소나기', 82: '강한 소나기', 85: '눈보라', 86: '눈보라', 95: '뇌우', 96: '우박 뇌우', 99: '우박 뇌우' };
export const wDesc = (c) => WCODE[c] ?? '—';
const where = () => settings.weather || (S.net?.lat ? { name: S.net.city || '지금 위치', lat: +S.net.lat, lon: +S.net.lon, auto: true } : { name: '서울', lat: 37.5665, lon: 126.978, auto: true });
export async function loadWeather(force) {
  if (!force && Date.now() - W.at < 15 * 60_000) return;
  const p = where(), q = `latitude=${p.lat}&longitude=${p.lon}&timezone=Asia%2FSeoul`;
  const [f, a] = await Promise.all([
    Store.local(`https://api.open-meteo.com/v1/forecast?${q}&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m&hourly=temperature_2m,precipitation_probability,weather_code&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code,sunrise,sunset&forecast_days=4`),
    Store.local(`https://air-quality-api.open-meteo.com/v1/air-quality?${q}&current=pm10,pm2_5`),
  ]);
  if (f?.current) Object.assign(W, { now: f.current, hourly: f.hourly, daily: f.daily, at: Date.now(), place: p.name, auto: !!p.auto });
  if (f?.current) W.air = a?.current || null; // 위치를 바꿨는데 공기만 못 받으면 옛 도시 값이 남지 않게
  W.failed = !f?.current;
  drawDock();
}
// 한국 환경부 기준 등급
const airGrade = (v, cut) => (v == null ? ['—', ''] : v <= cut[0] ? ['좋음', 'is-good'] : v <= cut[1] ? ['보통', ''] : v <= cut[2] ? ['나쁨', 'is-bad'] : ['매우 나쁨', 'is-bad']);
export function weatherBig() {
  const loc = `<form class="wx__loc" data-form="loc"><input name="q" placeholder="도시 이름 (예: 부산, Tokyo)" autocomplete="off"><button class="u-btn-ghost" type="submit">위치 바꾸기</button>${settings.weather ? '<button type="button" class="u-btn-ghost" data-act="loc-auto">IP 위치로</button>' : ''}</form>`;
  if (!W.now) return `<p class="empty">${W.failed ? '날씨를 불러오지 못했어요. 잠시 뒤 다시 열어 보세요.' : '날씨를 불러오는 중…'}</p>${loc}`;
  const n = W.now, d = W.daily, h = W.hourly, nowH = n.time.slice(0, 13);
  const i0 = Math.max(0, h.time.findIndex((t) => t.slice(0, 13) >= nowH)), hours = h.time.slice(i0, i0 + 12).map((t, k) => ({ t, temp: h.temperature_2m[i0 + k], rain: h.precipitation_probability[i0 + k] }));
  const tMin = Math.min(...hours.map((x) => x.temp)), tMax = Math.max(...hours.map((x) => x.temp));
  const [p10, c10] = airGrade(W.air?.pm10, [30, 80, 150]), [p25, c25] = airGrade(W.air?.pm2_5, [15, 35, 75]);
  const dayName = (iso, k) => (k === 0 ? '오늘' : k === 1 ? '내일' : `${WEEK[new Date(`${iso}T12:00:00+09:00`).getUTCDay()]}요일`);
  return `<div class="wx">
    <section class="wx__now">
      <p class="wx__place">${esc(W.place)} <span>${W.auto ? 'IP로 찾은 위치' : '직접 정한 위치'}</span></p>
      <p class="wx__temp">${Math.round(n.temperature_2m)}°</p>
      <p class="wx__desc">${wDesc(n.weather_code)} · 최고 ${Math.round(d.temperature_2m_max[0])}° 최저 ${Math.round(d.temperature_2m_min[0])}°</p>
      <dl class="wx__facts">
        <div><dt>체감</dt><dd>${Math.round(n.apparent_temperature)}°</dd></div>
        <div><dt>습도</dt><dd>${n.relative_humidity_2m}%</dd></div>
        <div><dt>바람</dt><dd>${(n.wind_speed_10m / 3.6).toFixed(1)} m/s</dd></div>
        <div><dt>비 올 확률</dt><dd>${d.precipitation_probability_max[0] ?? '—'}%</dd></div>
        <div><dt>미세먼지</dt><dd class="${c10}">${p10}${W.air ? ` · ${Math.round(W.air.pm10)}㎍` : ''}</dd></div>
        <div><dt>초미세먼지</dt><dd class="${c25}">${p25}${W.air ? ` · ${Math.round(W.air.pm2_5)}㎍` : ''}</dd></div>
        <div><dt>해</dt><dd>${d.sunrise[0].slice(11)} 뜸 · ${d.sunset[0].slice(11)} 짐</dd></div>
      </dl>
    </section>
    <section class="wx__side">
      <h3>12시간</h3>
      <div class="wx__hours">${hours.map((x) => `<div><time>${+x.t.slice(11, 13)}시</time><b style="--y:${tMax === tMin ? 50 : ((x.temp - tMin) / (tMax - tMin)) * 100}%">${Math.round(x.temp)}°</b><i style="--p:${x.rain ?? 0}%"></i><span>${x.rain ?? 0}%</span></div>`).join('')}</div>
      <h3>며칠</h3>
      <ul class="wx__days">${d.time.map((t, k) => `<li><span>${dayName(t, k)}</span><span>${wDesc(d.weather_code[k])}</span><span>${Math.round(d.temperature_2m_min[k])}° / ${Math.round(d.temperature_2m_max[k])}°</span><span>비 ${d.precipitation_probability_max[k] ?? 0}%</span></li>`).join('')}</ul>
      ${loc}
      <p class="wx__src">Open-Meteo · 15분마다 새로</p>
    </section>
  </div>`;
}
export function bindWeather(b) {
  b.addEventListener('submit', async (e) => {
    const f = e.target.closest('[data-form="loc"]'); if (!f) return;
    e.preventDefault();
    const q = f.q.value.trim(); if (!q) return;
    const r = await Store.local(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=1&language=ko`);
    const g = r?.results?.[0];
    if (!g) { f.q.value = ''; f.q.placeholder = `'${q}'을(를) 못 찾았어요`; return; }
    settings.weather = { name: g.name, lat: g.latitude, lon: g.longitude }; saveSettings();
    await loadWeather(true); refreshBig();
  });
  b.addEventListener('click', async (e) => { if (!e.target.closest('[data-act="loc-auto"]')) return; delete settings.weather; saveSettings(); await loadWeather(true); refreshBig(); });
}
