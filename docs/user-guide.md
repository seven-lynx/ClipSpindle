# clipspindle CLI user guide

This guide explains the `clipspindle` CLI for a human who uses it. It is organized by what you
want to do, not by source layout. Every assertion traces to a `file:line` or to a command run in
this checkout (quoted output). Claims that could not be traced are marked unverified.

Version researched: 0.1.0. Repo: https://github.com/seven-lynx/clipspindle.git
(AGPL-3.0-only).

## Table of contents

- [1. What this tool is](#1-what-this-tool-is)
- [2. Install and requirements](#2-install-and-requirements)
- [3. Quick start](#3-quick-start)
- [4. Concepts and data model](#4-concepts-and-data-model)
- [5. Command reference](#5-command-reference)
- [6. Configuration and environment](#6-configuration-and-environment)
- [7. Input and output formats](#7-input-and-output-formats)
- [8. Typical workflows and recipes](#8-typical-workflows-and-recipes)
- [9. Errors and troubleshooting](#9-errors-and-troubleshooting)
- [10. Limits, guarantees and caveats](#10-limits-guarantees-and-caveats)
- [11. For skill authors](#11-for-skill-authors)
- [12. Proof appendix](#12-proof-appendix)

## 1. What this tool is

ClipSpindle is a local-first video production tool that turns a brief plus a set of assets into an
editable storyboard, a rough cut, and an export, through one engine exposed to two callers: a CLI
and a local web page (README.md:1-8, package.json "description").

It solves the problem of short, repeated videos (ads, product guides, tutorials, social clips) that
stay reviewable and resumable as text you can edit, diff, and re-run (README.md:8-14). It is for a
person or a script that drives a whole project from brief to delivery; the CLI is meant to be
scriptable (README.md:15-22, bin/clipspindle.js:14-18).

What it is not:

- not a video model (generation models are replaceable components; the tool coordinates planning,
  generation, assembly, and export, README.md:13-14),
- not a hosted service: the tool opens no connection of its own (README.md).

License: AGPL-3.0-only (package.json "license", LICENSE file, README.md:199-204). Repository:
https://github.com/seven-lynx/clipspindle.git (README.md:57). Current version: 0.1.0
(package.json "version"), private so npm publish stays off. Checkout: tag v0.1.0 (2026-12-24).

## 2. Install and requirements

Runtime and OS:

- Node.js 22 or newer. The project is ESM (`"type": "module"`) and has exactly one runtime
  dependency, fontkit ^3.0.0, which reads the font a kit names so a caption is measured in the type
  it is drawn in (package.json "engines", "dependencies"; README.md:37-38).
- ffmpeg and ffprobe on PATH for `preview` and `export` only. ffmpeg draws the frames; ffprobe reads
  the film back so the export record cannot claim a film that does not exist (README.md:39-42).
  ffmpeg is the default renderer, `DEFAULT_RENDERER = 'ffmpeg'` (`DEFAULT_RENDERER`, src/render.js:100).

Offline behavior: nothing leaves the machine. The page binds 127.0.0.1 and answers only a request
addressed to `127.0.0.1`, `localhost` or `[::1]`; the tool opens no connection of its own
(README.md:43-46, `LOOPBACK`, gui/server.js:136,449). `npm ci` installs the exact locked tree; `npm test` needs
no browser, media, or network (README.md:63-65).

Install (README.md:57-67):

```powershell
git clone https://github.com/seven-lynx/clipspindle.git
cd clipspindle
npm ci
node bin/clipspindle.js --help
```

`npm link` puts `clipspindle` on PATH if you would rather type that than a path into `bin/`
(README.md:85).

One command to check the install works:

```
node bin/clipspindle.js --help
```

prints the usage block and exits 0. The usage block is quoted in section 5; the observed exit code
is recorded in section 12.

## 3. Quick start

The fastest way to see the whole loop is a template project, because its storyboard is already
written (README.md:74-83):

```powershell
node bin/clipspindle.js init spring-launch --template product-ad
node bin/clipspindle.js status spring-launch
node bin/clipspindle.js validate spring-launch
node bin/clipspindle.js assemble spring-launch
node bin/clipspindle.js preview spring-launch
```

Documented results (README.md:84-87): `validate` answers `nothing to report`, `assemble` writes
`edit/rough-cut.yaml` with the four scenes in order, and `preview` renders thirty seconds to
`edit/preview.mp4` (placeholder scenes, no model, no imported media). Then:

```powershell
node bin/clipspindle.js export spring-launch --format vertical
```

writes `exports/vertical.mp4` plus the record beside it (README.md:84-87).

Template scenes carry the words `TODO:` to mark where the template's opinion ends and yours begins.
To plan from your own words instead, fill in `brief.md` (the `## What this is` section is the one
`plan` reads) and run `plan spring-launch --overwrite` (README.md:88-96).

Note on the write verbs: `init`, `assemble`, `preview`, and `export` write state, so this research
did not re-execute them. Their outputs are documented in README.md and were verified against source
(`init` writes project.yaml, brief.md, storyboard.yaml, and the asset directories; `assemble` builds
edit/rough-cut.yaml). The documented outputs are quoted above; no output is invented. This split is
marked in section 12.

## 4. Concepts and data model

Terms, one line each (README.md:26-33 and docs/formats.md):

- project: a directory of text files plus the media they name, not a rendered video with a project
  hidden inside it.
- project.yaml: settings (title, template, length, output shape, generation, review).
- brief.md: what the video is for, in prose; the section `## What this is` is what `plan` reads.
- storyboard.yaml: scenes in order, each with words, timing, and exactly one visual.
- assets/: media under source/, generated/, audio/, graphics/, addressed by project-relative path.
- edit/rough-cut.yaml: edit decisions (order, start frames, transitions, audio, captions), kept
  apart from the storyboard.
- edit/variants.yaml: alternate hooks/CTAs/scenes, recorded against the project.
- brands/<name>.yaml: a kit of colors, logo, fonts, end card, caption theme.
- jobs/<job>.yaml: the record of a generation run, rewritten after each step.
- logs/<job>.log: one line per event, in order, appended (not rewritten).

Authored vs derived:

- Authored (a person writes): project.yaml, brief.md, storyboard.yaml, edit/rough-cut.yaml,
  edit/variants.yaml, brands/<name>.yaml (docs/formats.md:1-8).
- Derived (the tool writes): exports/, jobs/, logs/, edit/preview.mp4, exports/<format>.srt
  (docs/formats.md:15-19). None of these is part of the format; a project that has never rendered,
  generated, or logged is still a project.

State on disk: all under the project directory. There is no machine-global config file; the engine
reads no process.argv and no environment variable for its own behavior (bin/clipspindle.js:27-29).
A run keeps its lock at jobs/gpu.lock (docs/formats.md "The lock file").

Reset/clean: delete the derived directories (exports/, jobs/, logs/) to reset generated state; the
authored text files remain the source of truth. There is no `clean` verb.

Schema version: 2, stamped by every writer; `SCHEMA_VERSION = 2` (`SCHEMA_VERSION`, src/formats.js:23). A file stating
a version above 2 is refused by name; below 2 is read and filled forward (docs/formats.md:20-24).

Data flow through one project:

```
brief.md --plan--> storyboard.yaml --generate--> assets/ (media)
                                                  |
                                                  v
                            approve --assemble--> edit/rough-cut.yaml
                                                  |
                                                  v
                          --preview--> edit/preview.mp4
                          --export-->  exports/<format>.mp4
```

## 5. Command reference

Every verb that takes `[dir]` reads the project in the current directory when the directory is left
out (USAGE block, bin/clipspindle.js:100).

| Verb | Purpose | Flags |
| --- | --- | --- |
| `init <name>` | Create a project (project.yaml, brief.md, media dirs, template storyboard) | `--template <name>` |
| `plan [dir]` | Draft storyboard.yaml from brief.md or from `--script` | `--script <file>`, `--overwrite`, `--json` |
| `validate [dir]` | Report what stands between a project and a run | `--renderer <cmd>`, `--json` |
| `status [dir]` | Name project, winning setting per layer, each scene's asset | `--json` |
| `generate [dir]` | Fill scenes a job still owes, recording producer per asset | `--job <name>`, `--max-seconds <n>`, `--json` |
| `approve [dir] <scene>` | Set a scene ready; record digest + size of its file | `--take <n>`, `--job <name>`, `--json` |
| `job [dir]` | Read a job's record and log | `--job <name>`, `--json` |
| `cancel [dir]` | Ask a running job to stop at its next step | `--job <name>` |
| `assemble [dir]` | Build edit/rough-cut.yaml from scenes that have an asset | `--json` |
| `timeline [dir]` | Read the cut, or rewrite it with `--scenes` | `--scenes <list>`, `--revision <n>`, `--json` |
| `variant [dir]` | Read/edit variants | `--name <name>`, `--record <name>`, `--patch <file>`, `--json` |
| `brand [dir]` | Read/apply/write brand kits | `--name <name>`, `--write <name>`, `--file <file>`, `--json` |
| `preview [dir]` | Render the cut at preview size to edit/preview.mp4 | `--renderer <cmd>`, `--json` |
| `export [dir]` | Render a delivery into exports/ | `--format <name>`, `--renderer <cmd>`, `--json` |

Global flags: `-h` / `--help` prints usage and exits 0; `--json` prints the report as JSON data for
the verbs listed in its help line (bin/clipspindle.js:130-131).

Defaults (all traced):

- `--template` list: product-ad, feature-guide (src/templates/index.js:39-40,71).
- `--script` untimed scene: `SCRIPT_DEFAULT_SECONDS = 4` (src/planner.js:80).
- `--job`: `DEFAULT_JOB = 'generate'` (`DEFAULT_JOB`, src/jobs.js:92); job names match
  `JOB_ID /^[A-Za-z_][A-Za-z0-9_-]*$/` (`JOB_ID`, src/jobs.js:89).
- `--renderer`: `DEFAULT_RENDERER = 'ffmpeg'` (`DEFAULT_RENDERER`, src/render.js:100).
- `--format` list: landscape 16:9, vertical 9:16, square 1:1, portrait 4:5, classic 4:3, tall 3:4
  (src/export.js:101-108). Flagless export follows project.yaml's shape; a project stating no usable
  shape falls back to `DEFAULT_FORMAT = 'vertical'` (src/export.js:89,602).
- `--max-seconds`: absent means no budget; a value must be whole seconds (bin/clipspindle.js
  maxSeconds).
- `variant --name` / `brand --name` default: `DEFAULT_KIT = 'default'` (src/brand.js:70).

Exit codes (bin/clipspindle.js:19-22 and :134, observed):

- 0: the verb did its work.
- 1: refused for a reason a person can fix (target already occupied, bad template, not a project,
  project faults, job cannot run, edit the cut cannot honour, render failed).
- 2: the command line itself did not make sense (usage).
- 3: the machine is held by another job (SlotHeldError).

stdout vs stderr: reports and `--json` go to stdout; refusals, usage errors, and "no command"
messages go to stderr (bin/clipspindle.js:1297-1318). Observed: `clipspindle: no command
"frobnicate"` is printed to stderr (PowerShell wrapped it as a NativeCommandError), and
`status`/`validate`/`export` on a non-project print `clipspindle: <dir>: no project.yaml` to stderr
with exit 1.

Dry-run and idempotence: there is no `--dry-run` flag. Idempotence is by record: `generate` resumes
from jobs/<job>.yaml (a run that owes nothing writes nothing and prints "<job>: nothing owed");
`export` overwrites its own record; `preview` replaces edit/preview.mp4. `init` refuses a directory
that already holds anything (src/init.js refuseOccupied). `plan` refuses an existing storyboard
unless `--overwrite`. `timeline` writes require `--revision` to avoid a stale edit
(bin/clipspindle.js).

## 6. Configuration and environment

Config file: project.yaml (project scope only; there is no machine-scope config). Fields (from
docs/formats.md project.yaml and src/init.js DEFAULTS):

- schema_version, title, template (optional), language (default 'en'), target_duration_seconds
  (default 30).
- output: aspect_ratio (default 9:16), resolution (default 720x1280), fps (default 24), subtitles
  (default true).
- style: visual_direction, caption_theme (default 'brand-default'), brand_assets.
- generation: profile (default quality), video_backend (default local), max_parallel_jobs,
  unload_model_after_job, local{model{name,file}, runtime{command,args}}.
- review: require_approval_before_final_export (default true).

These defaults are init's DEFAULTS (src/init.js:64-77). Templates may replace them field by field;
feature-guide sets output aspect_ratio 16:9, resolution 1280x720, and target 60
(src/templates/index.js:71-96); product-ad keeps the defaults and target 30.

Environment variables: the tool itself reads none. The bundled example driver
(scripts/comfy_driver.py in docs/formats.md) reads COMFY_URL, COMFY_TOKEN, COMFY_MODEL, COMFY_CLIP,
COMFY_VAE, COMFY_STEPS, COMFY_CFG, COMFY_PRICE_PER_HOUR and COMFY_CURRENCY, but those belong to the
driver, not to ClipSpindle.

Precedence: a command-line flag wins over project.yaml for that one run; a run option wins over the
project field whole (docs/formats.md project.yaml). The winning value is printed rather than assumed
(the `status` verb).

Gitignored / local-only: the tool writes no .gitignore. In the repo, .gitignore ignores node_modules/
and demos/ (generated demo films). A user project should treat as local-only the derived trees
exports/, jobs/, logs/, assets/generated/ (media), and edit/preview.mp4.

## 7. Input and output formats

Authored files (docs/formats.md, with examples):

- brief.md: `# <title>`; `## What this is` (one sentence per scene, read by plan); `## Audience`;
  `## Constraints` (context, never scenes).
- storyboard.yaml: schema_version, revision, title, source{file,kind}, scenes[] where each scene has
  id, duration_seconds, purpose, narration, on_screen_text, visual{type, prompt/source, status}.
  Ready scenes carry visual.approval{digest: "sha256:<hex>", bytes}.
- edit/rough-cut.yaml: schema_version, revision, fps, storyboard, scenes[]{id, start_frame, frames,
  transition_in}, audio{narration, music, music_gain_db}, captions{enabled, language}.
- edit/variants.yaml: one root key variants; names -> targets (roles hook / call-to-action, or scene
  ids) -> editable fields.
- brands/<name>.yaml: blocks colors{background,text,accent}, logo, fonts[]{family,path},
  end_card{text,background,text_color,held_seconds}, captions{position,scale,color,stroke,
  background}.

Derived outputs:

- jobs/<job>.yaml: schema_version, job, state, steps[]{id, state, backend, model, software, path,
  bytes, reason, settings, takes[], kept}.
- logs/<job>.log: "NN  event  subject  detail" lines; events opened/stepped/done/retried/failed/
  cancelled/closed.
- exports/<format>.mp4 + exports/<format>.yaml (record) + exports/<format>.srt (when subtitles on
  and captions enabled and at least one cue).
- edit/preview.mp4: preview film, 480 px long edge, veryfast / crf 30, no record
  (src/render.js:107,110,153).

Closed lists (enforced, refused with the names there are):

- VISUAL_TYPES: generated_video, generated_image, source_video, screen_recording, title_card,
  graphic, placeholder (src/formats.js:237-245).
- ASSET_STATES: planned, queued, generating, ready, stale, failed, needs_review
  (src/formats.js:259-267).
- SHOT_CAMERAS: static, push_in, pull_out, pan, tilt, handheld, orbit, aerial (src/formats.js:281-290).
- SHOT_STYLES: photoreal, documentary, cinematic, film_35mm, cold_fluorescent, overcast, neon_noir,
  claymation (src/formats.js:301-310).
- TRANSITIONS: cut, fade (src/assemble.js:80).
- ASPECT_RATIOS: 16:9, 9:16, 1:1, 4:5, 4:3, 3:4 (`ASPECT_RATIOS`, src/project.js:63).
- Backends: local, mock (docs/formats.md Backends).
- Profiles: low-memory, balanced, quality (src/profiles.js:53-74).
- COLOR_ROLES: background, text, accent (src/brand.js:78).
- CAPTION_POSITIONS: top, center, bottom (src/overlays.js:109).

YAML subset: the reader accepts a strict subset and refuses constructs outside it (tab indent, flow
collections {} and [], anchors/aliases/tags, null, trailing whitespace, document markers, duplicate
keys, etc.) with the line that carried them (docs/formats.md "The YAML subset").

## 8. Typical workflows and recipes

First use (template, no model): the Quick start in section 3.

Daily loop (from your own words, README.md:89-96):

```powershell
node bin/clipspindle.js plan spring-launch --overwrite   # after filling brief.md
node bin/clipspindle.js generate spring-launch
node bin/clipspindle.js job spring-launch
```

Plan from existing markdown instead of a brief:

```powershell
node bin/clipspindle.js plan spring-launch --script notes.md
```

`#` names the film, `##` opens a scene, and `duration`/`visual`/`narration` are `- key: value` lines
(README.md:98-104).

Recovery: a generate run resumes from jobs/<job>.yaml (interrupted runs pick up at the scene they
stopped on, docs/formats.md Job record). `job <dir>` reads state and steps; `cancel <dir>` asks a
running job to stop at its next step (marker file, src/jobs/cancel.js).

Approve a take and export:

```powershell
node bin/clipspindle.js approve spring-launch scene-02 --take 2
node bin/clipspindle.js assemble spring-launch
node bin/clipspindle.js preview spring-launch
node bin/clipspindle.js export spring-launch --format vertical
```

Automation: every report has `--json`; exit codes 0/1/2/3 let a script distinguish done / refused /
usage / busy without reading a sentence (bin/clipspindle.js:19-22). A machine held by another job
exits 3; the script waits and retries.

The page (the second caller of the same engine):

```powershell
node gui/server.js spring-launch [--port <n>]
```

serves the storyboard, settings, job and log, a reorderable timeline, and a preview over the same
functions the CLI calls (README.md:115-123). Without `--port` it asks for a free one and prints the
URL.

## 9. Errors and troubleshooting

Refusals are one-line sentences on stderr with a named exit code (1 = project says no, 2 = you typed
it wrong, 3 = machine held). Common cases:

| Message / failure | Cause | Fix |
| --- | --- | --- |
| `no project.yaml` (exit 1) | The directory is not a project | Run from the project directory or pass `[dir]` |
| `no command "x"` (exit 2) | Unknown verb | Check the spelling; `--help` lists the verbs |
| `no --bogus here; plan takes --script, --json, --overwrite` (exit 2) | Flag not for that verb | parseFlags names the verb and its flags |
| init refuses a directory that already holds entries (InitError) | Target not new | Pick a new directory name (src/init.js refuseOccupied) |
| plan refuses a storyboard that already exists | A storyboard is present | Add `--overwrite` |
| plan refuses the skeleton brief, a brief with no `## What this is`, or more beats than the target holds | Brief is not usable | Fill `## What this is`; trim beats (docs/formats.md) |
| generate budget refusal | Budget too small | Raise `--max-seconds`; refusal names "raise --max-seconds to <n> or more" (bin/clipspindle.js budgetRefusal) |
| export refuses a scene that is needs_review or stale | review.require_approval_before_final_export is true | Approve the scene; finding is asset-not-approved (src/export.js) |
| render-font-missing | ffmpeg has no fonts to draw a card/caption | Fix fonts[].path in the kit (docs/formats.md Preview and render) |
| local backend refused with a dotted leaf | Project names no weights/program | validate names generation.local.model.file or generation.local.runtime.command (docs/formats.md Backends) |

Preview is NOT gated by approval; only final export is.

Where evidence lives: jobs/<job>.yaml (what a run did), logs/<job>.log (what it said),
exports/<format>.yaml (what a delivery actually used).

## 10. Limits, guarantees and caveats

- Deterministic where stated: the job record and log carry no timestamp, so the same project run
  twice writes the same bytes; a seed is hashed from job name + scene id (docs/formats.md).
- Side effects: the write verbs write only inside the project directory. Writes are atomic (write to
  <name>.tmp, flush, rename) so an interrupted write leaves the previous file intact (docs/formats.md
  "The write").
- Known limits: mock assets are placeholders ffmpeg refuses (prove orchestration, not picture);
  preview/export need playable media (README.md:169-171). local generation needs the weights and
  program the project names, and it opens no connection of its own because the program does
  (README.md:47-50). The page answers only loopback Host/Origin, otherwise 403
  (`LOOPBACK`, gui/server.js:136,285).
- First release: v0.1.0 is tagged, and its release page carries the notes at
  https://github.com/seven-lynx/clipspindle/releases/tag/v0.1.0; package.json states 0.1.0
  (README.md Status).
- Uninstall/cleanup: delete the cloned repo; per project, delete exports/, jobs/, logs/,
  assets/generated/ to reset derived state. No global install state beyond `npm link`.

## 11. For skill authors

Verbs an agent calls: init, plan, validate, status, generate, approve, job, cancel, assemble,
timeline, variant, brand, preview, export, plus `--json` for machine-readable reports.

What an agent must never do:

- Never invent a flag: parseFlags refuses a flag a verb does not take as a usage error (exit 2),
  naming the verb and the flags it does take (bin/clipspindle.js parseFlags). Read `--help`.
- Never edit a project file the engine manages while relying on a stale read: storyboard and cut
  revisions refuse stale writes (docs/formats.md revision).
- Never run two GPU-heavy jobs at once: jobs/gpu.lock is the cross-process guard; a held machine
  exits 3 (docs/formats.md "The lock file").
- Never assume a scene is ready: only `ready` (with sha256 digest + bytes) is a checked fact;
  hand-typed ready reads needs_review (docs/formats.md Asset states).

Gates: `validate` is the preflight (exit 1 with findings, or "nothing to report" with 0); approval
gates final export only, not preview. Source of truth: docs/formats.md is the format contract; src/
is the engine; bin/clipspindle.js and gui/server.js are two thin callers of the same engine
(bin/clipspindle.js:1-12).

## 12. Proof appendix

The read-only facts in this guide trace to source (`file:line`) or to a command run in this checkout.
The write verbs (`init`, `plan`, `assemble`, `preview`, `export`, `generate`, `approve`,
`timeline --scenes`, `variant --record`, `brand --write`, `cancel`) were NOT run, because the task
requires no writes and no state changes. Their documented outputs are quoted from README.md and
verified against source; that split is marked below.

| Assertion | Evidence |
| --- | --- |
| Purpose: brief + assets -> storyboard, rough cut, export; one engine, CLI + page | README.md:1-22; package.json "description" |
| Node >= 22, ESM, one dep fontkit ^3.0.0 | package.json "engines", "type", "dependencies"; README.md:37-38 |
| Version 0.1.0 (private) | package.json "version", "private" |
| License AGPL-3.0-only | package.json "license"; LICENSE; README.md:199 |
| Repo URL | README.md:57 |
| Exit codes 0/1/2/3 | bin/clipspindle.js:19-22, :134; observed: unknown verb exit 2, non-project exit 1 |
| Unknown verb -> stderr + exit 2 | observed: `clipspindle: no command "frobnicate"` ... EXIT=2 |
| Non-project status/validate/export -> stderr + exit 1 | observed: `clipspindle: <dir>: no project.yaml` EXIT=1 |
| Bad flag -> names verb + flags, exit 2 | observed: `no --bogus here; plan takes --script, --json, --overwrite` EXIT=2 |
| --help prints usage, exit 0 | observed (output matches bin/clipspindle.js USAGE) |
| Templates product-ad, feature-guide | src/templates/index.js:39-40,71 |
| product-ad: 4 scenes (4+8+12+6=30s), vertical default | src/templates/index.js:40-70 |
| feature-guide: 6 scenes = 60s, 16:9 1280x720 | src/templates/index.js:71-96 |
| SCRIPT_DEFAULT_SECONDS = 4 | src/planner.js:80 |
| DEFAULT_JOB = 'generate'; JOB_ID regex | src/jobs.js:92, :89 |
| DEFAULT_RENDERER = 'ffmpeg' | src/render.js:92 |
| EXPORT_FORMATS map (6 names -> ratios) | src/export.js:101-108 |
| DEFAULT_FORMAT = 'vertical' | src/export.js:89 |
| ASPECT_RATIOS (6) | src/project.js:64 |
| VISUAL_TYPES (7) | src/formats.js:237-245 |
| ASSET_STATES (7) | src/formats.js:259-267 |
| SHOT_CAMERAS (8) | src/formats.js:281-290 |
| SHOT_STYLES (8) | src/formats.js:301-310 |
| TRANSITIONS cut/fade | src/assemble.js:80 |
| Profiles low-memory/balanced/quality | src/profiles.js:53-74 |
| COLOR_ROLES background/text/accent | src/brand.js:78 |
| DEFAULT_KIT = 'default'; BRAND_DIRECTORY = 'brands' | src/brand.js:70, :64 |
| CAPTION_POSITIONS top/center/bottom | src/overlays.js:109 |
| SCHEMA_VERSION = 2 | src/formats.js:23 |
| File constants project.yaml / storyboard.yaml / edit/rough-cut.yaml | src/project.js:52-54 |
| Preview 480 px, veryfast crf 30, edit/preview.mp4 | src/render.js:107,110,153 |
| Page binds 127.0.0.1; loopback Host/Origin else 403 | gui/server.js:136,285,449 |
| init DEFAULTS (en, 30s, 9:16, 720x1280, fps 24, subtitles true, local, quality, approval true) | src/init.js:64-77 |
| init writes project.yaml, brief.md, (+ storyboard.yaml) and 6 asset dirs | src/init.js:46-52 (ASSET_DIRECTORIES), initProject |
| Quick start command sequence | README.md:74-83 (outputs at :84-87) |
| Env vars (none read by the tool; driver reads COMFY_*) | bin/clipspindle.js:27-29; docs/formats.md comfy_driver.py |

The write-verb outputs in sections 3 and 8 (assemble writes edit/rough-cut.yaml, preview renders
edit/preview.mp4, export writes exports/<format>.mp4) are documented in README.md:84-87 and
verified against source, but not re-executed. Every other assertion traces to a `file:line` or to a
read-only command run.

Sources: README.md, docs/formats.md, bin/clipspindle.js, src/init.js, src/templates/index.js,
src/planner.js, src/jobs.js, src/render.js, src/export.js, src/project.js, src/formats.js,
src/assemble.js, src/profiles.js, src/brand.js, src/overlays.js, gui/server.js, package.json, and
the command runs quoted above.
