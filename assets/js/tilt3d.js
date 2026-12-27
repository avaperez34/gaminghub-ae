/* GamingHub lightweight CSS-3D tilt — replaces the old Three.js stack
   (~3.5MB: vendor + GLB model) that deploy speed.py strips out.
   Budget: this file <3KB raw, zero deps, deferred. Transform/opacity only,
   rAF-throttled, pauses off-screen/hidden, respects prefers-reduced-motion.
   Pointer tilt everywhere; deviceorientation only after explicit tap
   (iOS permission model) via [data-tilt-motion] button. Android-light. */
(() => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const scenes = document.querySelectorAll('[data-tilt]');
  if (!scenes.length) return;
  scenes.forEach(scene => {
    const card = scene.querySelector('.tilt-card') || scene;
    let raf = 0, tx = 0, ty = 0, visible = true;
    const apply = () => { raf = 0;
      card.style.transform = `rotateX(${ty.toFixed(2)}deg) rotateY(${tx.toFixed(2)}deg)`;
      scene.style.setProperty('--gx', (50 + tx * 4) + '%');
      scene.style.setProperty('--gy', (50 - ty * 4) + '%'); };
    const queue = (x, y) => { tx = Math.max(-10, Math.min(10, x));
      ty = Math.max(-8, Math.min(8, y)); if (!raf && visible && !document.hidden)
      raf = requestAnimationFrame(apply); };
    scene.addEventListener('pointermove', e => {
      const r = scene.getBoundingClientRect();
      queue(((e.clientX - r.left) / r.width - .5) * 20,
            -((e.clientY - r.top) / r.height - .5) * 16); }, { passive: true });
    scene.addEventListener('pointerleave', () => queue(0, 0), { passive: true });
    new IntersectionObserver(es => es.forEach(e => {
      visible = e.isIntersecting;
      scene.classList.toggle('is-paused', !visible); })).observe(scene);
    document.addEventListener('visibilitychange', () =>
      scene.classList.toggle('is-paused', document.hidden || !visible));
    // Optional gyro: only after user taps the motion button (permission-safe).
    const btn = scene.querySelector('[data-tilt-motion]');
    if (btn && 'DeviceOrientationEvent' in window) {
      btn.hidden = false;
      btn.addEventListener('click', async () => {
        try { if (typeof DeviceOrientationEvent.requestPermission === 'function' &&
              await DeviceOrientationEvent.requestPermission() !== 'granted') return; }
        catch { return; }
        btn.hidden = true;
        addEventListener('deviceorientation', e => {
          if (e.gamma == null || e.beta == null) return;
          queue(e.gamma / 3, (e.beta - 45) / 4); }, { passive: true });
      });
    }
  });
})();
