# Wealthline — project instructions

This file contains the owner's Wealthline requirements. Wealthline is fully independent: its own repository, Supabase backend and GitHub Pages hosting. Read `HANDOFF.md` for the architecture, operations and acceptance checklist, and `PLAN.md` for current status.

## Objective

Preserve Wealthline's working features and data, finish its cross-platform React Native implementation, and keep the automatically updated GitHub Pages web preview inside an iPhone-style presentation.

**Repository:** <https://github.com/haseebahmad1521-alt/wealthline> (default branch `main`).

**Owner decision (Dec 6), final: Expo is being removed; React Native stays (TASKS.md). Do not argue for keeping Expo or ask again. Until that move is done, the Expo lines below describe the current state, not a rule.**

Wealthline already uses **React Native, Expo, Expo Router, and React Native Web**. Do not rebuild it as if it were a plain React website. Do not introduce Vite solely to obtain a browser preview. Audit the checked-out repository first; these instructions are a baseline, not a substitute for inspection.

## Product requirements

Preserve:

- Rankings, people directory, projects, and private watchlists.
- Individual profiles with public portrait photography, attribution, and license links.
- Historical wealth charts and the three-hour intraday view.
- Email-code authentication and protected administration.
- Desktop navigation, mobile bottom tabs, and PWA installation.
- Existing records, ownership protections, and backend integration.

The target is 20 people; only ten owner-supplied October 1, 2026 estimates are currently recorded. Do not invent missing net worth, holdings, history, or sources to fill ranks 11–20.

## Visual direction

> **Owner decision, Nov 1, 2026 (evening) — live planet:** the whole app becomes one continuous scene: a realistic Earth (real-time sun angle, rim light, atmospheric glow, a stylized night side with city lights that is darker but never black) against a star map, with every view (Rankings home, World, Projects, Watchlist, profiles, news) as eased "zoom" states over it instead of page changes. All UI in front follows Apple's Liquid Glass (frosted glass, refraction, big soft shadows). Scrolling moves the camera from high in space (only Earth's tip showing) down toward a steeper horizon where stars give way to atmospheric haze. A live ticker of recent company and personal-wealth moves runs at the top. Built web first; native follows. The dark-glass palette in `src/theme.ts` replaces the light background/surface/text values below; Inter, period-ended headings, and gain/loss-with-direction-icon still hold. The planet's lighting is real (computed from UTC); its motion and glow are presentation, never data. Plan: `PLAN.md`.
>
> **Owner decision, Nov 1, 2026:** make it entertaining with a **game-like dashboard** layer (podium, rank moves, closest races, overtakes, empire leaderboard, medal tones for ranks 1–3) built with **HeroUI Native** (Uniwind) themed in this palette, starting with Rankings and World. Every game element stays derived from recorded values; motion is entrance and emphasis only, never data. The palette, Inter and the gain/loss + direction-icon rule below still hold.

Preserve the minimal Apple-style foundation and the bolder photographic editorial profile treatment. Do not redesign unrelated screens.

- Inter typography.
- Background `#FBFBFD`; white surfaces with generally 20–28px radii.
- Primary text `#1D1D1F`; secondary text `#6E6E73`.
- Action blue `#0071E3`.
- Gains `#1E7B45`, losses `#B42318`, always with a directional indicator rather than color alone.
- Soft, restrained shadows, generous spacing, tightly tracked display headings.
- Desktop content width around 1120px.
- Preserve established section headings ending in a period.
- Keep profiles modern and slightly playful without making every component larger or heavier.

Use the public Impeccable guidance for accessibility, visual hierarchy, native interaction, and responsive layout: <https://github.com/pbakaus/impeccable>. Inspect its current public documentation rather than assuming file paths or treating it as a requirement to install another framework.

### Required profile-header change

> **Superseded (owner, Oct 24, 2026):** Profile hero (owner revision, Oct 24, 2026): a rounded hero card whose background is the portrait itself, heavily blurred and lightly frosted so each profile takes its photo's colours; the crisp portrait sits on the left with name and identity to its right; no banner over a full-bleed photo. Then net worth and change, chart, supporting info and projects. Full-bleed Wikimedia photos read poorly as heroes; the blur turns any photo into a clean colour field. The original request below is kept for history.

The owner requests the identity header at the **very top of the profile**, with the name and essential identity information in a **slim header over the hero picture**. This is planned, not yet implemented in this handoff.

A lightly tinted frosted-glass treatment may improve readability. Keep the portrait visible, provide a readable translucent/solid fallback, and check contrast against every photograph. Avoid an oversized floating identity card.

“Very top” means the top of profile content beneath necessary existing navigation and native safe-area insets; do not duplicate or remove navigation merely to move the header.

Profile hierarchy:

1. Hero photograph with slim top identity header.
2. Net-worth estimate and change.
3. Interactive chart.
4. Supporting profile information and projects.

Preserve attribution and license access.

## Data integrity and chart behavior

Charts open on all time (owner, Nov 1, 2026; previously a three-hour default), with the three-hour window one tap away and smooth zoom/pan from seconds to longer windows. Synchronize fractional displayed estimates and chart movement.

- Never generate random financial fluctuations.
- Distinguish observed values, interpolation, and projections.
- Clearly mark projected segments.
- Never present stale monthly estimates as live market activity.
- Smooth animation is not additional market data.
- Preserve reduced-motion behavior and honest freshness states.

The existing short-term projection feature is based on sufficiently recent observations, not a genuine per-second market feed. Real-data activation still needs verified holdings, other-asset calibration, a secure scheduler, and quote/calculation validation. Do not claim these are complete without evidence.

## Engineering approach

Inspect the existing package scripts, Expo configuration, navigation, theme, backend client, and charts before changing them. Keep changes reviewable and avoid unnecessary rewrites.

