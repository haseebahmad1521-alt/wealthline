// Rankings and Projects podiums in 3D (owner, Dec 6, 2026): gold, silver and bronze pillars drawn in the planet scene. Each pillar's
// top sits exactly under its podium step on the page (read from the page every frame, so it scrolls and rises with
// it) and the pillar runs on toward Earth's centre, fogging into the atmosphere's haze (never see-through: smoke behind
// showed through the fade's holes, owner Dec 7). Presentation only: none of this is data.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

import { MEDAL, ON_METAL } from '@/components/arena';
import { color } from '@/theme';

// How far in front of the camera the pillar tops hang, as a share of the way down to Earth's surface. Smaller values
// make the pillars taper harder towards the planet.
const NEAR = 0.3;
// Where the haze starts and ends, as shares of the length: a long, gradual fade (owner, Dec 7).
const FADE = [0.05, 1];
// Longest pillar, in pillar widths: long enough to run past the bottom of the screen, so the pillars stay in the
// background behind the sections below while the page scrolls (owner, Dec 7). The low Projects (rocket) camera would
// otherwise make them far longer.
const MAX_RUN = 14;
// Podium parallax (owner, Dec 7): once a podium row passes ANCHOR (share of the screen height from the top), it slides
// down by DRIFT of the scroll, so the podium and its pillars scroll slower than the page and the sections below pass
// over them. The names and photos fade out over BOX_FADE (scrolled distance past the anchor, in screen heights); the
// 3D pillars keep going in the background.
const ANCHOR = 0.35;
const DRIFT = 0.35;
const BOX_FADE = [0.25, 0.7];
// Once scrolled far enough, the pillar tops stick just above the screen's top edge (share of the screen height), so the
// pillars stay in the background for the rest of the page instead of scrolling away (owner, Dec 7).
const STICK = -0.04;
// Projects (owner, Dec 7): its pillars lean like the Rankings ones (measured there, camera space) instead of toward
// Earth, which the low rocket camera skews; once stuck they fade out over PROJECT_FADE screen heights and stop drawing.
const PROJECT_UP = new THREE.Vector3(0, 0.94, 0.34).normalize();
const PROJECT_FADE = 0.6;
// Close to Earth (owner, Dec 7): the pillars take the planet's light. Over the night side the studio reflection dims to
// NIGHT_ENV of itself and at least NIGHT_FOG of the night haze covers the whole pillar, so they sink to the dark side's
// colour instead of shining.
const ENV = 1.6;
const NIGHT_ENV = 0.08;
const NIGHT_FOG = 0.75;
// Vertex rows along the length, so the haze can hold off near the top.
const ROWS = 12;
// Segments round the cylinder: enough for a smooth rim on a wide desktop pillar.
const SIDES = 64;
// Parallax (owner, Dec 7): while the page scrolls, the far end trails the step by this share of the scroll, up to MAX_LAG
// of the screen height, so the pillars read as reaching into the depth behind the page.
const LAG = 0.3;
const MAX_LAG = 0.25;
// The haze the pillars meet near Earth: blue air by day, dark blue-grey at night (rocket.ts uses the same air colour).
const HAZE_DAY = new THREE.Color(0x5f86c0);
const HAZE_NIGHT = new THREE.Color(0x1a2436);
// Out in space the pillars fade into the dark sky instead; the blue haze takes over as Earth fills the view and is
// full once Earth covers half the screen (owner, Dec 7: a blue fade against black space stood out).
const SPACE = new THREE.Color(color.bg);
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(Math.max((x - a) / (b - a), 0), 1);
  return t * t * (3 - 2 * t);
};
export type Pillars = {
  group: THREE.Group;
  /** `els[i]` is the page element under place i % 3 + 1 (or null); `show` 0…1 fades the pillars out with other views. */
  update(camera: THREE.PerspectiveCamera, viewport: { w: number; h: number }, els: readonly (HTMLElement | null)[], boxes: readonly (HTMLElement | null)[], reduce: boolean, scroll: number, sunDirView: THREE.Vector3, show: number): void;
  dispose(): void;
};

