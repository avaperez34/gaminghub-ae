/* Partner brief builder — local preview + copy only. Submissions paused (spam); nothing is sent. */
(() => {
  const form = document.querySelector('[data-brief]');
  if (!form) return;
  const ar = document.documentElement.lang === 'ar';
  const preview = document.querySelector('#brief-preview');
  const labels = ar
    ? { org:'المنظمة', type:'النوع', city:'المدينة/الدولة', objective:'الهدف', audience:'الجمهور', deliverables:'المخرجات المطلوبة', timeline:'الإطار الزمني', message:'الرسالة',
        head:'موجز شريك — GamingHub.ae', foot:'المحتوى المدعوم مُعلَّم دائمًا. الترتيب لا يُباع. لا ترويج للقمار أو الألعاب بمال حقيقي.', copied:'تم نسخ ملخص الموجز.' }
    : { org:'Organisation', type:'Type', city:'City / country', objective:'Objective', audience:'Audience', deliverables:'Deliverables wished', timeline:'Timeline', message:'Message',
        head:'Partner brief — GamingHub.ae', foot:'Sponsored content is always labelled. Rankings are never for sale. No gambling or real-money gaming promotion.', copied:'Brief summary copied.' };
  const build = () => {
    const d = { get: (k) => form.querySelector('[name="'+k+'"]')?.value || '', getAll: (k) => [...form.querySelectorAll('[name="'+k+'"]:checked')].map(e=>e.value) };
    const lines = [labels.head];
    ['org','type','city','objective','audience','timeline','message'].forEach(k => {
      const v = (d.get(k) || '').toString().trim();
      if (v) lines.push(labels[k] + ': ' + v);
    });
    const del = d.getAll('deliverables').map(String).filter(Boolean);
    if (del.length) lines.push(labels.deliverables + ': ' + del.join(', '));
    lines.push(labels.foot);
    return lines.join('\n');
  };
  const render = () => { if (preview) preview.textContent = build(); };
  form.addEventListener('input', render);
  form.addEventListener('change', render);
  render();
  document.querySelector('#brief-copy')?.addEventListener('click', async (e) => {
    try { await navigator.clipboard.writeText(build()); e.target.textContent = labels.copied; }
    catch { render(); }
  });
})();
