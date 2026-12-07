// The native scene's air and sky as three.js node shaders (TSL): the same maths as atmosphereFragment, skyFragment
// and the star shaders in planet-shaders.ts, which stay GLSL for the web. Not ported yet: the rocket's `air` glow
// (Projects is not on native yet), so the sky gets haze only.
import * as THREE from 'three/webgpu';
import {
  Discard, Fn, If, Loop, abs, asin, atan, cameraPosition, clamp, dot, exp, float, fract, instancedBufferAttribute,
  length, max, normalize, positionWorld, pow, screenDPR, select, smoothstep, sqrt, texture, uv, vec2, vec3, vec4,
} from 'three/tsl';
// TSL's typings fight chained maths across node kinds; the shaders are checked on the device instead.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type N = any;

// Near and far hits of the ray o + t·d with a sphere of radius r at the origin; a miss gives (1e5, −1e5).
const raySphere = (o: N, d: N, r: N | number): N => {
  const b: N = dot(o, d);
  const h = b.mul(b).sub(dot(o, o).sub(float(r).mul(r)));
  const s: N = sqrt(max(h, 0));
  return select(h.lessThan(0), vec2(1e5, -1e5), vec2(b.negate().sub(s), b.negate().add(s)));
};

/** Single-scattering air shell (radius Ra), drawn additively over Earth. */
export function atmosphereMaterial(sunDir: N) {
  const Rp = 1;
  const Ra = 1.055;
  const HR = 0.0076;
  const HM = 0.0021;
  const betaR = vec3(6.2, 14.3, 35.1);
  const betaM = 2.5;
  const sunI = 9;
  const g = 0.76;
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  m.colorNode = Fn(() => {
    const o = cameraPosition;
    const d = normalize(positionWorld.sub(o)).toVar();
    const ta = raySphere(o, d, Ra).toVar();
    Discard(ta.x.greaterThan(ta.y));
    const tp = raySphere(o, d, Rp).toVar();
    const t0 = max(ta.x, 0).toVar();
    const t1 = select(tp.x.lessThan(tp.y).and(tp.x.greaterThan(0)), tp.x, ta.y);
    const ds = t1.sub(t0).div(8).toVar();
    const sumR = vec3(0).toVar();
    const sumM = vec3(0).toVar();
    const odR = float(0).toVar();
    const odM = float(0).toVar();
    // 8 view samples by 3 light samples, as on the web.
    Loop({ start: 0, end: 8, name: 'i' } as N, ({ i }: N) => {
      const p = o.add(d.mul(t0.add(ds.mul(float(i).add(0.5))))).toVar();
      const h = length(p).sub(Rp);
      const dR = exp(h.negate().div(HR)).mul(ds).toVar();
      const dM = exp(h.negate().div(HM)).mul(ds).toVar();
      odR.addAssign(dR);
      odM.addAssign(dM);
      // Earth's shadow, softened just inside its edge.
      const sb = dot(p, sunDir);
      const lit = select(sb.greaterThan(0), float(1), smoothstep(Rp - 0.012, Rp, length(p.sub(sunDir.mul(sb))))).toVar();
      If(lit.greaterThan(0), () => {
        const dsl = raySphere(p, sunDir, Ra).y.div(3).toVar();
        const lR = float(0).toVar();
        const lM = float(0).toVar();
        Loop({ start: 0, end: 3, name: 'j' } as N, ({ j }: N) => {
          const hq = length(p.add(sunDir.mul(dsl.mul(float(j).add(0.5))))).sub(Rp);
          lR.addAssign(exp(hq.negate().div(HR)).mul(dsl));
          lM.addAssign(exp(hq.negate().div(HM)).mul(dsl));
        });
        const att = exp(betaR.mul(odR.add(lR)).add(odM.add(lM).mul(betaM * 1.1)).negate());
        sumR.addAssign(att.mul(dR).mul(lit));
        sumM.addAssign(att.mul(dM).mul(lit));
      });
    });
    const mu = dot(d, sunDir);
    const pR = mu.mul(mu).add(1).mul(0.0597);
    const g2 = g * g;
    const pM = mu.mul(mu).add(1).mul(0.1194 * (1 - g2)).div(pow(mu.mul(-2 * g).add(1 + g2), 1.5).mul(2 + g2));
    const col = sumR.mul(betaR).mul(pR).add(sumM.mul(betaM).mul(pM)).mul(sunI).toVar();
    // Faint airglow at the limb so the night side's edge never vanishes (stylized).
    const limb = abs(dot(d, normalize(o.add(d.mul(t0))))).oneMinus();
    col.addAssign(vec3(0.02, 0.05, 0.12).mul(exp(odR.mul(-30)).oneMinus()).mul(pow(limb, 6)));
    return col;
  })();
  return m;
}

/** What the air does to starlight along view direction d (haze near the limb) and the glow it adds. */
const skyAir = (d: N, haze: N, sunDir: N) => {
  const o = cameraPosition;
  const b = dot(o, d);
  const h = select(b.lessThan(0), length(o.sub(d.mul(b))).sub(1), length(o).sub(1));
  const tau = haze.mul(exp(max(h, 0).negate().div(0.07)));
  const T: N = exp(tau.negate().mul(vec3(0.55, 0.78, 1.0)));
  const sunSide = dot(d, sunDir).mul(0.5).add(0.5).mul(0.7).add(0.3);
  return { starK: T, glow: vec3(0.22, 0.42, 0.9).mul(sunSide).mul(T.b.oneMinus()).mul(0.38) };
};

