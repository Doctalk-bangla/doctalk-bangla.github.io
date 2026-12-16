// DocTalk-বাংলা — Victory Day health quiz (front end, 16 Dec 2026). Scoring, timing and answers live on the server (Google Apps Script).
(function () {
'use strict';
// ===== settings =====
const QUIZ_API = 'https://script.google.com/macros/s/AKfycbzFMFaEF07XPV-SZvXGXrSSi_mD1_WEsU5Ranc9KgNixZq0UvlPtbq1m8s8wyFwXck7/exec';   // ← paste the Google Apps Script web-app URL here (ends with /exec)
const FB_URL = 'https://www.facebook.com/profile.php?id=61596380207663';
const QUIZ_URL = 'https://doctalk-bangla.github.io/victory.html';
const EV = 'vd26', N = 20, CY = 'VD2026';
let EVENT = { postUrl: '', winner: null };   // data/victory.json: link of the Facebook quiz post + winner

// ===== helpers =====
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const BND = '০১২৩৪৫৬৭৮৯';
const bn = (x) => String(x).replace(/\d/g, (c) => BND[c]);
const store = { get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
const ORD = ['', '১ম', '২য়', '৩য়', '৪র্থ', '৫ম', '৬ষ্ঠ', '৭ম', '৮ম', '৯ম', '১০ম'];
const ord = (n) => ORD[n] || bn(n) + 'তম';
const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim() || '#0F2A4F';
const ERR = {
  closed: 'বিজয় দিবসের কুইজ শেষ হয়েছে। ফলাফল জানতে আমাদের ফেসবুক পেজ দেখুন।',
  name: 'আপনার নাম লিখুন (কমপক্ষে ২ অক্ষর)।', phone: 'সঠিক মোবাইল নম্বর দিন (01XXXXXXXXX)।', district: 'জেলা বেছে নিন।',
  already: 'এই নম্বর দিয়ে আগেই অংশ নেওয়া হয়েছে। প্রতি নম্বরে একবারই অংশ নেওয়া যায়।',
  device_limit: 'এই ডিভাইস থেকে সর্বোচ্চ ২টি নম্বর দিয়ে খেলা যায়।', slow_down: 'অনেকবার চেষ্টা হয়েছে। ১০ মিনিট পর আবার চেষ্টা করুন।',
  bot: 'দুঃখিত, আবার চেষ্টা করুন।', device: 'পেজটি রিফ্রেশ করে আবার চেষ্টা করুন।', session: 'সেশন শেষ হয়ে গেছে। পেজ রিফ্রেশ করুন।',
  net: 'ইন্টারনেট সংযোগে সমস্যা। আবার চেষ্টা করুন।', server: 'সার্ভারে সমস্যা হয়েছে, একটু পর আবার চেষ্টা করুন।'
};

// device id (one per browser)
let DEV = store.get('qz_dev', '');
if (!DEV) { DEV = (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2) + Date.now()).replace(/-/g, ''); store.set('qz_dev', DEV); }

// ===== api =====
async function api(action, body) {
  if (!QUIZ_API) throw { err: 'closed' };
  let r;
  try {
    r = body ? await fetch(QUIZ_API, { method: 'POST', body: JSON.stringify(Object.assign({ action, ev: EV }, body)) })
             : await fetch(QUIZ_API + (QUIZ_API.includes('?') ? '&' : '?') + 'ev=' + EV + '&action=' + action + '&_=' + Date.now());
  } catch (e) { throw { err: 'net' }; }
  let j; try { j = await r.json(); } catch (e) { throw { err: 'server' }; }
  if (!j.ok) throw j;
  return j;
}

// ===== screens =====
let STATUS = null, boardTimer = null;
function show(name) {
  if (name === 'form' || name === 'play') {
    const mine = store.get('vd_res_' + CY, null);
    if (mine && name === 'form') { openResult(mine); return; }
    if (STATUS && !STATUS.open) name = 'closed';
  }
  $$('[data-screen]').forEach((s) => { s.hidden = s.dataset.screen !== name; });
  clearInterval(boardTimer);
  if (name === 'board') { loadBoard(); boardTimer = setInterval(loadBoard, 30000); }
  window.scrollTo(0, 0);
}
document.addEventListener('click', (e) => {
  const a = e.target.closest('[data-go]'); if (!a) return;
  e.preventDefault();
  const go = a.dataset.go;
  if (go === 'rules') { show('home'); const d = $('#rules'); d.open = true; setTimeout(() => d.scrollIntoView({ behavior: 'smooth' }), 50); return; }
  if (PLAYING) return;                       // no navigation during the quiz
  show(go);
});
$$('[data-fb]').forEach((a) => { a.href = FB_URL; a.target = '_blank'; a.rel = 'noopener'; });

// ===== status + countdown =====
async function loadStatus() {
  try { STATUS = await api('status'); } catch (e) { STATUS = { open: false, cycle: 0, err: e.err }; }
  if (STATUS.players) { $('#playersN').textContent = bn(STATUS.players); $('#playersLine').hidden = false; }
  const mine = STATUS.cycle && store.get('vd_res_' + STATUS.cycle, null);
  if (mine) { $('#playBtn').textContent = '✓ আপনার ফলাফল দেখুন'; }
  if (!STATUS.open && STATUS.err) { $('#closedT').textContent = 'সংযোগে সমস্যা হচ্ছে'; $('#closedP').textContent = 'পেজটি রিফ্রেশ করে আবার চেষ্টা করুন।'; }
  else if (!STATUS.open && !mine) $('#playBtn').textContent = 'কুইজ শেষ হয়েছে';
  tick(); setInterval(tick, 1000);
  const h = location.hash.slice(1);
  if (['board', 'form'].includes(h)) show(h);
}
function tick() {
  if (!STATUS || !STATUS.end) return;
  if (Date.now() > Date.parse(STATUS.end)) { $('#countdown').hidden = true; $('#cdLabel').textContent = EVENT.winner ? '' : 'কুইজ শেষ। ফলাফল ১৭ ডিসেম্বর আমাদের ফেসবুক পেজে।'; return; }
  const target = Date.now() < Date.parse(STATUS.start) ? Date.parse(STATUS.start) : Date.parse(STATUS.end);
  if (target === Date.parse(STATUS.start)) $('#cdLabel').textContent = 'কুইজ শুরু হতে বাকি';
  let s = Math.max(0, Math.floor((target - Date.now()) / 1000));
  const d = Math.floor(s / 86400); s -= d * 86400; const h = Math.floor(s / 3600); s -= h * 3600; const m = Math.floor(s / 60); s -= m * 60;
  const pad = (n) => bn(String(n).padStart(2, '0'));
  $('[data-cd=h]').textContent = pad(h + d * 24); $('[data-cd=m]').textContent = pad(m); $('[data-cd=s]').textContent = pad(s);
}

// ===== event info (Facebook post link, winner) =====
fetch('data/victory.json?_=' + Date.now()).then((r) => r.json()).then((w) => {
  EVENT = Object.assign(EVENT, w); const x = EVENT.winner, b = $('#winBox');
  if (x) { b.innerHTML = `<b>বিজয়ী: ${esc(x.name)}</b> (${esc(x.district)})<br><small>${bn(x.score)}/${bn(N)} সঠিক, ${bn(x.time)} সেকেন্ডে। অভিনন্দন!</small>`; b.hidden = false; }
}).catch(() => {});

// ===== districts =====
fetch('data/geo.json').then((r) => r.json()).then((g) => {
  const sel = $('#distSel');
  g.dist.map((d) => d[3]).sort((a, b) => a.localeCompare(b, 'bn')).forEach((n) => { const o = document.createElement('option'); o.value = o.textContent = n; sel.appendChild(o); });
}).catch(() => {});

// ===== form =====
$('#joinForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target, err = $('#formErr'); err.textContent = '';
  const name = f.name.value.trim(), phone = f.phone.value.trim(), district = f.district.value;
  const digits = phone.replace(/[০-৯]/g, (c) => BND.indexOf(c)).replace(/\D/g, '').replace(/^880/, '0').replace(/^00/, '0');
  if (name.length < 2) return (err.textContent = ERR.name);
  if (!/^01[3-9]\d{8}$/.test(digits)) return (err.textContent = ERR.phone);
  if (!district) return (err.textContent = ERR.district);
  if (!f.agree.checked) return (err.textContent = 'নিয়মাবলি মেনে নেওয়ার ঘরে টিক দিন।');
  $('#startBtn').disabled = true;
  PLAYING = true; show('play'); $('#ready').hidden = false; $('#qbox').hidden = true;
  await document.fonts.load('600 20px "Hind Siliguri"').catch(() => {});
  for (const n of [3, 2, 1]) { $('#readyN').textContent = bn(n); await sleep(800); }
  $('#readyN').textContent = '…';
  try {
    const r = await api('start', { name, phone: digits, district, dev: DEV, hp: f.website.value });
    SESSION = { t: r.token, total: r.total, name, phone: digits };
    store.set('qz_me', { n: name, p: digits.slice(-3) });
    renderQ(r.q);
  } catch (x) {
    PLAYING = false; show('form'); err.textContent = ERR[x.err] || ERR.server; $('#startBtn').disabled = false;
  }
});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ===== play =====
let PLAYING = false, SESSION = null, CUR = null, timer = null, left = false, blurAt = 0, sending = false;
function renderQ(q) {
  CUR = q; left = false; sending = false;
  $('#ready').hidden = true; $('#qbox').hidden = false; $('#leftWarn').hidden = true;
  $('#qNo').textContent = `প্রশ্ন ${bn(q.i + 1)}/${bn(q.n)}`;
  drawText($('#qCanvas'), q.q, { size: 21, weight: 700, pad: 18, color: getComputedStyle(document.body).color });
  const box = $('#opts'); box.innerHTML = ''; box.classList.remove('locked');
  q.o.forEach((txt, k) => {
    const b = document.createElement('button'); b.className = 'opt'; b.type = 'button'; b.setAttribute('aria-label', 'অপশন ' + bn(k + 1));
    const c = document.createElement('canvas'); b.appendChild(c); box.appendChild(b);
    drawText(c, ['ক', 'খ', 'গ', 'ঘ'][k] + ')  ' + txt, { size: 18, weight: 600, pad: 14, color: getComputedStyle(document.body).color });
    b.addEventListener('click', () => submit(k, b));
  });
  const total = q.sec, t0 = performance.now();
  clearInterval(timer);
  const upd = () => {
    const rem = Math.max(0, total - (performance.now() - t0) / 1000);
    $('#tmr').textContent = bn(Math.ceil(rem)); $('#tmr').classList.toggle('low', rem <= 5);
    $('#barFill').style.transform = `scaleX(${rem / total})`;
    if (rem <= 0) { clearInterval(timer); submit(-1, null); }
  };
  upd(); timer = setInterval(upd, 100);
}
async function submit(k, btn) {
  if (sending || !CUR) return; sending = true; clearInterval(timer);
  $('#opts').classList.add('locked'); if (btn) btn.classList.add('picked');
  if (blurAt && Date.now() - blurAt > 1500) left = true;
  let r;
  for (let attempt = 0; attempt < 3; attempt++) {
    try { r = await api('answer', { t: SESSION.t, i: CUR.i, c: k, blur: left }); break; }
    catch (x) { if (x.err !== 'net' || attempt === 2) { PLAYING = false; alert(ERR[x.err] || ERR.server); location.reload(); return; } await sleep(1200); }
  }
  if (r.done) return finish(r);
  renderQ(r.q);
}
// leaving the page / switching app during a question = that answer is void
document.addEventListener('visibilitychange', () => { if (PLAYING && CUR && document.hidden) { left = true; $('#leftWarn').hidden = false; } });
window.addEventListener('blur', () => { if (PLAYING && CUR) blurAt = Date.now(); });
window.addEventListener('focus', () => { if (PLAYING && CUR && blurAt && Date.now() - blurAt > 1500) { left = true; $('#leftWarn').hidden = false; } blurAt = 0; });
['copy', 'cut', 'contextmenu', 'selectstart', 'dragstart'].forEach((ev) => document.addEventListener(ev, (e) => { if (PLAYING) e.preventDefault(); }));
window.addEventListener('beforeunload', (e) => { if (PLAYING) { e.preventDefault(); e.returnValue = ''; } });

// Questions are drawn on a canvas (not selectable text) so they can't be copy-pasted into AI tools.
function drawText(cv, text, o) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5), w = cv.parentElement.clientWidth || 320;
  const ctx = cv.getContext('2d'), font = `${o.weight} ${o.size}px "Hind Siliguri", sans-serif`;
  ctx.font = font;
  const maxW = w - o.pad * 2, words = text.split(' '), lines = []; let line = '';
  words.forEach((wd) => { const t = line ? line + ' ' + wd : wd; if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = wd; } else line = t; });
  if (line) lines.push(line);
  const lh = o.size * 1.55, h = Math.ceil(lines.length * lh + o.pad * 2);
  cv.width = w * dpr; cv.height = h * dpr; cv.style.height = h + 'px';
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.font = font; ctx.fillStyle = o.color; ctx.textBaseline = 'middle';
  lines.forEach((l, i) => ctx.fillText(l, o.pad, o.pad + lh * i + lh / 2));
}

