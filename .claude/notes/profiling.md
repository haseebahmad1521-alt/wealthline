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
- Phone, web (Dec 7, Pixel 7 Pro, Chrome, 411x794 at 2.625x, buffer 554x1071): 58-60 fps on Rankings (top, mid, bottom,
  scrolling), World and Projects (also scrolling) once the page has settled; p95 16.8 ms, render CPU 0.5-1.8 ms, 5-35 draw
  calls, 7-42k triangles, no long tasks. Dips to 47-48 fps only while a page is still loading (data, textures). Nothing to cut.
- Recipe: Chrome on the phone opens http://<PC LAN IP>:8097 (dev server with --bypass-lock and the live env), then
  `adb forward tcp:9223 localabstract:chrome_devtools_remote` and `node .claude/notes/phone-prof.mjs 9223 .claude/notes/planet-prof.js`
  (navigates by Page.navigate; tab clicks over CDP don't switch pages). GPU timer queries are unavailable there ('n/a').
- Native planet on the phone: not measured yet. Plan: arm64 release APK, then frame times of the WebGPU SurfaceView via
  `adb shell dumpsys SurfaceFlinger --latency <layer>` (find the layer with `--list`); gfxinfo only sees the UI thread.
