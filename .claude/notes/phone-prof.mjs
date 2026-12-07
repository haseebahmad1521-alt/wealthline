import { readFileSync } from 'node:fs';
const [, , port, profPath] = process.argv;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
for (const path of ['/world', '/projects']) {
  const list = await (await fetch(`http://localhost:${port}/json`)).json();
  const page = list.find((p) => p.url.includes(':8097'));
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  let id = 0; const waits = new Map();
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (waits.has(d.id)) { waits.get(d.id)(d); waits.delete(d.id); } };
  const send = (method, params = {}) => new Promise((r) => { const i = ++id; waits.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  const ev = async (expr) => (await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true })).result?.result?.value;
  await send('Page.navigate', { url: `http://192.168.10.17:8097${path}` });
  await sleep(12000);
  await ev(readFileSync(profPath, 'utf8'));
  console.log(path, await ev('location.pathname'), JSON.stringify(await ev('__prof(4000)')));
  const scroller = `[...document.querySelectorAll('div')].find(d=>d.scrollHeight>d.clientHeight+50&&getComputedStyle(d).overflowY!='visible'&&d.offsetParent&&d.getBoundingClientRect().width>0)`;
  if (path === '/projects') {
    console.log('projects scrolling', JSON.stringify(await ev(`(()=>{const el=${scroller};let y=0;const t=setInterval(()=>{y+=12;el.scrollTop=y},16);return __prof(4000).then(r=>(clearInterval(t),r))})()`)));
  }
  ws.close();
}
