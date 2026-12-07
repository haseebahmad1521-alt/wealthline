// Projects: the ascent (owner, Nov 2, 2026). A generic low-poly rocket climbing away from Earth, drawn in the planet
// scene (no second WebGL context). It hangs in camera space in the bottom-right third, so it barely moves while the
// planet and stars drift behind it; the sense of speed comes from the plume, the smoke, a few motion lines and the odd
// cloud sweeping past. No logos, flags or names. Presentation only: none of this is data.
import * as THREE from 'three';

// Rocket units: nozzle exit at y = 0, nose at y = 1 (scaled to the screen each frame).
const R = 0.045;
const WHITE = 0xf2f4f7;
const DARK = 0x1c2027;
const METAL = 0x4a4f58;

/** A soft round sprite: noisy, layered blobs for smoke and cloud, or a clean radial glow for the nozzle bloom. */
function spriteTexture(kind: 'puff' | 'glow') {
  const s = 128;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const ctx = c.getContext('2d')!;
  if (kind === 'glow') {
    const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.18, 'rgba(255,236,200,0.75)');
    g.addColorStop(0.45, 'rgba(255,170,90,0.22)');
    g.addColorStop(1, 'rgba(255,140,60,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
  } else {
    // Fixed seed: the same fluffy shape every visit.
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 26; i++) {
      const a = rnd() * Math.PI * 2;
      const d = rnd() * s * 0.22;
      const x = s / 2 + Math.cos(a) * d;
      const y = s / 2 + Math.sin(a) * d;
      const r = s * (0.12 + rnd() * 0.16);
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(255,255,255,0.32)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, s, s);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Smooth shading round the hull; hard edges only where parts meet (stage seams, the base, fins, legs), because each
// part is its own mesh and the boxes keep their crisp corners (owner, Nov 2, 2026).
// Drawn in the transparent pass (fully opaque, still writing depth) after the atmosphere's additive shell: the camera
// skims just above that shell, and drawn before it the shell's edge cut a hard line through the hull (owner, Nov 2).
// The haze the rocket sits in comes from its emissive instead (see `update`).
function buildBody() {
  const body = new THREE.Group();
  const hullMat = { transparent: true, opacity: 1, depthWrite: true };
  const white = new THREE.MeshStandardMaterial({ color: WHITE, roughness: 0.42, metalness: 0.05, ...hullMat });
  const dark = new THREE.MeshStandardMaterial({ color: DARK, roughness: 0.6, metalness: 0.15, ...hullMat });
  const metal = new THREE.MeshStandardMaterial({ color: METAL, roughness: 0.3, metalness: 0.85, side: THREE.DoubleSide, ...hullMat });
  const seg = 40;
  const cyl = (y0: number, y1: number, m: THREE.Material, r0 = R, r1 = R) => {
    const g = new THREE.CylinderGeometry(r1, r0, y1 - y0, seg, 1, true);
    g.translate(0, (y0 + y1) / 2, 0);
    body.add(new THREE.Mesh(g, m));
  };
  cyl(0.035, 0.62, white); // first stage
  cyl(0.62, 0.69, dark); // interstage
  cyl(0.69, 0.84, white); // second stage
  // Fairing: an ogive lathed from a short profile.
  const ogive: THREE.Vector2[] = [];
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    ogive.push(new THREE.Vector2(R * 1.06 * Math.sqrt(1 - t * t * 0.98), 0.84 + t * 0.16));
  }
  body.add(new THREE.Mesh(new THREE.LatheGeometry(ogive, seg), white));
  // Base plate and engine bell.
  const plate = new THREE.CircleGeometry(R, seg);
  plate.rotateX(Math.PI / 2);
  plate.translate(0, 0.035, 0);
  body.add(new THREE.Mesh(plate, dark));
  cyl(0, 0.035, metal, R * 0.62, R * 0.38);
  // Grid fins (folded flat under the interstage) and landing legs (folded along the first stage), four of each.
  const fin = new THREE.BoxGeometry(R * 0.9, R * 0.75, R * 0.08);
  const leg = new THREE.BoxGeometry(R * 0.32, 0.2, R * 0.16);
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
    const f = new THREE.Mesh(fin, dark);
    f.position.set(Math.sin(a) * R * 1.05, 0.585, Math.cos(a) * R * 1.05);
    f.rotation.y = a;
    body.add(f);
    const l = new THREE.Mesh(leg, dark);
    l.position.set(Math.sin(a + Math.PI / 4) * R * 1.04, 0.14, Math.cos(a + Math.PI / 4) * R * 1.04);
    l.rotation.y = a + Math.PI / 4;
    body.add(l);
  }
  // After the atmosphere (0), before the smoke (1) and the flame (2).
  body.traverse((o) => (o.renderOrder = 0.5));
  return { body, mats: [white, dark, metal] };
}

