# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

A playable Arkanoid/breakout game built with plain HTML, CSS and JavaScript — **zero dependencies**, no build step, no package manager, no test framework. The game itself is not implemented yet; only the assets exist. Project docs (README, specs) are written in Spanish.

## Running

Open `index.html` (to be created at the repo root) directly in a browser, or serve the root folder with any static server, e.g. `python3 -m http.server` and visit `http://localhost:8000`. A static server is preferable to `file://` so asset loading behaves consistently.

## Assets (`assets/`)

- `spritesheet-breakout.png` + `spritesheet.js` — the sprite atlas and its helper. `spritesheet.js` is a classic (non-module) script that defines globals, so it must be included with a plain `<script src="assets/spritesheet.js">` before the game script:
  - `SPRITES` — source rects (`sx, sy, sw, sh`) for `paddle` (162×14), `ball` (16×16), and `blocks.<color>` (32×16: gray, red, yellow, cyan, magenta, hotpink, green). Keep these aspect ratios when choosing on-screen sizes.
  - `EXPLOSION_FRAMES.<color>` — 4-frame block-break animation per color; `EXPLOSION_DURATION` (150 ms). Note: `gray` reuses the red frames' coordinates (gray blocks explode red).
  - `loadSpritesheet(cb)` — loads the PNG once into an offscreen canvas and calls `cb` when ready. Start the game loop from this callback; draw calls are no-ops until loaded.
  - `drawSprite(ctx, name, x, y, w, h)` — `name` is `'paddle'`, `'ball'`, or `'block_<color>'`.
  - `drawFrame(ctx, frame, x, y, w, h)` — draws a single explosion frame.
  - The image path is hardcoded as `assets/spritesheet-breakout.png`, relative to the HTML page, so the page must live at the repo root.
- `sounds/ball-bounce.mp3`, `sounds/break-sound.mp3` — bounce and block-break SFX.

## Workflow: spec-driven development

The project uses the custom skills in `.claude/skills/` (`spec/`, `spec-impl/`). They must sit directly under `.claude/skills/<name>/SKILL.md` — Claude Code doesn't discover skills nested in subfolders like `engineering/`:

- `/spec <description>` — guided design session (questions first, no code) that writes `specs/NN-slug.md` in `Draft` state, following `spec/template.md`. Also seeds `specs/.spec-config.yml` (`AutoCreateBranch`, `AutoCommitSteps`).
- `/spec-impl NN-slug` — implements a spec only once its state is `Approved`, step by step on a `spec-NN-slug` git branch, pausing for diff review.

New features should go through a spec before code. Specs are written in Spanish, so use the Spanish state labels (`Borrador` / `En revisión` / `Aprobado` / `Implementado` / `Obsoleto`) consistently — the skills accept them as equivalents. Note: the directory is not yet a git repository, which `/spec-impl` requires (`git init` first).

Both skills are vendored from `Klerith/fernando-skills` (pinned in `skills-lock.json`); `.agents/skills/` holds an identical copy for other agents. Don't hand-edit one copy without the other.
