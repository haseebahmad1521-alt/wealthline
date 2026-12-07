// A/B the glass backdrop on a phone-sized viewport: lens + blur (shipped), blur only, no backdrop filter.
// Usage: node glass-ab.mjs <debug port> <url>
const [port, url] = process.argv.slice(2);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let tabs;
for (let i = 0; i < 40 && !tabs; i++) {
  try { tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); } catch { await sleep(500); }
}
const page = tabs.find((t) => t.type === 'page');
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r));
let id = 0;
const pending = new Map();
ws.addEventListener('message', (e) => {
  const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
});
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const evaluate = async (expression) => (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result?.result?.value;

await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 3, mobile: true });
await send('Page.navigate', { url });
await sleep(15000);
const glassCount = await evaluate(`[...document.querySelectorAll('*')].filter(e => getComputedStyle(e).backdropFilter !== 'none').map(e => e.setAttribute('data-glass', '')).length`);

const measure = (ms) => evaluate(`new Promise(res => { const d = []; let last = performance.now(); const end = last + ${ms};
  const f = (t) => { d.push(t - last); last = t; if (t < end) requestAnimationFrame(f); else { d.sort((a,b)=>a-b);
  res({ fps: +(1000 * d.length / ${ms}).toFixed(1), p50: +d[d.length>>1].toFixed(1), p95: +d[Math.floor(d.length*0.95)].toFixed(1) }); } };
  requestAnimationFrame(f); })`);
const wheel = async (ms) => {
  const end = Date.now() + ms;
  let dir = 1, n = 0;
  while (Date.now() < end) {
    await send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 195, y: 500, deltaX: 0, deltaY: 120 * dir });
    if (++n % 25 === 0) dir = -dir;
    await sleep(16);
  }
};
const modes = {
  'lens + blur (shipped)': '',
  'blur only': '[data-glass] { backdrop-filter: blur(28px) saturate(160%) brightness(0.62) !important }',
  'no backdrop': '[data-glass] { backdrop-filter: none !important; -webkit-backdrop-filter: none !important }',
};
const out = { glassCount };
for (const [name, css] of Object.entries(modes)) {
  await evaluate(`(document.getElementById('ab') ?? document.head.appendChild(Object.assign(document.createElement('style'), { id: 'ab' }))).textContent = ${JSON.stringify(css)}; 1`);
  await sleep(2000);
  const idle = await measure(5000);
  const [scroll] = await Promise.all([measure(5000), wheel(5000)]);
  out[name] = { idle, scroll };
}
console.log(JSON.stringify(out, null, 1));
ws.close();
process.exit(0);
