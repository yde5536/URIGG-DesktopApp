// 자동 점검: 헤드리스 Edge에서 허브 화면을 가짜 데이터로 열고 모든 명령어·칸·동기화·잠금을 돌려 본다.  npm test
// 진짜 서버에는 아무것도 보내지 않는다 (fetch를 통째로 가짜로 바꿈). 하나라도 틀리면 종료 코드 1.
// node scripts/smoke.mjs [--dump 파일.json] [--shots 폴더]   dump: 명령어·칸의 결과 글자 (구조를 바꾸기 전후 비교용)
import { spawn } from 'node:child_process';
import { writeFile, readFile, mkdtemp, rm, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import http from 'node:http';
import { tmpdir } from 'node:os';
import { join, extname, resolve } from 'node:path';

const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const dumpTo = arg('--dump'), shotsTo = arg('--shots');
const ROOT = resolve(import.meta.dirname, '../ui');
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp' };
const server = http.createServer(async (req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html';
  try { const b = p.startsWith('/calendar') ? '<!doctype html>' : await readFile(join(ROOT, p)); res.writeHead(200, { 'content-type': types[extname(p)] || 'text/html' }); res.end(b); } catch { res.writeHead(404); res.end(); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${server.address().port}/`;

const edge = process.env.BROWSER || ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find((f) => existsSync(f));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const prof = await mkdtemp(join(tmpdir(), 'hub-smoke-'));
const browser = spawn(edge, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${prof}`, '--window-size=1720,1000', 'about:blank']);
const wsUrl = await new Promise((ok, no) => { let s = ''; browser.stderr.on('data', (d) => { s += d; const m = s.match(/ws:\/\/[^\s]+/); if (m) ok(m[0]); }); setTimeout(() => no(new Error('브라우저가 안 떠요')), 20_000); });
const port = new URL(wsUrl).port;
// 점검마다 저장소(localStorage)가 따로인 시크릿 창을 쓴다. 그래야 여러 점검을 한꺼번에 돌려도 섞이지 않는다
const root = new WebSocket(wsUrl); await new Promise((r) => { root.onopen = r; });
let rootId = 0; const rootPend = new Map();
root.onmessage = (m) => { const d = JSON.parse(m.data); rootPend.get(d.id)?.(d.result); };
const rootSend = (method, params = {}) => new Promise((r) => { const i = ++rootId; rootPend.set(i, r); root.send(JSON.stringify({ id: i, method, params })); });

// 페이지 안의 가짜 서버. localStorage의 '__db'가 서버 쪽 표 노릇을 한다
const mock = (seed) => `(() => {
  if (window !== top) return;
  if (!sessionStorage.seeded) { sessionStorage.seeded = 1; localStorage.clear(); for (const [k, v] of Object.entries(${JSON.stringify(seed)})) localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); }
  const J = (x, status = 200) => new Response(status === 204 ? null : JSON.stringify(x), { status, headers: { 'content-type': 'application/json' } });
  const iso = (min) => new Date(Date.now() + min * 60000).toISOString(), day = (n) => iso(n * 1440).slice(0, 10);
  const db = () => JSON.parse(localStorage.getItem('__db') || '[]'), put = (d) => localStorage.setItem('__db', JSON.stringify(d));
  const real = window.fetch;
  if (localStorage.__tauri) {
    window.__win = []; const did = (k) => () => { window.__win.push(k); return Promise.resolve(); };
    const sys = { os: 'Windows 10', host: 'PC', cpu_name: 'CPU', cores: 2, cpu: 10, per_core: [5, 15], mem_total: 100, mem_used: 50, uptime: 100, disks: [{ mount: 'C:', total: 100, free: 50 }, { mount: 'E:', total: 0, free: 0 }], top: [{ name: 'a.exe', mem: 10 }], battery: null };
    window.__TAURI__ = { app: { getVersion: async () => '0.4.1' }, core: { invoke: async (c) => (c === 'system_info' ? sys : c === 'check_update' ? 'latest:0.4.1' : c.includes('is_enabled') ? true : null) },
      window: { getCurrentWindow: () => ({ minimize: did('min'), toggleMaximize: did('max'), hide: did('hide'), center: did('center'), isMaximized: async () => false, onCloseRequested: async (f) => { window.__close = f; } }) } };
  }
  window.__calls = [];
  window.__delay = 0;
  window.fetch = async (u, o = {}) => {
    u = String(u); const m = o.method || 'GET';
    if (!/^https?:/.test(u) || u.startsWith(location.origin)) return real(u, o);
    window.__calls.push(m + ' ' + u);
    if (localStorage.__offline) throw new TypeError('Failed to fetch');
    if (window.__delay) await new Promise((r) => setTimeout(r, window.__delay));
    if (u.includes('/auth/v1/token')) return localStorage.__badtoken ? J({ error_description: 'Invalid Refresh Token' }, 400) : J({ access_token: 'new', refresh_token: 'r2', expires_in: 3600, user: { email: 'test@example.com' } });
    if (u.includes('/rest/v1/hub_items')) {
      if (m === 'GET') { const k = u.match(/kind=eq\\.(\\w+)/)[1]; return J(db().filter((r) => r.kind === k)); }
      if (m === 'POST') { const rows = JSON.parse(o.body); if (rows.some((r) => r.text.length > 2000 || !r.text)) return J({}, 400); const d = db().filter((r) => !rows.some((x) => x.id === r.id)); put([...d, ...rows]); return J(null, 204); }
      if (m === 'DELETE') { const ids = u.match(/in\\.\\(([^)]*)\\)/)[1].split(','); put(db().filter((r) => !ids.includes(r.id))); return J(null, 204); }
    }
    if (u.includes('/rest/v1/events')) return J([{ title: '스터디', emoji: '📚', start_at: day(0) + 'T00:00:00+09:00', all_day: true }]);
    if (u.includes('/rest/v1/ddays')) return J([{ id: '1', title: '시험', target: day(10), is_main: true }, { id: '2', title: '여행', target: day(28), is_main: false }]);
    if (u.includes('/api/news')) return J({ items: [{ source: 'KISA', title: '긴급 보안 <b>업데이트</b>', link: 'https://example.com/a', date: iso(-60) }] });
    if (u.includes('/api/kev')) return J({ items: [{ cve: 'CVE-2026-1111', vendor: 'Acme', product: 'VPN', added: day(-1), ransomware: true }] });
    if (u.includes('/api/ctf')) return J({ events: [{ title: 'Baby CTF', url: 'https://example.com/c', start: iso(2880), finish: iso(4320), beginner: true }] });
    if (u.includes('/api/github')) return J({ activity: { [day(-1)]: 3, [day(-2)]: 1 }, release: { tag: 'v0.1.3', publishedAt: '2026-11-01T00:00:00Z', url: 'https://example.com/r' } });
    if (u.includes('/api/blog')) return J({ posts: [{ date: iso(-1440 * 3) }] });
    if (u.includes('/api/net')) return J({ ip: '203.0.113.7', isp: 'Test', asn: 1, city: 'Naju', country: 'KR', lat: '35', lon: '126.7', timezone: 'Asia/Seoul' });
    if (u.includes('ping=')) return new Response('');
    if (u.includes('air-quality')) return J({ current: { pm10: 20, pm2_5: 10 } });
    if (u.includes('api.open-meteo')) { const t = [...Array(96)].map((_, i) => new Date(Date.parse(day(0) + 'T00:00:00Z') + i * 3600000).toISOString().slice(0, 16)), d = [0, 1, 2, 3].map(day); return J({ current: { time: t[12], temperature_2m: 3, apparent_temperature: 1, relative_humidity_2m: 40, weather_code: 0, wind_speed_10m: 7 }, hourly: { time: t, temperature_2m: t.map(() => 3), precipitation_probability: t.map(() => 0), weather_code: t.map(() => 0) }, daily: { time: d, temperature_2m_max: [5, 5, 5, 5], temperature_2m_min: [0, 0, 0, 0], precipitation_probability_max: [0, 0, 0, 0], weather_code: [0, 0, 0, 0], sunrise: d.map((x) => x + 'T07:30'), sunset: d.map((x) => x + 'T17:20') } }); }
    if (u.includes('/releases/latest')) return J({ tag_name: 'v9.9.9', published_at: '2026-12-01T00:00:00Z' });
    if (u.includes('/events/public')) return J([{ type: 'PushEvent', repo: { name: 'yde5536/x' } }]);
    if (u.includes('/commits')) return J([{ commit: { message: 'hello', author: { name: 'a', date: iso(-2880) } }, html_url: 'https://example.com/x' }]);
    return J({}, 404);
  };
})();`;

const errors = [], fails = [], dump = {};
let n = 0;
const check = (name, ok, got) => { n++; if (!ok) { fails.push(name); console.log(`✗ ${name}${got === undefined ? '' : `\n    ${JSON.stringify(got)}`}`); } };

async function page(seed) {
  const { browserContextId } = await rootSend('Target.createBrowserContext'), t = await rootSend('Target.createTarget', { url: 'about:blank', browserContextId });
  const ws = new WebSocket(`ws://127.0.0.1:${port}/devtools/page/${t.targetId}`); await new Promise((r) => { ws.onopen = r; });
  let id = 0; const pend = new Map();
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (pend.has(d.id)) { pend.get(d.id)(d.result); pend.delete(d.id); } if (d.method === 'Runtime.exceptionThrown') { const x = d.params.exceptionDetails; errors.push(x.exception?.description || x.text); } };
  const send = (method, params = {}) => new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  const ev = async (e) => { const r = await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(`${e}\n${r.exceptionDetails.exception?.description}`); return r.result.value; };
  const until = async (e, ms = 6000) => { for (const t1 = Date.now() + ms; Date.now() < t1;) { if (await ev(e).catch(() => false)) return true; await wait(50); } return false; };
  await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable');
  await send('Network.setBlockedURLs', { urls: ['*fontshare*', '*jsdelivr*', '*googleapis*'] });
  await send('Emulation.setDeviceMetricsOverride', { width: 1720, height: 1000, deviceScaleFactor: 1, mobile: false });
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] }); // 움직임 없이 바로
  await send('Page.addScriptToEvaluateOnNewDocument', { source: mock({ ...base, ...seed }) });
  await send('Page.navigate', { url });
  const P = {
    ev, until, send,
    ready: () => until(`!!document.querySelector('.ff') && !document.querySelector('.loading')`),
    pin: async (v = '123456') => { await until(`!document.querySelector('#lock-pinbox').hidden`); await ev(`(() => { const p = document.querySelector('#pin'); p.value = '${v}'; p.dispatchEvent(new Event('input')); })()`); await wait(150); },
    key: (key, o = {}) => ev(`(document.activeElement || document.body).dispatchEvent(new KeyboardEvent('keydown', { key: ${JSON.stringify(key)}, bubbles: true, cancelable: true, ...${JSON.stringify(o)} }))`),
    // 명령어를 치고, 그 뒤에 찍힌 글자를 돌려준다
    run: async (line) => {
      await ev(`(() => { const c = document.querySelector('#cmd'), last = document.querySelector('.term__input').previousElementSibling; if (last) last.dataset.mark = 1; c.value = ${JSON.stringify(line)}; c.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); })()`);
      await until(`!document.querySelector('.term__input').previousElementSibling?.textContent.includes('잠시만요')`); await wait(20);
      return ev(`(() => { const all = [...document.querySelector('#term-body').children], i = all.findLastIndex((x) => x.dataset.mark); const r = all.slice(i + 2).filter((x) => !x.matches('.term__input, .hint')).map((x) => x.innerText).join('\\n'); all.forEach((x) => delete x.dataset.mark); return r; })()`);
    },
    panel: () => ev(`document.querySelector('.big__body')?.innerText ?? null`),
    ls: (k) => ev(`JSON.parse(localStorage.getItem(${JSON.stringify(k)}))`),
    shot: async (name) => { if (shotsTo) { await mkdir(shotsTo, { recursive: true }); await writeFile(join(shotsTo, `${name}.png`), Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).data, 'base64')); } },
    close: async () => { ws.close(); await rootSend('Target.disposeBrowserContext', { browserContextId }); },
  };
  return P;
}
const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('s:123456')))].map((b) => b.toString(16).padStart(2, '0')).join('');
const now = Date.now(), SESSION = 'sb-dfvcgacadkaglgtooxdy-auth-token';
const session = (left) => ({ access_token: 'a', refresh_token: 'r', expires_at: Math.floor(now / 1000) + left, user: { email: 'test@example.com' } });
const base = { [SESSION]: session(36_000), 'urigg-hub-pin': { salt: 's', hash } };
const fresh = async (seed = {}) => { const p = await page({ 'urigg-hub-settings': { startLock: false }, ...seed }); return p; };

