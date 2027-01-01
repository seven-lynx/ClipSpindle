# ClipSpindle Brand Guidelines

**Concept**: An upright twin-flange editing spindle in Storyboard Paper (`#F4F6F9`) on Deep Spindle Ink (`#14181F`), wrapped in an S-curve by a perforated Assembly Cobalt (`#2F6DF6`) film-strip ribbon with square sprocket holes and locked at the center of the spindle shaft by a Splice Cut Crimson (`#E04F43` / `#B4362B`) frame-anchored playhead needle with a diamond cut marker. The mark embodies ClipSpindle's core workflow: winding a written brief (`brief.md`) and scene assets (`storyboard.yaml`) onto a deterministic editing spindle (`edit/rough-cut.yaml`, `reviews/<version>.yaml`, `exports/`).

## Palette

Anchored directly in `gui/index.html` CSS custom properties (`--ink`, `--page`, `--panel`, `--accent`, `--danger`, `--line`, `--ink-soft`):

| Token | Hex | Role | Contrast / Notes |
| --- | --- | --- | --- |
| `--ink` | `#14181F` | Deep Spindle Ink — icon tile background, film sprocket perforations, primary wordmark on light surfaces | 16.5:1 against `#F4F6F9` (WCAG AAA) |
| `--page` | `#F4F6F9` | Storyboard Paper — top/bottom spindle flanges, central spindle shaft, light surface background | Primary light surface |
| `--panel` | `#FFFFFF` | Pure Frame White — elevated card surfaces and active keyframe highlights | 17.8:1 against `#14181F` (WCAG AAA) |
| `--accent` | `#2F6DF6` | Assembly Cobalt — S-curved perforated film ribbon and primary interactive button/focus token | 4.6:1 against `#14181F` & 4.5:1 against `#FFFFFF` (WCAG AA) |
| `--accent-sky` | `#6898FF` | Playhead Sky — upper film-ribbon fold highlight and dark-surface caption accent | 7.8:1 against `#14181F` (WCAG AAA) |
| `--splice-crimson` | `#E04F43` | Luminous Splice Crimson — central diamond playhead needle on dark `#14181F` icon tile | 5.2:1 against `#14181F` (WCAG AA) |
| `--danger` | `#B4362B` | Cut-Marker Crimson — frame cut/error token on light `#F4F6F9` / `#FFFFFF` GUI surfaces (`gui/index.html`) | 5.7:1 against `#F4F6F9` (WCAG AA) |
| `--ink-soft` | `#5A6473` | Muted Timeline Slate — secondary table headers, labels, and lockup subtitle on light surfaces | 5.5:1 against `#F4F6F9` (WCAG AA) |
| `--line` | `#D9DFE8` | Timeline Rule — spindle collar dividers and panel borders | Structural hairline |

## Typography

- **Wordmark**: `Inter Bold` or `Segoe UI Bold` (matching `--font: -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif` in `gui/index.html`), set in CamelCase (`ClipSpindle`, `-0.02em` tracking) with `Clip` in Deep Spindle Ink (`#14181F` on light / `#F4F6F9` on dark) and `Spindle` accented in Assembly Cobalt (`#2F6DF6`).
- **Scene IDs, Timecodes & Digests**: `Cascadia Mono` / `Consolas` (`--mono` in `gui/index.html`) for scene indices, frame-anchored review timestamps, SHA-256 asset digests, and CLI verbs (`init`, `plan`, `assemble`, `preview`, `export`).

## Clear Space & Sizing

- Maintain clear space around the icon tile of at least `1/8` of the mark's width (`64px` on the `512px` master canvas).
- Use `favicon.svg` at `16px-24px` (where sprocket perforations are simplified to bold geometric cutouts so the white twin-flange spindle, cobalt S-ribbon, and central crimson diamond splice marker read cleanly at `16x16`).
- Use `mark.svg` from `24px` to `512px`.

## Do / Don't

- **Do** keep the three-part hierarchy intact: `#F4F6F9` upright twin-flange spindle, `#2F6DF6` S-wrapped perforated film ribbon, and `#E04F43` / `#B4362B` central diamond splice playhead.
- **Do** use `mark-mono.svg` (`currentColor`, `fill-rule="evenodd"`) for single-ink stamps, CLI docs headers, and watermark overlays.
- **Don't** replace the upright editing spindle with a circular camera lens shutter (`ShotKit`), a contact sheet (`Calotype`), or a CRT television (`Videodyne`).
- **Don't** add cloud upload icons or network globes (`ClipSpindle` is strictly local-first and opens no network connections of its own).

## Where the icon set is used

One surface, and only one: the browser tab of the local page (`gui/index.html` serves
`favicon.svg`). There is no desktop app, so there is no tray or window icon and no `.ico`; there
is no installable web app, so there is no PWA manifest and no `192` or `256` PNG that a manifest
would name. The `512` PNG is the store-and-press asset and `social-card.png` is the link preview,
not install icons. When a desktop shell or a manifest lands, the `.ico` and the PNG ladder land
with it - until then they would be files nothing loads.

## Screenshots

[`docs/screenshots/desktop.png`](../screenshots/desktop.png) is `1440x900` and
[`docs/screenshots/mobile.png`](../screenshots/mobile.png) is `390x844`, both taken from
`node gui/server.js <project> --port <n>` against the `product-ad` template with a headless Chrome
at those window sizes, on 2026-12-31. They are the real page, not a mock: the project name, its
scene count, its settings table and the job panel are what the server rendered. Re-take them after
a change to `gui/`; `art-baseline-check` fails when a repo with a UI surface has none.

## Canonical Assets

- [`mark.svg`](mark.svg) — Primary vector mark (`512x512` viewBox, transparent outside tile)
- [`mark-mono.svg`](mark-mono.svg) — Single-ink (`currentColor`) vector mark
- [`logo.svg`](logo.svg) — Horizontal mark + wordmark lockup (`680x160` viewBox)
- [`favicon.svg`](favicon.svg) — Small-size `32x32` icon optimized for `16px` legibility
- [`icon-512.png`](icon-512.png) — `512x512` PNG product icon
- [`social-card.png`](social-card.png) — `1200x630` PNG link preview card (`social-card.svg` source)
