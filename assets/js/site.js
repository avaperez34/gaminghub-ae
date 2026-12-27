const RTL = document.documentElement.dir === 'rtl';
const MSG = RTL ? {"badEmail": "أدخل بريدًا إلكترونيًا مثل name@example.com", "sendFail": "لم تُرسل رسالتك. تحقق من اتصالك وحاول مرة أخرى؛ ما كتبته لا يزال هنا.", "left": "حرفًا متبقيًا", "connected": "<strong>تم توصيل ذراع التحكم</strong>اضغط أي زر، وستتبعه الذراع التي على الشاشة."} : {"badEmail": "Enter an email address like name@example.com", "sendFail": "Your message wasn’t sent. Check your connection and try again; what you typed is still here.", "left": "characters left", "connected": "<strong>Controller connected</strong>Press anything. The one on screen follows."};
/* Analytics hook — OFF until owner provides an ID (never invent one).
   Set ONE: ga4Id: 'G-XXXXXXXXXX'  OR  plausibleDomain: 'gaminghub.ae'.
   Loads only after cookie consent 'all'. Enabling an ID requires updating
   privacy/cookie copy in the same commit (it currently says none loaded). */
const ANALYTICS = { ga4Id: '', plausibleDomain: '' };
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const bar = $('.bar');
if (!('solid' in bar.dataset)) { const f = () => bar.classList.toggle('solid', scrollY > innerHeight * .72); f(); addEventListener('scroll', f, { passive: true }); }
const nav = $('.nav ul'), beam = $('.beam');
if (nav) {
const to = (a) => { if (!a || !a.offsetWidth) { beam.style.opacity = 0; return; } beam.style.opacity = 1; const mid = a.offsetLeft + a.offsetWidth / 2; beam.style.translate = `${RTL ? mid - nav.clientWidth + 24 : mid - 24}px 0`; };
const rest = () => to($('[aria-current]', nav));
$$('a', nav).forEach((a) => { a.addEventListener('pointerenter', () => to(a)); a.addEventListener('focus', () => to(a)); });
nav.addEventListener('pointerleave', rest); nav.addEventListener('focusout', rest); addEventListener('resize', rest); document.fonts?.ready.then(rest); rest();
}
const menu = $('.menu'); $('.burger')?.addEventListener('click', () => menu.showModal());
menu?.addEventListener('click', (e) => { if (e.target.closest('a,.x')) menu.close(); });
$$('form[data-form]').forEach((form) => {
const note = $('.note', form), type = form.elements.type, wanted = new URLSearchParams(location.search).get('about');
if (type && wanted) { const o = [...type.options].find((o) => o.dataset.key === wanted); if (o) type.value = o.value; }
const msg = form.elements.message, left = $('[data-left]', form);
msg?.addEventListener('input', () => { left.textContent = `${msg.maxLength - msg.value.length} ${MSG.left}`; });
const say = (el, t) => { const id = el.id + '-err'; let e = document.getElementById(id); if (t) { if (!e) { e = Object.assign(document.createElement('span'), { id, className: 'err' }); el.closest('.f,.tick').append(e); if (el.type === 'checkbox') e.style.gridColumn = '2'; } e.textContent = t; el.setAttribute('aria-invalid', 'true'); el.setAttribute('aria-describedby', id); } else { e?.remove(); el.removeAttribute('aria-invalid'); el.removeAttribute('aria-describedby'); } };
const check = (el) => { const v = el.validity; say(el, v.valid ? '' : v.valueMissing ? el.dataset.need : v.typeMismatch ? MSG.badEmail : el.validationMessage); return v.valid; };
form.noValidate = true;
form.addEventListener('input', (e) => { if (e.target.hasAttribute('aria-invalid')) check(e.target); });
form.addEventListener('submit', async (e) => {
e.preventDefault(); note.textContent = '';
const bad = [...form.elements].filter((el) => el.willValidate && !check(el)); if (bad.length) { bad[0].focus(); return; }
if (form.elements.botcheck && form.elements.botcheck.checked) return;
const b = $('[type=submit]', form); b.disabled = true;
try {
const r = await fetch(form.action, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ form: form.dataset.form, ...Object.fromEntries(new FormData(form)) }) });
const j = await r.json().catch(() => ({}));
if (!r.ok || j.success === false) throw new Error(r.status); note.textContent = form.dataset.done; form.reset();
} catch { note.textContent = MSG.sendFail; }
b.disabled = false;
});
});
const KEY = 'gh-consent', read = () => { try { return localStorage.getItem(KEY); } catch { return null; } }, save = (v) => { try { localStorage.setItem(KEY, v); } catch {} };
const cookie = $('.cookie'), prefs = $('.prefs');
const run = () => { if (read() !== 'all' || $('#analytics')) return;
  if (ANALYTICS.plausibleDomain) { const s = Object.assign(document.createElement('script'), { id: 'analytics', src: 'https://plausible.io/js/script.js', defer: true }); s.dataset.domain = ANALYTICS.plausibleDomain; document.head.append(s); }
  else if (ANALYTICS.ga4Id) { const s = Object.assign(document.createElement('script'), { id: 'analytics', src: 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(ANALYTICS.ga4Id), defer: true }); document.head.append(s);
    window.dataLayer = window.dataLayer || []; window.gtag = function () { dataLayer.push(arguments); };
    gtag('js', new Date()); gtag('config', ANALYTICS.ga4Id, { anonymize_ip: true }); } };
if (!read()) cookie.hidden = false; run();
document.addEventListener('click', (e) => {
const b = e.target.closest('[data-cookie]'); if (!b) return; const a = b.dataset.cookie;
if (a === 'manage') { prefs.showModal(); return; }
save(a === 'accept' ? 'all' : 'essential'); cookie.hidden = true; if (prefs.open) prefs.close(); run();
});