/* ── 1. 모든 명령어와 칸 ── */
async function commands() {
  const p = await page({}); await p.pin(); check('PIN으로 열림', await p.ready());
  const lines = ['help', 'help timer', 'today', 'dday', 'kw', 'kw xss', 'ip', 'version', 'patch', 'patch list', 'patch 0.4.1', 'whoami', 'echo 안녕 <b>', 'history', 'timer', 'alarm', 'pomo', 'study', 'study add 90', 'study', 'todo 우유 사기', 'todo 빵 <i>', 'done 1', 'todo', 'todo rm 2', 'todo clear', 'memo 첫 메모', 'memo', 'memo rm 1', 'calc 1+2*3', 'calc 2^10', 'calc sqrt(16)', 'calc 1,000*2', 'b64 안녕', 'b64 -d 7JWI64WV', 'url a b&c', 'url -d a%20b', 'hex abc', 'hex -d 616263', 'hex -n 255', 'rot uryyb', 'decode aGVsbG8gd29ybGQ=', 'hash abc', 'hash -id 900150983cd24fb0d6963f7d28e17f72', 'jwt eyJhbGciOiJub25lIn0.eyJzdWIiOiIxIn0.', 'cidr 192.168.0.10/24', 'cidr 10.0.0.1 255.255.0.0', 'chmod 755', 'chmod rwsr-xr-x', 'find acme', 'cve 2026-1111', 'vuln ls', 'ctf', 'ctf beginner', 'nope', 'open nope', 'open cal', 'update', 'hide', 'quit', 'reload'];
  for (const l of lines) dump[l] = await p.run(l);
  const has = (l, s) => check(`${l} → ${s}`, dump[l]?.includes(s), dump[l]);
  has('calc 1+2*3', '= 7'); has('calc 1,000*2', '= 2,000'); has('b64 안녕', '7JWI64WV'); has('b64 -d 7JWI64WV', '안녕'); has('hash abc', '900150983cd24fb0d6963f7d28e17f72'); has('hash abc', 'ba7816bf'); has('cidr 192.168.0.10/24', '192.168.0.255'); has('chmod rwsr-xr-x', '4755'); has('dday', 'D-10'); has('find acme', 'CVE-2026-1111'); has('nope', 'command not found'); has('echo 안녕 <b>', '<b>');
  const ids = await p.ev(`[...document.querySelectorAll('.dock__item')].map((b) => b.dataset.id)`);
  check('칸 14개', ids.length === 14, ids);
  for (const id of ids) {
    await p.ev(`document.querySelector('[data-id="${id}"]').click()`); await wait(id === 'tools' ? 500 : 150);
    dump[`panel ${id}`] = await p.panel(); await p.shot(id);
    check(`칸 ${id} 열림`, (dump[`panel ${id}`] || '').length > 10, dump[`panel ${id}`]);
    await p.key('Escape'); check(`칸 ${id} 닫힘`, (await p.panel()) === null);
  }
  dump.dock = await p.ev(`document.querySelector('#dock').innerText`);
  dump.below = await p.ev(`['#alert-rows','#dday-big','#dday-list','.grass__stats','.below__kw'].map((s) => document.querySelector(s).innerText).join('\\n')`);
  await p.close();
}

