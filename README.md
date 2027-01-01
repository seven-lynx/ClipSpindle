# ClipSpindle

ClipSpindle is a local-first tool for turning a brief and a collection of assets into a reviewable,
editable video project. It coordinates planning, media generation, assembly and export behind one
engine, and gives that engine two callers: a command line, so a script can drive a whole project
from a brief to a delivery, and a local page, so a person can watch one.

It is built for the short, repeated videos - ads, product guides, tutorials, social clips - and a
scene does not have to come from a model. It can be generated video or an image, a screen recording,
footage that already exists, or a title card the tool draws.

**Core idea:** ClipSpindle manages the production workflow; generation models are replaceable
components within it.

The brief - who it is for, what it refuses to be, and what is still owed - is [`PLAN.md`](PLAN.md).

## What a project is

A project is a directory of text, plus the media the text names - not a rendered video with a
project hidden inside it. That is what gets edited, diffed, reviewed and resumed from.

```text
spring-launch/
  project.yaml      settings: title, template, length, output shape, generation, review
  brief.md          what the video is for, in prose, written by a person
  storyboard.yaml   the scenes in order: the words, the timing, exactly one visual each
  assets/           source/, generated/, audio/, graphics/ - media, by project-relative path
  edit/             rough-cut.yaml and variants.yaml: the edit decisions, kept apart from the storyboard
  brands/           a kit per file: colours, a logo, fonts, an end card and the caption theme, drawn by name
reviews/          one sidecar per cut revision: frame-anchored comments and digest-bound decisions
  exports/ jobs/ logs/   written by the steps that fill them, not promised in advance
```

`docs/formats.md` is the contract for all of that: the schema version, the files a person writes,
the visual types and asset states the validator enforces, the closed list of aspect ratios, the
record a job leaves, and the YAML subset the reader accepts. `docs/user-guide.md` is the guide for
the person using it: every verb, its flags and defaults, and the recipes, organized by what you
want to do rather than by source layout.

## Requirements

- Node 22 or newer. ClipSpindle is ESM, and it has one runtime dependency: `fontkit`, which reads
  the font a kit names so a caption is measured in the type it is drawn in rather than in a guess.
- `ffmpeg` and `ffprobe` on `PATH` for `preview` and `export`: the first draws the frames, and the
  second reads the delivery back so its record cannot claim a film nobody has. They ship as one
  install.
- Nothing else, and nothing leaves the machine: the page binds `127.0.0.1` and answers only a
  request addressed to that name, `localhost` or `[::1]`; the tool opens no connection of its
  own.

A project that names `local` needs a model and a program that runs it, and the program is yours. The
tool hands it a task file and reads a fraction back, so a driver may be a wrapper around a composer
on this machine or around a rented endpoint - and the tool still opens no connection of its own,
because the program does. A driver reads its endpoint and its token from the environment and never
from `project.yaml`, because a project is data a person commits and a token is not; a driver that
knows what its endpoint charges reports the money beside the seconds in the job record.
`docs/formats.md` gives one written out in full, to copy into a project and run.

A project that wants its narration spoken names a program under `generation.voice`; the engine fills
its two placeholders, `{text}` and `{output}`, and starts it once per scene. `docs/formats.md` works
two programs beside each other - a system voice and an offline engine that runs as one binary with a
voice on disk - with what each installs, weighs, costs a scene and is licensed to do.

`SECURITY.md` says where to send a hole privately, and what counts as one.

## Get it

To install the first release, check out its tag before the locked install:

```powershell
git clone https://github.com/seven-lynx/clipspindle.git
cd clipspindle
git checkout v0.1.0
npm ci
node bin/clipspindle.js --help
```

