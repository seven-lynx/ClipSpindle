// A project is a directory: `project.yaml`, an optional `storyboard.yaml`, an optional
// `edit/rough-cut.yaml`, and the media those files name by project-relative path.
//
// Three parts, and the difference between them is the whole point of this module:
//
//   readProject     the files a person wrote, as the plain data they hold, plus every media
//                   reference resolved against the project directory. A file that cannot be read,
//                   that the YAML subset refuses, or that states a `schema_version` this build does
//                   not read is a `ProjectError` naming the file - the reader cannot hand a caller
//                   half a project and let it guess at the rest.
//   validateProject what is wrong with what was read: findings returned as data, in file order,
//                   never a throw. `validate` has to report three faults at once, and "the
//                   duration is zero" is not an exceptional condition - it is the answer.
//   writeText       the one way a file this module has named reaches the disk: written beside it, then
//                   moved onto it, so a reader gets the file before the write or the file after it and
//                   never the half between. The log is the one exception, and it says so where it is.
//
// Media is never copied into a structured file, so every path here is project-relative and the
// project survives being moved. A reference that is absolute, or that climbs out with `..`, is
// marked `outside` rather than resolved into something outside the project and trusted.
//
// This module reads no file of its own choosing and no flag. `src/` is the engine, the CLI is one
// caller of it, and a future GUI is a second caller rather than a second pipeline.

import { createHash } from 'node:crypto';
import {
  closeSync,
  fsyncSync,
  openSync,
  readFileSync,
  readSync,
  renameSync,
  rmSync,
  statSync,
  writeSync,
} from 'node:fs';
import { isAbsolute, join, relative as relativeTo, resolve } from 'node:path';

import {
  APPROVAL_KEY,
  SCHEMA_VERSION,
  VISUAL_TYPES,
  approvalValue,
  convertCut,
  cutRate,
  rateOf,
  unsupportedVersion,
} from './formats.js';
import { YamlError, parse, toValue } from './yaml.js';

/** The three files a project is made of, at the paths `docs/formats.md` gives them. */
export const PROJECT_FILE = 'project.yaml';
export const STORYBOARD_FILE = 'storyboard.yaml';
export const ROUGH_CUT_FILE = 'edit/rough-cut.yaml';

/**
 * The ratios an export may ask for.
 *
 * The list is closed for the same reason `VISUAL_TYPES` is: the assembler either knows how to fill
 * a frame this shape or it does not. `docs/formats.md`'s `## Aspect ratios` carries the same six, in
 * the order written here, and `test/formats.test.js` holds the two copies against each other - so a
 * ratio added to one and not the other fails the suite rather than going quiet.
 */
export const ASPECT_RATIOS = Object.freeze(['16:9', '9:16', '1:1', '4:5', '4:3', '3:4']);

/**
 * The two words a voice command is told by: the scene's own text and the file to write.
 *
 * They are the whole interface between a project and the program that speaks, so they are stated once
 * here and read by both the report and the run - `validateProject` refuses a command naming neither,
 * and `src/voice.js` fills them for each scene. A third would be a second contract.
 *
 * The words carry their braces because that is how they are written in `project.yaml`: a placeholder
 * a person can see is one a program can be handed, and shell substitution is not involved - the
 * engine replaces the two strings itself, once each, and starts no shell to do it.
 */
export const VOICE_PLACEHOLDERS = Object.freeze(['{text}', '{output}']);

/**
 * A directory that is not a usable project, or a file the reader cannot hand back.
 *
 * A YAML refusal keeps its `line`, so a person is still told which line to fix, and carries the
 * original error as `cause`.
 */
export class ProjectError extends Error {
  constructor(message, cause) {
    super(message, cause === undefined ? undefined : { cause });
    this.name = 'ProjectError';
    if (cause && typeof cause.line === 'number') this.line = cause.line;
  }
}

