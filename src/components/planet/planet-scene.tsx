// iOS/Android planet, first step of the native port (TASKS 0a): Earth with real day and night on a WebGPU canvas
// (react-native-webgpu + three.js's WebGPURenderer), the camera hanging where the web scene puts it for the page in
// view. Same rules as the web scene: the sun direction is real (from the clock), the motion is presentation.
// Not ported yet: World's country fills and World/visit camera moves (step d), pillars, rocket.
import { useEffect, useState } from 'react';
import { AccessibilityInfo, Image, Platform, StyleSheet, View } from 'react-native';
import { Canvas, useCanvasRef } from 'react-native-webgpu';
import * as THREE from 'three/webgpu';
import { dot, exp, max, mix, normalize, normalWorld, positionWorld, pow, smoothstep, texture, uniform, cameraPosition, vec3 } from 'three/tsl';

import { ANGLES, scene as sceneState } from '@/lib/scene';
import { greenwichSiderealDeg, latLngToUnit, subsolarPoint } from '@/lib/sun';
import { color } from '@/theme';

import { atmosphereMaterial, skyMaterial, starSprites, sunMaterial } from './planet-nodes';

const RAD = Math.PI / 180;
const FOV = 40;
// Same camera path as planet-scene.web.tsx (top of a page p = 0, bottom p = 1).
const DIST = [1.62, 1.3] as const;
const LIMB_Y = [-0.6, 0.7] as const;
const ROLL = [0, -9] as const;
const DRIFT_DEG = 22;
const DRIFT_PERIOD_S = 360;
const HAZE = [0.0, 1.3] as const;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** A bundled file through fetch. Release Android keeps bundled assets as resources (images in drawable, the rest in
 * raw); the blob handler reads them through the content resolver. */
function fetchAsset(source: number, folder: 'drawable' | 'raw') {
  let uri = Image.resolveAssetSource(source)?.uri ?? '';
  if (Platform.OS === 'android' && !uri.includes(':')) uri = `android.resource://no.arctim.wealthline/${folder}/${uri}`;
  return fetch(uri);
}

/** A bundled JPEG as a texture: the native createImageBitmap decodes the Blob. */
async function loadTexture(source: number) {
  const blob = await (await fetchAsset(source, 'drawable')).blob();
  const bitmap = await createImageBitmap(blob);
  const t = new THREE.Texture(bitmap as unknown as HTMLImageElement);
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

function useReducedMotion() {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduce, () => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduce);
    return () => sub.remove();
  }, []);
  return reduce;
}

const sunVector = (now: number) => {
  const s = subsolarPoint(now);
  return { vec: new THREE.Vector3(...latLngToUnit(s.lat, s.lng)), lng: s.lng };
};