// The plume: an open cone, additive, hot white at the nozzle cooling to orange, soft at its edges, with a little flicker.
const plumeVertex = /* glsl */ `
  varying float vT;
  varying float vRim;
  void main() {
    vT = uv.y; // 1 at the nozzle, 0 at the tail
    vec3 n = normalize(normalMatrix * normal);
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vRim = abs(dot(n, normalize(-mv.xyz)));
    gl_Position = projectionMatrix * mv;
  }
`;
const plumeFragment = /* glsl */ `
  uniform float time;
  uniform float strength;
  uniform vec3 hot;
  uniform vec3 cool;
  varying float vT;
  varying float vRim;
  void main() {
    float flicker = 0.88 + 0.12 * sin(time * 47.0 + vT * 9.0) * sin(time * 31.0);
    float along = pow(vT, 1.6);
    vec3 c = mix(cool, hot, smoothstep(0.55, 1.0, vT));
    float a = along * pow(vRim, 1.8) * strength * flicker;
    gl_FragColor = vec4(c * a, a);
  }
`;

// Smoke and cloud billboards: one instanced quad, per-instance alpha, normal blending.
const puffVertex = /* glsl */ `
  attribute float aAlpha;
  varying float vAlpha;
  varying vec2 vUv;
  void main() {
    vAlpha = aAlpha;
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
  }
`;
const puffFragment = /* glsl */ `
  uniform sampler2D map;
  uniform vec3 tint;
  varying float vAlpha;
  varying vec2 vUv;
  void main() {
    vec4 t = texture2D(map, vUv);
    gl_FragColor = vec4(tint, t.a * vAlpha);
  }
`;
// Motion lines: streaks brightest in the middle, faded at both ends; each has its own width and strength.
const lineFragment = /* glsl */ `
  varying float vAlpha;
  varying vec2 vUv;
  void main() {
    float a = sin(vUv.x * 3.14159) * (1.0 - abs(vUv.y * 2.0 - 1.0)) * vAlpha;
    gl_FragColor = vec4(vec3(0.85, 0.92, 1.0) * a, a);
  }
`;

// The exhaust column (owner, Dec 7): one instanced low-poly sphere per puff, lit like a cartoon cloud. A soft band
// splits a sunlit side from a lavender shadow side so each puff reads as round, and the hot puffs at the nozzle glow
// yellow to orange on their own. Opaque with depth, so the overlapping puffs make one near-solid column.
const columnVertex = /* glsl */ `
  attribute vec3 aColor;
  attribute float aHeat;
  varying vec3 vColor;
  varying float vHeat;
  varying vec3 vNormal;
  void main() {
    vColor = aColor;
    vHeat = aHeat;
    // Instances are only scaled uniformly and moved, so the sphere's own normal turned by the view is enough.
    vNormal = normalize(mat3(modelViewMatrix) * normal);
    gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
  }
`;
const columnFragment = /* glsl */ `
  uniform vec3 sun;
  uniform vec3 shade;
  uniform vec3 axis;
  varying vec3 vColor;
  varying float vHeat;
  varying vec3 vNormal;
  void main() {
    vec3 n = normalize(vNormal);
    // Shade most of each puff like one smooth tube along the exhaust (owner, Dec 7): dropping the part of the normal
    // along the axis makes neighbouring puffs light the same where they meet, so the column reads as one surface.
    vec3 tube = n - dot(n, axis) * axis;
    n = normalize(mix(n, tube, 0.65) + 1e-4);
    float lit = smoothstep(-0.15, 0.55, dot(n, sun));
    // A little light round the edge facing the camera's side, so the dark side never goes flat.
    float rim = pow(1.0 - abs(n.z), 3.0) * 0.18;
    vec3 c = mix(vColor * shade, vColor, lit) + rim * vColor;
    gl_FragColor = vec4(mix(c, vColor, vHeat), 1.0);
  }
`;

