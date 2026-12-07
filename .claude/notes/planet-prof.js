window.__prof = (ms = 4000) => new Promise((done) => {
  const { renderer } = window.__planet;
  const gl = renderer.getContext();
  const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2');
  const info = renderer.info; info.autoReset = false;
  const orig = renderer.render.bind(renderer);
  let cpu = 0, renders = 0, calls = 0, tris = 0, frames = 0, gpu = 0, gpuN = 0, pending = [];
  let q = null;
  renderer.render = (s, c) => { const t = performance.now(); orig(s, c); cpu += performance.now() - t; renders++; };
  const ivals = []; let last = performance.now(); let long = 0, longN = 0;
  const po = new PerformanceObserver((l) => l.getEntries().forEach((e) => { long += e.duration; longN++; }));
  try { po.observe({ type: 'longtask', buffered: false }); } catch {}
  const end = performance.now() + ms;
  const tick = (now) => {
    ivals.push(now - last); last = now; frames++;
    calls += info.render.calls; tris += info.render.triangles; info.reset();
    if (ext) {
      if (q) { gl.endQuery(ext.TIME_ELAPSED_EXT); pending.push(q); }
      pending = pending.filter((p) => { if (gl.getQueryParameter(p, gl.QUERY_RESULT_AVAILABLE)) { if (!gl.getParameter(ext.GPU_DISJOINT_EXT)) { gpu += gl.getQueryParameter(p, gl.QUERY_RESULT) / 1e6; gpuN++; } gl.deleteQuery(p); return false; } return true; });
      q = gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, q);
    }
    if (now < end) requestAnimationFrame(tick);
    else {
      if (ext && q) { gl.endQuery(ext.TIME_ELAPSED_EXT); }
      renderer.render = orig; info.autoReset = true; po.disconnect();
      ivals.sort((a, b) => a - b);
      const sceneFrames = renders / 3 || 1;
      done({ fps: +(frames / (ms / 1000)).toFixed(1), p50: +ivals[ivals.length >> 1].toFixed(1), p95: +ivals[Math.floor(ivals.length * 0.95)].toFixed(1),
        renderCpuMsPerSceneFrame: +(cpu / sceneFrames).toFixed(2), sceneFps: +(sceneFrames / (ms / 1000)).toFixed(1),
        drawCallsPerRaf: +(calls / frames).toFixed(0), trisPerRaf: Math.round(tris / frames),
        gpuMsPerRaf: ext ? +(gpu / Math.max(gpuN, 1)).toFixed(2) : 'n/a', longTasks: longN, longMs: Math.round(long),
        textures: renderer.info.memory.textures, geometries: renderer.info.memory.geometries, px: [gl.drawingBufferWidth, gl.drawingBufferHeight] });
    }
  };
  requestAnimationFrame(tick);
});
'ok'
