// The voice: the second program a project may name, and the walk that hands it one scene's words at a
// time.
//
// Five decisions hold the module together:
//
//   the block is the interface   `generation.voice` states a command, its arguments and the numbers
//                                that bound a run, and `voiceFor` reads it - refusing a line that
//                                names neither `{text}` nor `{output}` before any scene is spoken,
//                                because a program that cannot be told what to say would otherwise be
//                                started once per scene to write nothing.
//   the words are filled here    `{text}` becomes the scene's narration and `{output}` the file it is
//                                written to, replaced once each in the command and in every argument.
//                                No shell is started to do it, so a caption holding a quote or a
//                                semicolon is one argument rather than three, and nothing a project
//                                says can be read as a second command.
//   a scene says its own words   `generate` fills pictures and this fills sound from the same
//                                storyboard: a scene that states `narration` is spoken, and a scene
//                                that says nothing is left alone rather than given silence - a silent
//                                file and no file are the same to a renderer, and only one of them is
//                                honest about it.
//   one failure is the run's     a program that exits non-zero is tried again the number of times the
//                                block states, each try an event the caller can log, and the last one
//                                raises. A scene whose audio is missing is a film timed to a guess
//                                rather than one scene of many gone wrong, which is why this is a
//                                refusal and `generate` wraps it as a `GenerationError`.
//   a stop is not a failure      a cancel asked for between scenes stops the walk; one asked for
//                                during a scene kills the child and keeps no partial file. Either way
//                                the walk comes back `cancelled` rather than throwing, so the job that
//                                asked reads `cancelled` and not `failed`.
//
// The audio lands where the project reads it from - `assets/audio/`, the directory `init` makes -
// named after the scene and written with the extension a renderer takes, and the report spells the
// path the way the project does.
//
// This module reads no flag and no `process.argv`, for the reason `src/generate.js` gives: the CLI is
// one caller of the engine, a job is another, and a GUI is a third.

import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import { CancelledError, SCENE_ID } from './backends/index.js';
import { DEFAULT_CALL_LIMIT_MS, findCommand } from './backends/local.js';
import { ExportError, findProbe, measureSeconds } from './export.js';
import { MEASURED_FLAG_KEY, MEASURED_SECONDS_KEY } from './formats.js';
import { VOICE_PLACEHOLDERS, sceneLabel } from './project.js';
import { updateScene } from './storyboard.js';

/** Where a spoken scene is written, as `docs/formats.md` spells it. */
export const AUDIO_DIRECTORY = 'assets/audio';

/**
 * The extension a spoken scene is written with.
 *
 * Stated by the engine rather than by the block because two other readers depend on it: `ffprobe`
 * measures the file and the renderer plays it, and both are asked for a name rather than a guess.
 */
export const VOICE_EXTENSION = 'wav';

/** The limit one spoken scene is held to when the block states none: the hour a generator's call is. */
export const DEFAULT_VOICE_LIMIT_MS = DEFAULT_CALL_LIMIT_MS;

/** The further attempts a refused scene gets when the block states none. */
export const DEFAULT_VOICE_RETRIES = 0;

/** The milliseconds between two looks at a cancel marker while a program is speaking. */
const CANCEL_POLL_MS = 100;

/** The last lines of a program's own words a refusal keeps. */
const TAIL_LINES = 5;

/**
 * A voice a run cannot use, and why.
 *
 * A refusal rather than a `TypeError`, for the split the rest of the engine draws: a block that names
 * no command, a command this machine does not have and a program that exits non-zero are things the
 * person who owns the project can see and act on. `src/generate.js` wraps it as a `GenerationError`,
 * so a caller's vocabulary of refusals does not grow a second name for the same event.
 */
export class VoiceError extends Error {
  constructor(message, cause) {
    super(message, cause === undefined ? undefined : { cause });
    this.name = 'VoiceError';
  }
}

