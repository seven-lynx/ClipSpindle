# ClipSpindle

The product brief. One page. The execution plan - the order, the rulings and the segment pages - is
kept in the maintainer's local show (`plan:` in `show.yml`); this is what a stranger reads first.

User: a solo maker who ships the same kind of short video again and again - a product ad, a feature
guide, a repository tour - and does not want to drive a film editor for it. The narrowest real case
is the nine-repository batch: one person cutting a short film about each of their projects, every
week, from a brief they wrote in prose.

Problem: the same complaint every week - "the video is a directory of files I never learned, and the
one I want to change is buried in it". The second video of a series means rebuilding the first by
hand, and every model that produced a frame is a choice nobody can audit afterwards.
Outcome test: this person opens the same project next week, changes one scene, and exports again
without touching a timeline. If they would still rather rebuild it in an editor, the tool did not
earn its place.
Appetite: proposed, owner to confirm - six weeks of turns for the loop below, from the first
commit. The owner's recorded position is that time is not a factor (plan section 33); the proposal
is that the scope moves, and six weeks is the ceiling at which a slice that is not shrinking gets
cut rather than carried.

## Non-goals

- Generating a polished long-form video from one prompt with no review - a first pass nobody
  looked at is the failure this tool is built to prevent, so the review step is the product.
- Replacing a professional video editor - the cut is a list of scenes and times in text; a person
  who needs a keyframe curve already has the program for it.
- Publishing to social platforms - the pack a project leaves is copy and a folder a person uploads;
  the tool makes no network call, and that is also why it needs no privacy policy (R7).
- Every model, media format and workflow on day one - each is a seam with a cost, and the seams
  that exist are the ones a shipped video needed.
- Changing a person's settings to fit the hardware - a setting that wins silently is a frame
  nobody can explain later; `status` names the layer that won instead.
- A self-updater - a clone is the install, so there is nothing to update behind the person's back.

## Data

The contract is `docs/formats.md`; this names the entities and the policy, not the fields.

| Entity | Where | Owner (who writes) | Retention and deletion |
|---|---|---|---|
| Project | `project.yaml`, `brief.md` | a person; `init`/`plan` on first write | until the directory is deleted |
| Storyboard | `storyboard.yaml` | `plan`, or a person in a text editor | rewritten in place; every edit moves `revision` |
| Asset | `assets/{source,generated,audio,graphics}/` | a person (source) or a job (generated) | kept; a deleted one is named by `validate` |
| Cut, variant | `edit/rough-cut.yaml`, `edit/variants.yaml` | `assemble`, `timeline`, `variant` | one cut per project, revisioned; nothing prunes variants |
| Brand kit | `brands/<name>.yaml` | `brand --write` | one per file |
| Review | `reviews/<revision>.yaml` | `review` | one per cut revision; nothing prunes it |
| Delivery | `exports/` | `export`, `preview` | until a person deletes it; a re-run overwrites its own name |
| Job record and log | `jobs/`, `logs/` | a run | kept; the diagnosis of a failure is here after it |

Nothing leaves the machine. Media is never serialized into a structured file: every reference is a
project-relative path.

## Interfaces

Two callers over one engine: `bin/clipspindle.js` and the page `gui/server.js`, which binds loopback and checks `Host` and `Origin`. The engine takes no `process.argv`.

req-1: A verb MUST answer exit 0 done, 1 refused, 2 usage, 3 held by another job, and MUST print a refusal a person can act on - the file, the field, or the setting to change.
req-2: Every verb that takes `[dir]` MUST read the project in the working directory when it is left out, and MUST refuse a directory that is not a project rather than guess.
req-3: No command MUST open a network connection, and no backend MUST be named outside `src/backends/`.
req-4: A write to a project file MUST leave the file as its reader found it when the write cannot finish.

## Risks

| Assumption | Impact if wrong | Cheapest test | Timebox | Status |
|---|---|---|---|---|
| A local model can draw a usable 480p scene on a mid-range machine | the local backend is a demo, and the tool is a mock with a renderer | one representative hard scene, generated and looked at | 2 days | open |
| A driver program the owner supplies is enough to reach any model | every backend is bespoke work, not an adapter | one second driver against `src/backends/` | 3 days | open |
| Font measurement holds on a machine with no system font | captions wrap differently than previewed | run the caption budget on a bare machine | 1 day | open |
| The static suite is what a clone can run | the gate skips work and a defect ships green | `npm test` in a fresh clone, and CI on the merge commit | 1 day | measured | 

## Done

A release is done when every row of section 15 of the local plan has a dated run of its command,
and these hold for every story: `npm test` green in a fresh clone and on both CI runners; the
gate's three checks (`guard`, `changelog`, `test`) green on the machine that writes; a behaviour
change landed with the test that fails without it; and `docs/formats.md` agreeing with what the
tree writes.

## Verification

| Requirement | Test or command | Environment | Evidence |
|---|---|---|---|
| req-1 | `test/package.test.js` (exit codes), and the refusal tests in `test/validate.test.js` | any machine, Node 22 | `npm test`, CI both runners |
| req-2 | `test/cli.test.js`, `test/validate.test.js` | any machine | `npm test` |
| req-3 | `test/backends.test.js`, `test/citations.test.js` | any machine | `npm test` |
| req-4 | `test/storyboard.test.js`, `test/timeline.test.js` | any machine | `npm test` |

What a green run does not prove is listed in `README.md` under "Test".

## First slice

`init` from the product-ad template, `assemble`, `preview`, `export` - one project from a brief to
a delivery, every layer touched, on segment 03 (`Segment 03: Assembly and export`). It is done.

## Roadmap

The remaining release-readiness rows, one bullet each. A row this tree cannot pay says so.

- RR-01: the last dated acceptance run at a release commit is the owner's to make - the table and
  its commands are in the local plan, section 15, dated 2026-12-31.
- RR-02: kept - the local plan, section 19, is reconciled with the show as of 2026-12-31; this page
  is where the order carries what is still owed.
- RR-08: a CI step for the two local checks, in the mode that says what a clone cannot do.
- RR-10: rollback written - `git pull && npm ci` up, `git checkout v0.1.0 && npm ci` back, and what
  an older binary does with a newer `schema_version`.
- RR-17: the release says it ships source and nothing is signed.
- RR-21: release notes that read as a reader's - "Added since the tag" gone, the loudness claim
  matching what the template's export prints.
- RR-24: the icon set states its one surface, or a 32/192/256 PNG set is added.
- RR-26: `desktop.png` 1440x900 and `mobile.png` 390x844 from the real page, with the art checker
  failing when the UI exists and they are absent.
- RR-28: the About carries the description and a homepage - owner only, a public change.
- RR-29: a demo film linked from the README and the release page.
- RR-30: what is attached stated on the release page, or a zip with a SHA-256 - owner only.
- RR-33: audience, channel, date, assets, success measure, first-week support - owner only.
- Not applicable: RR-11 (no installer, so no silent-install flags), RR-16 (nothing leaves the
  machine), RR-31 (no updater, by the non-goal above).