const PUFFS = 54;

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const SUN_HIGH = new THREE.Color(0xfff4e6);
const SUN_LOW = new THREE.Color(0xffa565);
const AIR = new THREE.Color(0x9cc4ff);
const SPACE = new THREE.Color(0x141a26);
const GROUND = new THREE.Color(0x3a4a5e);
const NIGHT = new THREE.Color(0x0a0d14);
const veil = new THREE.Color();
const SMOKE_DAY = new THREE.Color(0.96, 0.96, 0.98);
const SMOKE_NIGHT = new THREE.Color(0.3, 0.33, 0.42);
const SHADE_DAY = new THREE.Color(0.62, 0.62, 0.8); // lavender shadow side, as in a painted sky
const SHADE_NIGHT = new THREE.Color(0.55, 0.58, 0.72);
const FIRE = new THREE.Color(1, 0.88, 0.42); // right behind the nozzle
const EMBER = new THREE.Color(1, 0.56, 0.2); // a little further back, before it cools to smoke
const tint = new THREE.Color();
const LINES = 6;

/** mu: cosine of the sun's height over the ground below (−1 … 1); alt: 0 low … 1 at the top of the climb. */
export type RocketLight = { mu: number; alt: number };

export type Rocket = {
  /** Add to the camera: everything lives in camera space. */
  group: THREE.Group;
  /** mix: 0 hidden … 1 in place (eased by the caller). reduce: still rocket with a steady plume, nothing else moves. */
  update(dt: number, now: number, mix: number, aspect: number, fovDeg: number, sunDirView: THREE.Vector3, reduce: boolean, light: RocketLight): void;
  dispose(): void;
};

