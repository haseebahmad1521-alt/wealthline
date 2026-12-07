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
