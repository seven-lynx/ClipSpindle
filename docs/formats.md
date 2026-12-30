# Project formats

A ClipSpindle project is a directory: three text files, and the media they name. The text is the
project - it is what gets edited, diffed, reviewed and resumed from - and a rendered video is one
output of it. A run writes two things beside them, and neither is a project file: a record of what
it filled, under `jobs/`, and a log of what it said, under `logs/`. The three files are the ones a
person edits; the rest is what the tool leaves.

All three are read by one reader, and it accepts a subset of YAML rather than the language (see The
YAML subset): a construct outside that subset is refused with the line that carried it, never
guessed at and never quietly rewritten.

```text
spring-launch/
  project.yaml
  brief.md
  storyboard.yaml
  assets/
    source/
    generated/
    audio/
    graphics/
  edit/
    rough-cut.yaml
  exports/
  jobs/
  logs/
```

Media lives under `assets/`, and a project file reaches it by project-relative path. No structured
file carries image, video or audio bytes: the tree stays readable and diffable, an asset can be
replaced without rewriting the scene that uses it, and a project survives being moved.

`exports/`, `jobs/` and `logs/` are written by the step that fills them: a render puts its file in
`exports/`, a run keeps its record and the profile's lock in `jobs/`, and its log in `logs/`. None of
them is part of the format, and a project that has never rendered, generated or logged is still a
project - so nothing there has to exist, and nothing there is promised to a second tool.

Schema version: `2`

That number is the version of the format, and every file a writer here stamps carries it. A reader
compares it: a file stating a version above `2` is refused by name, both numbers in the sentence,
because a project from a newer ClipSpindle holds fields this build has never seen and rewriting it
from this build's understanding would drop them. A version below `2` is read and filled forward, which
is sound only while the filling is additive - with one exception, and it is a unit rather than a field:
a cut at `1` stated its starts in seconds and left every length to the storyboard, so it is converted
to frames on the way in, and the section on `edit/rough-cut.yaml` states that in full. A file stating
no `schema_version` at all is a file a person typed, and it is read as version `2`: every writer stamps
one, so absence means hand-written rather than newer.

## The write

The tool never writes a project file in place. A write leaves the file before it or the file after
it and never the half between, because the process writing one can be killed in the middle of it -
by a full disk, a closed lid, or a job that had to be stopped - and a half-written
`edit/rough-cut.yaml` is a YAML error where a film used to be. A command that meets one cannot tell
a broken tool from a project that is gone.

The text goes whole to `${name}.tmp`, in the target's own directory, so the two sit on one
filesystem and the move that publishes it is a rename rather than a copy. It is flushed before that
rename, because a rename can land a name ahead of the bytes it is meant to name - the same torn
document arriving a moment later. The rename is the publishing step, and every path that does not
reach it removes the temporary it made.

The file lands with the mode a plain write leaves - `0o666`, less the umask of the machine that
writes it - because this promise is about when the bytes arrive rather than about who may read them:
`exports/<format>.srt` is written this way too, and a player, an upload form and a translator read
it, none of which is the process that wrote it. A rewrite lands with that mode rather than the one
the earlier file carried, because the rename publishes the temporary and not the name it replaced.

Two consequences are the format's rather than one module's:

- An interrupted write leaves the previous file byte for byte, and no `${name}.tmp` beside it.
- A path whose directory is not there fails with the `ENOENT` a plain write fails with. No directory
  is made, because a writer that invents the tree around a file hides the typo that put the file
  there.

`logs/<job>.log` is the one file this does not describe, and the difference belongs to the format
rather than to the writer: a log is a sequence of entries rather than a document, so a torn last
line is a line that did not finish, and a run that resumes writes after the run before it. The
section on logs states what a reader does with that.

The temporary and the rename are the promise; `writeText` in `src/project.js` is what keeps it, and
this section leaves the implementation to that module. It holds for every file here - the three a
person writes, the alternates and the kit beside them, the record and the lock a run leaves, and the
record and the `.srt` a delivery writes - because each is a document its reader takes whole.

## The brief

`brief.md` is the first file a person writes and the only one a later command drafts from: `plan`
turns it into a storyboard, and nothing is generated on the way. `init` writes the skeleton, and the
shape is the same whichever template seeded it, so filling one in never means learning a second shape.

| Part | What it holds |
|---|---|
| `# <title>` | The video's name, as a person reads it in a listing. |
| `## What this is` | The prose the planner reads: one sentence per scene, in order. |
| `## Audience` | Who it is for, and what they already know. Context, and it becomes no scene. |
| `## Constraints` | What it has to include or avoid: length, brand, legal, footage that does not exist yet. Context, and it becomes no scene. |

### What the planner reads

`## What this is` is the one section that becomes scenes: one sentence of it is one scene, in the order
it is written, so a paragraph of four sentences is four scenes and revising a scene is revising a
sentence rather than a wall of narration. The other two sections are context a person wrote.

Time is shared out from the project's `target_duration_seconds`: divided between the beats in
proportion to their length, every scene getting at least a second, and the shares adding up to the
target exactly rather than drifting past it.

### What it refuses

`plan` refuses three briefs rather than drafting something that looks like a plan: a brief still
holding the skeleton `init` wrote, a brief with no `## What this is` section, and a brief whose beats
are more than the target can hold at a second each. Each refusal names the change that would fix it,
and `plan --overwrite` is the route back to a brief and a fresh draft.

## The script

A film whose words already exist as text - a changelog, a release note, a README section - does not
need a brief that says the same thing a second time. `plan <dir> --script <file.md>` reads a markdown
script instead of the brief, and writes the same `storyboard.yaml` through the same writer, so a
project planned either way is the same project afterwards.

A script states its own structure: `#` names the film, `##` opens a scene, and the lines under that
heading are its fields, written `- key: value`. A scene is where its heading is, so the file's order
is the cut's order and nothing sorts by title; the heading is the scene's `purpose`, the author's own
word for what it is there to do. A line that runs on under a value belongs to it, so a sentence a
person wrapped in the editor is one narration rather than the first half of one.

| Key | What it becomes |
|---|---|
| `duration` | `duration_seconds`, a positive number of seconds, at most `300` - five minutes, which is a clip rather than a stream. A scene that states none takes `4` - the shortest scene either template writes - and `plan` names every scene it filled that way. |
| `visual` | `visual.prompt` on a `generated_video` in `planned`, with the project's `style.visual_direction` after it: the sentence a backend is asked for. A scene that states none is a `placeholder`, which draws its on-screen text and asks for no picture. |
| `narration` | `narration`, and the `on_screen_text` cut from it the way a brief's beats are. |
| `move` | `visual.shot.camera`, a name from `SHOT_CAMERAS` under Camera moves. A move outside that closed list is refused with its line number before a file is written, because a driver phrases the moves it knows and a shot with a camera nobody asked for is a shot nobody wrote. |
| `join` | `transition_in`, a name from `TRANSITIONS` under Transition types. A join outside that list is refused with its line number before a file is written, because the renderer has no way to draw it. |
| `cue` | `cue`, the scene's sound cue as a project-relative file: the cue the cut places on the join that opens the scene. |

```markdown
# Spring feature launch

## The hook

- duration: 4
- narration: Meet a clearer way to organize your work.
- visual: A bright, uncluttered workspace, slow push in.

## Try it today

- narration: Try it today.
```

`Try it today` states neither a duration nor a picture, so it takes the default length and becomes a
scene the tool draws rather than asks a backend for. A key outside the six is refused rather than
dropped - a dropped `naration` is a film with a silent scene and nothing to point at - and the
refusal names the scene, the line and the key, before a file is written.

A file with no `##` heading at all is refused rather than read as a film of no scenes, and the
sentence says how many lines it read, so an empty file and one whose headings are a level short are
told apart. A scene that states neither `narration` nor `visual` is refused naming its heading and
the line it began on: a scene with nothing to say and nothing to show is a gap the cut would fill
with silence. A `duration` the row above cannot hold - zero, a negative number, a word, a length past
the bound it states - is refused the same way, naming the scene, the line and the value it read.

Nothing is generated on the way in: no clock, no hash and no model is in the path, so the same script
read twice is the same storyboard. The one line a write moves is `revision`, which counts the writings
of the file rather than the scenes in it. The storyboard records the file it was read from under
`source` - the path `--script` named, and `script` as the kind - so a second plan can tell a re-read
of this master from a different one, and `status` says which of the two inputs the scenes in front of
a person came from.

## project.yaml

Project-wide settings: what the project is, how it should look, and what a job may spend. Every
scene and every command inherits these; a command-line flag wins for the one run, and the value that
won is printed rather than assumed. The same precedence reaches one layer down: an option a caller
passes to a run wins over the field here, whole rather than field by field.

```yaml
schema_version: 2
title: "Spring feature launch"
template: "product-ad"
language: "en"
target_duration_seconds: 30

output:
  aspect_ratio: "9:16"
  resolution: "720x1280"
  fps: 24
  subtitles: true

style:
  visual_direction: "bright, clear, product-focused"
  caption_theme: "brand-default"
  brand_assets: "assets/graphics/brand/"

generation:
  profile: "quality"
  video_backend: "local"
  local:
    model:
      name: "wan-2.1-1.3b"
      file: "assets/models/wan2.1-1.3b.safetensors"
    runtime:
      command: "python"
      args:
        - "scripts/generate.py"
  max_parallel_jobs: 1
  unload_model_after_job: true

review:
  require_approval_before_final_export: true
```

`generation.local` is the pair a `local` run needs, stated once: `model.name` is the name an asset's
record carries, `model.file` is the weights as a project path, `runtime.command` is the program that
runs them - a name on `PATH`, or a path - and `runtime.args` the words it is handed, in that order.
The first three are settings a layer may decide, so `status` reports them with the layer that won;
`args` is a block sequence, because a flow list is outside the subset, and it is read as written. A
project that names `mock` states none of it.

`generation.reference` is the picture every generated shot answers to: a project-relative image -
the robot that has to stay the robot from shot two to shot nine - carried into every task by the
rule the Backends section states. A shot that names its own `visual.shot.reference` outranks it,
which is the
one file setting a scene beats the same way everywhere else does. It is media like every other path
here: a stated reference that is not a file is the same `asset-missing` finding a source clip gets,
and `validate` also reads the records back - a clip whose record names a reference the project no
longer holds is a finding beside the rest, because a shot that drifted is one made against nothing.

`review.require_approval_before_final_export` is the one setting in this file about a person rather
than a program: the Exports section below states what it refuses to deliver, and what it deliberately
does not.

## Templates

`init --template <name>` starts a project from one of these rather than from nothing. A template is
an opinion about the settings and about the scenes: `project.yaml` carries its length, look and
output shape, and `storyboard.yaml` is written already, with the scenes in the order the video tells
them. The list is closed - a name outside it is refused with the names there are - and it holds four.

- `product-ad` - a short advertisement: thirty seconds, vertical by default, and twelve shots from
  the hook through the promise, the features that keep it, the proof, and the call to action.
- `feature-guide` - a walk through one feature: a minute, sixteen by nine, and fourteen shots from
  who the guide is for through the outcome, two steps in the interface, and where to read more.
- `repo-tour` - a tour of a repository: forty-five seconds, sixteen by nine, and what it is, the demo,
  how to run it, and who it is for.
- `repo-short` - the same repository at the length a post allows: eighteen seconds, vertical by
  default, and what it is and where to read more.

Every scene a template writes is a `placeholder` in `planned` (see Visual types and Asset states), so
a project made from one validates and assembles before a model has been asked for anything. Its
words are marked `TODO:`: what a scene says, what it puts on screen and what it is for are the
template's opinion about the shape of the video, not its content, and replacing them is the first
edit a person makes.

Because a template fills the brief, there is nothing for `plan` to draft. `plan` refuses a
storyboard that is already there, and `plan --overwrite` is the route back to a brief and a draft
made from it.

## storyboard.yaml

The scenes, in the order they should play. Each scene carries a stable `id` - numbers move when a
scene is reordered, ids do not - the words that are said and shown, how long it lasts, and exactly
one `visual`.

A scene is a unit of work on its own: regenerating one does not touch its neighbours, and a scene
can be replaced without rebuilding the project.

A scene may name a lower third the kit states in `lower_third`: the key under the kit's
`lower_third` block whose name and title are drawn for its first three seconds.

```yaml
schema_version: 2
revision: 2
title: "Spring feature launch"
source:
  file: brief.md
  kind: brief
scenes:
  - id: scene-01
    duration_seconds: 5
    purpose: "Opening hook"
    narration: "Meet a clearer way to organize your work."
    on_screen_text: "A clearer way to work"
    visual:
      type: generated_video
      prompt: "A bright, uncluttered workspace, slow push in"
      status: planned
  - id: scene-02
    duration_seconds: 7
    purpose: "Show the feature"
    narration: "Find the details you need, right when you need them."
    visual:
      type: screen_recording
      source: "assets/source/feature-demo.mp4"
      status: ready
  - id: scene-03
    duration_seconds: 4
    purpose: "Call to action"
    on_screen_text: "Try it today"
    visual:
      type: placeholder
      status: planned
```

`revision` is the writing of the file rather than of a scene: the tool stamps one more of it each
time it rewrites the storyboard, and a caller that read the file states the number back when it
writes. A write naming a revision the file has moved past is refused - both numbers and the count of
scenes the file holds now in the sentence - so an edit made from a stale reading is a message rather
than a scene quietly restored. A file stating no `revision` is one written before the key existed: it
reads as it stands, and the first write the tool makes adds the number.