/** A value as a message shows it: a string quoted, anything else as itself, nothing as a word. */
function show(value) {
  if (value === undefined) return 'nothing';
  return typeof value === 'string' ? JSON.stringify(value) : String(value);
}

/** A limit as a person reads it, the way `src/backends/local.js` says its own. */
function limitWords(limitMs) {
  if (limitMs < 60_000) return `${limitMs} ms`;
  if (limitMs % 3_600_000 === 0) {
    const hours = limitMs / 3_600_000;
    return `${hours} hour${hours === 1 ? '' : 's'}`;
  }
  const minutes = Math.round(limitMs / 60_000);
  return `${minutes} minute${minutes === 1 ? '' : 's'}`;
}

/**
 * The voice the project names, or `null` where it names none.
 *
 * Shape is `validateProject`'s question and it has already answered it: what is left here is the
 * question a run cannot proceed without - a program to start, and a line that says where the words go
 * and what to write. Both are refused rather than defaulted, because a defaulted command is a program
 * nobody named and a defaulted placeholder is a scene spoken into nothing.
 *
 * The leaves a block may state are `runtime.command` and `runtime.args`, with `timeout_ms` and
 * `retries` as the numbers that bound a run; a value outside that shape is the report's finding, and
 * is taken here as the default rather than refused twice.
 */
export function voiceFor(project) {
  const voice = project?.generation?.voice;
  if (voice === undefined || voice === null) return null;

  const command =
    typeof voice?.runtime?.command === 'string' && voice.runtime.command !== ''
      ? voice.runtime.command
      : null;

  if (command === null) {
    throw new VoiceError(
      'generation.voice names no runtime.command - a run starts one program and it has to be named',
    );
  }

  const args = Array.isArray(voice.runtime?.args) ? voice.runtime.args.map(String) : [];
  const line = [command, ...args].join(' ');
  const named = VOICE_PLACEHOLDERS.filter((placeholder) => line.includes(placeholder));

  if (named.length === 0) {
    throw new VoiceError(
      `generation.voice.runtime.command names neither ${VOICE_PLACEHOLDERS.join(' nor ')} - a program ` +
        'that is not told what to say would be started once per scene to write nothing',
    );
  }

  const timeout_ms =
    Number.isInteger(voice?.timeout_ms) && voice.timeout_ms > 0 ? voice.timeout_ms : DEFAULT_VOICE_LIMIT_MS;
  const retries =
    Number.isInteger(voice?.retries) && voice.retries >= 0 ? voice.retries : DEFAULT_VOICE_RETRIES;

  return { command, args, timeout_ms, retries };
}

/** The file a scene's voice lands in, as the project spells it: `assets/audio/<key>.wav`. */
export function audioFile(key) {
  return `${AUDIO_DIRECTORY}/${key}.${VOICE_EXTENSION}`;
}

/** The same file as a path on this machine, for a program to write and a probe to read. */
export function audioPath(dir, key) {
  return join(dir, AUDIO_DIRECTORY, `${key}.${VOICE_EXTENSION}`);
}

/** The record beside it, holding what made the speech: `assets/audio/<key>.json`. */
export function voiceFile(key) {
  return `${AUDIO_DIRECTORY}/${key}.json`;
}

/** The same record as a path on this machine. */
export function voicePath(dir, key) {
  return join(dir, AUDIO_DIRECTORY, `${key}.json`);
}

/**
 * The key a scene's audio is named by: what made it, as one hash.
 *
 * Three facts and nothing else - the words, the program, and the words it is handed, which is where
 * a rate lives (`-s 175` is in `args`). Two scenes that state the same three start one program
 * because they resolve to one key, and a caption edited by one letter resolves to another, so it is
 * spoken again even when its length would not have changed. A scene's id is deliberately not in it:
 * reordering a film renames nothing on disk, and the key stays a fact about the speech rather than
 * about where it sits.
 *
 * The fields are joined with a character no narrator types and hashed with sha256, cut to twelve
 * hex characters - a name short enough for a Windows path and long enough that two lines of a film
 * do not collide.
 */