/* ── 2. 고친 버그가 다시 생기지 않게 ── */
async function terminal() {
  const p = await fresh({ 'urigg-hub-timers': [{ kind: 'timer', end: now + 3_600_000, label: 'x', ms: 3_600_000 }] });
  check('타이머가 돌 때 fetch', (await p.ready()) && (await p.run('fetch')).includes('남음'));
  check('calc 인자의 쉼표', (await p.run('calc max(1,200)')).includes('= 200') && (await p.run('calc pow(2,100)')).includes('1,267') || (await p.run('calc pow(2,100)')).includes('1.267'), await p.run('calc max(1,200)'));
  check('timer 90s는 1분 30초', (await p.run('timer 90s')).includes('1분 30초'));
  for (const c of ['constructor', 'toString']) check(`없는 명령 ${c}`, (await p.run(c)).includes('command not found'));
  check('calc constructor', (await p.run('calc constructor')).includes('모르는'));
  check('깨진 HTML 엔티티', !(await p.run('decode &#99999999;')).includes('Invalid'), await p.run('decode &#99999999;'));
  check('cidr 빈 프리픽스', (await p.run('cidr 1.2.3.4/')).includes('사용법'));
  await p.close();
}
async function syncing() {
  const row = (id, text, kind = 'todo') => ({ id, kind, text, done: false, created_at: new Date(now - 1e6).toISOString() });
  const L = (id, text) => ({ id, text, done: false, t: now - 1e6 }), snap = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, `${v}\u0000`+'0']));
  const texts = async (p, k = 'todo') => (await p.ls(`urigg-hub-${k}`)).map((x) => x.text).sort().join();
  // 오프라인에서 지운 것(b)은 되살아나지 않고, 다른 PC에서 지운 것(c)은 여기서도 지워진다
  let p = await fresh({ __db: [row('a', 'A'), row('b', 'B')], 'urigg-hub-todo': [L('a', 'A'), L('c', 'C')], 'urigg-hub-sync-todo': snap({ a: 'A', b: 'B', c: 'C' }) });
  await p.ready(); await wait(300); check('지운 할 일이 되살아나지 않음', (await texts(p)) === 'A', await texts(p)); check('서버에서도 지워짐', (await p.ls('__db')).length === 1);
  // 받아 오는 사이에 추가·삭제한 것도 남는다
  await p.ev(`window.__delay = 400`); const r = p.run('reload'); await wait(500);
  await p.ev(`(() => { for (const v of ['todo 새것', 'done 1', 'todo clear', 'memo 사이메모']) { const c = document.querySelector('#cmd'); c.value = v; c.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); } })()`);
  await r; await wait(2500); check('동기화 중에 한 일이 남음', (await texts(p)) === '새것' && (await texts(p, 'memo')) === '사이메모', [await texts(p), await texts(p, 'memo')]);
  check('서버도 같음', (await p.ls('__db')).map((x) => x.text).sort().join() === '사이메모,새것', await p.ls('__db'));
  await p.ev(`window.__delay = 0`);
  check('너무 긴 메모는 거절', (await p.run(`memo ${'가'.repeat(2001)}`)).includes('2000'));
  await p.close();
  // id가 없던 옛 항목들이 첫 동기화에서 사라지지 않는다
  p = await fresh({ 'urigg-hub-todo': [{ text: '하나', t: 1 }, { text: '둘', t: 2 }, { text: '셋', t: 3 }] });
  await p.ready(); await wait(300); check('id 없는 옛 할 일 보존', (await texts(p)) === '둘,셋,하나', await texts(p)); await p.close();
  // 메모 칸을 연 채로 동기화돼도 누른 그 메모가 지워진다
  p = await fresh({ 'urigg-hub-memo': [L('m1', 'M1')], 'urigg-hub-sync-memo': snap({ m1: 'M1' }), __db: [row('m1', 'M1', 'memo')] });
  await p.ready(); await p.run('open memo'); await wait(100);
  await p.ev(`(() => { const d = JSON.parse(localStorage.__db); d.push({ id: 'm2', kind: 'memo', text: 'M2', done: false, created_at: new Date().toISOString() }); localStorage.__db = JSON.stringify(d); document.querySelector('[name=m]').value = '쓰던 글'; })()`);
  await p.key('F5'); await wait(500);
  await p.ev(`[...document.querySelectorAll('.mm__card')].find((c) => c.innerText.includes('M1')).querySelector('button').click()`); await wait(50);
  check('누른 메모가 지워짐', (await texts(p, 'memo')) === 'M2', await texts(p, 'memo'));
  check('쓰던 메모가 남음', (await p.ev(`document.querySelector('[name=m]').value`)) === '쓰던 글'); await p.close();
}
async function locking() {
  // 인터넷이 없고 토큰이 만료돼도 (컴퓨터를 막 켰을 때) PIN 없이 열리고, 연결되면 저절로 불러온다
  let p = await fresh({ [SESSION]: session(-10), __offline: '1' });
  check('오프라인에서도 열림', await p.until(`document.querySelector('#lock').hidden`, 3000));
  await p.ev(`(() => { delete localStorage.__offline; dispatchEvent(new Event('online')); })()`);
  check('연결되면 저절로 불러옴', await p.until(`document.querySelector('[data-id=kev] span').textContent.includes('new')`, 3000));
  // 다시 끊겨도 받아 둔 것은 그대로
  await p.ev(`localStorage.__offline = 1`); const out = await p.run('reload');
  check('끊겨도 뉴스·D-day 유지', (await p.run('dday')).includes('시험') && (await p.ev(`document.querySelector('[data-id=news] span').textContent`)) === '1건'); check('reload 실패를 알림', out.includes('못'), out);
  await p.close();
  p = await fresh({ [SESSION]: session(-10), __badtoken: '1' });
  check('로그인이 진짜 만료면 로그인 화면', await p.until(`!document.querySelector('#lock').hidden && !document.querySelector('#lock-login').hidden`, 3000)); await p.close();
  p = await page({}); await p.pin('000000'); check('틀린 PIN', (await p.ev(`document.querySelector('#lock-msg').textContent`)).includes('4번')); check('잠긴 동안 뒤 화면은 못 씀', await p.ev(`document.querySelector('.hub').inert`));
  await p.pin(); check('맞는 PIN', await p.ready());
  await p.ev(`document.querySelector('#set-pin').click()`); check('PIN 바꾸기 취소', await p.ev(`(() => { const b = document.querySelector('#lock-alt'); if (b.hidden) return false; b.click(); return document.querySelector('#lock').hidden && !document.querySelector('.hub').inert; })()`));
  await p.key('l', { ctrlKey: true }); check('Ctrl+L로 잠금', !(await p.ev(`document.querySelector('#lock').hidden`))); await p.close();
}
async function typing() {
  const p = await fresh(); await p.ready(); await p.run('open todo'); await wait(100);
  await p.ev(`(() => { const i = document.querySelector('[data-form=todo] input'); i.focus(); i.value = '치던 글'; })()`); await p.key('F5'); await wait(400);
  check('새로고침해도 치던 할 일이 남음', (await p.ev(`document.querySelector('[data-form=todo] input')?.value`)) === '치던 글');
  await p.close();
}

