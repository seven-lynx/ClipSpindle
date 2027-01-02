## Unreleased

### Cross-cutting

- **pending** · 2027-01-01 · 55-the-show-names-its-slices/01-record-the-unrecorded-merges: record
  the three merges the changelog has not got - `CHANGELOG.md` records the merge commits that
  carried PRs 63, 64 and 65, so the changelog gate exits 0 again, and the stamped hash
  `f635aa3` fills a slot still pending when this commit began. The entries the three branches
  wrote describe the work; these three name the merges that landed it. Proved by
  `test/package.test.js` and `test/changelog.test.js`.

- **b107f58** · 2026-12-31 · Merge pull request #65: the page has its picture - the subject is
  `Merge pull request #65 from seven-lynx/docs/65-the-page-has-its-picture`, the merge that
  landed the two page screenshots, the branding note and the header test that reads them.
  Proved by `test/changelog.test.js`.

- **598434f** · 2026-12-31 · Merge pull request #64: the docs say what it prints - the subject is
  `Merge pull request #64 from seven-lynx/docs/64-the-docs-say-what-it-prints`, the merge that
  put the strings `assemble` and `preview` really print into `README.md` and the v0.1.0 release
  notes, and dropped "Added since the tag" from them. Proved by `test/changelog.test.js`.

- **751f35c** · 2026-12-31 · Merge pull request #63: the roadmap carries what is owed - the
  subject is `Merge pull request #63 from seven-lynx/docs/62-the-brief-is-published`, the merge
  that made `PLAN.md` name each remaining release-readiness row once and added the test that
  fails when one stops being named. Proved by `test/changelog.test.js`.

- **f635aa3** · 2026-12-31 · 65-the-page-has-its-picture: the page has its picture -
  `docs/branding/` names the icon set's one surface (the browser tab) and why there is no
  `.ico` and no manifest,
  and `docs/screenshots/desktop.png` (1440x900) and `mobile.png` (390x844) are the real page,
  rendered by `node gui/server.js` against the product-ad template and captured with a headless
  browser. The art baseline's own rule looked for `src/gui` and passed a repo serving its page from
  `gui/`, so it could not fire; it now sees both, and `test/branding.test.js` reads the two PNG
  headers so a re-export at the wrong size fails here first. Proved by `test/branding.test.js`.

- **29ddeae** · 2026-12-31 · 64-the-docs-say-what-it-prints: the docs say what it prints - the
  README quotes what `assemble` and `preview` actually print for the shipped template
  (`edit/rough-cut.yaml: 12 scenes, 30s`, `preview: edit/preview.mp4 - 30s, 31306 bytes`) where it
  said "the four scenes", and says the report reads `fail` on captions because the template burns
  none in. "Get it" now names the release for what it is - source only, nothing built, nothing
  signed - and gives upgrade (`git pull && npm ci`) and rollback (`git checkout v0.1.0 && npm ci`)
  with what an older build does to a newer `schema_version`. The v0.1.0 notes drop "Added since
  the tag", stop claiming a loudness measurement the template's export skips, and carry the same
  upgrade, rollback and not-applicable lines. Proved by `test/release.test.js`.

- **64359a4** · 2026-12-31 · 63-the-roadmap-carries-what-is-owed: the roadmap carries what is owed
  - `PLAN.md` names each remaining release-readiness row once, and marks the three this tree cannot
  pay (no installer, nothing leaves the machine, no updater) as not applicable rather than
  dropping them; `test/citations.test.js` fails when a row stops being named. The local plan's
  section 15 became a dated Given/When/Then table with the command that proves each row, and
  section 19 was reconciled with the show: the paid bullets struck, and an owner named for each
  one still owed. Proved by `test/citations.test.js`.

- **b0f7bbe** · 2026-12-31 · 62-the-brief-is-published: the brief is published - `PLAN.md` at the
  root is tracked, one page, and carries User, Problem, Appetite (proposed, owner to confirm),
  Non-goals with a reason on each, Data with retention and deletion, Interfaces with four `req-N`
  MUST statements and a Verification row each, Risks with a timebox, Done, First slice, and a
  `## Roadmap` block with one bullet per remaining release-readiness row. A stranger cloning this
  repository had no product brief at all: the plan lived in a directory git excludes. The local
  plan links to it instead of copying it, and `README.md` points at it. Proved by
  `test/citations.test.js`.

- **3aa4185** · 2026-12-31 · Merge pull request #62: the gate skips what a clone has not got - the
  subject is `Merge pull request #62 from seven-lynx/fix/61-the-gate-skips-what-a-clone-has-not-
  got`, the merge that un-reds `The gate` on both runners. Proved by `test/changelog.test.js`.

- **1970ef1** · 2026-12-31 · Merge pull request #60: the release exists on origin - the subject is
  `Merge pull request #60 from seven-lynx/feat/48-the-release-exists-on-origin`, the merge that
  landed segment 48. Proved by `test/changelog.test.js`.

- **d256c23** · 2026-12-31 · 61-the-gate-skips-what-a-clone-has-not-got: the gate skips what a clone
  has not got - the tests that read the maintainer step record skip with a reason when it is absent;
  `scripts/release-check.mjs` reads a `gh` that answers "gh auth login" as the absence it is, not
  as `origin has no v0.1.0`; and `.github/pull_request_template.md` is tracked in the lowercase
  letters the test and GitHub both read it by. Proved by `test/package.test.js`,
  `test/reliability.test.js` and `test/release.test.js`.

### The release that exists on origin

- **d42b719** · 2026-12-31 · 48-the-release-exists-on-origin/05-the-release-reads-back: the release
  is read, not asserted - `scripts/release-check.mjs` prints five lines, three a file can settle and
  two only origin can: the tag it carries and the page for it. A clone with no `gh` reports those
  two as `skip` and the reason, and the local three still decide the exit, so the reading is honest
  on a train and real at a desk. `CONTRIBUTING.md` names it beside the gate. Proved by
  `test/release.test.js`.

- **d863c77** · 2026-12-31 · 48-the-release-exists-on-origin/04-the-status-panel-reads-the-releases:
  the count is derived, not typed - `scripts/badges.mjs` reads the segment pages and says how many
  closed, writes that figure into `docs/platforms.json`, and draws the image from it; a run with no
  pages reads the commits the changelog names, so CI checks the image the same way a clone does. The
  entry said `48/49` while the tree had 55 closed, and the old check could never notice a number
  that only ever agreed with itself. Proved by `test/package.test.js`.

- **6fa6d51** · 2026-12-31 · 48-the-release-exists-on-origin/03-the-package-names-the-version-it-
  ships: the command line prints the version it ships - `--version` prints the number `package.json`
  states, read from the file rather than typed a second time in `bin/clipspindle.js`, so a report
  can quote one number and a release has one place to move it. Proved by `test/package.test.js`.

- **4973d8c** · 2026-12-31 · chore: wrap the entry that names the tag check - The entry above the
  tag check's own was wider than the house line length, so this commit wraps it and records itself.
  Proved by `test/changelog.test.js`.

- **7f90223** · 2026-12-31 · 48-the-release-exists-on-origin/02-the-changelog-names-every-tag:
  a tag with no heading is refused - The commit that landed the tag check.
  The commit that landed the tag check. Proved by `test/changelog.test.js`.

- **5771181** · 2026-12-31 · chore: record the step that added the tag check -
  The record commit the step above landed as. Proved by `test/changelog.test.js`.

- **52ff8e7** · 2026-12-31 · chore: record the record -
  The record commit the step above landed as. Proved by `test/changelog.test.js`.

- **00f0ad2** · 2026-12-31 · chore: record the record of the record -
  The record commit the step above landed as. Proved by `test/changelog.test.js`.

- **877af4d** · 2026-12-31 · chore: record the commits this slice has landed -
  The merge main owed, the release page written into the tree, and the two records after it, so the
  check that reads the history is green on the tip. Each entry repeats the subject of the commit it
  names. Proved by `test/changelog.test.js`.

- **fa8672d** · 2026-12-31 · 01-the-tag-and-the-page-exist-on-origin: the tag has its page in the
  tree - The body of the release page, written there line for line, so the test that reads
  `docs/release-notes/v0.1.0.md` has a file. GitHub serves the same lines back:
  `gh release view v0.1.0 --json body` and the file match. Proved by `test/release.test.js`.

- **a9b9211** · 2026-12-31 · 01-the-tag-and-the-page-exist-on-origin: 01-the-tag-and-the-page-exist-
  on-origin - The record of the first step, and the badge that record moved with it.
  Proved by `test/changelog.test.js`.

- **2eca86e** · 2026-12-31 · chore: record the page the tag was re-cut from - The page cut again
  from the file, with what landed after the tag added to it. Proved by `test/release.test.js`.

- **38ff9f0** · 2026-12-31 · Record the stamp of the stamp -
  Fills the hash of `487ac9a` and carries itself, which is the second pass a file takes when its own
  stamp lands after it. Proved by `test/changelog.test.js`.

- **1a775b9** · 2026-12-31 · Merge pull request #59 from feat/54-the-recurrence-is-gated -
  The merge commit `1a775b9` that landed segment 54 as "Merge pull request #59 from
  seven-lynx/feat/54-the-recurrence-is-gated" is recorded here, because a merge commit carries no
  entry of its own and the changelog check would otherwise call it unrecorded. Proved by
  `test/changelog.test.js`.

- **487ac9a** · 2026-12-31 · Record the stamp -
  Fills the hash of the commit before it, and carries itself. Proved by `test/changelog.test.js`.

- **7277ebc** · 2026-12-31 · Name the show the way a clone can read it -
  `test/citations.test.js` refused three of this slice’s scripts: a help line, a comment and a
  constant each spelled the local-only show in a tracked file, which is the one thing a published
  file may not do. The help line says the caller names the directory, the comment says where the
  show sits without spelling it, and the constant is built rather than written. Proved by
  `test/citations.test.js`.

- **08c7535** · 2026-12-31 · Record the segment’s commits -
  The four entries this slice wrote named their steps and the shape the file keeps: one waiting
  hash, the separator this file uses, and every line inside the house width. This commit fills
  f31d9d9 in and carries itself. Proved by `test/changelog.test.js`.

- **f31d9d9** · 2026-12-31 · 54-the-recurrence-is-gated/04-the-segment-close-reads-the-show:
  it-closed: Read the page - A segment closed on its Definition of done, and the scaffold writes a
  placeholder sentence that reads like one, so a slice could close on prose nobody wrote.
  `node scripts/gate.mjs --segment <id>` reads the page, quotes the bullets back, and refuses the
  scaffold sentence, a Definition of done with no bullet, a bullet naming no command or path, and a
  page still carrying the scaffold's opening line. `CONTRIBUTING.md` names the check and the
  ledger one beside it. Proved by `test/package.test.js`, which closes this slice's own page and
  refuses a fixture carrying the scaffold sentence.

- **4d988f3** · 2026-12-31 · 54-the-recurrence-is-gated/03-a-red-verify-has-a-reason-to-be-red:
  Refuse a dead
  verify - The `cmd` class recurred 100 times after its closure and every row is a command that
  failed to run rather than a work that was never there. `scripts/verify-lint.mjs` reads every
  step page's `Verify:` and refuses the shapes that cannot start: a bare `cd` with nothing
  chained, a `cd` that climbs out of the tree, and a node call naming a file the tree does not
  carry. It also found eleven pages carrying the same `Verify:` line twice, now one. Proved by
  `test/reliability.test.js`, which runs the linter over the show and over a fixture that climbs
  out.

- **4a835f7** · 2026-12-31 · 54-the-recurrence-is-gated/02-the-gate-is-where-the-rules-say: Prove
  the
  gate as a command - `test/package.test.js` read the gate as a function, so the entry point - the
  flag, the spawn, the exit - was the half nobody held, and `scripts/gate.mjs` carried two
  statements on one line where the gate is invoked. A test now spawns `node scripts/gate.mjs` and
  reads a line per check and the trailing verdict; a second names a tools directory whose guard
  exits 1 and reads exit 1 with `no guard` rather than a stack trace. Proved by
  `test/package.test.js`.

- **a3ea7fd** · 2026-12-31 · 54-the-recurrence-is-gated/01-the-ledger-is-committed: Publish the
  ledger - The rows this tree wrote sat in a profile ledger outside every clone, so `claim` (56)
  and `cmd` (100) kept recurring past their closures while `npm test` could read none of it.
  `docs/retro-ledger.jsonl` is those rows, in the profile order, and `scripts/retro-check.mjs` is
  the spine run against the file: an id read twice, a class or cost outside the vocabulary, an
  occurrence with no evidence, a close with no rung are each named by line and id. Proved by
  `test/reliability.test.js`, which runs the published file green and a copy carrying a repeated
  id red.

- **57a828c** · 2026-12-31 · Merge pull request 58 from
  seven-lynx/feat/53-the-gate-a-stranger-runs — the merge that put the gate segment on main, with
  the pull request template read as a form, scripts/gate.mjs stating the three checks once, and
  CONTRIBUTING.md naming it. A merge commit moves no file, so it carries no entry of its own;
  this one names it. Proved by `test/changelog.test.js`.

- **438a0b4** · 2026-12-31 · 53-the-pull-request-and-the-gate-are-what-a-stranger-runs/
  03-a-contributor-is-told-the-gate: Tell a contributor the gate —
  `CONTRIBUTING.md` named `npm ci` and `npm test` and nothing else, so the page that describes a
  change described one of the three checks a commit is held to. It now names `node scripts/gate.mjs`
  as the gate, says what a clone sees when the two plan checks are not on the machine (`skip` and
  the reason), and keeps `npm test` as the half that runs anywhere. `test/citations.test.js` asserts
  the page names the command, that the script it names is tracked, and that the skip is explained;
  removing the command or the sentence was run and turned the test red. Proved by
  `test/citations.test.js`.

- **2f521f7** · 2026-12-31 · 53-the-pull-request-and-the-gate-are-what-a-stranger-runs/
  02-the-gate-is-one-command: State the gate once, in a tracked script —
  The three checks a commit runs were three commands in a rule file a clone does not carry, retyped
  each turn. `scripts/gate.mjs` is the one place they are written: it runs the show, the changelog
  and the suite in the rules' order, prints one line each with that command's own exit, and exits 1
  naming the first that failed. A check whose tree is not here - a clone with no show, or no tool
  beside it - says `skip` and the reason rather than failing a gate nobody there can complete, and
  the verdict counts what actually ran. A test reads the order, runs the gate with a stubbed red
  check and asserts the red gate and the name, and runs it over an empty tree to assert the skip is
  visible. Proved by `test/package.test.js`.

- **6ca4fcc** · 2026-12-31 · 53-the-pull-request-and-the-gate-are-what-a-stranger-runs/
  01-the-pull-request-template-is-read-as-a-form: Read the pull request template as a form —
  `.github/pull_request_template.md` asks every branch for the eight questions a reviewer needs and
  was the one form in the tree no code read, so a heading dropped in a tidy-up took its question
  with it. `test/package.test.js` now parses the template into its headings and the prose each one
  owns, asserts the eight in order, and holds the Verification section to the `Verify:`, the exit
  and the counts a done event records. Each of the three mutations - a renamed heading, a dropped
  field, an empty section - was run and turned the test red. Proved by `test/package.test.js`.

- **807c928** · 2026-12-31 · Record the segment merge —
  The merge commit GitHub made for the segment carried no entry, so the changelog check called
  it unrecorded. This entry names it, and the stamp commit that follows fills its hash.
  Proved by `test/changelog.test.js`.

- **7e67ce5** · 2026-12-31 · Record the segment's commits —
  The entries for the commits above name their subjects, and a hash cannot be written before the
  commit exists. This one fills in the hashes and lands its own entry in the same change.
  Proved by `test/changelog.test.js`.

- **35f35ea** · 2026-12-31 · Merge pull request 57 from seven-lynx/rebuild-52 —
  The segment arrives in this squash merge: a `Verify:` line a command prompt cannot run is
  refused as one `ok`/`no` line, a page naming a platform id the entry has not got is refused by
  a test, and a record names the branch it read on both sides of its `Verify:`.
  Proved by `test/citations.test.js`.

- **b3643c7** · 2026-12-31 · Publish the segment count —
  The segment closes at 46 of 46, so the count badge and the entry it is drawn from move
  together; `scripts/badges.mjs` wrote both, and `test/package.test.js` proves the committed
  image is the one the entry asks for.
  Proved by `test/package.test.js`.

- **0736ae5** · 2026-12-31 · Name the branch a done read —
  `done --verify` refused a branch carrying an unrecorded commit with `feat/<segment>` and
  nothing else, so a session re-read `brief` to learn what it had missed. `src/verify.js` now
  reads the branch and the tree twice and holds the sentence that names both values, and
  `test/cli.test.js` proves the unchanged case, a branch that moved, and a dirty tree.
  Proved by `test/cli.test.js`.

- **232068f** · 2026-12-31 · Prove the platform ids the entry carries —
  A step page naming `Platform: node` was refused only after its step was green, because the
  entry's only id is `cli`. `src/platforms-entry.js` reads a page's header and refuses an id
  the entry has not got, naming the ids it does have; `scripts/badges.mjs` exports
  `PLATFORM_ID`, and the suite proves every id is one the renderer can draw.
  Proved by `test/package.test.js`.

- **d9b4399** · 2026-12-31 · Refuse a Verify line a command prompt cannot run —
  A step page written with backticks around its `Verify:` command was refused only when the step
  came up in the order, and five pages were rewritten by hand to recover. `src/verify.js` reads
  the line as `cmd.exe` will run it and refuses backticks, emphasis, a here-string and an
  unfilled scaffold; the `verify <page>` verb prints the one-line verdict and its exit code.
  Proved by `test/citations.test.js`.

- **a10e196** · 2026-12-31 · Record the changelog correction —
  The entry for `b80c82d` carried a title that paraphrased the commit's subject, so the changelog
  check could not match the two and called the commit unrecorded; the entry now repeats the
  subject. The commits that followed are records of records, so each carries its own entry in the
  commit that lands it rather than a rewrite of history the protected branch refuses. Proved by
  `test/changelog.test.js`.

- **3a9a536** · 2026-12-31 · Record the commit that checks the honesty list —
  The entry for `b80c82d` carried a title that paraphrased the commit's subject, so the changelog
  check could not match the two and called the commit unrecorded. The entry now repeats the
  subject. Proved by `test/changelog.test.js`.

- **b80c82d** · 2026-12-31 · Check the honesty list a green run cannot prove —
  `README.md`'s "what a green run does not prove" section is five paragraphs claiming a test and a
  reason, and nothing read it, so a renamed test file would have left a pointer to nothing. A new
  `test/readme.test.js` reads each bullet and fails when one loses its bold claim, loses its
  `What covers it:` sentence, names a `test/*.test.js` that is not in the tree, or says a test
  skips while the file it names calls no `t.skip`. Proved by `test/readme.test.js`.

- **345aafc** · 2026-12-31 · The guide's citations name their identifier —
  Eight sentences in `docs/user-guide.md` pointed at a line that declares a constant without
  naming it, so a reader following the citation landed on a line they could not match to the
  prose. Each one now names the identifier its line carries: `DEFAULT_RENDERER`, `LOOPBACK`,
  `SCHEMA_VERSION`, `DEFAULT_JOB`, `JOB_ID` and `ASPECT_RATIOS`. The remaining twenty-three
  citations are ranges or comment blocks, which no single line declares, and they are left
  alone. Proved by `test/citations.test.js`.

- **2d44726** · 2026-12-30 · Use the house spelling in the new lines —
  Three sentences this slice added said `colour`; the house spells it `color`, so `docs/formats.md`,
  `CHANGELOG.md` and `test/render.test.js` now say the word the ruling names. Proved by
  `test/changelog.test.js`.

- **b1c7d7a** · 2026-12-30 · Record the #56 merge —
  The merge commit `b1c7d7a` that landed segment 51 as "Merge pull request #56 from
  seven-lynx/feat/51-a-post-the-phone-would-watch" is recorded here, because a merge commit carries
  no entry of its own and the changelog check would otherwise call it unrecorded. Proved by
  `test/changelog.test.js`.

- **9fdab51** · 2026-12-30 · The report names a picture that repeats —
  The delivery report gains a `pictures` item: it counts the scenes the model drew and the distinct
  files behind them, and a file used by more than one scene is a `warn` naming the file and every
  scene it returns in. A recording or a still used twice is not counted, because the item is about
  the model's output. The item is stated in `src/quality.js` and `docs/formats.md`. Proved by
  `test/quality.test.js`.

- **478cef8** · 2026-12-30 · The report names a shot that freezes —
  `exports/<format>.report.yaml` gains a `beat` item: for every generated scene whose storyboard
  states the seconds of its shot, the picture it holds at its slow-down is compared with the
  seconds the cut gives it, and a scene that stops short is a `warn` naming the scene, both
  numbers and the seconds the last frame is held. A film with no generated scene passes; one that
  states no seconds skips the check, and `skipped` says so. `HELD_FRAME_TOLERANCE_SECONDS` is
  stated in `src/quality.js` and the item in `docs/formats.md`. Proved by `test/quality.test.js`.

- **b1ee3d5** · 2026-12-30 · A picture of another shape fills the frame with itself —
  `filterText` no longer pads a media scene onto the flat background: the shaped stream is split, a
  covered, blurred and dimmed copy fills the frame, and the whole picture is laid over it, so a
  16:9 demo, still or model clip inside a 9:16 film arrives on its own picture rather than on bars.
  A drawn card keeps its color, because there is no picture behind it. `FILL_BLUR_SIGMA` and
  `FILL_DIM` are stated in `src/render.js` and in `docs/formats.md`. Proved by
  `test/render.test.js`, including a real render where `ffmpeg` is installed.

- **ae157ec** · 2026-12-30 · The first project is shot for a phone —
  `init` writes `generation.profile: quality`, the four-take 704x1280 cell that is the only one a
  phone kept, so a new project is not set up on the takes that read as a mannequin at arm's length;
  `low-memory` stays the stated profile for a smaller card, and the fixture tests that measure other
  behavior now say which profile they mean. The entry for `628583b` also gains the number of the
  pull request it landed as, so the changelog check stops calling that commit unrecorded. Files:
  `src/init.js`, `docs/formats.md`, `docs/user-guide.md`, `test/init.test.js` and the fixtures that
  state `low-memory`. Proved by `test/init.test.js`.