export function PlanetScene() {
  const reduce = useReducedMotion();
  const ref = useCanvasRef();
  useEffect(() => {
    let stop: (() => void) | undefined;
    let gone = false;
    setup().then((s) => (gone ? s?.() : (stop = s)), (e) => console.warn('Planet scene failed', e));
    return () => {
      gone = true;
      stop?.();
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduce]);

  async function setup() {
    const context = ref.current?.getContext('webgpu');
    if (!context) return;
    const canvas = context.canvas as unknown as { width: number; height: number; clientWidth: number; clientHeight: number };
    const renderer = new THREE.WebGPURenderer({ canvas: canvas as unknown as HTMLCanvasElement, context: context as unknown as GPUCanvasContext, antialias: true });
    await renderer.init();
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.setClearColor(color.bg);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(FOV, canvas.clientWidth / canvas.clientHeight, 0.01, 400);

    const [day, night, milkyWay, ocean] = await Promise.all([
      loadTexture(require('../../../public/planet/day-2k.jpg')),
      loadTexture(require('../../../public/planet/night-2k.jpg')),
      loadTexture(require('../../../public/planet/milkyway-2k.jpg')),
      // Baked by scripts/build-globe-photos.mjs; the web scene draws the same mask at runtime.
      loadTexture(require('../../../public/planet/ocean-2k.png')),
    ]);
    ocean.colorSpace = THREE.NoColorSpace;
    let sun = sunVector(Date.now());
    const sunDir = uniform(sun.vec.clone());

    // earthFragment from planet-shaders.ts without World's fills (native World comes with step d).
    const N = normalWorld;
    const V = normalize(cameraPosition.sub(positionWorld));
    const ndl = dot(N, sunDir);
    const dayW = smoothstep(-0.1, 0.22, ndl);
    const dayC = texture(day).rgb;
    const lights = texture(night).rgb;
    const lit = dayC.mul(max(ndl, 0).mul(1.3).add(0.035));
    const floorCol = dayC.mul(vec3(0.11, 0.14, 0.24)).add(vec3(0.004, 0.008, 0.018));
    const l = dot(lights, vec3(0.2126, 0.7152, 0.0722));
    const city = vec3(1.0, 0.7, 0.36).mul(pow(l, 1.35)).mul(2.4).mul(smoothstep(-0.5, -0.04, ndl).mul(0.28).add(0.72));
    let col = mix(floorCol.add(city), lit, dayW);
    // Sun glint on open water.
    const H = normalize(sunDir.add(V));
    col = col.add(vec3(1.0, 0.91, 0.76).mul(pow(max(dot(N, H), 0), 90)).mul(texture(ocean).r).mul(smoothstep(0, 0.25, ndl)).mul(0.85));
    col = col.add(vec3(1.0, 0.4, 0.14).mul(exp(ndl.div(0.06).pow(2).negate())).mul(0.12).mul(dayC));
    const mu = max(dot(N, V), 0);
    col = col.mul(exp(vec3(0.018, 0.042, 0.095).negate().div(mu.add(0.12))));
    col = col.add(vec3(0.34, 0.58, 1.0).mul(pow(mu.oneMinus(), 4)).mul(smoothstep(-0.25, 0.5, ndl).mul(0.95).add(0.08)));
    const material = new THREE.MeshBasicNodeMaterial();
    material.colorNode = col;
    const earth = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 64), material);
    earth.rotation.y = -Math.PI / 2; // as on web: texture's 0° meridian on +Z

    const haze = uniform(0);
    const gmst = uniform(greenwichSiderealDeg(Date.now()) * RAD);
    const atmosphere = new THREE.Mesh(earth.geometry, atmosphereMaterial(sunDir));
    atmosphere.scale.setScalar(1.055);
    const sky = new THREE.Mesh(new THREE.SphereGeometry(200, 32, 16), skyMaterial(milkyWay, gmst, haze, sunDir));
    sky.renderOrder = -1;
    const sunQuad = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), sunMaterial());
    sunQuad.scale.setScalar(70);
    scene.add(sky, earth, atmosphere, sunQuad);
    // Stars after Earth, so the planet hides those behind it. No stars is a quieter sky, not a failure.
    let stars: THREE.Sprite | undefined;
    fetchAsset(require('../../../public/planet/stars.bin'), 'raw')
      .then((r) => r.arrayBuffer())
      .then((buf) => {
        stars = starSprites(buf, canvas.width / (canvas.clientWidth || canvas.width), haze, sunDir);
        stars.renderOrder = 1;
        scene.add(stars);
      })
      .catch((e) => console.warn('Stars failed', e));

    const angle = { ...ANGLES[sceneState.angle] };
    const Y_UP = new THREE.Vector3(0, 1, 0);
    const pos = new THREE.Vector3();
    const f0 = new THREE.Vector3();
    const right = new THREE.Vector3();
    const up = new THREE.Vector3();
    const fwd = new THREE.Vector3();
    let last = Date.now();
    let sunAt = last;

    const frame = () => {
      const now = Date.now();
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      if (now - sunAt > 60_000) {
        sun = sunVector(now);
        sunDir.value.copy(sun.vec);
        gmst.value = greenwichSiderealDeg(now) * RAD;
        sunAt = now;
      }
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (w && h && camera.aspect !== w / h) {
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
      }
      const e = Math.min(Math.max(sceneState.progress, 0), 1);
      const goal = ANGLES[sceneState.angle];
      const k = reduce ? 1 : 1 - Math.exp(-dt * 1.8);
      angle.lat += (goal.lat - angle.lat) * k;
      angle.east += (((((goal.east - angle.east + 180) % 360) + 360) % 360) - 180) * k;
      angle.roll += (goal.roll - angle.roll) * k;
      const drift = reduce ? 0 : DRIFT_DEG * Math.sin(((now / 1000) * 2 * Math.PI) / DRIFT_PERIOD_S);
      const d = lerp(DIST[0], DIST[1], e);
      pos.set(...latLngToUnit(angle.lat, sun.lng + angle.east + drift)).multiplyScalar(d);
      // Look at Earth's centre, then pitch up so the horizon lands at LIMB_Y on screen.
      const theta = Math.asin(1 / d) - Math.atan(lerp(LIMB_Y[0], LIMB_Y[1], e) * Math.tan((FOV / 2) * RAD));
      f0.copy(pos).negate().normalize();
      right.crossVectors(f0, Y_UP).normalize();
      up.crossVectors(right, f0).normalize();
      fwd.copy(f0).multiplyScalar(Math.cos(theta)).addScaledVector(up, Math.sin(theta));
      camera.position.copy(pos);
      camera.up.copy(up).multiplyScalar(Math.cos(theta)).addScaledVector(f0, -Math.sin(theta));
      camera.lookAt(f0.copy(pos).add(fwd));
      camera.rotateZ((lerp(ROLL[0], ROLL[1], e) + angle.roll) * RAD);
      haze.value = lerp(HAZE[0], HAZE[1], e);
      sky.position.copy(camera.position);
      if (stars) {
        stars.position.copy(camera.position);
        stars.rotation.y = -gmst.value;
      }
      sunQuad.position.copy(camera.position).addScaledVector(sunDir.value, 150);
      sunQuad.quaternion.copy(camera.quaternion);
      renderer.render(scene, camera);
      context.present();
    };
    // Reduced motion: still frames, redrawn now and then for the sun and page changes.
    let timer: ReturnType<typeof setInterval> | undefined;
    if (reduce) {
      frame();
      timer = setInterval(frame, 1000);
    } else renderer.setAnimationLoop(frame);
    return () => {
      clearInterval(timer);
      renderer.setAnimationLoop(null);
      renderer.dispose();
    };
  }

  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: color.bg }]} pointerEvents="none">
      <Canvas ref={ref} style={StyleSheet.absoluteFill} />
    </View>
  );
}