`source` is what planned the file. `file` is the name the run read - `brief.md` for a brief, the
`--script` path as it was typed - and `kind` is `brief` or `script`. One project has one master, so a
`plan` over a storyboard planned from a different file is refused in a sentence naming both files and
the `--overwrite` that replaces it: a brief overwriting a script's scenes, or the reverse, is a
decision rather than a re-read, and neither file would say a word about it otherwise. `status` prints
the pair on the project's own line, so the report says which of the two inputs the scenes in front of
it came from. A storyboard stating no `source` is one written before the key existed: it reads as the
brief's, which was the only input the planner had then, and it is refused no differently from any
storyboard in the way - the absence is never the reason.

`ready` is the one state in a scene that is a person's word rather than a program's, so it carries the
two numbers that make the word checkable: `visual.approval.digest` is the `sha256` of the file the
scene names, written `sha256:<hex>`, and `visual.approval.bytes` is how many bytes that file had when
the approval was recorded. Every write that sets a scene `ready` records them - a `generate` run, an
import, and `approve [dir] <scene>`, which is the verb a person runs once they have watched the cut -
so approving takes no second step.

A file whose digest or size no longer matches is not the file that was approved, and the scene reads
`stale`: the asset is there, the approval is of something else, and a re-render, a replaced take or a
file copied over the old one is visible in the storyboard rather than hidden behind a word. A file
that is gone is not approved either. A `ready` line carrying no approval at all reads `needs_review`,
because a value a person typed is not a fact about bytes; the next write that sets the scene `ready`
records the two numbers, and until then a reader is told nobody has said they looked.

### A clip's window

A scene whose visual is a moving clip may state `visual.clip` to choose the window it cuts from and
how it fills a beat longer than the clip:

```text
    visual:
      type: generated_video
      source: "assets/generated/scene-01.mp4"
      status: ready
      clip:
        in_point_seconds: 1.5
        slow_down: 0.5
        hold: true
```

| Key | What it states |
|---|---|
| `in_point_seconds` | Where playback starts in the clip, in seconds from the first frame. Default `0`: the clip plays from its beginning. |
| `slow_down` | The playback rate, a positive number. `1` plays at normal speed, `0.5` plays at half speed (twice as long), and the default is `1`. |
| `hold` | Whether a clip shorter than the scene holds its last frame (`tpad` cloning the stop frame) rather than ending before the scene does. Default `true`. |

The window belongs to the scene rather than to the file: two scenes naming one clip may cut two
different in-points and slow-downs from it, and the render graph states each window with its own
`trim` and `setpts` filters. `hold` is always applied for a moving clip so a short clip fills its
scene rather than ending the join early; the `trim=duration` that closes the chain keeps the scene
at exactly the length the cut placed.

### Credit and license

A scene whose visual names a file may state `visual.author` and `visual.license`: free-text fields
naming the author the file's terms ask to be credited to and the license it is used under. Both are
optional and absent by default; a scene that states neither says only where the file came from,
and the pack invents no name or terms for somebody else's work. The pack's **credits** block prints
each field beside the file, its type and the scene that names it.

## edit/rough-cut.yaml

The edit decisions, kept apart from the storyboard so that revising one does not mean revising the
other: order and start frames, transitions, where audio goes, and whether captions are burned in. A
rough cut refers to scenes by id and never restates their content.

```yaml
schema_version: 2
revision: 3
fps: 24
storyboard: "storyboard.yaml"
scenes:
  - id: scene-01
    start_frame: 0
    frames: 120
    transition_in: "fade"
  - id: scene-02
    start_frame: 120
    frames: 168
    transition_in: "cut"
  - id: scene-03
    start_frame: 288
    frames: 96
    transition_in: "cut"
audio:
  narration: "assets/audio/narration.wav"
  music: "assets/audio/bed-music.wav"
  music_gain_db: -18
captions:
  enabled: true
  language: "en"
```

### The sound

`audio.narration` and `audio.music` name two project-relative files: the voice under the film and the
bed beneath it. With both present, the bed ducks under the narration through `sidechaincompress` keyed
on the voice, so it steps back under every sentence and comes up in the gaps. The compressor's
threshold is `0.05`, its ratio is `8`, and its release is `250` ms; the bed plays at
`music_gain_db` when the cut states one, and at `-12` dB otherwise. A gain a person states still wins
over that default. With no music the mix is the narration chain alone, and with no narration the bed
is not ducked: both render as they did before the ducker existed.

### Sound cues

`sfx` is a list of short sounds placed over the mix. Each cue states one placement, a project-relative
`file`, and a `gain_db` level (zero when the cue states none):

- `time_seconds` places the cue at a second on the film, rounded once to the nearest frame at the
  cut's `fps`;
- `join` places the cue at the join that opens the scene it names - the first frame of that scene,
  or the frame where its transition starts - with the first scene opening at frame zero.

A cue whose `file` is not a file is an `asset-missing` finding naming the cue's index, and it is left
out of the mix. The graph delays each cue to its frame before mixing it over the narration and bed, so
a cue at a join starts on that join rather than near it. A cut with no `sfx` list renders the mix it
always did.

### The unit

A cut is placed on a grid, not on a clock. `fps` is the rate the film is drawn at, and every scene
states a whole `start_frame` and a whole `frames` counted at that rate - so scene *n* starts at the sum
of the frames before it, the sum is an integer, and no join rounds. The seconds above are read off the
schedule: scene three starts on frame 288, which is 12 seconds at 24.

`frames` is the scene's length as the film draws it, which is the storyboard's `duration_seconds` at
this rate, rounded once when `assemble` writes it. A storyboard length that is not a whole frame
therefore costs at most half a frame, once, rather than a sliver at every join after it. A scene that
should last longer is a storyboard edit and an `assemble`: the cut is the film's schedule, and a
retime here - a new `start_frame` - moves a scene rather than lengthening it.

A length no frame sits on is `duration-off-grid`, and `validate` is where it is said: the finding names
the scene, the seconds the storyboard asks for and the frames the cut will hold, so a storyboard that
says one length and a cut that draws another is a line a person reads before a render rather than a
difference they discover after one. It is a fact about the project rather than a fault in it - rounding
is what a grid does - so a length can stay as it is, knowing what it becomes.

`fps` is stated here as well as in `project.yaml` because two rates are two grids. A cut read by a
project that draws at another rate is refused rather than re-timed by the difference, with both
numbers in the sentence, and `assemble` writes the cut again at the rate the project states.

### A cut written before the grid

A cut at schema version `1` stated `start_seconds` and no length of its own, because a scene's length
was the storyboard's to say. It is read, not refused: `readProject` converts it once, in one stated
function, at the rate `project.yaml` states - each start multiplied by that rate and rounded once, and
each scene's `frames` taken from the storyboard the file names. Every reader sees the grid, so a page
and a `preview` cannot disagree about which one the film is on, and the next write stamps version `2`
and stores frames. Because a version 1 cut carries no length, its scenes take the storyboard's current
one on every read until it is written again.

### The revision

`revision` is what makes two writers on one cut a message rather than a lost drag. `timeline --scenes`
and the page's save both state the revision they read, every write of the cut stamps one more of it,
and a write naming a revision the file has moved past - or naming none once the file states one - is
refused, with both numbers and the count of entries the cut holds now. `timeline --revision` is that
number for a script. `assemble` writes no revision at all: a cut rebuilt from the assets is a film no
reader has held, so a page that held the old one is refused and reads the cut again rather than
sending the same list at it.

## Variants

`edit/variants.yaml` holds alternate hooks, calls to action and individual scenes, recorded against
the project they belong to rather than made by copying it. The file sits beside the cut because both
are edit decisions about a storyboard that stays as its author left it: one project holds every
alternate it has, so a third hook is one more entry rather than a third directory to keep in step.

`variant [dir]` reads it, `variant --name` applies one and `variant --record` adds one. A project
that has written none has no variants - not an empty file, and not a fault - so `variant` says the
project holds none and exits 0.

A variant is derived: `variant --name` hands back the project's own scenes, in the project's order,
with the project's ids and lengths, and only the fields the variant names are different. Nothing is
written, which is what "without duplicating the project" means - a variant costs an entry, not a
second copy of the brief, the storyboard and the cut, and the copy that drifts.

The file's one root key is `variants`; under it is one name per alternate, in the order the file
writes them. A name is one word - `alt-hook`, `short-cta` - and each variant is a block of targets.

### The targets

A target is one of the two roles below, or the id of a scene the storyboard holds. The roles come
first because a role is what a person means when they say which beat they want to try another way:

| Target | Which scene it names |
|---|---|
| `hook` | The first scene of the storyboard. |
| `call-to-action` | The last scene, by the same rule from the other end. |

A role survives a scene being inserted and an id survives a scene being moved, so which one a
variant names is a statement about the edit: `scene-02` says this scene, `hook` says whatever opens
the film.

### The fields

A target names the fields it changes, at least one, and each is a field an edit may change - the
list is `EDITABLE_SCENE_FIELDS` in `src/storyboard.js`, imported rather than stated a second time,
so a variant changes exactly what `updateScene` changes and a field outside the list is refused:

| Field | What a variant may change |
|---|---|
| `duration_seconds` | How long the scene lasts, in seconds. |
| `purpose` | What the scene is for. |
| `narration` | The words that are said. |
| `on_screen_text` | The words that are shown. |
| `lower_third` | The lower third this scene names from the kit. |
| `visual.type` | Which of the visual types the scene is. |
| `visual.prompt` | What a model is asked for. |
| `visual.source` | The footage the scene points at, by project-relative path. |
| `visual.author` | The author the pack's credits name for the file the scene uses. |
| `visual.license` | The license the pack's credits name for the file the scene uses. |
| `visual.status` | What stands between the scene and a usable asset. |

`id` is not on the list and no variant may change it: a scene's id is what the rough cut, a job
and a log line refer to, so renaming it here would break references the variant cannot see.

A dotted field is one key with a dot in it, because a target's block is flat. The writer quotes a
key that is not a bare word, so a prompt is written `"visual.prompt": "A slower push in"`.

### A target the storyboard does not hold

A target the storyboard no longer holds is reported rather than refused: `variant-target-missing`
names the variant, the target and the ids the storyboard does hold, and the variant's other targets
still apply. `variant --name` exits 1 so a script sees the report: a project that still reads is
worth reporting on - the cut that lost a scene is the one that needs the report, not one the tool
will not open.

### The file

```yaml
variants:
  alt-hook:
    hook:
      narration: "Meet a calmer inbox."
    scene-02:
      duration_seconds: 9
  short-cta:
    call-to-action:
      on_screen_text: "Start free tomorrow."
```

Two alternates, the first naming two targets and the second one. A scene a variant does not name is
the scene the project wrote, so applying `alt-hook` above changes what `scene-01` says and how long
`scene-02` runs, and leaves everything else where the storyboard put it.

## Brands

`brands/<name>.yaml` is a kit: the colours, the logo, the fonts, the end card and the caption theme a
project draws in, named once as a file. `BRAND_DIRECTORY` and `KIT_EXTENSION` in `src/brand.js` are that
path - the directory and the form - and a name is one word, as a variant's is, so a third kit is one more
file rather than a setting edited in place.

`brand [dir]` reads the kits a project holds, `brand --name` applies one to the frame in memory, and
`brand --write <name> --file <kit.yaml>` writes one from a tree a person edited elsewhere. A kit draws
by name, so one name is one brand at every frame: an export format that carried its own copy of the
colours would be a second opinion about one brand, and after one edit the two would disagree. A project
that has written no kit has none - not an empty directory, and not a fault - so `brand` says so and
exits 0, and `DEFAULT_KIT` is the name a caller who names none gets.

`preview` and `export` draw that frame rather than a brand of their own: a drawn scene stands on
`colors.background`, the kit's `logo` is overlaid on every frame in the corner, size and opacity it
names, a card's words are drawn in `colors.text` and in the type `fonts` names, the `captions` theme
draws the narration in the band it names, and the `end_card` closes the film. A project that wrote no
kit renders as this build always has - a black drawn scene, white type, the lower third for a caption
and no card - so a kit changes a value in one place and never the shape of the film. The `look` block
states the style every shot inherits and the prose every prompt carries, and the `motion` block
supplies the film's default move, default join and grade, drawn across every frame by the shared
grade chain stated under The look.

The blocks are `colors`, `logo`, `fonts`, `end_card`, `captions`, `look`, `motion` and `lower_third`,
in that order: `KIT_FIELDS` in `src/brand.js`, which is the order the writer prints them, with a block
this build does not know following rather than dropped. A kit that states only some of them sets only
those - nothing is filled in with a value the file did not state, so a kit that names no accent has
no accent, one that names no end card ends without one, one that states no `captions` block draws
captions the way this build always has, one that states no `look` shoots each scene with the words
the scene itself wrote, and one that states no `lower_third` draws no lower third. A kit that states
no `motion` leaves the film's camera leaves, joins and grade to the defaults the scene and this build
already use.

### The colours

`colors` names a colour per role, and `COLOR_ROLES` is every role a renderer tints: `background`,
`text` and `accent`. A role outside that list is reported rather than stored - `brand-color-invalid`
names the field and the roles a kit may tint - because a renderer draws the roles it knows, and a typo
kept as a swatch is a colour nobody ever sees.

A colour is `COLOR_PATTERN`, six hex digits: `#0b1f3a` means one thing everywhere, while `navy` means
whatever the palette a renderer happens to hold says it means today. A value that is not a colour is
the same finding, and the message says which of the two went wrong.

### The logo and the fonts

`logo` is the mark a film draws over every frame, and `fonts` is a list of them, each font naming the
`family` it is drawn in and the `path` its file is at. Both are project-relative, the rule the
storyboard's footage follows: media is named by path and never carried in a structured file, so a kit
travels with the project and a moved project still points at its own logo.

A logo is either one path or a block with the placement the film draws it at:

| Key | What it states |
|---|---|
| `path` | The media file, as a project-relative path. |
| `corner` | Where the mark sits: one of `LOGO_CORNERS` - `top-left`, `top-right`, `bottom-left`, `bottom-right`. |
| `size` | The mark's width as a fraction of the frame's width, held to `LOGO_RANGES.size` from `0.02` to `0.5`. |
| `opacity` | The alpha it is drawn at, held to `LOGO_RANGES.opacity` from `0` to `1`. |

A bare path is shorthand for the defaults `LOGO_DEFAULTS` states: `top-right`, size `0.12` and opacity
`1`. The logo is overlaid once after the cut joins, so every frame carries one mark rather than a copy
per scene; it keeps `LOGO_MARGIN` - `0.04` of the frame's shorter edge - from the corner it names. A
corner outside `LOGO_CORNERS`, or a `size` or `opacity` outside `LOGO_RANGES`, is `brand-logo-invalid`,
naming the field and the values this build knows; the rest of the kit still applies. A logo the kit
does not state draws nothing and leaves the graph as it was.

A path that is not on disk is `asset-missing` and one that leaves the project is
`asset-outside-project`, in the sentences a scene's media gets. A missing logo is reported once for the
film rather than once per frame, and no overlay is drawn for it. A font that names a family and no path
is a family the renderer may already have, which is not a fault.

### The end card

`end_card` is the card a video closes on, in the frame the project states: its `text`, the `background`
and `text_color` it is drawn in, and how long it is up, in `held_seconds`. A card length that is not a
positive number of seconds is `duration-invalid`.

Words that do not fit the safe area are `overlay-overflow`, reported with every word still there and
no rectangle to draw in - a truncated card is a lie about what the video says, and a clipped one is the
same lie drawn.

The card is a segment of the film rather than a note its record keeps: a kit that states one ends the
film on it, `held_seconds` long, joined the way the cut joins its own scenes. So the length the plan
reports, the `-t` a render is closed at and the record's `duration_seconds` all count it, and `scenes`
lists it as `end-card`. Its own `background` and `text_color` win where it states them; where it states
neither, the kit's `colors` roles answer, and a film drawn without a kit ends on this build's own
colours.

A card that states no words adds no seconds to the film, and neither does one whose words do not fit:
there is nothing to draw, so there is nothing to hold.

`validate` applies the kit to the frame the project states, so a card that cannot be drawn is that
verb's finding as well as `brand`'s refusal, in one sentence: the difference is that `brand` and
`preview` stop there, and `validate` goes on and reports the rest of the project beside it.

### The caption theme

`captions` is how the narration is drawn: where in the frame it sits, the size of its type, and the
colour, stroke and box around the words. A kit that states the block states a theme; a kit that states
none draws the film this build has always drawn.

| Key | What it states |
|---|---|
| `position` | Where the caption sits: `top`, `center` or `bottom`. |
| `scale` | The line height, as a multiple of the one the frame's shape solves for. |
| `color` | The role the words are drawn in, as `colors` names it. |
| `stroke` | `color` and `width`: the outline around each line, in a fraction of the line height. |
| `background` | `color` and `margin`: the box behind each line, its margin in a fraction of the line height. |

`position` is one of `CAPTION_POSITIONS` and nothing else, and each name is a band `CAPTION_BANDS` holds,
as fractions of the picture's height:

| Position | The band it resolves to |
|---|---|
| `top` | `0.06` to `0.34`: above the middle, under the margin no text crosses. |
| `center` | `0.36` to `0.64`: across the middle. |
| `bottom` | `0.62` to `0.9`: the lower third this build draws in when a kit says nothing. |

The three bands are the same height, so a theme moves a caption and never how much of it fits: the safe
area holds as many lines at the top of the picture as at the bottom. What it holds is measured at the
size the theme draws, which is the rule the section on captions states.

`scale` multiplies the line height the frame's shape solved for, and `stroke.width` and
`background.margin` are fractions of that height - so a theme is a proportion of its type rather than a
number of pixels that means one size at `720x1280` and another at `1080x1920`. `CAPTION_RANGES` is the
range each number is held to: `scale` between `0.5` and `2`, `stroke.width` between `0` and `0.25` of the
line, and `background.margin` between `0` and `1`. A key the theme does not hold, a `position` no caption
sits in, a number outside its range and a colour the kit does not state are `brand-caption-invalid`,
naming the file and the field, and the rest of the theme is still drawn - a caption in half a theme beats
a film that will not render.

A box costs the band rows, which is why `background.margin` is not free. The box is drawn behind each line
and grows by that margin on every side, so two rows one line height apart would overlap by twice it, and
the row below would paint over the descenders of the row above. Rows are spaced by the line height plus
twice the margin instead, and the band holds fewer of them: a caption that no longer fits is
`overlay-overflow`, reported rather than drawn through the box above it.

Every colour is a role the kit's own `colors` block states, never a hex of its own: one file owns the
palette, so `accent` is the accent that file names, and a kit that states no accent has none to name. A
theme that names no colour draws its words in `colors.text`, and one that states no `captions` block
draws the lower third at the size the shape solved for with nothing around the words - which is the film
a project that never wrote a theme plans today.

The box `drawtext` draws is a rectangle. A rounded card is not something a filter can express, so a theme
states the colour and the margin and this build draws no radius.

### The look

`look` is the film's one style, stated once where every shot answers to it: `style` is a name from
the `Shot styles` list that a scene stating no style of its own inherits, `style_prefix` is the
prose every prompt the film shoots carries. A kit may still state `look.grade` as the older place a
grade was named; it is used when `motion.grade` names none, and a kit that states neither is cut under
this build's grade, `house`. A look belongs to the kit rather than to the scene because ten shots from
one model still read as ten shots without one: the light changes, the lens changes, the palette
drifts, and no scene is at fault.

The grade chain is the same for every scene, in frame order: color levels (`colorlevels`), a little
contrast (`eq`), a vignette (`vignette`), grain (`noise`) and an upscale to the film's frame (`scale`
with `lanczos`). Because every scene ends on that one frame, a 480p generated clip and a 720p
screenshot in the same cut are compared at one size and one balance rather than at the sizes they
arrived in.

The composition happens at the task, not in the storyboard: the prompt a run records is the whole
prompt the driver was given - prefix included - so a re-run off the record is the same shot even
after the kit moves, and a scene that states its own `visual.shot.style` is shot under that look
alone, unprefixed, because a scene that named its own style chose one over the film's.

A `look` that is not a block, a field a look does not hold, a `style` no shot style list carries, a
prefix that is not a sentence and a `grade` outside `GRADES` are each refused naming the file and
the field, the way a block of a kit is refused when it is not a block.

### The motion

`motion` is the film's default movement, stated once in the kit: `move` is a name from
`SHOT_CAMERAS` that a scene stating no `visual.shot.camera` inherits, `join` is a name from
`TRANSITIONS` that a cut entry stating no `transition_in` inherits after the opening scene, and
`grade` is a name from `GRADES` that the plan and task record. A motion block that states no field
leaves that field as it was: a scene without a camera gets no camera leaf, a cut entry without a
transition gets `cut`, and a film without a grade gets `house` - or `look.grade` when the kit states
one. A scene's own camera, a cut entry's own transition and the task's own leaves win over the kit's
defaults.

A `motion` that is not a block, a field a motion does not hold, a `move` outside `SHOT_CAMERAS`, a
`join` outside `TRANSITIONS` and a `grade` outside `GRADES` are each refused naming the file and the
field - a move this build cannot draw is never silently ignored.

### The lower third

`lower_third` is a block of named lower thirds: each key is a word a scene writes in its own
`lower_third` field, and each entry states `name` and `title`. A scene that names one draws those two
lines for `LOWER_THIRD_SECONDS` - `3` seconds from the start of the scene, or the whole scene when it
is shorter - in a band of its own. `LOWER_THIRD_BANDS` keys that band to the caption's place:
`LOWER_THIRD_BAND` is the bottom of the safe area when the caption is at the top, center or off, and
a bottom caption puts the lower third just above its own band. The kit's `accent` fills the rectangle
and its `background` role draws the name and title in the kit's type.

The band is reserved from the card's room as well, so a card, a caption and a lower third never
overlap in one frame. A scene naming an entry the kit does not state is reported `lower-third-missing`
with the names the kit holds; words that do not fit the band are `overlay-overflow` under the field
`lower_third` with every word kept and no rectangle to draw in.

### The file

```yaml
colors:
  background: "#0b1f3a"
  text: "#ffffff"
  accent: "#f5a524"
logo: assets/graphics/brand/logo.svg
fonts:
  - family: Inter
    path: assets/graphics/brand/inter.ttf
end_card:
  text: "Spring is here. Start free today."
  held_seconds: 4
captions:
  position: center
  scale: 1.2
  color: text
  stroke:
    color: background
    width: 0.12
  background:
    color: background
    margin: 0.4
look:
  style: cinematic
  style_prefix: "low light, held close, 35 mm"
motion:
  move: push_in
  join: fade
  grade: warm_print
lower_third:
  founder:
    name: "Maya Chen"
    title: Founder
```

One kit, with every block a kit of this build holds: three colours by role, a logo and a font the
project holds, the card it ends on, the theme its captions are drawn in, and the look its shots are
graded toward, the motion its shots and joins inherit, and the lower third a scene may name. Written
to `brands/default.yaml` by
`brand --write default --file`, it is the `default` kit `brand` draws without being asked a name. The
logo is the bare path shorthand for the default corner, size and opacity; its block form is stated
under The logo and the fonts.

## Job record

`jobs/<job>.yaml` is the record of what a run did: one step per scene it was asked for, rewritten
after each step, so a run that is interrupted picks up at the scene it stopped on instead of asking
a model for one that is already on disk. The tool writes it and a person reads it - it is the
evidence of a run, not a setting for one.

```yaml
schema_version: 2
job: generate
state: running
steps:
  - id: scene-01
    state: done
    backend: mock
    model: mock-video-1
    software: unspecified
    path: assets/generated/scene-01.1.mp4
    bytes: 48213
    seconds: 685.8
    cost: 0.12
    currency: "USD"
    frames: 120
    steps: 50
    size: "704x1280"
    refine: true
    settings:
      duration_seconds: 5
      fps: 24
      seed: 2111853099
      steps: 50
      size: "704x1280"
      refine: true
      interpolation: 2
    takes:
      - take: 1
        seed: 2111853099
        path: assets/generated/scene-01.1.mp4
        bytes: 48213
        seconds: 344.6
      - take: 2
        seed: 4129282650
        path: assets/generated/scene-01.2.mp4
        bytes: 47112
        seconds: 341.2
    kept: 1
  - id: scene-02
    state: pending
```

A record always has `schema_version`, the `job` it belongs to, its own `state` (see Job states) and
its `steps`, in that order. Every step names its `id` and its `state` (see Step states); everything
else a step may say is optional and takes no line at all when it has nothing to say, so the second
step above is two lines. An absent value is therefore absent rather than `null`: a line reading
`reason:` would be a reason nobody gave.

- `backend`, `model` and `software` - what made the asset, recorded per step rather than per job,
  because a run that was cut short may be resumed under something else.
- `path` and `bytes` - the file the step wrote, project-relative, and how large it is.
- `seconds` - the wall seconds the step spent, summed across its takes: what the render cost. A
  single-shot run has no `takes` list and states the one shooting's seconds here.
- `cost` and `currency` - the money the step cost, when the program that made it reported one: `cost`
  is the amount and `currency` the code it was billed in. A program that names no price states
  neither line, because a zero this tree invented would be a claim about a machine nobody asked. The
  seconds are the run's own clock; the money is the program's, in the currency its endpoint stated.
- `frames` - the frame count the clip came out at: the shot's stated `frames` where it has one,
  else the scene's `duration_seconds` at the project's `fps`, and one for a generated still.
- `steps`, `size` and `refine` - the profile's numbers the step ran at: how many sampling steps
  one shooting ran, the `width x height` it generated, and whether a refining pass followed.
- `reason` - the backend's own words for a step that failed.
- `settings` - the block the backend was handed, seed included. The seed is not typed in: it is the
  job's name and the scene's id hashed together, so the same pair asks for the same asset on any
  machine, and a new idea is a new job name rather than a number to remember.
- `takes` - one line per shooting of the scene, for a run that shot it more than once: the number,
  the seed the take asked for with (the same hash with `/2` and onward on the id), the file it
  wrote, the size it landed at and the seconds it spent. A take that was not kept is not deleted:
  it is the comparison the next prompt is judged against, and the seconds are what a night was
  spent on. A killed run leaves the step `pending` with the takes it already landed, and a resume
  asks the model only for the missing numbers rather than shooting the finished ones again.
- `kept` - the take `approve --take` named, the number whose file the scene's source now points at
  and whose bytes the approval digests. Absent until a person has chosen; the step names its first
  take until then, which is the shooting a run defaults to.

Two runs of the same project under different profiles compare leaf by leaf: `steps`, `size`,
`refine`, `takes` and `seconds` differ between `quality` and `low-memory`, while `backend`,
`frames` and the first take's seed agree. `job` prints each scene as takes made, the take kept and
the takes refused, with its seconds, the steps, size, refine and frames - rather than the block -
and closes with the total seconds spent and the one command to run next: `generate` until the
record is complete, then `assemble`. `job --json` carries the same numbers as `report` beside the
record and log, so a night's cost reads without opening the YAML.

A job is named with a bare word, because the name is a file name: `generate` for a run of the whole
project, and `take-2` for a second attempt that should not overwrite the first. A `done` step whose
file is no longer on disk is work again - the record says what a run did, and the tree says what is
left of it. A run that filled no step writes no record at all, which is what keeps `jobs/` absent in
a project nobody has generated for.