// ===== result =====
function finish(r) {
  PLAYING = false; CUR = null;
  const res = { cycle: STATUS.cycle, score: r.score, total: r.total, timeSec: r.timeSec, rank: r.rank, players: r.players, name: SESSION.name, code: r.code };
  store.set('vd_res_' + STATUS.cycle, res);
  openResult(res);
}
// ===== follow popup: comes after the last question, before the result =====
// Opening the page and coming back shows the result by itself. We cannot see who really followed, so
// people who already follow (or cannot open Facebook) always have a direct link to their result.
const GATE = 'vd_gate_' + CY;                // '' -> 'wait' (went to Facebook) -> 'done'
let wentAt = 0;
function openResult(res) {
  if (store.get(GATE, '') === 'done' || store.get('vd_fr_' + CY, false)) { reveal(res); return; }
  show('gate');
}
function reveal(res) {
  res = res || store.get('vd_res_' + CY, null); if (!res) return;
  store.set(GATE, 'done'); wentAt = 0;
  renderResult(res, true); show('result');
}
function hit(k) { try { fetch('https://countapi.mileshilliard.com/api/v1/hit/doctalk-bangla-victory-' + k, { keepalive: true }); } catch (e) {} }
$('#gateGo').href = FB_URL;
$('#gateGo').addEventListener('click', () => {
  store.set(GATE, 'wait'); wentAt = Date.now(); hit('follow');
  $('#gateNote').hidden = false;
  setTimeout(() => { $('#gateSee').classList.add('btn', 'ghost', 'full'); $('#gateSee').textContent = 'ফলাফল দেখুন'; }, 5000);
});
$('#gateSee').addEventListener('click', () => { hit('skip'); reveal(); });
function back() { if (!document.hidden && wentAt && Date.now() - wentAt > 1200 && store.get(GATE, '') === 'wait') { store.set('vd_fr_' + CY, true); reveal(); } }
document.addEventListener('visibilitychange', back);
window.addEventListener('focus', back);
window.addEventListener('pageshow', back);
// Facebook opened in the same window and the browser reloaded us on the way back
function resume() { if (store.get(GATE, '') === 'wait' && store.get('vd_res_' + CY, null)) { store.set('vd_fr_' + CY, true); reveal(); } }
function renderResult(res, fresh) {
  // big follow card under the score (does not block the result)
  const fb = $('#fCardBtn'); fb.href = FB_URL;
  const markDone = () => { fb.classList.add('done'); fb.querySelector('span').textContent = '✓ ফলো করেছেন'; };
  if (store.get('vd_fr_' + res.cycle, false)) markDone();
  fb.onclick = () => {
    store.set('vd_fr_' + res.cycle, true); store.set('fb_followed', true);
    try { fetch('https://countapi.mileshilliard.com/api/v1/hit/doctalk-bangla-victory-follow', { keepalive: true }); } catch (e) {}
    setTimeout(markDone, 800);
  };
  $('#rScore').textContent = bn(res.score); $('.score span').textContent = '/' + bn(res.total || N);
  $('#rTime').textContent = bn(res.timeSec); $('#rRank').textContent = res.rank ? ord(res.rank) + (res.players ? ` (${bn(res.players)} জনের মধ্যে)` : '') : '-';
  const s = res.score;
  $('#rMsg').textContent = s >= 18 ? 'অসাধারণ। আপনার স্বাস্থ্যজ্ঞান সত্যিই প্রশংসনীয়।' : s >= 14 ? 'খুব ভালো করেছেন। স্বাস্থ্য নিয়ে আপনার ধারণা পরিষ্কার।' : s >= 9 ? 'ভালো চেষ্টা। আর একটু জানলেই অনেক এগিয়ে যাবেন।' : 'অংশ নেওয়ার জন্য ধন্যবাদ। প্রতিদিন একটু একটু করে জানুন, সুস্থ থাকুন।';
  const line = `আমার স্কোর: ${bn(s)}/${bn(res.total || N)} | সময়: ${bn(res.timeSec)} সেকেন্ড | কোড: ${res.code || '-'}`;
  $('#cLine').textContent = line;
  const cb = $('#cBtn'), done = () => { $('#cNote').hidden = false; cb.querySelector('span').textContent = '✓ কপি হয়েছে'; };
  cb.href = EVENT.postUrl || FB_URL;
  cb.onclick = () => { cb.href = EVENT.postUrl || FB_URL; copyText(line); done(); };
  $('#fbShare').href = 'https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(QUIZ_URL);
  makeCard(res).then((blob) => {
    CARD = blob; $('#shareImg').src = URL.createObjectURL(blob);
  });
}
function copyText(t) {
  const old = () => { const a = document.createElement('textarea'); a.value = t; a.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(a); a.select(); try { document.execCommand('copy'); } catch (e) {} a.remove(); };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).catch(old); else old();
}
let CARD = null;
$('#shareBtn').addEventListener('click', async () => {
  const text = `বিজয় দিবসের স্বাস্থ্য কুইজে আমার স্কোর ${bn(store.get('vd_res_' + STATUS.cycle, {}).score || 0)}/${bn(N)}। আপনিও অংশ নিন, আজ রাত ১১:৫৯ পর্যন্ত।`;
  try {
    const file = CARD && new File([CARD], 'doctalk-quiz-score.png', { type: 'image/png' });
    if (file && navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], text: text + ' ' + QUIZ_URL }); return; }
    if (navigator.share) { await navigator.share({ title: 'বিজয় দিবসের স্বাস্থ্য কুইজ', text, url: QUIZ_URL }); return; }
  } catch (e) { if (e && e.name === 'AbortError') return; }
  if (CARD) { const a = document.createElement('a'); a.href = URL.createObjectURL(CARD); a.download = 'doctalk-quiz-score.png'; a.click(); }
  window.open($('#fbShare').href, '_blank', 'noopener');
});
async function makeCard(res) {
  await Promise.all(['700 60px "Hind Siliguri"', '600 42px "Hind Siliguri"'].map((f) => document.fonts.load(f, 'স্বাস্থ্য'))).catch(() => {});
  const W = 1080, H = 1080, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0A3D2E'); g.addColorStop(1, '#04180F'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.fillStyle = '#E8283C'; x.beginPath(); x.arc(W / 2, 520, 270, 0, 7); x.fill();
  x.textAlign = 'left'; x.fillStyle = '#fff'; x.font = '700 44px "Plus Jakarta Sans", sans-serif'; const w1 = x.measureText('DocTalk').width; x.font = '600 40px "Hind Siliguri"'; const w2 = x.measureText('-বাংলা').width, lx = (W - w1 - w2) / 2;
  x.font = '700 44px "Plus Jakarta Sans", sans-serif'; x.fillText('DocTalk', lx, 100); x.fillStyle = '#3FE0CF'; x.font = '600 40px "Hind Siliguri"'; x.fillText('-বাংলা', lx + w1, 100);
  x.textAlign = 'center'; x.fillStyle = '#F4D58D'; x.font = '700 54px "Hind Siliguri"'; x.fillText('বিজয় দিবসের স্বাস্থ্য কুইজ', W / 2, 195);
  x.fillStyle = '#fff'; x.font = '600 46px "Hind Siliguri"'; x.fillText('আমার স্কোর', W / 2, 400);
  x.font = '700 150px "Hind Siliguri"'; x.fillText(`${bn(res.score)}/${bn(res.total || N)}`, W / 2, 575);
  x.font = '600 38px "Hind Siliguri"'; x.fillText(`সময়: ${bn(res.timeSec)} সেকেন্ড`, W / 2, 665);
  x.font = '700 50px "Hind Siliguri"'; x.fillText('আপনিও অংশ নিন', W / 2, 890);
  x.fillStyle = '#BFD8CC'; x.font = '600 36px "Hind Siliguri"'; x.fillText('১৬ ডিসেম্বর, রাত ১১:৫৯ পর্যন্ত', W / 2, 948);
  x.fillStyle = '#F4D58D'; x.font = '600 36px "Plus Jakarta Sans", sans-serif'; x.fillText('doctalk-bangla.github.io', W / 2, 1015);
  return new Promise((r) => c.toBlob(r, 'image/png'));
}

