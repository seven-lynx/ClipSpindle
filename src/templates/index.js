// The starting points `init --template` may name, and what each one hands over.
//
// Three decisions hold the module together:
//
//   a template is an opinion   how long the video is, how it should look, what kind of video it is,
//                             and which beats it is made of - and nothing else. A project made from
//                             a template is read through the same three files as a blank one, so
//                             nothing downstream branches on which template it came from
//   the scenes are beats       a template carries the narrative: how long each scene lasts, what it
//                             is for, and the words a person replaces. `storyboardFor` gives each
//                             one its id, its visual and the field order `docs/formats.md` prints,
//                             so writing a template is writing prose rather than YAML
//   a placeholder is a scene   every scene a template seeds is a `placeholder` in `planned` - the
//                             documented deliberately-empty scene, which renders its on-screen text
//                             and carries no media. A template that guessed `generated_video` would
//                             ask a model for something nobody described yet
//
// Every word a template writes is marked `TODO:` on purpose: one marker a person greps for, and one
// string a test holds every template to without knowing what any particular template is about. The
// durations of a template's scenes add up to its `target_duration_seconds` exactly, so the two
// numbers cannot drift apart.
//
// This module reads no flag and no working directory of its own. `src/init.js` names the project it
// writes; the CLI and a future GUI are callers of that, not of this.

import { draftStoryboard, sceneId } from '../storyboard.js';

/** The words a template scene carries until the person who owns the video replaces them. */
export const PLACEHOLDER_MARK = 'TODO:';

/**
 * The templates `--template` may name.
 *
 * The list is closed for the reason `VISUAL_TYPES` is: a name the tool does not know is not a
 * project it can describe, and `init` refuses it with the names there are rather than writing half
 * a project. `product-ad` names no `output` because the defaults are already its opinion; a
 * template that has one replaces the default field by field, in the order the doc lists them.
 */