The record is read back as well as written: `validate` walks every record the project holds and
reports a step whose recorded `reference` is no longer a file, in the words a missing asset gets.
The storyboard's reference may have moved on while the clips on disk were made against the old
picture, and a shot that answers to a reference nobody holds is a character that drifted - named
before the film is cut rather than after.

## Step states

A record's step is in one of these and nothing else. It says what stands between the step and its
asset, and it is what lets an interrupted run resume without a second question to a model.

| State | What it says about the step |
|---|---|
| `pending` | The step is not finished: it was never started, a stop left it alone, or a killed run left part of its takes done. |
| `done` | The asset was made, and the step names the file it went to. |
| `failed` | The backend refused; `reason` carries its own words, and a resume retries the step. |

## Job states

A record's `state` is one of these and nothing else. It describes the run as a whole, where a step
state describes the one step.

| State | What it says about the run |
|---|---|
| `running` | The run opened the record and has not closed it: a resume picks it up where it stopped. |
| `complete` | Every step in the job is `done`. |
| `failed` | At least one step is `failed` and no stop was asked for; the rest are as the run left them. |
| `cancelled` | A stop was asked for and the run stopped; the step it stopped on is `pending`. |

## Visual types

A scene's `visual.type` is one of these and nothing else. The list is closed: a type that is not
here is not something the assembler knows how to place, and a file that names one is refused rather
than guessed at.

| Type | What it names |
|---|---|
| `generated_video` | Media a model makes from a prompt, written under `assets/generated/`. |
| `generated_image` | A still a model makes from a prompt, moving only if the edit says it should. |
| `source_video` | Footage the user supplied, referenced in place under `assets/source/`. |
| `screen_recording` | A capture of a real interface, a source video with its own expectations about scale and pacing. |
| `title_card` | Type on a background, drawn at assembly time, with no media file behind it. |
| `graphic` | A logo, a diagram or an overlay the user supplied, usually layered over another scene. |
| `placeholder` | The deliberately empty scene: it renders its on-screen text and carries no media yet. |

## Camera moves

A shot's `visual.shot.camera` is one of these and nothing else. The list is closed for the reason the
visual types are: a driver phrases the moves it knows, and a camera it has never been told to ask
for is answered with a shot nobody asked for - so a scene naming one is refused with the moves there
are before a run starts, rather than generated as something else. It is written in the order the
module holds it, so the doc and the refusal name the same eight.

| Move | What the camera does |
|---|---|
| `static` | Holds still: the frame the subject moves inside, and the only move a cut cannot get wrong. |
| `push_in` | Moves toward the subject, slowly: the move that asks the eye to lean in. |
| `pull_out` | Moves away from the subject: what reveals the room a shot was standing in. |
| `pan` | Turns sideways from a fixed point: what follows a subject across a corridor. |
| `tilt` | Turns up or down from a fixed point: what climbs a building or a person. |
| `handheld` | Holds by a shaking shoulder: motion with a person in it, and the move a small model forgives. |
| `orbit` | Walks around the subject: the move that costs the most and forgives the least drift. |
| `aerial` | Looks down from above: the establishing shot, and the one a corridor cannot hold. |

## Shot styles

A shot's `visual.shot.style` is one of these and nothing else, refused the same way and for the same
reason. A style is the look one shot is graded toward - the look a whole film wears is the kit's
`look` block rather than a leaf here, so a scene that states none still arrives inside the film's
one style. It is written in the order the module holds it, so the doc and the refusal name the same
eight.

| Style | What the picture looks like |
|---|---|
| `photoreal` | A camera photographed it and nothing was added: the default claim of a product shot. |
| `documentary` | A camera happened to be there: available light, slightly wrong framing, kept. |
| `cinematic` | Wide, lit on purpose, shallow behind the subject: the look an ad borrows from a film. |
| `film_35mm` | Grain and a color science from before sensors: warmth with texture in it. |
| `cold_fluorescent` | Tube light in an unloved room: corridors, offices, the blue-green of a night shift. |
| `overcast` | One vast soft source and no shadows to disagree with: the weather a face reads worst in. |
| `neon_noir` | Night, wet street, the sign lighting the face it is selling: color as the whole palette. |
| `claymation` | Shaped by hand and lit one frame at a time: fingerprints kept on purpose. |

## Transition types

A scene's `transition_in` is one of these and nothing else. The list is closed for the reason the
visual types are: a transition it does not hold is one the renderer has no way to draw, so a cut that
names one is refused rather than rendered as something else.

| Transition | What it does | Default join (s) |
|---|---|---|
| `cut` | The next scene starts where the last one ended: the transition every scene after the first joins with. | `0` |
| `fade` | The next scene arrives over the fade length, and the two scenes overlap by it: the transition the first scene opens with, because there is nothing before it to cut from. | `0.5` |
| `dissolve` | The two scenes mix through each other. | `0.75` |
| `wipe` | The next scene wipes across the last from the left. | `0.5` |
| `slide` | The next scene slides in from the left over the last. | `0.5` |
| `zoom` | The next scene zooms in over the last. | `0.5` |
| `circle` | The next scene opens in a circle over the last. | `0.75` |
| `flash` | The next scene arrives through a flash to white. | `0.25` |

Every join except `cut` overlaps the two scenes by its default length, and a join longer than half
of either scene is shortened to half the shorter one rather than swallowing it. The renderer maps
each name to its own ffmpeg `xfade` transition (`fade`, `dissolve`, `wipeleft`, `slideleft`, `zoomin`,
`circleopen`, `fadewhite`), so each join draws as itself. A film with a join in it is therefore that
much shorter than the cut's start times say, which is why `duration_seconds` in the delivery record
reports what the film really is rather than what the schedule promised.

## Grades

A kit's `motion.grade` - or the older `look.grade` - is one of these and nothing else. The names are
what the plan and task record, and every scene is drawn through the shared grade chain stated under
The look.

| Grade | What it names |
|---|---|
| `house` | This build's own grade, and the default when a kit states none. |
| `warm_print` | The warmer print grade a kit may ask the film to be cut under. |

## Asset states

A scene's `visual.status` is one of these and nothing else. It says what stands between the scene
and a usable asset, and it is what makes a job resumable: a project reopened after a crash reports
the scenes that were finished, the ones that failed, and the ones that never started, without
re-running any of them.

| State | What it says about the scene's asset |
|---|---|
| `planned` | The scene says what it wants; no work has been queued for it. |
| `queued` | A job is waiting for the resources the profile allows. |
| `generating` | The job is running; a partial output may already be on disk. |
| `ready` | The asset exists, is the one the scene asked for, and carries the approval of the bytes it is. |
| `stale` | The asset exists but the scene has moved since - new prompt, new duration, new source - or the file is no longer the one its approval names, so it is usable and out of date. |
| `failed` | The job stopped with an error; the reason is in its log, and the scene can be retried on its own. |
| `needs_review` | The asset exists and a person has not approved it - no approval is recorded; export may wait on it. |

`ready` is the one state of the seven a reader checks rather than believes: the approval of
`## storyboard.yaml` is two numbers, and the reader holds them against the file before it answers. The
six that say nothing about bytes are read as the file spells them.

`stale` is not the same as having no asset: a file is there, and comparing the new work against it
is the point of regenerating rather than discarding. `planned` and `stale` are the two states a
live `generate` run treats as work to do. `queued` and `generating` are work too when a later run
finds them: a killed process leaves scenes in those two states, and a resume re-opens what it left
rather than reporting nothing owed.

## Library

Exact content is the key for a take shared across projects. The digest is the same `sha256:<hex>`
value an approval already records in `storyboard.yaml` (`visual.approval.digest`), computed once by
`src/digest.js`; the library adds no second whole-file hash. A shared cache directory named by the
caller holds one blob per digest at `files/sha256/<first2>/<rest>`, with a small JSON record at
`records/sha256/<first2>/<rest>.json` remembering the blob's byte count and mtime.

A project points at a cached blob with one text file per asset under `library/<name>.yaml`:

```text
schema_version: 1
name: "scene-01"
digest: "sha256:0f1e2d3c4b5a69788796a5b4c3d2e1f00112233445566778899aabbccddeeff00"
bytes: 1082349
```

The pointer carries no absolute cache path, so a project survives being moved and the same cache
can be read on another machine at whatever directory that machine names. Storing a take whose
digest is already in the cache verifies the blob and reuses it instead of copying the bytes again.
A cache blob is immutable: editing it in place makes its bytes disagree with its name, and
`verifyBlob` refuses it while `scanLibrary` detects it when the blob's size or mtime has moved.
An unchanged scan trusts the cache record's size and mtime and hashes nothing, so a library of a
thousand takes costs one stat per blob rather than a full re-read.

When a project needs the bytes on disk as a media file, materialize them by `copy` (the default,
because Windows has no reflink to assume) or by `hardlink` for a take the project only reads; an
edit to a hardlinked file reaches the cache blob and is refused on the next check. Proxies are
never library members: a project keeps its disposable proxies under `.cache/proxies/<hex>/<profile>.mp4`,
keyed by source digest and profile, and deleting them costs a regeneration rather than an asset.

## Review

A version has one review sidecar at `reviews/<version>.yaml`, where `<version>` is the revision of
`edit/rough-cut.yaml` (`1` when the cut states none). A new cut revision writes a new sidecar rather
than moving old comments forward; the older files stay on disk and the report lists them as history,
so a comment written on an earlier version can still be read where it was left.

```text
schema_version: 1
version: 1
comments:
  - id: c1
    author: "owner"
    created_at: "2026-12-22T12:00:00.000Z"
    scene: "scene-01"
    frame: 12
    end_frame: 24
    body: "Hold the opening a beat longer"
    resolved: false
decisions:
  - decision: approve
    digest: "sha256:0f1e2d3c4b5a69788796a5b4c3d2e1f00112233445566778899aabbccddeeff00"
    bytes: 1082349
    at: "2026-12-22T12:05:00.000Z"
    note: "Watched the whole cut"
```

`comments` anchors a comment to a whole `frame` within a `scene`, or to a range with `end_frame` at
or after it; `resolved` is the open/resolved todo. `decisions` is a closed list - `comment`,
`approve`, `request_changes` - and every decision names the exact bytes it is about with `digest`,
plus `bytes` when the file was known. A decision is never inferred from "the latest" version or a
scene's current asset: `review --decision` requires `--file` or `--digest`, and approving a scene's
asset remains `approve` in `storyboard.yaml`; comments never approve anything. The derived views are
reported beside the record and are not approvals: the proxy at `edit/preview.mp4`, the per-version
contact sheet at `reviews/<version>/contact-sheet.png`, and the side-by-side compare page at
`reviews/<version>/compare.html`.

## Aspect ratios

`output.aspect_ratio` is one of these and nothing else. The list is closed: a ratio that is not here
is refused with the ones there are, rather than accepted and rendered into a frame nothing was
planned for. It is written in the order the module holds it, so the doc and the refusal name the
same six.

| Ratio | What it frames |
|---|---|
| `16:9` | Landscape: the shape a guide, a walkthrough or anything watched on a desktop is cut for. |
| `9:16` | Vertical: the default for a social clip, and the shape the `product-ad` template starts in. |
| `1:1` | Square: a feed post, with the least room for captions. |
| `4:5` | Portrait: a taller feed post - more room than square, less than vertical. |
| `4:3` | Landscape, older: footage or a capture that was not shot wide. |
| `3:4` | Portrait, taller than `4:5`: a poster, or a handset card that fills the screen. |

The ratio is the shape a scene is composed for; `output.resolution` is the frame it is drawn in, and
a render fits the largest even-pixel frame of that shape inside the resolution rather than cropping
the picture into another one. Each of the six is also a delivery, under one `--format` name apiece
(`Exports`), so a project stated in `4:5` is a film that can be planned in `4:5` and shipped in `4:5`.

## Captions

A caption is a scene's `narration`, drawn one sentence at a time: a sentence is the unit a person
reads, so a scene of three sentences produces three cues in order and a scene of one sentence
produces one cue. Each cue is up for its own sentence, from where the sentence before ended to where
it ends, and the last ends on the frame the scene ends on. The scene's seconds are shared between its
sentences in proportion to the characters each says, and a sentence ends at `.`, `!`, `?`, `。`, `！`
or `？`. Every cue is wrapped to the frame the plan measured. `captions.enabled` is what turns it on
and absence is not a yes: a cut that says nothing draws no caption at all, and a scene that says
nothing has none. Where the lines sit and what they are drawn in is the kit's `captions` theme,
stated under `## Brands`; what they say is the scene's own words, unchanged.

The type follows the shape. A line is `CAPTION_LINE_HEIGHT` of the picture's height - `0.055`, the size
a person reads it at - until that leaves the line fewer characters than `CAPTION_MIN_CHARS` - `20`, the
bottom of the range caption style sheets agree on - and then the line height is the one that reaches it in
the face that will draw it, so a portrait frame gets smaller type and its band holds more lines rather
than fewer. `CAPTION_MAX_CHARS` is the ceiling that floor is drawn from and it moves nothing on purpose: a
`16:9` frame plans 54 characters and keeps them, because raising its type to reach 42 costs it the two
lines its band holds, and a caption that does not fit is a film that does not render.

Two rules keep a caption honest. A line is never broken mid-word: a word wider than the budget is left
whole on a line of its own, because a split word is not the word the narration says. And nothing is
cropped: a caption that needs more lines than the band holds, or holds a word wider than one line, is
reported `overlay-overflow` with every word still there and no rectangle to draw in.

