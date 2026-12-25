/* The hero's backdrop: dusk over the dunes, the city in haze, and the tower from the logo
   standing directly behind the controller. Everything is generated, no image files. */
import * as THREE from 'three';
import { CYAN, GOLD } from './pad.js';

const NAVY = new THREE.Color('#02102a');

function seeded(s) { return () => (s = (s * 16807) % 2147483647) / 2147483647; }

/* A three-winged tower that steps back in a spiral as it climbs. */
function tower() {
  const pos = [], nor = [], tint = [], uv = [], idx = [];
  const H = 60, tiers = 27, wing = [0, 1, 2].map((i) => Math.PI / 2 + i * Math.PI * 2 / 3), len = [6.0, 6.0, 6.0], base = [0, 0, 0], W = 1.55;
  const slab = (ang, L, y0, y1) => { // one wing segment with a rounded nose
    const P = [], n = 7; P.push([0, -W]); for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 + Math.PI * i / n; P.push([L - W + Math.cos(a) * W, Math.sin(a) * W]); } P.push([0, W]);
    const c = Math.cos(ang), s = Math.sin(ang), Q = P.map(([x, z]) => [x * c - z * s, x * s + z * c]);
    let run = 0;
    for (let i = 0; i < Q.length - 1; i++) {
      const [ax, az] = Q[i], [bx, bz] = Q[i + 1], l = Math.hypot(bx - ax, bz - az), nx = (bz - az) / l, nz = -(bx - ax) / l, k = pos.length / 3;
      pos.push(ax, y0, az, bx, y0, bz, bx, y1, bz, ax, y1, az); for (let j = 0; j < 4; j++) nor.push(nx, 0, nz), tint.push(0);
      uv.push(run, y0, run + l, y0, run + l, y1, run, y1); run += l; idx.push(k, k + 2, k + 1, k, k + 3, k + 2);
    }
    const k = pos.length / 3; for (const [x, z] of Q) { pos.push(x, y1, z); nor.push(0, 1, 0); uv.push(0, y1); tint.push(1); }
    for (let i = 1; i < Q.length - 1; i++) idx.push(k, k + i + 1, k + i);
  };
  for (let t = 0; t < tiers; t++) {
    const w = t % 3, y = H * .74 * Math.pow((t + 1.4) / tiers, .92);
    slab(wing[w], len[w], base[w], y); base[w] = y; len[w] = Math.max(1.55, len[w] - .56);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aTop', new THREE.Float32BufferAttribute(tint, 1)); g.setIndex(idx);
  const u = { uCyan: { value: CYAN }, uGold: { value: GOLD }, uNavy: { value: NAVY }, uTime: { value: 0 } };
  const m = new THREE.ShaderMaterial({
    uniforms: u, side: THREE.DoubleSide,
    vertexShader: 'attribute float aTop; varying vec3 n, w, v; varying vec2 t; varying float top; void main(){ n = normalize(mat3(modelMatrix)*normal); w = (modelMatrix*vec4(position,1.)).xyz; t = uv; top = aTop; vec4 e = viewMatrix*vec4(w,1.); v = normalize(cameraPosition-w); gl_Position = projectionMatrix*e; }',
    fragmentShader: /* glsl */`
      varying vec3 n, w, v; varying vec2 t; varying float top; uniform vec3 uCyan, uGold, uNavy; uniform float uTime;
      float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
      void main(){
        vec3 N = normalize(n); float left = max(dot(N, normalize(vec3(-.9,.1,.42))), 0.), right = max(dot(N, normalize(vec3(.95,.1,.22))), 0.);
        float y = t.y, up = smoothstep(0., 44., y);
        vec3 c = mix(uNavy * 1.6, vec3(.03,.09,.2), up);
        c += pow(left, 1.8) * vec3(.42,.68,.88) * (.35 + .5 * up) + pow(right, 1.7) * uGold * 1.05;
        float fr = pow(1. - abs(dot(N, v)), 3.); c += fr * mix(uCyan, uGold, step(0., N.x)) * .35;
        // floors and mullions, fading out before they alias
        float fy = fwidth(y * 1.9), fx = fwidth(t.x * 3.4);
        float floors = mix(smoothstep(.0, .22, abs(fract(y * 1.9) - .5)), .8, clamp(fy * 1.6, 0., 1.));
        float mull = mix(smoothstep(.0, .14, abs(fract(t.x * 3.4) - .5)), .86, clamp(fx * 1.6, 0., 1.));
        c *= .52 + .48 * floors * mull;
        vec2 cell = floor(vec2(t.x * 3.4, y * 1.9)); float r = h(cell), lit = step(.86, r) * (1. - clamp(max(fx, fy) * .8, 0., 1.));
        c += lit * mix(uCyan, vec3(1.,.84,.56), step(.88, r)) * (.10 + .34 * h(cell + 3.));
        c = mix(c, vec3(.75,.88,1.) * .6 + uGold * .1, top * .5);
        float haze = smoothstep(8., -7., w.y); c = mix(c, vec3(.05,.07,.12), haze * .8);
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }`,
  });
  const body = new THREE.Mesh(g, m), grp = new THREE.Group(); grp.add(body);
  let y = H * .73; for (const [r, h] of [[1.25, 3.2], [.85, 3.6], [.5, 4.6], [.26, 6.2]]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(r * .8, r, h, 14), m); c.position.y = y + h / 2; y += h * .97; grp.add(c); }
  const tip = new THREE.Mesh(new THREE.ConeGeometry(.2, 6, 10), new THREE.MeshBasicMaterial({ color: '#dfeaf5' })); tip.position.y = y + 3; grp.add(tip);
  // the cyan line that runs up the centre of the logo
  const core = new THREE.Mesh(new THREE.PlaneGeometry(.34, H * .70), new THREE.MeshBasicMaterial({ color: CYAN.clone().multiplyScalar(1.1), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  core.position.set(0, H * .37, 1.62); grp.add(core);
  return { group: grp, uniforms: u };
}

function glow(color, w, h, alpha) {
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color(color) }, a: { value: alpha } },
    vertexShader: 'varying vec2 u; void main(){ u = uv*2.-1.; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'varying vec2 u; uniform vec3 c; uniform float a; void main(){ float d = max(0., 1.-length(u)); gl_FragColor = vec4(c*a*d*d, 1.); }',
  }));
}

