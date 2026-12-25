/* The GamingHub.ae controller: loading, materials, studio light and input.
   Model units are centimetres. `stage.js` decides where the controller sits on the page. */
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/GLTFLoader.js';

export const CYAN = new THREE.Color('#2edbf9');
export const GOLD = new THREE.Color('#e6b84f');

/* Colourways the shell can wear. The page moves between them as it scrolls. */
export const TONES = {
  pearl:    { shell: '#d9dee6', back: '#cfd6df', centre: '#0a1a38', pad: '#0d2145', trim: '#0b1730', glow: 1.0, rough: 0.46, coat: 0.0 },
  midnight: { shell: '#0c2148', back: '#0a1c3e', centre: '#050d1f', pad: '#07142c', trim: '#050d1f', glow: 1.7, rough: 0.40, coat: 0.25 },
};

/* How far each part travels when the controller comes apart (cm), and what it belongs to. */
const PARTS = {
  wing_l:    { group: 'shell',  out: [-1.5, 0, 2.2] },
  wing_r:    { group: 'shell',  out: [1.5, 0, 2.2] },
  back:      { group: 'shell',  out: [0, 0, -6.2] },
  centre:    { group: 'frame',  out: [0, 0, 0.4] },
  touchpad:  { group: 'frame',  out: [0, 0.9, 4.2] },
  home:      { group: 'frame',  out: [0, 0, 2.6] },
  strip_l:   { group: 'light',  out: [-0.5, 0, 1.2] },
  strip_r:   { group: 'light',  out: [0.5, 0, 1.2] },
  bumper_l:  { group: 'trigger', out: [-0.9, 1.7, 0.2] },
  bumper_r:  { group: 'trigger', out: [0.9, 1.7, 0.2] },
  trigger_l: { group: 'trigger', out: [-0.9, 2.3, -2.0] },
  trigger_r: { group: 'trigger', out: [0.9, 2.3, -2.0] },
  stick_l:   { group: 'stick',  out: [0, -0.2, 5.0] },
  stick_r:   { group: 'stick',  out: [0, -0.2, 5.0] },
  pill_l:    { group: 'button', out: [-1.5, 0, 4.0] },
  pill_r:    { group: 'button', out: [1.5, 0, 4.0] },
};
for (const k of ['up', 'down', 'left', 'right']) PARTS['key_' + k] = { group: 'button', out: [-1.5, 0, 5.0] };
for (const k of ['north', 'south', 'west', 'east']) PARTS['btn_' + k] = { group: 'button', out: [1.5, 0, 5.0] };

const NOISE = /* glsl */`
  vec3 dgHash(vec3 p){ p = vec3(dot(p,vec3(127.1,311.7,74.7)),dot(p,vec3(269.5,183.3,246.1)),dot(p,vec3(113.5,271.9,124.6))); return -1.+2.*fract(sin(p)*43758.5453); }
  vec3 dgGrad(vec3 x){ // gradient of 3D noise
    vec3 i=floor(x), w=fract(x), u=w*w*w*(w*(w*6.-15.)+10.), du=30.*w*w*(w*(w-2.)+1.);
    vec3 ga=dgHash(i),gb=dgHash(i+vec3(1,0,0)),gc=dgHash(i+vec3(0,1,0)),gd=dgHash(i+vec3(1,1,0)),ge=dgHash(i+vec3(0,0,1)),gf=dgHash(i+vec3(1,0,1)),gg=dgHash(i+vec3(0,1,1)),gh=dgHash(i+vec3(1,1,1));
    float va=dot(ga,w),vb=dot(gb,w-vec3(1,0,0)),vc=dot(gc,w-vec3(0,1,0)),vd=dot(gd,w-vec3(1,1,0)),ve=dot(ge,w-vec3(0,0,1)),vf=dot(gf,w-vec3(1,0,1)),vg=dot(gg,w-vec3(0,1,1)),vh=dot(gh,w-vec3(1,1,1));
    return ga+u.x*(gb-ga)+u.y*(gc-ga)+u.z*(ge-ga)+u.x*u.y*(ga-gb-gc+gd)+u.y*u.z*(ga-gc-ge+gg)+u.z*u.x*(ga-gb-ge+gf)+(-ga+gb+gc-gd+ge-gf-gg+gh)*u.x*u.y*u.z
      +du*(vec3(vb,vc,ve)-va+u.yzx*vec3(va-vb-vc+vd,va-vc-ve+vg,va-vb-ve+vf)+u.zxy*vec3(va-vb-ve+vf,va-vb-vc+vd,va-vc-ve+vg)+u.yzx*u.zxy*(-va+vb+vc-vd+ve-vf-vg+vh));
  }`;