A line breaks at the space between two words, and the budget is counted in columns rather than
characters: a full-width glyph - a kana, an ideograph, a full-width form - costs two, and a mark
drawn over the character it belongs to costs none, so a line with room for twenty Latin letters
holds ten of these. Four scripts put no space where a line may break, and a run of one of them is
broken between its characters rather than refused: `BREAK_SCRIPTS` in `src/overlays.js` lists them,
and they are Japanese and Chinese - Hiragana, Katakana and Han - and Thai. A character that belongs
to the one beside it is never left alone at an edge: a closer, a small kana or a mark (`、。」）` and
`ぁぃっゃゅょ`) does not begin a line, and an opener (`「『（`) does not end one. Korean is not on the
list, and it is the one that reads as an omission: Hangul is written with spaces between its words,
so its lines break the way an English one does. A run of any other script that has no space in it is
still one line, and is reported `word-too-long` rather than split.

A caption is drawn into the picture and written beside it. `output.subtitles: true` writes
`exports/<format>.srt` as well, because a player, an upload form and a translator read text rather than
pixels - the same cues, in the same seconds, with the same lines.

Whether those words reach a person watching is a second question, and the platforms a pack is made for
answer it badly: they drop a soft subtitle track on upload, so a film whose captions are only in the
`.srt` plays with no words at all. Two commands say so before it costs a download. `validate` reports
`captions-soft-only` once a cut exists and the cut burns none of the storyboard's narration in, naming
the field that changes it; and the delivery's report carries a `captions` item, `fail` in the same case
and `pass` when the words are in the picture. Neither of them turns captions on: a person may be
delivering a file for a platform with subtitles of its own, and this build does not edit a cut because
of where it might go.

### A card and a caption

A scene may state both the words to show and the words to say, and every scene a template writes does:
`on_screen_text` is a card, `narration` is a caption. They are different things - a statement over the
picture, and what is being said under it - so they are drawn in different places, and one can never be
printed through the other. `CARD_BANDS` derives the card's place from the caption's band rather than
stating a second set of numbers:

| Caption position | The room a card is drawn in |
|---|---|
| `bottom` | `0.06` to `0.62`: the picture above the band. |
| `center` | `0.06` to `0.36`: the larger of the two halves the band leaves. |
| `top` | `0.34` to `0.9`: the picture below the band. |
| captions off | `0.06` to `0.9`: the whole safe area, which is what a title card has. |

The card is centred in that room and keeps the picture's line height, so a kit that scales its captions
leaves the title above them the size it was. The room belongs to the film rather than to the scene: a
card does not move because the scene beside it happens to say nothing. A card that needs more lines than
the room holds is `overlay-overflow` with `too-many-lines`, reported rather than drawn over the caption
it shares a scene with.

## Backends

`generation.video_backend` is one of these and nothing else. The list is closed for the reason the
visual types are: either the selector knows how to build one of these, or it does not, and a name it
never heard of would be a run with no object behind it. It is written in the order the module holds
it, so the doc and the refusal name the same two.

| Backend | What it makes |
|---|---|
| `local` | An asset from a model on this machine, run by the program that owns it, written under `assets/generated/`. |
| `mock` | A placeholder of the same shape, made without a model, so a project can be shaped, assembled and exported before anything has been generated. |

A project that names none is refused with the two there are, rather than handed a default: a
`project.yaml` with no `generation.video_backend` is a value nobody stated, and a run that quietly
picked one would be the same invention one layer down.

A `local` run needs two things, and `project.yaml` states both: the weights at
`generation.local.model.file`, a project path resolved against the directory the way every path
here is, and the program that runs them at `generation.local.runtime.command`, a name on `PATH` or
a path. An explicit option wins over the file, and the file over nothing: both halves are taken
whole rather than field by field, so a caller who states one is never half-overruled by the file it
was handed, and a project that states neither leaf is refused with the dotted fields it lacks. A
machine that has the field and not the file, or the command and not the program, is `validate`'s
question - it answers with the field to fix, `generation.local.model.file` for weights that are not
there and `generation.local.runtime.command` for a command it cannot find.

A `local` run's program is bounded the way a render's is. A generator that has not answered within `1`
hour is stopped, and the call fails naming the scene, the limit and the last lines the program
printed; an hour is generous for one scene and short of forever, which is the difference between a run
that reports a wedged model and a job that holds `jobs/gpu.lock` until somebody kills the process by
hand. That failure is retried the way any other failure is - a profile spends its `attempts` on it and
`logs/` names each try - because a model that answers on the second ask is not the same as one that
never answers. A stop a person asked for is not retried: it is honoured once, and the run says what it
kept rather than what it failed to make.

### The voice

A film is drawn and it is also spoken. A scene states the words that are said under `narration`, and
something has to say them: `generation.voice` names the program that does, stated the way the one
that draws is - a command, the words it is handed, and the numbers that bound a run - and the block is
read before any scene is spoken.

Two programs are worked here because the choice is one line in `project.yaml` and the tree names no
engine of its own. Both fill the two placeholders: `{text}` is the scene's words and `{output}` the
file the program writes. The engine replaces them itself, once each, for each scene: no shell is
started and no word is re-split, so a caption holding a quote or a semicolon reaches the program as
one argument.

A system voice, for a machine that already has one:

```text
generation:
  voice:
    runtime:
      command: "espeak-ng"
      args:
        - "-w"
        - "{output}"
        - "{text}"
    timeout_ms: 120000
    retries: 1
```

An offline engine, which runs as one binary with a voice on disk:

```text
generation:
  voice:
    runtime:
      command: "python3"
      args:
        - "-m"
        - "piper_tts"
        - "-m"
        - "en_US-ljspeech-medium"
        - "--data-dir"
        - "voices"
        - "-f"
        - "{output}"
        - "--"
        - "{text}"
    timeout_ms: 120000
    retries: 1
```

| Program | Install | On disk | A scene | Licence | Placeholders |
|---|---|---|---|---|---|
| `espeak-ng` (system voice) | `winget install eSpeak-NG.eSpeak-NG` on Windows, `sudo apt install espeak-ng` on Debian, or `brew install espeak-ng` on macOS | about 12 MB, the Windows installer | under a second on a desktop CPU | GPL-3.0-or-later: the program is free to use and pass on; the audio it speaks is not covered by the licence, so a film is yours to publish | `{text}`, `{output}` |
| `piper_tts` (offline engine) | `pip install piper-tts`, then `python3 -m piper_tts.download_voices en_US-ljspeech-medium --data-dir voices` | about 98 MB: a 35 MB wheel and a 63 MB medium voice | a second or two a sentence on a desktop CPU | GPL-3.0-or-later engine; the `en_US-ljspeech-medium` voice is trained from scratch on public-domain recordings, so a published film may use its speech, and its `MODEL_CARD` travels with the voice when the voice is shipped | `{text}`, `{output}` |

A command that names neither placeholder is refused when the block is read - a finding under
`generation-voice-invalid`, naming `generation.voice.runtime.command` - because a program that
cannot be told what to say would otherwise be started once per scene to write nothing.

`timeout_ms` bounds one call and `retries` says how many further attempts a non-zero exit gets; a
block that states neither takes the hour a generator's call is held to and makes no second attempt.
A value outside the shape - a command that is not a word, `args` that is not a list of words, a
bound that is not a whole number above zero - is reported key by key, in the register the `local`
pair already uses.

A run speaks every scene that states `narration` and says nothing about a scene that does not: a
silent file and no file are the same to a renderer, and only one of them is honest about it. The
speech lands in `assets/audio/`, the directory `init` makes, named by the key below rather than by the
scene, and the program is started in the project directory, so a path in the block resolves against
the project rather than against whatever directory the command was run from.

A program that exits non-zero is tried again as many times as `retries` states, each try a line in
the log, and the last one is the run's answer: the sentence names the scene, the program and the last
lines it printed, so a voice engine's own words reach the person who can act on them. A program that
exits `0` without writing its file is refused the same way, because a run that carried on would time
a scene to audio nobody wrote. A stop a person asked for is not retried: the program is killed, no
partial file is kept, and the run says it was cancelled.

A scene that has been spoken carries the length its audio really is - `visual.measured_seconds`, the
number a probe read out of the file, with `visual.measured: true` beside it. `assemble` places that
scene at the measured length rather than at the `duration_seconds` a person typed, and keeps the
typed length beside it in the cut as `written_frames` when the two disagree, so a film that runs long
because a sentence took longer than planned can name the scene and the difference. A scene nobody has
spoken carries neither key and keeps the length its storyboard states, exactly as it did before there
was a voice.

### The talking shot

A shot whose subject speaks the line is a lip sync, and it is generated against the audio: the line
has to exist and be measured before the picture is asked for. A scene asks for one with
`visual.shot.talking: true`. For such a scene a run speaks and measures its narration before it asks
a model for anything, and a scene whose narration has no measured audio is refused before a model is
asked, naming the file it waits for - the audio the scene records, or the `assets/audio/<key>.wav`
the voice writes. The report entry for a scene ordered that way carries `narration_first: true`, so
the record says `speak, measure, then shoot`.

### The key

The words, the program, and the arguments it is handed - where a rate lives, `-s 175` in `args` - are
hashed into twelve hex characters, and that key names the speech: `assets/audio/<key>.wav`, with
`assets/audio/<key>.json` beside it recording the three facts and the length the file measured.

The key is the rule. Two scenes that state the same words and the same voice resolve to one key, so
they share one recording and the program is started once, which is right - the same speech is the
same speech. A caption edited by one letter resolves to another key and is spoken again even when its
length would not have changed. A scene's id is not in the key, so reordering a film renames nothing
on disk.

A key whose record is not there is spoken again, and nothing deletes the audio first: a file that is
about to be replaced is the one thing a cancelled run should find. A run counts both sides - it says
how many scenes it spoke and how many it found already spoken - rather than leaving a person to infer
it from a fast run.

The program is the project's choice and never this tree's. A system voice, an offline engine and a
script that calls one are the same block, and `src/` names no speaker: the engine fills two words and
starts a program, the way it does for a model it never names either. A command this machine does not
have is `validate`'s finding, `generation-voice-unknown`, with `generation.voice.runtime.command` as
the field to fix, and it is that answer rather than a scene that fails halfway through a run.

A project that states no `generation.voice` is a project with no voice, and it runs exactly as it
always has: the words are recorded by a person, and the cut names the file they are played from.

### What the task carries