// ===== leaderboard =====
async function loadBoard() {
  const ol = $('#board');
  try {
    const b = await api('board'); const me = store.get('qz_me', null);
    $('#bUpd').textContent = `${bn(b.players)} জন অংশ নিয়েছেন`;
    if (!b.top.length) { ol.innerHTML = '<li class="muted">এখনো কেউ অংশ নেননি। প্রথম নামটি হতে পারে আপনার।</li>'; return; }
    ol.innerHTML = b.top.map((r, i) => {
      const mine = me && r.p === '***' + me.p && me.n.startsWith(r.n.split(' ')[0]);
      const medal = ['🥇', '🥈', '🥉'][i] || bn(i + 1);
      return `<li class="${mine ? 'me' : ''}"><span class="rk">${medal}</span><span class="nm"><b>${esc(r.n)}${mine ? ' (আপনি)' : ''}</b><span>${esc(r.d)} · ${esc(r.p)}</span></span><span class="sc">${bn(r.s)}/২০<span>${bn(r.tm)} সে.</span></span></li>`;
    }).join('');
  } catch (x) { ol.innerHTML = `<li class="muted">${x.err === 'closed' ? 'লিডারবোর্ড শিগগিরই চালু হবে।' : ERR.net}</li>`; }
}
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// quiz page visits (same free counter as the site)
try { if (!store.get('vd_vc', false)) { fetch('https://countapi.mileshilliard.com/api/v1/hit/doctalk-bangla-victory-visits'); store.set('vd_vc', true); } } catch (e) {}

resume();
loadStatus();
})();