/**
 * The one way text this module named reaches the disk: written beside the file, then moved onto it.
 *
 * A caller that opens `edit/rough-cut.yaml` and writes into it has made a promise it cannot keep: a
 * process killed between the open and the flush leaves half a cut, and the half that survives is the
 * half the next command tries to parse - a YAML error where a film used to be. So the whole text goes
 * to a temporary in the target's own directory, which keeps the two on one filesystem and makes the
 * move a rename rather than a copy, and the rename is what publishes it. A reader sees the file
 * before the write or the file after it, and no third state in between.
 *
 * The file is flushed before the move: a rename can land a name ahead of the bytes it is meant to
 * name, which is the same torn document arriving a moment later. The temporary is `${path}.tmp`, so
 * a caller can look for it and find it gone - it is removed on every path that does not publish, and
 * the removal is best effort because a directory wearing that name is not this writer's to delete.
 *
 * No directory is made. A path whose parent is not there fails with the `ENOENT` a plain write fails
 * with, because a writer that invents the tree around a file hides the typo that put the file there.
 *
 * The published file lands with the mode a plain write leaves - `0o666`, less the umask of the machine
 * that wrote it - because this promise is about when the bytes arrive rather than about who may read
 * them: the delivery's `.srt` is written here too, and a player, an upload form and a translator read
 * it, none of which is the process that wrote it. A rewrite lands with that mode rather than the one
 * the earlier file carried, since the rename publishes the temporary and not the name it replaced.
 *
 * The move itself is `renameIntoPlace`, and it waits out a refusal (#28): on Windows a destination a
 * scanner has just opened answers EPERM for the moment the hold lasts, and a gate that goes red on a
 * moment is a gate nobody trusts. The wait is bounded, and so is the patience - a refusal that
 * outlasts the retries is a real bug and is thrown, not waited out again.
 */
export function writeText(path, text) {
  if (typeof text !== 'string') {
    throw new TypeError(`a project file is text, and a ${typeof text} is not`);
  }

  const temporary = `${path}.tmp`;
  let published = false;

  try {
    const handle = openSync(temporary, 'w', 0o666);

    try {
      writeSync(handle, text);
      fsyncSync(handle);
    } finally {
      closeSync(handle);
    }

    renameIntoPlace(temporary, path);
    published = true;
  } finally {
    if (!published) {
      try {
        rmSync(temporary, { force: true });
      } catch {
        // A path wearing the temporary's name that is not a file was never this writer's to remove.
      }
    }
  }
}

/** The refusals that mean "held for the moment" rather than "cannot be done". */
const TRANSIENT_RENAME_CODES = new Set(['EPERM', 'EACCES', 'EBUSY']);

/**
 * Rename `from` onto `to`, waiting out a refusal that reads as a momentary hold.
 *
 * A file on Windows can be renamed only while nothing holds its name open without delete sharing,
 * and the holder is usually a scanner reading the file the previous write just published - the
 * window is milliseconds wide. `fs.renameSync` has no replace-with-retry behaviour of its own, so
 * the retry lives here: `attempts` tries in all, the wait between them doubling from `delayMs`, and
 * a code outside `TRANSIENT_RENAME_CODES` throws on the first answer because waiting would be the
 * writer inventing a bug a moment later. The total wait is under a second, which is what the hold
 * costs; the caller that wants the file renamed gets it, and the caller whose rename truly cannot
 * land gets the error either way.
 *
 * `rename` and `wait` are the seam the tests write through: an EPERM hold cannot be forced
 * portably, and a suite that slept through real backoff would be a slow suite for one test.
 */
export function renameIntoPlace(from, to, { rename = renameSync, wait, attempts = 6, delayMs = 25 } = {}) {
  let delay = delayMs;

  for (let tried = 1; ; tried += 1) {
    try {
      rename(from, to);
      return;
    } catch (error) {
      if (!TRANSIENT_RENAME_CODES.has(error?.code) || tried >= attempts) throw error;
      (wait ?? defaultWait)(delay);
      delay *= 2;
    }
  }
}

