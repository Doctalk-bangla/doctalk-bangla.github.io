// DocTalk-বাংলা — Victory Day quiz: result search by mobile number. The server sends back only first name, score, time and position.
(function () {
'use strict';
const API = 'https://script.google.com/macros/s/AKfycbzFMFaEF07XPV-SZvXGXrSSi_mD1_WEsU5Ranc9KgNixZq0UvlPtbq1m8s8wyFwXck7/exec';
const FB_URL = 'https://www.facebook.com/profile.php?id=61596380207663', EV = 'vd26', N = 20;
const $ = (s) => document.querySelector(s), BND = '০১২৩৪৫৬৭৮৯', bn = (x) => String(x).replace(/\d/g, (c) => BND[c]);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ORD = ['', '১ম', '২য়', '৩য়', '৪র্থ', '৫ম', '৬ষ্ঠ', '৭ম', '৮ম', '৯ম', '১০ম'], ord = (n) => ORD[n] || bn(n) + 'তম';
let dev = ''; try { dev = JSON.parse(localStorage.getItem('qz_dev') || '""'); if (!dev) { dev = Math.random().toString(36).slice(2) + Date.now(); localStorage.setItem('qz_dev', JSON.stringify(dev)); } } catch (e) { dev = dev || 'x' + Math.random().toString(36).slice(2); }
let EVENT = { postUrl: '', winner: null };
const ERR = { phone: 'সঠিক মোবাইল নম্বর দিন (01XXXXXXXXX)।', slow_down: 'অনেকবার খোঁজা হয়েছে। ১০ মিনিট পর আবার চেষ্টা করুন।', net: 'সংযোগে সমস্যা হচ্ছে। একটু পর আবার চেষ্টা করুন।' };
$('#fol').href = FB_URL;

fetch('data/victory.json?_=' + Date.now()).then((r) => r.json()).then((w) => {
  Object.assign(EVENT, w); const x = EVENT.winner, b = $('#winBox');
  if (x) { b.innerHTML = `<b>বিজয়ী: ${esc(x.name)}</b> (${esc(x.district)})<br><small>${bn(x.score)}/${bn(N)} সঠিক, ${bn(x.time)} সেকেন্ডে। অভিনন্দন!</small>`; b.hidden = false; }
}).catch(() => {});

$('#findForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const err = $('#err'), go = $('#go'); err.textContent = ''; $('#outBox').hidden = true;
  const p = $('#ph').value.replace(/[০-৯]/g, (c) => BND.indexOf(c)).replace(/\D/g, '').replace(/^00/, '').replace(/^880/, '0').replace(/^1(?=\d{9}$)/, '01');
  if (!/^01[3-9]\d{8}$/.test(p)) { err.textContent = ERR.phone; $('#ph').focus(); return; }
  go.disabled = true; go.textContent = 'খোঁজা হচ্ছে…';
  try {
    const r = await (await fetch(API, { method: 'POST', body: JSON.stringify({ action: 'find', ev: EV, phone: p, dev }) })).json();
    if (!r.ok) throw r;
    render(r);
  } catch (x) { err.textContent = ERR[x && x.err] || ERR.net; }
  go.disabled = false; go.textContent = 'ফলাফল দেখুন';
});
function render(r) {
  const o = $('#outBox'); let h;
  if (!r.found) h = `<h2>এই নম্বরে কোনো অংশগ্রহণ পাওয়া যায়নি</h2><p>নম্বরটি আবার মিলিয়ে দেখুন। কুইজ শুরুর সময় যে নম্বর দিয়েছিলেন, সেটিই লিখতে হবে।</p>` + (r.open ? '<a class="btn vbtn full" href="victory.html">কুইজে অংশ নিন</a>' : '');
  else if (r.status === 'playing') h = `<h2>${esc(r.n)}, আপনার কুইজটি শেষ হয়নি</h2><p>২০টি প্রশ্ন শেষ না হলে স্কোর ও অবস্থান তৈরি হয় না।</p>`;
  else if (r.status !== 'done') h = `<h2>${esc(r.n)}, আপনার ফলাফল যাচাই করা হচ্ছে</h2><p>যাচাই শেষ হলে এখানেই দেখতে পাবেন।</p>`;
  else {
    h = `<p class="rhead">${esc(r.n)}</p><p class="rs-lab">${r.open ? 'এখন আপনার অবস্থান' : 'আপনার অবস্থান'}</p><p class="rs-rank">${ord(r.rank)}</p><p class="rs-of">${bn(r.players)} জনের মধ্যে</p>
    <dl class="rs-dl"><div><dt>স্কোর</dt><dd>${bn(r.score)}/${bn(r.total)}</dd></div><div><dt>সময়</dt><dd>${bn(r.timeSec)} সে.</dd></div></dl>
    <p class="rs-note">${r.open ? 'কুইজ চলছে, তাই নতুন কেউ অংশ নিলে অবস্থান বদলাতে পারে। চূড়ান্ত অবস্থান রাত ১১:৫৯-এর পর।' : 'স্কোর সমান হলে যাঁর সময় কম, তিনি এগিয়ে।'}</p>`;
    if (EVENT.postUrl && !EVENT.winner) h += `<p class="rs-note">পুরস্কারের জন্য কুইজের পোস্টে স্কোর কমেন্ট করা আবশ্যক, ১৭ ডিসেম্বর সকাল ১০টার মধ্যে।</p><a class="btn fb full" href="${esc(EVENT.postUrl)}" target="_blank" rel="noopener">কুইজের পোস্টে যান</a>`;
  }
  o.innerHTML = `<div class="card qcard ctr rs-card">${h}</div>`; o.hidden = false;
  o.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth', block: 'center' });
}
async function board() {
  try {
    const [b, s] = await Promise.all(['board', 'status'].map((a) => fetch(`${API}?ev=${EV}&action=${a}&_=${Date.now()}`).then((r) => r.json())));
    $('#bUpd').textContent = `${bn(b.players)} জন অংশ নিয়েছেন`; $('#playLink').hidden = !s.open;
    if (s.open) $('#bNote').textContent = 'কুইজ চলছে, তালিকা বদলাতে পারে। সর্বোচ্চ স্কোর আগে, সমান হলে কম সময় আগে।';
    $('#board').innerHTML = b.top.map((r, i) => `<li><span class="rk">${bn(i + 1)}</span><span class="nm"><b>${esc(r.n)}</b><span>${esc(r.d)} · ${esc(r.p)}</span></span><span class="sc">${bn(r.s)}/${bn(N)}<span>${bn(r.tm)} সে.</span></span></li>`).join('') || '<li class="muted">এখনো কেউ অংশ নেননি।</li>';
  } catch (e) { $('#board').innerHTML = `<li class="muted">${ERR.net}</li>`; }
}
board(); setInterval(() => { if (!document.hidden) board(); }, 60000);
})();
