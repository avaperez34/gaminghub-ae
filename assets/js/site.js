/* GamingHub.ae page behaviour, adapted from the source design: header, forms (Web3Forms), cookies, 3D stage. */
const RTL = document.documentElement.dir === 'rtl';
const MSG = RTL ? {"badEmail": "أدخل بريدًا إلكترونيًا مثل name@example.com", "sendFail": "لم تُرسل رسالتك. تحقق من اتصالك وحاول مرة أخرى؛ ما كتبته لا يزال هنا.", "left": "حرفًا متبقيًا", "connected": "<strong>تم توصيل ذراع التحكم</strong>اضغط أي زر، وستتبعه الذراع التي على الشاشة."} : {"badEmail": "Enter an email address like name@example.com", "sendFail": "Your message wasn’t sent. Check your connection and try again; what you typed is still here.", "left": "characters left", "connected": "<strong>Controller connected</strong>Press anything. The one on screen follows."};
/* Page behaviour: header, network list, forms, cookies, and starting the 3D stage. */
const analyticsSrc = '';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion: reduce)');

/* header */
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

/* network list: the picture beside it follows the pointer down the rows */
$$('.reveal').forEach((box) => {
  const peek = $('.peek', box), pics = $$('img', peek ?? box); if (!peek || !pics.length) return;
  let y = 0, ty = 0, on = false, raf = 0; pics[0].style.translate = '0 0';
  const step = () => { const k = calm.matches ? 1 : .14; y += (ty - y) * k; peek.style.transform = `translateY(${y}px)`; raf = on || Math.abs(ty - y) > .5 ? requestAnimationFrame(step) : 0; };
  box.addEventListener('pointermove', (e) => { if (e.pointerType === 'touch') return; const r = box.getBoundingClientRect(); ty = Math.max(0, Math.min(e.clientY - r.top - 170, r.height - 340)); on = true; if (!raf) raf = requestAnimationFrame(step); });
  box.addEventListener('pointerleave', () => { on = false; });
  $$('li', box).forEach((li, i) => li.addEventListener('pointerenter', () => pics.forEach((p, k) => { p.loading = 'eager'; p.style.translate = `0 ${k < i ? -100 : k > i ? 100 : 0}%`; })));
});

/* forms */
$$('form[data-form]').forEach((form) => {
  const note = $('.note', form), type = form.elements.type, wanted = new URLSearchParams(location.search).get('about');
  if (type && wanted) { const o = [...type.options].find((o) => o.dataset.key === wanted); if (o) type.value = o.value; }
  const msg = form.elements.message, left = $('[data-left]', form);
  msg?.addEventListener('input', () => { left.textContent = `${msg.maxLength - msg.value.length} ${MSG.left}`; });
  const say = (el, t) => { const id = el.id + '-err'; let e = document.getElementById(id); if (t) { if (!e) { e = Object.assign(document.createElement('span'), { id, className: 'err' }); el.closest('.f,.tick').append(e); if (el.type === 'checkbox') e.style.gridColumn = '2'; } e.textContent = t; el.setAttribute('aria-invalid', 'true'); el.setAttribute('aria-describedby', id); } else { e?.remove(); el.removeAttribute('aria-invalid'); el.removeAttribute('aria-describedby'); } };
  const check = (el) => { const v = el.validity; say(el, v.valid ? '' : v.valueMissing ? el.dataset.need : v.typeMismatch ? MSG.badEmail : el.validationMessage); return v.valid; };
  form.noValidate = true;
  /* clear errors while typing, not on blur: a message vanishing on blur would move the button mid-click */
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

/* cookies: only the choice itself is stored, and analytics loads only after a yes */
const KEY = 'gh-consent', read = () => { try { return localStorage.getItem(KEY); } catch { return null; } }, save = (v) => { try { localStorage.setItem(KEY, v); } catch {} };
const cookie = $('.cookie'), prefs = $('.prefs');
const run = () => { if (read() === 'all' && analyticsSrc && !$('#analytics')) document.head.append(Object.assign(document.createElement('script'), { id: 'analytics', src: analyticsSrc, defer: true })); };
if (!read()) cookie.hidden = false; run();
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-cookie]'); if (!b) return; const a = b.dataset.cookie;
  if (a === 'manage') { $('#c-an').checked = read() === 'all'; prefs.showModal(); return; }
  save(a === 'accept' || $('#c-an').checked ? 'all' : 'essential'); cookie.hidden = true; if (prefs.open) prefs.close(); run();
});

/* 3D stage: starts after first paint; without WebGL the still picture stays in place */
const canvas = $('#pad');
if (canvas && $('[data-pad]')) {
  const start = async () => {
    try { const { startStage } = await import('./stage.js'); await startStage({ canvas, base: new URL('../', import.meta.url).href, onReady: () => document.documentElement.classList.add('is-live') }); }
    catch (err) { console.warn('3D controller unavailable, showing the still image instead.', err); canvas.remove(); document.documentElement.classList.add('flat'); }
  };
  'requestIdleCallback' in window ? requestIdleCallback(start, { timeout: 600 }) : setTimeout(start, 120);
}
addEventListener('pad:gamepad', (e) => { const l = $('.live'); if (!l) return; l.dataset.text ??= l.innerHTML; l.innerHTML = e.detail ? MSG.connected : l.dataset.text; });
