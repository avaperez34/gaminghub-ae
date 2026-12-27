/* GamingHub Agent Arena — lightweight demo + motion guard.
   Budget: <8KB raw, zero dependencies, deferred. Animations are CSS
   transform/opacity only; this file only toggles classes + runs the demo.
   Pauses when off-screen (IntersectionObserver) or tab hidden.
   Respects prefers-reduced-motion. Suitable for mid-range Android. */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ar = document.documentElement.lang === 'ar';

  // Reveal-on-scroll, once, then unobserve (no ongoing cost).
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
  }), { threshold: 0.15 });
  document.querySelectorAll('.reveal').forEach(el => reduced ? el.classList.add('is-in') : io.observe(el));

  // Pause looping animations off-screen / when tab hidden.
  const stage = $('#arena-stage');
  if (stage && !reduced) {
    new IntersectionObserver(es => es.forEach(e =>
      stage.classList.toggle('is-paused', !e.isIntersecting))).observe(stage);
    document.addEventListener('visibilitychange', () =>
      stage.classList.toggle('is-paused', document.hidden));
  }

  // Passport builder lives in passport.js (demo, template logic).

  // Showcase match: 9 rounds, 450ms ticks, stops cleanly. No rAF loop.
  let timer = null;
  $('#arena-match')?.addEventListener('click', () => {
    if (timer) return;
    let a = 0, b = 0, r = 0;
    const sa = $('#arena-sa'), sb = $('#arena-sb'), note = $('#arena-round');
    sa.textContent = sb.textContent = '0';
    timer = setInterval(() => {
      if (document.hidden) return;               // pause in background tabs
      r++; Math.random() < 0.55 ? a++ : b++;
      sa.textContent = a; sb.textContent = b;
      note.textContent = ar ? `الجولة ${r} · محاكاة تجريبية · منافسة ذكاء اصطناعي مُعلَّمة`
                            : `Round ${r} · demo simulation · labelled AI competition`;
      if (r >= 9) {
        clearInterval(timer); timer = null;
        note.textContent = (ar ? 'النتيجة: ' : 'Final: ') +
          (a > b ? 'Scout-9' : 'Creator-X') + ` ${a}–${b}` +
          (ar ? ' · نتيجة محاكاة تجريبية، غير مسجلة في أي مكان.' : ' · simulated demo result, not recorded anywhere.');
      }
    }, reduced ? 60 : 450);
  });
})();