A program is handed one task file, named in `argv`, as one JSON object: `backend`, `model`, `scene`,
`type`, `output` (absolute, so the program can write it from any directory), `path` (the same file
as the project spells it, so a line of the program's log is findable) and `settings` - what the run
was asked for. The program is started in the project directory, so a project-relative path in the
task resolves against the project it belongs to.

For a scene that states only a prompt, `settings` is the six leaves a card is described by: the
`prompt`, the scene's `duration_seconds`, the `resolution`, `aspect_ratio` and `fps` the project
settles for every scene, and the `profile` the run is under. Four more leaves the profile states
for the backend follow: the `steps` one shooting runs, the `size` it is generated at, whether a
`refine` pass follows, and `interpolation` - the frames made for each generated one (`1` is none).

A scene that states a shot adds ten leaves, and nothing else in the task changes:

```json
"settings": {
  "prompt": "a robot walks through a doorway, slow push in",
  "duration_seconds": 4,
  "resolution": "832x480",
  "aspect_ratio": "16:9",
  "fps": 16,
  "profile": "low-memory",
  "steps": 25,
  "size": "480x848",
  "refine": false,
  "interpolation": 1,
  "subject": "a robot, in a corridor",
  "action": "it turns its head and keeps walking",
  "camera": "push_in",
  "style": "cold_fluorescent",
  "negative": "text, watermark, blurred limbs",
  "seconds": 4,
  "frames": 64,
  "seed": 2205112432,
  "reference": "assets/source/hound.png",
  "talking": true
}
```

`subject` is what the picture is of and `action` is what it does - the two no sentence guarantees
separately; `camera` is a move from `## Camera moves` and `style` a look from `## Shot styles`, the
lists a value outside either is refused with; `negative` is what the picture must not contain,
`seconds` how long the shot runs, `frames` the same length as the window a model counts in, `seed`
the seed it is asked for with so a take can be repeated, and `reference` the picture the shot must
stay, as a project path - the scene's own, or the project's `generation.reference` where the shot
names none, so one character holds across every shot a film asks for. The block is the scene's
`visual.shot`: a scene with no shot is written with none, and a card is one - which is why the six
leaves remain the whole of what a card asks a backend for, plus the one `reference` a project that
states `generation.reference` hands every scene it shoots. `talking` is `true` when the shot's
subject speaks the scene's narration, so its line is recorded and measured before the shot is asked
for; a shot that states none is `null`.

A leaf the scene does not state is `null` rather than an invented default, this engine's spelling of
absent, so a driver reads `null` as "nobody said" instead of a value somebody chose. A scene that
states no shot carries no leaf of one at all, so a project written before shots existed produces the
task it always did, leaf for leaf.

A run that shoots a scene more than once adds one more leaf to the task, `take`: the number of this
shooting, from 1. The `output` path already carries the same number (`scene-02.2.mp4` is take two of
scene two), so the takes land beside one another rather than over one another, and a program that
names its own files has the number to put in them. A single-shot run writes no `take` leaf and no
numbered path: one shooting is the task exactly as it was before takes.

A kit that states a `look` composes before the task is written: the prompt a scene that names no
style of its own is handed is the kit's prefix and the scene's sentence as one, the `style` leaf is
the kit's name where the scene states none, and `grade` joins the block as the leaf a color-grading
driver reads, under this build's `house` when the kit states none - so the prompt the record holds is
the whole prompt the driver was given, prefix included, and a re-run off the record is the same
shot. A project whose kit states no look hands the
task it always did.

### A driver

The other half of that contract is a program, and it is not part of this tree: `src/` never imports it
and opens no connection of its own (R7), and a driver is where a model actually lives (R9). A project
names it the way it names its weights - `generation.local.model.name` and `model.file` for the weights,
`generation.local.runtime.command` and `runtime.args` for the program, which `## project.yaml` states.

The program is handed one path in `argv`: the task file. It prints progress as one JSON object per
line, `{"fraction": 0.5}`, and anything else it prints is its own words - kept, and quoted back if it
fails. It writes the clip to the `output` path the task names and exits 0; any other exit is the run's
sentence, `scene-01: the program exited 1 - <the lines it printed>`.

The leaves it reads are the task's own: `prompt` and the shot's `subject`, `action`, `camera` and
`style` - the move from `## Camera moves` and the look from `## Shot styles` it is asked to phrase -
and `negative`, the `seconds` or `frames` the shot runs, the `fps` those frames are counted at, the
`resolution` or `aspect_ratio` the picture is drawn at,
the `seed` it is asked for with, the `reference` it must stay, the `duration_seconds` a scene plays,
`talking` when the subject speaks the line, the `profile` the run is under and the four leaves the
profile states for the backend: `steps`,
`size`, `refine` and `interpolation`. Every one of them arrives for every scene, so a card and a shot
reach the same program through one contract.

A composer that is not listening is a refusal rather than a timeout. The run stops a program that has
not answered within the hour, and a refused connection needs no hour: the program says what it could
not reach and exits, so a person reads a port instead of waiting for a limit.

The endpoint and the token are the program's, not the project's: a driver reads the address from
`COMFY_URL` and the credential from `COMFY_TOKEN`, from the environment and never from `project.yaml`,
because a project is data a person commits and a token is not. The token is sent as
`Authorization: Bearer`, and one the composer refuses is a sentence naming `COMFY_TOKEN` rather than
the hour a call is bounded to. Nothing else about the contract changes: the same program shoots for a
composer on this machine and for a rented box, and only the two variables differ.

What the shot cost in money is the program's to report for the same reason: it is the endpoint that
bills, not this tree. A driver that was given a price prints one more JSON object on a line of its
own, `{"cost": 0.12, "currency": "USD"}`, and the job record keeps the amount and the code beside the
seconds it measured. A driver that was given no price prints none, so a local run carries no invented
zero. The program below reads `COMFY_PRICE_PER_HOUR` and `COMFY_CURRENCY` for that line.

The program below speaks to a composer already running on this machine - a ComfyUI install with a
text-to-video model in it - and needs nothing installed beside Python 3: it is the standard library
only. It asks the composer which files and nodes it has before building a graph, so a build that names
them differently is a sentence rather than a stack trace, and it reads every leaf it needs from the
task. Put it in the project as `scripts/comfy_driver.py`, name it in `project.yaml`, and it is a `local`
run like any other.

```python
#!/usr/bin/env python3
"""Shoot one task with a local composer: a task file in argv, a fraction per line, the clip at the path.

Named by project.yaml as generation.local.runtime, with the weights at generation.local.model. Python 3
and the standard library only. The composer is http://127.0.0.1:8188 unless COMFY_URL says otherwise;
COMFY_TOKEN carries the credential for a rented endpoint; COMFY_MODEL, COMFY_CLIP and COMFY_VAE name
a file when the composer has more than one of a kind; COMFY_STEPS and COMFY_CFG are the two knobs a
slow card turns down; and COMFY_PRICE_PER_HOUR with COMFY_CURRENCY name what the shot costs in money.
"""

import json
import os
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import uuid

COMPOSER = os.environ.get("COMFY_URL", "http://127.0.0.1:8188").rstrip("/")
TOKEN = os.environ.get("COMFY_TOKEN")
STEPS = int(os.environ.get("COMFY_STEPS", "25"))
CFG = float(os.environ.get("COMFY_CFG", "6.0"))
PRICE = os.environ.get("COMFY_PRICE_PER_HOUR")
CURRENCY = os.environ.get("COMFY_CURRENCY", "USD")


def said(fraction):
    """Progress: one JSON object per line, which is the only line the run reads as progress."""
    sys.stdout.write(json.dumps({"fraction": round(fraction, 3)}) + "\n")
    sys.stdout.flush()


def say(line):
    """A sentence: the run keeps it, and quotes it back if this program fails."""
    sys.stderr.write(line + "\n")
    sys.stderr.flush()


def refuse(line):
    say(line)
    sys.exit(1)


def request(path, body=None, timeout=60):
    """One call on the composer, with the token the environment named and no other."""
    headers = {"Authorization": "Bearer " + TOKEN} if TOKEN else {}
    if body is None:
        asked = urllib.request.Request(COMPOSER + path, headers=headers)
    else:
        headers["Content-Type"] = "application/json"
        asked = urllib.request.Request(
            COMPOSER + path, data=json.dumps(body).encode("utf-8"), headers=headers
        )
    with urllib.request.urlopen(asked, timeout=timeout) as answer:
        return json.load(answer)


def get(path):
    return request(path)


def post(path, body):
    return request(path, body=body, timeout=120)


def composer():
    """What this composer can do, or the refusal a person reads when it is not listening."""
    try:
        return get("/object_info")
    except urllib.error.HTTPError as error:
        if error.code in (401, 403):
            refuse("the composer at %s refused the token - check COMFY_TOKEN (%s)" % (COMPOSER, error.code))
        refuse(
            "the composer at %s is not listening - start it, or name another with COMFY_URL (%s)"
            % (COMPOSER, error.code)
        )
    except urllib.error.URLError as error:
        refuse(
            "the composer at %s is not listening - start it, or name another with COMFY_URL (%s)"
            % (COMPOSER, error.reason)
        )


def paid(started):
    """What the shot cost in money, when the environment named a price per hour."""
    if not PRICE:
        return
    cost = round((time.time() - started) * float(PRICE) / 3600.0, 6)
    sys.stdout.write(json.dumps({"cost": cost, "currency": CURRENCY}) + "\n")
    sys.stdout.flush()


def choices(info, node, field):
    """The names a loader offers: its combo input, as the composer lists it."""
    held = info.get(node, {}).get("input", {}).get("required", {}).get(field)
    return list(held[0]) if isinstance(held, list) and held and isinstance(held[0], list) else []


def choose(info, node, field, env, hints):
    """The one file a loader must load, or a refusal naming the choice a person has to make."""
    offered = choices(info, node, field)
    if not offered:
        refuse("%s: this composer offers no %s - put the file in ComfyUI/models and start it again" % (node, field))

    stated = os.environ.get(env)
    if stated:
        if stated not in offered:
            refuse("%s: %s names %r and the composer has %s" % (node, env, stated, ", ".join(offered)))
        return stated

    matched = [name for name in offered if all(hint and hint.lower() in name.lower() for hint in hints)]
    if len(matched) != 1:
        refuse("%s: the composer has %s - name the one to use with %s" % (node, ", ".join(offered), env))
    return matched[0]


def fit(info, node, inputs):
    """Only the inputs this build declares: a field it names differently is dropped, not refused."""
    declared = info.get(node, {}).get("input", {})
    allowed = set(declared.get("required", {})) | set(declared.get("optional", {}))
    return {name: value for name, value in inputs.items() if name in allowed}


def frame(settings):
    """The frame to shoot: the resolution the project states, or its ratio at a 480p long edge."""
    stated = (settings.get("resolution") or "").lower().replace("*", "x")
    parts = [part.strip() for part in stated.split("x")]
    if len(parts) == 2 and all(part.isdigit() for part in parts):
        return int(parts[0]), int(parts[1])

    ratio = [part.strip() for part in (settings.get("aspect_ratio") or "16:9").split(":")]
    if len(ratio) != 2 or not all(part.isdigit() for part in ratio):
        return 832, 480

    wide, tall = int(ratio[0]), int(ratio[1])
    if wide >= tall:
        return int(480 * wide / tall) // 16 * 16, 480
    return 480, int(480 * tall / wide) // 16 * 16


def window(task, fps):
    """The frames to shoot, snapped to the window a Wan VAE counts in: four frames and the one."""
    settings = task["settings"]
    stated = settings.get("frames")
    seconds = settings.get("seconds")

    if isinstance(stated, (int, float)) and stated >= 5:
        frames = int(stated)
    elif isinstance(seconds, (int, float)) and seconds > 0:
        frames = int(round(seconds * fps))
    else:
        frames = 81

    snapped = frames - ((frames - 1) % 4)
    if snapped != frames:
        say("%s: %d frames is not a window a Wan model counts in - shooting %d, which is %.2fs at %dfps"
            % (task["scene"], frames, snapped, snapped / fps, fps))
    return snapped


def graph(task, info):
    """The graph a shot becomes, in the words this composer's own nodes use."""
    settings = task["settings"]
    scene = task["scene"]

    prompt = settings.get("prompt")
    if not isinstance(prompt, str) or prompt.strip() == "":
        refuse("%s: the task carries no prompt, so there is nothing to shoot" % scene)

    reference = settings.get("reference")
    if isinstance(reference, str) and reference.strip() != "":
        refuse("%s: this driver shoots text alone, and the task states a reference (%s) - a text-to-video "
               "model cannot stay a picture; name a driver that builds an image-to-video graph"
               % (scene, reference))

    weights = os.path.basename(task.get("model") or "")
    model = choose(info, "UNETLoader", "unet_name", "COMFY_MODEL", [weights])
    clip = choose(info, "CLIPLoader", "clip_name", "COMFY_CLIP", ["umt5"])
    vae = choose(info, "VAELoader", "vae_name", "COMFY_VAE", ["wan"])

    if "CreateVideo" not in info or "SaveVideo" not in info:
        refuse("%s: this composer has no CreateVideo and SaveVideo, so it cannot write the mp4 a scene "
               "names - update ComfyUI, or write a driver for the saver it does have" % scene)

    fps = int(settings.get("fps") or 16)
    width, height = frame(settings)
    frames = window(task, fps)
    seed = settings.get("seed")
    seed = int(seed) if isinstance(seed, (int, float)) else int(time.time()) % (2 ** 32)

    say("%s: %dx%d, %d frames at %dfps, %d steps" % (scene, width, height, frames, fps, STEPS))

    return {
        "1": {"class_type": "UNETLoader",
              "inputs": fit(info, "UNETLoader", {"unet_name": model, "weight_dtype": "default"})},
        "2": {"class_type": "CLIPLoader", "inputs": fit(info, "CLIPLoader", {"clip_name": clip, "type": "wan"})},
        "3": {"class_type": "VAELoader", "inputs": {"vae_name": vae}},
        "4": {"class_type": "CLIPTextEncode", "inputs": {"text": prompt, "clip": ["2", 0]}},
        "5": {"class_type": "CLIPTextEncode", "inputs": {"text": settings.get("negative") or "", "clip": ["2", 0]}},
        "6": {"class_type": "EmptyHunyuanLatentVideo",
              "inputs": {"width": width, "height": height, "length": frames, "batch_size": 1}},
        "7": {"class_type": "KSampler",
              "inputs": {"model": ["1", 0], "positive": ["4", 0], "negative": ["5", 0], "latent_image": ["6", 0],
                         "seed": seed, "steps": STEPS, "cfg": CFG, "sampler_name": "uni_pc",
                         "scheduler": "simple", "denoise": 1.0}},
        "8": {"class_type": "VAEDecode", "inputs": {"samples": ["7", 0], "vae": ["3", 0]}},
        "9": {"class_type": "CreateVideo", "inputs": {"images": ["8", 0], "fps": fps}},
        "10": {"class_type": "SaveVideo",
               "inputs": {"video": ["9", 0], "filename_prefix": "clipspindle/" + scene,
                          "format": "mp4", "codec": "h264"}},
    }


def main():
    if len(sys.argv) < 2:
        refuse("a driver is handed one task file, and the path arrives in argv")

    with open(sys.argv[1], "r", encoding="utf-8") as handle:
        task = json.load(handle)

    scene = task.get("scene")
    output = task.get("output")
    if not isinstance(scene, str) or not isinstance(output, str):
        refuse("the task names no scene and no output path - a driver is handed both")

    said(0)
    info = composer()
    nodes = graph(task, info)

    try:
        queued = post("/prompt", {"prompt": nodes, "client_id": uuid.uuid4().hex})
    except urllib.error.HTTPError as error:
        refuse("%s: the composer refused the graph - %s" % (scene, error.read().decode("utf-8", "replace")))

    prompt_id = queued.get("prompt_id")
    if not prompt_id:
        refuse("%s: the composer accepted no graph - %s" % (scene, json.dumps(queued)))

    said(0.05)

    # A composer reports its steps on a socket rather than over HTTP, so the fraction while it works is
    # this program's estimate from the work it asked for. That is why it is stated here, and why the
    # number a film cares about is the one the run records when the clip lands.
    expected = max(30.0, (task["settings"].get("frames") or 81) * STEPS * 0.35)
    started = time.time()
    shown = 0.05
    while True:
        time.sleep(2)
        held = get("/history/" + prompt_id).get(prompt_id)
        if held:
            break
        fraction = min(0.95, 0.05 + 0.9 * (time.time() - started) / expected)
        if fraction - shown >= 0.05:
            said(fraction)
            shown = fraction

    status = held.get("status") or {}
    if status.get("status_str") == "error":
        refuse("%s: the composer failed the graph - %s" % (scene, json.dumps(status.get("messages") or [])[-2000:]))

    written = [item for node in (held.get("outputs") or {}).values()
               for items in node.values() if isinstance(items, list)
               for item in items if isinstance(item, dict) and item.get("filename")
               and item.get("type") == "output"]
    if not written:
        refuse("%s: the composer finished and named no file - %s" % (scene, json.dumps(held.get("outputs") or {})))

    item = written[0]
    query = urllib.parse.urlencode(
        {"filename": item["filename"], "subfolder": item.get("subfolder", ""), "type": item.get("type", "output")}
    )
    headers = {"Authorization": "Bearer " + TOKEN} if TOKEN else {}
    with urllib.request.urlopen(urllib.request.Request(COMPOSER + "/view?" + query, headers=headers), timeout=300) as answer:
        data = answer.read()

    if data[:4] == b"\x1aE\xdf\xa3":
        refuse("%s: the composer wrote webm and the scene's asset is an mp4 - name the format on its saver" % scene)

    os.makedirs(os.path.dirname(output) or ".", exist_ok=True)
    with open(output, "wb") as handle:
        handle.write(data)

    say("%s: %d bytes at %s" % (scene, len(data), task.get("path") or output))
    said(1)
    paid(started)


if __name__ == "__main__":
    main()
```

## Profiles

`generation.profile` names a bundle of resource settings, not a guarantee about a machine: a profile
is a promise made to the person running the tool, and what fits on the disk and the GPU in front of
them is the backend's to say. An 8 GB target makes one GPU-heavy job at a time the default.

### The profiles

The list is closed for the reason the templates are: a profile the tool does not know is not a run it
can schedule, so it is refused with the three there are rather than guessed at. `low-memory` is what
a project that states none is read as, and `quality` is what `init` writes - the cell segment 41
kept for a phone.

| Profile | What it asks of the machine |
|---|---|
| `low-memory` | One GPU-heavy job at a time, the model unloaded when the run ends, one retry, one take at 25 steps and 480x848. |
| `balanced` | One GPU-heavy job at a time, the model kept warm, two retries, one take at 35 steps and 576x1024. |
| `quality` | One GPU-heavy job at a time, the model kept warm, three retries, four takes at 50 steps and 704x1280 with a refine pass and frame interpolation. |

### The settings

Each name is a bundle of shared machine settings and five generation knobs stated per backend,
because what fits in 8 GB is the backend's answer rather than this tree's. The knobs trade time for
pixels: `takes` is how many times one scene is shot, `steps` is how many sampling steps one shooting
runs, `size` is the `width x height` it is generated at, `refine` is whether a refining pass follows,
and `interpolation` is how many frames are made for each generated one (`1` is none).

| Setting | `low-memory` | `balanced` | `quality` |
|---|---|---|---|
| `max_parallel_jobs` | 1 | 1 | 1 |
| `attempts` | 2 | 3 | 4 |
| `unload_model_after_job` | true | false | false |
| `backends.local.takes` | 1 | 1 | 4 |
| `backends.local.steps` | 25 | 35 | 50 |
| `backends.local.size` | "480x848" | "576x1024" | "704x1280" |
| `backends.local.refine` | false | false | true |
| `backends.local.interpolation` | 1 | 1 | 2 |
| `backends.mock.takes` | 1 | 1 | 4 |
| `backends.mock.steps` | 25 | 35 | 50 |
| `backends.mock.size` | "480x848" | "576x1024" | "704x1280" |
| `backends.mock.refine` | false | false | true |
| `backends.mock.interpolation` | 1 | 1 | 2 |

`mock` states the same numbers as `local` because it is a placeholder of the same shape: it stands
in for the run it replaces, and its record compares leaf by leaf with the real one. `quality`
maximises all five - four takes, fifty steps, the largest frame, a refine pass and frame
interpolation - and is what a new project starts on, because those are the takes a phone keeps.
`low-memory` keeps the numbers a run without knobs already used: one take, twenty-five steps,
480x848, no refine, none, and stays the stated choice for a smaller card. None of the profiles
promises that a model fits an 8 GB card; `validate` and the record are where a machine's real limit
is reported.

`status` resolves the named profile against `generation.video_backend` and prints the five numbers
with it, so a project that states `generation.profile: quality` reads the night's cost before a
night is spent.

A `project.yaml` that states `max_parallel_jobs`, `unload_model_after_job` or `takes` gets what it
states, and one that states neither inherits the profile's. `attempts` is not a project setting: a
retry is the run's promise about a failed step rather than a value a file carries, and a step that
was cancelled is never retried - a person asking a job to stop gets a stopped job, not one with
another attempt to go.

A `takes` is how many times one scene is shot in one run. A small model is a lottery on one
sentence - the same prompt gives a robot on one seed and a soup on the next - so one shooting is a
roll rather than a comparison, and `quality` is the profile that shoots: four seeds a scene, filed
beside one another in the record, for the night a batch runs in. Take one is the shot a run without
takes would have asked for, seed and all, and the takes after it are the same hash of the scene's
id with `/2` and onward - so the same prompt and take count reproduce the same clips, on any
machine and in any morning. The person watching the contact sheet names the kept one with
`approve --take`, and the rest stay on disk as the comparison the next prompt is judged against.

### The lock file

`jobs/gpu.lock` is how one GPU-heavy job at a time is kept between two processes: a file rather than a
variable, because the command line and the page are separate processes, and a file outlives the one
that made it. It holds one bare job name per line and no YAML: the lock is not project data - it is
one process telling the next which job is in flight - so it holds nothing a person edits.

A run takes the lock and writes its job name; it releases the lock when the run ends, leaving the
other names where they were. A lock naming a job whose record in `jobs/<job>.yaml` is finished is
stale rather than held, and staleness is read from the record a job left rather than from a timestamp:
the caller is told which names have gone stale instead of the reader trusting the file. A release
that finds no lock is not a failure, because a run that never took the machine owes nothing back.

A run that finds the lock held by a job whose record is still running is refused before its first
step, and exits `3`. It is the one refusal that says nothing is wrong with the project: there is
nothing in the tree to fix - the job the lock names is the one to wait for - so a script that meets
it waits and runs again rather than changing a file that was never the fault.

## Logs

A run leaves `logs/<job>.log`: one line per thing that happened, in the order it happened. A `failed`
scene's reason is in its log, and a resumed run writes after the run before it rather than over it.

```text
03  done  scene-01  assets/generated/scene-01.mp4
```

A line carries a number, an event, a subject and a detail, so the line above says a step made a file
without a second file to join against.

### The events

| Event | What it says happened |
|---|---|
| `opened` | The run took the job and opened its log. |
| `stepped` | The run began a step. |
| `done` | A step finished, and the detail names what it left. |
| `retried` | A step failed and was tried again, as far as the profile's `attempts` allow. |
| `failed` | A step stopped with an error. |
| `cancelled` | A stop was asked for, and the run stopped. |
| `closed` | The run closed the job. |

The list is closed for the reason the visual types are: a reader greps for these words, so an event a
call site invented is a word no reader knows to look for.

### What a line does not carry

Nothing in a line is a timestamp: the same project run twice writes the same bytes, so a test can
compare a log and two machines can diff one. The number is the order, and it says where one run ended
and the next began, because a log is appended rather than rewritten - a job record is written whole
because a resume reads the whole of it.

A line with no subject, or with no detail, writes what it has rather than a `null` placeholder. A
detail with no subject is a caller's bug and is refused, because the detail is about the subject.

## Exports

`export` renders a delivery into `exports/` and writes the record of what it made beside the film.
The directory is created by the step that writes into it, for the reason `init` leaves it out of a
new project: a directory nothing reads yet is a promise the tool cannot keep.

### Before a delivery

`review.require_approval_before_final_export` is the project's own word about what a delivery needs,
and a project that states it `true` - which is what `init` writes - delivers nothing while a scene the
cut places is `needs_review` or `stale`: nobody has approved that asset, or the file is not the one
the approval names. The finding is `asset-not-approved`, one line per scene, so `validate` says it
before a render is attempted and `export` refuses on it rather than drawing frames nobody asked for.

A preview is not a delivery, and the setting does not reach it: `edit/preview.mp4` is written whatever
the scenes say, because a person has to be able to watch the cut to approve it, and a rule that
forbids looking is a rule nobody follows. A project stating the key `false`, and one written before
the key existed, exports exactly what it exported before this release.

### Formats

`--format` is one of these, nothing else, or nothing at all. A format this table does not hold is
refused with the ones it does, rather than rendered into a frame nothing was planned for. A delivery
that names no format is drawn in the shape `project.yaml` states - the rule the preview already
follows, because absence means the project's own rather than a shape of the command's - so `preview`
and `export` of one project are two films of one shape. The one project delivered in the shape
`vertical` fills, with nobody asking for it, is a project that states no shape a film can fill.

The six are the six ratios a project may state, one name each and in the same order, so a shape a
project may be composed for is a shape a delivery may ask for: a cut stated in `4:5` is a cut
delivered in `4:5`, and a ratio that reached one list alone would be a delivery nobody can request.

A delivery is filed under a name, and it is the format's name when one was named and the shape's
name when the project supplied it: a `4:5` project delivered without a flag lands in
`exports/portrait.mp4`, with `portrait` every place below that reads `<format>`.

| Format | What it fills |
|---|---|
| `landscape` | `16:9`, a guide, a walkthrough or anything watched on a desktop. |
| `vertical` | `9:16`, a social clip, the shape `init` writes and the product-ad template starts in - and the answer for a project that states no shape of its own. |
| `square` | `1:1`, a feed post, with the least room for captions. |
| `portrait` | `4:5`, a taller feed post - more room than square, less than vertical. |
| `classic` | `4:3`, footage or a capture that was not shot wide. |
| `tall` | `3:4`, a poster, or a handset card that fills the screen. |

### The record

`exports/<format>.yaml` keeps the settings the render actually used, in this order, with no line for
anything the run did not state. It is read off the render rather than off the flags, and the film
itself is read back before the record is written - the section below says what an export measures and
what it refuses - so a record and the film beside it cannot disagree. It carries no timestamp
either: exporting the same cut twice writes the same bytes.

| Key | What it holds |
|---|---|
| `schema_version` | The version of the project format the record was written under. |
| `format` | The name from the table above that the delivery was asked for, and no line at all when the project supplied the shape. |
| `aspect_ratio` | The shape the film is in: the ratio that name fills, or the ratio `project.yaml` states. |
| `resolution` | The frame the render drew, as a width and a height. |
| `fps` | The frame rate the film was drawn at. |
| `renderer` | The command that drew it, not its whole argv. |
| `software` | The name and version of this tool, read from `package.json` rather than passed in. |
| `path` | Where the film sits, project-relative. |
| `duration_seconds` | What the film really is rather than what the cut's start times promised: a fade overlaps two scenes and makes the film that much shorter, and a kit's end card makes it the `held_seconds` the card is up. |
| `loudness_lufs` | The integrated loudness the finished film measured, in LUFS, or no line at all when no meter could measure it. |
| `scenes` | One line per segment, in the film's order, each with the `id` it had and the `duration_seconds` it drew - the kit's end card included, as `end-card`. |

A `captions` line joins the record only when a caption file was written, because an export with
captions off and an export whose captions were empty are two different runs. A `format` line is
written the same way: a delivery that followed the project's shape was asked for no format, the YAML
subset has no form for a `null`, and the shape is already stated once in `aspect_ratio` - so that
line is left out rather than written empty. The `--json` report of the same run says
`"format": null`, because a program reading it can tell the two apart and the file cannot.

A second export of the same cut writes over the first record rather than appending to it: the record
is the run's, not a history of runs. A job record keeps its steps because a resume needs them; a
delivery has nothing to resume.

### Platforms

`--platform` names one entry of a closed list, and naming none packs for nowhere. The list is closed
for the reason the formats are: a platform invented for a word nobody checked would be a cap nobody
measured, so a name outside it is refused with the names it holds, before the project is read.

| Platform | Shape | Titles | Tags | What changes the post |
|---|---|---|---|---|
| `shorts` | `9:16` | 100 | 3 | 60s - a Short runs a minute or less; past that the same file is a regular video |
| `tiktok` | `9:16` | 2200 | 5 | 600s - a video stops at ten minutes, and a caption shows about 55 characters before the fold |
| `reels` | `9:16` | 2200 | 5 | 90s - a Reel runs ninety seconds or less, and a longer file posts as a feed video |
| `feed` | `4:5` | 2200 | 5 | 60s - a feed post shows 4:5, and a wider film is letterboxed in the column |
| `wide` | `16:9` | 100 | 10 | no limit - a title past 100 characters is cut in most feeds |

Every shape in that column is one `## Aspect ratios` holds, so a place this build can pack for is a
shape it can draw; the suite holds the two lists together, so a ratio added to one and not the other
fails rather than producing a pack nobody can post.

Four rules are checked, and a delivery is answered with one sentence per disagreement - each naming
both numbers, because "the title is too long" is not something a person can act on:

- the shape the film really is, against the ratio the place shows;
- the length it really runs, against the one that changes what the post *is* - a Short past a minute
  is not a Short, and that is the mistake nobody sees until the upload has already happened;
- each title against the cap, and the tag list against the count.

A delivery inside every rule is answered with nothing at all. What is broken is reported and the film
is posted nowhere - the pack is still written: a person may be going somewhere this build has never
heard of, and the tool is not the obstacle between a film and its audience.

### The report

`exports/<format>.report.yaml` is the verdict beside the record, and it is a fold rather than a
judgement: every check is an item with an `id`, a `status` and a sentence of its own, and the
report's `status` is read off the items - `fail` if any item failed, `warn` if none did and something
warned, `pass` otherwise. No caller states a status, so no check can disagree with the report it sits
in. `warnings` and `failures` count the two, read off the same fold that wrote the word.

| Item | What it states |
|---|---|
| `resolution` | The frame the film really fills, against the frame the plan drew. Always `pass`: a film of another shape is refused before any report exists, so the item is a fact to read rather than a second gate. |
| `duration` | The length the film really runs, at the rate it was drawn at, and that the record says the same length. `pass` for the reason above. |
| `audio` | The track the film carries - a narration track, a music bed, or both. `warn` when it carries none while a scene states narration: the words were written and never spoken, and a silent film over those words is one nobody reaches the end of. |
| `loudness` | What the film measures against the one target. `pass` within `1` of `-14` LUFS and `warn` outside it, with the value, the target and the tolerance in the sentence; `warn` when nothing could measure it, naming what could not. It is the only item that costs a second read of the file - `ffmpeg -af ebur128 -f null -` - and it is measured by the program that drew the film unless the renderer names a `meter` of its own. |
| `captions` | Whether the film's words are in the picture. `pass` when the cues are burnt in, `fail` when the storyboard states narration and no cue reaches the film - naming the scene and `captions.enabled`, the field that changes it - and `pass` when no scene states narration at all. |
| `pictures` | The generated scenes against the distinct files behind them. `pass` when every generated scene cuts its own picture, `warn` when one file fills more than one scene, naming the file and the scenes it returns in. A recording or a still used twice is not counted: the item is about the model's output. |
| `beat` | Whether the picture the model made lasts as long as the beat it fills. A scene states its shot's `seconds` and the cut gives it a beat; a shot that stops short is `warn`, naming the scene, the seconds of picture and the seconds the last frame is held. A film with no generated scene is a `pass`; a generated scene that states no seconds skips the check, and `skipped` says why. |

Two absences are stated rather than passed over. A film with no audio track skips `loudness`, and the
report's `skipped` list says why - a check silently left out would read as one that passed. A meter
that is missing, exits non-zero or prints no summary is a `warn` naming what could not be measured,
never a failure: a build without `ebur128` is not a broken film, and the mix is the person's.

It is written after the record, and the order is the meaning: a delivery whose render failed, and one
whose film disagreed with its arithmetic, writes neither the record nor the report. A report states
what the file is; the film is the file. `preview` writes neither, for the reason it writes no record:
nothing in the project claims a preview is a delivery.

### The pack

`exports/<format>-publish.txt` is the copy a person pastes into an upload form, and it is one text
file rather than a prompt: a script reading it gets the same fields a person copies, and nothing in
this tree uploads it or opens a connection to do so.

It holds, in this order:

- the film's title as the first line, then the headings below;
- **titles** - the project's `title`, then the line each scene shows on screen, duplicates dropped.
  Each one is cut to the named platform's title cap, and the file says how many were cut;
- **tags** - derived from the words the film says and the title it was planned under, stop words and
  scraps dropped, taken once each in the order they are said, at most 8. The list is cut to the
  named platform's tag count, and the file says how many were kept of how many;
- **the model label** - whether anything in the picture came from a model, read off the storyboard's
  own types and paths rather than off the backend the run used, with how many scenes it was;
- **the platform**, when one was named - its shape, its caps, its own note in the platform's words,
  and either that the film is inside every rule or the sentences it breaks. A translated rule is a
  rule that no longer matches the page it came from, so that note is never translated;
- **credits** - one line per asset the film uses: the file, what type it is, the scene that names
  it, and the `author` and `license` the scene's visual states for it. A scene that states neither
  prints the file, its type and the scene; the pack never invents an attribution;
- **quality** - the report's items, each as its status and the sentence it carries, so the verdict
  that is machine-readable beside the film is also the line a person reads before posting.

The headings follow `project.language`: this build writes them in English and Turkish, and a project
in any other language gets English, because a heading nobody checked is worse than a borrowed one.
Naming no platform cuts nothing - the file says so - because a pack going somewhere this build has
never heard of has no cap to be held to.

### The caption file

`exports/<format>.srt` is written beside the film, and it is owed only when the project says
`output.subtitles: true`, the cut turns captions on, and there is at least one cue. Those are three
absences with three meanings, and none of them is a file written empty. It is the sidecar beside a
picture that already carries the same lines - `## Captions` says what those lines are and how they are
wrapped - because a player, an upload form and a translator read text rather than pixels, and the film
alone would leave each of them with nothing to read.

## Preview and render

One renderer is called twice: `preview` draws the whole cut at a size a person can scrub, and `export`
draws a delivery. It reads no flag and no working directory of its own - the caller names the project
directory and the program - which is why the command line and the page share it rather than each
holding a pipeline of its own.

### The preview

`edit/preview.mp4` is where a preview lands, beside the cut it was made from, at `480` pixels on its
long edge and encoded `veryfast` at `crf 30`. It is not a deliverable and writes no record: nothing in
the project claims the file is one, and the next preview replaces it rather than accumulating beside
it.

### The program and its argv

`ffmpeg` is the default program, looked up on `PATH` the way a person who installed it expects; a
project may name another command, with its own leading arguments, for a build that lives elsewhere.

`ffprobe` is the second half of that install, and it is what an export measures with. It is looked
for in three places, in this order: a probe the caller named on the renderer, which is how a build
that lives elsewhere names its own pair; `ffprobe` beside the program that draws the film, because
an install is one directory with both in it; and then `ffprobe` on `PATH`. A machine with `ffmpeg`
and no `ffprobe` is refused before a render is spent rather than after it, and `validate` reports
the same absence as a machine finding, so a person hears it before they plan, generate and cut a
film.

A render is bounded rather than open-ended. A program that has not finished within `1` hour - the
default limit, which a caller may name another value for - is stopped, and the render fails naming the
file, the program, the limit and the last lines the program printed. The hour is set above the minutes
a delivery takes rather than near them: a renderer that has stopped responding never finishes on its
own, and a slow machine that is still working should not be killed for being slow. A run that hit the
limit is a run that failed, so it leaves the same nothing behind - the output it started goes, an
earlier export stays where it is - and because the run ends on the program's output closing rather
than on the clock, the lines quoted in the refusal are whole ones rather than a buffer cut in half.

A renderer that cannot load a face is this build's absence rather than the renderer's crash. A machine
with `ffmpeg` and no fonts installed answers a `drawtext` with `Fontconfig error: Cannot load default
config file` and a non-zero exit, which reads like a broken build rather than an empty one; the refusal
is `render-font-missing` instead, naming the scenes whose words the graph draws and the field that fixes
them, `fonts[].path` in the kit. A film with neither a card nor a caption emits no `drawtext` at all, so
it asks no machine for a face and renders on one that has none.

The film is read back before its record is written, and the two numbers that matter are held against
the plan: the frame must be the one the record would state, and the length must be within one frame
at the record's rate. The allowance is the frame grid's rather than a fudge - a container's duration
is a float, and the last frame's presentation time is the sum of the ones before it - and beyond it
the export fails rather than write a record a film does not answer to. `preview` is not measured: it
writes no record and claims nothing.

The argv is built from the plan rather than from the flags: one input per scene - a colour for a drawn
scene, a still looped for its length for an image - one input per audio track, a `-filter_complex`
graph that fits every frame to the ratio and draws the fades, the words on a card and the kit's end
card, `-map [v]`, and the output last. A film with no audio track is encoded `-an`; one with a track
maps `[a]` at `aac` `192k`.
The video is `libx264` in `yuv420p`, `+faststart`, closed at the length the plan reports with `-t` - a
length that counts the cut, the fades and the card - so a music bed longer than the film cannot make a
longer film. A delivery encodes `medium` at `crf 20`.

A picture of another shape fills the frame with itself. Every scene is still fitted inside the frame
rather than cropped, because a screenshot has to stay readable, but the room the fit leaves is a copy
of the same picture scaled to cover the frame, blurred at `FILL_BLUR_SIGMA` (`20`) and dimmed by
`FILL_DIM` (`-0.08`), with the whole picture laid over it. A drawn card keeps the flat colour, because
there is no picture behind it, and a source that already matches the frame draws the copy behind
itself and the frame is the picture it was. The blur is the treatment a social edit gives a source of
another shape; the bars it replaces are what a phone reads as a re-upload.

A render command line is budgeted at `ARGV_BUDGET_CHARS` characters - `8191`, the Windows `cmd.exe`
limit - and a film whose argv measures over it is refused before the program is started, naming the
length measured. While the inline graph fits under `SAFE_ARGV_CHARS` (`4096`) the graph rides in the
argv as `-filter_complex`; over that, it is written beside the film as `<film>.filter_complex.txt`
and handed over as `-/filter_complex <file>`, because ffmpeg removed `-filter_complex_script`. The
graph file is the same text either way and is removed when the run ends.

A delivery levels its mix through `loudnorm` in one pass to the `-14` LUFS target
(`LOUDNESS_TARGET_LUFS` in `src/quality.js`) with a `-1` dBTP true-peak ceiling
(`TRUE_PEAK_CEILING_DB` in `src/render.js`), and the delivery record keeps the loudness the finished
film measured as `loudness_lufs`. A preview is not levelled: it is the cut as it was drawn, and the
two are never confused for a delivery.

A render that fails removes the output it started, so the file a person opens is always a film that
finished. An export from an earlier run is left where it is, because comparing the next attempt
against it is the point of exporting again.

### What the suite renders

The rest of the renderer's tests read the argv it would be handed. `test/render.test.js` runs a script
written into the project, which is what proves the graph's text, the quoting of a failure and every
state a run can end in, on every platform, without a video tool installed anywhere the suite runs.

`test/fixtures.test.js` runs the program itself, because a graph is a claim until something parses it.
The film it exports is built out of nothing: a source made by `lavfi`'s colour input, which takes the
same colour, size, rate and length a drawn scene is given, so no binary media enters the repository and
nothing is downloaded to make one. It then states that the delivery exists, holds bytes, and lasts
within one frame of the length the cut asks for - measured by the probe rather than read from the
record, so a record is not the witness to its own claim.

On a machine with no `ffmpeg` that test skips and says what it did not prove, and the suite still exits
0. That is what keeps `npm test` a gate a stranger can run. The published job is where the graph is
parsed on every push, and it installs the pair for exactly that reason.

### The delivery record

A finished export writes it, and it is stated once, under `## Exports`: the film, the record beside it
and the caption file are one delivery, and this section is where the film is drawn rather than where
its record is read.

## The YAML subset

The three files are YAML in a subset, and the subset is closed. A construct outside it is refused
with the line that carried it, and never guessed at. That is not strictness for its own sake: a
`generate` run flips a scene's `visual.status` inside a `storyboard.yaml` a person hand-edited, so
the reader has to give that file back as it found it. `stringify(parse(text))` is the same text,
down to the quoting the author chose, the blank lines between sections and any comment they left,
because a file that came back reformatted is a whole-file diff in which nobody can see the one word
that changed.

The one exception is the line ending, and it is deliberate: `\r\n` is read as `\n`, so a tree
checked out with `core.autocrlf` on Windows does not diff every line of every project file.

### Read

| Construct | Written as | What the reader keeps |
|---|---|---|
| `block mappings` | `key: value`, one space after the colon | The key order, and the column each key starts at. |
| `block sequences` | `- value`; `- key: value` when the dash carries the item's first key | The item order, and whether the dash carried the key. |
| `nested blocks` | a mapping or a sequence inside either one | Which of the two each level is, and the column it sits at. |
| `plain scalars` | `unquoted text` | The characters as written: one that carries `: ` or ` #` has to be quoted, because the subset reads those as structure. |
| `double-quoted scalars` | `"text"` | The quotes, and the escapes that read back as the same two characters: `\"`, `\\`, `\n`, `\t`, `\r`, `\0`. |
| `single-quoted scalars` | `'text'`, with `''` for an apostrophe | The quotes, so a value that carries one comes back with one. |
| `integers and decimals` | `42`, `-1`, `0.5` | The number as written; nothing else that looks numeric is coerced, and a leading zero is refused rather than trimmed. |
| `booleans` | `true`, `false` | The boolean, in the lowercase the writer prints. |
| `comments` | `# a line of its own` | The line, in the place and at the column the author put it. |
| `blank lines` | an empty line | The line, wherever the author left one. |
| `windows line endings` | `\r\n` | Read as `\n` and written back as `\n`, the exception below. |

### Refused

| Construct | Written as | Why it is refused |
|---|---|---|
| `tab indentation` | a tab where the indent goes | A tab is not a column, and the writer indents with spaces: a line it could not place is a line it would have to move. |
| `trailing whitespace` | a line ending in a space | The writer does not print it, so the reader refuses rather than trims. |
| `document markers` | `---`, `...` | One document per file, so a marker says nothing the file does not already say. |
| `flow collections` | `{}`, `[]` | A block that also fits on one line is a second way to write the same thing, and two ways to write one thing are two ways to diff it. |
| `block scalars` | `\|`, `>` | A value that spans lines has no line of its own in these files. |
| `anchors, aliases and tags` | `&`, `*`, `!` | Every value is written where it is read, so an alias would be a reference a person has to follow. |
| `reserved indicators` | `%`, `@`, `?`, and a backtick | Outside the subset: the refusal names the one it met rather than taking it as text. |
| `duplicate keys` | one key twice in a block | The second would have to win, and the first is what the author wrote. |
| `a key with no value` | a bare `key:` with no indented block under it | Absent is absent: a field with nothing to say takes no line, so a line with nothing after the colon is a value nobody stated. |
| `null` | `null`, `~` | Nothing in these files is written as a null; a value that is not there is a key that is not there. |
| `a comment after a value` | `key: value # note` | The value and the note would have to be told apart on the way out, and only the author knows where the value ended. |
| `two spaces after a colon` | `key:  value` | The one space is the shape the writer prints, so a second would be a difference it had to erase. |
| `an unterminated or unknown-escaped quote` | `"text`, `"a\q"` | The reader will not guess where a string ends, or what an escape was meant to be. |
| `a scalar the writer would print differently` | `"b\/c"`, and anything else the writer would not repeat exactly | Refusing is what keeps the round trip honest: better to name the line than to hand back a file that changed. |

The two lists above are the reader's own, in its order, and the refusal a person meets names a
construct the way this page names it. That is what the lists are for - the reader's error is the
sentence the table promised, so a construct can only be added by adding the row that explains it.