/** Sleep in milliseconds without a timer, in code that has no await to return to. */
function defaultWait(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

/**
 * Read one project file as plain data, or `undefined` when it is not there.
 *
 * Absent is the caller's decision: `project.yaml` is required and a missing one is an error, while
 * a project halfway through planning has no storyboard yet and that is a state to report, not one
 * to refuse.
 *
 * A file stating a `schema_version` above this build's is a `ProjectError` and not a tree, for the
 * reason the header gives: the fields such a file carries are ones nothing here has a name for, so
 * reading it as this version would be a rewrite that drops them.
 */
function readTree(dir, file) {
  let text;
  try {
    text = readFileSync(join(dir, file), 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') return undefined;
    throw new ProjectError(`${file}: ${error.message}`, error);
  }

  let data;
  try {
    data = toValue(parse(text));
  } catch (error) {
    if (error instanceof YamlError) throw new ProjectError(`${file}: ${error.message}`, error);
    throw error;
  }

  const refused = versionRefusal(file, data);
  if (refused !== null) throw new ProjectError(refused);
  return data;
}

/**
 * The sentence a file stating a version this build does not read earns, or `null` when it reads.
 *
 * Both numbers are in it - the version the file states and the one this build writes - because the
 * person reading it has to decide whether to update the tool or to open the project with the build
 * that wrote it, and a refusal naming one number leaves them guessing at the other.
 *
 * Exported because `src/storyboard.js` reads `storyboard.yaml` through its own door - the tree an
 * edit prints the file back from - and one file refused in two wordings would be two rules.
 */
export function versionRefusal(file, data) {
  const stated = unsupportedVersion(data);
  if (stated === null) return null;
  return (
    `${file}: schema_version ${stated} is newer than ${SCHEMA_VERSION}, the version this build ` +
    'writes - open the project with the ClipSpindle that wrote it'
  );
}

/**
 * The name a finding - and a `status` row - uses for a scene: its stable id, or its position when
 * it has none. Exported so the two reports name a scene the same way instead of each spelling it.
 */
export function sceneLabel(scene, index) {
  return typeof scene?.id === 'string' && scene.id !== '' ? scene.id : `scenes[${index}]`;
}

/**
 * What planned the storyboard: the file it was read from and which kind of input it was, as the
 * board states them under `source`.
 *
 * `{ file, kind }`, with `file` the name the run read and `kind` either `brief` or `script`, or
 * `null` for a storyboard that states no source - every one written before the key existed. That
 * one is shown as the brief's, because `brief.md` was the only input the planner had when it was
 * written, but it is `null` here rather than a filled-in brief so `plan` can tell a file that never
 * said who planned it from one that did. A storyboard is never refused for the absence it cannot
 * help; the file that is in the way is refusal enough.
 *
 * Exported because `src/status.js` reports it and `src/planner.js` refuses over it, and one key read
 * two ways would be two rules.
 */
export function plannedSource(storyboard) {
  const stated = storyboard?.source;
  if (stated === null || typeof stated !== 'object' || Array.isArray(stated)) return null;

  const file = typeof stated.file === 'string' && stated.file !== '' ? stated.file : null;
  const kind = typeof stated.kind === 'string' && stated.kind !== '' ? stated.kind : 'brief';
  return { file, kind };
}

/** One media reference, resolved against the project directory and marked if it leaves it. */
function mediaEntry(dir, file, scene, field, reference) {
  const absolute = resolve(dir, reference);
  const back = relativeTo(dir, absolute);
  return {
    file,
    scene,
    field,
    relative: reference,
    absolute,
    outside: back.startsWith('..') || isAbsolute(back),
  };
}

/**
 * Every media path the project names, in the order the files name it.
 *
 * A scene with no `source` contributes nothing: a `placeholder` and a `title_card` carry no media,
 * and a `generated_video` that is still `planned` has not been given a path yet. `brand_assets` is
 * a directory rather than a file and is left to the step that resolves it. `generation.reference`
 * is media like any other path here - the picture every generated shot answers to - and a reference
 * that has gone missing is the same `asset-missing` finding a source file gets, because a shot made
 * against nothing is a character that drifted.
 */
function collectMedia(dir, project, storyboard, roughCut) {
  const media = [];
  const scenes = Array.isArray(storyboard?.scenes) ? storyboard.scenes : [];

  const reference = project?.generation?.reference;
  if (typeof reference === 'string' && reference !== '') {
    media.push(mediaEntry(dir, PROJECT_FILE, null, 'generation.reference', reference));
  }

  scenes.forEach((scene, index) => {
    const source = scene?.visual?.source;
    if (typeof source === 'string' && source !== '') {
      media.push(mediaEntry(dir, STORYBOARD_FILE, sceneLabel(scene, index), 'visual.source', source));
    }
  });

  for (const field of ['narration', 'music']) {
    const reference = roughCut?.audio?.[field];
    if (typeof reference === 'string' && reference !== '') {
      media.push(mediaEntry(dir, ROUGH_CUT_FILE, null, `audio.${field}`, reference));
    }
  }

  const cues = Array.isArray(roughCut?.sfx) ? roughCut.sfx : [];
  cues.forEach((cue, index) => {
    const reference = cue?.file;
    if (typeof reference === 'string' && reference !== '') {
      media.push(mediaEntry(dir, ROUGH_CUT_FILE, null, `sfx[${index}].file`, reference));
    }
  });

  return media;
}

/**
 * The cut as this build reads it: frames, and the rate they are counted at - or `undefined` when the
 * project has no cut at all, which is a state rather than a fault.
 *
 * A cut states the rate its own numbers are counted at, because two rates are two grids: a cut written
 * while the project drew at `24` and read by a project that now draws at `30` is a film re-timed by the
 * difference, and a reader that quietly used the project's number would be the one doing it. So a cut
 * at this build's version is read only when the two agree, and a cut at `1` - which states no rate and
 * no length of its own - is converted once, at the rate the project states.
 *
 * The refusals live here, beside `versionRefusal`, for the reason that one does: every caller reads a
 * project through this door, so the sentence a person meets is the same one whichever verb they ran.
 */
function readCut(root, project, storyboard) {
  const cut = readTree(root, ROUGH_CUT_FILE);
  if (cut === undefined) return undefined;

  const stated = cutRate(cut);
  const drawn = rateOf(project?.output?.fps);

  if (stated !== null && stated !== drawn) {
    throw new ProjectError(
      `${ROUGH_CUT_FILE}: fps ${stated} is not the rate ${PROJECT_FILE} states ` +
        `(${drawn === null ? 'none' : drawn}) - a cut counts its frames at the rate the film is ` +
        'drawn at, so assemble the cut again rather than reading one grid as the other',
    );
  }

  if (drawn === null) {
    throw new ProjectError(
      `${ROUGH_CUT_FILE}: holds a cut and ${PROJECT_FILE} states no output.fps - a cut places every ` +
        'scene on a frame, so the rate those frames are counted at is the project\'s to state',
    );
  }

  return convertCut({ cut, storyboard, fps: drawn });
}

/**
 * Load the project in `dir`.
 *
 * Returns `{ dir, project, storyboard, roughCut, media }`: `dir` absolute, the three files as the
 * data they hold, and `media` holding each reference as written, the path it resolves to, and
 * whether it left the project. Nothing in the returned data is rewritten, so a storyboard can be
 * read, changed and written back without carrying fields that were never in it - with two
 * exceptions, and neither is a field: the cut is read as frames (`readCut`), because a file that
 * stated seconds would re-time the film by the rate on the way in; and a scene's status is read as
 * the bytes agree with it (`witnessed`), because `ready` is an approval and an approval that names
 * other bytes is not one. Both are readings of a value the file already holds rather than values
 * this module adds.
 *
 * Throws `ProjectError` for a directory that is not a project, for a file that will not read, for a
 * file stating a `schema_version` this build does not read, and for a cut whose rate is not the
 * project's - so every caller of this function, from `status` to the interface, reports one sentence
 * rather than a stack.
 */
export function readProject(dir) {
  const root = resolve(dir);
  const project = readTree(root, PROJECT_FILE);
  if (project === undefined) throw new ProjectError(`${root}: no ${PROJECT_FILE}`);

  const storyboard = readTree(root, STORYBOARD_FILE);
  const roughCut = readCut(root, project, storyboard);

  return {
    dir: root,
    project,
    storyboard: witnessed(root, storyboard) ?? null,
    roughCut: roughCut ?? null,
    media: collectMedia(root, project, storyboard, roughCut),
  };
}

/** Whether a resolved path is a file that is really there. */
function isFile(path) {
  try {
    return statSync(path).isFile();
  } catch {
    return false;
  }
}

/** The buffer an approval's digest is read in: one chunk at a time, so a long take is never held whole. */
const DIGEST_CHUNK = 64 * 1024;

/**
 * The absolute path a project-relative reference resolves to, or `null` when it leaves the project.
 *
 * The three lines `mediaEntry` splits into fields, for the callers that need only the answer: a path
 * that climbs out with `..` is not one this tool reads, so no approval ever names a file outside.
 */
function insideProject(dir, reference) {
  const absolute = resolve(dir, reference);
  const back = relativeTo(dir, absolute);
  return back.startsWith('..') || isAbsolute(back) ? null : absolute;
}

/** The `sha256` of a file, read in chunks: `sha256:<hex>`, which is the form an approval states. */
function digestOf(path) {
  const hash = createHash('sha256');
  const handle = openSync(path, 'r');

  try {
    const buffer = Buffer.allocUnsafe(DIGEST_CHUNK);
    let read = readSync(handle, buffer, 0, DIGEST_CHUNK, null);
    while (read > 0) {
      hash.update(buffer.subarray(0, read));
      read = readSync(handle, buffer, 0, DIGEST_CHUNK, null);
    }
  } finally {
    closeSync(handle);
  }

  return `sha256:${hash.digest('hex')}`;
}

/**
 * What approving the file a scene names would record now: its digest and its size, or `null` when
 * there is no such file to approve.
 *
 * `null` rather than a refusal, for the rule `readProject` follows for absence: a scene that names no
 * media, names one that is not there, or names one outside the project is a state the report already
 * has a sentence for (`asset-missing`, `asset-outside-project`). An approval invented for it would be
 * the record claiming a look nobody took.
 */
export function approvalFor(dir, reference) {
  if (typeof reference !== 'string' || reference === '') return null;

  const root = resolve(dir);
  const absolute = insideProject(root, reference);
  if (absolute === null) return null;

  let size;
  try {
    const stat = statSync(absolute);
    if (!stat.isFile()) return null;
    size = stat.size;
  } catch {
    return null;
  }

  return { digest: digestOf(absolute), bytes: size };
}

/**
 * Whether a recorded approval still names the bytes that are on disk.
 *
 * The size is read first and the digest only when it agrees, because a re-render or a replaced take
 * almost always lands a different number of bytes: the common case is one `statSync` per approved
 * scene rather than a whole file read.
 */
function approvalHolds(dir, reference, held) {
  if (typeof reference !== 'string' || reference === '') return false;

  const absolute = insideProject(dir, reference);
  if (absolute === null) return false;

  try {
    const stat = statSync(absolute);
    if (!stat.isFile() || stat.size !== held.bytes) return false;
  } catch {
    return false;
  }

  return digestOf(absolute) === held.digest;
}

/**
 * The storyboard as its scenes now stand, which is what an approval is about: a `ready` line is read
 * only when the approval it carries names the file that is there.
 *
 * Three answers, and every one of them a state `docs/formats.md` already defines. An approval that
 * still holds is `ready`. One whose file moved, went, or was replaced is `stale` - the asset is there
 * and the approval is of something else. A `ready` line carrying no approval at all is `needs_review`,
 * because the file exists and nobody has said they looked at it. Every other state is left exactly as
 * the file spells it: a scene that was never `ready` has nothing to check.
 *
 * A scene this does not touch comes back as the same object, so a caller comparing what it wrote with
 * what it read sees the difference rather than a rebuilt storyboard.
 */
function witnessed(dir, storyboard) {
  const scenes = Array.isArray(storyboard?.scenes) ? storyboard.scenes : null;
  if (scenes === null) return storyboard;

  let moved = false;
  const settled = scenes.map((scene) => {
    const visual = scene?.visual;
    if (visual?.status !== 'ready') return scene;

    const held = approvalValue(visual[APPROVAL_KEY]);
    if (held !== null && approvalHolds(dir, visual.source, held)) return scene;

    moved = true;
    return { ...scene, visual: { ...visual, status: held === null ? 'needs_review' : 'stale' } };
  });

  return moved ? { ...storyboard, scenes: settled } : storyboard;
}

/** A value as a message shows it: a string quoted, anything else as itself. */
function show(value) {
  return typeof value === 'string' ? `"${value}"` : String(value);
}

/**
 * What stands between this project and a successful run, as a list of findings.
 *
 * Findings, not an exception, for the reason the header gives: one run reports all of them. Each
 * carries a stable `code`, the file and scene it concerns where there is one, the value at fault,
 * and a `message` a caller prints verbatim - paths included, so a person is told where to look.
 *
 * Order is fixed, so a change in the project moves one line of output rather than shuffling the
 * report: the project's own settings first, then each scene in storyboard order (its visual, then
 * its duration), then every media path in the order the files name it.
 *
 * Takes what `readProject` returned. It reads nothing of its own and changes nothing it was handed.
 */
export function validateProject(loaded) {
  const findings = [];
  const { project, storyboard, media } = loaded;
  const scenes = Array.isArray(storyboard?.scenes) ? storyboard.scenes : [];

  const ratio = project?.output?.aspect_ratio;
  if (!ASPECT_RATIOS.includes(ratio)) {
    findings.push({
      code: 'aspect-ratio-unsupported',
      file: PROJECT_FILE,
      field: 'output.aspect_ratio',
      ratio: ratio ?? null,
      message:
        ratio === undefined
          ? `${PROJECT_FILE}: output.aspect_ratio is missing - an export needs one of ${ASPECT_RATIOS.join(', ')}`
          : `${PROJECT_FILE}: output.aspect_ratio ${show(ratio)} is not one of ${ASPECT_RATIOS.join(', ')}`,
    });
  }

  // The pair a `local` run needs is stated by `generation.local`, and a block no run can read is a
  // finding rather than a throw, for the reason the header gives: a project a person can repair is
  // reported, and only an argument a developer got wrong is a bug. Whether the file and the program
  // are on this machine is `validate`'s question - this one says what the project may state.
  const local = project?.generation?.local;

  const invalid = (code) => (field, value, wanted) =>
    findings.push({
      code,
      file: PROJECT_FILE,
      field,
      value: value ?? null,
      message: `${PROJECT_FILE}: ${field} is ${show(value ?? null)}, not ${wanted}`,
    });

  // Two programs a project may name, two registers: a field at fault says which of the two it belongs
  // to, and the shape is one sentence rather than one per block.
  const wrong = invalid('generation-local-invalid');
  const wrongVoice = invalid('generation-voice-invalid');

  if (local !== undefined) {
    if (local === null || typeof local !== 'object' || Array.isArray(local)) {
      wrong('generation.local', local, 'a block holding a model and a runtime');
    } else {
      const named = (field, value, wanted) => {
        if (typeof value !== 'string' || value === '') wrong(field, value, wanted);
      };

      named('generation.local.model.name', local.model?.name, 'the name an asset record carries');
      named('generation.local.model.file', local.model?.file, 'the file the weights are in');
      named(
        'generation.local.runtime.command',
        local.runtime?.command,
        'the program that runs the model, as a name on PATH or a path',
      );

      const args = local.runtime?.args;
      if (args !== undefined && !(Array.isArray(args) && args.every((arg) => typeof arg === 'string'))) {
        wrong('generation.local.runtime.args', args, 'a list of words, one to a line');
      }
    }
  }

  // The voice is the second program a project may name, and it is checked here for the reason the pair
  // above is: a block a person can repair is reported, and only an argument a developer got wrong is a
  // bug. Its places are the same shape under `generation-voice-invalid`, so a reader can tell which of
  // the two programs a field belongs to without reading the sentence.
  const voice = project?.generation?.voice;

  if (voice !== undefined) {
    if (voice === null || typeof voice !== 'object' || Array.isArray(voice)) {
      wrongVoice('generation.voice', voice, 'a block holding a runtime and the numbers that bound a run');
    } else {
      const speaks = (field, value, wanted) => {
        if (typeof value !== 'string' || value === '') wrongVoice(field, value, wanted);
      };

      speaks(
        'generation.voice.runtime.command',
        voice.runtime?.command,
        'the program that speaks, as a name on PATH or a path',
      );

      const voiceArgs = voice.runtime?.args;
      if (
        voiceArgs !== undefined &&
        !(Array.isArray(voiceArgs) && voiceArgs.every((arg) => typeof arg === 'string'))
      ) {
        wrongVoice('generation.voice.runtime.args', voiceArgs, 'a list of words, one to a line');
      }

      const timeout = voice.timeout_ms;
      if (timeout !== undefined && !(Number.isInteger(timeout) && timeout > 0)) {
        wrongVoice('generation.voice.timeout_ms', timeout, 'a whole number of milliseconds above zero');
      }

      const retries = voice.retries;
      if (retries !== undefined && !(Number.isInteger(retries) && retries >= 0)) {
        wrongVoice('generation.voice.retries', retries, 'a whole number of further attempts, zero included');
      }

      // A command that names neither placeholder is refused here rather than at the first scene: a
      // program that cannot be told what to say would be started once per scene to write nothing, and
      // the block is read before any scene runs. A command that is not a word at all is the finding
      // above, and a person told to fix one field does not need a second line about it.
      if (typeof voice.runtime?.command === 'string' && voice.runtime.command !== '') {
        const line = [voice.runtime.command, ...(Array.isArray(voiceArgs) ? voiceArgs : [])].join(' ');
        const named = VOICE_PLACEHOLDERS.filter((placeholder) => line.includes(placeholder));

        if (named.length === 0) {
          findings.push({
            code: 'generation-voice-invalid',
            file: PROJECT_FILE,
            field: 'generation.voice.runtime.command',
            value: voice.runtime.command,
            message:
              `${PROJECT_FILE}: generation.voice.runtime.command names neither ` +
              `${VOICE_PLACEHOLDERS.join(' nor ')} - a program that is not told what to say would be ` +
              'started once per scene to write nothing',
          });
        }
      }
    }
  }

  scenes.forEach((scene, index) => {
    const label = sceneLabel(scene, index);
    const visual = scene?.visual;
    const type = visual?.type;

    if (!VISUAL_TYPES.includes(type)) {
      findings.push({
        code: 'visual-type-unknown',
        file: STORYBOARD_FILE,
        scene: label,
        type: type ?? null,
        message: visual
          ? `${STORYBOARD_FILE}: ${label} visual.type ${show(type)} is not a visual type`
          : `${STORYBOARD_FILE}: ${label} has no visual`,
      });
    }

    const duration = scene?.duration_seconds;
    if (typeof duration !== 'number' || !Number.isFinite(duration) || duration <= 0) {
      findings.push({
        code: 'duration-invalid',
        file: STORYBOARD_FILE,
        scene: label,
        duration: duration ?? null,
        message:
          duration === undefined
            ? `${STORYBOARD_FILE}: ${label} has no duration_seconds`
            : `${STORYBOARD_FILE}: ${label} duration_seconds ${show(duration)} is not a positive number of seconds`,
      });
    }
  });

  for (const entry of media ?? []) {
    const where = entry.scene === null ? entry.field : `${entry.scene} ${entry.field}`;

    if (entry.outside) {
      findings.push({
        code: 'asset-outside-project',
        file: entry.file,
        scene: entry.scene,
        field: entry.field,
        path: entry.relative,
        message: `${entry.file}: ${where} ${show(entry.relative)} leaves the project - media is named by project-relative path`,
      });
      continue;
    }

    if (!isFile(entry.absolute)) {
      findings.push({
        code: 'asset-missing',
        file: entry.file,
        scene: entry.scene,
        field: entry.field,
        path: entry.relative,
        message: `${entry.file}: ${where} ${show(entry.relative)} is not a file`,
      });
    }
  }

  return findings;
}