/* 앱에서만 도는 부분: 가짜 Tauri로 */
async function inApp() {
  const p = await fresh({ '__tauri': '1', 'urigg-hub-seen-version': '0.0.1' });
  check('앱: 열림', await p.ready());
  check('앱: 버전', (await p.run('version')).includes('v0.4.1'));
  check('앱: 업데이트 뒤 패치노트', (await p.ev(`document.querySelector('#term-body').innerText`)).includes('v0.4.1로 업데이트했어요'));
  check('앱: update', (await p.run('update')).includes('최신 버전이에요'));
  await p.run('open system'); await wait(200); check('앱: System 칸', (await p.panel())?.includes('배터리 없음') && !(await p.ev(`document.querySelector('.big__body').innerHTML`)).includes('NaN'), await p.panel()); await p.shot('system-app');
  check('앱: Alt+F4 → 트레이', await p.ev(`(async () => { let stopped = false; await window.__close({ preventDefault() { stopped = true; } }); return stopped && window.__win.includes('hide'); })()`));
  await p.ev(`(() => { const s = document.querySelector('#set-close'); s.value = 'quit'; s.onchange({ target: s }); })()`);
  check('앱: 닫기=종료면 막지 않음', await p.ev(`(async () => { let stopped = false; await window.__close({ preventDefault() { stopped = true; } }); return !stopped; })()`));
  await p.ev(`(() => { window.__win.length = 0; for (const s of ['.bar', '.bar__mark img']) document.querySelector(s).dispatchEvent(new MouseEvent('dblclick', { bubbles: true })); })()`);
  check('앱: 제목 줄 두 번 누르기는 한 번만', (await p.ev(`window.__win.join()`)) === 'max', await p.ev(`window.__win`));
  await p.close();
}

const parts = [inApp, commands, terminal, syncing, locking, typing];
const res = await Promise.allSettled(parts.map((f) => f()));
res.forEach((r, i) => { if (r.status === 'rejected') { fails.push(parts[i].name); console.log(`✗ ${parts[i].name}: ${r.reason?.message}`); } });
if (errors.length) { fails.push('화면 오류'); console.log('✗ 화면 오류\n' + [...new Set(errors)].join('\n')); }
if (dumpTo) await writeFile(dumpTo, JSON.stringify(dump, null, 1));
console.log(fails.length ? `\n${fails.length}개 실패 (점검 ${n}개)` : `✓ 점검 ${n}개 모두 통과`);
browser.kill(); server.close(); await wait(300); await rm(prof, { recursive: true, force: true, maxRetries: 5 }).catch(() => {});
process.exit(fails.length ? 1 : 0);