export function voiceKey({ text, voice }) {
  const material = [text, voice.command, ...voice.args].join('\u0000');
  return createHash('sha256').update(material, 'utf8').digest('hex').slice(0, 12);
}

/**
 * The scenes a walk speaks, and the ones it passes over with the reason.
 *
 * A scene is spoken because it states `narration`, whatever its visual is: a card says its words
 * aloud as surely as a shot does, and the cut is timed to what it hears. `ids` narrows the walk to
 * the scenes named, which is how one caption is recorded again on its own; a scene a caller did not
 * name is left out silently, because that is what naming scenes means.
 */
export function narratedScenes({ storyboard, ids = null } = {}) {
  if (ids !== null && !Array.isArray(ids)) {
    throw new TypeError(`ids is a list of scene ids, not ${show(ids)}`);
  }

  const scenes = Array.isArray(storyboard?.scenes) ? storyboard.scenes : [];
  const work = [];
  const skipped = [];

  scenes.forEach((scene, index) => {
    const label = sceneLabel(scene, index);
    if (ids !== null && !ids.includes(label)) return;

    const text = typeof scene?.narration === 'string' ? scene.narration.trim() : '';
    if (text === '') {
      skipped.push({ id: label, reason: `${label} states no narration - a scene with nothing to say is not given silence` });
      return;
    }

    if (typeof scene?.id !== 'string' || !SCENE_ID.test(scene.id)) {
      skipped.push({ id: label, reason: `${label} has no id an audio file can be named after - "scene-01" is` });
      return;
    }

    work.push({ id: scene.id, text });
  });

  return { work, skipped };
}

/** Replace the two words a command line states, once each, in one argument or in the command. */
function filled(word, { text, output }) {
  return word.split('{text}').join(text).split('{output}').join(output);
}

/** A record read back as data, or `null` when it is not one: a record that will not read is no record. */
function heldRecord(path) {
  try {
    const held = JSON.parse(readFileSync(path, 'utf8'));
    return held !== null && typeof held === 'object' && !Array.isArray(held) ? held : null;
  } catch {
    return null;
  }
}

/** The length a record holds, or `null` where it holds none. */
function measuredOf(record) {
  const value = record?.measured_seconds;
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : null;
}

/**
 * What a scene records about its audio, whether this run spoke it or found it already spoken.
 *
 * The file, always - so `assemble`, a page and a person can find the speech from the storyboard
 * alone - and the measured length when one is known, which is what a reuse copies out of the record
 * rather than probing the file a second time.
 */
function recordSpeech(dir, id, path, measured) {
  updateScene(dir, id, {
    'visual.audio': path,
    ...(measured === null
      ? {}
      : { [`visual.${MEASURED_SECONDS_KEY}`]: measured, [`visual.${MEASURED_FLAG_KEY}`]: true }),
  });
}

/**
 * Run the program once for one scene, and settle when it exits - or stop it when it has had its bound.
 *
 * The argv is the block's own: the command and each of its arguments, with the two words filled for
 * this scene and nothing added. `dir` is the project, so a relative path in the block resolves there
 * rather than in whatever directory the caller happened to be in - the rule every path in this engine
 * keeps. No shell is involved, because `filled` has already put each word into one element of the
 * vector.
 *
 * A cancel is looked for on a timer as well as on output, because a program that says nothing gives
 * no tick to hang the question on, and a stop that waits for the next scene is a stop that arrives
 * after the work it was asked to prevent.
 */