export function skyline() {
  const scene = new THREE.Scene(), world = new THREE.Group(); scene.add(world);
  // sky: deep navy down to a thin band of warm dusk
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    depthWrite: false, depthTest: false, uniforms: { uH: { value: .34 }, uX: { value: .5 }, uGold: { value: GOLD } },
    vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 1., 1.); }',
    fragmentShader: `varying vec2 u; uniform float uH, uX; uniform vec3 uGold; float h(vec2 p){ return fract(sin(dot(p, vec2(12.9,78.2)))*43758.5); }
      void main(){ float y = u.y - uH; vec3 c = mix(vec3(.013,.058,.142), vec3(.0006,.0046,.0212), pow(clamp(y / .56, 0., 1.), .6));
      float d = exp(-pow(max(y + .03, 0.) / .15, 1.25)) * (.22 + .78 * exp(-pow((u.x - uX) / .34, 2.))); c = mix(c, vec3(.44,.262,.105), clamp(d * .78, 0., 1.)); c = mix(c, vec3(.003,.014,.038), smoothstep(-.05, -.2, y));
       c += (h(gl_FragCoord.xy) - .5) / 300.; gl_FragColor = vec4(c, 1.);
      #include <colorspace_fragment>
      }`,
  })); sky.frustumCulled = false; sky.renderOrder = -10; scene.add(sky);

  const T = tower(); T.group.position.set(0, -9.5, -62); T.group.scale.set(.86, .56, .86); T.group.rotation.y = .32; world.add(T.group);
  const halo = glow('#1c6fb0', 46, 70, .30); halo.position.set(0, 10, -72); halo.renderOrder = -5; world.add(halo);

  // the city, in two depths of haze
  const rnd = seeded(20), box = new THREE.BoxGeometry(1, 1, 1); box.translate(0, .5, 0);
  for (const [n, z, hMax, near] of [[90, -128, 15, 0], [64, -98, 13, 1]]) {
    const mat = new THREE.ShaderMaterial({
      uniforms: { near: { value: near }, uGold: { value: GOLD }, uCyan: { value: CYAN } },
      vertexShader: 'varying vec3 p, nn; varying float s, y; void main(){ vec4 w = modelMatrix*instanceMatrix*vec4(position,1.); p = w.xyz; nn = normal; s = instanceMatrix[3][0]; y = position.y; gl_Position = projectionMatrix*viewMatrix*w; }',
      fragmentShader: `varying vec3 p, nn; varying float s, y; uniform float near; uniform vec3 uGold, uCyan; float h(vec2 q){ return fract(sin(dot(q, vec2(41.3,289.1)))*43758.5); }
        void main(){ vec3 far = mix(vec3(.040,.070,.135), vec3(.018,.050,.115), near); vec3 c = mix(far, vec3(.004,.020,.056), .25 + near * .5); c += max(nn.x, 0.) * uGold * .10 + max(-nn.x, 0.) * vec3(.08,.2,.3) * .4;
        vec2 q = floor(vec2((p.x + p.z) * 1.7, p.y * 1.5)); float r = h(q + s), f = 1. - clamp(max(fwidth(p.x * 1.7), fwidth(p.y * 1.5)) * .7, 0., .75);
        c += step(.86, r) * f * mix(vec3(1.,.8,.5), uCyan, step(.965, r)) * (.14 + near * .22) * step(.5, nn.z);
        c = mix(c, far * .9 + vec3(.03,.016,.004), smoothstep(4., -10., p.y)); gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
        }`,
    });
    const im = new THREE.InstancedMesh(box, mat, n), m = new THREE.Matrix4();
    for (let i = 0; i < n; i++) {
      const x = (i / (n - 1) - .5) * 230 + (rnd() - .5) * 4, clear = Math.min(1, Math.abs(x) / 26), h = (3 + Math.pow(rnd(), 2.1) * hMax) * (.45 + .55 * clear) + 8, w = 2 + rnd() * 3.6;
      m.makeScale(w, h, w); m.setPosition(x, -17, z + rnd() * 14); im.setMatrixAt(i, m);
    }
    im.frustumCulled = false; world.add(im);
  }

  // dunes: two ridges that open in the middle, rim-lit by the logo's two colours
  const dune = (z, amp, y, seed, dark) => {
    const g = new THREE.PlaneGeometry(150, 34, 260, 60); g.rotateX(-Math.PI / 2); const P = g.attributes.position;
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i), q = P.getZ(i), a = Math.abs(x), v = 1 - Math.exp(-Math.pow(a / 17, 2));
      const ridge = (n) => 1 - Math.abs(Math.sin(n)), k = ridge(x * .045 + q * .05 + seed) * .62 + ridge(x * .083 - q * .034 + seed * 2.1) * .3 + Math.sin(x * .19 + q * .11 + seed) * .06;
      const lip = Math.min(1, Math.max(0, (17 - q) / 9)); // settle into the ground at the front edge
      P.setY(i, amp * v * lip * lip * (3 - 2 * lip) * (.38 + .62 * Math.pow(Math.max(k, 0), 1.35)));
    }
    g.computeVertexNormals();
    const m = new THREE.ShaderMaterial({
      uniforms: { uCyan: { value: CYAN }, uGold: { value: GOLD }, dark: { value: dark } },
      vertexShader: 'varying vec3 n, w; void main(){ n = normal; w = (modelMatrix*vec4(position,1.)).xyz; gl_Position = projectionMatrix*viewMatrix*vec4(w,1.); }',
      fragmentShader: `varying vec3 n, w; uniform vec3 uCyan, uGold; uniform float dark; float h(vec2 p){ return fract(sin(dot(p, vec2(12.9,78.2)))*43758.5); }
        float ns(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
        void main(){ vec3 N = normalize(n); float ph = w.x * 1.1 + w.z * 2.6 + ns(w.xz * .35) * 6.; float k = 1. - clamp(fwidth(ph) * .5, 0., 1.); N = normalize(N + vec3(cos(ph) * .16, 0., cos(ph) * .22) * k);
        float side = smoothstep(-6., 6., w.x); vec3 L = normalize(mix(vec3(.75,.34,-.5), vec3(-.75,.34,-.5), side));
        float d = pow(max(dot(N, L), 0.), 1.5); vec3 c = vec3(.0035,.016,.046) * dark + d * mix(vec3(.10,.42,.60), vec3(.78,.52,.20), side) * .62 * dark;
        c += (h(floor(gl_FragCoord.xy)) - .5) * .012 * (.3 + d); c = mix(c, vec3(.030,.052,.105), smoothstep(-24., -64., w.z) * .5);
        gl_FragColor = vec4(max(c, 0.), 1.);
        #include <colorspace_fragment>
        }`,
    });
    const o = new THREE.Mesh(g, m); o.position.set(0, y, z); world.add(o); return o;
  };
  const far = dune(-50, 10.8, -13.25, 1.7, 1.15), near = dune(-17, 9.2, -13.4, 4.1, .9);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(420, 118).rotateX(-Math.PI / 2), near.material); ground.position.set(0, -13.35, -79); world.add(ground);
  return { scene, world, tower: T, far, near, halo, sky };
}