/* A physical material that also reads the baked occlusion and light spill, with a fine moulded grain. */
function plastic(opts, { grain = 0, freq = 15, extra = '', uniforms = {} } = {}) {
  const m = new THREE.MeshPhysicalMaterial(opts);
  m.userData.u = { uGlow: { value: 1 }, uLift: { value: 0 }, uGrain: { value: grain }, uFreq: { value: freq }, uCyan: { value: CYAN }, uGold: { value: GOLD }, ...uniforms };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, m.userData.u);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aBake; varying vec3 vBake; varying vec3 vObj;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBake = aBake; vObj = position;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vBake; varying vec3 vObj; uniform mat3 normalMatrix;
        uniform float uGlow, uLift, uGrain, uFreq; uniform vec3 uCyan, uGold; ${Object.keys(uniforms).map((k) => `uniform ${uniforms[k].type} ${k};`).join(' ')}
        ${grain ? NOISE : ''}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        ${grain ? `{ float px = length(fwidth(vObj)) * uFreq; float k = uGrain * (1. - smoothstep(.35, 1.1, px));
          if (k > .001) { vec3 g = dgGrad(vObj * uFreq) + .5 * dgGrad(vObj * uFreq * .43 + 7.); normal = normalize(normal - normalMatrix * g * k); } }` : ''}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        vec3 side = mix(uCyan, uGold, vBake.z);
        totalEmissiveRadiance += side * vBake.y * uGlow * .55 + diffuseColor.rgb * uLift;
        ${extra}`)
      .replace('#include <aomap_fragment>', `float ao = vBake.x;
        reflectedLight.indirectDiffuse *= ao; reflectedLight.directDiffuse *= mix(1., ao, .55);
        reflectedLight.indirectSpecular *= ao * ao; reflectedLight.directSpecular *= ao;`);
  };
  m.customProgramCacheKey = () => extra + grain;
  return m;
}

/* A photographer's studio: one overhead softbox, two strips in the logo's colours, dark walls. */
export function studio(renderer) {
  const s = new THREE.Scene();
  const room = new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: 'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: 'varying vec3 p; void main(){ float t = p.y*.5+.5; gl_FragColor = vec4(mix(vec3(.05,.07,.12), vec3(.42,.47,.56), smoothstep(.25,1.,t)), 1.); }',
  }));
  s.add(room);
  const box = (w, h, x, y, z, color, power) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
  };
  box(9, 5, -2, 9, 5, '#ffffff', 5.5);
  box(2.2, 10, -10, 2, 4, '#dff4ff', 5);
  box(1.6, 9, 10, 1, 3, '#fff0d2', 4.5);
  box(3, 9, -9, 0, -7, '#59dcff', 5);
  box(3, 9, 9, 0, -7, '#ffc861', 5);
  box(5, 2.4, 3, 1, 12, '#ffffff', 0.9);
  const g = new THREE.PMREMGenerator(renderer);
  const t = g.fromScene(s, 0.015).texture; g.dispose();
  return t;
}

/* The circuit board shown when the controller opens up: gold traces on navy, drawn, not a photo. */
function board(aniso) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512;
  const x = c.getContext('2d'); let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  x.fillStyle = '#071c40'; x.fillRect(0, 0, 1024, 512);
  x.strokeStyle = '#c99a3a'; x.fillStyle = '#e6b84f'; x.lineCap = 'round'; x.lineJoin = 'round';
  for (let i = 0; i < 120; i++) {
    let px = 512 + (rnd() - .5) * 190, py = 256 + (rnd() - .5) * 170; const dir = rnd() * 8 | 0; x.lineWidth = rnd() < .2 ? 4 : 2; x.globalAlpha = .55 + rnd() * .45;
    x.beginPath(); x.moveTo(px, py);
    for (let k = 0; k < 4; k++) { const a = (dir + (rnd() * 3 | 0) - 1) * Math.PI / 4, l = 30 + rnd() * 110; px += Math.cos(a) * l; py += Math.sin(a) * l * .7; x.lineTo(px, py); }
    x.stroke(); x.beginPath(); x.arc(px, py, 4.5, 0, 7); x.fill();
  }
  x.globalAlpha = 1; x.fillStyle = '#e6b84f';
  for (let i = 0; i < 26; i++) { x.fillRect(372 + i * 11, 60, 6, 20); x.fillRect(372 + i * 11, 432, 6, 20); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; return t;
}

function internals(aniso) {
  const g = new THREE.Group(), geoB = (w, h, d, r = .08) => {
    const s = new THREE.Shape(), a = w / 2 - r, b = h / 2 - r;
    s.moveTo(-a, -h / 2); s.lineTo(a, -h / 2); s.absarc(a, -b, r, -Math.PI / 2, 0); s.lineTo(w / 2, b); s.absarc(a, b, r, 0, Math.PI / 2); s.lineTo(-a, h / 2); s.absarc(-a, b, r, Math.PI / 2, Math.PI); s.lineTo(-w / 2, -b); s.absarc(-a, -b, r, Math.PI, Math.PI * 1.5);
    return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: .04, bevelThickness: .04, bevelSegments: 3, curveSegments: 8 });
  };
  const mat = (c, r, m = 0) => new THREE.MeshPhysicalMaterial({ color: c, roughness: r, metalness: m });
  // board: the outline follows the shell
  const o = [[-6.6, 2.5], [-3, 2.5], [-2.7, 2.15], [2.7, 2.15], [3, 2.5], [6.6, 2.5], [6.9, 1.6], [6.6, -.6], [5, -1.4], [3.2, -1.7], [-3.2, -1.7], [-5, -1.4], [-6.6, -.6], [-6.9, 1.6]];
  const sh = new THREE.Shape(o.map(([a, b]) => new THREE.Vector2(a, b)));
  for (const [hx, hy] of [[-6.1, 1.9], [6.1, 1.9], [-4.3, -1.1], [4.3, -1.1]]) { const h = new THREE.Path(); h.absarc(hx, hy, .14, 0, 7); sh.holes.push(h); }
  const bg = new THREE.ExtrudeGeometry(sh, { depth: .14, bevelEnabled: false }); const uv = bg.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 14 + .5, uv.getY(i) / 6 + .45);
  const pcb = new THREE.Mesh(bg, [new THREE.MeshPhysicalMaterial({ map: board(aniso), roughness: .38, metalness: .25, clearcoat: .5, clearcoatRoughness: .3 }), mat('#c99a3a', .4, .8)]);
  const core = new THREE.Group(); core.add(pcb);
  const chip = (w, h, x, y, d = .16) => { const m = new THREE.Mesh(geoB(w, h, d, .05), mat('#0a0f1a', .45)); m.position.set(x, y, .16); core.add(m); return m; };
  chip(1.5, 1.5, 0, .35, .2); chip(.7, .9, 1.55, .6); chip(.7, .5, -1.5, .75); chip(.9, .4, -1.45, -.35); chip(.45, .45, 1.6, -.5); chip(.5, .9, -4.6, 1.7); chip(.5, .9, 4.6, 1.7);
  for (const s of [-1, 1]) {
    const can = new THREE.Mesh(new THREE.CylinderGeometry(.95, .95, .5, 40), mat('#aab4c4', .28, 1)); can.rotation.x = Math.PI / 2; can.position.set(s * 2.55, -.72, .42); core.add(can);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(.34, .34, .62, 24), mat('#e6b84f', .25, 1)); cap.rotation.x = Math.PI / 2; cap.position.copy(can.position); core.add(cap);
  }
  // battery and rumble motors sit behind the board
  const power = new THREE.Group();
  const cell = new THREE.Mesh(geoB(3.6, 2.3, .55, .3), mat('#0b2350', .42)); cell.position.set(0, .3, -.3); power.add(cell);
  const band = new THREE.Mesh(geoB(3.64, .34, .57, .05), mat('#e6b84f', .3, 1)); band.position.set(0, 1.0, -.31); power.add(band);
  for (const s of [-1, 1]) {
    const mo = new THREE.Mesh(new THREE.CylinderGeometry(.72, .72, 1.5, 40), mat('#b9c2d0', .24, 1)); mo.rotation.z = Math.PI / 2; mo.position.set(s * 5.9, -2.4, -.7); mo.rotation.y = s * .3; power.add(mo);
    const w = new THREE.Mesh(new THREE.CylinderGeometry(.98, .98, .5, 40, 1, false, 0, Math.PI), mat('#e6b84f', .26, 1)); w.rotation.z = Math.PI / 2; w.position.set(s * 4.9, -2.4, -.7); power.add(w);
  }
  g.add(core, power); core.position.z = -.4; power.position.z = -.9; g.visible = false;
  g.traverse((m) => { if (m.isMesh) m.castShadow = m.receiveShadow = true; });
  return { group: g, core, power };
}

export async function loadPad(renderer, { base, onProgress }) {
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const [gltf, mark] = await Promise.all([
    new GLTFLoader().loadAsync(base + 'models/controller.glb', (e) => onProgress?.(e.loaded, e.total)),
    new THREE.TextureLoader().loadAsync(base + 'img/mark-mask.png'),
  ]);
  mark.anisotropy = aniso; mark.colorSpace = THREE.SRGBColorSpace;

  const tone = { ...TONES.pearl };
  const M = {
    shell: plastic({ color: tone.shell, roughness: .46, envMapIntensity: .95, clearcoatRoughness: .35 }, { grain: .085, freq: 19 }),
    back: plastic({ color: tone.back, roughness: .5 }, { grain: .085, freq: 19 }),
    centre: plastic({ color: tone.centre, roughness: .5 }, { grain: .10, freq: 18 }),
    trim: plastic({ color: tone.trim, roughness: .3, clearcoat: .5, clearcoatRoughness: .2 }),
    home: plastic({ color: '#e6b84f', roughness: .28, metalness: 1 }),
    stick: plastic({ color: '#0b1226', roughness: .62 }, { grain: .10, freq: 26 }),
    button: plastic({ color: '#e9b64a', roughness: .2, metalness: 1, clearcoat: 1, clearcoatRoughness: .08, envMapIntensity: 1.25 }),
    touchpad: plastic({ color: tone.pad, roughness: .34, clearcoat: .55, clearcoatRoughness: .25 }, {
      grain: .05, freq: 22,
      uniforms: { uMark: { value: mark, type: 'sampler2D' }, uMarkOn: { value: 1, type: 'float' } },
      extra: `{ vec2 q = (vObj.xy - vec2(0., 2.08)) / vec2(1.62, 2.02) + .5; if (q.x > 0. && q.x < 1. && q.y > 0. && q.y < 1. && vObj.z > .5) { vec4 t = texture2D(uMark, q); totalEmissiveRadiance += t.rgb * t.a * uMarkOn; diffuseColor.rgb *= 1. - t.a; } }`,
    }),
    cyan: new THREE.MeshBasicMaterial({ color: CYAN.clone().multiplyScalar(1.6), toneMapped: false }),
    gold: new THREE.MeshBasicMaterial({ color: GOLD.clone().multiplyScalar(1.5), toneMapped: false }),
  };
  const keyMat = (dx, dy) => plastic({ color: '#18bfe6', roughness: .26, clearcoat: .8, clearcoatRoughness: .12 }, {
    uniforms: { uDir: { value: new THREE.Vector2(dx, dy), type: 'vec2' } },
    extra: `{ float u = dot(vObj.xy, uDir) - .93, v = abs(dot(vObj.xy, vec2(-uDir.y, uDir.x)));
      float d = max(-u - .13, (v * .82 + u * .57) - .13), w = fwidth(d); float k = (1. - smoothstep(-w, w, d)) * step(-.05, vObj.z);
      totalEmissiveRadiance = mix(totalEmissiveRadiance + uCyan * .10, vec3(0.), k); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.004,.02,.06), k); }`,
  });
  const KEYDIR = { key_up: [0, 1], key_down: [0, -1], key_left: [-1, 0], key_right: [1, 0] };

  const model = new THREE.Group(), parts = {}; gltf.scene.updateMatrixWorld(true);
  const v = new THREE.Vector3();
  for (const name of Object.keys(PARTS)) {
    const node = gltf.scene.getObjectByName(name), src = node.children[0], g = src.geometry, P = g.attributes.position, B = g.attributes._bake;
    const pos = new Float32Array(P.count * 3), bake = new Uint8Array(P.count * 4);
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(src.matrix); v.toArray(pos, i * 3);
      v.applyMatrix4(node.matrixWorld);
      bake[i * 4] = B.getX(i) * 255; bake[i * 4 + 1] = B.getY(i) * 255; bake[i * 4 + 2] = v.x > 0 ? 255 : 0;
    }
    const geo = new THREE.BufferGeometry(); geo.setIndex(g.index); geo.setAttribute('normal', g.attributes.normal);
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('aBake', new THREE.BufferAttribute(bake, 4, true));
    const mat = KEYDIR[name] ? keyMat(...KEYDIR[name]) : M[src.material.name];
    const mesh = new THREE.Mesh(geo, mat); mesh.castShadow = !mat.isMeshBasicMaterial; mesh.receiveShadow = !mat.isMeshBasicMaterial;
    const pivot = new THREE.Group(); pivot.position.copy(node.position); pivot.quaternion.copy(node.quaternion); pivot.add(mesh); model.add(pivot);
    parts[name] = { pivot, mesh, home: node.position.clone(), out: new THREE.Vector3(...PARTS[name].out), group: PARTS[name].group, press: 0 };
    g.dispose();
  }
  // speaker holes
  const holes = new THREE.InstancedMesh(new THREE.CircleGeometry(.052, 14), new THREE.MeshBasicMaterial({ color: '#01040b' }), 11), mm = new THREE.Matrix4();
  for (let i = 0; i < 11; i++) { const row = i < 6 ? 0 : 1; mm.setPosition((row ? i - 8 : i - 2.5) * .21, .36 - row * .19, 1.187); holes.setMatrixAt(i, mm); }
  parts.centre.pivot.add(holes);
  const inside = internals(aniso); model.add(inside.group);
  model.position.y = 1.1; // centre the silhouette on the origin
  const root = new THREE.Group(); root.add(model);

  /* ---- live state ---- */
  const st = { explode: 0, focus: null, lift: {} };
  const now = { shell: new THREE.Color(tone.shell), back: new THREE.Color(tone.back), centre: new THREE.Color(tone.centre), pad: new THREE.Color(tone.pad), trim: new THREE.Color(tone.trim) };
  const a = new THREE.Color(), b = new THREE.Color();
  function setTone(from, to, t) {
    const A = TONES[from], B = TONES[to], mix = (k) => A[k] + (B[k] - A[k]) * t, col = (m, k) => m.color.lerpColors(a.set(A[k]), b.set(B[k]), t);
    col(M.shell, 'shell'); col(M.back, 'back'); col(M.centre, 'centre'); col(M.touchpad, 'pad'); col(M.trim, 'trim');
    M.shell.roughness = mix('rough'); M.shell.clearcoat = M.back.clearcoat = mix('coat');
    for (const k of ['shell', 'back', 'centre', 'touchpad', 'trim', 'stick']) M[k].userData.u.uGlow.value = mix('glow');
  }
  const input = { lx: 0, ly: 0, rx: 0, ry: 0, l2: 0, r2: 0, down: new Set() };
  const smooth = { lx: 0, ly: 0, rx: 0, ry: 0, l2: 0, r2: 0 };
  const LAYER = { core: new THREE.Vector3(0, 0, -2.3), power: new THREE.Vector3(0, 0, -4.2) }, RISE = { core: new THREE.Vector3(0, 6.4, 1.4), power: new THREE.Vector3(0, 6.6, .4) };
  const GROUPOF = { board: inside.core, power: inside.power };
  function update(dt) {
    const k = 1 - Math.exp(-dt * 14);
    for (const n in smooth) smooth[n] += (input[n] - smooth[n]) * k;
    for (const n in parts) {
      const p = parts[n]; p.press += ((input.down.has(n) ? 1 : 0) - p.press) * (1 - Math.exp(-dt * 26));
      p.pivot.position.copy(p.home).addScaledVector(p.out, st.explode);
      const L = st.lift[p.group] ?? 0; if (L) p.pivot.position.addScaledVector(p.out, L * .3 * st.explode);
      p.mesh.position.z = p.group === 'button' ? -p.press * .2 : n === 'touchpad' ? -p.press * .03 : 0;
    }
    parts.stick_l.mesh.rotation.set(-smooth.ly * .36, smooth.lx * .36, 0); parts.stick_r.mesh.rotation.set(-smooth.ry * .36, smooth.rx * .36, 0);
    parts.trigger_l.mesh.rotation.x = smooth.l2 * .12; parts.trigger_r.mesh.rotation.x = smooth.r2 * .12;
    for (const s of 'lr') parts['bumper_' + s].mesh.position.z = -parts['bumper_' + s].press * .06;
    inside.group.visible = st.explode > .02;
    inside.core.position.set(0, 0, -.4).addScaledVector(LAYER.core, st.explode).addScaledVector(RISE.core, (st.lift.board ?? 0) * st.explode); inside.power.position.set(0, 0, -.9).addScaledVector(LAYER.power, st.explode).addScaledVector(RISE.power, (st.lift.power ?? 0) * st.explode);
  }
  return { root, model, parts, inside, materials: M, state: st, input, setTone, update, groups: GROUPOF };
}

/* A connected gamepad drives the model one to one (standard mapping). */
const BTN = ['btn_south', 'btn_east', 'btn_west', 'btn_north', 'bumper_l', 'bumper_r', null, null, 'pill_l', 'pill_r', 'stick_l', 'stick_r', 'key_up', 'key_down', 'key_left', 'key_right', 'home', 'touchpad'];
export function readGamepad(input) {
  let gp = null; try { gp = [...(navigator.getGamepads?.() ?? [])].find((g) => g && g.connected); } catch { return false; }
  if (!gp) return false;
  const dz = (n) => (Math.abs(n) < .08 ? 0 : n);
  input.lx = dz(gp.axes[0] ?? 0); input.ly = -dz(gp.axes[1] ?? 0); input.rx = dz(gp.axes[2] ?? 0); input.ry = -dz(gp.axes[3] ?? 0);
  input.l2 = gp.buttons[6]?.value ?? 0; input.r2 = gp.buttons[7]?.value ?? 0;
  input.down.clear(); gp.buttons.forEach((b, i) => { if (b.pressed && BTN[i]) input.down.add(BTN[i]); });
  return true;
}