export function createRocket(): Rocket {
  const group = new THREE.Group();
  group.visible = false;
  // Lights only touch the rocket's standard materials (the planet is all shader materials).
  const sunLight = new THREE.DirectionalLight(0xfff4e6, 2.4);
  const fill = new THREE.HemisphereLight(0x9cc4ff, 0x1a2230, 0.7);
  group.add(sunLight, sunLight.target, fill);

  // The rocket's frame: `craft` takes the screen placement and lean; `body` the slow wobble.
  const craft = new THREE.Group();
  const { body, mats } = buildBody();
  craft.add(body);
  group.add(craft);

  const hull = new THREE.PointLight(0xffa860, 0, 0, 0); // engine glow on the hull; no falloff at this tiny scale
  hull.position.set(0, -0.05, R * 2.5);
  body.add(hull);

  const plumeUniforms = { time: { value: 0 }, strength: { value: 1 }, hot: { value: new THREE.Color(1, 0.97, 0.9) }, cool: { value: new THREE.Color(1, 0.5, 0.16) } };
  const plumeMat = new THREE.ShaderMaterial({
    uniforms: plumeUniforms,
    vertexShader: plumeVertex,
    fragmentShader: plumeFragment,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
    depthTest: false, // over the solid smoke column, which starts inside the flame
    side: THREE.DoubleSide,
  });
  const plumeGeo = (radius: number, length: number) => {
    // Cone with its tip down: uv.y runs 1 at the wide nozzle end … 0 at the tail.
    const g = new THREE.CylinderGeometry(radius, radius * 0.25, length, 20, 6, true);
    g.translate(0, -length / 2, 0);
    return g;
  };
  const plumeOuter = new THREE.Mesh(plumeGeo(R * 0.85, 0.5), plumeMat);
  const plumeCore = new THREE.Mesh(plumeGeo(R * 0.45, 0.2), plumeMat);
  // Flame after the smoke, so the smoke reads as pouring out from behind the fire.
  plumeOuter.renderOrder = plumeCore.renderOrder = 2;
  body.add(plumeOuter, plumeCore);

  const glowTex = spriteTexture('glow');
  const bloom = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
  bloom.scale.setScalar(0.34);
  bloom.position.y = -0.01;
  bloom.renderOrder = 2;
  body.add(bloom);

  const puffTex = spriteTexture('puff');
  const quad = new THREE.PlaneGeometry(1, 1);
  const makePuffs = (count: number, fragment: string, blending: THREE.Blending, tint: THREE.Color) => {
    const geo = quad.clone();
    const alpha = new THREE.InstancedBufferAttribute(new Float32Array(count), 1);
    alpha.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aAlpha', alpha);
    const mesh = new THREE.InstancedMesh(
      geo,
      new THREE.ShaderMaterial({
        uniforms: { map: { value: puffTex }, tint: { value: tint } },
        vertexShader: puffVertex,
        fragmentShader: fragment,
        transparent: true,
        depthWrite: false,
        blending,
      }),
      count,
    );
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    return { mesh, alpha };
  };
  const smokeTint = new THREE.Color().copy(SMOKE_DAY);
  const columnUniforms = { axis: { value: new THREE.Vector3(0, -1, 0) }, sun: { value: new THREE.Vector3(0, 1, 0) }, shade: { value: new THREE.Color().copy(SHADE_DAY) } };
  const columnGeo = new THREE.IcosahedronGeometry(1, 2);
  const colors = new THREE.InstancedBufferAttribute(new Float32Array(PUFFS * 3), 3);
  const heats = new THREE.InstancedBufferAttribute(new Float32Array(PUFFS), 1);
  colors.setUsage(THREE.DynamicDrawUsage);
  heats.setUsage(THREE.DynamicDrawUsage);
  columnGeo.setAttribute('aColor', colors);
  columnGeo.setAttribute('aHeat', heats);
  // Same pass as the hull (transparent, fully opaque, writing depth) so the atmosphere shell never cuts through it.
  const column = new THREE.InstancedMesh(
    columnGeo,
    new THREE.ShaderMaterial({ uniforms: columnUniforms, vertexShader: columnVertex, fragmentShader: columnFragment, transparent: true, depthWrite: true }),
    PUFFS,
  );
  column.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  column.frustumCulled = false;
  const lines = makePuffs(LINES, lineFragment, THREE.AdditiveBlending, new THREE.Color(1, 1, 1));
  const cloud = makePuffs(1, puffFragment, THREE.NormalBlending, new THREE.Color(1, 1, 1));
  column.renderOrder = 1; // over the planet, under the flame
  group.add(column, lines.mesh, cloud.mesh);

  // Each slot rides the conveyor from the nozzle back; it gets a new sideways offset and wobble each time it wraps.
  const slots = Array.from({ length: PUFFS }, () => ({ u: 0, side: 0, wobble: 0, phase: 0 }));
  const reroll = (p: (typeof slots)[number]) => {
    p.side = Math.random() - 0.5;
    p.wobble = 1.2 + Math.random() * 1.6;
    p.phase = Math.random() * 6.3;
  };
  slots.forEach(reroll);
  let scroll = 0;
  let grown = 0; // 0 … 1: how far the column has grown out of the nozzle since the rocket appeared
  let lastMix = 0;
  let leaving = false;
  const streaks = Array.from({ length: LINES }, () => ({ age: 1, life: 1, x: 0, y: 0, len: 0, width: 0, strength: 0 }));
  let streakAt = 0;
  let cloudAt = 6;
  const sweep = { age: 1, life: 0.7, y: 0 };

  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const pos = new THREE.Vector3();
  const scl = new THREE.Vector3();
  const nozzle = new THREE.Vector3();
  const axis = new THREE.Vector3();
  const toGroup = new THREE.Matrix4();
  const Z = new THREE.Vector3(0, 0, 1);
  const hide = () => m4.makeScale(0, 0, 0);

  // The rocket sits this far in front of the camera (scene units). Close, because the camera skims the surface: the
  // ground below the rocket is ≥0.15 away. Its size on screen does not depend on this.
  const DEPTH = 0.056;
  const LEAN = -0.55; // radians: nose up and to the right (owner, Nov 2: tilted further right)

  function update(dt: number, now: number, mix: number, aspect: number, fovDeg: number, sunDirView: THREE.Vector3, reduce: boolean, light: RocketLight) {
    group.visible = mix > 0.002;
    if (!group.visible) {
      grown = 0;
      leaving = false;
      lastMix = 0;
      return;
    }
    const t = now / 1000;
    const hh = DEPTH * Math.tan((fovDeg / 2) * (Math.PI / 180));
    const hw = hh * aspect;
    // Top right, where the Projects page has room beside its title (owner, Dec 6: the podium pillars hid it lower down);
    // a little smaller where the screen is narrow, so it never crowds a phone.
    const L = Math.min(hh * 0.42, hw * 0.5);
    const eased = mix * mix * (3 - 2 * mix);
    // Rises in along its own line from below the bottom edge and leaves along it past the top right (owner, Dec 7): a
    // rocket never backs up. Off screen by half way, so it leaves at once instead of lingering while the next page comes in.
    if (mix > lastMix + 1e-4) leaving = false;
    else if (mix < lastMix - 1e-4) leaving = true;
    lastMix = mix;
    const away = Math.min((1 - mix) * 2, 1) ** 0.7 * (leaving ? hh * 0.6 + L * 1.4 : hh * 1.7 + L * 1.4) / Math.cos(LEAN);
    const off = (leaving ? 1 : -1) * away;
    // The camera follows the rocket loosely: a slow wander of a few percent of the view so it never sits pinned.
    const wx = reduce ? 0 : hw * (0.05 * Math.sin(t * 0.083) + 0.025 * Math.sin(t * 0.191 + 1.3));
    const wy = reduce ? 0 : hh * (0.04 * Math.sin(t * 0.067 + 2.1) + 0.02 * Math.sin(t * 0.157));
    // Shifted back along its lean so the steeper tilt keeps the nose on screen at phone widths.
    const back = L * 0.45;
    craft.position.set(hw * 0.7 - Math.sin(LEAN) * off + wx + Math.sin(LEAN) * back, hh * 0.58 + Math.cos(LEAN) * off + wy - Math.cos(LEAN) * back * 0.4, -DEPTH);
    craft.rotation.set(0, 0, LEAN);
    craft.scale.setScalar(L);
    // Floaty: two summed sines of yaw and roll so the hull turns in the light (none under reduced motion).
    body.rotation.set(
      reduce ? 0.1 : 0.1 + 0.02 * Math.sin(t * 0.19),
      reduce ? 0.6 : 0.6 + 0.12 * Math.sin(t * 0.11) + 0.04 * Math.sin(t * 0.29),
      reduce ? 0 : 0.03 * Math.sin(t * 0.23 + 1),
    );
    sunLight.position.copy(sunDirView);
    sunLight.target.position.set(0, 0, 0);
    // The light where it flies, from two numbers and a few lerps (no ray marching): sunlight warms and dims toward the
    // terminator and is gone on the night side; the sky fill is blue air low down, nearly black near space; the ground
    // bounce follows day and night; and the air between camera and hull adds a faint blue veil (emissive) that thins as
    // it climbs.
    const day = smooth(-0.08, 0.25, light.mu);
    const low = 1 - smooth(0, 0.3, light.mu); // sun near the horizon
    sunLight.color.copy(SUN_HIGH).lerp(SUN_LOW, low);
    sunLight.intensity = 2.4 * day;
    const air = 1 - light.alt * 0.6;
    fill.color.copy(SPACE).lerp(AIR, air * (0.25 + 0.75 * day));
    fill.groundColor.copy(NIGHT).lerp(GROUND, day);
    fill.intensity = 0.35 + 0.45 * day;
    veil.copy(AIR).multiplyScalar(0.07 * air * (0.3 + 0.7 * day));
    for (const m of mats) m.emissive.copy(veil);
    // Smoke is lit by the same sun: white by day, a dim blue-grey at night (the hot puffs still glow near the nozzle).
    smokeTint.copy(SMOKE_NIGHT).lerp(SMOKE_DAY, 0.2 + 0.8 * day);
    columnUniforms.shade.value.copy(SHADE_NIGHT).lerp(SHADE_DAY, day);
    columnUniforms.sun.value.copy(sunDirView).normalize();

    const flicker = reduce ? 1 : 0.85 + 0.15 * Math.sin(t * 37) * Math.sin(t * 23);
    plumeUniforms.time.value = reduce ? 0 : t;
    plumeUniforms.strength.value = eased * 1.7;
    hull.intensity = 1.4 * eased * flicker;
    bloom.material.opacity = eased * (0.85 + 0.15 * flicker);
    plumeOuter.scale.set(1, reduce ? 1 : 0.94 + 0.08 * flicker, 1);

    body.updateWorldMatrix(true, false);
    nozzle.set(0, -0.02, 0).applyMatrix4(body.matrixWorld);
    group.worldToLocal(nozzle);
    // The exhaust direction in the group's (camera's) frame, where the smoke and lines live.
    axis.set(0, -1, 0).transformDirection(body.matrixWorld).transformDirection(toGroup.copy(group.matrixWorld).invert());
    // Its direction on screen; the motion lines streak along it, the same angle as the rocket.
    const flat = Math.hypot(axis.x, axis.y) || 1;
    const dirX = axis.x / flat;
    const dirY = axis.y / flat;

    // The column: puffs spaced along the exhaust line from the nozzle to past the bottom edge, denser and smaller near
    // the nozzle, sliding back as the rocket outruns them. It grows out of the nozzle when the rocket appears.
    columnUniforms.axis.value.set(dirX, dirY, 0);
    const motion = !reduce;
    if (motion) {
      scroll = (scroll + dt * 0.35) % 1;
      grown = Math.min(1, grown + dt / 1.2);
    } else grown = 1;
    // Long enough to run off the bottom or left edge, so the far end is never seen.
    const length = Math.max(L * 3, (nozzle.y + hh * 1.3) / Math.max(-dirY, 0.2) + L);
    const reach = length * (1 - (1 - grown) ** 2);
    for (let i = 0; i < PUFFS; i++) {
      const p = slots[i];
      const u = (i / PUFFS + (motion ? scroll : 0)) % 1;
      if (u < p.u) reroll(p);
      p.u = u;
      // Starts tiny inside the engine bell (owner, Dec 7), so the column grows straight out of the muzzle.
      const d = -L * 0.03 + length * u ** 1.5;
      let r = L * 0.012 + (d + L * 0.03) * 0.11;
      if (motion) r *= 1 + 0.14 * Math.sin(t * p.wobble + p.phase);
      // The growing tip rounds off instead of stopping in a flat cut.
      r *= Math.min(1, Math.max(0, (reach - d) / (r * 1.5 + 1e-6)));
      if (r <= 0) {
        column.setMatrixAt(i, hide());
        continue;
      }
      const sway = p.side * r * 1.0;
      column.setMatrixAt(
        i,
        m4.compose(pos.set(nozzle.x + dirX * d - dirY * sway, nozzle.y + dirY * d + dirX * sway, nozzle.z - r * 0.2), q.identity(), scl.setScalar(r)),
      );
      // Yellow behind the nozzle, orange a little later, then smoke.
      const hot = 1 - smooth(L * 0.15, L * 0.6, d);
      const ember = 1 - smooth(L * 0.35, L * 1.3, d);
      tint.copy(smokeTint).lerp(EMBER, ember * 0.85).lerp(FIRE, hot);
      colors.setXYZ(i, tint.r, tint.g, tint.b);
      heats.setX(i, Math.max(hot, ember * 0.6) * eased);
    }
    // Leaving the page: the engine cuts out at once, so no smoke trails after it (owner, Dec 7).
    column.visible = !leaving;
    column.instanceMatrix.needsUpdate = true;
    colors.needsUpdate = true;
    heats.needsUpdate = true;

    // Motion lines: 3–6 thin streaks whooshing past along the rocket's own angle, nose end to tail end.
    if (motion && now / 1000 > streakAt) {
      const free = streaks.find((s) => s.age >= s.life);
      if (free) {
        free.age = 0;
        free.life = 0.28 + Math.random() * 0.22;
        // Anywhere across the view, started upstream so each one crosses the screen.
        const across = (Math.random() * 2 - 1) * Math.hypot(hw, hh);
        free.x = -dirY * across - dirX * hh * 1.1;
        free.y = dirX * across - dirY * hh * 1.1;
        // Mixed weights so they read as air rushing past, not rain: mostly faint hairlines, now and then a bolder one.
        const bold = Math.random() ** 2.2;
        free.len = hh * (0.35 + Math.random() * 0.8);
        free.width = hh * (0.004 + bold * 0.02);
        free.strength = 0.12 + bold * 0.5 + Math.random() * 0.1;
      }
      streakAt = now / 1000 + 0.1 + Math.random() * 0.35;
    }
    const angle = Math.atan2(dirY, dirX);
    for (let i = 0; i < LINES; i++) {
      const s = streaks[i];
      if (motion) s.age += dt;
      const k = s.age / s.life;
      if (!motion || k >= 1) {
        lines.mesh.setMatrixAt(i, hide());
        lines.alpha.setX(i, 0);
        continue;
      }
      const travel = k * hh * 2.4;
      q.setFromAxisAngle(Z, angle);
      lines.mesh.setMatrixAt(
        i,
        m4.compose(pos.set(s.x + dirX * travel, s.y + dirY * travel, -DEPTH * 1.05), q, scl.set(s.len, s.width, 1)),
      );
      lines.alpha.setX(i, Math.sin(k * Math.PI) * s.strength * eased);
    }
    lines.mesh.instanceMatrix.needsUpdate = true;
    lines.alpha.needsUpdate = true;

    // Every 6–12 s a very faint cloud sweeps fast past, in front of the rocket, from the top right to the bottom left
    // along the rocket's own angle (owner, Dec 7); sweep.y is its sideways offset from the screen's centre.
    if (motion && t > cloudAt && sweep.age >= sweep.life) {
      sweep.age = 0;
      sweep.y = (Math.random() * 1.2 - 0.6) * hh;
      cloudAt = t + 6 + Math.random() * 6;
    }
    if (motion && sweep.age < sweep.life) {
      sweep.age += dt;
      const k = Math.min(sweep.age / sweep.life, 1);
      const along = Math.hypot(hw, hh) * 1.8 * (k * 2 - 1);
      const d = DEPTH * 0.7;
      const s = hh * 1.1 * (d / DEPTH);
      const cx = dirX * along - dirY * sweep.y;
      const cy = dirY * along + dirX * sweep.y;
      cloud.mesh.setMatrixAt(0, m4.compose(pos.set(cx * (d / DEPTH), cy * (d / DEPTH), -d), q.setFromAxisAngle(Z, Math.atan2(dirY, dirX)), scl.set(s * 1.8, s, 1)));
      cloud.alpha.setX(0, Math.sin(k * Math.PI) * 0.16 * eased);
    } else {
      cloud.mesh.setMatrixAt(0, hide());
      cloud.alpha.setX(0, 0);
    }
    cloud.mesh.instanceMatrix.needsUpdate = true;
    cloud.alpha.needsUpdate = true;
  }

  function dispose() {
    group.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.geometry) mesh.geometry.dispose();
      const m = mesh.material as THREE.Material | undefined;
      m?.dispose();
    });
    quad.dispose();
    puffTex.dispose();
    glowTex.dispose();
  }

  return { group, update, dispose };
}
