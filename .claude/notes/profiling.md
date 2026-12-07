# Profiling the planet scene (read when measuring web performance)
- Dev builds expose `window.__planet = { renderer, scene }` (planet-scene.web.tsx, `__DEV__` only).
- Paste `.claude/notes/planet-prof.js` with the browser tool's `eval`, then `__prof(3000)`: fps, frame p95, render CPU per
  scene frame, draw calls, triangles, long tasks. eval times out at 15 s, so loop over pages in the background and read
  `window.__out` afterwards.
- GPU time: time only the three render passes (scene, FXAA, stars) with EXT_disjoint_timer_query_webgl2; a query spanning
  rAF to rAF measures idle time too.
- Dec 7, this PC (1227x1039 buffer, 120 Hz): scene at its 60 fps cap everywhere, render CPU 0.1-0.3 ms, 3-16 draw calls,
  13-22k triangles, GPU 0.1-3 ms, no long tasks. The WebGL side is not the sink here.
- Not measurable from WebGL: compositing of the glass panels (backdrop blur 28px + SVG lens displacement in glass.web.tsx)
  over a canvas that changes every frame. Suspect this first on phones.
- Glass A/B, Dec 7 (.claude/notes/glass-ab.mjs: headless Edge over CDP, 390x844 at 3x, Rankings, 14 glass panels, idle and wheel-scrolling):
  real GPU: 120 fps in every mode. Software rendering (--disable-gpu, weak-GPU stand-in): lens + blur 46/49 fps, blur only 46/45,
  no backdrop 58/43 (idle/scroll). The SVG lens costs nothing over the blur; the blur costs about 20% idle on a weak GPU. Not worth cutting.
- Gotcha: an A/B override must target only the glass elements (mark them first); `* { backdrop-filter }` blurs every element and drops to 4 fps.
