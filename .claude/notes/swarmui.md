# SwarmUI + MOSS-Image Edit on E:\ (read when working on AI portraits)

Installed Dec 7 (owner asked, after the copyright/likeness caveats). Nothing generated yet: the first run waits for the owner's go.

- SwarmUI v0.9.8.4 at E:\TOOLS\SwarmUI (git clone, built with dotnet 8: src/bin/live_release/SwarmUI.exe).
  Start: `E:\TOOLS\SwarmUI\launch-windows.bat` (opens the browser, LaunchMode web) or
  `src/bin/live_release/SwarmUI.exe --launch_mode none --port 7801`. UI http://localhost:7801. Stop: API ShutdownServer.
- ComfyUI backend at E:\TOOLS\SwarmUI\dlbackend\comfy (portable, git master 237920dcc, torch 2.14.1+cu130, sees the
  RTX 5080 as sm_120). Registered as Swarm backend 0 (self-start, port 7821); it started fine Dec 7.
- Swarm's installer failed at extraction (couldn't start launchtools/7z/win/7za.exe although it exists), so the rest
  was done by hand: 7za extract, git fetch/checkout master/pull, pip requirements, backend via AddNewBackend/EditBackend,
  Data/Settings.fds IsInstalled true. The VC++ runtime was already installed.
