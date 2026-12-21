// 잠금 화면: 로그인 → PIN 정하기 → PIN. 자리 비우면 잠금.
import { $, settings } from './core.js';
import { back } from './dock.js';
import { cmd } from './terminal.js';
import { refreshAll } from './data.js';
import { start } from './app.js';

/* ── 잠금 화면 ── */
export const lockEl = $('#lock'), form = $('#lock-form'), msg = $('#lock-msg'), pin = $('#pin');
export let mode = 'pin', newPin = null, started = false, changing = false; // changing: 설정에서 PIN 바꾸는 중 (취소할 수 있음)
// 잠그면 뒤 화면은 Tab 키로도 못 들어가게 막는다
const cover = (on) => { lockEl.hidden = !on; document.body.classList.toggle('is-locked', on); $('.hub').inert = on; };
const say = (text, err) => { msg.textContent = text; msg.classList.toggle('is-error', !!err); };
function setMode(m, text = '', err = false) {
  mode = m; newPin = m === 'setpin' ? null : newPin;
  $('#lock-login').hidden = m !== 'login';
  $('#lock-pinbox').hidden = !['pin', 'setpin', 'confirm'].includes(m);
  $('#lock-alt').hidden = m !== 'pin' && !changing;
  $('#lock-alt').textContent = changing ? '취소' : '비밀번호로 로그인';
  pin.value = ''; showPin(false);
  pin.placeholder = m === 'setpin' ? '새 PIN 6자리' : m === 'confirm' ? 'PIN 한 번 더' : 'PIN';
  say(text || (m === 'login' ? 'Supabase 계정으로 로그인하세요' : m === 'setpin' ? '이 PC에서 쓸 PIN을 정하세요' : ''), err);
  setTimeout(() => (m === 'login' ? $('#lock-email') : pin).focus(), 30);
}
export function lock() {
  back(true); $('#settings').hidden = true; scrollTo(0, 0);
  cover(true); changing = false;
  setMode(!Auth.expired() && Auth.hasPin() ? 'pin' : 'login');
}
export function unlock() {
  cover(false); changing = false;
  $('#set-email').textContent = Auth.email() || '—';
  if (!started) { started = true; start(); } else refreshAll();
  cmd.focus();
}
// 로그인이 살아 있나. 인터넷이 안 되는 것(막 켠 PC 등)은 만료로 치지 않고, 오래 기다리지도 않는다
export const canOpen = async () => { await Promise.race([Auth.session(), new Promise((r) => setTimeout(r, 3000))]); return !Auth.expired(); };
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (mode !== 'login') return;
  const email = $('#lock-email').value.trim(), pass = $('#lock-pass').value;
  if (!email || !pass) return say('이메일과 비밀번호를 넣어 주세요', true);
  say('로그인하는 중…');
  try { await Auth.signIn(email, pass); $('#lock-pass').value = ''; setMode('setpin'); $('#cal-frame').contentWindow?.location.reload(); }
  catch (err) { say(/invalid/i.test(err.message) ? '이메일이나 비밀번호가 맞지 않아요' : err.message, true); }
});
pin.addEventListener('input', async () => {
  pin.value = pin.value.replace(/\D/g, '');
  if (pin.value.length < 6) return;
  const v = pin.value;
  if (mode === 'setpin') { newPin = v; setMode('confirm'); newPin = v; return; }
  if (mode === 'confirm') { if (v === newPin) { await Auth.setPin(v); unlock(); } else { setMode('setpin', '두 번 넣은 PIN이 달라요. 다시 정하세요', true); } return; }
  const r = await Auth.checkPin(v);
  if (r === true) { if (await canOpen()) unlock(); else setMode('login', '로그인이 만료됐어요. 다시 로그인하세요', true); }
  else if (r === 'reset') setMode('login', 'PIN을 5번 틀렸어요. 비밀번호로 로그인하세요', true);
  else { pin.value = ''; say(`PIN이 맞지 않아요 (${r}번 남음)`, true); }
});
// PIN 보기: 누르면 숫자로, 다시 누르면 점으로. 잠글 때마다 점으로 돌아간다
const showPin = (on) => { pin.type = on ? 'text' : 'password'; $('#pin-eye').setAttribute('aria-pressed', String(on)); $('#pin-eye').setAttribute('aria-label', on ? 'PIN 숨기기' : 'PIN 보기'); };
$('#pin-eye').onclick = (e) => { e.preventDefault(); showPin(pin.type === 'password'); pin.focus(); };
$('#lock-alt').onclick = () => { if (changing) { changing = false; cover(false); cmd.focus(); } else setMode('login'); };
$('#btn-lock').onclick = lock;

// 자리 비우면 잠금
let lastInput = Date.now();
for (const ev of ['pointermove', 'keydown', 'wheel', 'pointerdown']) addEventListener(ev, () => { lastInput = Date.now(); }, { passive: true });
// 달력 위젯(iframe) 안에서 움직이는 것도 쓰는 중으로 친다. Ctrl+L도 거기서 되게
const watchCal = () => {
  const w = $('#cal-frame').contentWindow;
  try {
    for (const ev of ['pointermove', 'keydown', 'wheel', 'pointerdown']) w.addEventListener(ev, () => { lastInput = Date.now(); }, { passive: true });
    w.addEventListener('keydown', (e) => { if (e.ctrlKey && e.key.toLowerCase() === 'l') { e.preventDefault(); lock(); } });
  } catch {}
};
$('#cal-frame').addEventListener('load', watchCal); watchCal();
setInterval(() => { if (settings.idle > 0 && (lockEl.hidden || changing) && Date.now() - lastInput > settings.idle * 60_000) lock(); }, 30_000);
$('#set-pin').onclick = () => { $('#settings').hidden = true; cover(true); changing = true; setMode('setpin', '새 PIN을 정하세요'); };
