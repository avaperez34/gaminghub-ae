/* Puts the 3D controller on the page.

   Any element with data-pad="<pose>" is a slot: the controller sits inside that box, sized to
   its width, and travels from slot to slot as the page scrolls. Change the layout in CSS and
   the controller follows. Poses are listed below. */
import * as THREE from 'three';
import { loadPad, studio, readGamepad } from './pad.js';
import { skyline } from './skyline.js';

const POSES = {
  hero:      { r: [-0.30, -0.26, 0.15], tone: 'pearl' },
  intro:     { r: [-0.16, 0.42, -0.10], tone: 'midnight' },
  offer:     { r: [0.46, -0.72, 0.10], tone: 'midnight', open: true },
  split:     { r: [-0.10, 0.0, 0.0], tone: 'pearl' },
  closing:   { r: [-0.46, -0.34, 0.24], tone: 'midnight' },
  about:     { r: [-0.62, 0.62, -0.16], tone: 'pearl' },
  community: { r: [0.10, -0.46, 0.12], tone: 'pearl' },
  partners:  { r: [0.40, 0.62, -0.10], tone: 'midnight', apart: 0.42 },
  contact:   { r: [-0.34, 0.50, -0.20], tone: 'pearl' },
};
/* The offer section turns the open controller to face each part it talks about. */
const VIEWS = [
  { r: [0.42, -0.74, 0.10], group: 'shell', at: 'wing_l' },
  { r: [0.34, -0.30, 0.08], group: 'button', at: 'key_left' },
  { r: [0.10, -0.62, 0.10], group: 'stick', at: 'stick_l' },
  { r: [0.36, 0.40, -0.06], group: 'board', at: 'board' },
  { r: [0.30, 0.82, -0.10], group: 'power', at: 'power' },
];
const PAD_WIDTH = 17.4, FOV = 24, DIST = 46;

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;