- Models (Comfy-Org/MOSS-Image, Apache-2.0):
  Models/diffusion_models/MOSS/moss_image_sft_int8_convrot.safetensors (5.4 GB, size matches; Swarm sees it as "MOSS Image"),
  Models/Lora/MOSS/moss_image_edit_lora_rank_64_bf16.safetensors (297 MB; Swarm shows no class for it),
  Models/VAE/Flux/flux2-vae.safetensors (from Comfy-Org/flux2-dev; Swarm's expected sha256 d64f3a68â€¦c4b5),
  Models/text_encoders/qwen3.5_9b_int8_convrot.safetensors (9.7 GB; was still downloading at the handover; Swarm's
  expected sha256 32e37874â€¦025a). Check both with sha256sum; if the download broke, rerun curl with `-C -`.
- "MOSS-Image Edit" is not an official checkpoint: it is the community LoRA chinoll/Moss-Image-Edit (no license stated
  on its card), repackaged by Comfy-Org. Up to 4 reference images.
- Swarm's Generate tab does NOT use it (its docs: MOSS has no native editing). Use Swarm's Comfy Workflow tab with
  E:\TOOLS\SwarmUI\workflows\moss-image-edit.json (Comfy's official template, file names changed to ours). Its core node
  is TextEncodeMOSSImageEdit (comfy_extras/nodes_moss_image.py) with Autogrow image inputs and the VAE for reference latents.
- VRAM 16 GB: model int8 5.4 GB + text encoder int8 9.7 GB; Comfy offloads the encoder after encoding. Not run yet.
- Dec 7: text encoder finished, both sha256 sums match Swarm's (32e37874â€¦025a, d64f3a68â€¦c4b5).
- Pubbi studio: E:\TOOLS\SwarmUI\pubbi-studio\studio.mjs talks to ComfyUI directly (POST :7821/prompt, upload refs,
  poll /history, fetch /view). The STUDIO prompt (charcoal-blue painted backdrop, soft key left, warm rim right, 85 mm,
  head and shoulders, 1024x1024) and NEG live there; per person: slug, seed, refs (crops), wear (clothes unlike the refs).
  Run: `cd E:/TOOLS/SwarmUI/pubbi-studio && node studio.mjs test-people.json test-1` (refs in pubbi-studio/ref).
- Comfy model names are Windows paths with a backslash (`MOSS\moss_image_...`): write them as String.raw in JS, since a
  bash heredoc turned `\f` into a form feed. The edit node's images input keys are `images.image_0`, `images.image_1`.
- RESULTS Dec 7 (pubbi-studio/test-1..3, test-sanity, test-edit): the pipeline works (sanity: "change only the tie to
  red" returns the exact photo with a red tie), but the edit LoRA keeps identity ONLY by keeping the source pixels.
  "New portrait, keep only the face" (3 prompt variants, latent at ref size, square refs) gave the same generic face for
  everyone. A true edit (background + clothes only) keeps the person but is a derivative of that photo: fine from free
  photos (credit the photographer), not from Getty/AP refs. Truly new likenesses would need a face-identity model.
- sanity.mjs = studio.mjs with a per-person `instruction` field (edit-people.json, sanity.json). Each image ~55-70 s.
- MiniMax H3 Image: RULED OUT Dec 7. Its license excludes the EU, UK, US and Korea, including displaying outputs there,
  and needs written permission above $1M revenue. Download stopped; only its VAE (Models/VAE/MiniMax, 1.2 GB) landed.
- Owner, Dec 7: faces and framing still too close to the originals; wants one fixed pose and framing for everyone.
  Next idea: Comfy-Org's MOSS color/depth control LoRA (loras/moss_image_color_depth_control.safetensors, 313 MB, not
  downloaded) with one studio depth map, combined with the edit LoRA. Identity models (InstantID/PuLID) mostly rely on
  insightface, which is licensed non-commercial.
- Licenses checked on Hugging Face Dec 7: FLUX.2 klein 4B Apache-2.0 (ok), klein 9B non-commercial (no),
  Qwen-Image-Edit-2511 Apache-2.0 (ok; recommended next, Swarm supports it natively: fp8mixed + lightx2v Lightning LoRA),
  Qwen-Image 2.1 research-only (no). Offered to the owner: Qwen Edit 2511 first, klein 4B as fallback; not started.
- Depth test (Dec 7): moss_image_color_depth_control LoRA downloaded (Models/Lora/MOSS); MoGe 3 vitl (MIT) in
  dlbackend/comfy/ComfyUI/models/geometry_estimation. depthmap.mjs made ref/studio-depth.png from an AI-only generic
  portrait (test-1/jack-clark.png, no real person), blurred to ref/studio-depth-soft.png (pose/framing only).
  studio-depth.mjs = studio.mjs + depth LoRA + MOSSImageControl (env END, default 0.6). First run (test-depth/) was still
  going at the handover and very slow: VRAM full (16 GB), >10 min for 3. If test-depth/ is empty, rerun
  `node studio-depth.mjs test-people.json test-depth` in the background, then build test-depth/review.jpg (ref | edit only | edit+pose).
- C: is nearly full (owner): no temp files on C:. Scratch now E:\TOOLS\scratch (pf/ = portrait lookups). ComfyUI's pip
  cache points at E:\TOOLS\pip-cache (python_embeded\pip.ini); the old 8.7 GB C: pip cache was purged.
- Depth test: never finished (stuck swapping on a full GPU); cancelled Dec 7 for Qwen. test-depth/ is empty.
- Qwen-Image-Edit-2511 (Dec 7): repo is now Comfy-Org/Qwen-Image-Edit (old _ComfyUI name redirects; use curl -L).
  Downloading to Models/diffusion_models/Qwen/qwen_image_edit_2511_fp8mixed.safetensors (20.53 GB, bigger than VRAM,
  Comfy offloads), Models/text_encoders/qwen_2.5_vl_7b_fp8_scaled.safetensors (9.38 GB; Swarm sha256 cb5636d8â€¦c0b4),
  Models/VAE/QwenImage/qwen_image_vae.safetensors (done, 253806246 B; sha256 a70580f0â€¦3d1f),
  Models/Lora/Qwen/Qwen-Image-Edit-2511-Lightning-8steps-V1.0-bf16.safetensors (done, 849608296 B; Apache-2.0).
  The background curl dies with the session: resume each with `curl -sSL -C - -o <file> <url>` (urls in TASKS 000a).
- pubbi-studio/qwen-studio.mjs (written, not run yet): picture 1(-2) = person refs, last picture = the studio template
  ref/studio-pose-source.png (AI-made generic portrait) for backdrop, light, pose and framing; cfg 1, 8 steps, euler
  simple, shift 3. Run `node qwen-studio.mjs test-people.json test-qwen`, then a review sheet: ref | MOSS edit | Qwen.
- FLUX.2 klein 4B (owner asked Dec 7, Apache-2.0, ungated): downloading Models/diffusion_models/Flux2/flux-2-klein-4b-fp8.safetensors
  (4070624520 B, from black-forest-labs/FLUX.2-klein-4b-fp8) and Models/text_encoders/qwen_3_4b.safetensors (from
  Comfy-Org/z_image_turbo split_files/text_encoders/qwen_3_4b_fp8_mixed.safetensors; Swarm sha256 72450b19â€¦8f15).
  Uses the Flux 2 VAE already there. Both Qwen and klein curls were running at the handover (they die with the
  session): resume with `curl -sSL -C - -o <file> <url>`. pubbi-studio/klein-studio.mjs written (Comfy klein edit
  template wiring: ReferenceLatent chain on prompt and ConditioningZeroOut, CFGGuider 1, Flux2Scheduler 8 steps), not run.
  Run `node klein-studio.mjs test-people.json test-klein`, then one review sheet: ref | MOSS edit | Qwen | klein.
- KLEIN RESULTS Dec 7 (shown to the owner): klein 4B downloaded and verified (model 4070624520 B; text encoder sha256
  72450b19â€¦8f15 matches). klein-studio.mjs runs 25-40 s per image. With a template that has a face, klein copies that
  face for everyone (test-klein). With ref/studio-template-noface.png (head blanked grey) + prompt "the grey blur is a
  placeholder" (test-klein2): identical pose/framing/backdrop for all, new clothes, faces redrawn; Yanai reads as him,
  Graves plausible, Clark only partly. Best approach so far. Next ideas: second ref per person, seeds to pick from.
  test-klein2/review.jpg column labels are wrong (middle = face template, right = blanked template).
- Qwen-Image-Edit-2511: all downloads finished (model 20533762817 B, encoder 9384670680 B, VAE, Lightning LoRA);
  sha256 of the VAE/encoder not checked yet (Swarm: VAE a70580f0â€¦3d1f, encoder cb5636d8â€¦c0b4). qwen-studio.mjs not run;
  run it with TEMPLATE=ref/studio-template-noface.png. Both scripts write model names via String.raw: check for a
  form-feed (^L in `cat -A`) after any python/bash edit of these files.
- Owner, Dec 7, on test-klein2: the face-blanked klein result is "very good, a very good start"; keep those settings.
  Wants: hair and head shape closer, a closer framing with the head centred (avatars are cropped to a circle), multi-
  reference, and a 3-column sheet: original | Flux | Qwen. Done: ref/studio-template-close.png (face blanked, head
  centred, top of shoulders), prompt now stresses head/jaw/ears/hairline/hair shape (same text in klein-studio.mjs and
  qwen-studio.mjs), Yanai got a 2nd ref (ref/sq-yanai-b.png, side view, GODL). test-klein3/ = klein with all that.
  Qwen run (TEMPLATE=ref/studio-template-close.png node qwen-studio.mjs test-people.json test-qwen) was running at the
  handover; if test-qwen/ is incomplete rerun it. Then build the sheet (ref | test-klein3 | test-qwen, label "AI-generated
  likeness, not a photograph") and show the owner. Not yet looked at: test-klein3 results.
- ROUND 2 RESULTS Dec 7 (shown to the owner, sheet test-qwen/review.jpg = original | klein | Qwen): klein 4B with
  ref/studio-template-close.png is the winner: identical centred close framing, studio backdrop, better hair/head shape
  (Clark much closer, Yanai good, Graves plausible), neutral expressions, 25-40 s each. Qwen-Image-Edit-2511 lost:
  ignored the backdrop (plain grey), copied Clark's original face, generic Graves, and drew Yanai's two refs as two
  people; 90-145 s each. Recommended to the owner: klein only, 2-3 seeds per person to pick from, optional light smile;
  Qwen files (~31 GB) can be deleted if the owner agrees. No batch, no database change.
- ROUNDS 3-4 Dec 7 (owner: klein is closest; also match weight, head shape, hair, and keep sunglasses/eyewear):
  a general "same eyewear" sentence put glasses on Jack Clark (test-klein4), so the prompt now takes a per-person
  `look` field (build, face fullness, hair, eyewear incl. "no glasses") in test-people.json (test-klein5, shown to the
  owner): Yanai and Graves (aviators back) clearly closer; Clark's face still too lean. The batch recipe so far:
  klein-studio.mjs + TEMPLATE=ref/studio-template-close.png + per-person refs (1-2), wear, look; then 2-3 seeds per
  person for the owner to pick. Next (not started): seeds for Clark, then the owner's go for the batch.
- ROUNDS 5-6 Dec 7 (owner picked Clark r2, Graves r4, Yanai r2; wanted more weight influence and a bright studio
  backdrop that stands out, with a soft glow/vignette). ref/studio-template-bright.png = the close face-blanked
  template with the person cut out via the depth mask and put on a painted pale blue-grey backdrop (white glow behind
  the head, darker vignette). With only that template klein copied the refs' backgrounds (test-klein6); the prompt now
  names the backdrop and forbids anything from the refs' backgrounds, and puts body weight first ("never make them
  slimmer"). test-klein7 (shown to the owner): bright studio for all, Clark heavier (still not as round as his photo).
  CURRENT RECIPE: TEMPLATE=ref/studio-template-bright.png node klein-studio.mjs <people.json> <out>; per person: slug,
  seed, refs (1-2 square crops), wear (clothes unlike the refs), look (weight/build first, hair, eyewear or "no glasses").
- ROUND 7 Dec 7 (test-klein8, shown): per-person body-width template (ref/studio-template-bright-w1.1/1.2/1.3.png, the
  bright template stretched sideways; `template` field per person) makes heavier builds stick (Clark much closer);
  STEPS=4 halves the time (15-21 s) with no visible loss. Recipe = CURRENT RECIPE + template width per person + STEPS=4.
- ROUND 8 Dec 7 (test-klein9, shown): owner liked Yanai's round-6 pose (body slightly turned) for all and found the
  round-7 widths too fat. ref/studio-template-turn.png = test-klein7/tadashi-yanai.png with the head blanked
  (+ -w1.08/-w1.15 widened copies); people use template per person (Clark w1.15, Graves w1.08, Yanai none), STEPS=4.
  Result: shared turned pose, heads a bit larger than round 7; Clark and Graves may still be too broad: next try
  smaller widths (Clark 1.08, Graves 1.0) if the owner agrees.
- ROUND 9 Dec 7 (test-klein10, shown): owner: all too wide. No widening changed almost nothing, so the breadth comes
  from the turned template (Yanai's broad body) and the look words ("chubby, heavy-set", "solid build"). Next (not run):
  a ~0.9-wide copy of ref/studio-template-turn.png for all, Clark "slightly chubby", Graves "average build".
- ROUND 10 Dec 7 (test-klein11, shown): per-person silhouette template ref/template-{clark,graves,yanai}.png from
  each person's own MoGe depth (depth-of.mjs SRC= OUT=), flood-filled from the face, scaled so head top 0.08W and
  shoulder line 0.58W, head centred, shear 0.06, body dark grey, head grey, on the bright backdrop. Graves' depth is
  cluttered (flagpole, arm), so his right side is mirrored. Prompt now says the grey shape is their own outline
  (weight sentence dropped; old prompt kept in klein-studio.r9.mjs). Result: builds match the originals, no longer
  too wide; but all face front: the 0.06 shear does not make the turned-shoulder pose (try rotating the silhouette).
- ROUND 10b Dec 7 (test-klein12, shown): owner liked round 10 but Graves' body was mangled by the flagpole. His
  template is now redrawn clean: egg-shaped head at his measured width, neck column, a smooth symmetric body from his
  unblocked side's widths (median-smoothed, widening only, sides capped below the shoulders). Old one kept as
  ref/template-graves-r10.png. Use this redraw for any person whose photo is blocked by objects or arms.
- BATCH Dec 7 (owner asked: 3 variations per person, picker with regenerate). In pubbi-studio:
  studio-lib.mjs (upload, run, depth, portrait(p, template, {seed, variant})), template.py (auto template from a depth
  map: flood fill from a chest point, default 0.5,0.7, neck = narrowest row, head top 0.08W, neck 0.52W, head and body
  made upright and symmetric; writes -thin -match -thick at body width 0.88/1.0/1.14), batch.mjs (batch/refs/<slug>/
  -> batch/work/<slug>/depth+templates -> batch/out/<slug>/{thin,match,thick}.png, skips existing; people.json keeps
  wear, look, seeds, optional `chest` point), server.mjs + picker.html (http://localhost:8095: originals, 3 tiles, Use
  this -> batch/choices.json, New version = new random seed, change clothes/look and remake all three). ~15-25 s each.
  A bad outline: set `chest` in people.json and delete batch/work/<slug>. klein-studio.mjs is the older one-off runner.
- Writing Windows paths from Python in a bash heredoc: \b, \r, \t turn into control characters; use forward slashes.
- FULL BATCH Dec 7: server.mjs is now the batch runner (queue in the server, page shows all 300 with a feed;
  batch.mjs CLI still works). finish.py = camera finish (unsharp 1.4/70, R/B scaled 1.0016/0.9984, grain sigma 4.5),
  applied in variant(). Refs for people with a Commons portrait: downloaded with the project UA, 1.5 s apart
  (E:/TOOLS/scratch/get-refs.py). The first klein run after MoGe takes longer (model swap on 16 GB GPU).
- VISION Dec 7: see() in studio-lib.mjs = Qwen 3.5 9B (MOSS encoder) via TextGenerateV2 + PreviewAny, ~15 s a call,
  output {eyewear, clothes}. describe.mjs = one pass for all (avoids swapping with klein each person). No negative
  prompt with klein distilled (CFG 1); steer with positive wording only, and never mention glasses unless needed.
- STUDIO PAGE Dec 7 (late): restore.py refills empty boxes from ComfyUI's kept outputs (last 3 per person sorted by
  body width). Find (another) photo = Commons search or pasted link -> /api/ref replaces refs, rebuilds outline and
  vision notes, queues 3 new pictures. Restarting server.mjs empties the queue: press Generate everyone after.
- SPEED Dec 7: ImageScaleToTotalPixels for refs + template at 0.25 MP (refMp in portrait()) halves the time; 512 px output looks warmer and softer, keep 1024.
- SETTINGS Dec 8: batch/settings.json (style, size, steps, refMp) set from the page bar, read per picture in variant(); STYLES in studio-lib; p.prompt and p.negative per person (prompt-only since Dec 8: the old CLIPTextEncode + CFG 2 path made faces generic, e.g. Musk; never put CFG above 1 on klein distilled; A/B in E:/TOOLS/scratch/likeness); the name is out of the prompt.

ARM BANDS (Dec 8): template.py build(..., arms=True) draws a lighter band down each body side. Tested on Chesky, Musk, Duffield (seeds 42, 7): no visible change; arms follow the reference photo pose (crossed arms, full body), not the template. Default stays off. Broken templates (head detection fails, scale 3-4: Horowitz, Gilbert, Kurtz) cause the grey ghost shapes, a separate fix.

USER PROMPT (Dec 8): a filled "Add to the prompt" replaces the vision clothes sentence ("They wear their own style of clothes. Follow this note, which wins over the photos only for what it names: ...") and the negative is also written as "Leave out: ..." in the positive. Before, the stale vision clothes outvoted both. Wording "above anything in the photos" made faces drift (hair on Bezos); do not use it. server.mjs work() reloads people.json before saving, so a photo swap during another job is not undone (that is how Bezos, Musk and Rausing kept stale vision notes; cleared). The model sometimes adds hair to bald people at random; a "completely bald" note fixes it. Vision has no HAIR line yet.
LEAVE OUT (Dec 8): applyLeaveOut() drops vision eyewear ("glass|spectacle|eyewear" in the note) and any clothes item the note names before the prompt is built, in portrait() and fighter(); before, "They wear glasses" outvoted the negative.

EYES (Dec 8): fixed prompt sentence after the eyewear one ("perfectly round irises and round pupils, both eyes looking straight at the camera together, clean whites, crisp eyelids and lashes, a small catchlight"). Tested Musk and Buffett, 3 seeds each (E:/TOOLS/scratch/eyes): clearly crisper, rounder eyes, including behind glasses. Eyes look a touch more open.

POSE SKELETON (Dec 8): no DWPose/OpenPose preprocessor installed (only built-in SDPose nodes, need a model). Hand-drawn OpenPose-coloured head-and-shoulders skeleton on black as an extra reference (E:/TOOLS/scratch/pose): Duffield turned frontal with arms down but stayed half-body, Chesky kept crossed arms, Musk got narrower and smaller. Weak and mixed; not adopted. The reference photo pose wins.
EYES v3 (Dec 8): the long eye sentence widened everyone's eyes (owner: some no longer look like themselves); "keep how open their eyes are" still widened. Live now: only "Their eyes are in sharp focus, with a small catchlight in each." Buffett looked natural; Musk test lacked his vision notes, so not a fair check.
PROMPT FIELDS (Dec 8): the page saves "Add to the prompt" / "Leave out" on blur or Enter via /api/prompt (no generating); typed text survives live redraws (drafts + focus kept); jobs no longer carry prompt text, each picture reads the latest saved prompt; work() writes back only seen, its seed, wear, look.

CLOSER CROP (Dec 8, scratch only, E:/TOOLS/scratch/crop): template.py build() now takes top_at/neck_at (defaults 0.08/0.52 = live unchanged). Tested top_at=0.09 neck_at=0.63 plus "(cropped at mid-chest, even if the photos show more of the body)" in the pose wording: about 20% closer, good on Bezos, Musk, Buffett, Forrest. Duffield (full body) and Chesky (crossed arms) did not move, also not with 0.10/0.72, a cropped reference or no name. CAUSE: the vision clothes text: "dark long-sleeve sweater, arms crossed", "gray polo shirt, jeans". With only the upper-body garment both came out as clean close head-and-shoulders (2 seeds each). Fix to roll out on the owner's yes: see() asks for upper-body garments only (no pose, no trousers or shoes), re-describe everyone WITHOUT deleting pictures, closer template defaults, remake.
ARMS RELAXED wording (Dec 8, scratch/crop/arms.jpg): adding "arms relaxed at the sides" with the vision notes unchanged: Chesky still crossed arms, Duffield arms down but still full body (jeans), Musk closer and good, Bezos came out smaller. The wording does not beat the vision clothes text; the upper-body-only clothes fix is what works.

HAIR (Dec 8, live): see() returns hair (third line HAIR, max_length 120). Prompt: plain "bald"/"completely bald"/"shaved head" -> "They are completely bald, with no hair on top of the head"; anything else (e.g. "bald with short grey hair on sides") -> "Their hair: ..., as in the photos." Tested (scratch/hair): Bezos bald on 3 seeds that had given him hair; Ballmer keeps side hair; Yanai unchanged. describe.mjs rewritten: describes everyone whose seen has no hair, reloads people.json before each save, NEVER deletes pictures (log batch/describe-hair.log).
NO NAME (Dec 8, owner): name removed from the prompt; with vs without (5 people x 2 seeds, scratch/hair/name.jpg) nearly identical, never worse without.

CLOSER CROP ROLLED OUT (Dec 8, owner yes): see() v2 asks upper-body garments only (no pose, arms, trousers, shoes) and returns v: 2; describe.mjs re-describes everyone whose seen.v is not 2 (log batch/describe-v2.log; rerun if stopped). template.py defaults top_at 0.09, neck_at 0.63; pose wording "(cropped at mid-chest, even if the photos show more of the body)". Old templates kept as batch/work/<slug>/old-template-*.png (492 files); new ones build on the next picture. Checked Chesky, Duffield, Bezos x 2 seeds (scratch/rollout/check.jpg): close, no crossed arms or jeans, Bezos bald. Pictures not remade; the owner presses Re-generate.
Vision parse (Dec 8): the model sometimes answers three bare lines without EYEWEAR:/CLOTHES:/HAIR: labels; parseSeen() in studio-lib.mjs falls back to line order (assert test: E:/TOOLS/scratch/rollout/parse-test.mjs). describe.mjs also redoes anyone with v 2 but empty clothes.
FIGHTER (Dec 8, live): VARIANTS = match + fighter (thin/thick dropped by the owner; old files stay). fighter() in studio-lib.mjs: refs + batch/fighter-template.png (klein text-to-image base, seed 4 of E:/TOOLS/scratch/fighter/base.mjs, head blanked by a grey ellipse 370,10,670,395; unblanked base is batch/fighter-base.png). The template sets pose, backdrop and style for everyone; the reference pose never wins. An OpenPose stick figure was weak earlier, so the "skeleton" is this full template. Settings size/steps/refMp apply; the style dropdown does not. Never use the owner's Street Fighter reference image as an input (copyrighted character); the style is described in words. edit() is the shared klein graph for portrait() and fighter().
FIGHTER v2 (Dec 8, live): owner's second reference = 1990s arcade cel-shaded promo art. batch/fighter-template.png is base seed 23 (prompt in E:/TOOLS/scratch/fighter/v2; head blanked by ellipse 315,25,680,445); v1 kept as fighter-template-v1.png. fighter() prompt describes the style in words. finish.py is skipped for fighters (grain dirtied the white). Profile heads cost likeness (Musk, Bezos weak); a three-quarter head is the next thing to try.
BACKDROPS (Dec 8, live): settings.backdrop = a file in batch/backgrounds or null; templates(p, bg) returns a path prefix and caches template@<bg>-*.png; backdropImage() = edit() with no refs and no template (text-to-image). Prompt says "seamless ... no floor, no paper edges" (without it klein drew studio paper edges and a floor line). Fighters ignore the backdrop.
FIGHTER v3 (Dec 8, live): the owner picked base seed 21 of the v2 prompt (ComfyUI fighter-base_00009_: normal-sized hands, five fingers) over seed 23; head blank ellipse 330,25,695,445; prompt turns the head only slightly right with the eyes into the camera (profile heads lost likeness). Sheet batch/fighter-round3.jpg.
BROKEN TEMPLATES FIXED (Dec 8): template.py pick() tries the given chest seed, then SEEDS higher up toward the face, and keeps the first mask that passes measure() (head in the top 45%, neck 1.0-1.65 head widths below the top, shoulders widen below the neck, body at least 1.5 head widths). Nothing passes = FLAG + the standard outline from generic-depth.png (Bill Gates). Scan everyone: `python outline-scan.py` in pubbi-studio (slow, ~5 min); 15 flagged in batch/flagged-outlines.txt (group shots, cut-off shoulders, caps: better reference photos fix them). Long hair still gives a big grey head blob (Julia Koch, Laurene Powell Jobs, Miriam Adelson); Lorentzon's banner photo and Kroenke's cap stay odd. Old logic backup: E:/TOOLS/scratch/tpl/template.py.backup.
FIGHTER v5 (Dec 8, scratch E:/TOOLS/scratch/fighter/v5): realistic first, then img2img repaint (same latent, SplitSigmasDenoise) lines up pixel for pixel; the cartoon template pulls any "fighter" prompt toward anime unless it says "a real studio photograph ... copy the framing and pose only". Owner tests: one person, about 3 strengths, then ask.
FIGHTER v4 (Dec 8, scratch only, E:/TOOLS/scratch/fighter/v4/lib.mjs): owner liked v3 pose and face, wants more realism and clothes in the reference colours. Mild "semi-realistic" wording barely moved (template style wins); what works: "take only the pose, framing, outfit shape and white background from the template, not its cartoon drawing style ... almost photographic digital painting ... no black outlines, no cel shading", plus top + wristband recoloured from p.seen.clothes (wristband "one solid accent colour", else rainbow stripes). Sheet batch/fighter-round4.jpg. LIVE Dec 8 (owner loved it): studio-lib.mjs fighter() = the scratch version (pre-v4 backup E:/TOOLS/scratch/fighter/v4/studio-lib.before-v4.mjs); checked with Buffett via /api/regen (pinstripe top, realistic).
FIGHTER v6 (Dec 8, LIVE): fighter() = portrait method with a fixed pose: template batch/fighter-pose.png (flat grey boxer figure + grey head oval, made from fighter-template.png), refs = first photo + out/<slug>/match.png at >=0.5 MP, own expression, same small head turn for everyone (15 degrees lost likeness and the eyes). Then paint() repaints it img2img (SplitSigmasDenoise, settings.paint, page 'Fighter paint') with the calligraphy-brush prompt; fighter-real.png is kept for the page divider. Seeds vary a lot in likeness (Gates: 42 good, 7/21 weaker); ink flecks on arms can still appear. Backups of the pre-v6 files: E:/TOOLS/scratch/fighter/v5/*.before-v6.*. Test runner: v5/live-test.mjs <slug> <seeds>.
FIGHTER v4+brush (Dec 8, LIVE, replaces v6 on the owner's ask): fighter() = v4 again (fighter-template.png, photos only; the studio portrait as an extra ref brought its suit and tie in), then paint() adds rough calligraphy brush outlines keeping the painting (BRUSH prompt 'keep image 1 exactly, only add outlines'), studio portrait as paint's likeness ref. Page setting 'Fighter brush outlines' 0.55/0.65/0.75 (0.75 starts ink blobs). On the owner's Buffett sample 0.65 is right (scratch v5/owner-buffett-*.png). Problem left: v4 step 1 varies by seed, new runs often look more cartoon (clean black lines) and Gates' likeness is weak; v6 (scratch v5/studio-lib.v6.mjs) gave better likeness but a frontal pose.
OUTLINE COLOUR (Dec 8, live): owner liked paint 0.5 (v5/v4brush.jpg panel 2) but black lines too harsh. Prompting 'outlines in a deeper shade of the colour' does nothing (and greyed the hair). Works: tint_lines.py in pubbi-studio after paint(): median filter (window = width/45) gives the colour beside each line, dark pixels blend toward that colour x 0.55. Settings now Light 0.45 / Medium 0.5 / Strong 0.6. Test: v5/tinted-test2.jpg.
FIGHTER photo+paint+cut (Dec 8, LIVE): fighter() asks for "a real photograph ... not a drawing" (the old "realistic digital painting" wording came out as a drawing, so the page's Realistic half was already stylized); BRUSH now repaints the photo as painterly key art plus outlines (Musk at 0.6: scratch regress/fix/sheet3.jpg). Then mask() (BiRefNet) of fighter-real.png, and cut.py puts that one alpha + a bottom fade (from 72%) on BOTH fighter-real.png and fighter.png, so the divider lines up. Backups: scratch regress/fix/*.before.mjs.
PORTRAIT POSE (Dec 8, LIVE): the template comes from the photo's own depth, so portraits copied the photo's head tilt. A sentence "a new photo ... head upright and level, face straight to the camera ... whatever the head angle and expression in the photos" fixes it without losing likeness (Musk, Gates, Buffett: regress/fix/sheet2.jpg). Reference size 0.25 vs 0.5 made no difference.
SWAPPED PHOTO = BAD LIKENESS: a worse reference (Find another photo) is the first suspect when likeness drops; ComfyUI keeps each run's graph in its PNG (scratch regress/meta.py prints prompt + settings).
- RECIPE (owner, Dec 8): closer crop stays; settings.json size 1024, refMp 1 (set via /api/settings, read per picture, no restart). 768/0.5 weakened likeness. Likeness still varies by seed (New version uses a random one).
- EYE SENTENCE REMOVED (owner, Dec 8): the 'eyes in sharp focus, catchlight' line is out of portrait(); owner sees it as a likeness problem. Don't add eye wording back.
- FIGHTER = OWNER'S PICK (Dec 8, LIVE): Musk painted_00022_ is the reference. Step 1 fighter(): 'realistic, almost photographic digital painting' wording (not 'real photograph'), refs at 0.5 fixed in batch.mjs; step 2 paint() BRUSH = 'Keep image 1 exactly as it is painted ... only add rough outlines', denoise 0.5, 6 steps; tint_lines.py no longer run (file kept). cut.py fade stays. Pre-revert copies: E:/TOOLS/scratch/regress/*.before-fighter-revert.mjs. Read any picture's recipe: python E:/TOOLS/scratch/regress/meta.py <ComfyUI output png>.
- OUTLINES FIRM (owner, Dec 8, LIVE): 'loose, dry, fray' brush wording gave faint or stray strokes; BRUSH now asks for unbroken outlines on the edges (thicker silhouette, finer inside), settings paint 0.6. paint() takes an optional text for tests (E:/TOOLS/scratch/outline/t.mjs, sheet.jpg, seeds.jpg).
- OUTLINE EVERY FIGHTER (owner, Dec 8, LIVE): the one-step klein painted outlines on some seeds and none on others, so
  batch.mjs runs outline.py on the fighter right after fighter(), before mask + cut (system python). It keeps the picture's
  painted lines but blends them at most halfway to a deeper shade of the colour beside them (median filter, x 0.55), and draws
  the same faint line along the strongest 1/10 of the figure's edges (difference of 1.2 px and 4 px blurs). Covers 2.7-6.9 %
  of the figure, mean change 1-2/255. The 15 existing fighters were rewritten in place (originals in
  E:/TOOLS/scratch/outline-fix/<slug>-before.png); before|after sheet E:/TOOLS/scratch/outline-fix/sheet.jpg. Strength = the
  script's second argument (0.5). Owner has not judged it yet.
- FIGHTER ONE STEP (owner, Dec 8, LIVE): owner's best = Musk klein-elon-musk_00181_ = fighter() alone. batch.mjs makes fighter.png directly (refs 0.5), then mask + cut.py; no paint pass, no fighter-real, no divider or outline setting on the page (paint() and BRUSH deleted from studio-lib; pre-change copies E:/TOOLS/scratch/regress/*.before-single-fighter*). Seen once: a seed put a collar and tie on the tank top (suit colours in the prompt).
- PORTRAIT POSE v2 (owner, Dec 8, LIVE): not a mugshot: three-quarter pose (body angled, face nearly straight on, a few degrees turned, eyes just beside the lens) + soft editorial key light sentence; body sentence lets the body turn. Stronger "turn" wordings over-turn into profile (E:/TOOLS/scratch/pose/sheet*.jpg, t.mjs). Body side varies by seed.
- PORTRAIT POSE v3 (owner, Dec 8, LIVE): owner liked test soft1-42 (klein-elon-musk_00190_) but wants the body angled the SAME way as the face: pose sentence now 'face turned just a few degrees toward the right of the picture ... shoulders and chest turned the same way, slightly more' (pose/sheet4.jpg same2). Turn size still varies by seed (some runs turn the head further).
- PORTRAIT POSE v4 (owner, Dec 8, LIVE): owner's pose = Bezos klein-jeff-bezos_00073_ (v3) with the head more toward the camera: shoulders angled to the right of the picture, face almost straight at the camera with a hint of the same turn; body sentence lets the body turn. Square-on 'rotated five degrees' wording was tried in between (still over-turned on some seeds). Tests: E:/TOOLS/scratch/pose/t2.mjs <slug> <seeds>, sheet8.jpg. Pose still varies by seed. Likeness (Musk) is the open problem; model options were put to the owner.
- THIN TEMPLATE (owner, Dec 8, LIVE): studio portraits (variant match) now use the person's -thin.png body template (batch.mjs), not -match.png.
- CHECKER (owner, Dec 8, LIVE): picker.html shows fighter tiles and the bigger view on a light/medium grey checkerboard (img.checker, #E5E5EA/#B8B8BD) so the cut-out edges show.
- BACKDROP PROMPT (owner, Dec 8, LIVE): backdropImage() sends the owner's text plus only 'No people, no text, no logos.' (the studio-paper/no-horizon wrapper limited scenes). Checked: a beach sunset with horizon generated.
- PULID (Dec 8, scratch only, NOT live): ComfyUI_PuLID_Flux_ll + FLUX.1 dev fp8 (Models/diffusion_models/Flux1) + t5xxl fp8 + clip_l + VAE/Flux/ae. Needed: facenet-pytorch --no-deps, insightface 2.1, and a patch in PulidFluxHook.py (pulid_forward_orig accepts timestep_zero_index; newer ComfyUI passes it). Test E:/TOOLS/scratch/pulid/t.mjs <slug> <seeds> (A = FLUX.1 txt2img + PuLID, B = live klein portrait repainted at 0.6 + PuLID), sheet.jpg. ~45 s per picture (first load ~77 s). B gave the strongest likeness (Musk clearly him); PuLID copies the photo's expression (Ellison's open mouth).
- COMFY PORT: SwarmUI moves ComfyUI up one port per backend restart (7821, 7822, ...); studio-lib.mjs comfy() probes 7821-7830. Restart backends: POST :7801/API/GetNewSession, then /API/RestartBackends {session_id}.
- FIND UP TO 3 (owner, Dec 8, LIVE): Find another photo = 'Photos of <name>' dialog: current photos start chosen, choose search results or pasted links, max 3, first = main photo (pose, template, PuLID ref); 'Use these photos' posts /api/ref {slug, urls:[link | 'keep:<file>']}; server fetches and checks all before replacing refs/<slug>/1..n. Verified: CDP test E:/TOOLS/scratch/cdp/find-test.mjs (no confirm), refusals for 0/4 items, missing keep, file: links, path tricks. Not verified: a real confirm.
- PULID LIVE (owner, Dec 8): batch.mjs runs studio-lib pulid() after portrait() for the studio style when settings likeness != 'off' (Settings 'Face likeness boost', default on). Uploads use per-person names (<slug>-ref, <slug>-klein). Output keeps the klein size (owner's 512 now). Checked: Musk + Ellison remade (E:/TOOLS/scratch/pulid/live.jpg), ~45 s each; Ellison copies his photo's open mouth (needs a calm photo or tuning).
- BOOST SPEED (Dec 8, measured, nothing changed live): Musk at 512: klein 8 s; boost 27-35 s when ComfyUI reloads FLUX.1 dev/T5/PuLID/EVA/insightface (most runs: ComfyUI's RAM-pressure cache drops them, only ~11 of 32 GB RAM free); boost fully cached = 6.5 s at 8 steps. 8/10 steps look like 20 (E:/TOOLS/scratch/speed/sheet.jpg, t.mjs). So loading dominates, not steps. Offered: 8 steps + batch klein-first then boosts; or one model for both (FLUX.2 klein 9B test).
- BOOST JOB (owner, Dec 8, LIVE): pulid() 8 steps. Portrait job writes the klein match.png + out/<slug>/match-klein.png and returns {boost:true}; server queues a 'boost' job (end of queue for Generate jobs marked batch:true, front for New version / photo change); boost repaints match-klein.png -> match.png, then finish.py. Page shows boost on the portrait tile (tileOf). Timed 3-person Generate: portrait 7-9 s, fighter 13 s, boosts 29 s (first, loads FLUX.1 dev) then 14 s each (E:/TOOLS/scratch/speed/batch3.jpg). Old portraits of Abigail Johnson, Karp, Mordashov kept in E:/TOOLS/scratch/speed/old/. batch.mjs CLI run does not do boosts.
- ONE PASS TEST (owner asked, Dec 8, scratch only): FLUX.1 dev + PuLID txt2img, no klein (E:/TOOLS/scratch/pulid/one.mjs <size> <steps> <slugs>; one-sheet.jpg vs current studio). Faces all near front-on (direction problem mostly gone), likeness close to klein+boost (Karp weaker), Ellison still open-mouthed despite 'closed mouth'. Time 50-66 s at 1024/20 and still 44-55 s at 768/12: the cost is per-person setup (PuLID re-applies the model patch + face analysis on CPU each new person), not steps. Not live. Next idea if wanted: insightface on CUDA (onnxruntime-gpu) and check why the patched model reloads.
- BOOST 4 STEPS / OIL (Dec 8, scratch E:/TOOLS/scratch/oil, sheet.jpg): boost at 4 steps ~10 s vs ~24 s at 8, faces hold up. Oil wording at denoise 0.6 barely paints (needs a higher denoise or klein's oil style first). Mistake in that test: for Musk, Karp, Johnson the 'latest klein-<slug>' output was the FIGHTER (fighters share the klein-<slug> prefix), so it accidentally showed the boost on fighters: likeness much better, the cartoon look turns realistic. Only Ellison's row is a portrait.
- BOOST 4 + OIL (owner, Dec 8, LIVE): pulid() 4 steps with an oil-painting lead-in to the prompt. Checked on Ellison: portrait 10 s + boost 21 s (first load), soft painterly look (E:/TOOLS/scratch/oil/live.jpg). PRONOUNS (owner): use he/him or she/her, never they; gender is not recorded: plan = add 'PERSON: man or woman' to see() (re-describes automatically when missing), then a pronoun helper in portrait(), fighter(), pulid() prompts (11 they/their/them in studio-lib).
- BOOST REVERTED (owner, Dec 8): 4 steps + oil lead-in was too noisy; pulid() back to 8 steps, photo prompt (live, server restarted idle). Not re-checked by a new picture.
- REDO PART (owner, Dec 8, LIVE): bigger view has 'Redo part' (drag a rectangle + prompt) and Undo. POST /api/redo {slug, variant match|fighter, box, prompt} queues a 'redo' job at the front; redo.py crops a square (1.5x box) to 1024, klein edit() with only the crop, pastes the box back feathered (alpha kept for fighters); <variant>.prev.png holds the previous version, POST /api/undo swaps. Verified: Ellison mouth closed (E:/TOOLS/scratch/redo/larry-before-after.png), undo byte-identical, validation errors. Not verified: page buttons clicked in a browser, fighter redo through ComfyUI, keyboard marquee (none).
- BACKDROP FIRST (owner, Dec 8, LIVE): batch.mjs puts the backdrop on the klein picture right after portrait(), before the boost, so the PuLID repaint blends hair edges and skin tone (laid on after, it read as a cutout). Checked on Musk: E:/TOOLS/scratch/bgfirst/cmp.jpg (left old, right new). Server restarted idle.
- BACKDROP IN REFS (owner, Dec 8, LIVE, replaces BACKDROP FIRST): batch.mjs refsOn() cuts the person out of each reference photo (BiRefNet mask) onto the chosen backdrop, cached as work/<slug>/<slug>-ref<i>@<bg> (file name = ComfyUI upload name), and klein gets those; no backdrop pass after. Checked: E:/TOOLS/scratch/bgfirst/refbg.jpg (left old refs, right new) and live.jpg (Musk via variant(), before/after; his old picture is musk-before.png).
- LOCKS + LIVE BLUR (owner, Dec 8, LIVE): batch/locks.json {slug: [tiles]}; server refuses regen/redo/undo/ref/prompt on locked, work() skips them. Progress comes from ComfyUI's websocket (broadcast because studio prompts have no client id): klein 0-35%, boost 35-95%, others 0-90%, finishing = the rest; blur 18px -> 0 at 90%. MiniMax H3 Image installed (w4a8 + nvfp4 encoder), test graph E:/TOOLS/scratch/minimax/portrait-api.json; Pubbi's image tool answered "invalid port value" to every params.workflow call.
- Dec 8: the shimmer + sparkle sweep is back on tiles being made (spans .shine/.sparks inside .gen, over the blur); the AI-likeness line moved from each tile to one line with an info icon under the prompt fields.
- Dec 8: Original photos are one slideshow per person (.refs: arrows + dots only with 2+ photos, slideAt keeps the slide across redraws; img[hidden] needs its own display:none because .tile img sets display:block).
- Dec 8 (late): prompt fields sit above the pictures; the three tiles fill the row (3 columns, 1 under 560px); tile buttons and the person-wide Generate/Re-generate row fill their width. Re-generate all skips locked pictures (server filters them, 409 only when all are locked) and reads "Re-generate the unlocked picture" then. Slideshow arrows match the dots (dark frosted, white chevrons). Backups: E:/TOOLS/scratch/picker.html.bak4, server.mjs.bak2.
- Dec 8 (evening): MiniMax H3 wired in as Settings > model "minimax" (studio-lib minimax(); edit() hands over when model is minimax). The template must be <Picture 1> (the picture it edits) and it needs an explicit "paint over every flat grey shape" line, else the grey body stays (scratch/minimax/out t0-t2). Musk 2048 px, 6 steps: ~100 s each, model warm. The Dec 7 VAE was truncated (1.156 of 1.168 GB): re-fetched, sha256 matches HF. Test script: E:/TOOLS/scratch/minimax/try.mjs <slug> [size] [steps].
- Settings moved to a wide dialog (cog) with model, seed (empty = random; fixed seed wins in batch variant()), MiniMax size/steps, boost denoise/weight/steps (presets fill them); log is a dialog (icon); header is one row. Seed shown under each picture, click = use it.
- comfy() remembers the last ComfyUI port and waits up to 30 s for it: with a 1 s probe, MiniMax model loading made every studio job fail as "ComfyUI is not running" (Dec 8).
- Boost (FLUX.1 PuLID) is skipped when Settings model is minimax: owner found it made MiniMax faces less like the person (Dec 8). Fighters never had the boost; on minimax they run MiniMax at mmSize.
- MINIMAX FIGHTER STYLE (owner, Dec 8, LIVE): fighter() picks its look line by model: klein keeps the realism push (it slides toward cartoon on its own); minimax gets "stylised fighting-game key art: bold black ink outlines, soft cel shading, saturated colours ... clearly a drawing", because MiniMax obeyed the realism text literally and made a photo (Walton). Musk seed 42 at 1024: E:/TOOLS/scratch/minimax/fighter/sheet.jpg (left old, right new), ~80 s each; test t.mjs [seed]; backup studio-lib.before-mmfighter.mjs. Server restarted idle.
- MINIMAX FIGHTER SEMI-REAL (owner, Dec 8, LIVE, replaces the cel line above): owner's reference = a klein Musk fighter (semi-realistic painting, thin soft brown contours, blended shading, glossy highlights, muted colours). MiniMax look line now describes that. Musk seed 42: E:/TOOLS/scratch/minimax/fighter/sheet2.jpg (reference | cel | now): close; still darker and moodier, top pure black not charcoal, fewer visible contour lines. Cel version kept as E:/TOOLS/scratch/minimax/studio-lib.cel.mjs; test t2.mjs <label> [seed]. Server restarted idle.
- FIGHTER STYLES (owner, Dec 8, LIVE): studio-lib FIGHTER_STYLES (Painted = default, Painted anime, Anime, Arcane look, Borderlands look, Marvel comic, DC comic, Stylised 3D); p.fstyle = a name or the owner's own words; empty = klein realism / MiniMax Painted. Page: Fighter style field above the fighter column (input + arrow-only select + link/unlink sync toggle; sync state in localStorage 'fstyleSync'); POST /api/prompt {slug, fstyle, all}. Owner had sync on with Borderlands for all 184 when tested: a test with sync on overwrites everyone, so check the toggle first. Sheets: scratch/minimax/fighter sheet3/4.jpg, bright.jpg.
- MiniMax fighter time: ~85-100 s is MiniMax itself (12.5 GB model + 15.7 GB Qwen3-VL 32B encoder do not both fit the 16 GB GPU and swap every job); mask 2 s, outline.py ~0. outline.py now skipped on minimax (its thick line reddened faces and eyes).
- Painted lighting pushed to high-key (try 2 in bright.jpg); studio portrait prompt: softbox key front-left + fill + rim light from behind right (checked: scratch/minimax/light.jpg).
- PAGE (Dec 8): notices are toasts bottom right (#toasts popover, check/alert icon); one custom tooltip (#tip popover) replaces every title and labels icon-only buttons, found via elementFromPoint so disabled buttons work; AI-likeness line sits under Re-generate all. Backups: scratch/minimax/*.before-*.
- PAINTED BRIGHTER (owner, Dec 8, LIVE): owner liked the original Painted, not the high-key rewrite; Painted is back to the pre-light wording (scratch/minimax/studio-lib.before-light.mjs) plus one sentence asking for a little brighter front key light. Linked fighter style now editable on locked people too (styleOff in picker.html); style field and arrow joined with flat inner edges.
- FIGHTER STYLE CONTROL (owner, Dec 8, LIVE): a plain dropdown of the presets (each maps to its FIGHTER_STYLES text, read at generation time); a text field appears under it only for Custom (pick()/customField()/customOpen in picker.html). Slowness: fighter and portrait share the MiniMax graph; ~85 s is the 32B text encoder (15.7 GB) and UNET (12.5 GB) swapping on the 16 GB GPU, while progress shows 0% because only sampler steps report.
- MINIMAX BATCH SWAPS (owner, Dec 8, coded, not live yet): encode pass saves conditioning via core SaveConditioning (output/) -> moved to Models/Embeddings (ConditioningLoader reads embeddings), latent via SaveLatent -> ComfyUI/input (LoadLatent reads input). MiniMaxH3ImageConditioning's LATENT is just zeros [1,24,1,h/16,w/16]. ComfyUI skips a repeated identical save (cached), so a missing new file is fine when the kept one exists. Tile label "Loading models…" comes from 'executing' events before the first 'progress'.
- NEUTRAL TEMPLATE (Dec 8, scratch only): owner saw all fighter styles look alike; cause = MiniMax edits <Picture 1> (the comic template) and keeps its drawing style; denoise is already 1.0, so more noise cannot help. Test: scratch/fighter/neutral (clay mannequin template, cmp.mjs). Not live.
- FIGHTER EYE RULE (owner, Dec 8, LIVE, permanent): fighter eyes get exactly one specular dot, small and white, top left of the iris as the viewer sees it, same spot in both eyes, no other reflections. Fixed sentence in fighter() (applies to every style and Custom); the Anime and Painted anime styles no longer ask for "catchlights". Portraits keep no eye wording (see EYE SENTENCE REMOVED).
- STYLE PICTURE (owner idea, Dec 8, coded, untested): p.fstyleImg under batch/styles; fighter() adds it as the picture after the person's photos so the template stays last (MiniMax at() maps the last image to <Picture 1>). Chosen style words ride along as "More about the style".
- 2-STEP LORA (Dec 8, scratch option): minimax({mmLora:true, mmSteps:2}) = pDMD LoRA + MiniMaxH3SigmaShift 12/3. The live graph has no sigma shift node at all; keep it that way unless a test shows it helps.
- Studio files have mixed CRLF/LF: python replace with newline='' or the Edit tool; anchors that occur in portrait() too (refs.slice loop) need the comment line above them.
