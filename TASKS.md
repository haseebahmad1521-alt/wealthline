# Tasks

## Queue
1. Fighter right hand (owner asked, Dec 9): owner picks a fist guide from E:/TOOLS/scratch/fingers/fist-sheet2.jpg (G16 recommended: four clear fingers, thumb tip only) or asks for a thumb-across prompt retry. Then back up batch/fighter-template.png as fighter-template-stub.png, copy the pick over it, regen Larry Page live, show the owner before the rest.
1. Studio menu, untried live: press "Update old pictures to current settings" (271 now: 269 legacy studio portraits + 2 fighters) only with the owner's go, check a remade picture's <v>.json has a recipe and the count drops.
2. Studio menu: try "Make missing studio portraits / fighters" once a picture is missing (queues only that kind).
2. Studio bigger view: press Undo then Redo on a picture with a .prev.png, and run one live part redo (floating prompt, its status note, crop hidden in the info panel).
3. Studio Settings: switch the model to klein, klein9b and qwen21 for real (then back to minimax), check sizes/steps save to each model's key and greyed fields; open a dropdown and check the bracket notes show only while open.
2. Studio (server restarted Dec 9 with the info panel and pause): check one "Redo all fighters" queues every unlocked fighter and Undo brings an old one back; open a new picture's bigger view and check the info panel (model, settings, prompts, reference thumbnails) in the browser, also after a redo and an Undo.
3. Studio: make MiniMax encode-first work again (ComfyUI SaveConditioning refuses the minimax_refs list), then drop the 'false &&' shortcut in server.mjs (backup server.before-noencode.mjs).
4. Studio portrait clay pose guide (owner, Dec 9): the clay guide has too much face detail and the head must turn toward the camera; make a smoother, featureless clay head facing the lens (scratch/claypose), rerun on Musk at seed 1235, sheet next to the current one.
4. Qwen 'front' re-pose (scratch): bring back the studio portrait's crisp rim light and dark backdrop (stronger wording in libq-scratch frontText, or tone.py after), rerun guides A/B (claypose/clay4-*-42.png) on Musk at seed 1235, sheet next to studio now.
5. Qwen 'front' re-pose on more people (scratch): guide B with backdrop refs on Bezos, Page and a woman, sheet next to their studio portraits; owner picks guide A or B.
6. Qwen 'front' live: after the owner's pick, port clay 'front' + the chosen clay4 guide from libq-scratch into studio-lib/batch (back up first), restart when idle, one Musk regen.
6. Studio Qwen-Image-2.1 fighters (scratch): get the Painted look (stronger wording, or Qwen fighter then a klein 4B Painted repaint with it as ref); sheet Musk, Bezos, Page with times.
7. Studio 9B portraits: try the new pipeline (detail pass from step 4, tone.py with base colour) on 5 more people on -k9test copies, incl. a woman and someone with glasses; show the owner a sheet.
8. Studio 9B Musk likeness (owner: "Musk is not looking like Musk"): scratch test of the PuLID boost over a 9B Musk made with the hair/face note (E:/TOOLS/scratch/eyelips/shape.mjs), denoise 0.35 and 0.5, then refine + tone; sheet photos | current | note | +PuLID. Nothing live without the owner's pick.
9. Studio: put the Musk hair/face note (look + seen.hair from shape.mjs) in his live people entry only if the owner picks it (sheet musk-shape.jpg column "(a) note").
10. Studio: with the owner's OK, unlock Musk, Bezos, Page, remake them on klein9b, relock.
12. Studio: Generate everyone should start its first tile blurring and counting on the click (picker.html startNow with the first queued slug/variant from the /api/generate answer).
13. Studio: watch one real Generate everyone (2+ people) on klein9b portraits: portraits before fighters, smooth counter, time s/portrait (expect ~35-45 s with cached templates).
14. Studio: pick new photos for one person in the References window and check the "Reading originals…" buttons, the new clothes text, and that no picture is made.
15. Studio: straight sides on the fighter template (check first whether today's clay template still shows it).
16. Fighter styles on klein, clay template: one sheet of every preset on Musk and Bezos, seed 42 (GTA V look and the owner's synced Anime ink sketch first); reword the ones that do not hold, show the owner.
17. AI portraits: after the owner presses Generate everyone (:8095), review the results and list weak likenesses plus the 15 in batch/flagged-outlines.txt (offer Find another photo). Only with the owner's yes: put them in the app, labelled "AI-generated likeness, not a photograph", and build Versus.
18. Real portrait photos: the owner is sourcing them (MISSING-PORTRAITS.md, docs/missing-portraits.md). After their picks: `node scripts/find-portraits.mjs --write <choices.json>`.
18. Owner's picks for the 7 locked people (owner: keep as a task): most picks look worse than the current refs (E:/TOOLS/scratch/picks/current-refs.jpg). Keep the current refs for the 3 Getty picks (Bettencourt Meyers, Zhong, Simons; blocked, watermarked) and Devasini (Facebook only). For Ortega, Peterffy (picks are caricature drawings) and Liang (405 px still): find a real, downloadable photo of at least 800 px that beats the current ref, sheet current | new, and only with the owner's pick: unlock, /api/ref, /api/regen, relock.
19. Native planet: ocean glint is coded but uncommitted (planet-scene.tsx, ocean-2k.png, build-globe-photos.mjs): see it on the Pixel, then commit.
20. Podium parallax: apply the owner's review feedback (3c30e60, ae70d62, ba9ccb5; check whether adb3aa2 already did), then check the night look, Projects, 390px and reduced motion.
21. Native planet: World fills, World/visit camera moves, a native World globe replacing globe.tsx.
22. Native planet: pillars from measured step rects, rocket and smoke, native glass blur; then measure on the Pixel 7 Pro (.claude/notes/profiling.md).
23. Google Play release: release signing (upload key), arm64 .aab, Play Console record no.arctim.wealthline, internal testing, data safety form.
24. Backend deploy, blocked on an Owner token for the live org: `gh workflow run backend.yml` with the pending migrations and functions, check the run, then `npm run deploy:site`.
25. Sign in with Apple and Google only, no email (owner: Apple Services ID + key, Google OAuth IDs; needs the Backend deploy's token). Buttons replace the email-code form, both via signInWithIdToken.
26. Remove Expo on iOS (needs the Mac): RN CLI ios/ project, react-native-bootsplash, drop the last expo files and packages, TestFlight via xcodebuild + scripts/asc.mjs.
27. App Store release (no China), after Sign in with Apple/Google and the Backend deploy: new build, App Privacy for the 5 data types (owner), review notes, TestFlight group, Add for Review.
28. On-device chat on native (llama.rn), after Sign in with Apple/Google.
## Waiting on the user
- Fighters on klein 9B too (owner liked scratch/klein9b/fsheet.jpg; fix the two wristbands), owner's yes before any live change.
- Painted fighters: word it so there is one wristband and no cuff or cloth on the forearms (clay template gives two bands, Musk keeps a cuff); scratch test on Page, Musk, Horowitz at seed 1234 first.
