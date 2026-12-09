// Pre-renders the small photographic globes (profile places card): the planet's day texture in the same orthographic
// projection as src/components/globe.tsx, one image per centre on a coarse grid, rendered in headless Edge (canvas, no
// extra dependencies). Writes public/planet/globe/<lat>_<lng>.webp, src/components/globe-photos.ts (native requires) and globe-photos.web.ts (URLs).
// Also bakes public/planet/ocean-2k.png, the ocean mask the native Earth shader reads for its sun glint (the web scene
// draws the same mask at runtime: oceanMask() in planet-scene.web.tsx).
// Usage: node scripts/build-globe-photos.mjs  (Windows; set EDGE to another Chromium if needed)
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const LATS = [-25, 10, 40];
const LNGS = Array.from({ length: 18 }, (_, i) => -180 + i * 20);
const PX = 288; // 112 px card at about 2.6x
const out = 'public/planet/globe';
mkdirSync(out, { recursive: true });

const edge = process.env.EDGE ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const port = 9341;
const proc = spawn(edge, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${join(tmpdir(), 'globe-photos-edge')}`, 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let page;
for (let i = 0; i < 50 && !page; i++) {
  await sleep(200);
  page = await fetch(`http://127.0.0.1:${port}/json`).then((r) => r.json()).then((l) => l.find((p) => p.type === 'page'), () => null);
}
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0;
const waits = new Map();
ws.onmessage = (m) => {
  const d = JSON.parse(m.data);
  waits.get(d.id)?.(d);
  waits.delete(d.id);
};
const ev = (expression) =>
  new Promise((r) => {
    const i = ++id;
    waits.set(i, (d) => r(d.result?.result?.value ?? d.result?.exceptionDetails?.exception?.description));
    ws.send(JSON.stringify({ id: i, method: 'Runtime.evaluate', params: { expression, awaitPromise: true, returnByValue: true } }));
  });

const jpg = readFileSync('public/planet/day-2k.jpg').toString('base64');
console.log(
  await ev(`(async () => {
  const img = new Image();
  img.src = 'data:image/jpeg;base64,${jpg}';
  await img.decode();
  const c = document.createElement('canvas');
  c.width = img.width; c.height = img.height;
  const g = c.getContext('2d');
  g.drawImage(img, 0, 0);
  window.tex = { w: c.width, h: c.height, d: g.getImageData(0, 0, c.width, c.height).data };
  // Orthographic inverse of d3's rotate([-lng0, -lat0]); rendered at 2x and scaled down for clean edges.
  window.render = (lat0, lng0, px) => {
    const S = px * 2, R = S * (px / 2 - 1) / px, k = Math.PI / 180;
    const big = document.createElement('canvas'); big.width = big.height = S;
    const bg = big.getContext('2d'); const im = bg.createImageData(S, S);
    const sl = Math.sin(lat0 * k), cl = Math.cos(lat0 * k), { w, h, d } = window.tex;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const X = (x + 0.5 - S / 2) / R, Y = -(y + 0.5 - S / 2) / R, q = X * X + Y * Y;
      if (q > 1) continue;
      const Z = Math.sqrt(1 - q);
      const lat = Math.asin(Y * cl + Z * sl), lng = lng0 * k + Math.atan2(X, Z * cl - Y * sl);
      const u = ((((lng / (2 * Math.PI)) + 0.5) % 1) + 1) % 1, v = 0.5 - lat / Math.PI;
      const i = (Math.min(h - 1, Math.floor(v * h)) * w + Math.min(w - 1, Math.floor(u * w))) * 4;
      // Gentle limb darkening and a thin blue air rim, so it reads as a lit planet, not a flat map.
      const shade = 0.62 + 0.38 * Math.sqrt(Z), rim = Math.pow(1 - Z, 3) * 0.7;
      const o = (y * S + x) * 4;
      im.data[o] = Math.min(255, d[i] * shade + 90 * rim);
      im.data[o + 1] = Math.min(255, d[i + 1] * shade + 150 * rim);
      im.data[o + 2] = Math.min(255, d[i + 2] * shade + 255 * rim);
      im.data[o + 3] = 255 * Math.min(1, (1 - Math.sqrt(q)) * R);
    }
    bg.putImageData(im, 0, 0);
    const small = document.createElement('canvas'); small.width = small.height = px;
    const sg = small.getContext('2d'); sg.imageSmoothingQuality = 'high'; sg.drawImage(big, 0, 0, px, px);
    return small.toDataURL('image/webp', 0.82).split(',')[1];
  };
  return 'texture ' + c.width + 'x' + c.height;
})()`),
);

// Ocean = white, land = black, from the same Natural Earth 1:110m countries as src/lib/geo.ts.
const lib = (f) => readFileSync(`node_modules/${f}`, 'utf8');
await ev(lib('d3-array/dist/d3-array.min.js') + lib('d3-geo/dist/d3-geo.min.js') + lib('topojson-client/dist/topojson-client.min.js') + ';0');
const atlas = readFileSync('node_modules/world-atlas/countries-110m.json', 'utf8');
const mask = await ev(`(() => {
  const t = ${atlas};
  const c = document.createElement('canvas'); c.width = 2048; c.height = 1024;
  const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
  const path = d3.geoPath(d3.geoEquirectangular().fitSize([c.width, c.height], { type: 'Sphere' }), g);
  g.fillStyle = '#000'; g.beginPath(); path(topojson.feature(t, t.objects.countries)); g.fill();
  return c.toDataURL('image/png').split(',')[1];
})()`);
writeFileSync('public/planet/ocean-2k.png', Buffer.from(mask, 'base64'));

const names = [];
for (const lat of LATS)
  for (const lng of LNGS) {
    const name = `${lat}_${lng}`;
    writeFileSync(join(out, `${name}.webp`), Buffer.from(await ev(`render(${lat}, ${lng}, ${PX})`), 'base64'));
    names.push(name);
  }
ws.close();
proc.kill();

writeFileSync(
  'src/components/globe-photos.ts',
  `// Generated by scripts/build-globe-photos.mjs: the pre-rendered globe photos, by centre ("lat_lng").
export const LATS = ${JSON.stringify(LATS)};
export const LNGS = ${JSON.stringify(LNGS)};
export const photos: Record<string, number> = {
${names.map((n) => `  '${n}': require('../../public/planet/globe/${n}.webp'),`).join('\n')}
};
`,
);
// Web serves them from public/ by URL (Vite has no require for images).
writeFileSync(
  'src/components/globe-photos.web.ts',
  `// Generated by scripts/build-globe-photos.mjs: the pre-rendered globe photos, by centre ("lat_lng").
export const LATS = ${JSON.stringify(LATS)};
export const LNGS = ${JSON.stringify(LNGS)};
const BASE = process.env.PUBLIC_BASE_URL ?? '';
export const photos: Record<string, { uri: string }> = Object.fromEntries(
  LATS.flatMap((lat) => LNGS.map((lng) => [\`\${lat}_\${lng}\`, { uri: \`\${BASE}/planet/globe/\${lat}_\${lng}.webp\` }])),
);
`,
);
console.log(`${names.length} globes written`);
