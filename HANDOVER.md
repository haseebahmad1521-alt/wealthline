# Handover (Clauracle, local only)

Goal and status: see `CLAUDE.md`, `PLAN.md` ("Resume here") and `SIGNOFF.md` (owner backend steps, not yet deployed).

- First release = iOS and Android builds only (owner, Dec 7). Build nothing else for it.

## Build and preview on this Windows machine
- `npm ci` once (node_modules is not checked in).
- `.env*` files cannot be written by the agent here. Pass the public client config as env vars instead:
  `$env:PUBLIC_SUPABASE_URL = gh variable get PUBLIC_SUPABASE_URL` and the same for
  `PUBLIC_SUPABASE_PUBLISHABLE_KEY`, then `npm run preview:phone` (frame at http://localhost:8090, app on :8081).
- Phone QR: `npm run phone:qr -- --plain` (phone on the same Wi-Fi; Windows Firewall must allow Node on that network).
- Checks: `npm run typecheck`, `npm test`. Not `npm run lint`: there is no ESLint config, so it installs ESLint and rewrites package.json/lock, .gitignore and .env.example (restore them).
- Web dev server is Vite (`npx vite --port 8099 < /dev/null` with the env vars set; `npm run web` uses 8081). Built app check: `npx vite preview --outDir pages-dist --port 8100` after build:pages, open /app/.
- Clicking in headless Edge: a small DevTools-protocol script (Node's built-in WebSocket, `--remote-debugging-port`) works without Playwright.
- Screenshots without Playwright: headless Edge (`msedge.exe --headless=new --user-data-dir=<scratch> --window-size=390,1400
  --virtual-time-budget=30000 --screenshot=<png> http://localhost:8081/`, run via Start-Process -Wait).

- Project website: site/ (static, no build). Deploy: `npm run deploy:site` (DirectAdmin file manager API; DA_URL, DA_USER, DA_KEY, SITE_PATH in .env, which the agent cannot read). Policies must track what the app collects; the old preview/privacy.html and terms.html are superseded.

- Backend deploy: `gh workflow run backend.yml` (inputs migrations, functions). Never `db push`: migrations were applied file by file, so the remote history is incomplete. Needs the SUPABASE_ACCESS_TOKEN repo secret.
- Live backend = qucpeyrbzyfqtmxhmezr (owner, Dec 7: keep it). Pubbi's own Supabase connection is project qqtxtquslepcsretukuu, an empty copy (schema + functions current, no rows): never deploy to or use it.
- .env is unreadable/unwritable for the agent. Pubbi's use_project wrote the EMPTY project's PUBLIC_SUPABASE_* (+ anon, service role, DB password) into .env. vite.config.mts reads process.env only, so local runs are unaffected; do not add loadEnv until .env holds the live values.

- Profiling the web scene: read .claude/notes/profiling.md when measuring performance.
- AI portraits (SwarmUI + MOSS-Image Edit on E:\TOOLS\SwarmUI): read .claude/notes/swarmui.md before touching it.
  Studio state Dec 9 night: idle, restarted (output batch/server.log), 0 missing, settings model minimax mmSize 1024.
  The main button is now "Generate missing" (was "Generate everyone"); see the menu notes further down.
  New and live: info panel in the bigger view (out/<slug>/<v>.json per picture, /api/info) and Pause/Resume/Stop. Never kill the server
  mid-batch: POST /api/pause, wait for running null, restart detached, POST /api/resume (recipe in the notes). Panel not yet seen in a browser.
  Dec 9 late (live, server restarted idle; backups picker/server.before-models.*): Settings built from MODELS in server.mjs
  (label, note, size {key, options}, steps {key,min,max,note}, refMp, boost, off {field: reason}); one field set for all models,
  unused ones greyed "Not used" with the reason in the info tip; grouped Picture model | Picture | Face likeness boost; hints moved
  to an info button (uses the page's own #tip tooltip); closed selects show text without the bracket note; sticky window headers
  with an X close; inset dialog scrollbars; redo prompt title styled like h4; backdrop strip fades at the sides. Seen in the
  preview (MiniMax real, Qwen previewed without saving); Steps save hit mmSteps. Native select open/close text not verified.
  Last /api/status: running null, done 151, failed [] (Generate everyone appears finished).
- Android build and emulator: read .claude/notes/android-build.md before building (subst drive, Metro mapping, Hermes gaps).
- Android d3 committed Dec 7 (Android runs without Expo); iOS side needs the Mac.

## Gotchas
- Studio face direction: every new portrait is mirrored when insightface reads the nose left of the eye midpoint by more than
  0.02 face widths (batch.mjs faceRight() → face-right.py, run with ComfyUI's embedded python, the only one with insightface;
  pass --dry to print without writing, several files at once to load the models once).
- Web: #root and the chat sheet use overflow: clip (bebc8d4). With only hidden, a focus or the browser tool's `type` scrolled them and bared a blurred band at the bottom.
- Domain (owner, Nov 29): wealthline.arctim.no = DirectAdmin site/ (#23); Pages preview and app = app.wealthline.arctim.no (code moved; DNS, Pages domain and supabase config push are the owner steps on #25).
- Scripts were written on a Mac; anything that spawns `npx`/`npm` needs `shell: true` on Windows.
- Ports 8081/8083 may already be held by servers without the Supabase env (or stale code); test on a free port such as 8097.
- Port 3000 is permanently held by Docker Desktop/WSL (wslrelay, com.docker.backend) on this machine. Keep the `web` script off it; it is on 8081. Pubbi's "started but printed no address": Vite wraps the port in colour codes, so vite.config.mts's plain-address plugin prints a plain `Local: <url>` line too (052c358). If it recurs, check for a second `npm run web` hitting Vite's per-project lock (only one dev server; others need --bypass-lock).
- Planet frame: clear, scene, copy to texture, FXAA quad, then stars (autoClear is off). Half-res air was tried and dropped: the thin rim stair-steps.
- GitHub Pages currently serves the coming-soon page (`soon/`), not the app; the local preview is the only way to see the app.
- AI avatar look lives in src/lib/cel.ts (pixelArt); bump CACHE in cel-avatar.web.ts whenever the look changes, or old bakes stay cached.
- Clicking through the app headless: scratchpad CDP pattern = launch msedge --remote-debugging-port, Runtime.evaluate el.click() on [role=button] by aria-label/text (World > "What if" > "Versus").



## Current state (Dec 9)
- Dec 9 late: after a reboot SwarmUI (7801, ComfyUI 7821) and the studio (:8095) were restarted, idle. Fighters are now made as
  fighter-new.png and moved over fighter.png only after mask + cut.py worked (batch.mjs; backup scratch/batch.before-cutsafe.mjs).
  Checked: a Larry Page test copy came out RGBA with transparency in 33 s, no temp left. The failure path was not forced.
- Fighter hands (Dec 9, scratch E:/TOOLS/scratch/fingers, nothing live): fighters get four fingers on the right (chest) fist because
  the clay guide's thumb is a forward stub. Repainting the guide's fist (guide.mjs <seeds> -> G<seed>.png) is the fix; seeds 3-20 tried
  (guides.jpg, guides2.jpg), live recipe via t2.mjs -> fist-sheet.jpg (G7/G3/G5) and fist-sheet2.jpg (now|G11|G16|G12). G16 best,
  but no seed draws the thumb across the front; that needs a prompt change. Waiting for the owner's pick (TASKS 1).
- Dec 9 afternoon (after a laptop reboot): SwarmUI restarted (`src/bin/live_release/SwarmUI.exe --launch_mode none --port 7801`
  from E:\TOOLS\SwarmUI; ComfyUI now 7821), studio restarted, Generate everyone resumed (MiniMax portraits, then klein fighters;
  0 failed in the first 15, sheet script E:/TOOLS/scratch/run1/sheet.py). The owner is also regenerating people by hand meanwhile.
- "Generate missing (x/y)" button (x = missing pictures, y = all, people with a photo only). Arrow menu (picker.html, renamed Dec 9,
  verified in the browser, none pressed): Redo all portraits / all studio portraits / all fighters (N unlocked of M) = remake every
  UNLOCKED one (confirm, old goes to <v>.prev.png for Undo); Make missing studio portraits / fighters (N of M, greyed at 0) =
  /api/generate {only}; Update old pictures to current settings (N of M) = {stale}. Counts are computed in stats(); the menu has
  width:max-content because a popover near the right edge shrink-wraps. Per-card buttons still say "Re-generate all".
- Stale = batch.mjs recipe() (model, size, backdrop, style; fighter: its style) saved in each new <v>.json; differing recipe = out of
  date. No recipe: studio portrait = out of date, fighter only if its recorded style differs or the png is not 1024 wide.
- Qwen re-pose (scratch): old guide clay2-7 turned the head but owner wants it facing the camera, centred, with the studio
  rim light. Klein edit cannot rotate the clay head (claypose/t4.mjs, clay3-*). Working route: clay made FROM a live studio
  portrait (claypose/t5.mjs -> clay4-<who>-<seed>.png) + libq-scratch.mjs clay 'front' mode (clay first, frontText).
  Result qwpose/sheet2.jpg shown: Musk faces the camera, real clothes with orig photos too; rim light and dark backdrop weaker
  than studio now, slight smile. Owner has not picked. Only Musk, seed 1235.
- Scratch Qwen runs use qwen21/libq-scratch.mjs (client_id 'pubbi-scratch'); libq.mjs uses the studio's id and would
  disturb its progress counter while a run is live. qwpose sheets are served by python http.server on 127.0.0.1:8097 (gone after reboot).
- Dec 9 latest: studio Settings has Qwen-Image 2.1 Turbo (model 'qwen21', live code, studio set back to klein9b) and shows only the chosen
  model's section. Owner tried it: Qwen copies the photo pose (input = photo pasted on the backdrop + blur-head template). Re-pose test
  with the clay guide was running at the pause (E:/TOOLS/scratch/qwpose, TASKS 1). Details in .claude/notes/swarmui.md.
Studio history (every look decision, recipe, test and backup) lives in .claude/notes/swarmui.md; read it before touching the studio.
- Portrait studio: E:/TOOLS/SwarmUI/pubbi-studio, :8095, untracked, no git. Settings model "klein9b" (studio portraits: 9B 512 + detail pass + tone.py, Dec 9);
  fighters ALWAYS run on klein 4B now (batch.mjs), ~2 s warm, 10-20 s with cut-out. Owner's fighter sync is on, style "Anime ink sketch".
- Dec 9, live and checked: Generate everyone does all studio portraits before fighters (MiniMax encoded jobs go back in before the
  first fighter job); new fighter style "GTA V look" (klein; Painted/empty on klein = the old realism look); smooth % counter
  in picker.html (shownPct, startNow) seen on a real Musk fighter; prompts carry client_id 'pubbi-studio-watch'.
- Dec 9, latest (all LIVE, owner approved): Painted fighters on klein = own clothes, sleeves torn off at the seam, TWO photos at 1 MP (column B, likeness2), only a thin frayed shoulder
  edge, seed 1234 forced, 6 steps (studio-lib fighter() `painted` branch); every person's fighter style set to Painted;
  fighter template = the clay mannequin (comic one kept as batch/fighter-template-comic.png), so klein's thick black outlines are gone.
  Owner picked column B of E:/TOOLS/scratch/likeness2/sheet.jpg over a +portrait ref and a PuLID boost on the fighter (D, stronger
  likeness but +20-40 s). Verified: live Larry Page regen (31 s) matches the B test. Not checked: other people live, other clothes;
  eyes still glance sideways. Existing fighters change only when remade. Fixed seed = Redo gives the same fighter.
- Dec 9, LIVE: choosing new References only reads the photos (see(), outside the GPU queue, `reading` set in server.mjs, in /api/status);
  the person's buttons show a disabled "Reading originals…" meanwhile, /api/regen answers 409, Generate everyone skips them.
  Verified on Musk with re-saved same photos (headless page check + API); not tried with new photos via the References window.
  thin.py (cv2 line thinning) exists in the studio but is unused. Scratch sheets: E:/TOOLS/scratch/oldpainted (torn3, clay, live-larry);
  show them via `python -I -m http.server 8097` in that folder + browser open (file:// is refused).
- Missing reference pictures: 116 of the 155 in docs/missing-portraits.md are not in the studio (no photo); list given to the owner Dec 9.
- Not checked: a full Generate everyone run with the new order and counter; Generate everyone does not start a tile on the click.
- Findings given to the owner: 2-step LoRA too rough (owner agreed, off); MiniMax GGUF no gain (ours is already w4a8, the 15.7 GB
  encoder swaps anyway); 31 GB RAM cannot keep MiniMax + encoder resident beside anything. Boost fields keep their numbers when
  Boost is Off but nothing runs (batch.mjs:124, server.mjs:107; code read only).
- Dec 9 SageAttention: installed, measured no gain for MiniMax (6.2-6.6 vs 6.4-6.7 s/it, ~80 s a portrait), flag left OFF
  (notes SAGEATTENTION). Of ~80 s, ~25 s is sampling; the rest is loading, partly from the pagefile.
- KLEIN 9B PORTRAITS LIVE (owner, Dec 9): settings model 'klein9b' = 9B at 512/4 steps/refs 0.5, then studio-lib refine() (2x lanczos,
  9B repaint now from step 4 of 6, `from` option; from 3 aged faces) then tone.py <in> <photo> <out> <base>: batch.mjs keeps the 512 base as
  match-base.png; tone takes the face colour (a, b) from the base, keeps 40% of the pass's skin light detail over the base, lets the lash
  band be at most 10 L darker than the base (flat ellipses, not the brows), then the photo colour shift, red-spot inpaint, unsharp.
  Fixes the owner's mascara lashes, lipstick, orange freckles, jaundice and extra wrinkles. Verified on -k9test copies of Musk, Page,
  Bezos (sheets E:/TOOLS/scratch/eyelips: all.jpg, steps.jpg; backups *.before.* there); studio restarted, idle. Not checked: a live regen,
  women, glasses. Musk still looks off: his base (slicked hair, long face, heavy jaw) hardly moves with seed or refMp 1.0 (musk.jpg).
  Dec 9 LIVE (owner picked "new"): tone.py also takes the skin's wrinkle band (1.5 px..face width/40) from the photo, aligned by the 5
  insightface landmarks, only where the photo shows skin too (else its hair/background ghosts in), eyes and mouth left out. Verified:
  output identical to the test, live regen of elon-musk-k9test clean (52 s, eyelips/live-wr.jpg). Not regenerated: Page, Bezos, women.
  Backup eyelips/tone.before-wr.py. Musk head shape (eyelips/musk-shape.jpg): his entry's seen.hair 'slicked back' causes the slick;
  a note fixes the hair, not the face; inswapper_128 (non-commercial weights, in models/insightface) made him worse. Owner: Musk still
  not Musk; MiniMax H3 looked closest but needs too much RAM; web search found no light model that rivals it (Qwen-Image-Edit-2511
  ranks first on faces in blog tests). Next: PuLID over the note-based 9B Musk (task 2).
  Gotchas: any lash/mascara/eyeliner word in a prompt makes lashes; asking for blemishes/lines/creases = acne and ageing; a warm photo
  makes colour matching MORE yellow; clamping lashes to the blurry upscaled base erases them; the pass's wrinkles are fine-scale, so
  only an all-frequency damp removes them. Scratch test scripts calling refine/portrait must use p.refs (work/ has no @bg refs).
- Dec 9 QWEN-IMAGE 2.1 (scratch, owner asked to try it for portrait + fighter): Turbo int8 + qwen3vl_8b encoder downloaded; E:/TOOLS/scratch/qwen21
  (libq.mjs = studio-lib copy + qwen21(), t.mjs, sheet.py -> sheet.jpg, shown to the owner). Best likeness yet (Musk is Musk), but copies the
  photo (open mouth, lav mic) and fighters come out photographic, not Painted; 40-80 s each. Owner has not judged it. Details: swarmui.md.
  Mouth/props fix (libq prompt: closed relaxed mouth, no mic or props; seeds 1235 + 777, then tone.py, no base): mic gone, Page's mouth
  closed (777) or nearly (1235); sheet.jpg rebuilt (old: sheet.before-mouth.*, libq.before-mouth.mjs). Pose still follows the photo.
- Dec 9 CLAY POSE GUIDE (owner: the klein 9B Bezos studio portrait as a clay pose guide for all studio portraits; scratch only):
  E:/TOOLS/scratch/claypose (t.mjs, clay-<model>-<seed>.png, sheet.jpg A-D). A (klein 4B, seed 42) keeps framing, rim light and head turn best;
  Qwen gives a blank egg head (turn unreadable). Owner picked A, then asked for no collar and a more general shape:
  clay2-7.png (t2.mjs, sheet2.jpg). Tested as the pose guide (t3.mjs, sheet3.jpg; libq portrait option clay swaps the blur/outline
  sentences for a mannequin-guide sentence): klein 9B keeps framing, size and rim light but faces the camera head-on (not the
  turn); Qwen still follows the photo pose. Not wired into the live studio.
  libq clay option: true | 'turn' (30-degree turn spelled out) | 'first' (same, clay as image 1); libq-scratch adds 'front'.
  Backups: t3.before-turn.mjs, qwen21/libq.before-clay.mjs. sheet3.jpg still shows the old head-on run.
- Queue cleanup applied with the owner's OK (Dec 9): Ellison's mouth done, fighter boost answered (B, no PuLID), one-pass speed dropped.
- Restart the studio only when /api/status shows running null and an empty queue: stop the node on :8095, then
  Start-Process node server.mjs in that folder, output to batch/server.log. picker.html needs no restart.
- Gotchas: a page test with the sync toggle on rewrites every person's fighter style; python heredocs eat backslash escapes in
  studio files; ComfyUI moves port on each Swarm backend restart (now 7826), comfy() scans 7821-7830; % stuck at 0 = ComfyUI's
  socket went silent: RestartBackends via SwarmUI API, then restart the studio; never probe with the studio's client id.
- Native ocean glint: coded, uncommitted, not seen (planet-scene.tsx, public/planet/ocean-2k.png, build-globe-photos.mjs;
  CHANGELOG line already in). Emulator build script E:/TOOLS/scratch/build-x86.sh; adb in D:/Dev/android-sdk/platform-tools.
- Pixel 7 Pro paired (adb mdns services for the port). Podium parallax awaits owner feedback (night look, Projects, 390px unchecked).
- Notes commit 18256e1 is local only: gh here is kim-sal without write access (push 403).
- Pubbi browser `scroll` does nothing in the app (it scrolls inside a div): eval scrollTop on the div holding "Rankings.".
- TSL gotchas: chained maths breaks typings (loose `N` type in planet-nodes.ts); nested Loop needs `name: 'j'`; WebGPU
  points are 1 px, so stars are an instanced Sprite + PointsNodeMaterial.