Known baseline, to confirm against `package.json`:

- TypeScript; Expo SDK 58; React Native 0.88; React 19.
- Expo Router (routes in `src/app/`) and React Native Web.
- HeroUI Native and Uniwind, with existing Inter fonts and theme.
- Supabase (`@supabase/supabase-js`) client in `src/lib/supabase.ts`.
- Single-page web export; `npm run build:pages` assembles the Pages artifact with the PWA service worker.

Keep web-only dependencies isolated in `.web.tsx` files. Use native app UI rather than wrapping the website in a WebView. Reuse the existing shared components and theme.

Audit actual iOS and Android behavior: navigation/back handling, safe areas, chart gestures, keyboard handling, screen-reader labels, touch targets, font scaling, reduced motion, and loading/empty/error states. Verify from 320px-wide phones to desktop.

Report browser, simulator, and physical-device checks separately. An iPhone-shaped browser frame is not proof of native iOS rendering. Use a compatible native development build when Expo Go cannot run the project's native dependencies or SDK.

## Backend and security

The backend is the owner's Supabase project: schema and RLS in `supabase/migrations/`, Edge Functions in `supabase/functions/`, auth settings in `supabase/config.toml`, setup in `supabase/README.md`. A GitHub deployment does not migrate databases, users, or server-side functions; those deploy through the Supabase CLI.

Inspect `src/lib/supabase.ts`, `src/lib/types.ts`, auth flows, and Edge Function dependencies before changing them. Verify private watchlists and admin restrictions with separate identities. Preserve source provenance (including labels recording records imported from the previous backend) and portrait licensing.

Obtain owner approval before destructive migrations, data deletion, or replacing a backend dependency.

Never commit credentials or embed market-data keys, service credentials, admin credentials, or scheduler secrets in a browser bundle. Supply public client configuration separately in local development and deployment. Keep server-side secrets on the backend.

Do not change existing native publish identities as a side effect of web preview work. Review any native release changes separately with the owner.

## Preview requirements

Use Expo's web workflow for the actual app. Add a separate browser presentation shell with an iPhone-style frame, the running app, a script-generated QR code, an “Open app” action, and a deployment commit identifier.

The frame belongs to the preview, not the app. On narrow screens, prioritize a usable full-width app rather than a tiny double-framed phone.

Generate QR images with a real QR library or CLI, never AI image generation. Clearly distinguish web-preview QR codes from Expo native-development QR codes. A QR code does not make localhost reachable from a phone.

In Claude Code Desktop, show/open the generated artifact only through capabilities actually available. If inline display is unsupported, provide the file path/link and open it externally. Do not claim unsupported embedded rendering.

GitHub Pages needs explicit handling of repository subpaths, asset URLs, nested route refreshes, manifest/icons, and service-worker scope. It does not provide general server-side SPA rewrites. See `HANDOFF.md` for the deployment plan.

## Completion report

Provide the published preview and direct app URLs, local/native/QR commands, checks actually performed, and remaining blockers. Separate completed code from operational tasks requiring account access, verified financial data, native devices, or deployment permissions.

## Working conventions (Claude Code)

Added at takeover, October 23, 2026. These apply for the life of the project.

- **Model routing.** Opus 5.5 is the lead model: planning, architecture, design decisions, backend/security, data-integrity work, and final review. Delegate well-specified implementation to Sonnet 5.5 subagents and mechanical work (searches, renames, lint/format fixes, log reading) to Haiku 5.5 subagents. Opus reviews delegated output before it is committed.
- **Impeccable** (`.claude/skills/impeccable`, <https://github.com/pbakaus/impeccable>) is used for all UI work: `/impeccable init` and `document` for context, `shape`/`craft` before building, `audit`/`critique`/`polish` before shipping. Where Impeccable defaults conflict with this file (e.g. it discourages Inter), this file wins.
- **Ponytail** (plugin `ponytail@ponytail`, <https://github.com/DietrichGebert/ponytail>) is the coding discipline: smallest complete change, reuse existing components/deps first, never cut validation, security, accessibility, or data-loss protection. Use `/ponytail-review` on substantial changes.
- **Plan of record:** `PLAN.md`. Update its status checkboxes as phases land.
- **"continue" after /clear.** When the owner writes "continue" (typically after `/clear`), read PLAN.md's "Resume here" block and the "Next up" queue, then carry on with the next unchecked batch without asking. At the end of each batch: tick its boxes, refresh "Resume here" (what landed, what's next, half-done state, how to verify), commit and push, then end the turn with exactly the "Tasks prepared for new session" box from the global `~/.claude/CLAUDE.md` (its "Handover before /clear" section), with nothing after it. Prepare the handover once the context window is around 25–30% used.
- **No open questions at a batch end.** A question left hanging blocks `/clear`. Record any decision the owner needs to make in "Resume here" under "Ask the owner", and ask it right after the next "continue", before starting that work. Mid-batch, prefer a sensible default (noted in "Resume here") over stopping to ask.
- **One working session.** Implement directly in the project folder rather than relaying work to other sessions. Local build outputs (`dist/`, `pages-dist/`, `web-build/`, `preview-artifacts/`) are git-ignored.
- **Phone QR when a preview is ready.** Whenever a build is ready to try on a phone, run `npm run phone:qr -- --plain` (add `--path /world` etc. for a specific screen) and paste its output into the reply in a code block: the scannable QR, then the phone (LAN) link and the localhost link below it. The QR encodes the Mac's Wi-Fi address, so the phone must be on the same Wi-Fi as the Mac.
- **Iterate locally, push per batch.** Check changes in the phone frame (`npm run preview:phone`, http://localhost:8090). Commit as you go; push to `main` (each push is a ≈2-minute Pages deploy) at batch checkpoints.