export const TEMPLATES = Object.freeze({
  'product-ad': Object.freeze({
    summary: 'A short advertisement: a hook, the feature it promises, a call to action.',
    style: Object.freeze({ visual_direction: 'bright, clear, product-focused' }),
    target_duration_seconds: 30,
    scenes: Object.freeze([
      Object.freeze({
        duration_seconds: 3,
        purpose: 'Opening hook',
        narration: `${PLACEHOLDER_MARK} the problem your viewer has today, in one sentence.`,
        on_screen_text: `${PLACEHOLDER_MARK} the problem`,
      }),
      Object.freeze({
        duration_seconds: 2,
        purpose: 'The problem in the moment',
        narration: `${PLACEHOLDER_MARK} the moment the problem gets in the way.`,
        on_screen_text: `${PLACEHOLDER_MARK} every morning`,
      }),
      Object.freeze({
        duration_seconds: 3,
        purpose: 'The promise',
        narration: `${PLACEHOLDER_MARK} what the product promises about that problem.`,
        on_screen_text: `${PLACEHOLDER_MARK} what it promises`,
      }),
      Object.freeze({
        duration_seconds: 2,
        purpose: 'Name the product',
        narration: `${PLACEHOLDER_MARK} the product's name, said plainly.`,
        on_screen_text: `${PLACEHOLDER_MARK} the product`,
      }),
      Object.freeze({
        duration_seconds: 3,
        purpose: 'The feature that keeps it',
        narration: `${PLACEHOLDER_MARK} the feature that keeps the promise, and the moment it shows.`,
        on_screen_text: `${PLACEHOLDER_MARK} the feature`,
      }),
      Object.freeze({
        duration_seconds: 2,
        purpose: 'The first result',
        narration: `${PLACEHOLDER_MARK} what the viewer sees once the feature runs.`,
        on_screen_text: `${PLACEHOLDER_MARK} see the difference`,
      }),
      Object.freeze({
        duration_seconds: 3,
        purpose: 'The second feature',
        narration: `${PLACEHOLDER_MARK} the second thing the product does for them.`,
        on_screen_text: `${PLACEHOLDER_MARK} and this too`,
      }),
      Object.freeze({
        duration_seconds: 2,
        purpose: 'The second result',
        narration: `${PLACEHOLDER_MARK} the second result, shown rather than claimed.`,
        on_screen_text: `${PLACEHOLDER_MARK} done in one step`,
      }),
      Object.freeze({
        duration_seconds: 3,
        purpose: 'The proof',
        narration: `${PLACEHOLDER_MARK} the number or fact that makes the promise checkable.`,
        on_screen_text: `${PLACEHOLDER_MARK} the proof`,
      }),
      Object.freeze({
        duration_seconds: 2,
        purpose: 'Someone else\'s morning',
        narration: `${PLACEHOLDER_MARK} a real person the product already helped.`,
        on_screen_text: `${PLACEHOLDER_MARK} their morning`,
      }),
      Object.freeze({
        duration_seconds: 3,
        purpose: 'Call to action',
        narration: `${PLACEHOLDER_MARK} what the viewer should do next, and by when.`,
        on_screen_text: `${PLACEHOLDER_MARK} try it today`,
      }),
      Object.freeze({
        duration_seconds: 2,
        purpose: 'End card',
        narration: `${PLACEHOLDER_MARK} the name and where to find it.`,
        on_screen_text: `${PLACEHOLDER_MARK} find it here`,
      }),
    ]),
  }),
  'feature-guide': Object.freeze({
    summary: 'A walk through one feature: what it does, how it works, and where to learn more.',
    style: Object.freeze({ visual_direction: 'calm, literal, interface-led' }),
    target_duration_seconds: 60,
    output: Object.freeze({ aspect_ratio: '16:9', resolution: '1280x720' }),
    scenes: Object.freeze([
      Object.freeze({
        duration_seconds: 5,
        purpose: 'Opening hook',
        narration: `${PLACEHOLDER_MARK} who this guide is for, and the feature it walks through.`,
        on_screen_text: `${PLACEHOLDER_MARK} the feature`,
      }),
      Object.freeze({
        duration_seconds: 4,
        purpose: 'Who this guide is for',
        narration: `${PLACEHOLDER_MARK} the person this guide assumes is watching.`,
        on_screen_text: `${PLACEHOLDER_MARK} for you`,
      }),
      Object.freeze({
        duration_seconds: 5,
        purpose: 'What this guide covers',
        narration: `${PLACEHOLDER_MARK} the three things the walk-through will show.`,
        on_screen_text: `${PLACEHOLDER_MARK} three things`,
      }),
      Object.freeze({
        duration_seconds: 4,
        purpose: 'The outcome',
        narration: `${PLACEHOLDER_MARK} the outcome the viewer has by the end of the guide.`,
        on_screen_text: `${PLACEHOLDER_MARK} the outcome`,
      }),
      Object.freeze({
        duration_seconds: 5,
        purpose: 'Step one overview',
        narration: `${PLACEHOLDER_MARK} what the first step does before the interface opens.`,
        on_screen_text: `${PLACEHOLDER_MARK} step one`,
      }),
      Object.freeze({
        duration_seconds: 4,
        purpose: 'Step one in the interface',
        narration: `${PLACEHOLDER_MARK} the first step, said the way the interface shows it.`,
        on_screen_text: `${PLACEHOLDER_MARK} step one, in the interface`,
      }),
      Object.freeze({
        duration_seconds: 5,
        purpose: 'Step one done',
        narration: `${PLACEHOLDER_MARK} what the viewer should see when the first step worked.`,
        on_screen_text: `${PLACEHOLDER_MARK} step one done`,
      }),
      Object.freeze({
        duration_seconds: 4,
        purpose: 'Step two overview',
        narration: `${PLACEHOLDER_MARK} what the second step does, and why it follows the first.`,
        on_screen_text: `${PLACEHOLDER_MARK} step two`,
      }),
      Object.freeze({
        duration_seconds: 5,
        purpose: 'Step two in the interface',
        narration: `${PLACEHOLDER_MARK} the second step, said the way the interface shows it.`,
        on_screen_text: `${PLACEHOLDER_MARK} step two, in the interface`,
      }),
      Object.freeze({
        duration_seconds: 4,
        purpose: 'Step two done',
        narration: `${PLACEHOLDER_MARK} the finished result the second step leaves behind.`,
        on_screen_text: `${PLACEHOLDER_MARK} step two done`,
      }),
      Object.freeze({
        duration_seconds: 5,
        purpose: 'What to do next',
        narration: `${PLACEHOLDER_MARK} what to try once the walk-through ends.`,
        on_screen_text: `${PLACEHOLDER_MARK} try it on your work`,
      }),
      Object.freeze({
        duration_seconds: 4,
        purpose: 'Try it on your own work',
        narration: `${PLACEHOLDER_MARK} one task the viewer can run now, with what it saves them.`,
        on_screen_text: `${PLACEHOLDER_MARK} your turn`,
      }),
      Object.freeze({
        duration_seconds: 3,
        purpose: 'Where to read more',
        narration: `${PLACEHOLDER_MARK} the place the viewer reads more, named in full.`,
        on_screen_text: `${PLACEHOLDER_MARK} read more`,
      }),
      Object.freeze({
        duration_seconds: 3,
        purpose: 'End card',
        narration: `${PLACEHOLDER_MARK} the product's name and where to find it.`,
        on_screen_text: `${PLACEHOLDER_MARK} find it here`,
      }),
    ]),
  }),
  'repo-tour': Object.freeze({
    summary: 'A tour of a repository: what it is, the demo, how to run it, and who it is for.',
    style: Object.freeze({ visual_direction: 'plain, literal, terminal-and-browser' }),
    target_duration_seconds: 45,
    output: Object.freeze({ aspect_ratio: '16:9', resolution: '1280x720' }),
    scenes: Object.freeze([
      Object.freeze({
        duration_seconds: 6,
        purpose: 'What it is',
        narration: `${PLACEHOLDER_MARK} what the repository is, in one sentence a stranger can repeat.`,
        on_screen_text: `${PLACEHOLDER_MARK} the repository`,
      }),
      Object.freeze({
        duration_seconds: 18,
        purpose: 'The demo',
        narration: `${PLACEHOLDER_MARK} the moment the tool earns its place: the command run, and what it prints.`,
        on_screen_text: `${PLACEHOLDER_MARK} the demo`,
      }),
      Object.freeze({
        duration_seconds: 12,
        purpose: 'How to run it',
        narration: `${PLACEHOLDER_MARK} the install, the command, and the one thing it needs.`,
        on_screen_text: `${PLACEHOLDER_MARK} run it`,
      }),
      Object.freeze({
        duration_seconds: 9,
        purpose: 'Who it is for',
        narration: `${PLACEHOLDER_MARK} the person this saves an afternoon, and what they already know.`,
        on_screen_text: `${PLACEHOLDER_MARK} who it is for`,
      }),
    ]),
  }),
  'repo-short': Object.freeze({
    summary: 'A short cut of a repository: what it is, and where to read more.',
    style: Object.freeze({ visual_direction: 'plain, literal, terminal-and-browser' }),
    target_duration_seconds: 18,
    scenes: Object.freeze([
      Object.freeze({
        duration_seconds: 8,
        purpose: 'What it is',
        narration: `${PLACEHOLDER_MARK} what the repository is, in one sentence a feed can read.`,
        on_screen_text: `${PLACEHOLDER_MARK} the repository`,
      }),
      Object.freeze({
        duration_seconds: 10,
        purpose: 'Where to read more',
        narration: `${PLACEHOLDER_MARK} the link, said in full, and what waits there.`,
        on_screen_text: `${PLACEHOLDER_MARK} read more`,
      }),
    ]),
  }),
});