The source archive for
[v0.1.0](https://github.com/seven-lynx/clipspindle/releases/tag/v0.1.0) is attached to its
release too. Cloning without the checkout follows the default branch. The
[v0.1.0 release notes](docs/release-notes/v0.1.0.md) say what it ships and what it leaves out.

What that release is: **the source, and nothing built from it**. No binary is compiled, no archive
of one is attached, and nothing is code-signed - there is no installer and no executable to sign,
so a person reads the code they are about to run and runs it with the Node they already have.

**Upgrade.** `git pull && npm ci`, then `git checkout <newer tag> && npm ci` to sit on a release
rather than the default branch. A project lives in its own directory outside this repository, so
its files are untouched by either.

**Roll back.** `git checkout v0.1.0 && npm ci`. An older build refuses a project written by a newer
one rather than half-reading it: `SCHEMA_VERSION` is checked on every read, so the refusal names
`schema_version` and the number it found. Nothing in a project is rewritten by a downgrade.

**Not applicable**, and why: there are no unattended or silent install flags, because there is no
installer - `npm ci` installs the locked tree and asks nothing; and there is no auto-update feed,
because a clone *is* the install and the tool would not move the code under a person's feet.

`npm ci` installs exactly the tree `package-lock.json` pins rather than resolving the range again;
`npm test` runs the suite, which reads the project's own files and needs no browser, no media and
no network.

`npm link` puts `clipspindle` on the `PATH` if you would rather type that than a path into `bin/`.

## Quickstart

A template is the fastest way to see the whole loop, because its storyboard is already written:

```powershell
node bin/clipspindle.js init spring-launch --template product-ad
node bin/clipspindle.js status spring-launch
node bin/clipspindle.js validate spring-launch
node bin/clipspindle.js assemble spring-launch
node bin/clipspindle.js preview spring-launch
```

`validate` answers `nothing to report`, and `assemble` writes `edit/rough-cut.yaml` and says what
it wrote: `edit/rough-cut.yaml: 12 scenes, 30s`, then one line per scene with its start, length and
join. `preview` renders those thirty seconds to `edit/preview.mp4` - a real film of the template's
placeholder scenes, with no model and no imported media involved - and prints
`preview: edit/preview.mp4 - 30s, 31306 bytes`. `export spring-launch --format vertical` writes
`exports/vertical.mp4`, the record beside it, the report (`exports/vertical.report.yaml`) and
`vertical-publish.txt`, the copy a person pastes into an upload form.

That report reads `fail` for the shipped template, and it is right to: the template's scenes state
narration and its cut burns no captions in, so the captions check fails and the loudness check is
skipped with `the film carries no audio track`. The export still exits 0 and writes the film - the
report is what tells a person the delivery is not ready to post, and saying so is the point.

The scenes a template writes say `TODO:` where its opinion ends and yours begins. To plan from your
own words instead, fill in `brief.md` (`## What this is` is the one section `plan` reads) and then:

```powershell
node bin/clipspindle.js plan spring-launch --overwrite
node bin/clipspindle.js generate spring-launch
node bin/clipspindle.js job spring-launch
```

One sentence of the brief becomes one scene and the target length is shared out between them;
`generate` fills the scenes a job still owes, writing down the backend and the model that produced
each file, so `status` can say later what is ready and what has moved on. `job` reads the record the
run left: one line per step, and every step it did not reach.

A film whose words are already written as markdown - a changelog, a release note, a section of this
file - is planned from that file instead of from a brief: `--script notes.md`, where `#` names the
film, `##` opens a scene, and `duration`, `visual` and `narration` are the scene's `- key: value`
lines. `docs/formats.md` states the format, and what a scene without a duration takes. The
storyboard records the file it was planned from, so `status` says which of the two inputs it came
from, and planning from a different one is refused with both names until `--overwrite` says which is
the master.

## Commands

Every action has a command, and each one is a thin verb over the engine in `src/`:

| Command | What it does |
|---|---|
| `init <name>` | Create a project: `project.yaml`, `brief.md`, the media directories, a template's storyboard. |
| `plan [dir]` | Draft `storyboard.yaml` from the brief in `brief.md`, or from a markdown script with `--script`. |
| `validate [dir]` | Report what stands between a project and a run. |
| `verify <page>` | Read a step page's `Verify:` line the way `cmd.exe` will run it. |
| `status [dir]` | Name the project, the setting that won in each layer, and each scene's asset. |
| `generate [dir]` | Fill the scenes a job still owes, recording what produced each asset. |
| `approve <scene>` | Set a scene `ready` and record the digest and the size of the file it names, so an approval is a fact about bytes. Name the project first if it is not this directory. |
| `job [dir]` | Read a job's record and log: its state, its steps and what it tried. |
| `cancel [dir]` | Ask a running job to stop at its next step. |
| `assemble [dir]` | Build `edit/rough-cut.yaml` from the scenes that have an asset. |
| `timeline [dir]` | Read the cut in film order, or rewrite it with `--scenes`. |
| `variant [dir]` | Read the alternates `edit/variants.yaml` holds, apply one with `--name`, or record one from a patch file with `--record`. |
| `brand [dir]` | Read the kits `brands/` holds: one row per kit with its file and the blocks it states. |
| `review [dir]` | Read a version's `reviews/<version>.yaml`, add a frame-anchored comment with `--comment`, record a digest-named decision with `--decision`, or resolve one with `--resolve`. |
| `preview [dir]` | Render the cut at preview size, to `edit/preview.mp4`. |
| `export [dir]` | Render a delivery version of the cut, into `exports/`, in one of `landscape`, `vertical`, `square`, `portrait`, `classic` or `tall`, with `--platform` for the place it is going. |

`--json` prints any report as data rather than as text, which is what a script wants. The exit codes
keep "it did it" (`0`) apart from "the project says no" (`1`) and "you typed it wrong" (`2`), so a
script never has to read a sentence to find out which happened. A machine another job holds is the
one refusal there is nothing to fix: the run exits `3`, and what a script does is wait.

## The pack

`export` writes four things into `exports/`: the film, the record of the settings the render used, a
report that folds every check into `pass`, `warn` or `fail`, and `<format>-publish.txt` - the title
candidates, the tags, the label that says a model made part of what you are looking at, where each
asset came from, and the quality lines, in the language the film is in. Naming a platform -
`shorts`, `tiktok`, `reels`, `feed` or `wide` - cuts the copy to that place's caps and says what the
film breaks there.

Nothing is uploaded, and nothing leaves the machine: the pack is a folder you drag into a backend
yourself, and this tool holds no key and opens no connection of its own.

## The page

```powershell
node gui/server.js spring-launch
```

That serves the storyboard, the settings, the job and its log, the cut as a timeline you can reorder
and re-time - by dragging a row onto a frame, where it snaps to its neighbours, or by typing the
number - and a preview - over the same functions the command line calls, so the page is a second
caller of the engine rather than a second pipeline. It is a page for one machine: a request has to
be addressed to `127.0.0.1`, `localhost` or `[::1]` - the name in its `Host` header - and
anything else is answered `403` before a route is read, so a page at a domain that resolves here
cannot use it. A request that carries an `Origin` has to name one of those three as well, and one
made by a page at any other address is answered `403` before its body is read; a request that
states no `Origin` is served, because the suite and a person's `curl` are callers too. The file it
writes is the film the CLI previews and exports, with the kit's colours, type, caption theme and
end card drawn into it. `--port <n>` picks a port; without one it asks for a free one and prints
the URL. The browser tab carries the favicon in [`docs/branding/`](docs/branding/README.md),
which also holds the mark, lockup and social card.

## Status

![progress](docs/badges/progress.svg)

The count is derived, not typed: `scripts/badges.mjs` reads the segment pages and how many of them
closed, writes the figure into `docs/platforms.json`, and draws the image from it. In a clone, which
has no plan tool, it counts the commits the changelog names instead and says which source it read.
CI runs `--check`, so an entry, an image or a derived count that disagrees with the tree is red.


The first release is v0.1.0 (2026-12-24): `package.json` and `package-lock.json` state it, the
changelog opens on it, and `test/release.test.js` proves a local generation renders, previews and
exports. Two gaps are worth knowing before you start.

- `generate` runs the backend `project.yaml` names. `mock` writes a deterministic placeholder per
  scene, which proves the pipeline without a GPU; `local` runs a program on this machine, and it
  needs two things the project states: the weights at `generation.local.model.file`, and the program
  at `generation.local.runtime.command`. A project that states neither is refused with the leaf it
  lacks, and `validate` names the file or the program this machine does not have.
- `preview` and `export` need playable media: imported footage, a finished local generation, or a
  drawn title card. A `mock` asset is a placeholder ffmpeg refuses - it proves the orchestration,
  not the picture.

## Troubleshooting

The full refusal table is in
[section 9 of the user guide](docs/user-guide.md#9-errors-and-troubleshooting). The ones a first
run meets most often:

- **`no project.yaml` (exit 1).** The directory is not a project. Run from the project directory
  or pass `[dir]`.
- **`preview` or `export` refuses a mock asset.** A `mock` asset is a placeholder ffmpeg cannot
  decode. Generate with the local backend, import playable media, or draw a title card.
- **A local generation is refused with a dotted leaf.** The project must name the weights at
  `generation.local.model.file` and the program at `generation.local.runtime.command`; `validate`
  names the file or program this machine lacks.
- **`render-font-missing`.** A kit names a font file that is not there. Fix `fonts[].path` in the
  kit.
- **Exit 3.** Another job holds the machine's lock; wait for it and run the command again.

A refusal names its exit code (0 done, 1 the project says no, 2 usage, 3 the machine is held), and
`--json` reports the same answer as data.

## Backup and restore

A project is a directory: `project.yaml`, `brief.md`, `storyboard.yaml`, `assets/`, `edit/`,
`brands/` and `reviews/`. Copy the whole directory to back it up and copy it back to restore it;
there is no database, service or global state outside it. `exports/`, `jobs/` and `logs/` are
written by runs, and `assets/generated/` is derived media: deleting them resets the derived state
while the text, source media and approved assets remain.

## Feedback

Open an issue at https://github.com/seven-lynx/clipspindle/issues for a defect, a question or a
feature request. Report a security hole privately as `SECURITY.md` describes, not in an issue.

## Test

```powershell
npm test
```

The suite reads tracked files only, so a clone has everything the gate needs and CI needs nothing
local. What a green run does not prove is worth the same honesty:

- **No program is called.** Every renderer test reads the argv a renderer would be handed, except
  `test/fixtures.test.js` and `test/release.test.js`, which run the one this machine has. What
  covers it: those tests on a machine with `ffmpeg`, and the published job, which installs the pair
  for exactly that.
- **No model is loaded.** A backend is proved against `mock` and against a script, never against
  weights. What covers it: a `local` generation run, which needs the two things `project.yaml`
  states - the weights and the program.
- **No connection is opened.** The page is served in-process and every test reads files. What
  covers it: nothing here, on purpose - a test that reached the network would be a gate that fails
  on a train.
- **No media is decoded.** Except the fixture film, which a program draws and measures. What
  covers it: `test/fixtures.test.js` and `test/release.test.js`, on a machine where the program
  exists.
- **No font is measured on a machine without one.** `test/overlays.test.js` skips the caption
  budget and `test/render.test.js` skips a caption wrapped in the kit's own type, where no system
  font is installed. What covers it: a machine with a font, which every desktop has.
- **No step page is read in a clone.** `test/reliability.test.js` skips the show-wide Verify: lint
  and `test/package.test.js` skips its read of the real segment page, where the maintainer's local
  record is absent - that record is excluded from git on purpose. What covers it: the gate on the
  machine that writes the record, where both run.

## Licence

AGPL-3.0-only: use it, change it, sell it, host it. Section 13 adds one obligation - a modified
version offered to other people over a network has to offer them its source too. A hosted
ClipSpindle is something the author intends to build, and this keeps those terms in the code rather
than in a policy. Other terms can be arranged with the copyright holder.

Third-party notices for the one runtime dependency and its packages are in `NOTICE`.

Copyright (C) 2026 seven-lynx.