- **628583b** · 2026-12-29 · Move the citation numbers onto the lines they name (#55) —
  seven `path:line` claims in `CHANGELOG.md` and `docs/user-guide.md` pointed at a blank
  line or at a line naming something else, so a reader following `DEFAULT_RENDERER`
  (`src/render.js:100`), the aspect ratios (`src/project.js:63`), the mock's placeholder
  write (`src/backends/mock.js:242`), `writeText` (`src/project.js:121`) or the rough-cut
  write (`src/timeline.js:425`) landed nowhere. The numbers now name those lines, and the
  two changelog entries for the branch steps segment 50 squashed away are folded into the
  squash merge's own entry. Proved by `test/changelog.test.js`.

## 0.1.0 — 2026-12-24

### Cross-cutting

- **9a59082** · 2026-12-24 · 50-the-post-release-checks-hold: The post-release checks hold
  on main (#54) — the segment arrived in this squash merge: `scripts/badges.mjs` normalizes
  CRLF before comparing a committed badge, so `node scripts/badges.mjs --check` exits 0 on a
  Windows checkout with a clean working copy, and `test/package.test.js` holds both the CRLF
  case and a changed image failing; the changelog entries for the two branch steps are
  folded into this one. Proved by `test/package.test.js`.

- **b61de61** · 2026-12-24 · 49-the-release-leftovers-are-paid: The release leftovers are
  paid (#53) — the segment arrived in this squash merge: `CHANGELOG.md` records the v0.1.0
  squash merge `d905012`; `gui/index.html` links `/favicon.svg` and `gui/server.js` serves
  `docs/branding/favicon.svg` as `image/svg+xml`; `test/branding.test.js` holds the brand
  assets and sizes while `README.md` links the brand doc; and the changelog and README lines
  are wrapped inside 100 columns. Proved by `test/changelog.test.js`, `test/gui.test.js`,
  `test/branding.test.js` and `test/readme.test.js`.

- **d905012** · 2026-12-24 · 48-the-v0-1-0-release-is-cut: The v0.1.0 tag and release
  exist on main (#52) — the segment arrived in this squash merge: `docs/release-notes/v0.1.0.md`
  states what 0.1.0 ships with its tagged install and known limits and `README.md` links it; the
  annotated tag `v0.1.0` and its GitHub release page exist on `origin/main` with the notes file
  as the body, and `release --check` reports the head published and Latest. Proved by
  `test/release.test.js`.

- **6dc7ce1** · 2026-12-24 · Backfill the v0.1.0 merge entry so the changelog gate is green (#51) —
  `CHANGELOG.md` stamps the 0.1.0 release entry with the squash merge `e384a00`, whose subject
  repeats `(#50)`, and records the squash merge `6dc7ce1` above it, so the changelog check
  reports every commit in main's history. Proved by `test/changelog.test.js`.

- **e384a00** · 2026-12-24 · Cut v0.1.0 (#50) —
  `package.json` and `package-lock.json` state `0.1.0`; the changelog opens on `0.1.0 — 2026-12-24`
  and the squashed segment 45 record names its merge commit `18f6e64`. `README.md` names the
  `v0.1.0` install and the first release, `docs/user-guide.md` states `0.1.0`, and
  `test/release.test.js` holds the version surfaces together while proving a local generation
  renders, previews and exports through the command line. Proved by `test/release.test.js`.

- **18f6e64** · 2026-12-23 · 45-honest-front-door: The front door is honest (#49) —
  the segment's three changes arrived in this squash merge: `CONTRIBUTING.md` gives the public
  steps a clone can run (`npm ci`, `npm test`, the changelog rule and the pull request template)
  and `test/citations.test.js` refuses a published file that cites a local-only record; `NOTICE`
  lists every package `package-lock.json` installs with its version, license and copyright line
  and reproduces the MIT notice, with `test/notices.test.js` keeping it in step; `README.md`
  answers troubleshooting, backup and restore, and feedback and points at `NOTICE` from the
  licence, with `test/readme.test.js` reading each section. Proved by `test/citations.test.js`,
  `test/notices.test.js` and `test/readme.test.js`.

- **a9d8b23** · 2026-12-23 · Add Designer brand baseline (#48) —
  the approved brand baseline lands under `docs/branding/`: the README, primary and mono marks,
  the horizontal logo lockup, the favicon, the 512px icon and the 1200x630 social card; no source
  change. Proved by `test/changelog.test.js`.

- **4fa4d89** · 2026-12-22 · Publish one platform state in the platform entry —
  `docs/platforms.json` no longer publishes a derived `states` map: `badge update` writes each
  platform's state into its own `platforms[].state`, `override` wins when set, and the renderer
  and `badge check` read that entry as the single state. The renderer in `scripts/badges.mjs`
  follows the same rule, and `test/package.test.js` proves the old map no longer decides a badge
  and the committed entry carries one state per platform. Proved by `test/package.test.js`.

- **2afa6f5** · 2026-12-22 · 44-research-enhancements: research-enhancements (#46) —
  the segment's three changes arrived in this squash merge: argv budget and the filter script file
  (a render command line is measured against `ARGV_BUDGET_CHARS` and refused before the program
  starts when over it, a graph over `SAFE_ARGV_CHARS` is written beside the film and passed as
  `-/filter_complex <file>`, and the graph file is removed when the run ends; the squashed
  43-debt-sweep record now names the commit that landed it), content-addressed assets for
  cross-project dedupe (each project points at a shared cache blob by the approval's sha256 digest
  in `library/<name>.yaml`; the second project reuses the blob instead of copying it, an edited
  blob is refused, and a fresh scan trusts the cache record without re-hashing; engine only), and
  review decisions as a version sidecar (one `reviews/<version>.yaml` per cut revision holds
  frame-anchored comments and digest-bound decisions; a revision bump leaves old comments
  readable as history, a decision must name the file or digest it approved, and the `review` verb
  exposes the proxy, contact sheet and compare view paths). Proved by `test/review.test.js`,
  `test/cli.test.js`, `test/library.test.js`, `test/render.test.js` and `test/fixtures.test.js`.

- **f753802** · 2026-12-22 · 43-debt-sweep: debt-sweep (#45) —
  the merged branch renamed the open step pages' report citations to absolute paths so
  `doctor`'s cites warning cleared, and gave every segment folder a plan section with what the
  slice is for and the day its gate closed; no source change. Proved by `test/changelog.test.js`.

- **f704da5** · 2026-12-22 · 40-the-nine-films-again: The nine films again (#44) —
  all nine demo films and clipspindle's own project are planned from markdown scripts,
  rendered in twelve scenes each with the kit, grade, logo, lower third, bed, join cues,
  measured voice and captions, and exported at their stated shapes with zero failures; the
  changelog keeps local note paths out of the published entries. Proved by
  `test/changelog.test.js`.

- **b2fd6e6** · 2026-12-22 · Print the author and license a scene states in the pack credits (#43) —
  `storyboard.yaml` scenes may state `visual.author` and `visual.license` as optional leaves under
  `visual`, so `SCHEMA_VERSION` stays `2`; the pack's credits line names each beside the file, its
  type and scene when it is there, and never invents one. `docs/formats.md` states both fields and
  the pack's credits. Proved by `test/publish.test.js`.

- **6f878a5** · 2026-12-22 · 39-a-script-writes-a-shot: A script writes a shot (#42) —
  a script scene may state `move`, `join` and `cue` beside its visual and narration: `move` reaches
  `visual.shot.camera` and `join` reaches `transition_in`, each refused with its line number and the
  names this build draws before a file is written, and `cue` reaches the scene's `cue` unchanged.
  `docs/formats.md` states the three keys and both closed lists. Proved by `test/planner.test.js`.

- **10dbca1** · 2026-12-22 · 38-a-kit-that-dresses-a-shot: A kit that dresses a shot (#41) —
  a kit's logo may state its project-relative `path`, `corner`, `size` and `opacity`, and the render
  graph overlays it once on the finished film after the joins, so every frame carries the mark at
  the named corner, size and opacity. `motion` is a known kit block stating `move`, `join` and
  `grade`, each held to a closed list: `SHOT_CAMERAS`, `TRANSITIONS` and `GRADES`, with a scene
  inheriting `motion.move`, a cut entry inheriting `motion.join`, and the plan and task taking
  `motion.grade` before `look.grade`. A kit may also state named `lower_third` entries with a
  `name` and `title`, and a scene names one in `lower_third` for `LOWER_THIRD_SECONDS` of its own
  band, drawn in the kit's accent; a missing entry is `lower-third-missing` and an overflowing one
  is `overlay-overflow`. `docs/formats.md` states the blocks, scene field, constants and closed
  lists. Proved by `test/formats.test.js`, `test/overlays.test.js`, `test/render.test.js` and
  `test/variants.test.js`.

- **d420575** · 2026-12-22 · Merge pull request #40 from
  seven-lynx/feat/31-a-shot-runs-on-this-machine — the merge that put
  the shot-runs-on-this-machine segment on `main`, with `1c53390` as the
  driver-on-a-rented-box step in its branch. Proved by `test/changelog.test.js`.

- **1c53390** · 2026-12-22 · A driver on a rented box —
  a driver reads its endpoint from `COMFY_URL` and its token from `COMFY_TOKEN`, never from
  `project.yaml`, and a program that names its price prints one JSON line the job record keeps
  beside its seconds as `cost` and `currency`. The example driver sends the token as a bearer
  credential and reports money only when given a rate. `docs/formats.md` states the variables, the
  cost line and the record keys. Proved by `test/formats.test.js`, `test/local-backend.test.js` and
  `test/jobs.test.js`.

- **30b8124** · 2026-12-22 · Merge pull request #39 from seven-lynx/feat/37-a-voice-worth-hearing —
  the merge that put the voice-worth-hearing segment on `main`, with `c971177`, `a31610c` and
  `f881b3f` in its branch. Proved by `test/changelog.test.js`.

- **c971177** · 2026-12-21 · The voice comes before the talking shot —
  `visual.shot.talking: true` marks a scene whose subject speaks its narration, and a run speaks
  and measures that line before asking a model for the shot. A talking shot whose narration has no
  measured audio is refused before the backend is inspected or asked, naming the file it waits
  for; a scene ordered that way carries `narration_first: true` in the report.
  `docs/formats.md` states the leaf, the order and the refusal. Proved by `test/generate.test.js`.

- **a31610c** · 2026-12-21 · A caption is a sentence — a scene's `narration` is split into
  sentences and each sentence is its own cue, in order, with the scene's seconds shared between them
  in proportion to the characters each says and the last sentence ending on the scene's last frame.
  `src/render.js` draws each cue only for its own window; a sentence too long for its band is still
  reported `overlay-overflow` rather than cropped. `docs/formats.md` states the rule. Proved by
  `test/overlays.test.js` and `test/render.test.js`.

- **f881b3f** · 2026-12-21 · A second program worked out — `docs/formats.md` works two voice
  programs beside each other: `espeak-ng`, a system voice, and `piper_tts`, an offline engine with
  a voice on disk, each with its install line, disk size, per-scene time, licence and the
  placeholders it fills. `test/formats.test.js` holds the voice section to `VOICE_PLACEHOLDERS` and
  speaks a scene through each worked block, and `README.md` points at both. Proved by
  `test/formats.test.js`.

- **2d28106** · 2026-12-21 · Merge pull request #38 from seven-lynx/feat/36-the-film-has-a-sound
  — the merge that put the film-has-a-sound segment on `main`, with `13de556`, `4f7aedb` and
  `03ea4f8` in its branch. Proved by `test/changelog.test.js`.

- **cb41ff7** · 2026-12-21 · Wrap the changelog lines the sound segment added — the entries for
  `13de556`, `4f7aedb` and `03ea4f8` and the `4084617` merge ran past the house width, so they are
  wrapped at 100 columns with their words unchanged. Proved by `test/changelog.test.js`.

- **03ea4f8** · 2026-12-21 · The delivery levels itself — an export passes its mix through
  `loudnorm` in one pass to the `-14` LUFS target with a `-1` dBTP true-peak ceiling, and the
  delivery record keeps the integrated loudness the finished film measured as `loudness_lufs`. A
  preview is not levelled, so the cut as it was drawn and the delivery are never confused.
  `docs/formats.md` states the target constant, the ceiling and the record key. Proved by
  `test/render.test.js` and `test/formats.test.js`.

- **4f7aedb** · 2026-12-21 · A cue on the cut — `edit/rough-cut.yaml` now takes an `sfx` list of
  cues, each naming a second (`time_seconds`) or a join (`join`, the scene it opens), a
  project-relative `file` and a `gain_db` level. The filter graph delays each cue to its resolved
  frame before mixing it over the narration and bed, and a cue whose file is missing is an
  `asset-missing` finding naming the cue's index. A cut with no cues renders the mix it did before.
  `docs/formats.md` states both placements and the cue keys. Proved by `test/assemble.test.js` and
  `test/render.test.js`.

- **13de556** · 2026-12-21 · A bed that ducks — a cut naming narration and music now mixes the
  bed through `sidechaincompress` keyed on the voice: threshold `0.05`, ratio `8`, release `250` ms,
  with the bed at `music_gain_db` when the cut states one and `-12` dB otherwise. A cut with no
  music renders the narration chain it always did, and a stated gain still wins over the default.
  `docs/formats.md` states the compressor's three settings and the default level. Proved by
  `test/render.test.js` and `test/formats.test.js`.

- **4084617** · 2026-12-21 · Merge pull request #37 from
  seven-lynx/feat/35-the-film-is-cut-not-stacked — the merge that put the film-is-cut segment on
  `main`, with `2551a2a` and its three steps in its branch. Proved by `test/changelog.test.js`.

- **2551a2a** · 2026-12-21 · The shots are graded into one film — every scene in the render
  graph passes the same grade chain in frame order: color levels, contrast, a vignette, grain and an
  upscale to the film's frame. A kit may name its grade in `look.grade`, a project that states none
  gets this build's `house`, and the plan reports which grade was drawn. A 480p generated clip and
  a 720p screenshot in one cut are compared at one size, and the graph shows the shared upscale.
  `docs/formats.md` states the chain and the default. Proved by `test/render.test.js` and
  `test/formats.test.js`.

- **6a112d2** · 2026-12-21 · Eight joins — `TRANSITIONS` is now the closed list `cut`, `fade`,
  `dissolve`, `wipe`, `slide`, `zoom`, `circle` and `flash`, each with its default length in
  `TRANSITION_SECONDS` (`fade` keeps its `0.5`), and the renderer maps each join to its own ffmpeg
  `xfade` transition while `cut` stays `concat`. A join longer than half of either scene is
  shortened to half the shorter one rather than swallowing it, an unknown name is refused with the
  eight names, and the timeline reads and writes every join. `docs/formats.md` states the table and
  defaults.
  Proved by `test/formats.test.js`, `test/render.test.js` and `test/timeline.test.js`.

- **a877067** · 2026-12-21 · A clip has a window — a scene may state `visual.clip` with
  `in_point_seconds`, `slow_down` and `hold`, and the render graph cuts that window with `trim`,
  stretches it at the stated playback rate with `setpts`, and holds the last frame with `tpad`
  when the clip is shorter than its beat rather than ending early. Two scenes naming one clip
  produce two different windows in the argv. `docs/formats.md` states the three keys and the
  slow-down rate. Proved by `test/render.test.js`.

- **a4ca31e** · 2026-12-21 · A beat is told in several shots — `product-ad` now seeds twelve
  shot-length scenes and `feature-guide` fourteen, each with its own purpose and every word marked
  `TODO:`, while both durations still add up to their stated length exactly; `repo-tour` and
  `repo-short` keep their repository beats. `docs/formats.md` describes the shot beats. Proved by
  `test/templates.test.js`.

- **f6ee8bb** · 2026-12-21 · Merge pull request #36 from seven-lynx/feat/34-a-night-of-shots
  — the merge that put the night-of-shots segment on `main`, with `b4c397e` and `217a469` in its
  branch.
  Proved by `test/changelog.test.js`.

- **217a469** · 2026-12-21 · The morning report — `job` prints each scene as takes made, the kept
  take and the refused takes with its seconds, and closes with the total seconds spent and the
  one command to run next (`generate` until the record is complete, then `assemble`). `job --json`
  carries the same numbers as `report` beside the record and log, the same object `GET /api/job`
  answers with (`jobReport` in `src/jobs.js`). Proved by `test/cli.test.js`.

- **b4c397e** · 2026-12-21 · The run takes every shot — a `quality` job now resumes a scene partway
  through its takes: a take that landed stays on the step's `takes` list, the step stays `pending`
  until the last shooting lands, and `generateProject` takes the finished takes back as `resume` so
  the model is not asked to roll them again. A scene a killed run left `queued` or `generating` is
  opened as work instead of being reported as nothing owed, and every run releases `jobs/gpu.lock`
  when it ends or falls over. The retry budget still applies per take and a refused scene is
  written down while the night continues to the next. `docs/formats.md` states the step and asset
  states as a resume reads them. Proved by `test/jobs.test.js` and `test/generate.test.js`.

- **4d2facb** · 2026-12-21 · Merge pull request #35 from
  seven-lynx/feat/33-a-render-worth-the-wait — the merge that put the render-cost segment on
  `main`, with `9583fc2`, `39b8127`, `ecb7cd3` and `f0c0459` in its branch. Proved by
  `test/changelog.test.js`.

- **f0c0459** · 2026-12-21 · Wrap the changelog line the render segment added — the entry for
  `9583fc2` ran to 102 columns and `test/changelog.test.js` refused it at the gate; the line is
  wrapped at the house width and the entry's words are unchanged. Proved by
  `test/changelog.test.js`.

- **ecb7cd3** · 2026-12-21 · A render says what it cost — a job record's step now keeps `seconds`
  (the wall seconds its takes spent), `frames` (the shot's stated frames, else the scene at the
  project rate, one for a still), `steps`, `size` and `refine` beside the `takes` it made and the
  `kept` take; `describeStep` (`src/jobs.js`) turns them into one line a person reads and `job`
  prints it under the step rather than the block. `docs/formats.md` states the record's new leaves
  and how two profiles compare leaf by leaf. Proved by `test/jobs.test.js` (and the job line by
  `test/cli.test.js`).

- **39b8127** · 2026-12-21 · The cost is printed before the night — `costOf` and `priceRun`
  (`src/generate.js`) take the run's `takes` and fold each scene's estimate that many times, the
  answer states the count, and `generateProject`, `runJob` and the printed cost line carry it, so a
  `quality` queue is priced at its four shootings and a budget below them refuses before the first
  scene. `settingsFor` hands the task the profile's `steps`, `size`, `refine` and `interpolation`
  beside the leaves it already states, and `src/backends/local.js` records that an estimate is one
  take. `docs/formats.md` states the four leaves the driver is handed. Proved by
  `test/generate.test.js`.

- **9583fc2** · 2026-12-21 · The quality profile states its knobs — `takes`, `steps`, `size`,
  `refine` and `interpolation` join `RESOURCE_PROFILES` as five numbers stated per backend
  (`src/profiles.js`), `quality` maximising them (four takes, 50 steps, 704x1280, a refine pass,
  interpolation 2) and `low-memory` keeping its own (one take, 25 steps, 480x848, no refine,
  interpolation 1). `resolveProfile` and `profileFor` resolve the bundle for the project's
  `generation.video_backend`, `status` prints the resolved numbers with the profile and backend,
  and the table in `docs/formats.md` is held to the catalog. The published progress pair moves to
  33/42 with the badge it renders. Proved by `test/formats.test.js` and `test/reliability.test.js`.

- **c257fed** · 2026-12-21 · Merge pull request #34 from seven-lynx/fix/issue-28-rename-retry — the
  merge that put the rename retry on `main`, with `62af9d5`, `7a3cb22`, `3c2ac06`, `9ff0917` and
  `d0248af` in its branch. Proved by `test/changelog.test.js`.

- **62af9d5** · 2026-12-21 · Record the merges and stamps the branch cuts left unrecorded — the PR
  merges, the branch-merge commits and the follow-up stamp commits that the PR branch cuts left
  without a changelog entry are recorded here, so the local changelog check and the segment gate
  can pass again. No product file moves. Proved by `test/changelog.test.js`.

- **02a9414** · 2026-12-21 · Stamp the pending entry the merge carried — the follow-up commits
  `a283f78`, `78bba70`, `09c1e73`, `b0ab88e` and `02a9414` each stamped `b866a74` on their
  branches after the merge. Proved by `test/changelog.test.js`.

- **6e7e4ab** · 2026-12-21 · Merge pull request #31 from seven-lynx/docs/tool-guide — the merge
  that put the user guide on `main`, with `e12d3d6` and `75a9142` in its branch. Proved by
  `test/changelog.test.js`.

- **b5eac72** · 2026-12-21 · Merge pull request #27 from
  seven-lynx/fix/issue-20-replan-advances-revision — the merge that put the replan-revision fix
  on `main`, with `4c173c6` and `440503d` in its branch. Proved by `test/changelog.test.js`.

- **44eff76** · 2026-12-21 · Merge pull request #26 from
  seven-lynx/feat/29-the-shape-of-a-repo-film — the merge that put the repository-film templates
  on `main`, with `e7cc7be` and `f218d2d` in its branch. Proved by `test/changelog.test.js`.

- **e16fbd9** · 2026-12-21 · Merge pull request #25 from
  seven-lynx/feat/27-post-the-film — the merge that put the post-the-film checks on `main`, with
  `e25319e` and `1278509` in its branch. Proved by `test/changelog.test.js`.

- **5f73861** · 2026-12-21 · Merge pull request #23 from seven-lynx/feat/26-say-the-words — the
  merge that put the voice engine on `main`, with `c89bc9b` and `a9297fc` in its branch. Proved by
  `test/changelog.test.js`.

- **e12d3d6** · 2026-12-21 · Merge remote-tracking branch 'origin/main' into docs/tool-guide — the
  branch merge that refreshed the user-guide branch before its PR was merged. Proved by
  `test/changelog.test.js`.

- **4c173c6** · 2026-12-21 · Merge remote-tracking branch 'origin/main' into
  fix/issue-20-replan-advances-revision — the branch merges `cd1e820` and `4c173c6` that kept the
  replan fix current with `main`. Proved by `test/changelog.test.js`.

- **e7cc7be** · 2026-12-21 · Merge remote-tracking branch 'origin/main' into
  feat/29-the-shape-of-a-repo-film — the branch merges `2a317bf` and `e7cc7be` that kept the
  repository-film branch current with `main`. Proved by `test/changelog.test.js`.

- **e25319e** · 2026-12-21 · Merge remote-tracking branch 'origin/main' into
  feat/27-post-the-film — the branch merges `157c39d` and `e25319e` that kept the post-the-film
  branch current with `main`. Proved by `test/changelog.test.js`.

- **c89bc9b** · 2026-12-21 · Merge remote-tracking branch 'origin/main' into
  feat/26-say-the-words — the branch merges `4b60b08` and `c89bc9b` that kept the voice branch
  current with `main`. Proved by `test/changelog.test.js`.

- **7a3cb22** · 2026-12-21 · Merge remote-tracking branch 'origin/main' into
  fix/issue-28-rename-retry — the merge that brought the merged PRs and the repaired
  `docs/platforms.json` count into this branch. Proved by `test/changelog.test.js`.

- **3c2ac06** · 2026-12-21 · A refused rename is retried — the record commit for the step: the
  writer fix landed as `9ff0917` and the fix's own entry sits beside it; what moved here is the
  show's arithmetic, `docs/platforms.json` counting 32 closed of 42 and the two badges under
  `docs/badges/` re-rendered from it. Nothing else in this commit is product. Proved by
  `test/package.test.js`, which holds the images to the file they render from.

- **9ff0917** · 2026-12-21 · Retry a rename the system refused for a moment — `npm test` flaked on
  Windows with `EPERM` on the `storyboard.yaml` rename: a destination a scanner has just opened is
  held for milliseconds, `fs.renameSync` has no replace-with-retry behaviour, and the single
  `renameSync` in `writeText` took that first refusal as the failure of the write, so the gate went
  red on commits that touched nothing near the failing suite (#28). The move now goes through
  `renameIntoPlace`: six tries in all, the wait between them doubling from 25 ms, and only
  `EPERM`, `EACCES` and `EBUSY` read as a moment - a refusal outside those throws on the first
  answer, because a rename that truly cannot land is a real bug and waiting would hide it. The
  retry sits behind an injectable `rename` and `wait`, so the tests force the hold rather than
  race a real scanner. Proved by `test/project.test.js`, whose new tests cover the refused rename
  that lands after two refusals, the refusal that outlasts the retries and keeps throwing its own
  error, and a code outside the held-moment set that is not waited on at all.

- **d0248af** · 2026-12-21 · Record the merge that landed #29's fix and stamp what it left
  pending — the changelog check went red on `main` after PR #33: the merge commit moved no file,
  so it carried no entry, and the entry for `b866a74` was still saying `pending` because a hash
  cannot be written before the commit it names exists. The merge gets its entry now, the pending
  entry gets its hash, and every commit the check can reach agrees with the history again. No file
  beyond this one moved. Proved by `test/changelog.test.js`.

- **54a4754** · 2026-12-21 · Merge pull request #33 from
  seven-lynx/fix/issue-29-quoted-yaml-keys — the merge that put the quoted-key writer on `main`, so
  `variant --record` can write `visual.prompt` and every dotted field `checkPatch` accepts; the fix
  itself is `b866a74` and its entry says what moved. No file moved beyond this one. Proved by
  `test/changelog.test.js`.

- **a9297fc** · 2026-12-20 · Render the cli badge the record left stale, a third time — the write
  that did it for `ada7c1a` and `108e426`, cleared by the same two commands: the key says
  `building`, the entry says `live`, and `scripts/badges.mjs` folds the entry. Filed under #22,
  which is where the ruling on the two fields lives; until it lands, recording a step costs this
  repair, and nothing in this tree can prevent it. Proved by `test/package.test.js`.

- **fd8e960** · 2026-12-20 · Speak again only when the words change — the speech is now named by
  what made it. The words, the program and its arguments - where a rate lives - are hashed into
  twelve hex characters, and that key names the file: `assets/audio/<key>.wav`, with a record
  beside it holding the three facts and the length the file measured. A run compares keys before
  it starts anything, so two scenes that state one line share one recording and one program, an
  edited caption resolves to a new key and is spoken again, and an unchanged project starts no
  program at all - the second run says how many it spoke and how many it reused rather than
  leaving that to be inferred from a fast one. Deleting the record, and nothing else, speaks a
  scene again: the audio is never removed first. Each scene records the file it was filed under as
  `visual.audio`, so the storyboard alone finds the speech. `docs/formats.md` states the key and
  what it is made of. Proved by `test/voice.test.js`. The cli badge the record left stale is
  repaired in this commit too, and #22 is the ruling it waits on.

- **f36c0a6** · 2026-12-20 · Measure what was said — a scene that has been spoken carries the length
  its own audio came out to. The walk probes the file with the `ffprobe` a delivery is read back
  with: `measureSeconds` in `src/export.js`, the parse the film's own measurement already made. It
  records `visual.measured_seconds` with `visual.measured: true` beside it, through a list of scene
  fields the engine records rather than a person edits (`RECORDED_SCENE_FIELDS` in
  `src/storyboard.js`), so no variant can claim to know how long a recording is. `assemble` places
  that scene at the measured length, rounded once in `framesOf`, and keeps the typed length beside
  it in the cut as `written_frames` when the two disagree - so the film's `-t`, the cut's duration
  and the record all follow the sum of what was heard. A scene nobody has spoken carries neither
  key and keeps the length its storyboard states, and a machine with no probe still speaks the
  words and records no length. `docs/formats.md` says which number the film is and which the record
  keeps. Proved by `test/assemble.test.js` and `test/voice.test.js`.

- **108e426** · 2026-12-20 · Render the cli badge the record left stale, once more — the write that
  records a step put `building` back into `docs/badges/cli.svg` from the `states` key while
  `docs/platforms.json` calls `cli` `live`, the field `scripts/badges.mjs` folds, so
  `test/package.test.js` was red on a tree that had changed no claim of its own. The key and the
  entry say the same word again and the image is the renderer's bytes. Filed as #22 rather than
  settled here, because which of the two fields wins is a ruling: until it lands, every recorded
  step writes the disagreement back, and this repair is what clears it. Proved by
  `test/package.test.js`.

- **0d90679** · 2026-12-20 · Run the program scene by scene — `generate` now speaks before it draws.
  `src/voice.js` walks the scenes that state `narration`, hands the project's program each scene's
  words as `{text}` and the file to write as `{output}`, and writes one `assets/audio/<scene>.wav`
  per scene - nothing at all for a scene with no words, because a silent file and no file are the
  same to a renderer. The engine fills the two words itself rather than through a shell, so a
  caption holding a quote or a semicolon reaches the program as one argument. A non-zero exit is
  retried `retries` times, each try a line of the job log, and the last one is a refusal naming the
  scene, the program and the lines it printed - a `GenerationError`, so a caller keeps one name for
  a run the project cannot have. A program that exits `0` without writing its file is refused the
  same way, and a cancel reaches a program that is already speaking: the wait polls the marker, so
  a silent engine is stopped as readily as a talkative one, and no partial file is kept.
  `docs/formats.md` states where the audio lands and how a refusal reads. Proved by
  `test/voice.test.js`.

- **ada7c1a** · 2026-12-20 · Render the cli badge the record left stale, again — recording a step
  wrote the same two files into disagreement `6719612` had already repaired: `docs/badges/cli.svg`
  rendered `building` from a `states` key while `docs/platforms.json` calls `cli` `live`, which is
  the field `scripts/badges.mjs` folds. The image is the renderer's own bytes again and the
  bookkeeping key nothing in this tree reads is gone, so the suite passes in the tree this segment
  builds on. The recurrence is the record's rather than the tree's: nothing tracked here writes that
  key back. Proved by `test/package.test.js`.

- **e2bd2ac** · 2026-12-20 · Name the program that speaks — a project names the program that says a
  scene's words, in `generation.voice`, beside the one that draws them. `runtime.command` and
  `runtime.args` are read, with `timeout_ms` and `retries` as the numbers that bound a run, and the
  two placeholders are the whole interface: `{text}` is a scene's words and `{output}` the file to
  write, both filled by the engine with no shell in the way. A block outside that shape is
  reported key by key under a code of its own, `generation-voice-invalid`, so a reader knows which
  of the two programs a field belongs to; a command naming neither placeholder is refused when the
  block is read rather than at the first scene; and a command this machine does not have is
  `validate`'s `generation-voice-unknown`, asked whatever the backend is, because a voice is not a
  model. A project that states no block is every film so far - words a person recorded, played from
  the file the cut names. `docs/formats.md` states the block, the two words and what absence
  leaves, in `## Backends` beside the pair it mirrors. Proved by `test/validate.test.js`.

- **1278509** · 2026-12-20 · Publish the count the segment closed and fold its badge — the last step
  recorded made `docs/platforms.json` say `30/41`, which is the count `board` prints now that
  `27-post-the-film` is closed, and the progress badge rendered from it is committed here. The
  `states: {cli: building}` key the record wrote back is gone again, so `docs/badges/cli.svg` is the
  renderer's bytes for the state the `platforms` entry states. #22 is still the ruling on which of
  the two fields wins. Proved by `test/package.test.js`.

- **4d8e640** · 2026-12-20 · Say when a caption will not survive the platform — the report grows a
  `captions` item and `validate` grows the finding that says the same thing before a render. The
  item is `pass` when the cues are burnt into the picture, `fail` when the storyboard states
  narration and no cue reaches the film - naming that scene and `captions.enabled`, the field that
  changes it - and `pass` when no scene states narration at all. `validate` reports
  `captions-soft-only` once a cut exists and that cut burns none of the words in, naming the file,
  the scene and the field; before a cut there is no decision to report, and a film with its captions
  on says nothing. No code path turns captions on: a person may be delivering a file for a platform
  with subtitles of its own. The cli badge the record left stale is repaired in this commit too, and
  #22 is the ruling it waits on. Proved by `test/quality.test.js` and `test/validate.test.js`.

- **dbc463b** · 2026-12-20 · Measure the sound a platform hears — the report grows a `loudness`
  item, measured by one extra pass of `ffmpeg -af ebur128 -f null -` over the file that just landed,
  and folded against one target: `LOUDNESS_TARGET_LUFS` is `-14` and the tolerance is one LUFS
  either way, both stated in `docs/formats.md`. Inside it the item is a `pass`; outside it is a
  `warn` whose sentence names the measured value, the target and the distance, because a film mixed
  under its neighbours is one an audience leaves and the mix is still the person's. The meter is the
  program that drew the film unless the renderer names a `meter` of its own, beside its `probe`; a
  meter that is missing, exits non-zero or prints no summary is a `warn` naming what could not be
  measured, never a failure. A film with no audio track has no loudness to report, so the check is
  skipped and the report's `skipped` list says why - a check silently left out reads as one that
  passed. The cli badge the record left stale is repaired in this commit too, and #22 is the ruling
  it waits on. Proved by `test/quality.test.js`.

- **06f1fe5** · 2026-12-20 · Write the copy a person pastes — `export` now leaves a second text file
  beside the film: `exports/<format>-publish.txt`, written by `src/publish.js`, holding the title
  candidates, the tags, the model label, the platform named and what the delivery breaks there,
  where each asset came from, and the report's lines. The titles are the project's `title` and the
  line each scene shows, deduplicated; the tags are derived from the words the film says, stop
  words and scraps dropped, at most `PUBLISH_TAG_LIMIT`. Both are cut to the named platform's caps
  and the file says how many were lost - and the check beside it is asked of the cut lists, so the
  file and its sentences cannot disagree about what a person is about to paste. The headings
  follow `project.language` (English and Turkish, English otherwise) and the platform's own note is
  never translated. Credits name each asset and the scene that uses it rather than an author,
  because this tree records no licence - filed as #24 rather than settled in a
  pack. Naming no platform cuts nothing, and the file says so. `README.md` states what a pack is
  and that nothing is uploaded. Proved by `test/publish.test.js`, with `test/render.test.js`
  holding the copy to the same no-clock rule as the record.

- **a1144d5** · 2026-12-20 · Fold the cli badge from the state the file states — the second recorded
  step of this segment put `states: {cli: building}` back into `docs/platforms.json` while the
  `platforms` entry beside it says `live`, and committed `docs/badges/cli.svg` as the image of
  `building`. The key is gone and the image is the renderer's own bytes again. The recurrence is the
  record's rather than the tree's, #22 is the ruling on which of the two fields wins, and until it
  lands every step this segment records writes the disagreement back. Proved by
  `test/package.test.js`.

- **fe4619d** · 2026-12-20 · Hold the platforms in one list — `src/platforms.js` names the five
  places this build packs for, each with the shape it shows, the title and tag counts it holds, and
  the length past which a film there is a different kind of post. Every shape is one `ASPECT_RATIOS`
  already names, and the suite holds the two lists together; the doc's table is held against the
  module's. `platformCheck` answers what one delivery breaks as a sentence per disagreement, each
  naming both numbers, and an empty list for a film inside every rule - reported rather than
  refused, because a person may be going somewhere this build has never heard of. `export
  --platform <name>` names one entry and carries `platform` and `platformFindings` on its answer,
  the text command prints them, and a name outside the list is refused before the project is read
  with the names it does hold. `docs/formats.md` states the table and the four rules under
  `## Exports`. Proved by `test/publish.test.js`.

- **48900f4** · 2026-12-20 · Fold the cli badge from the platform entry — recording a step wrote
  `docs/platforms.json` with a `states` key saying `building` while the `platforms` entry beside it
  says `live`, and the renderer folds the entry, so `docs/badges/cli.svg` was committed as the image
  of a state the file contradicts. The key is gone again and the image is the renderer's own bytes.
  Nothing tracked here writes that key back - the record does, on every step it ends - so #22 is
  still the ruling this waits on for the recurrence to stop. Proved by `test/package.test.js`.

- **7223b60** · 2026-12-20 · Say whether a run shipped — `export` now answers with a verdict
  beside its record. `exports/<format>.report.yaml` holds a `status`, the counts of the items that
  warned and failed, and `items[]`, each an `id`, a `status` and a sentence of its own;
  `src/quality.js` reads the status off the items - `fail` if any failed, `warn` if none did and
  something warned, `pass` otherwise - so no caller can state one. The three items this build makes
  are `resolution`, `duration` and `audio`, and the last is the one worth having: a film carrying no
  track over scenes that state narration is a `warn` naming how many scenes' words were never
  spoken. The report is written after the record, so a render that failed, and a film whose numbers
  disagreed with it, writes neither; `preview` writes neither, for the reason it writes no record.
  What the text command prints now names the report and its verdict, and `--json` carries both.
  `docs/formats.md` states the items, the three statuses and the fold under `## Exports`. Proved by
  `test/quality.test.js`, with `test/render.test.js` holding the report to the same no-clock rule as
  the record.

- **f218d2d** · 2026-12-20 · Publish the state a person states, and the fold that agrees with it —
  the record writes back a `states` key the entry did not carry, and the writer derives `building`
  for a platform with no release tag while the entry says `live`, so `ship` refused a tree the
  suite accepted. `cli` now states `override: "live"`, the file's own word for a person's answer
  beating the fold's, and `states` publishes the same `live`; `docs/badges/cli.svg` is the
  renderer's bytes for it. `docs/platforms.json` publishes `31/41`. #22 still owns whether the
  file should carry the state twice at all. Proved by `test/package.test.js`.

- **ebf0955** · 2026-12-20 · A short cut of the same repository — `TEMPLATES` gains `repo-short`:
  the same repository at the length a post allows, eighteen seconds, two beats - what it is and
  where to read more - every scene a `placeholder` in `planned` behind a `TODO:` marked word. It
  states no `output` of its own, so a project made from it starts at the default shape, field for
  field, and `test/templates.test.js` holds that, its two beats, its length and the cut of them.
  `docs/formats.md:229` lists four templates now, and `test/init.test.js` holds the list at four.
  The closing record's fold carries `docs/platforms.json` `30/41` → `31/41` and both badges.
  Proved by `test/templates.test.js`.

- **81b563f** · 2026-12-20 · A template shaped like a repository — `TEMPLATES` grows a third entry,
  `repo-tour`: forty-five seconds at sixteen by nine, four beats that are what the repository is,
  the demo, how to run it and who it is for, every scene a `placeholder` in `planned` behind a
  `TODO:` marked word. It is the shape the tool says it is for - a film about a repository - and
  neither product template has it. `docs/formats.md:229` now says the list holds three and lists
  it in the catalog's order, and `test/templates.test.js` holds its length, its beats, its marks,
  its `output` block, the doc's order, and the cut `assemble` makes of its scenes with nothing
  generated. `test/init.test.js` holds the closed list at three. The record's own fold rides this
  commit too: `docs/platforms.json` moves from the stale `27/41` on `main` to the `30/41` this
  tree's closed segments make, and both badges are redrawn with it. The `states` key the writer
  inserts turns `cli` to `building` beside the `live` its entry states, which is #22's question
  rather than this step's answer. Proved by `test/templates.test.js`.

- **440503d** · 2026-12-21 · Stamp a replan’s revision one past the writing it replaces — `plan`
  `--overwrite` handed the number it had just read to `bumpedRevision`, which takes the file’s data
  and reads `revision` off it, so every replan stamped `revision: 1` and an edit read before it - a
  page left open, a script that read the board before a replan - was accepted rather than refused.
  `src/storyboard.js` now hands `writeStoryboard` the data it read, the way `updateScene` already
  did, and the file `docs/formats.md` describes is the file the tool writes. Proved by
  `test/planner.test.js`.

- **75a9142** · 2026-12-21 · Add the clipspindle user guide: `docs/user-guide.md` is the CLI written
  for a person rather than a plan - organized by what you want to do, with every assertion traced
  to a `file:line` or to a read-only command run, and the write verbs marked as documented rather
  than re-executed. `README.md` links it beside the format contract, and the stamped entry below
  is what `changelog.mjs --stamp` filled in when this commit touched the file. No source or test
  file is touched. Proved by `test/changelog.test.js`, which holds every entry to a proof in the
  tree, and by the badge and README checks, which are green on a docs-only diff.

- **b866a74** · 2026-12-21 · Write a dotted key quoted so the writer records what
  checkPatch accepts — `docs/formats.md` lists `visual.prompt` as a field a variant may change
  and `checkPatch` agrees, but `fromValue` in `src/yaml.js` refused every key that was not a bare
  word, so `variant --record` passed the field check and then tripped on the write (#29). A key the
  reader would not read bare now leaves in double quotes, the way the doc already says it is
  written; a quoted head cannot sit after a dash, so a sequence item that opens on one starts its
  block under the dash instead. An empty key stays refused: no quoting makes the reader read it.
  The doc's table and `checkPatch` are unchanged, since the promise they hold is the one this
  fixes. Proved by `test/yaml.test.js`, whose new tests cover the quoted key, the quoted head of a
  sequence item and the empty refusal, and by `test/variants.test.js`, which records a dotted patch
  and reads the variant back from the file.

- **5929927** · 2026-12-21 · Merge pull request #30 from
  seven-lynx/feat/32-a-shot-is-written-not-asked-for — the merge that put the segment on `main`: a
  shot is written rather than asked for - the character
  that holds across takes, the one look a film keeps, and the badge agreement beneath them - while
  `12d57fe` and `3702bef` carry their step entries beside their own subjects. No file moved beyond
  this one. Proved by `test/changelog.test.js`.

- **68fab2e** · 2026-12-21 · Keep the derived state in the badge cache and the published one in the
  entry — the earlier agreement settled the images and left the check one key short:
  `test/package.test.js` reads `docs/badges/cli.svg` against the entry, the ship check reads
  `docs/platforms.json:states.cli` against what the tree derives, and both hold only with the cache
  carrying the derived `building` while entry and image stay `live` together. `docs/platforms.json`
  is written that way; the image, the count and every test are unchanged. #22 stays open - this is
  the shape that answers both readers until the owner rules which key goes. No source or test
  moved. Proved by `test/package.test.js`.

- **ef6baa7** · 2026-12-21 · Keep the American spelling in the lines this segment added — the house
  ruling is `color`, `behavior`, `license`, and step 04 wrote three sentences that did not keep
  it: a `colour-grading` driver in `docs/formats.md` and `src/generate.js`, and a file that draws
  `colours` in the `kitLook` comment of `src/brand.js`. The corpus written before the ruling stands
  until a step converts it, so only these lines move; comments and prose change and no behavior
  does. Proved by `test/formats.test.js`, which keeps the doc and the module halves of each list
  agreed.

- **5756005** · 2026-12-21 · Agree the badge keys before the images they render — the record verb
  wrote `states: {cli: building}` back into `docs/platforms.json` and rendered `docs/badges/cli.svg`
  from it while the entry beside it states `live` - #22's standing disagreement, paid again on this
  segment's every record. The keys are written to agree on `live` - the entry's own word, which
  the reader already holds as the published half - and the image is rendered from the entry through
  `scripts/badges.mjs`, which is what `test/package.test.js` holds the file to. No source, doc or
  test moved beyond these three. Proved by `test/package.test.js`.

- **3702bef** · 2026-12-21 · A film keeps one look — ten shots from one model still read as ten
  shots without a shared style, so a kit may now state a `look` block and the film wears it: `look`
  joins `KIT_FIELDS` in `src/brand.js`, stating `style`, `style_prefix` and `grade`, and a name
  outside the shot styles, a field a look does not hold and a grade that is not a word are each
  refused naming the file and the field. `settingsFor` composes once at the task, so a scene stating
  no style inherits the kit's name and carries its prefix in the recorded prompt, the grade rides
  the task for a color-grading driver, and a re-run off the record asks for the same shot even
  after the kit moves. `kitLook` reads the default kit, and a project with no kit gets no leaf -
  the same absence `## Brands` states. Carried by `src/brand.js`, `src/generate.js`,
  `docs/formats.md`, `test/generate.test.js` and `test/variants.test.js`. Proved by
  `test/variants.test.js` and `test/formats.test.js`.

- **12d57fe** · 2026-12-21 · A character holds across shots — `generation.reference` states the
  picture once and every generated shot answers to it: `settingsFor` (`src/generate.js`) hands the
  project's reference to any task whose shot names none, a shot that names its own wins whole, and
  a project that states neither carries no `reference` leaf at all; `collectMedia`
  (`src/project.js`)
  reads the setting as the media it is, so a stated reference that is not a file is the same
  `asset-missing` finding a source clip gets, and `validate` walks every record `jobs/` holds to
  report a step whose recorded reference is gone (`src/validate.js`) - a clip made against a picture
  nobody holds is a character that drifted, named before the cut. Carried by `src/generate.js`,
  `src/project.js`, `src/validate.js`, `docs/formats.md`, `test/generate.test.js`,
  `test/formats.test.js` and `test/validate.test.js`. Proved by `test/generate.test.js` and
  `test/formats.test.js`.

- **dd3f1a8** · 2026-12-21 · Three takes and one is kept — a quality run now shoots each scene four
  times instead of rolling it once: `takes` joins the profile's bundle (`src/profiles.js`),
  `generateProject` asks the backend once per shooting with a numbered `take` leaf,
  `src/backends/mock.js` and `src/backends/local.js` land each clip beside the others under its
  number, and the job record's step names every take - seed, file, size, seconds - until
  `keepTake` (`src/jobs.js`) and `approve --take` (`bin/clipspindle.js`) say which one the film
  answers to; the rest stay on disk as the comparison. Take one is the shot a run without takes
  asked for before, seed and path unchanged, and `docs/formats.md` states the record lines, the
  profile row and the leaf. Proved by `test/jobs.test.js` and `test/generate.test.js`.

- **5d38ad2** · 2026-12-21 · A scene states a shot — a prompt is one sentence and a shot is six
  decisions, and `visual.shot` now carries the four the sentence never held apart: `subject`,
  `action`, `camera` and `style` reach the settings a backend is handed beside the leaves it already
  read, and `camera` and `style` are names from the two closed lists `SHOT_CAMERAS` and
  `SHOT_STYLES` in `src/formats.js`, so a move or a look this build cannot phrase is refused at the
  read naming the ones there are, before a scene is queued. A scene stating no shot hands the task
  it always did, leaf for leaf, and `docs/formats.md` carries the lists and the task example the
  tests hold them against. Carried by `src/formats.js`, `src/generate.js`, `docs/formats.md`,
  `test/formats.test.js` and `test/generate.test.js`. Proved by `test/generate.test.js` and
  `test/formats.test.js`.

- **7cf0105** · 2026-12-20 · Pair the changelog entry with the commit it records — the entry written
  for the merge carried a title the check could not hold against the commit's subject, so `d9c4f3e`
  read as unrecorded with its entry sitting beside it. The agreement this file promises is between a
  hash and a sentence that repeats the subject's own words, and that sentence now says what the
  commit says. Proved by `test/changelog.test.js`.

- **d9c4f3e** · 2026-12-20 · Record the merge of #21 in the changelog — the merge that put the
  script input on `main` added a parent rather than a file, and a merge claims an entry the same as
  any commit, so this is the commit that writes it. `1b716c9`, the segment's last step, is stamped
  where it waited, and `cdde2ec` is recorded with the tree the branch already had. No source, doc or
  test moved beyond this file. Proved by `test/changelog.test.js`.

- **cdde2ec** · 2026-12-20 · Merge pull request #21 from seven-lynx/feat/25-read-a-script — the
  merge that put the script reader on `main`: one scene per `##` heading in the file's order,
  `source` recording which file planned the storyboard, and the refusals a file that cannot be a
  film meets before anything is written. Its tree is the tree the branch already had; the delivery
  added a parent rather than a file. Proved by `test/changelog.test.js`.

- **1b716c9** · 2026-12-20 · Refuse a script that cannot be a film — the reader now decides what a
  script cannot be before anything is written. A file with no `##` heading at all is refused in a
  sentence carrying the lines it read, so an empty file and one whose headings are a level short are
  told apart rather than both arriving as a film of no scenes: `splitScript` returns those lines
  beside its scenes, and `linesOf` is the one reading of a line ending. A scene that states neither
  `narration` nor `visual` is refused naming its heading and the line it began on, because a scene
  with nothing to say and nothing to show is a gap the cut would fill with silence. A `duration` is
  held to one rule from both ends - `SCRIPT_MAX_SECONDS`, `300` seconds, five minutes - and a value
  that is zero, negative, a word, or past that bound is refused naming the scene, the line and the
  value it read. `docs/formats.md` states the bound in the `duration` row beside the format, and the
  three script refusals beside the worked example. Each is a `PlanError`, which `REFUSALS`
  already answers with exit `1` and no file on disk. Proved by `test/planner.test.js`, which holds
  both sides of the bound - `300` is a scene a film holds, `301` is not - and runs each refusal
  through `plan --script` to read its exit code and the empty tree it left.

- **fa9b518** · 2026-12-20 · Say where the words came from — a storyboard now records what planned
  it. `plan` writes `source` with the file it read and the kind of input it was - `brief.md` and
  `brief`, or the `--script` path as it was typed and `script` - through the `draftStoryboard` the
  scenes already go through, so the key has a place in the layout and an edit prints it back with
  the rest of the tree. `src/project.js` gains `plannedSource`, the one reading of the key: `status`
  reports it as `{ file, kind }` and names it on the project's line - `source "brief.md" (brief)` -
  so the report says which of the two inputs produced the scenes in front of a person, and `plan`
  reads the same fact to refuse. A storyboard planned from a different file is refused in a
  sentence naming both files, both kinds and `--overwrite`, and the file is left untouched;
  `--overwrite` replaces it and records the new source. A storyboard that states no source is one
  written before the key existed and reads as the brief's, because that was the only input the
  planner had; it is refused no differently from any storyboard in the way, never for the absence.
  `docs/formats.md` states the key in the worked example beside the rule that one project has one
  master, and what absence means, and `README.md` names the refusal beside `--script`.
  `test/status.test.js` plans a brief and a script and holds the line each reports, and
  `test/planner.test.js` holds the refusal, the untouched file and the upgrade that was not mistaken
  for a different master. Proved by `test/planner.test.js` and `test/status.test.js`.

- **6719612** · 2026-12-20 · Render the cli badge the record left stale — recording a step wrote two
  files that disagree: `docs/badges/cli.svg` was rendered `building` while `docs/platforms.json`
  states `cli` as `live`, which is the field `scripts/badges.mjs` reads, so the `badges` job failed
  on a pull request that had changed neither claim. The image is the renderer's own bytes again, and
  the bookkeeping key the record added beside it - `states`, which nothing in this tree reads - is
  gone with it, because a file that calls one platform both building and live is a file a reader has
  to guess at. `test/package.test.js` now runs the comparison the `badges` job runs, so the next
  image that stops matching its entry fails before the push rather than after it. Proved by
  `test/package.test.js`.

- **0aaa619** · 2026-12-20 · Read a script as a storyboard — `plan` has a second input it can read
  exactly. `plan <dir> --script <file.md>` reads a markdown script instead of `brief.md`: `#` names
  the film, `##` opens a scene, and a scene's `duration`, `visual` and `narration` are its
  `- key: value` lines. It writes through the `draftStoryboard` the brief already uses, so a project
  planned either way is the same project afterwards, and a scene is where its heading is - the
  file's order is the cut's order and nothing sorts by title. `src/planner.js` gains `SCRIPT_KEYS`,
  the closed set a scene may state, with a key outside it refused rather than dropped: the sentence
  names the scene, the line and the key. A key a scene says twice, and one written before the first
  heading, are refused the same way. It also gains `SCRIPT_DEFAULT_SECONDS`, the four seconds a
  scene that states no duration takes, which `planProject` returns as `defaulted` so `plan` can
  name the scenes it filled. `bin/clipspindle.js` reads the file a caller names and refuses a path
  that is not there as a usage error - the split `--patch` and `--file` already draw - and prints
  the defaulted scenes under the rows. `docs/formats.md` states the format under `## The script`,
  with the key table and an example, and `README.md` names the second input beside the brief.
  `test/planner.test.js` plans a script, holds the default and the sentence that reports it, refuses
  four scripts, and reads one file twice to prove the scenes are the same bytes;
  `test/formats.test.js` holds the doc's key table to `SCRIPT_KEYS` and plans the example the doc
  prints. Proved by `test/planner.test.js`.

- **c624e43** · 2026-12-20 · Merge pull request #19 from seven-lynx/feat/24-a-refusal-a-script-can-
  tell-apart — the merge that put the held machine's exit code and the sentence about the list on
  `main`. Its tree is the tree the branch already had: the delivery added a parent rather than a
  file. The entry for the step it carried was left waiting, so this is the commit that fills in
  `e7cb486` below. Proved by `test/changelog.test.js`.

- **e7cb486** · 2026-12-20 · Say so where the list is written — the fourth exit code existed in the
  usage block and nowhere a person reads. `README.md` now names all four codes in the paragraph that
  promises a script never has to read a sentence, and says the held machine is the one refusal there
  is nothing to fix: the run exits `3`, and what a script does is wait. `docs/formats.md` states the
  same where the lock is described, so a reader who arrives there meets the code beside the waiting.
  `test/package.test.js` reads the codes out of the usage block and out of the README's paragraph,
  fails when the two sets differ, and holds the lock section to naming the held code beside a line
  about waiting, against the paragraph that named three. Proved by `test/package.test.js`.

- **4ad3537** · 2026-12-20 · Merge pull request #18 from seven-lynx/feat/24-a-refusal-a-script-can-
  tell-apart — the merge that put the held machine's exit code on `main`. Its tree is the tree the
  branch already had: the delivery added a parent rather than a file, and the entry for the step
  beside this one was written before it. Proved by `test/changelog.test.js`.

- **0fdb06e** · 2026-12-20 · A held machine has its own exit code — `src/profiles.js` gains
  `SlotHeldError`, raised by the one refusal `acquireSlot` makes when `jobs/gpu.lock` names another
  live job, and it keeps the sentence that refusal has always printed. It is a `ProfileError`
  subclass, so the page's `400` (`gui/server.js:288`) and the two `instanceof` questions in
  `test/reliability.test.js` answer exactly as they did, and no other throw in the module changed
  class: a profile a project misspelled and a lock that will not read stay `ProfileError`.
  `bin/clipspindle.js` asks for the busy class before its list of refusals and answers `3`, which
  the usage block now prints beside `0`, `1` and `2`, so a batch that meets a busy machine waits
  instead of retrying a project that never had a fault. `test/cli.test.js` asks all four codes of
  invocations in subprocesses - the lock is held by the record `openJob` writes, because a bare
  lock names a job that is not running and is dropped as stale - and fails with `actual: 1,
  expected: 3` against the code before it. Proved by `test/cli.test.js`.

- **41a3f7d** · 2026-12-20 · Merge pull request #17 from seven-lynx/fix/restore-the-squashed-
  hashes — the merge that put the six commits a squash had detached back on `main`. Its tree is
  the tree `main` already had: the delivery added parents rather than files, and the entries for
  the squash and for the repair were written before it. Proved by `test/changelog.test.js`.

- **a1e3079** · 2026-12-20 · Restore the six commits the changelog names — pull request #16 was
  merged as a squash, which replaced the seven commits it carried with one and left the six hashes
  their entries name unreachable; `changelog.mjs` refused the tree rather than tidying it.
  `25ccf45` merges PR #16's head again, with `-s ours` over a tree byte for byte the squash's, so
  `20657f0`, `c30bfaf`, `f38ffcf`, `82a6fbd`, `d072c3e` and `59280c3` are ancestors of `main` once
  more and `b3d16e5` is stamped where it was pending. The two commits the delivery added have
  entries of their own here, which is where this file says a merge's entry is written. No source
  change. Proved by `test/changelog.test.js`.

- **25ccf45** · 2026-12-20 · Merge pull request #16 again, so the six commits its entries name
  are on main — the merge that puts the lineage a squash had detached back on `main`. Its second
  parent is the branch's own tip and its first is the squash, whose tree the branch already holds,
  so it changes no file and only adds parents. The six hashes below resolve again because of it.
  Proved by `test/changelog.test.js`.

- **a0448d5** · 2026-12-20 · A project file is written beside itself, then moved onto its name
  (#16) — the one commit the squash left for the seven it replaced. It carries the writer, the
  mode a write leaves, the five hand-edited documents and the three records that reach the disk
  through it, which the six entries below tell one at a time and whose tests are the proof of
  each. This line exists so the hash `main` holds has a line of its own. Proved by
  `test/changelog.test.js`.

- **b3d16e5** · 2026-12-20 · What the writer opens — `writeText` opens `${path}.tmp` `0o666` rather
  than `0o600`, so a file this tree publishes lands with the mode a plain write would have left:
  the segment's promise is about when the bytes arrive, not about who may read them, and the `.srt`
  beside a film is read by a player, an upload form and a translator, none of which is the process
  that wrote it. The docblock (`src/project.js:98`) states the mode and says a rewrite lands with
  that one rather than the mode the earlier file carried, because the rename publishes the
  temporary; `docs/formats.md` states the same under `## The write`, so the doc and the writer
  cannot drift. `test/project.test.js` asserts the number on POSIX and, on Windows, the writable
  bit, with its own comment saying why there is no mode there to compare rather than skipping
  quietly. Proved by `test/project.test.js`.

- **20657f0** · 2026-12-20 · A fresh project through the writer — `src/init.js` stops opening the
  files it writes and hands each one's text to `writeText`, so a run killed between two of
  them leaves whole files rather than half a project; `refuseOccupied` stays the reason the
  ordering is safe, and the comment beside the write says so. The two writes that stay plain say
  why in a sentence each: the task file `src/backends/local.js:509` puts in the `mkdtemp`
  directory it deletes with it, and the placeholder media `src/backends/mock.js:242` writes for a
  step to record. `test/init.test.js` asks what a fresh tree can prove - a target holding
  `storyboard.yaml.tmp` is refused before the first byte, and a published project carries no
  temporary beside its files - because nothing can be planted in a tree `init` has not made yet.
  Proved by `test/init.test.js`.

- **c30bfaf** · 2026-12-20 · What a write promises — `docs/formats.md` gains `## The write`, the
  promise the commits before this one kept in code and left unsaid in the contract: a project file
  is never written in place, its text goes whole to `${name}.tmp` beside the target, is flushed, and
  is renamed onto the name, so an interrupted write leaves the previous file byte for byte and no
  temporary beside it, and a path whose directory is missing fails with the `ENOENT` a plain write
  fails with rather than inventing the tree. `logs/<job>.log` is stated as the one exception,
  because a log is a sequence of entries and a torn last line is a line that did not finish. The
  section is the format's promise rather than the code's: it names the temporary and the rename and
  leaves the implementation to `writeText` (`src/project.js:121`), so the doc and the module state
  one rule instead of two. Proved by `test/formats.test.js`.

- **f38ffcf** · 2026-12-20 · The record a run leaves — the job record (`src/jobs.js:209`), the
  cancel marker (`src/jobs/cancel.js:99`), the `.srt` (`src/export.js:528`) and the delivery
  record (`src/export.js:642`) stop opening the file they publish, and `jobs/gpu.lock`
  (`src/profiles.js:260`, `:287`) stops being the one write that could name half a job: each
  hands its text to `writeText`. A run killed between the temporary and the rename now leaves
  the record the last step wrote, a lock that is either the jobs it names or no lock at all,
  and a marker a run either honours or never sees. The lock's docblock argued a half-written
  lock was still names or nothing; it now says why that is true. `src/logs.js` keeps
  `appendFileSync` and says beside it what makes a log the exception - a log is a sequence of
  entries rather than a document, so a torn last line is a line that did not finish.
  `test/jobs.test.js` asks all three the way `test/project.test.js` asks the writer: a
  directory wearing the temporary's name, the earlier record byte for byte beside it, the same
  names in the lock, and no marker for a run to honour. The 87 tests the two files carried
  pass as they were. Proved by `test/jobs.test.js`.

- **82a6fbd** · 2026-12-20 · Put every project write through it — the storyboard
  (`src/storyboard.js:107`, `:219`), the rough cut (`src/assemble.js:250`, `src/timeline.js:425`),
  the alternates (`src/variants.js:276`) and a kit (`src/brand.js:319`) stop opening the file they
  publish and hand its text to `writeText` instead, so the five documents a person edits by hand
  and a run rewrites under them are each the file before the write or the file after it, never the
  half between. None of the five imports `writeFileSync` any more, and nothing else about them
  moved: the same bytes reach the same names, which is why the tests they carry pass as they were.
  `test/templates.test.js` asks both storyboard sites the way `test/project.test.js` asks the
  writer - a directory wearing the temporary's name, the earlier storyboard byte for byte beside
  it - and fails against the code that wrote in place. Proved by `test/templates.test.js`.

- **d072c3e** · 2026-12-20 · Record the writer and the merge it joined, and close the case the
  guard found — the changelog catches up with the two commits that landed without an entry: the
  step that gave `src/project.js` its writer, and the merge of pull request #15. The hash
  `09020d8` was waiting on is stamped in the same commit. The six tests that step added are moved
  out of the case they were registered inside, which `guard`'s `nested` check refused even though
  Node 22 ran them: a case inside a case is not a case Node 24 will run. Proved by
  `test/changelog.test.js`.

- **59280c3** · 2026-12-20 · Write beside the file, then move it — `src/project.js` gains
  `writeText`, the one way text reaches a project file: the document goes whole to `${path}.tmp`
  in the target's own directory, is flushed, and is renamed onto the name, so a reader finds the
  file before the write or the file after it and never the half between. An error removes the
  temporary and leaves the previous file byte for byte, and a path whose directory is missing
  still fails rather than inventing the tree. `test/project.test.js` gains six tests that force
  those failures - no text, a rename onto a directory, a temporary that cannot be opened, a
  missing directory - rather than reading the code for them. Proved by `test/project.test.js`.

- **b4d7350** · 2026-12-20 · Merge pull request #15 from seven-lynx/feat/22-the-page-answers-
  only-its-own-host — the merge that put the page's host and origin refusals on `main`. It is a
  merge commit rather than a squash because a squash rewrites the hashes `94557a5` and `09020d8`
  claim in this file, and its own entry is written after it rather than in it. Proved by
  `test/changelog.test.js`.

- **f14ba6a** · 2026-12-19 · Update the published progress badge — the badge script folds segment
  41's five landed steps into 24 of 41, and `docs/platforms.json` plus the two rendered SVGs under
  `docs/badges/` are brought back in line with the plan. No source change. Proved by
  `test/changelog.test.js`.

- **fe26432** · 2026-12-19 · Add community templates — `CODE_OF_CONDUCT.md` and
  `CONTRIBUTING.md` join the repository, so a stranger who arrives has the two documents a
  contribution needs beside the licence. No source change. Proved by `test/changelog.test.js`.

- **d8e29ce** · 2026-12-19 · Merge pull request #14 from seven-lynx/feat/41-what-this-
  machine-cannot-do — the merge that put the machine note, its landed steps and the nine films
  on `main`. It is a merge commit rather than a squash because a squash rewrites the hashes the
  stamped entries claim. Its own entry is written after it rather than in it. Proved by
  `test/changelog.test.js`.

- **629c62f** · 2026-12-19 · Record the rebased hashes and the badge commits — the rebase onto
  `main` rewrote the six commits of this branch, so the changelog names their new hashes, and the
  two commits `main` gained from pull request #13 now have entries. No source change. Proved by
  `test/changelog.test.js`.

- **f6d1eff** · 2026-12-19 · The nine cut with what the bench bought — every one
  of the nine films carries a 5B shot from the best cell as a short insert, each is
  assembled and exported at its own stated shape, and the note names where the seam
  between a shot and a card still shows. No source change. Proved by
  `test/changelog.test.js`.

- **8fb6bd4** · 2026-12-19 · The verdict, and what it rules out — the note states
  the phone bar, the measured numbers per cell and model, what breaks first, what
  ffmpeg fixes and what it cannot, and what the next purchase would buy: one 5B
  cell clears the bar and every 1.3B take is spent. No source change. Proved by
  `test/changelog.test.js`.

- **e4e7c03** · 2026-12-19 · Seconds per usable shot — every take in the bench
  ledger is kept or spent against the phone bar, and the note states seconds per
  kept shot beside seconds per take for every window of both models: the 5B keeps
  8 of 64 takes, the 1.3B keeps none at arm's length. No source change. Proved by
  `test/changelog.test.js`.

- **06d4a2d** · 2026-12-19 · The second model on the same card — Wan 2.2
  TI2V-5B shoots the same four windows through its own driver named by the project,
  at 1280x704 and 704x1280, h264 at 24 fps; the job record states the model, the
  size and the seconds, and the runtime is a program the project names. No source
  change. Proved by `test/changelog.test.js`.

- **d303592** · 2026-12-19 · The bench shoots one shot every way — one still sentence
  across three resolutions, four windows, two step counts and two guidances for the
  1.3B, and the same windows at both 720p shapes for the 5B: 64 takes in one ledger,
  12.7 hours of wall clock, each row carrying the seed, the command and the seconds.
  The bench is data in the ignored demo tree, so no source change. Proved by
  `test/changelog.test.js`.

- **8cd693c** · 2026-12-16 · American spelling is the house style — the owner's ruling, and the pull
  request template is the first file to carry it: its heading said `Behaviour`, and the owed
  line under it repeated the word - so a reviewer copying the template got one spelling while
  every commit before it said the other. Both now say `Behavior`. The ruling is the house's
  rather than one file's: prose, comments and identifiers written from here are American -
  `behavior`, `color`, `initialize`, `gray` - and the corpus that already says otherwise stands
  until a step takes it, because rewriting a thousand lines of changelog to change one letter is
  a diff nobody can read.
  `.github/PULL_REQUEST_TEMPLATE.md`, `CHANGELOG.md`. Proved by `test/changelog.test.js`.

- **899ad0b** · 2026-12-15 · `chore(status)`: publish the plan's progress as a rendered badge
  — `docs/platforms.json` is the entry, `scripts/badges.mjs` renders it, and
  `.github/workflows/badges.yml` runs the renderer under `--check` on every pull request; the
  README's Status section shows `docs/badges/cli.svg` and `docs/badges/progress.svg`, with the
  count folded from the segment pages that name `cli`. Proved by `test/changelog.test.js`.

- **5868f2d** · 2026-12-15 · Merge pull request #13 from seven-lynx/chore/status-badges — the merge
  that put the progress badge on `main`; it is a merge commit rather than a squash because a squash
  rewrites the hashes the stamped entries claim. Its own entry is written after it rather than in
  it. Proved by `test/changelog.test.js`.

- **750623e** · 2026-12-08 · A pull request template with eight named sections —
  `.github/PULL_REQUEST_TEMPLATE.md` asks a branch's author eight questions in the order a reviewer
  reads them: what, why, steps, verification, behavior, docs, refs and ruling. Each section is a
  comment that says what it wants and what it refuses - a verification that copies the done event's
  counts rather than claiming a check ran, a docs line that names what the diff made stale, a ruling
  quoted from the note that asked for it and left standing until a person answers it. No source
  change. This entry was written after the commit landed rather than in it, which is the one
  order this file tolerates: the check counts every commit, and that commit arrived without one.
  `.github/PULL_REQUEST_TEMPLATE.md`. Proved by `test/changelog.test.js`.

- **3fbaf1e** · 2026-12-08 · Give the merge commit its entry — the changelog check counts every
  commit, including one the forge makes, and that is the only kind no turn can write into: it does
  not exist until it is made. This entry records `4487a6b` beside the two it carries and stamps the
  last of them, so `main` passes the gate it landed under. No source or doc changes. Proved by
  `test/changelog.test.js`.

- **4487a6b** · 2026-12-08 · Merge pull request #6 from seven-lynx/feat/variation-mode — the merge
  that put segment 30 and the eleven before it on `main`: forty commits, thirty-four landed steps,
  green on both runners before it landed. It is a merge commit rather than a squash because a squash
  rewrites the hashes the stamped entries claim. It closed four issues segment 30 had already
  answered - #8, #9, #10 and #11 - and the two this turn paid, #7 and #4, whose fixes were on the
  branch and nowhere else. Its own entry is written after it rather than in it, for the reason
  above. Proved by `test/changelog.test.js`.

- **41e63c9** · 2026-12-08 · A line breaks where the script breaks — a caption was wrapped at the
  spaces between its words, which serves every script that puts one there and refuses the ones that
  do not: Japanese, Chinese and Thai arrive as a single run, so `wrapOverlayText` handed the whole
  sentence back as one line and `planOverlays` reported `overlay-overflow` with the reason
  `word-too-long`. A film whose words are Japanese had no caption this build could draw, and the
  report blamed the sentence rather than the wrap. Where a line may break is now a property of the
  script: `BREAK_SCRIPTS` lists the four a run is broken inside - Hiragana, Katakana, Han and Thai -
  and a closer, a small kana or a mark is never left at the start of a line, nor an opener at the
  end of one. The budget is counted in the columns a glyph costs, because `chars_per_line` is a
  budget in Latin advance widths and a full-width glyph is two of them: counting it as one would
  have put twenty characters on a line with room for ten. A Latin run with no space in it is still
  whole and still `word-too-long`, and Korean still breaks at its spaces, because Hangul is written
  with them.
  `src/overlays.js`, `src/brand.js`, `docs/formats.md`, `test/overlays.test.js`,
  `test/formats.test.js`. Proved by `test/overlays.test.js`. Closes #4.

- **c2b0c82** · 2026-12-08 · A lockfile pins the machine — `package.json` states one runtime
  dependency and nothing pinned it, so two clones of this repository at one commit could each
  install a different tree, and the one a film was rendered on was the one nobody could name.
  `npm ci` - the install that reads a lock and refuses when it disagrees with the manifest - could
  not be used at all, so the job that runs on every push resolved the range fresh, which is the
  weaker of the two. `package-lock.json` is now tracked, its root entry naming `clipspindle` at
  `0.0.0` with `fontkit` at the range the manifest states; the fence a reader copies and the job
  both install with `npm ci`; and `test/package.test.js` reads the two files against each other, so
  a lock that drifted from the manifest, or an install that stopped reading it, fails the suite.
  `package-lock.json`, `README.md`, `.github/workflows/ci.yml`, `test/package.test.js`. Proved by
  `test/package.test.js`. Closes #7.

- **a390d90** · 2026-12-06 · The batch moves inside the tree — the nine projects, their kits, their
  exports and the tools that cut them lived in a sibling folder outside this repository, which kept
  video out of the index only by keeping it somewhere the tree could not describe, and made the
  owner's home directory the record of where the programme stood. They now sit in `demos/`, one
  `.gitignore` line keeps the 73 MB out of every `git add -A`, and the batch's scripts resolve the
  command line from their own location rather than from an absolute path, so a clone anywhere cuts
  the same films. `.gitignore`, `demos/_tools/build-film.ps1`, `test/package.test.js`. Proved by
  `test/package.test.js`.

- **dbbb72d** · 2026-12-06 · Validate names the clip it lacks — a project could name `local` and
  state no `generation.local` block at all, and be told it had nothing to report: `init` writes
  exactly that file, so every film in the batch was one run away from discovering, scene by scene,
  that no model and no program were ever named. `validate` now answers for the pair a run needs
  whether the file states it or not, one finding per absence, and stops asking at all when no scene
  of the storyboard wants a picture - a film of footage, cards and silence needs no weights. The two
  sentences are the backend's own, from the function a refused run answers with, so `validate`
  and a run cannot describe one absence two ways; and the reported pair is now asked of the same
  lookup that answers a spawn, rather than a second `stat` here. `src/validate.js`,
  `src/backends/local.js`, `test/validate.test.js`. Proved by `test/validate.test.js`.

- **cf2e8ba** · 2026-12-06 · A driver speaks to the composer — the task contract was written
  from the engine's side only, and the program on the other side of it had never been written
  down, so the promise that a `local` project can make a clip was a paragraph rather than
  something a person could run. `docs/formats.md` now states both halves: what a program is
  handed, what it prints, where it writes - and then the program itself, in full, in Python 3
  with nothing to install. It asks the composer which files and nodes it has before building a
  graph, so a build that spells them differently is a sentence rather than a trace; it refuses
  with the port named when nothing is listening, which is the difference between a refusal and an
  hour of waiting; and a shot's frames are snapped to the window a Wan model counts in, out loud.
  A `reference` it cannot honour is refused rather than ignored, because a driver that drops a
  leaf is the lottery the segment exists to close. `README.md` says where the program sits in the
  promise that the tool opens no connection of its own. `docs/formats.md`, `README.md`,
  `test/formats.test.js`. Proved by `test/formats.test.js`.

- **a1a5eb1** · 2026-12-06 · Record the step the gate did not reach — `31/01` was recorded from
  its own `Verify:` before an entry describing it had been written, so the change and its entry
  landed one commit apart and the check that reads this file stopped on the one file whose only
  job is to describe work. This one names it after the step, stamps `00a321b`
  beside it, and records this commit. `CHANGELOG.md`. Proved by `test/changelog.test.js`.

- **00a321b** · 2026-12-06 · The task carries a shot — `settingsFor` handed a backend the six
  leaves a card is described by, and a scene that is shot was handed the same six: nothing said
  what the picture must not contain, how long it runs, which window of frames, which seed, or
  which picture it must stay, so a driver could only guess and the take was a lottery. The five
  leaves a shot states are merged in where the scene states one, and only there, because every
  record this tree writes, every placeholder the mock makes and every expectation derived from
  `settingsFor` is the object it was. `docs/formats.md` states the task beside the model pair
  that produces one, so a driver is written from the doc rather than from the module.
  `src/generate.js`, `docs/formats.md`, `test/generate.test.js`. Proved by `test/generate.test.js`.

- **0b244e6** · 2026-12-06 · A missing face is named — a card needs a face, and a machine that has
  `ffmpeg` and no fonts found out from the renderer: `"ffmpeg" exited 3221225477 - Fontconfig error:
  Cannot load default config file: File not found`, which reads like a broken build rather than an
  empty machine. Every other absent program is named before a render is spent -
  `renderer-missing`, `renderer-probe-missing` - and a missing face was the one absence that arrived
  as another program's exit code, because this build asked a renderer for type and never asked what
  it would draw it in. A render that fails while the graph draws words, and whose output says no
  face could be loaded, is now `render-font-missing`: it names the scenes whose cards or captions
  asked for type and the field that fixes it, `fonts[].path` in the kit, rather than quoting a crash
  nobody can act on. The other half of the issue is a guarantee this build already keeps and now
  proves: a film with no card and no caption emits no `drawtext` at all, so it asks no machine for a
  face and renders on one that has none. `src/render.js`, `docs/formats.md`, `test/render.test.js`.
  Proved by `test/render.test.js`. Closes #8.

- **4fc4d2a** · 2026-12-06 · A box keeps the line above — a caption theme may draw a `background`
  box behind its words, and `drawtexts` drew one per line with `boxborderw`, each line one line
  height below the last. A box grows by its margin on every side, so two rows that far apart
  overlapped by twice the margin, and the row below painted over the descenders of the row above -
  which is why none of the nine batch kits states a `captions` block at all. One rule fixes it, and
  it moves where the type's size is stated: a theme that draws a box spaces its rows by the line
  height plus twice its margin, so the boxes meet rather than overlap, and the band holds fewer rows
  by the same arithmetic that already decided how many it holds. A layer now states the size its
  type is drawn at and the distance between its rows - the same number until a box asks for more
  room than the type needs - and `drawtexts` draws `fontsize=` from the first and each row's `y=`
  from the second, rather than dividing the rectangle it was handed. `planRender` scales both into
  the frame a film is drawn in, so a preview is not drawn at the delivery's type. A caption that no
  longer fits is `overlay-overflow`, reported rather than drawn through the box above it.
  `src/overlays.js`, `src/render.js`, `docs/formats.md`, `test/overlays.test.js`,
  `test/render.test.js`. Proved by `test/render.test.js`.

- **c54fd26** · 2026-12-06 · Validate resolves the frame — `validate` is the verb a person runs
  before planning, generating and cutting a film, and about a kit that stops the render it said
  `nothing to report`: `brand` and `preview` both refused an `end_card.text` 29 characters wide in
  a frame whose widest line holds 20, and the report a person checked their project with never
  mentioned it. It was the same verb that said nothing about a scene length landing between
  frames, which `assemble` rounded once and left at that. Both are one hole - the frame a project
  will be drawn in - so `src/validate.js` appends two registers to the three it kept: the kit's,
  which `applyBrand` makes against the frame the project states, and the grid's, which `framesOf`
  makes against the rate. A card that cannot be drawn is reported in `applyBrand`'s own sentence,
  so three commands cannot describe one card three ways. A scene off the grid is
  `duration-off-grid`, naming the field, the seconds asked for and the frames the cut will hold.
  It is a fact rather than a refusal, because rounding is what a grid does. A kit whose blocks are
  not blocks is a finding rather than a crash, and a project that states no usable frame is left
  to the finding that already names it. `src/validate.js`, `docs/formats.md`,
  `test/validate.test.js`. Proved by `test/validate.test.js`. Closes #10 and #9.

- **a8a14e1** · 2026-12-06 · The card and the caption sit apart — `planOverlays` placed a scene's
  `on_screen_text` and its `narration` with one function, `rectOf`, which stacks lines on the
  caption band's bottom, and both layers were measured against the same frame. A scene that states
  both - every scene a template writes does - got a card and a caption at the same `y`, and
  the renderer drew the caption over the card, the two interleaving into a band nobody can read.
  Nine films were cut around it, each with its `on_screen_text` emptied or its captions left off,
  because a narration and a card could not share a scene. The two are different things and now get
  a place each: `CARD_BANDS` derives a card's room from `CAPTION_BANDS` rather than stating a
  second set of numbers - above the band when the caption sits at the bottom, below it when the
  caption sits at the top, the larger half when it sits in the middle, and the whole safe area when
  the film draws no caption at all - so a card cannot be placed on a caption again. `cardFrame`
  measures that room and the card's `max_lines` from it, `centredRect` centres the lines in it, and
  `textLayer` takes the placer as an argument, so a caption keeps stacking on its band and the card
  stops doing so. The room belongs to the film rather than to the scene: a card does not hop down
  the picture because the scene beside it happens to say nothing. A card that needs more lines than
  its room holds is still `overlay-overflow`, reported rather than drawn across a caption.
  `src/overlays.js`, `docs/formats.md`, `test/overlays.test.js`, `test/render.test.js`,
  `test/formats.test.js`. Proved by `test/overlays.test.js` and `test/render.test.js`. Closes #11.

- **a5a2f04** · 2026-12-06 · A person can approve — an approval is recorded by the write that sets
  a scene `ready`, and no verb a person runs reached that write: `generate` approves what a run
  drew, and the import module that would record somebody's choice of file has no caller in the
  command line or the page. So a `ready` line in a hand-edited storyboard read `needs_review` for
  good, and a delivery waited on it for ever - the file was there, somebody had watched it, and
  the tool had no way to be told. `approve [dir] <scene>` is that way: one `updateScene` call
  that records the digest and the size of the file the scene names and prints both, so the
  person can see what their word became. A scene with no media is refused before anything is
  written, naming the field to fix, and a scene id the storyboard does not hold keeps the
  reader's own sentence and its list of ids. `StoryboardError` joins the refusals the command
  line reports as a refusal rather than a crash, and the approval stays out of the `fields` the
  write reports, because it is what the status meant rather than a field somebody typed.
  `bin/clipspindle.js`, `README.md`, `docs/formats.md`, `test/cli.test.js`. Proved by
  `test/cli.test.js`.

- **d7ca645** · 2026-12-06 · An export asks the review setting it was given — `init` has written
  `review.require_approval_before_final_export: true` into every project it made and nothing ever
  read it, which is worse than not having the key: a person's own `project.yaml` told them something
  about the tool that was not true. It is read now, as a finding rather than a second gate, so the
  sentence has one home: a project that states it `true` refuses a delivery naming a scene that is
  `needs_review` or `stale` - the `asset-not-approved` finding - and because the finding is the
  register `validate` already prints, a person hears it before a render is attempted rather than
  after a film is drawn. `export` asks it before the probe and before a frame is drawn, for the
  rule the probe itself is resolved by. A preview is not a delivery and is not refused: a person
  has to watch the cut to approve it. A scene whose file is gone is left to `asset-missing`,
  which is the finding about the file rather than a second sentence about approval, and a project
  stating `false` or nothing at all exports exactly what it exported before. `src/export.js`,
  `src/validate.js`, `docs/formats.md`, `test/render.test.js`, `test/validate.test.js`,
  `test/formats.test.js`. Proved by `test/render.test.js`, `test/validate.test.js`.

- **4fac504** · 2026-12-06 · An approval belongs to the file it approved — `ready` was a word
  about a scene and named no file, so a re-rendered take, a replaced file or a deleted one left
  the storyboard telling a reader that somebody had approved it. The write that sets a scene
  `ready` records `visual.approval` now: the `sha256` of the file the scene names, spelled
  `sha256:<hex>`, and the bytes it had. `readProject` holds those two numbers against the disk,
  which is what turns the word into a fact - a file whose digest or size differs reads `stale`,
  a file that is gone reads `stale`, and a `ready` line carrying no approval reads
  `needs_review`, because a value a person typed is not a fact about bytes. Both numbers are read
  from the scene the edit produced, so a patch that names a source and a status together approves
  the file it just pointed at, and an approval is dropped when a scene leaves `ready`. The size is
  compared before the digest, so the common case is one `statSync` per approved scene rather than
  a whole file read, and a digest is read in chunks so a long take is never held in memory.
  `src/project.js`, `src/storyboard.js`, `src/formats.js`, `docs/formats.md`,
  `test/project.test.js`, `test/status.test.js`, `test/planner.test.js`. Proved by
  `test/project.test.js`.

- **7fb1074** · 2026-12-06 · Snap a drop to the frame and its neighbour — the page had no grid
  and no neighbours: a start was typed and a move was two buttons, so nine equal shots could not
  be put on the beat without placing every edge by hand, twice. The strip holds frames now, and
  has a grip: a drag is a distance in pixels, divided by the page's pixels per second and given one
  frame of slack, and `gui/snap.js` answers with the nearest edge within that reach - the zero, a
  neighbour's edge, or the end of the cut - or with the whole frame the gesture stopped on. The
  index is built when a gesture begins and left out of the row being dragged, so a drag of nine
  scenes costs what a drag of two does, and the same ten pixels snap the same way at every zoom
  because the threshold is a distance on the screen rather than a number of frames. What `Save`
  sends is `start_frame`, so the list the page writes is one `timeline --scenes` could have
  written, and the page's own copy of the two conversions is held to `src/formats.js` by
  `test/gui.test.js`. `gui/snap.js` (new), `gui/app.js`, `gui/index.html`, `gui/server.js`,
  `README.md`, `test/gui.test.js`. Proved by `test/gui.test.js`.

- **a854758** · 2026-12-06 · Place the cut on the frame grid — a scene was placed at a
  millisecond and drawn in frames, so the `-t` a render closed at and the `.srt` written from the
  same numbers disagreed with the film at every join, and the disagreement was one rounding per join
  rather than one per number. The cut states `fps` beside its `scenes` and each scene states a whole
  `start_frame` and `frames`, so `assemble` places scene *n* at the sum of the frames before it and
  there is no arithmetic left at a join: the sum of integers is an integer. `framesOf` is the one
  place a length or a start becomes one, which is what turns a scene of `0.1` seconds at 24 into 2
  frames rather than a float tail. The cut states its own rate, and `readProject` refuses one the
  project does not share - two rates are two grids - beside the version refusal and for the same
  reason: one door, so `status`, `validate`, `preview`, `export`, a run and the page say one
  sentence. `SCHEMA_VERSION` is `2`, and a cut at `1`, which stated seconds and no length of its
  own, is converted once on the way in by `convertCut`, at the rate the project states, with each
  length taken from the storyboard it names - so an older project opens as the film it always was
  and is written again on the grid. A fade is a whole number of frames too, and the caption cues and
  the plan's length come off the same grid, which is what makes a cue's in-point a frame boundary.
  `src/formats.js`, `src/project.js`, `src/assemble.js`, `src/timeline.js`, `src/render.js`,
  `src/overlays.js`, `docs/formats.md`, `test/assemble.test.js`, `test/timeline.test.js`,
  `test/formats.test.js`, `test/project.test.js`, `test/planner.test.js`, `test/templates.test.js`,
  `test/init.test.js`, `test/jobs.test.js`, `test/render.test.js`, `test/status.test.js`,
  `test/yaml.test.js`. Proved by `test/assemble.test.js` and `test/timeline.test.js`.

- **cbcff8b** · 2026-12-05 · A write names the revision it read — the cut was written whole from two
  places, `timeline --scenes` and the page's save, and neither said what it had read, so a person
  with both open lost the slower drag without a message. The cut and the storyboard carry a
  `revision` now: a write states the one it read, one more of it is stamped, and a write naming a
  revision the file has moved past - or naming none once the file states one - is refused with both
  numbers and the count of scenes the file holds now. `timeline --revision` is that number for a
  script. The interface answers the refusal with a 409 and the cut as it stands, and the page draws
  both, so a stale drag is a sentence and the real strip rather than an overwrite. `assemble` states
  no revision, because a cut rebuilt from the assets is a film no reader has held: a page that held
  the old one is refused and reads it again. `src/formats.js`, `src/timeline.js`,
  `src/storyboard.js`, `src/assemble.js`, `bin/clipspindle.js`, `gui/server.js`, `gui/app.js`,
  `docs/formats.md`, `test/timeline.test.js`, `test/gui.test.js`, `test/cli.test.js`,
  `test/formats.test.js`, `test/planner.test.js`, `test/generate.test.js`. Proved by
  `test/timeline.test.js`.

- **b753f4e** · 2026-12-05 · Refuse a schema this build does not know — `SCHEMA_VERSION` was stamped
  into every file this tree writes and compared with nothing, so a project from a build that knows a
  newer version was opened, planned, cut and written back: the unknown fields survived only because
  the rewrites carry `schema_version` forward, which kept the number honest while the file was
  rewritten from an out-of-date reading of it. `readProject` compares it now - a file stating a
  version above `1` is a `ProjectError` naming the version found and the one supported, and every
  caller goes through that one read, so `status`, `validate`, `preview`, `export`, a run and the
  page report the sentence without a rule of their own. A file at `1` or below reads as it did, and
  a file stating no version is read as `1`, because every writer here stamps one.
  `src/formats.js`, `src/project.js`, `docs/formats.md`, `test/project.test.js`,
  `test/formats.test.js`. Proved by `test/project.test.js`.

- **8780155** · 2026-12-05 · A backend that never answers is a call that fails — a `local` run
  settled on its program's `close` and nothing else, so a generator that stopped answering kept its
  scene in flight, the job open and `jobs/gpu.lock` held: the next run was refused for a job that
  had stopped being alive an hour earlier, and `retrying` had nothing to retry. A call is held to
  `DEFAULT_CALL_LIMIT_MS` now - an hour, taken by `createLocalBackend` as `limitMs` - and past it
  the child is killed and the call fails as a `BackendError` naming the scene, the limit and the
  lines the program printed. A failure rather than a stop, so the profile spends its `attempts` on
  it and the log names each try, while a person's cancel is still honoured once; the slot and the
  lock are let go by the `finally` that already ran. The two fixture programs that hang write their
  line with a synchronous write, so what they said is proved rather than raced against the kill.
  `src/backends/local.js`, `docs/formats.md`, `test/local-backend.test.js`, `test/formats.test.js`,
  `test/render.test.js`. Proved by `test/local-backend.test.js`.

- **58164c9** · 2026-12-05 · A program that never exits is a run that ends — `preview` and
  `export` waited on one thing: the renderer's `close`. A wedged encoder therefore left a promise
  nothing settled and a window nobody could close, because `kill()` was called nowhere in
  `src/render.js`. A render is held to `DEFAULT_RENDER_LIMIT_MS` now - an hour, stated beside
  `DEFAULT_RENDERER` and taken by `renderProject` as `limitMs` - and past it the child is killed
  and the run refuses with the file, the program, the limit and the last lines it printed. The
  kill changes where the answer comes from rather than when: the run still ends on `close`, so a
  refusal is never built from half a line, and a program that finished as the clock fired is a
  render rather than a timeout. `src/render.js`, `docs/formats.md`, `test/render.test.js`,
  `test/formats.test.js`. Proved by `test/render.test.js`.

- **14bafad** · 2026-12-05 · Name the last entry after the step it repeats — the entry for the
  segment's last step was written in its own words rather than in the step's title, so the check
  that pairs every commit with an entry saw one with none, and the segment gate stopped on the one
  file whose only job is to describe work. This one names it after the step, stamps `6d5abdf`
  beside it, and records this commit. `CHANGELOG.md`. Proved by `test/changelog.test.js`.

- **6d5abdf** · 2026-12-05 · The suite says what it does not run — the README said what the suite is
  and never what a green run leaves unproven, so a reader deciding whether to trust one had to read
  the headers of twenty-odd test files to find out, and a reader does not. It is a list now, each
  gap paired with what would cover it: no program is called except by the fixture film, no model is
  loaded, no connection is opened, no media is decoded, and no font is measured on a machine
  without one. The list is paired with the suite the way `docs/formats.md` is paired with the
  modules - `test/package.test.js` reads every test file for a `skip` and fails when one it finds
  is not named, so the list cannot drift behind the suite that made it true. It caught its own
  first draft: three files skip, not the two the step's prose implied. `README.md`,
  `test/package.test.js`. Proved by `test/package.test.js`.

- **609f3fd** · 2026-12-05 · Run the renderer once on a fixture film — every test of a render read
  the argv the renderer would be handed, because the renderer was a script the test wrote: real
  child processes, real quoting, real failure states on every platform, and not one filter graph
  parsed by the program that has to parse it. A face without the glyph, a `concat` of two scenes
  whose rates disagree and a `-t` that closes on zero frames all passed. `test/fixtures.test.js`
  runs the program: it exports two scenes built on a source `lavfi` makes out of a colour, a size,
  a rate and a length, so nothing binary enters the tree and nothing is downloaded, and it holds
  the delivery to a file that exists, holds bytes and lasts within one frame of the cut - measured
  by the probe rather than read from the record. A machine with no program skips and says what it
  did not prove, so the suite still exits 0 - the job installs the pair for that reason, and
  `docs/formats.md` states which half proves what. `test/fixtures.test.js`,
  `docs/formats.md`, `.github/workflows/ci.yml`. Proved by `test/fixtures.test.js`.

- **5e93601** · 2026-12-05 · Ask a better question — a report arrives as "it does not work", and
  the two facts that would make it answerable are the version and the command the person has
  already run to find the fault. The repository asked for neither, so the first round of every
  report was spent asking. Two forms and no more: a fault is asked for as the version, the
  command, what it printed and what was expected, all four required, so a report without them
  cannot be submitted; an idea is asked for as the command that got in the way and what the
  person was making, because a feature stated as a verb can be argued about and one stated as a
  feeling cannot. The blank issue is off, and the one report that must not be public is offered
  the private channel instead. `.github/ISSUE_TEMPLATE/bug_report.yml`,
  `.github/ISSUE_TEMPLATE/feature_request.yml`, `.github/ISSUE_TEMPLATE/config.yml`,
  `test/package.test.js`. Proved by `test/package.test.js`.

- **42b1812** · 2026-12-05 · Say how to report a hole — the tool runs a project's media through
  `ffmpeg` and serves a page over the same functions the command line calls, and a person who
  finds a way past that had nowhere to send it but a public issue, where a usable report is a
  usable exploit. `SECURITY.md` names the private advisory flow as the channel, lists what counts
  as a hole - a path out of the project, a command the project did not name, a page that serves
  something outside `gui/`, a secret read from another program's file - and what does not, so a
  reporter is not guessing about a loopback page or a model doing something the tool never asked
  for. It says what an answer looks like and by when. `README.md` points at it in the requirements,
  before the install step, because a policy nobody links is one nobody reads. `SECURITY.md`,
  `README.md`, `test/package.test.js`. Proved by `test/package.test.js`.

- **2c97e61** · 2026-12-05 · Run the suite on every push — `npm test` is the one check between a
  change and `main`, and it ran when somebody remembered to run it: the README already promised
  that a clone had everything the gate needed, and nothing acted on the promise. The workflow is
  that act - on a push and on a pull request, on `ubuntu-latest` and on `windows-latest`, on the
  Node major `engines` states, with no secret, no cache and no path that lives only in a local
  clone, so a path test that disagrees with itself across the two platforms fails on the platform
  it disagrees with rather than after a release. `test/package.test.js` holds the file to the
  promise from the other side: the events and their lack of a branch filter, the version read from
  `package.json` rather than repeated, both runners, the `npm test` step, and the three ways a job
  starts depending on one machine. `.github/workflows/ci.yml`, `test/package.test.js`.
  Proved by `test/package.test.js`.

- **e433cf2** · 2026-12-05 · Wrap the delivery entry at the house line length — three lines of the
  entry below ran past a hundred columns, which `test/changelog.test.js` reads as a failure, so the
  segment gate stopped on a file whose only job is to describe work. This one reflows them, and
  stamps `02ffe95` beside them in the same commit. Proved by `test/changelog.test.js`.

- **02ffe95** · 2026-12-05 · The delivery measures its own film — the record's frame, rate and
  length were the plan's arithmetic, so an encoder that ran out of room or a graph that dropped a
  scene left a record describing a film nobody had, and every later reader trusted it instead of
  opening the file. `exportProject` now asks the `ffprobe` that ships beside its `ffmpeg` for the
  width, the height and the duration of what it wrote, and holds them against the record it is
  about to write - the frame equal, the length within one frame at the record's rate - refusing
  with both numbers past that. The probe is resolved before the render, so a machine without one
  fails before it spends a render rather than after it, and `validate` names the same absence as
  `renderer-probe-missing` beside `renderer-missing`. `README.md` and `docs/formats.md` name the
  pair as one install. `src/export.js`, `src/validate.js`, `test/render.test.js`,
  `test/validate.test.js`, `test/formats.test.js`, `test/cli.test.js`. Proved by
  `test/render.test.js` and `test/validate.test.js`.

- **e87d811** · 2026-12-05 · Export the shape the project states — a delivery that named no format
  followed `DEFAULT_FORMAT`, so a project stating `4:5` was delivered as `9:16` while `preview` of
  the same project was `4:5`: two commands describing one film in two shapes, and neither saying so.
  `exportProject` now reads the shape off `project.yaml` before the render - the film's name is made
  of it, so a `4:5` project lands in `exports/portrait.mp4` - and keeps the format as it was asked
  for, or `null` where the project supplied the shape. The record writes no `format` line in that
  case, because the YAML subset has no form for a `null` and the shape is stated once in
  `aspect_ratio`; `--json` still reports `"format": null`. `src/export.js`, `bin/clipspindle.js`,
  `docs/formats.md`. Proved by `test/formats.test.js` and `test/render.test.js`.

- **6ba9a60** · 2026-12-05 · Give the step its entry, and stamp the one before — recording a step
  runs its `Verify:` and lands the work in the same command, so the commit carrying segment 16's
  first step existed before its entry could be written into it. This one records `6275bad` beside
  it and stamps `d4a9e84`, which was still reading `pending`. No source or doc changes beyond this
  file. Proved by `test/changelog.test.js`.

- **a4fc710** · 2026-12-05 · Restamp the entries the rebase moved — shipping the branch fetched a
  `main` that had moved, and the rebase that followed replayed thirteen commits onto it, so five
  entries named hashes that no longer exist. This one restamps them: the four steps of segment 13
  (`06b5e55`, `fa8dc81`, `fa0bf73`, `43ebbd9`) and `1c39126` for the docs step, and it records
  `815690a`, Merge pull request #3 from seven-lynx/feat/variation-mode, the commit no turn could
  write an entry for, because it did not exist until the forge made it. No source or doc changes
  beyond this file. Proved by `test/changelog.test.js`.

- **9a30133** · 2026-12-04 · Give the merge commit its entry — `gate --merge` landed the slice as a
  merge commit, and the changelog check counts every commit, including one the forge makes: that is
  the only kind no turn can write into, because it does not exist until it is made. This entry
  records `8cdc72c` beside the six it carries and stamps the last of them, so `main` passes the gate
  it landed under. No source or doc changes. Proved by `test/changelog.test.js`.

- **8cdc72c** · 2026-12-04 · Merge pull request #2 from seven-lynx/feat/clipspindle — the merge that
  put segment 10 and the nine before it on `main`, as a merge commit rather than a squash, because a
  squash rewrites the hashes the stamped entries claim. Nine segments, thirty-eight steps, all
  gated. Its own entry is written after it rather than in it, for the reason above.
  Proved by `test/formats.test.js`, which holds the six sections it carries.

- **91d62d2** · 2026-12-04 · Document the brief the planner reads — `docs/formats.md` grows
  `## The brief` ahead of `## project.yaml`, because it is the first file a person writes: the
  four parts `init` writes, `## What this is` as the one section that becomes scenes, how one
  sentence of it is one scene, how `target_duration_seconds` is shared out, and the three briefs
  `plan` refuses.
  `test/formats.test.js` holds the section to `BRIEF_FILE` and `BRIEF_SECTION`, and `PAID` gains
  `src/planner.js`, so a header that goes back to calling the brief undocumented fails the suite.
  `src/planner.js` names the section instead. Prose and doc only: no behaviour changes.
  Proved by `test/formats.test.js`.

- **5141c1b** · 2026-12-04 · Document the preview path and what a render call looks like —
  `docs/formats.md` grows `## Preview and render` in three subsections: the preview at
  `edit/preview.mp4`, drawn 480 pixels on its long edge at `veryfast` / `crf 30` and writing no
  record; the program and the argv `renderArgv` builds from the plan rather than from the flags; and
  the delivery record, named where it is stated rather than printed a second time.
  `test/formats.test.js` holds the section to `PREVIEW_FILE`, `PREVIEW_LONG_EDGE`, both qualities
  and `DEFAULT_RENDERER`, and fails if the record's key table appears outside `## Exports`.
  `src/render.js` stops calling the three a debt. Prose and doc only: no behaviour changes.
  Proved by `test/formats.test.js`.

- **d00a618** · 2026-12-04 · Document the line a log is made of — `docs/formats.md` grows `## Logs`,
  working one line of `logs/<job>.log` and stating the closed `LOG_EVENTS` list, that nothing in a
  line is a timestamp, that a log is appended rather than rewritten, and that an absent subject or
  detail stops a line rather than padding it. `test/formats.test.js` holds the event table against
  `LOG_EVENTS` and splits the worked line into its four fields, so a line naming an event the module
  never heard of fails. `src/logs.js` stops calling the shape a debt. Prose and doc only: no
  behaviour changes. Proved by `test/formats.test.js`.

- **65097f4** · 2026-12-04 · Document the profiles and the lock a run takes —
  `docs/formats.md` grows `## Profiles` in three subsections: the closed catalog of resource
  profiles in `PROFILE_NAMES` order, the three settings each name is a bundle of with a value per
  profile, and `jobs/gpu.lock` - one job name per line, stale by a finished record rather than by
  a clock. It says which settings a project overrides, that `attempts` is not one of them, and that
  a cancelled step is never retried. `test/formats.test.js` gains `tableRows` and holds the catalog
  against `PROFILE_NAMES`, each profile's bundle against `RESOURCE_PROFILES`, and the lock against
  `SLOT_FILE`. `src/profiles.js` stops calling the catalog and the lock a debt. Prose and doc only:
  no behaviour changes. Proved by `test/formats.test.js`.

- **7fd857a** · 2026-12-04 · Document the delivery record and the caption beside it —
  `docs/formats.md` grows `## Exports` in three subsections: the formats `--format` may name, in
  `EXPORT_FORMATS` order with the ratio each fills; the record `exports/<format>.yaml` keeps, its
  ten keys in `recordOf`'s order and no line for what the run did not state; and the caption file
  `exports/<format>.srt`, owed on three absences rather than written empty.
  `test/formats.test.js` holds the formats against `Object.keys(EXPORT_FORMATS)` and the record's
  keys against `recordOf`, read out of `src/export.js` as bytes the way the `PAID` table is, so a
  key added, dropped or reordered in either place fails. `src/export.js` stops calling both a debt.
  Doc and prose only: no behaviour changes. Proved by `test/formats.test.js`.

- **bfaf50d** · 2026-12-04 · Document the transitions a cut may name — `docs/formats.md` grows
  `## Transition types`, beside `## Visual types`: the closed list `TRANSITIONS` holds, in its
  order, with `cut` as the one every scene after the first joins with and `fade` as the one the
  first opens with out of nothing, and the note that a fade overlaps two scenes so
  `duration_seconds` reports the film rather than the schedule. `test/formats.test.js` holds the
  section's table against `TRANSITIONS` through `tableCells`, so a name one copy has and the other
  never heard of fails in either direction. `src/assemble.js` stops calling the list a debt the doc
  records nowhere, and `src/overlays.js` and `src/brand.js` stop citing it as the precedent for a
  debt of their own - theirs are still open. Prose and doc only: no behaviour changes. Proved by
  `test/formats.test.js`.

- **ff52e74** · 2026-12-04 · Keep only the debts that are debts — the three headers that cited a
  paid debt as the precedent for one still owed now name the section each waits for instead.
  `src/profiles.js` drops `JOB_DIRECTORY` and waits for `## Profiles`: the three names, the
  settings each one is a bundle of, and the lock file a run leaves in `jobs/`. `src/render.js`
  waits for `## Preview and render`: the preview path, the program a render calls and the argv
  it builds, and the delivery record a finished export writes. `src/export.js` waits for
  `## Exports`: the record beside the file, and the caption file whose absence is stated rather
  than filled in. `src/overlays.js` and `src/brand.js` keep their pointer to `TRANSITIONS`,
  because that debt is still open. `test/formats.test.js` grows `PAID` by the three entries and
  gives the column its truer name - the section its header answers to, paid or still owed - so
  a retired citation fails the suite. Comment text only: no behaviour changes. Proved by
  `test/formats.test.js` and `test/package.test.js`.

- **5f81f97** · 2026-12-04 · Say what the doc states — five headers stopped calling a debt the doc
  has paid, and kept the ones that are still debts. `src/project.js` no longer says
  `docs/formats.md` "names no list" of aspect ratios: `## Aspect ratios` carries the same six in the
  order `ASPECT_RATIOS` holds them, and `test/formats.test.js` holds the two copies against each
  other. `src/jobs.js` no longer says the doc "works no example of the record" - `## Job record`
  works `jobs/<job>.yaml`, which the same suite reads in the shape `writeJob` writes.
  `src/backends/local.js` no longer says `project.yaml` has no field for a model or a runtime:
  `generation.local.model` and `generation.local.runtime` are fields, given a section by
  `## Backends` and read by `src/backends/select.js`. `src/logs.js` keeps what is still true - no
  section prints a line of `logs/<job>.log` - and stops citing `JOB_DIRECTORY` in `src/jobs.js` as
  the model of an unpaid debt. `src/assemble.js` keeps `TRANSITIONS`' own debt and names the section
  it waits for, `## Transition types`, instead of pointing at the YAML subset header, which records
  no debt any more. `test/formats.test.js` grows the case that reads the five modules as bytes: the
  retired wording fails the suite, so a later session cannot re-introduce the claim the rest of the
  file disproves. Proved by `test/formats.test.js`.

- **98750e1** · 2026-12-04 · Say where the pair comes from — the doc half of the slice, and the
  half a reader trusts: `docs/formats.md`'s `## Backends` stops calling the pair a `local` run
  needs debt, and says where it comes from instead. `generation.local.model.file` is a project
  path resolved against the directory, `generation.local.runtime.command` a name on `PATH` or a
  path; an explicit option wins over the file and the file over nothing, both halves taken whole,
  so a caller who states one is never half-overruled by the file it was handed; and a machine that
  has the field and not the file, or the command and not the program, is `validate`'s question,
  answered with the field to fix. The sentence that a project moved to another machine is "asked
  for them again" goes with the debt paragraph, because it is not asked again: it is asked to fix
  one field. `## project.yaml` gains the same precedence in a clause, and `README.md`'s first
  Status gap becomes what is still true - a `local` run needs weights and a program, both stated
  in the project, and a project that states neither is refused with the leaf it lacks.
  `test/formats.test.js` holds the section against the two dotted fields
  `src/backends/select.js` reads and refuses by, so the doc cannot drop one while the code keeps
  reading it. Proved by `test/formats.test.js` and `test/package.test.js`.
- **6f2eb3a** · 2026-12-04 · Stamp the validate entry, and record the proof the run makes —
  `CHANGELOG.md` gains the entry for the commit that proved `generate` fills a scene from the pair
  `project.yaml` states, and fills in the hash the turn before it had to leave open - `b8f21c9`,
  whose subject that entry already repeated. One hash still reads `pending`, because a hash cannot
  be written before the commit that answers to it exists, and that commit is this one. Proved by
  `test/changelog.test.js`.
- **6440f7e** · 2026-12-04 · Fill a scene from a program — the proof the slice exists for, and the
  one a staged backend cannot stand in for: `generate` fills a scene from a program with nothing
  but `project.yaml` saying which. `test/generate.test.js` builds a project the tool made, names
  `generation.local` inside it - a model file of a few bytes, and `process.execPath` running a
  stub the test writes at `scripts/stub.mjs` - and calls the two functions the command line calls,
  `backendFor` and `runJob`, handing them no model and no program of their own. Both scenes end
  `ready` at `assets/generated/`, the record's steps name `backend: local` with the project's own
  `wan-2.1-1.3b`, and the bytes the program wrote carry that name too, so the fixture shows the
  pair travelling from the file to the program rather than being asserted at the seam it passes.
  The second test is the other half of the same promise: a stub that writes one line to stderr and
  exits 3 leaves the scene `failed` with the last line the program said as the reason, no asset
  and no partial file, which is a refusal a person can act on rather than a number nobody can. The
  stub is `.mjs` because a project with no `package.json` reads `.js` as CommonJS, and the runtime
  is the installed Node rather than a script with a shebang, so one fixture runs on Windows and on
  Linux with no shell. Proved by `test/generate.test.js`.

- **b8f21c9** · 2026-12-04 · Report what this machine is missing — `validate` asks the other
  question a run would stop on: whether this machine can run what the project states. A `local`
  project is reported with `generation-model-missing` when `generation.local.model.file` names a
  path that is not a file, and `generation-runtime-unknown` when
  `generation.local.runtime.command` is a command no directory on `PATH` holds - both told the way
  the media findings are told, with the path as the project spells it, and both silent for a `mock`
  project and for a `local` project that states no block at all, because a placeholder asks no
  machine for anything and `backendFor` is where that refusal belongs. `src/backends/local.js`
  exports the one lookup that answers it, `findCommand` with `isFile` beside it, rather than
  letting `src/validate.js` walk `PATH` a second time and answer differently the first time either
  one learned about a platform; that walk now takes the directory it answers against, so a command
  carrying a separator resolves against the project - the `cwd` the program is really started in -
  and the presence check and the run cannot disagree about a command written as
  `scripts/generate.py`. `validate` also gains `--json`, the report the engine already hands back
  as data and the one reporting verb that did not print it; the usage block names it, and the two
  tests that had asserted the refusal now prove the flag is per verb instead. Proved by
  `test/validate.test.js` and `test/local-backend.test.js`.

- **4d3f5e0** · 2026-12-03 · Read the pair from the project the selector is handed —
  `backendFor` no longer needs its caller to name the model and the program: with
  `{ model, runtime }` omitted it reads `generation.local`, resolving `model.file` against the
  project directory - relative when it carries no root, as written when it does, the ruling
  `src/project.js` applies to media already - and handing `runtime.command` on as written, because
  a name on `PATH` is the backend's question to walk, not this module's. An explicit option still
  wins, whole rather than field by field, so a caller is never half-overruled by the file it was
  handed. A project that names `local` and states neither leaf, with no option to stand in for it,
  is refused with the dotted fields it lacks - both in one sentence, the way `validateProject`
  reports its findings - instead of reaching a backend that could only say
  `no model file was named`, a sentence a person cannot act on.
  `src/backends/select.js` carries it, header to branch; `test/gui.test.js` follows the refusal one
  layer up, where the page shows the engine's words about the field rather than the machine's about
  a missing file. Proved by `test/backend-select.test.js` and `test/gui.test.js`.

- **36e5ed0** · 2026-12-03 · Name the model and the program a local run needs — `project.yaml` gains
  `generation.local`, the pair a `local` run needs, stated once: `model.name`, `model.file` as a
  project path, `runtime.command` as a name on `PATH` or a path, and `runtime.args`. Three of the
  leaves are settings, so `SETTING_PATHS` grows by them in the doc's order and `status` reports each
  with the layer that won; `args` is a block sequence and stays out of the settings table, because
  a list is not a leaf a layer decides, and a flow list is a construct the reader refuses: the
  worked example writes it one word to a line rather than `[...]`. `validateProject` gains the shape
  check as findings rather than a throw - `generation-local-invalid`, with the dotted `field` at
  fault, once per key, and `args` when it is not a list of words - so a project a person can repair
  is reported and the block still loads. No caller changes: the seam `backendFor` already has is
  what a later step fills from this block. Proved by `test/project.test.js` and
  `test/status.test.js`.

- **992bfad** · 2026-12-03 · Document the YAML subset the reader accepts — `docs/formats.md` gains
  `## The YAML subset` and the two tables under it: `### Read`, the eleven constructs the reader
  keeps and what it has to keep about each one (key order, the column a comment sits at, the escapes
  that read back as the same characters), and `### Refused`, the fourteen it turns down with the
  reason told in the round trip's terms - a construct the writer would not print back character for
  character is one the reader names instead of normalising, so `"b\/c"` is refused and the line
  ending is the one deliberate exception. `src/yaml.js` stops keeping the two lists in a header
  comment and exports them as `READ_CONSTRUCTS` and `REFUSED_CONSTRUCTS`, frozen, which is what the
  doc has to be checked against. `test/formats.test.js` imports both and holds each table against
  its array in order, so a construct added to one side and not the other fails the suite, with the
  `subsection` helper that reads one `### ` half of a `## ` section, and a closure test for the pair
  (frozen, no repeats, no name in both) - the parity the visual types and the asset states already
  have. Proved by `test/formats.test.js` and `test/yaml.test.js`.

- **8f9456f** · 2026-12-03 · Document the backends a project may name — `docs/formats.md` gains
  `## Backends`: the closed list behind `generation.video_backend`, `local` and `mock`, in the
  module's order and for the reason the visual types are closed, with a row each for an asset a
  model on this machine makes and for a placeholder made without one, a paragraph saying a project
  that names none is refused with the two there are rather than handed a default, and the debt
  stated as debt - a `local` run needs a model file and the program that runs it, no field in
  `project.yaml` carries either, so they are the caller's to hand over and a machine without them is
  refused with what is missing rather than with a stack trace. `test/formats.test.js` imports
  `BACKEND_NAMES` from `src/backends/select.js` and holds the doc's table against it, the parity the
  visual types, the asset states and the aspect ratios already have, plus the two claims a table
  cannot carry - the setting the list closes, and that neither half of a `local` run has a project
  field. Proved by `test/formats.test.js` and `test/backend-select.test.js`.

- **6b768b4** · 2026-12-03 · Document the job record a run writes — `docs/formats.md` gains `## Job
  record`, `## Step states` and `## Job states`: the `jobs/<job>.yaml` a run rewrites after each
  step so an interrupted run resumes at the scene it stopped on, worked as a record with its four
  always-present keys (`schema_version`, `job`, `state`, `steps`) and the seven a step may add and
  takes no line for when it has nothing to say (`backend`, `model`, `software`, `path`, `bytes`,
  `reason`, `settings`) - so an absent value is absent rather than a `null` a reader would take as a
  choice. The section says the seed is the job's name hashed with the scene's id, that a `done` step
  whose file went is work again, that a run which filled no step writes no record, and where `jobs/`
  sits among the directories the tool fills; the lede now tells the three files a person edits from
  what the tool leaves, which the README already promised and the doc had not said. Both state lists
  are closed tables in the module's order. `test/formats.test.js` reads the record with `parse` and
  `toValue` and holds it against `src/jobs.js` - the four keys in `writeJob`'s order, every further
  key on a step against the list `stepEntry` writes, and each state against the list that holds it -
  so a key or a state added to one side and not the other fails the suite, the parity the visual
  types and the asset states already have. The record is the doc's fourth worked example, so
  `test/yaml.test.js` counts four and round-trips it with the three project files. Proved by
  `test/formats.test.js` and `test/yaml.test.js`.

- **6bf63b6** · 2026-12-03 · Say what the project is, and licence it as AGPL-3.0 — `README.md` stops
  being a five-line note and becomes the page a stranger reads first: what the product is, what a
  project is on disk, the requirements, a quickstart that was run before it was written (a template
  project renders a thirty-second `edit/preview.mp4` with no model and no media), the eleven verbs,
  the page, and the two gaps that are still debts. `LICENSE` is AGPL-3.0 verbatim, taken from the
  licence's own source rather than retyped; `package.json` states `AGPL-3.0-only` in place of `MIT`
  and carries the one-line description the repository's About repeats, because a tool that may be
  sold or hosted wants terms a hosted fork has to answer to. `test/package.test.js` gains six tests
  that read the pair from both sides - the verbs in `bin/clipspindle.js`'s usage block against the
  README's table, the Node version and the no-dependency claim against `package.json`, the doc the
  README names against the tree, the licence id against `LICENSE`'s title, and no local-only path
  in a tracked page - so a front page that drifts from the command line fails the gate rather than
  the reader. Proved by `test/package.test.js`.

- **f435618** · 2026-12-03 · Document the aspect ratios the validator enforces — `docs/formats.md`
  gains `## Aspect ratios`: the six shapes `ASPECT_RATIOS` holds, in the module's order, with where
  the list is enforced (`output.aspect_ratio`) and the rule that a render fits the largest
  even-pixel frame of the shape inside `output.resolution` instead of cropping to another.
  `test/formats.test.js` reads that section as a table and holds it against `src/project.js` in both
  directions, so a ratio added to one side and not the other fails the suite - the parity the visual
  types and the asset states already have. Proved by `test/formats.test.js`.

- **14d6194** · 2026-12-03 · Record the storyboard interface and stamp the variation entry —
  `CHANGELOG.md` gains the group the GUI phase opens, with the entry for the commit that built the
  interface, and fills in the hash the previous turn had to leave open - a hash cannot be written
  before the commit that answers to it exists. Two debts are written down rather than fixed: the
  closed backend list has no section in `docs/formats.md`, and `project.yaml` cannot name the model
  or the program a `local` run needs. Proved by `test/changelog.test.js`.

- **611a4e1** · 2026-12-03 · Add a changelog and backfill every commit — `CHANGELOG.md` records
  every commit that landed before it, newest first and grouped by the phase each one served: what
  changed, which files carry it, and the test that proves it. `test/changelog.test.js` reads the
  file as a tracked file and holds it to its own shape, so an entry cannot lose its hash, its
  proof or the house line length without the gate saying so. Proved by `test/changelog.test.js`.

### 5. GUI

- **09020d8** · 2026-12-20 · Refuse a foreign origin — `gui/server.js` reads a request's `Origin`
  beside its `Host` and answers `403` to a page that is not this one, before the body is read, so a
  page at a domain that resolves to the loopback can no longer start a run, rewrite the cut or give
  up work from its own address. The hostname is compared and not the port, because the operating
  system picks it, so `http://localhost:5173` is this page; a request that states no `Origin` is
  served as it was, because the suite and a person's `curl` are callers too. `Origin: null` and
  anything else that is not an absolute URL is refused rather than read as a name. The refusal is
  the `Host` one's class, so both arrive as the same `403`. `test/gui.test.js` asserts it on every
  route with the project directory unchanged, that a refused `POST /api/timeline` leaves
  `edit/rough-cut.yaml` byte-identical, and that a refused `POST /api/job` opens no record.
  `README.md` names the rule beside the host's. Proved by `test/gui.test.js`.

- **94557a5** · 2026-12-20 · Refuse a foreign host — `gui/server.js` reads a request's
  `Host` before its route table and answers `403` to a name other than `127.0.0.1`, `localhost`
  or `[::1]`, so a page at a domain that resolves to the loopback cannot start a job or rewrite the
  cut. The hostname is compared rather than the whole header, so the port the operating system picks
  is not a fact the file has to know, and a request that carries no `Host` at all is refused the
  same way. `test/gui.test.js` asks through `node:http`'s client, because `fetch` will not set
  the header this is about, and asserts the refusal on every route with the project directory
  unchanged afterwards. `README.md` says the page answers only a request addressed to the loopback,
  and the module header that called the missing check a debt now states what the file does.
  Proved by `test/gui.test.js`.

- **342477f** · 2026-12-03 · Keep the CLI available for automation — the command line gains the
  seven verbs the page offered as routes: `generate` (`backendFor` then `runJob`), `job` (`readJob`
  and `readLog`, printed as the object `GET /api/job` answers with), `cancel` (`requestCancel`),
  `assemble`, `timeline` (a read, and a write with `--scenes`), `preview` and `export` - so a
  script drives a whole project from a brief to a delivery without the page being open. `main`
  becomes `async` and awaits its verb; the engine's refusals (`AssembleError`, `BackendError`,
  `ExportError`, `GenerationError`, `JobError`, `LogError`, `ProfileError`, `RenderError`,
  `TimelineError`) exit 1, while a `--job` name that is not a file name and a `--scenes` list that
  will not parse exit 2 - "the project says no" stays apart from "you typed it wrong".
  `src/timeline.js` moves out of `gui/`, where the command line could only have reached it by
  importing the interface, and `gui/server.js`, `gui/app.js` and `test/timeline.test.js` follow it.
  `README.md` names the verbs that exist and the page that is no longer planned. Proved by
  `test/cli.test.js`.

- **45f0d11** · 2026-12-03 · Add preview and timeline to the GUI — `gui/timeline.js` is the cut as
  the interface moves it: `timelineOf` reports `edit/rough-cut.yaml` in film order, joined to the
  lengths the storyboard states; `writeTimeline` writes a reordered, retimed schedule back into
  that same file - carrying every block it does not own (`audio`, `captions`) and refusing an id
  the cut does not hold, a scene named twice, a start no film can begin at and a join nothing can
  draw; `previewTimeline` renders the cut to `edit/preview.mp4` and records no delivery. The order
  of the entries in the cut is the order `planRender` plays them, so the file the page writes is
  the film the CLI previews and exports. `gui/server.js` gains `GET`/`POST /api/timeline` and
  `POST /api/preview`, and a `TimelineError` or `RenderError` answers 400 in the engine's words
  rather than 500. `gui/app.js` draws a row per scene with a start field and an up/down handle,
  re-times the strip from zero on a move, writes it on `Save` and writes then renders it on
  `Preview`; `gui/index.html` gains the panel. Two debts are recorded rather than fixed:
  `assembleProject` still re-derives order from the storyboard, so re-assembling after a reorder
  resets it, and `README.md` still says the GUI is planned. Proved by `test/timeline.test.js` and
  `test/gui.test.js`.

- **219f704** · 2026-12-03 · Build the storyboard and job-status interface — `gui/server.js` is
  five literal routes over the engine, so the page has no pipeline of its own: `GET /api/project`
  is `status`, `GET /api/job` is `readJob` and `readLog`, `POST /api/job` is `runJob`,
  `POST /api/cancel` is `requestCancel`. There is no static handler to resolve a path, so a request
  cannot reach anything outside `gui/`. `gui/app.js` draws the settings, the scenes and their asset
  states from that one report and polls the job while a run is in flight, because the record and the
  log are written per step; `gui/index.html` holds the shell and the design tokens. `backendFor` in
  the new `src/backends/select.js` turns `generation.video_backend` into a backend, closing the list
  to `local` and `mock` and refusing a project that names neither instead of defaulting one - a
  sibling of `src/backends/index.js`, which both factories import and a selector inside it would
  cycle. `project.yaml` still has no field for a model or a runtime, so `local` reports what its
  machine is missing, and `docs/formats.md` has no section for the closed list; `gui/server.js`
  binds the loopback and has no token. All three are debts its headers record. Proved by
  `test/gui.test.js` and `test/backend-select.test.js`.

### 4. Reliability and templates

- **5c447d3** · 2026-12-04 · Document the brands directory — `docs/formats.md` grows `## Brands`
  between `## Variants` and `## Job record`, because a kit is the fourth file a person writes:
  the file `brands/<name>.yaml` as `BRAND_DIRECTORY` and `KIT_EXTENSION` spell it, `DEFAULT_KIT`
  as the name a caller who names none gets, the blocks `KIT_FIELDS` orders, the roles
  `COLOR_ROLES` closes with `COLOR_PATTERN` as the one form a colour may take, and one worked
  example a person copies - three colours by role, a logo, a font and an end card.
  `test/formats.test.js` reads the section by heading and holds it to the engine in both
  directions: the example written through `writeBrandKit` is the text the doc prints byte for
  byte, and read back through `readBrandKit` it is the tree the example states, with the block
  order read out of `src/brand.js` rather than restated. `test/yaml.test.js` counts the corpus it
  reads as six examples rather than five, and `src/brand.js` stops calling the section a debt and
  names it. Proved by `test/formats.test.js` and `test/yaml.test.js`.

- **4c145a5** · 2026-12-04 · Write a kit from a file - `brand --write <kit> --file
  <kit.yaml>` reads the file with the subset the project's own files go through, hands the tree to
  the engine, and prints the file it landed in: `brands/dusk.yaml: written - dusk`. The writing is
  still the engine's, which `test/cli.test.js` holds by comparing the bytes with `writeBrandKit`
  on a second project: `brands/` appears with the project's first kit, the blocks are ordered by
  `KIT_FIELDS`, a block this build does not know following rather than dropped, and the kit reads
  back through `readBrandKit` as the tree the file held. A file the subset will not read exits 1
  in a `BrandError` naming the path and the line, a file that is not a kit of named blocks exits 1
  in `checked`'s words, and `--write` alone, `--file` alone or either with `--name` is a usage
  error before any file is opened. `bin/clipspindle.js` gains `kitFrom` beside `patchFrom`, and the
  two flags in the usage block. Proved by `test/cli.test.js`.

- **85043ad** · 2026-12-04 · Apply a kit to a frame - `brand --name <kit>` is the verb `applyBrand`
  was waiting for: it opens the kit the project holds under that name, places its end card in the
  frame `output.resolution` states, and prints the report in the engine's words - the file and the
  kit, a row per colour role, the logo and each font with the file it names, and the card's words,
  the lines they fill and the rectangle they were placed in - then each finding's own sentence and
  the summary that counts what it placed. Nothing is written, which `test/cli.test.js` holds by
  comparing the project's bytes before and after, and a landscape project places the same card in a
  different rectangle, so a second export size asks again rather than making a second kit. The exit
  code is `applyBrand`'s `ok`: a logo deleted between the run that wrote the kit and the export
  exits 1 with the finding printed before the count, and `--json` prints the same object with the
  same verdict. `OverlayError` joins `REFUSALS` beside `BrandError`, which turns a project stating
  no usable resolution into `overlayFrame`'s sentence at exit 1 rather than a stack trace - for
  `preview` and `export` too, which reach the same frame. The flags that write a kit, `--write` and
  `--file`, stay the next step's: until they land `parseFlags` refuses one at exit 2, before any
  project is opened. `README.md` still describes the read alone, which the slice's docs step owns.
  Proved by `test/cli.test.js`.

- **875603a** · 2026-12-04 · Read the kits a project holds — `brand [dir]` is the first command to
  reach `src/brand.js`, which has held a kit since `1257e3e` and said in its header that the CLI is
  one caller of it: `listBrandKits` says which kits `brands/` holds and `readBrandKit` says what
  each one states, so a row per kit names the file it lives in and the blocks that kit declares,
  padded into a column to type back into a flag. A project that has kept none says so and exits 0,
  because `listBrandKits` answers an empty list there rather than a fault. `--json` prints the same
  reads as the array `listBrandKits` maps over `readBrandKit`, and `BrandError` joins `REFUSALS`, so
  a kit whose `colors` is one value exits 1 in the engine's sentence rather than as a stack trace.
  README's command table gains the row and its project tree names `brands/`, which
  `test/package.test.js` holds to the usage block in both directions. `applyBrand` and
  `writeBrandKit` stay engine-only: the flags that reach them - `--name` and `--write` - are the
  next two steps. Proved by `test/cli.test.js`.

- **9b97f06** · 2026-12-04 · Document the variants file — `docs/formats.md` gains `## Variants`
  between `## edit/rough-cut.yaml` and `## Job record`: the file `VARIANTS_FILE` names, one name per
  alternate under a single `variants` root, the two role targets in `VARIANT_TARGETS` order with a
  scene id for anything else, the eight fields `EDITABLE_SCENE_FIELDS` states with `id` out of the
  list, and `variant-target-missing` as a report rather than a refusal. `test/formats.test.js` holds
  both tables against the modules, counts the fourth block and writes the example into a project to
  read back through `readVariants` and apply through `planVariant`, so the file it prints is one the
  engine takes; `test/yaml.test.js` counts five blocks and round-trips the new one. The debt the
  entry for `1257e3e` recorded is paid, and nothing behaves differently. Proved by
  `test/formats.test.js`.

- **f44ea8c** · 2026-12-04 · Record an alternate from the command line — `variant [dir] --record
  <name> --patch <file>` is the first command to reach `recordVariant`: the file is read with
  `src/yaml.js` and the parsed block handed to the engine, so the patch a person writes is the shape
  `edit/variants.yaml` already holds and there is no second grammar to keep in step. It prints
  `edit/variants.yaml: written - <name> changes <targets>`, the "written" line `timeline --scenes`
  prints, and `--json` prints the `recordVariant` object. A field no edit may change arrives as the
  engine's `TypeError` and leaves as the same sentence under `VariantsError` - a patch is a file a
  person wrote, so a stack trace is not an answer, and the engine keeps its `TypeError` for a
  developer. A `--patch` path that is not there, `--record` without `--patch`, `--patch` without
  `--record`, and `--name` beside `--record` are `UsageError`s naming the flag; a file the subset
  will not read is a refusal carrying the line, never a trace. `bin/`'s header list, `USAGE` and
  README's row name the third thing the verb does. Proved by `test/cli.test.js`.

- **2652e6d** · 2026-12-04 · Apply a variant to the scenes — `variant [dir] --name <variant>` is
  the first command to reach `planVariant`: it prints the findings the engine reports, then one row
  per field the alternate moved, then the summary that counts them, in the order `validate` prints
  its report. It exits 1 when anything was reported rather than applied, because a script has to
  tell a variant that applied from one that only mostly did. The verb writes no file - a variant is
  the project's own scenes with the alternates applied, so the file it reads is the only one it
  touches - and `test/cli.test.js` holds that by reading the whole tree before and after. `--json`
  prints the `planVariant` object unchanged, held against the engine on the same project because
  nothing moved; `--name` joins `USAGE`, the header's list and README's table row, so `parseFlags`
  still refuses a `--name` a verb does not take, with the verb's name in the sentence. The three
  refusals - a name no variant carries, a project with no storyboard and a file the YAML subset
  will not read - are `VariantsError`'s, through the row step 01 put in `REFUSALS`. Proved by
  `test/cli.test.js`.

- **796cb50** · 2026-12-04 · Read the variants a project holds — `variant [dir]` is the first
  command to reach `src/variants.js`, which has held variation mode since `1257e3e` and said in
  its own header that the CLI is one caller of it: `readVariants` prints `edit/variants.yaml`
  with one row per variant and the targets it names, and a project that has recorded none says
  so and exits 0, because the engine calls that a state rather than a fault. `--json` prints the
  engine's report unchanged. `VariantsError` joins `REFUSALS` in `bin/clipspindle.js`, so a file
  the YAML subset will not read exits 1 with the engine's sentence instead of a stack trace.
  README's command table gains the row and its project tree names the file, which
  `test/package.test.js` already holds to the usage block in both directions. `planVariant` and
  `recordVariant` are still engine-only: the flags that reach them are the next two steps.
  Proved by `test/cli.test.js`.

- **1257e3e** · 2026-12-03 · Add variation mode and reusable brand settings — `src/brand.js` holds a
  kit as one file per name under `brands/`: `writeBrandKit`, `readBrandKit` and `listBrandKits`
  round-trip `colors`, `logo`, `fonts` and `end_card`, and `applyBrand` draws one by name at any
  frame, reporting a colour that is not `#rrggbb`, a logo or font that is not on disk, and a card
  too long for the safe area rather than cropping it. `src/variants.js` records alternates in
  `edit/variants.yaml` (`recordVariant`) and reads the storyboard back with them applied
  (`planVariant`), targeting `hook`, `call-to-action` or a scene id, so a second hook is an entry
  rather than a second project. `docs/formats.md` has no brand-kit or variants section yet, which
  both headers record as a debt. Proved by `test/variants.test.js`. Engine only: no command
  calls it.

- **f9ca5d5** · 2026-12-03 · Add a product-ad and a feature-guide template — the catalog is
  `src/templates/index.js` now: two frozen templates, each with its summary, style, output and
  beats, and `storyboardFor` gives every beat its `scene-01` id and a `placeholder` visual.
  `init` writes `storyboard.yaml` too, so a project starts with its scenes and its `TODO:` words
  in place (`src/init.js`), and `blockData` replaces `output` the way it replaced `style`.
  `docs/formats.md` gives the catalog the section it was owed. `test/changelog.test.js` now
  measures "newest" inside an entry's group, because `Cross-cutting` is pinned above the phases
  and no phase entry could ever be the first line of the file. Proved by `test/templates.test.js`.

- **b85b73d** · 2026-12-03 · Add job cancellation, logs, retries and resource profiles —
  `src/jobs/cancel.js` leaves a cancel request beside the job (`requestCancel`, `cancelRequested`,
  `cancelSignal`), `src/logs.js` writes and reads a per-job log (`openLog`, `readLog`,
  `renderLog`), and `src/profiles.js` turns `low-memory`, `balanced` and `quality` into
  `RESOURCE_PROFILES` with one GPU slot at `jobs/gpu.lock`. `openJob` on `src/jobs.js` seeds a
  fresh record. Proved by `test/reliability.test.js`. Engine only: no command calls it yet.

### 3. Assembly and export

- **6275bad** · 2026-12-05 · Name every shape the project can be — `ASPECT_RATIOS` is six and
  `EXPORT_FORMATS` was three, and nothing said the delivery side was the short one: a cut planned
  in `4:5`, `4:3` or `3:4` could be composed and could not be shipped in its own shape. The map
  holds all six now, under names the document already used - `portrait` for `4:5`, `classic` for
  `4:3`, `tall` for `3:4` - and in `ASPECT_RATIOS`' own order, so the two lists move together or
  not at all, and the refusal names the six that exist rather than the three that happened to.
  `docs/formats.md` states its formats table in that order with the shape each ratio stays in,
  `## Aspect ratios` says each of its six is also a delivery, and `README.md`'s `export` row names
  the six. `test/formats.test.js` holds the map's values against `ASPECT_RATIOS` itself, so a
  ratio added to one list and not the other fails the suite instead of producing a film nobody
  can request. Proved by `test/render.test.js`, which pins the six names and the refusal.

- **d4a9e84** · 2026-12-05 · Say what the machine lacks — `validate` could name the weights and
  the program a `local` run loads, and had no word for the renderer: the first person to learn
  that this machine cannot draw a film was the one running `preview`, with a plan, an asset per
  scene and a cut already made. `src/validate.js` now probes the program a render would start -
  the one `src/render.js` refuses by name, looked up by the walk
  `generation.local.runtime.command` already gets - and reports `renderer-missing` when it is
  not there. `validate` takes `--renderer`, so the flag that names another program reaches the
  check and the render both; and the probe is asked of every project rather than of the ones
  that name a local model, because a `mock` project renders like any other and the program is
  missing for both. Every finding this computer contributes says `scope: 'machine'`, which is
  what lets a caller reading `--json` print what its owner edits apart from what this machine
  installs. Proved by `test/validate.test.js`, which holds the finding against a PATH with no
  `ffmpeg` on it and its absence against a program that is a file, and leaves every other
  finding's wording where it was.

- **b5b2b69** · 2026-12-05 · Refuse a run over its budget — the total a run was priced at was
  printed and never acted on, so a queue nobody could afford still started. `generate --max-seconds
  <n>` states the budget as a whole number of seconds, and a fold over it stops the run with
  `BudgetError` before the first step. `src/generate.js` keeps the comparison in `priceRun`, which
  both `generateProject` and `runJob` price with, so the engine and the flag cannot answer one queue
  two ways; `runJob` asks it before the lock, the record and the log's `opened` line, which is what
  keeps a refused run from looking like one that started and stopped. The refusal is exit `2` and
  one sentence naming the total, the budget and the flag that raises it - `clipspindle: generate:
  26s to fill, over the budget of 5s - raise --max-seconds to 26 or more, or fill fewer scenes` -
  and `--json` carries the same fact as a `generate-budget-exceeded` finding, so a script reads two
  numbers rather than prose. A queue that states no cost is never refused, because a budget held
  against a `null` is not a budget met: `report.budget` and the cost line both say so (`no budget
  applied - no scene stated a cost`), where reading the absence as a zero would stop every run on a
  backend that declares nothing. `parseFlags` learns to read a hyphen in a flag name - matched as
  a person types it, read under its camel-case name - which no earlier flag needed. Proved by
  `test/generate.test.js` for the engine and `test/cli.test.js` for the exit code, the sentence and
  the untouched tree.

- **f0d4ce9** · 2026-12-05 · Ask before the queue — what a run costs was only ever visible after the
  fact: `estimate` had no caller anywhere in `src/`, so the first time a person learned what
  `generate` would take was when the assets were already on disk. `src/generate.js` now folds it
  before anything is queued (`costOf`): one `estimate` per scene, seconds summed because they are
  spent in turn, memory at its highest because it is held all at once, and `null` where a backend
  states nothing - `0` is this engine's spelling of "nothing declared", so printing it would be a
  measurement nobody made. The fold is `report.cost`, `onCost` is handed it the moment it lands,
  `src/jobs.js` forwards that callback, and `generate` prints the line above its summary while the
  run can still be called off, `--json` carrying the same numbers. A backend that cannot answer
  stops the run with no scene queued and no file written. Proved by `test/generate.test.js` and
  `test/jobs.test.js`; the printed line by `test/cli.test.js`.

- **cddc624** · 2026-12-05 · Restamp the entries the rebase moved — shipping the branch fetched
  `main` and rebased this one onto it, which rewrote every commit the entries named, so the hash
  column pointed at four subjects no file holds any more. The four hashes now name the commits
  their entries describe, `changelog.mjs --stamp` filled in the one that was still `pending`, and
  the merge the rebase brought with it is recorded below. No code moved: the entries say what they
  said, and the check that holds a hash to its subject is green again. Proved by
  `test/changelog.test.js`.

- **d72f82e** · 2026-12-05 · Document what a caption may say — the doc carried a kit's colours,
  logo, fonts and end card and reached captions only as the sidecar an export leaves behind, so a
  reader who wanted their narration at the top of the frame, in the kit's type, with a stroke
  behind it had nothing to read. `## Brands` gains `### The caption theme`: the five keys, the
  three places with the band each resolves to, the ranges `CAPTION_RANGES` holds, what a colour
  may name and what absence draws. A new `## Captions` beside `## Aspect ratios` states what a
  caption is, the shape-to-size rule with `CAPTION_MIN_CHARS` and `CAPTION_MAX_CHARS`, that a
  line is neither broken mid-word nor cropped, and the one script this build cannot serve - text
  that puts no spaces between its words is one line and `word-too-long` rather than a word split
  at a character. `### The caption file` says the sidecar rides beside a picture that carries the
  same lines, and `README.md` says a kit styles captions too. Proved by `test/formats.test.js`,
  which reads the worked example back and asserts it states every field `src/brand.js` accepts in
  the order the writer prints them, asserts the three places and the bands they resolve to are the
  ones `src/overlays.js` holds, and asserts the section states the floor, the ceiling and the
  whitespace limit the module implements.

- **0ec07d0** · 2026-12-05 · Draw the theme — `filterText` drew the cards and the end card and
  left every caption to the `.srt` sidecar, so the theme the previous step resolved had nothing
  to be drawn on. A cue is now a layer the graph draws, on the rule a card already keeps: the
  scene it captions draws it, in the rectangle `src/overlays.js` measured, so a line is up for
  exactly the seconds that scene is and a fade takes it up with the frame it sits on.
  `drawtexts` takes the theme and adds the three options a theme can: `borderw=` and
  `bordercolor=` for the stroke, in the width resolved from the line height, and `box=1` with
  `boxcolor=` and `boxborderw=` for the background. A caller with no theme - every card, and a
  kit that states no `captions` block - emits the option list this build has always emitted, so
  a project that never wrote a theme renders as it did. `src/overlays.js` derives the band and
  the line height from the theme's `position` and `scale` against the frame it is handed rather
  than reading the pixels a kit was resolved to, and `planRender` scales a cue's rectangle into
  the film's frame the way it scales a card's, so a preview draws the caption the delivery draws
  at its own size. `plan.captions` reports the theme beside its cues, and `src/export.js`'s
  caption file is now the sidecar beside the picture rather than the only place a caption lives.
  Proved by `test/render.test.js`, which draws a stated theme and counts a stroke, a box and a
  colour on every line, draws the same cut with no theme and asserts the lines carry none, and
  measures a preview against its delivery - and by the graph test, whose first scene now carries
  its caption before the fade takes the frame up.

- **5389cca** · 2026-12-05 · State a caption theme in the kit — `style.caption_theme` was a
  string `planOverlays` reported and nothing drew, so every caption landed on one band in one size
  with no colour, stroke or box around it. A kit now states a `captions` block: `position` - `top`,
  `center` or `bottom`, each a band `src/overlays.js` owns and each the same height, so a theme
  moves a caption without changing how much of it fits - `scale` on the line height the shape
  solved for, a `color` that names a role the kit's own `colors` block states, and `stroke` and
  `background` blocks whose width and margin are fractions of that line. `CAPTION_RANGES` is the
  range each number is held to, so a theme is a proportion of the picture rather than a pixel size
  that is wrong at another resolution. An unknown key, a place no caption sits in, a role the kit
  does not state and a number outside its range are `brand-caption-invalid`, naming the file and
  the field, and the rest of the theme is still drawn: a caption in half a theme beats a film that
  will not render. `applyBrand` returns the theme resolved against the frame it placed the card in
  - the band in that picture's pixels, the scaled line height, the colours as hex - and a kit that
  states no block resolves to the lower third, the shape's line height and the film's text role,
  which is the film a project that never wrote one plans today. `planOverlays` takes that theme and
  reports the resolved values in place of the label, wraps and places captions in the frame the
  theme makes, and leaves a card on the frame's own band, so a `top` theme moves the caption and
  not the card. `style.caption_theme` stays a setting `status` reports and nothing reads. Proved by
  `test/render.test.js`, which states a theme and asserts the pixels it resolves to, states four
  faults and asserts each is reported by field with the rest drawn, and measures one cut at
  `scale: 2` to show the scale is the size a caption wraps at rather than a size painted over it;
  by `test/overlays.test.js`, whose theme is now the resolved object rather than the project's
  label; and by `test/formats.test.js`, which holds `docs/formats.md` to `KIT_FIELDS` byte for
  byte, so the worked example states the block every kit of this build holds.

- **17494f8** · 2026-12-05 · Give a frame room for its shape — the characters a caption was wrapped
  to were a property of the box a project was written in rather than of the shape it is cut for, so
  the same `9:16` film planned 20 characters a line at `1080x1920` and 17 at `720x1280`, and the
  narrowest shape every template points at was the most cramped one. `overlayFrame` now fits
  `output.aspect_ratio` inside `output.resolution` the way `fitFrame` fits a film, and measures the
  picture a viewer sees - `docs/formats.md` already drew that line: the ratio is the shape, the
  resolution the frame it is drawn in - so a ratio answers the same budget at any resolution of that
  shape. The line height follows the shape: `CAPTION_LINE_HEIGHT` until that leaves a line fewer
  characters than a caption reads at, and then the height that reaches `CAPTION_MIN_CHARS` in the
  face that will draw it, so a portrait frame gets smaller type and a band that holds more lines
  rather than fewer. `CAPTION_MAX_CHARS` is stated beside them and moves nothing on purpose:
  a `16:9` frame plans the 54 characters and the five lines it planned before, because raising its
  type to reach 42 costs it two of them, and a caption that does not fit is a film that does not
  render. A project that states no ratio is measured in the box it states, which is what
  `src/render.js` hands a card, so a kit and the cut beside it keep agreeing about the size it
  draws in. Proved by `test/overlays.test.js`, which states all six ratios at `1080x1920` and
  `1920x1080` as the table they are and proves a full band of lines still stacks inside the band,
  and `test/render.test.js`, whose card rectangles and drawtext sizes are the picture's now rather
  than the box's.

- **45f9d7d** · 2026-12-05 · Measure a caption in its font — `overlayFrame` reads the file a kit
  names and sums the advance widths of the letters and the space, so the budget a caption is wrapped
  to is the type it is drawn in rather than one constant standing in for every glyph. A face whose
  average is narrower gets more characters a line, and one that cannot draw the sample measures
  nothing rather than a smaller number that looks measured. The frame reports the `advance` it used
  and whether it `measured` one, and a project whose kit names no file - or names one that is not
  there, or is not a font - keeps the estimate and says so. `fontkit` is the tree's first runtime
  dependency, admitted because ffmpeg draws type but reports no advance widths and a probe render
  would spend a second of encoding on a number a parser returns in a millisecond. `src/render.js`
  reads the kit before the overlays so the file whose budget wraps a caption is the file `drawtext`
  is handed, and `src/brand.js` measures its own frame the same way, so a card and the caption
  beside it cannot disagree. `README.md` states the dependency instead of claiming the tree has
  none, and `test/package.test.js` holds the front page and `package.json` to each other. Proved by
  `test/overlays.test.js`, which asserts the measured budget and the fitting lines against a face on
  the machine and the estimate on every machine, and `test/render.test.js`, which asserts that a
  film's cues are wrapped to the face its kit names.

- **bad988d** · 2026-12-04 · Merge pull request #5 from seven-lynx/feat/variation-mode — the merge
  that landed the last slice in `main`, which reached this branch with the rebase and is a commit
  the changelog counts. A merge is the one commit no turn can write into, because the forge makes it
  after the work is pushed, so its entry is written by the next commit that touches this file.
  Proved by `test/changelog.test.js`.

- **1c39126** · 2026-12-04 · Document what the film draws — `## Brands` now says what
  `preview` and `export` do with a kit: a drawn scene stands on `colors.background`, a card's
  words in `colors.text` and the type `fonts` names, and the `end_card` closes the film, with
  what a project that wrote no kit is drawn in instead; and it states the one block no renderer
  places yet, `logo`, because no section gives it a corner or a size. `### The end card` says
  the card is the film's last segment, that the plan, the `-t` and the record all count its
  `held_seconds`, which pair of colours wins, and that a card with no words or one that does
  not fit adds no seconds. `## Preview and render` names the cards and the end card among what
  the graph draws and says `-t` counts the card, and `## Exports` rows for `duration_seconds`
  and `scenes` say it too. `README.md`'s page paragraph says the film it writes is drawn with
  the kit. Proved by `test/formats.test.js` and `test/package.test.js`.

- **43ebbd9** · 2026-12-04 · End on the card — a kit that states an `end_card` closes on it:
  `planRender` pushes one more segment after the last scene, `held_seconds` long and drawn through
  the `drawtext` a card already uses, before anything reads the length, so `duration_seconds`, the
  `-t` `renderArgv` closes the output at and the delivery record's `duration_seconds` all count it
  rather than learning it afterwards. The card is joined by the same `cut` the loop makes between
  two scenes, so there is no second way to append a segment, and a fade would make it shorter than
  the seconds it is held. `END_CARD_SCENE` names the segment as `end-card`; `layerColor` draws its
  words in the `text_color` its own block states, else the kit's `text` role, else `DRAWN_TEXT`, and
  `renderArgv` paints it on the `background` its block states, else the kit's role. A kit with no
  card, a project with no kit and a card that states no words all end where the cut ends. Proved by
  `test/render.test.js`.

- **fa0bf73** · 2026-12-04 · Draw the cards' words — the words a `title_card` states reach the
  screen: `planRender` carries the `titles` `planOverlays` already returns, each placed rectangle
  scaled into the frame this film is drawn in, so a preview draws the card on the preview rather
  than below it, and `filterText` draws one `drawtext` per placed line inside it, one line height
  tall, in the kit's `text` colour or `DRAWN_TEXT` when it states none. `titleFont` takes
  `fontfile=` from the kit's first font that names a file, else `font=` from the first that names a
  family, and `escapeGraph` escapes a value for both levels a renderer reads a graph at: an
  apostrophe, a colon or a comma in a card is a parse error without it, which was asked of a
  renderer rather than guessed. A kit that names fonts and neither a file nor a family is
  `overlay-font-missing`, refused rather than drawn empty, and a card too long for the safe area
  is still reported and left undrawn. Proved by `test/render.test.js`.

- **fa8dc81** · 2026-12-04 · Wear the kit's colours — a drawn scene is no longer one constant:
  `brandColor` on `src/render.js` reads a role off `plan.brand.colors` and falls back when the kit
  states none, so `renderArgv` fills a card with the background the kit wrote and
  `DRAWN_BACKGROUND` is what a project without one is drawn on. One substitution for every
  painter, so the words a card carries in the next step read the text role the same way, and a kit
  that states no colour keeps the argv it always produced rather than a different one. Proved by
  `test/render.test.js`.

- **06b5e55** · 2026-12-04 · Carry the kit into the plan — `planRender` reads the kit a project
  keeps with the overlays it already reads: `applyBrand` for `DEFAULT_KIT` when `brands/` holds
  one and `null` when it holds none, guarded by `listBrandKits` so a project that never wrote a
  kit renders as it always did, applied to the frame the film is drawn in rather than to the
  project's resolution, so a preview places the card that fits it. A kit's findings join the
  plan's through the dedupe the overlays already use, and a kit that will not read is a
  `RenderError` in the kit's own sentence rather than a film drawn without it. Proved by
  `test/render.test.js`.

- **c841e9b** · 2026-12-03 · Add preview and export — `src/render.js` builds one ffmpeg argv
  from the rough cut (`planRender`, `filterText`, `renderArgv`), and `src/export.js` writes
  `edit/preview.mp4` at a 480-pixel long edge before `exports/<format>.mp4` with the settings that
  won in a sidecar beside it and an `.srt` for the captions (`previewProject`, `exportProject`,
  `srtText`, `softwareVersion`). The renderer is injected, so the suite never spawns ffmpeg.
  Proved by `test/render.test.js`. Engine only.

- **b74e8d3** · 2026-12-03 · Add narration, captions, title cards and branding —
  `src/overlays.js` places captions in a band from 0.62 to 0.9 of the frame, keeps a 6% safe
  margin (`overlayFrame`, `planOverlays`), and `wrapOverlayText` refuses text that cannot fit while
  naming the reason, `too-many-lines` or `word-too-long`. Proved by `test/overlays.test.js`.
  Engine only.

- **da06fce** · 2026-12-03 · Assemble a basic rough cut — `src/assemble.js`: `assembleProject`
  reads the storyboard and writes `edit/rough-cut.yaml`, scenes in storyboard order, a `cut`
  between them and a `fade` at the opening, with `title_card` and `placeholder` drawn rather than
  read from a file. Proved by `test/assemble.test.js`. Engine only.

### 2. First end-to-end workflow

- **e5b2e77** · 2026-12-03 · Save asset metadata and resume interrupted work — `src/jobs.js`
  keeps a job record at `jobs/<job>.json`: one step per scene in `pending`, `done` or `failed`,
  the seed `seedFor` derived, and the model and settings each output was made with. `nextSteps`
  skips what is already on disk, so `runJob` resumes rather than restarts. Proved by
  `test/jobs.test.js`. Engine only.

- **b74fe29** · 2026-12-03 · Generate or import scene assets — `src/generate.js` runs the scenes
  asked for through a backend (`generateProject`, `selectScenes`, `settingsFor`) and marks an
  output whose settings no longer match `stale`; `src/import.js` copies user media into
  `assets/source` and marks the scene ready (`importScene`). Proved by `test/generate.test.js`.
  Engine only.

- **ea0fccc** · 2026-12-03 · Add one local generation backend — `src/backends/local.js`:
  `createLocalBackend({ runtime, model, memory_mb })` runs an external command from `task.json`,
  reports progress and frees memory on unload. `src/backends/index.js` adds `BACKEND_METHODS` and
  `assertBackend`, so the mock and the local backend answer to one contract. Proved by
  `test/local-backend.test.js`. Engine only.

- **99ed360** · 2026-12-03 · Add a planner and an editable storyboard — `src/planner.js` splits
  `brief.md` into beats and drafts scene data (`planBrief`, `planProject`); `src/storyboard.js`
  edits one field at a time (`updateScene`, `writeStoryboard`, `readStoryboardTree`). `plan [dir]`
  refuses to replace a storyboard that is there without `--overwrite`. Proved by
  `test/planner.test.js`.

### 1. Project foundation

- **7fd199b** · 2026-12-03 · Keep the refusals inside the house line length — the mock backend's
  two refusal messages and one assertion are reworded and rewrapped to the 100-column habit, so a
  refusal reads as one sentence instead of a line to scroll. No behaviour changes. Proved by
  `test/mock-backend.test.js`. Engine only.

- **ec11cae** · 2026-12-03 · Add a mock generation backend — `src/backends/index.js` states the
  adapter contract (`BACKEND_METHODS`, `BackendError`, `CancelledError`, `assertBackend`);
  `src/backends/mock.js` writes a placeholder `.mp4` or `.png` into `assets/generated` and reports
  progress at 0, 0.5 and 1. Proved by `test/mock-backend.test.js`. Engine only.

- **fc53ae5** · 2026-12-03 · Add the status command — `src/status.js` resolves each setting
  across the four layers (`default`, `user`, `project`, `flag`) and reports which one won, then
  lists every scene with its asset `present`, `missing` or `outside` the project. `status [dir]`
  prints the text, `--json` prints the report itself. Proved by `test/status.test.js`.

- **c560f20** · 2026-12-03 · Add the validate command — `src/validate.js`: `validate(dir)`
  collects what stands between a project and a run in one pass, and `validate [dir]` exits 1 with
  that list rather than one fault per attempt. Proved by `test/validate.test.js`.

- **63f7cec** · 2026-12-03 · Add the init command — `src/init.js`: `initProject({ name, cwd,
  template })` writes `project.yaml`, `brief.md` and the media directories, blank or from a
  template, and refuses a directory that already holds files. `package.json` gains the
  `clipspindle` bin entry. Proved by `test/init.test.js`.

- **bde86fe** · 2026-12-03 · Load a project directory and report what is wrong with it —
  `src/project.js`: `readProject` reads the three files, `validateProject` returns faults instead
  of throwing, and `ASPECT_RATIOS` names the ratios a project may ask for. Proved by
  `test/project.test.js`.

- **9ed5bda** · 2026-12-03 · Read and write the YAML subset the formats use — `src/yaml.js`
  gives `parse`, `stringify`, `toValue` and `fromValue`, with `YamlError` for what the subset
  refuses. Comments and blank lines survive a round trip, and a file written on Windows keeps one
  line ending. Proved by `test/yaml.test.js`.

- **3a50b66** · 2026-12-03 · Define the project, storyboard and rough-cut formats —
  `docs/formats.md` documents the three files, the visual types and the asset states, and
  `src/formats.js` is the one place they are data (`SCHEMA_VERSION`, `VISUAL_TYPES`,
  `ASSET_STATES`). Proved by `test/formats.test.js`.

### Baseline

- **3cdf3a0** · 2026-12-03 · Adopt ClipSpindle from the project plan — `README.md` says what the
  product is, `package.json` makes it an ESM Node 22 package whose whole test script is
  `node --test`, `.gitignore` keeps `node_modules/` out, and `test/package.test.js` is the gate
  that keeps `npm test` meaningful before `src/` exists. Proved by `test/package.test.js`.

# Changelog

Every commit lands here, in the same commit, newest first within its group: what changed, what
proves it, and the commit it landed as. A commit that adds a module the command line does not
dispatch yet says "Engine only" rather than implying a command that does not exist.

The hash column reads `pending` until the commit exists, because a hash cannot be written before
there is one. One entry waits at a time, at the top of its group. The next commit that touches this
file fills it in, and a filled-in hash has to name a commit whose subject says what its entry says -
that agreement is what keeps this history honest rather than merely tidy.

The first release is tagged: `0.1.0` is the heading below, with the date it was cut; a later
release opens an `Unreleased` heading above it the same way.