/**
 * One scene, as the storyboard format writes it: the template's beat, with the id that scene is
 * referred to by and the deliberately-empty visual a planned placeholder carries.
 *
 * The key order is `docs/formats.md`'s, so a seeded storyboard reads like the example it claims to
 * follow rather than like the object a merge happened to build.
 */
function sceneData(beat, index) {
  return {
    id: sceneId(index),
    duration_seconds: beat.duration_seconds,
    purpose: beat.purpose,
    narration: beat.narration,
    on_screen_text: beat.on_screen_text,
    visual: { type: 'placeholder', status: 'planned' },
  };
}

/**
 * The storyboard a project made from `template` starts with, or `null` for a blank project.
 *
 * `title` is the project's own, so the storyboard a template seeds is named the way the one a
 * planner drafts is. `null` is the absence of a template, not a missing name: a project `init`
 * writes with no template has no storyboard at all, which is the state a brief is planned from.
 *
 * Throws `TypeError` for a name outside the catalog: a caller that asked for a template the format
 * has no room for cannot be repaired by the project - the same split `src/storyboard.js` makes.
 */
export function storyboardFor({ title = null, template = null } = {}) {
  if (template === null) return null;
  if (!Object.hasOwn(TEMPLATES, template)) {
    throw new TypeError(
      `no template "${template}" - the templates there are ${Object.keys(TEMPLATES).join(', ')}`,
    );
  }

  const chosen = TEMPLATES[template];
  return draftStoryboard({
    title,
    scenes: chosen.scenes.map((beat, index) => sceneData(beat, index)),
  });
}