/** The Milky Way glow (celestial coordinates, turned by sidereal time) plus haze, on a sphere that rides the camera. */
export function skyMaterial(milkyWay: THREE.Texture, gmst: N, haze: N, sunDir: N) {
  const m = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, depthWrite: false });
  m.colorNode = Fn(() => {
    const d = normalize(positionWorld.sub(cameraPosition)).toVar();
    const ra = atan(d.x, d.z).add(gmst);
    const lat: N = asin(clamp(d.y, -1, 1));
    const st = vec2(fract(float(0.5).sub(ra.div(2 * Math.PI))), lat.div(Math.PI).add(0.5));
    const { starK, glow } = skyAir(d, haze, sunDir);
    return texture(milkyWay, st).rgb.mul(3.2).mul(starK).add(glow);
  })();
  return m;
}

function bvColor(c: number): [number, number, number] {
  const ss = (a: number, b: number, x: number) => {
    const t = Math.min(Math.max((x - a) / (b - a), 0), 1);
    return t * t * (3 - 2 * t);
  };
  const mixc = (a: number[], b: number[], t: number) => a.map((v, i) => v + (b[i] - v) * t);
  let col = mixc([0.66, 0.75, 1.0], [0.85, 0.9, 1.0], ss(-0.3, 0, c));
  col = mixc(col, [1.0, 0.97, 0.92], ss(0, 0.6, c));
  col = mixc(col, [1.0, 0.86, 0.68], ss(0.6, 1.1, c));
  return mixc(col, [1.0, 0.74, 0.5], ss(1.1, 1.7, c)) as [number, number, number];
}

/**
 * Stars (Yale Bright Star Catalogue, scripts/build-stars.mjs: Int16 quadruples of RA, Dec, V × 1000, B−V × 1000) as
 * instanced sprites, since WebGPU points are 1 px. Size and colour are worked out once here instead of per vertex;
 * `pxRatio` is device pixels per layout pixel. Rotate the returned object by −GMST and keep it on the camera.
 */
export function starSprites(buf: ArrayBuffer, pxRatio: number, haze: N, sunDir: N) {
  const q = new Int16Array(buf);
  const n = q.length / 4;
  const pos = new Float32Array(n * 3);
  const size = new Float32Array(n);
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const ra = (q[i * 4] / 32767) * 2 * Math.PI;
    const dec = (q[i * 4 + 1] / 32767) * (Math.PI / 2);
    pos[i * 3] = 150 * Math.cos(dec) * Math.sin(ra);
    pos[i * 3 + 1] = 150 * Math.sin(dec);
    pos[i * 3 + 2] = 150 * Math.cos(dec) * Math.cos(ra);
    const b = Math.pow(10, -0.4 * (q[i * 4 + 2] / 1000 - 6.5));
    const s = Math.min(Math.max(1.3 * Math.pow(b, 0.2), 1), 6) * pxRatio;
    const shown = Math.max(s, 2); // faint stars stay 2 device px wide, dimmer instead of smaller
    const peak = Math.min(0.25 * Math.pow(b, 0.4), 2.5) * ((s * s) / (shown * shown)) * 2;
    size[i] = shown;
    const c = bvColor(q[i * 4 + 3] / 1000);
    col.set([c[0] * peak, c[1] * peak, c[2] * peak], i * 3);
  }
  const aSize: N = instancedBufferAttribute(new THREE.InstancedBufferAttribute(size, 1), 'float');
  const aCol: N = instancedBufferAttribute(new THREE.InstancedBufferAttribute(col, 3), 'vec3');
  const m = new THREE.PointsNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: false });
  m.positionNode = instancedBufferAttribute(new THREE.InstancedBufferAttribute(pos, 3), 'vec3');
  m.sizeNode = aSize.div(screenDPR);
  m.colorNode = Fn(() => {
    // Gaussian in device pixels, as on the web.
    const r = length(uv().sub(0.5)).mul(aSize);
    const sigma = max(0.7, aSize.mul(0.22));
    const f = exp(r.mul(r).negate().div(sigma.mul(sigma).mul(2))).toVar();
    Discard(f.lessThan(0.02));
    const { starK } = skyAir(normalize(positionWorld.sub(cameraPosition)), haze, sunDir);
    return vec4(aCol.mul(starK).mul(f), 1);
  })();
  const stars = new THREE.Sprite(m);
  stars.count = n;
  stars.frustumCulled = false;
  return stars;
}

/** A soft sun on a camera-facing quad far away. */
export function sunMaterial() {
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  m.colorNode = Fn(() => {
    const r = length(uv().sub(0.5)).mul(2);
    const r2 = r.mul(r);
    const core = exp(r2.mul(-900)).mul(14);
    const glow = exp(r2.mul(-60)).mul(1.2).add(exp(r.mul(-5)).mul(0.32));
    return vec3(1.0, 0.93, 0.82).mul(core.add(glow)).mul(smoothstep(1.0, 0.7, r));
  })();
  return m;
}
