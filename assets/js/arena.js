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

  // Passport demo (client-side only; nothing is sent or stored).
  $('#arena-activate')?.addEventListener('click', () => {
    const t = $('#arena-tag').value.trim() || 'Player';
    const c = $('#arena-city').value, g = $('#arena-game').value, l = $('#arena-lang').value;
    $('#arena-out').textContent = ar
      ? `✅ تم إنشاء جواز اللاعب الموثّق لـ ${t} (${c} · ${g} · ${l})\n🛰️ وكيل الكشّاف: وجد تصفيات مؤهلة لدبي وفريقين متوافقين.\n🎯 وكيل المدرب: خطة ١٤ يومًا + إحاطة بالميتا.\n🎬 وكيل المحتوى: قصّ أفضل مباراة ودبلجها إلى العربية والإنجليزية.\n🤝 مطابقة الرعاة: عرض واحد مُعلَّم كإعلان — الترتيب لا يُمسّ.\n🧳 وكيل المدير: قائمة رحلة دبي جاهزة من سجلات موثّقة.\n⚔️ الحلبة: وكيلك مؤهل لعرض الذكاء الاصطناعي هذا الأسبوع.`
      : `✅ Verified Player Passport created for ${t} (${c} · ${g} · ${l})\n🛰️ Scout Agent: found a Dubai-bound qualifier + 2 compatible squads. Trial invite sent.\n🎯 Coach Agent: 14-day plan issued — drills, 3 scrims/week, meta briefing in ${l}.\n🎬 Creator Agent: clipped your best match, dubbed ${l} → Arabic + English.\n🤝 Sponsor Match: 1 labelled brand brief. (Sponsored — ranking untouched.)\n🧳 Manager Agent: Dubai trip checklist ready, from verified records.\n⚔️ Arena: your drafted agent is eligible for this week's sanctioned AI-vs-AI showcase.`;
  });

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
      note.textContent = ar ? `الجولة ${r} · سجل النزاهة: نظيف · منافسة ذكاء اصطناعي مُعلَّمة`
                            : `Round ${r} · integrity log: clean · labelled AI competition`;
      if (r >= 9) {
        clearInterval(timer); timer = null;
        note.textContent = (ar ? 'النتيجة: ' : 'Final: ') +
          (a > b ? 'Scout-9' : 'Creator-X') + ` ${a}–${b}` +
          (ar ? ' · سُجّلت في سجلات الوكلاء.' : ' · written to agent records.');
      }
    }, reduced ? 60 : 450);
  });
})();