function speakOnce({ dir, voice, scene, output, cancel, limitMs }) {
  return new Promise((settle, refuse) => {
    let said = '';
    let buffer = '';
    let gaveUp = false;
    let stopping = false;

    const keep = (line) => {
      said = `${said}\n${line}`.split('\n').filter((part) => part !== '').slice(-TAIL_LINES).join('\n');
    };

    const told = { text: scene.text, output };
    const started = spawn(filled(voice.command, told), voice.args.map((arg) => filled(arg, told)), {
      cwd: dir,
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    });

    started.stdout.setEncoding('utf8');
    started.stdout.on('data', (chunk) => {
      buffer += chunk;
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';
      for (const line of lines) if (line.trim() !== '') keep(line.trim());
    });

    started.stderr.setEncoding('utf8');
    started.stderr.on('data', (chunk) => keep(chunk.trim()));

    // The clock the call is held to, cleared wherever the call settles: a timer still pending would
    // hold the run - and a test's process - open for the whole of a bound after the answer was known.
    const clock = setTimeout(() => {
      gaveUp = true;
      started.kill();
    }, limitMs);

    const watch =
      cancel === null
        ? null
        : setInterval(() => {
            if (!cancel.requested()) return;
            stopping = true;
            started.kill();
          }, CANCEL_POLL_MS);

    const stop = () => {
      clearTimeout(clock);
      if (watch !== null) clearInterval(watch);
    };

    started.on('error', (error) => {
      stop();
      refuse(new VoiceError(`${scene.id}: the program would not start - ${error.message}`, error));
    });

    started.on('close', (code) => {
      stop();
      if (buffer.trim() !== '') keep(buffer.trim());

      if (stopping) {
        refuse(
          new CancelledError(
            `cancelled: ${scene.id} - the program was stopped and no partial audio was kept`,
          ),
        );
        return;
      }

      if (gaveUp && code !== 0) {
        refuse(
          new VoiceError(
            `${scene.id}: the program did not answer within ${limitWords(limitMs)} - ` +
              `${said === '' ? 'it said nothing' : said}`,
          ),
        );
        return;
      }

      if (code !== 0) {
        refuse(
          new VoiceError(`${scene.id}: the program exited ${code} - ${said === '' ? 'it said nothing' : said}`),
        );
        return;
      }

      // An exit of zero with no file is the one failure a person cannot see in a log: the run would
      // go on to time a scene to audio nobody wrote.
      if (!existsSync(output)) {
        refuse(new VoiceError(`${scene.id}: the program exited 0 and wrote no ${audioFile(scene.id)}`));
        return;
      }

      settle();
    });
  });
}

/**
 * Speak every scene of `storyboard` that states narration, through the program `project` names.
 *
 * Returns `{ dir, voice, spoken, skipped, attempts, cancelled }`: the voice that was read (or `null`
 * for a project with none), each scene spoken with the path the project spells its audio by, the
 * scenes passed over with the reason, how many times a program was started - a retried scene is two -
 * and whether a stop cut the walk short. A refused scene raises rather than being recorded: the film
 * is timed to what this writes, so one scene nobody could speak is the whole run's answer, and
 * `src/generate.js` has one class for that.
 *
 * `onEvent` is handed `{ event, subject, detail }` as the walk reaches one, in the log's own
 * vocabulary - `stepped`, `retried`, `done` - so a job writes the lines it would write for a picture
 * without this module knowing a log exists. `cancel` is the marker a job holds
 * (`src/jobs/cancel.js`): it is asked between scenes and polled during one.
 *
 * A project that names no voice returns immediately with `voice: null`, which is every project
 * written before the block existed: the words are recorded by a person and the cut plays their file.
 */