export function createPillars(renderer: THREE.WebGLRenderer): Pillars {
  const group = new THREE.Group();
  // A soft studio reflection, so the metal reads as metal on the night side too; the real sun adds its highlight.
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();
  const sun = new THREE.DirectionalLight(0xfff4e6, 1.6);
  group.add(sun, sun.target);

  // A unit-wide cylinder (owner, Dec 6: round pillars with a circular top), top face at y = 0, running down to y = −1.
  // Clear metal near the top, more and more haze on the way down to the surface.
  const geo = new THREE.CylinderGeometry(0.5, 0.5, 1, SIDES, ROWS);
  geo.translate(0, -0.5, 0);
  const ys = geo.getAttribute('position');
  const fog = new Float32Array(ys.count);
  for (let i = 0; i < ys.count; i++) fog[i] = smooth(FADE[0], FADE[1], -ys.getY(i));
  geo.setAttribute('fog', new THREE.BufferAttribute(fog, 1));
  const haze = { value: new THREE.Color() };
  const fogMin = { value: 0 };
  const addHaze = (shader: THREE.WebGLProgramParametersWithUniforms) => {
    shader.uniforms.haze = haze;
    shader.uniforms.fogMin = fogMin;
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', `attribute float fog;
varying float vFog;
void main() {
  vFog = fog;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', `uniform vec3 haze;
uniform float fogMin;
varying float vFog;
void main() {`)
      // After tone mapping and the sRGB step, so the bright metal doesn't wash the haze out (haze is sRGB too).
      .replace('#include <colorspace_fragment>', `#include <colorspace_fragment>
  gl_FragColor.rgb = mix(gl_FragColor.rgb, haze, max(vFog, fogMin));`);
  };

  // One set for the Rankings podium, one for Projects (scene.podium 0–2 and 3–5).
  const meshes = [...MEDAL, ...MEDAL].map((tone) => {
    const m = new THREE.Mesh(
      geo,
      new THREE.MeshStandardMaterial({ color: tone, metalness: 0.75, roughness: 0.28, envMap: env, envMapIntensity: ENV, transparent: true }),
    );
    // Transparent only while the whole set fades with another view; otherwise opaque, writing depth.
    m.material.onBeforeCompile = addHaze;
    m.frustumCulled = false;
    m.visible = false;
    group.add(m);
    return m;
  });

  // The place number printed on each pillar's front, just under the top rim: a strip of the cylinder's own surface
  // (a hair outside it), so the number curves and leans with the pillar. Sizes are in pillar widths.
  const LABEL = 0.42;
  const labelGeo = new THREE.CylinderGeometry(0.505, 0.505, LABEL, 16, 1, true, -LABEL / 0.505 / 2, LABEL / 0.505);
  const labels = meshes.map((_, i) => {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d')!;
    g.font = '700 96px Inter_700Bold, Inter, system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = 'rgba(255,255,255,0.35)';
    g.fillText(String((i % 3) + 1), 64, 70);
    g.fillStyle = ON_METAL;
    g.fillText(String((i % 3) + 1), 64, 68);
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    const label = new THREE.Mesh(labelGeo, new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }));
    label.frustumCulled = false;
    label.renderOrder = 1;
    label.visible = false;
    group.add(label);
    return label;
  });

  // A soft round shadow lying on each top disc, under the name block standing there: part of the pillar, so it tilts
  // into an ellipse with the top (owner, Dec 7; a page-drawn blob stayed a flat pill).
  const SHADOW = 0.7;
  const shadowGeo = new THREE.PlaneGeometry(SHADOW, SHADOW).rotateX(-Math.PI / 2);
  const sc = document.createElement('canvas');
  sc.width = sc.height = 64;
  const sg = sc.getContext('2d')!;
  const grad = sg.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(0,0,0,0.6)');
  grad.addColorStop(0.5, 'rgba(0,0,0,0.35)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  sg.fillStyle = grad;
  sg.fillRect(0, 0, 64, 64);
  const shadowMap = new THREE.CanvasTexture(sc);
  const shadows = meshes.map((mesh) => {
    const s = new THREE.Mesh(shadowGeo, new THREE.MeshBasicMaterial({ map: shadowMap, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    s.frustumCulled = false;
    s.renderOrder = 1;
    // A child of the pillar: the plane sits in its top face, and the x/z scale (the width) sizes it.
    mesh.add(s);
    return s;
  });

  const UPRIGHT = new THREE.Vector3(0, 1, 0);
  const earth = new THREE.Vector3();
  const a = new THREE.Vector3();
  const x = new THREE.Vector3();
  const up = new THREE.Vector3();
  const z = new THREE.Vector3();
  const left = new THREE.Vector3();
  const right = new THREE.Vector3();
  const bottom = new THREE.Vector3();
  const tip = new THREE.Vector3();
  const basis = new THREE.Matrix4();
  const ray = new THREE.Vector3();
  const slid = [0, 0];
  // Share of the screen Earth covers: a coarse grid of rays against the unit sphere (Earth's centre `earth`, camera space).
  const cover = (vp: { w: number; h: number }, cam: THREE.PerspectiveCamera) => {
    let hits = 0;
    for (let gy = 0; gy < 8; gy++)
      for (let gx = 0; gx < 8; gx++) {
        toCam(((gx + 0.5) / 8) * vp.w, ((gy + 0.5) / 8) * vp.h, 1, ray, vp, cam).normalize();
        const along = earth.dot(ray);
        if (along > 0 && earth.lengthSq() - along * along < 1) hits++;
      }
    return hits / 64;
  };
  // Slide each podium row for the parallax; the step rects read below then include the slide.
  const slide = (boxes: readonly (HTMLElement | null)[], vp: { w: number; h: number }, reduce: boolean) => {
    boxes.forEach((box, i) => {
      if (!box) return;
      const past = vp.h * ANCHOR - (box.getBoundingClientRect().top - slid[i]);
      const y = reduce ? 0 : Math.max(past, 0) * DRIFT;
      if (Math.abs(y - slid[i]) < 0.25) return;
      slid[i] = y;
      box.style.transform = y ? `translateY(${y.toFixed(1)}px)` : '';
      box.style.opacity = String(1 - smooth(BOX_FADE[0], BOX_FADE[1], Math.max(past, 0) / vp.h));
    });
  };
  const toCam = (px: number, py: number, depth: number, out: THREE.Vector3, vp: { w: number; h: number }, cam: THREE.PerspectiveCamera) => {
    out.set((px / vp.w) * 2 - 1, 1 - (py / vp.h) * 2, 0.5).applyMatrix4(cam.projectionMatrixInverse);
    return out.multiplyScalar(depth / -out.z);
  };

  function update(camera: THREE.PerspectiveCamera, vp: { w: number; h: number }, els: readonly (HTMLElement | null)[], boxes: readonly (HTMLElement | null)[], reduce: boolean, scroll: number, sunDirView: THREE.Vector3, show: number) {
    slide(boxes, vp, reduce);
    // Earth's centre in camera space: the pillars all point at it.
    earth.set(0, 0, 0).applyMatrix4(camera.matrixWorldInverse);
    const toSurface = earth.length() - 1;
    a.copy(earth).normalize();
    const depth = Math.max(toSurface * NEAR, 0.02);
    // Long enough to reach the planet's surface, where the fade ends.
    const length = toSurface - depth;
    sun.position.copy(sunDirView);
    sun.target.position.set(0, 0, 0);
    // Day or night under the camera: the sun's height over the ground straight below.
    const mu = -a.dot(sunDirView) / Math.max(sunDirView.length(), 1e-6);
    const day = Math.min(Math.max((mu + 0.08) / 0.33, 0), 1);
    const near = smooth(0, 0.5, cover(vp, camera));
    haze.value.copy(HAZE_NIGHT).lerp(HAZE_DAY, day).lerp(SPACE, 1 - near).convertLinearToSRGB();
    fogMin.value = near * (1 - day) * NIGHT_FOG;
    const envIntensity = ENV * (1 - near * (1 - day) * (1 - NIGHT_ENV));
    const lag = Math.min(scroll * LAG, vp.h * MAX_LAG);
    meshes.forEach((mesh, i) => {
      // A tab that isn't showing keeps its layout; the leaving one stays visible while it fades, but is aria-hidden at once.
      const el = show > 0.01 ? els[i] : null;
      const r = el && !el.closest('[aria-hidden="true"]') && getComputedStyle(el).visibility !== 'hidden' ? el.getBoundingClientRect() : undefined;
      if (!r || r.width < 1 || r.top > vp.h * 2) {
        mesh.visible = labels[i].visible = false;
        return;
      }
      const project = i >= 3;
      const fade = project ? show * (1 - smooth(0, vp.h * PROJECT_FADE, vp.h * STICK - r.top)) : show;
      if (fade < 0.01) {
        mesh.visible = labels[i].visible = false;
        return;
      }
      mesh.visible = labels[i].visible = true;
      const mat = mesh.material as THREE.MeshStandardMaterial;
      mat.opacity = labels[i].material.opacity = shadows[i].material.opacity = fade;
      mat.transparent = fade < 0.999;
      mat.envMapIntensity = envIntensity;
      const top = Math.max(r.top, vp.h * STICK);
      toCam(r.left, top, depth, left, vp, camera);
      toCam(r.right, top, depth, right, vp, camera);
      const width = left.distanceTo(right);
      // Up the pillar = halfway between away from Earth and the screen's up, so the pillars run down the screen rather than
      // back behind the planet (owner, Dec 6); across = the screen's x, squared off against it; front = towards the camera.
      if (project) up.copy(PROJECT_UP);
      else up.copy(a).negate().add(UPRIGHT).normalize();
      const run = Math.min(length, width * MAX_RUN);
      mesh.position.copy(left).add(right).multiplyScalar(0.5);
      if (lag > 0) {
        // Parallax: move the far end down the screen by `lag` px at its own depth, and lean the pillar onto it.
        bottom.copy(mesh.position).addScaledVector(up, -run).applyMatrix4(camera.projectionMatrix);
        const bx = ((bottom.x + 1) / 2) * vp.w;
        const by = ((1 - bottom.y) / 2) * vp.h + lag;
        toCam(bx, by, -tip.copy(mesh.position).addScaledVector(up, -run).z, bottom, vp, camera);
        up.copy(mesh.position).sub(bottom).normalize();
      }
      x.set(1, 0, 0).addScaledVector(up, -up.x).normalize();
      z.crossVectors(x, up);
      basis.makeBasis(x, up, z);
      mesh.quaternion.setFromRotationMatrix(basis);
      // The top disc's centre sits on the step's top edge, so the name block above stands on the pillar (owner, Dec 6).
      mesh.scale.set(width, lag > 0 ? mesh.position.distanceTo(bottom) : run, width);
      labels[i].quaternion.copy(mesh.quaternion);
      labels[i].position.copy(mesh.position).addScaledVector(up, -width * (LABEL / 2 + 0.06));
      labels[i].scale.setScalar(width);
    });
  }

  return {
    group,
    update,
    dispose() {
      geo.dispose();
      meshes.forEach((m) => (m.material as THREE.Material).dispose());
      labels.forEach((l) => {
        l.material.map?.dispose();
        l.material.dispose();
      });
      labelGeo.dispose();
      shadows.forEach((s) => s.material.dispose());
      shadowMap.dispose();
      shadowGeo.dispose();
      env.dispose();
    },
  };
}