export async function startStage({ canvas, base, onReady, onProgress }) {
  let slots = [...document.querySelectorAll('[data-pad]')]; const every = slots;
  if (!slots.length) return null;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.autoClear = false;

  const scene = new THREE.Scene(); scene.environment = studio(renderer); scene.environmentIntensity = 0.62;
  const cam = new THREE.PerspectiveCamera(FOV, 1, 4, 160); cam.position.z = DIST;
  const key = new THREE.DirectionalLight('#ffffff', 2.0); key.castShadow = true; key.shadow.mapSize.setScalar(innerWidth < 961 ? 1024 : 2048);
  Object.assign(key.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 70 }); key.shadow.normalBias = .03; key.shadow.bias = -.0004; key.shadow.radius = 4;
  const rimC = new THREE.DirectionalLight('#46d8ff', 1.5), rimG = new THREE.DirectionalLight('#ffc55a', 1.5);
  scene.add(key, key.target, rimC, rimC.target, rimG, rimG.target);

  const heroEl = document.querySelector('[data-skyline]'), sky = heroEl ? skyline() : null;
  const skyCam = new THREE.PerspectiveCamera(30, 1, 1, 400);

  const pad = await loadPad(renderer, { base, onProgress });
  scene.add(pad.root);

  /* soft contact shadow for the light sections */
  const sc = document.createElement('canvas'); sc.width = sc.height = 128; const sx = sc.getContext('2d'), gr = sx.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(2,16,42,.55)'); gr.addColorStop(.45, 'rgba(2,16,42,.2)'); gr.addColorStop(1, 'rgba(2,16,42,0)'); sx.fillStyle = gr; sx.fillRect(0, 0, 128, 128);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false, toneMapped: false })); scene.add(shadow);

  /* ---- size ---- */
  let W = 0, H = 0, dpr = Math.min(devicePixelRatio || 1, 1.75);
  function size() {
    slots = every.filter((s) => s.offsetWidth); // a slot hidden by CSS is skipped
    W = canvas.clientWidth; H = canvas.clientHeight; renderer.setPixelRatio(dpr); renderer.setSize(W, H, false);
    cam.aspect = W / H; cam.updateProjectionMatrix();
  }
  size(); addEventListener('resize', size);

  /* ---- input ---- */
  const ptr = { x: 0, y: 0, tx: 0, ty: 0, live: false }, still = () => reduce.matches;
  addEventListener('pointermove', (e) => { ptr.tx = e.clientX / innerWidth * 2 - 1; ptr.ty = -(e.clientY / innerHeight * 2 - 1); ptr.live = true; }, { passive: true });
  for (const ev of ['pointerup', 'pointercancel']) addEventListener(ev, (e) => { if (e.pointerType === 'touch') { ptr.tx = ptr.ty = 0; ptr.live = false; } });
  document.documentElement.addEventListener('pointerleave', () => { ptr.tx = ptr.ty = 0; ptr.live = false; });
  const ray = new THREE.Raycaster(), v2 = new THREE.Vector2(), byMesh = new Map(Object.entries(pad.parts).map(([n, p]) => [p.mesh, n])), meshes = [...byMesh.keys()], held = new Set();
  addEventListener('pointerdown', (e) => {
    if (e.target.closest('a,button,input,select,textarea,label,dialog')) return;
    v2.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight * 2 - 1)); ray.setFromCamera(v2, cam);
    const hit = ray.intersectObjects(meshes, false)[0]; if (!hit) return;
    const n = byMesh.get(hit.object); held.add(n); setTimeout(() => held.delete(n), 190);
  });
  let plugged = false;
  const announce = () => dispatchEvent(new CustomEvent('pad:gamepad', { detail: plugged }));
  addEventListener('gamepadconnected', () => { plugged = true; announce(); });
  addEventListener('gamepaddisconnected', () => { plugged = false; pad.input.down.clear(); Object.assign(pad.input, { lx: 0, ly: 0, rx: 0, ry: 0, l2: 0, r2: 0 }); announce(); });

  /* ---- offer section ---- */
  const track = document.querySelector('[data-track]'), steps = track ? [...track.querySelectorAll('[data-step]')] : [], line = track?.querySelector('[data-line]');
  let active = -1; const viewR = new THREE.Vector3(...VIEWS[0].r), tmp = new THREE.Vector3(), lifts = {};
  function setActive(i) { if (i === active) return; active = i; steps.forEach((s, k) => { s.toggleAttribute('data-on', k === i); s.querySelector('button')?.setAttribute('aria-expanded', k === i); }); }
  steps.forEach((s, i) => s.querySelector('button')?.addEventListener('click', () => {
    const r = track.getBoundingClientRect(), len = r.height - innerHeight; scrollTo({ top: scrollY + r.top + len * ((i + .5) / steps.length * .9 + .05), behavior: still() ? 'auto' : 'smooth' });
  }));

  /* ---- frame ---- */
  const rot = new THREE.Vector3(...(POSES[slots[0].dataset.pad] ?? POSES.hero).r), want = new THREE.Vector3(), pos = { x: 0, y: 0, s: 1 };
  let last = performance.now(), slow = 0, n = 0, blank = false, first = true, open = 0, t0 = last, seat = 0, arrive = 0;
  const P = (s) => POSES[s.dataset.pad] ?? POSES.hero;

  function frame(now) {
    requestAnimationFrame(frame);
    if (document.hidden) { last = now; return; }
    const raw = (now - last) / 1000, dt = Math.min(raw, .05); last = now;
    /* drop resolution, never smoothness, on slower machines */
    if (raw < .2 && now - t0 > 2000) { slow += raw; if (++n === 50) { const avg = slow / n; if (avg > .024 && dpr > .8) { dpr = Math.max(.8, dpr * .82); size(); } n = 0; slow = 0; } }

    const R = slots.map((s) => s.getBoundingClientRect()), mid = H / 2;
    let i = 0; while (i < slots.length - 1 && R[i + 1].top + R[i + 1].height / 2 <= mid) i++;
    const j = Math.min(i + 1, slots.length - 1), ci = R[i].top + R[i].height / 2, cj = R[j].top + R[j].height / 2;
    const raw01 = i === j ? 0 : clamp((mid - ci) / Math.max(cj - ci, 1));
    /* neighbours: glide across. Far apart: leave with one section, arrive with the next, so it never crosses text */
    const t = i === j ? 0 : cj - ci > H * (W < 961 ? .75 : 1.7) ? (R[i].bottom < -R[i].height * .1 ? 1 : 0) : still() ? (raw01 > .5 ? 1 : 0) : smooth(.16, .84, raw01), A = P(slots[i]), B = P(slots[j]);
    const bx = (r) => r.left + r.width / 2, x = mix(bx(R[i]), bx(R[j]), t), y = mix(ci, cj, t), w = mix(R[i].width, R[j].width, t);

    const at = t === 1 ? j : i; if (at !== seat) { if (Math.abs(raw01 - t) > .02 && !still()) arrive = at > seat ? 1 : -1; seat = at; } arrive *= Math.exp(-dt * 6);
    const upx = 2 * DIST * Math.tan(FOV * Math.PI / 360) / H, onPage = y > -w * .8 && y < H + w * .8;
    const heroR = sky ? heroEl.getBoundingClientRect() : null, skyOn = heroR && heroR.bottom > 0 && heroR.top < H;
    if (!onPage && !skyOn) { if (!blank) { renderer.setScissorTest(false); renderer.setViewport(0, 0, W, H); renderer.clear(); blank = true; } return; }
    blank = false;

    const ease = 1 - Math.exp(-dt * (still() ? 60 : 5)); if (still()) { ptr.tx = ptr.ty = 0; }
    ptr.x += (ptr.tx - ptr.x) * ease; ptr.y += (ptr.ty - ptr.y) * ease;
    const el = (now - t0) / 1000, drift = still() ? 0 : 1, idle = ptr.live ? .35 : 1;

    /* opening and closing */
    let target = mix(A.apart ?? 0, B.apart ?? 0, t);
    if (track) {
      const r = track.getBoundingClientRect(), p = clamp(-r.top / Math.max(1, r.height - H)), near = r.top < H * .35 && r.bottom > H * .5;
      if (near) { target = smooth(0, .07, p) * (1 - smooth(.95, 1, p)); setActive(clamp(Math.floor((p - .05) / .9 * steps.length), 0, steps.length - 1)); } else if (r.top > 0) setActive(0);
      const V = VIEWS[Math.max(active, 0)]; viewR.lerp(tmp.set(...V.r), 1 - Math.exp(-dt * 4));
      for (const g of ['shell', 'button', 'stick', 'board', 'power']) { lifts[g] = mix(lifts[g] ?? 0, near && V.group === g ? 1 : 0, 1 - Math.exp(-dt * 6)); }
      Object.assign(pad.state.lift, lifts);
    }
    open += (target - open) * (still() ? 1 : 1 - Math.exp(-dt * 7)); pad.state.explode = open;

    const ra = A.open ? viewR : tmp.set(...A.r), a0 = ra.x, a1 = ra.y, a2 = ra.z, rb = B.open ? viewR : want.set(...B.r);
    want.set(mix(a0, rb.x, t), mix(a1, rb.y, t) + Math.sin(t * Math.PI) * .55, mix(a2, rb.z, t));
    const reach = 1 - open * .45;
    want.x += -ptr.y * .30 * reach + Math.sin(el * .8) * .025 * drift * idle; want.y += ptr.x * .42 * reach + Math.sin(el * .55) * .05 * drift * idle; want.z += -ptr.x * .05 + Math.sin(el * .7 + 1) * .012 * drift;
    first ? rot.copy(want) : rot.lerp(want, still() ? 1 : 1 - Math.exp(-dt * 9)); first = false;

    pos.x = (x - W / 2) * upx; pos.y = (H / 2 - y - arrive * H * .3) * upx + Math.sin(el * .9) * .12 * drift; pos.s = w * upx / PAD_WIDTH * (1 - open * .25);
    pad.root.position.set(pos.x, pos.y, 0); pad.root.scale.setScalar(pos.s); pad.root.rotation.set(rot.x, rot.y, rot.z);
    pad.setTone(A.tone, B.tone, t);

    const s = pos.s; key.position.set(pos.x - 8 * s, pos.y + 15 * s, 17 * s); key.target.position.copy(pad.root.position); Object.assign(key.shadow.camera, { left: -13 * s, right: 13 * s, top: 13 * s, bottom: -13 * s, far: 60 * s }); key.shadow.camera.updateProjectionMatrix();
    rimC.position.set(pos.x - 14, pos.y + 3, -9); rimC.target.position.copy(pad.root.position); rimG.position.set(pos.x + 14, pos.y + 3, -9); rimG.target.position.copy(pad.root.position);

    plugged = readGamepad(pad.input);
    if (!plugged) { pad.input.lx = pad.input.rx = ptr.x * .9; pad.input.ly = pad.input.ry = ptr.y * .9; pad.input.down.clear(); }
    held.forEach((h) => pad.input.down.add(h)); pad.update(dt);

    const day = mix(slots[i].dataset.ground === 'day' ? 1 : 0, slots[j].dataset.ground === 'day' ? 1 : 0, t);
    shadow.visible = day > .02; shadow.material.opacity = day * .6 * (1 - open * .5); shadow.position.set(pos.x, pos.y - 7.4 * s, -5); shadow.scale.set(17 * s, 2.2 * s, 1);

    renderer.setScissorTest(false); renderer.setViewport(0, 0, W, H); renderer.clear();
    if (skyOn) {
      const top = H - heroR.bottom, h = heroR.height; renderer.setViewport(0, top, W, h); renderer.setScissor(0, Math.max(0, top), W, Math.min(H, heroR.bottom)); renderer.setScissorTest(true);
      skyCam.aspect = W / h; skyCam.position.set(ptr.x * 1.7, 1.5 + ptr.y * .7, 34); skyCam.lookAt(ptr.x * .3, 6.2, -60); skyCam.updateProjectionMatrix();
      const dx = bx(R[0]) - W / 2; skyCam.setViewOffset(W, h, -dx, 0, W, h); sky.sky.material.uniforms.uX.value = .5 + dx / W; sky.tower.group.rotation.y = .32 + ptr.x * .10; W < 961 ? sky.tower.group.scale.set(.5, .25, .5) : sky.tower.group.scale.set(.86, .56, .86);
      renderer.toneMapping = THREE.NoToneMapping; renderer.render(sky.scene, skyCam); renderer.toneMapping = THREE.NeutralToneMapping; renderer.setScissorTest(false); renderer.setViewport(0, 0, W, H); renderer.clearDepth();
    }
    if (onPage) renderer.render(scene, cam);

    if (line) {
      const show = open > .55 && active >= 0 && innerWidth > 960; line.style.opacity = show ? 1 : 0;
      if (show) {
        const V = VIEWS[active], obj = pad.groups[V.at] ?? pad.parts[V.at].pivot; obj.getWorldPosition(tmp).project(cam);
        const px = (tmp.x + 1) / 2 * W, py = (1 - tmp.y) / 2 * H, b = steps[active].querySelector('button').getBoundingClientRect(), o = line.ownerSVGElement.getBoundingClientRect(), ax = b.right - o.left + 18, ay = b.top + b.height / 2 - o.top;
        const ex = px - o.left, ey = py - o.top; line.querySelectorAll('path').forEach((e) => e.setAttribute('d', `M${ax} ${ay}H${Math.min(ax + 60, ex - 20)}L${ex} ${ey}`)); line.querySelector('circle').setAttribute('cx', ex); line.querySelector('circle').setAttribute('cy', ey);
      }
    }
  }
  renderer.compile(scene, cam); requestAnimationFrame((t) => { last = t; frame(t); requestAnimationFrame(() => onReady?.()); });
  return { renderer, pad };
}