export async function speakScenes({
  dir,
  project,
  storyboard,
  ids = null,
  onEvent = null,
  cancel = null,
  probe = undefined,
} = {}) {
  if (typeof dir !== 'string' || dir === '') {
    throw new TypeError('speakScenes needs dir: the project directory its audio is written into');
  }

  const voice = voiceFor(project);
  const report = { dir, voice, spoken: [], reused: [], skipped: [], attempts: 0, cancelled: false, measured: false };

  if (voice === null) return report;

  const { work, skipped } = narratedScenes({ storyboard, ids });
  report.skipped.push(...skipped);
  if (work.length === 0) return report;

  // The program is asked for before the first scene, for the reason `generate` asks `inspect` before
  // its queue: a machine without it would otherwise be told once per scene, in the program's own
  // words, what one sentence says here.
  if (findCommand(voice.command, { cwd: dir }) === null) {
    throw new VoiceError(
      `no program ${show(voice.command)} is on this machine - a run starts the program that speaks, ` +
        'so install it or name another',
    );
  }

  // The probe is the one an export measures a delivery with, and it is looked up once for the run.
  // `null` means this machine has none: the audio is still written and the cut keeps the length the
  // storyboard states, which is the tree a project without ffmpeg already lives in, and `validate`
  // has already named the absence rather than leaving it to a scene.
  const found = probe === undefined ? findProbe({ dir }) : probe;
  report.measured = found !== null;

  const marker = typeof cancel?.requested === 'function' ? cancel : null;
  const tell = (event, subject, detail) => {
    if (typeof onEvent === 'function') onEvent({ event, subject, detail });
  };

  for (const scene of work) {
    if (marker !== null && marker.requested()) {
      report.cancelled = true;
      report.skipped.push({ id: scene.id, reason: 'the run was cancelled before this scene' });
      break;
    }

    const key = voiceKey({ text: scene.text, voice });
    const relative = audioFile(key);
    const output = audioPath(dir, key);
    const record = voicePath(dir, key);

    // A key with its record beside it on disk is speech this project already has: no program is
    // started, and the measurement the record carries is what the scene is told. Deleting the record
    // - and nothing else - is how a person says "say that again": the audio is not removed first,
    // because a file that is about to be replaced is the one thing a cancelled run should find.
    if (existsSync(output) && existsSync(record)) {
      const held = heldRecord(record);
      const measured = measuredOf(held);

      recordSpeech(dir, scene.id, relative, measured);
      report.reused.push({ id: scene.id, path: relative, measured_seconds: measured });
      tell('done', scene.id, `${relative} reused`);
      continue;
    }

    mkdirSync(dirname(output), { recursive: true });

    let refused = null;

    for (let attempt = 0; attempt <= voice.retries; attempt += 1) {
      const count = voice.retries + 1;
      tell(
        attempt === 0 ? 'stepped' : 'retried',
        scene.id,
        attempt === 0 ? relative : `attempt ${attempt + 1} of ${count}`,
      );
      report.attempts += 1;

      try {
        await speakOnce({ dir, voice, scene, output, cancel: marker, limitMs: voice.timeout_ms });
        refused = null;
        break;
      } catch (error) {
        if (!(error instanceof CancelledError)) {
          refused = error;
          continue;
        }

        report.cancelled = true;
        report.skipped.push({ id: scene.id, reason: error.message });
        refused = null;
        break;
      }
    }

    if (report.cancelled) break;
    if (refused !== null) throw refused;

    // What the words came out as, measured rather than declared: the file is probed with the same
    // program a delivery is read back with, and the number lands on the scene so `assemble` can place
    // it without a second probe. A machine without the probe records nothing and the scene keeps the
    // length its storyboard states - the tree a project has always been in.
    let measured = null;

    if (found !== null) {
      try {
        measured = await measureSeconds({ file: output, program: found, relative });
      } catch (error) {
        if (error instanceof ExportError) throw new VoiceError(error.message, error);
        throw error;
      }
    }

    // The record is what makes the key true: written after the audio, so a program killed between the
    // two leaves a file with no record - which the next run speaks again rather than trusting.
    writeFileSync(
      record,
      `${JSON.stringify(
        { key, text: scene.text, command: voice.command, args: voice.args, measured_seconds: measured },
        null,
        2,
      )}\n`,
      'utf8',
    );

    recordSpeech(dir, scene.id, relative, measured);
    report.spoken.push({ id: scene.id, path: relative, measured_seconds: measured });
    tell('done', scene.id, relative);
  }

  return report;
}
