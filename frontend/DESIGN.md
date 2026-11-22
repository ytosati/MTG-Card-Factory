# Design direction

The visual direction of the Card Factory interface: "Starfield", a modern,
minimal interface drawn from the mysteries of space with a touch of arcane
magic. `src/styles/tokens.css` carries every value named here; screen tasks
follow this file, and a change of direction changes this file first
(specs/plan.md, section 16.9). The rules of the Interface section of
`specs/code-standards.md` are its limits.

The reference mockups live in the preview gallery of the development server,
under `#/preview/concept-starfield/…` (Request, Studio, Generating, Result,
Setup, Status). The application shell (`src/App.tsx`) already uses the
direction; the screens adopt it in turn.

## Character

Card Factory is a workbench for people who design, collect and build decks of
Magic: The Gathering cards for Commander. Its screens are an observatory at
night: a quiet dark ground, a slow field of stars behind the work, starlight
text, and one arcane violet for what the person does. The card is the one
object that gives off light.

Four ideas hold it together:

1. **The card speaks in serif, the tool in sans.** Card names, rules text and
   screen titles use a high-contrast serif; labels, controls, data and help
   use a clean sans; small tracked capitals name places, rubrics and facts.
2. **Rules, not boxes.** Content lies on the night ground and is divided by
   hairlines. A box is kept for things that are a single object: a control, a
   message, a stage that holds a card.
3. **Only the card shines.** The starfield, the card and the card's reveal are
   the only places with light effects (glow, gradients). Everything else is
   flat: solid fills, hairlines, no glass.
4. **Motion is the sky's, not the page's.** The starfield drifts; the
   interface itself moves only to explain a change of state.

## One night scheme

The interface has one dark scheme.

| Token | Value | Role |
|---|---|---|
| `--color-background` | #0e0d16 | the night ground of every screen |
| `--color-surface` | #15141b | the raised ground: controls, the card text panel |
| `--color-sunken` | #1c1b28 | wells: empty image areas, disabled controls, tags, code |
| `--color-indigo` / `--color-row-hover` | #1b1c3a | deep indigo: raised parts, the row under the pointer |
| `--color-indigo-line` | #2c2e5c | a line on indigo |
| `--color-text` | #e9f1fb | starlight text |
| `--color-text-muted` | #a7a6be | secondary text |
| `--color-text-faint` | #8a89a4 | tracked labels, the footer |
| `--color-border` | starlight at 12% | hairlines; decoration only |
| `--color-rule-strong` | starlight at 28% | the rule that opens a form, a table or a group of facts |
| `--color-border-control` | #6e6d8a | edges of fields and choices |
| `--color-highlight` | #5bd2fe | starlight cyan: the current place, a moon on the mark, a stage corner; small marks only |

Card art keeps its colors on the dark ground because it is shown whole, on a
card-shaped area with its own edge, and never tinted.

### The accent

`--color-accent` (#8b3dff, arcane violet) is the one accent, used as a solid
color where the person acts or has chosen:

- the primary action of a screen (the filled button, white text);
- keyboard focus (`--focus-ring-color`, the lighter violet #b98eff, 2px with
  a 3px offset, so the ring always lies on the ground and never on the
  violet button it surrounds);
- the current step of a job, a chosen option, a chosen mana symbol's ring,
  text selection.

The fill is too dark to read as text on the ground, so text in the accent
(links, a chosen option's name, quiet actions) uses `--color-accent-ink`
(#b98eff). Hover darkens a filled button to `--color-accent-hover`
(#7a2ee8); hover on a link turns it to starlight. The accent is never a
section background, a heading color or a decoration.

### Tones, mana and rarity

- Danger, notice and success each have a dark surface, a light text and a
  border in the tone; their text keeps 7:1 or more on their surface. A tone
  always comes with an icon and words, never color alone. Messages have a
  full one-pixel border, never a colored left border.
- The classic mana symbols are images cut from the reference sheet
  (`src/assets/mana`). The drawn fallback symbols keep light fills
  (`--color-mana-*`) with dark figures. `--color-tint-*` give the five colors
  and colorless as thin lines and small marks on the night ground.
- Rarity colors (`--color-rarity-*`) fill the small rarity mark only, at 3:1
  or more on the ground; the rarity is always written beside it.

### Checked contrast pairs (WCAG 2.1 AA)

Text needs 4.5:1, control edges and meaningful marks 3:1.

| Pair | Ratio |
|---|---|
| text #e9f1fb on ground #0e0d16 / surface #15141b / sunken #1c1b28 / indigo #1b1c3a | 16.9 / 16.1 / 14.9 / 14.5 |
| muted #a7a6be on ground / surface / sunken / indigo | 8.1 / 7.7 / 7.2 / 6.9 |
| faint #8a89a4 on ground / surface / sunken | 5.7 / 5.4 / 5.0 |
| accent ink #b98eff on ground / surface / indigo / accent surface #2a1f52 | 7.7 / 7.3 / 6.6 / 5.9 |
| white on accent #8b3dff / accent hover #7a2ee8 | 5.0 / 6.2 |
| text on accent surface #2a1f52 | 13.0 |
| cyan #5bd2fe on ground (marks) | 11.1 |
| accent #8b3dff on ground (chosen ring, step marker) | 3.9 |
| control edge #6e6d8a on ground / surface | 3.9 / 3.7 |
| focus ring #b98eff on ground | 7.7 |
| danger #ffb4b4 on #2a1418, notice #f5d68a on #2a2210, success #9fe0b5 on #10261b | 10.3 / 11.1 / 10.5 |
| tone borders #e5484d / #c9a227 / #3f9a63 on ground | 4.9 / 8.0 / 5.5 |
| rarity common / uncommon / rare / mythic on ground | 11.3 / 8.7 / 8.6 / 6.5 |
| mana figure #1c1b19 on the palest fill #f6f0cf | 15.0 |

A hairline (`--color-border`) is never the only edge of a control. Check a new
pair before adding a token.

## Type

### Families

Installed fonts only, chosen per system; no font file is bundled.

| Token | Role | Stack (first match wins) |
|---|---|---|
| `--font-display` | screen titles, card names | Bodoni 72, Didot (macOS), Bodoni MT, Constantia (Windows), Iowan Old Style, Palatino Linotype, Georgia |
| `--font-card` | the card's own text | same as `--font-display` |
| `--font-ui` | labels, controls, data, help, messages | Segoe UI Variable Text, Segoe UI (Windows), SF Pro Text and the Apple system font, Helvetica Neue, Roboto, Noto Sans, Liberation Sans, Arial |
| `--font-mono` | counts, measures, setting names, file paths | Cascadia Mono, ui-monospace, SF Mono, Consolas, Liberation Mono |

Numbers in data use `font-variant-numeric: tabular-nums`.

### Scale

| Token | Size | Use |
|---|---|---|
| `--font-size-h1` | 4.25rem (`--font-size-h1-narrow` 2.75rem on a phone) | the one screen title; serif, regular, `--line-height-title` |
| `--font-size-h2` | 1.75rem | sections of a screen; serif, regular |
| `--font-size-figure` | 2rem | a single large figure; serif |
| `--font-size-card-name` | 1.5rem | the card name in the card text panel; serif, bold |
| `--font-size-wordmark` | 1.3125rem | the name in the header; serif |
| `--font-size-lead`, `--font-size-card-text`, `--font-size-label`, `--font-size-h3` | 1.0625rem | the summary, rules text, the label of a form row, sub-sections |
| `--font-size-body` | 0.9375rem | body text, controls |
| `--font-size-small` | 0.875rem | hints, secondary columns |
| `--font-size-caption` | 0.75rem | places in the header, tags |
| `--font-size-rubric` | 0.6875rem | rubrics and the terms of a group of facts |

Weights: regular (400) for serif titles and running text, strong (600) for
labels, rubrics and buttons, bold (700) for card names in title positions and
totals.

**Rubrics and places** are small tracked capitals: uppercase, semibold,
`--letter-spacing-rubric` (0.18em) for rubrics and facts,
`--letter-spacing-place` (0.16em) for the places in the header; faint or
muted text. A cyan four-pointed star may lead a rubric or the current place.
Never used for a sentence.

## Space and layout

- A 4px rhythm: `--space-1` (0.25rem) to `--space-24` (6rem).
- The page gutter is `--gutter` (4rem) on a desktop, `--gutter-medium` (2rem)
  up to 64rem, `--gutter-narrow` (1.25rem) up to 37.5rem; header, bars and
  screens share it, on the `--content-width` axis (80rem). Content is
  left-aligned on that axis.
- `--measure-column` (48rem) is the default width inside a screen,
  `--measure-wide` (62rem) for forms, lists and tables, `--measure-prose`
  (65ch) for running text.
- Breakpoints are container queries on the application (`.app`) or the
  gallery frame. The layout works at 360px with no horizontal scrolling.
- Controls are `--control-height` (2.75rem) tall; touch targets are at least
  `--touch-target` (2.75rem).

## The shell

- **Sky.** A canvas starfield (`src/components/Starfield.tsx`, its loop in
  `src/hooks/useStarfield.ts`) fills the page behind everything and stays
  with the window while the page scrolls. Most stars are starlight, a few
  cyan and fewer violet; the vanishing point sits up and to the right.
- **Header.** On the ground, closed by a hairline: the compass-star mark
  (`BrandMark`, starlight with one cyan moon) and the serif wordmark at the
  left, the places at the right in small tracked capitals. The current place
  is starlight with a cyan star before it; the others are muted. On a phone
  the places fold under the wordmark.
- **Whole-application states** (stopped, readiness unknown) are full-width
  bars under the header in their tone, on the content axis.
- **Screens** start with the large serif title and its muted summary. A
  screen reading its data shows one muted line led by a small cyan star that
  glows while it waits; a read that fails shows a danger message and a
  "Try again" button in place of the content.
- **Footer.** The fan content notice and the source link (spec RN-69) come
  with their own task, once the notice text is delivered.
- The favicon is the compass star in white on a violet square with the cyan
  moon (`src/assets/icon.svg`).

## Surfaces and depth

- `--radius` and `--radius-small` (2px): square-cut controls, buttons and
  messages. `--radius-menu` (8px): drop-down menus, the one rounded box.
  No pill shapes; circles only for mana symbols, step markers and the
  selection orbit.
- `--radius-card` (4.76% / 3.41%): every card-shaped area, the 3 mm corner of
  a 63 × 88 mm card. Card-shaped areas keep `--card-aspect-ratio` and show
  the whole image (spec RN-44).
- `--shadow-card` (deep and soft) belongs to card-shaped areas that hold an
  image; `--shadow-raised` to layers above the page with `--z-overlay`.
- `--glow-card`, a violet halo, is the only glow, kept for the card and its
  reveal.
- **A stage** is the place where a card sits: a hairline box on the ground
  with viewfinder ticks in two corners, the top-left one cyan.

## The card presentation

The card is the visual center of every screen that shows one.

- **The night card**: a card-shaped face (`--color-card-face`) inside a
  one-pixel band (`--color-card-band`, or the identity's colors as a thin
  line), the name in the serif on a title bar with the mana value, an art
  window, the type line, the rules text in the serif, and the foot.
- **While generating**: runes are written into the name, the type line and
  the rules text, a constellation draws itself in the art window, and the
  starfield travels faster.
- **Reveal**: the finished card lies face down and turns over with a burst
  whose strength follows the power level (pixel-art effects from the
  vendored pixelfx library). No sounds.
- **Result**: the card image beside the card text panel (stacked on a
  phone); the power indicator is one line (Weak, In range or Strong, with its
  justification), and the comparables take the place beside the card.
- Choosing a color shows its classic mana symbol with a small pixel-art
  burst.

## Forms

- A form opens with the strong rule and is a column of rows divided by
  hairlines, with no panel around it. On a wide container (56rem or more)
  the label column (`--form-label-width`) sits beside the controls; on a
  narrow one they stack.
- **Text fields** have no box: a single underline in
  `--color-rule-strong` that turns violet on focus. **Drop-down menus** are
  rounded boxes (`--radius-menu`) with a hairline edge.
- **Choices** show the orbit mark: a small body that, when chosen, gains a
  violet core and a tilted orbit with a cyan moon; the chosen name turns
  starlight. Keyboard focus rings the whole choice
  (`:has(input:focus-visible)`).
- One filled violet button per form; secondary actions are a hairline box or
  plain accent-ink text.
- A locked form (a generation running) keeps every value readable.

## Lists and tables

The shape of every collection of cards (Library, Versions, Collection,
Decks, Extras, Print): ruled rows under the strong rule, no box per item, no
zebra stripes. A row of a list holds a card-shaped thumbnail
(`--card-thumb-width`), the name in the serif and the type line under it, the
mana cost in its own column, the rarity mark with its word and the marks at
the end; on a phone the row folds into two lines. A table has rubrics over
its columns, numbers right-aligned and tabular, and the row under the pointer
in `--color-row-hover`. A row of facts is a ruled definition list: the term
in tracked capitals, the value in starlight; stacked on a phone.

## Motion

| Token | Value | Use |
|---|---|---|
| `--motion-duration-fast` | 160ms | color, edge and fill changes on hover, choice and press |
| `--motion-duration-medium` | 260ms | a disclosure, a progress bar, a message appearing, the current-place star |
| `--motion-duration-screen` | 320ms | a new screen settling in |
| `--motion-easing-out` | cubic-bezier(0.22, 1, 0.36, 1) | everything that settles into place; no overshoot |
| `--motion-easing-in-out` | cubic-bezier(0.4, 0, 0.2, 1) | a value moving between two states |
| `--motion-press-offset` | 1px | a pressed button moves down |
| `--motion-enter-offset` | 0.25rem | a message rises into place while it fades in |
| `--motion-screen-offset` | 0.5rem | a new screen rises into place while it fades in |

- The starfield is the one ambient motion: a slow drift (a star crosses the
  depth in about 45 s), a steady warp while a card is generated that eases in
  and out, a still frame under reduced motion, paused while the tab is
  hidden.
- Allowed besides it: hover and choice transitions, a pressed button, a
  message or row appearing, a step being reached, a progress bar filling, the
  short screen transition, the waiting star of a loading line, the
  generation runes and constellation, the reveal.
- Hover styles apply only under `(hover: hover) and (pointer: fine)`.
- Not allowed: bounces, springs, scroll-triggered animation, animation
  libraries, anything that delays reaching the content.
- **Reduced motion**: under `prefers-reduced-motion: reduce` one rule in
  `tokens.css` sets every duration and offset to zero, and the starfield and
  the effects keep one still frame; the gallery's "Reduced motion" switch
  does the same inside its frame.

## Accessibility

- Contrast as listed under "Checked contrast pairs".
- Focus: the global `:focus-visible` ring on every control, never removed
  without a replacement; drawn inside the header links so the header does
  not clip it.
- Every control is native (button, input, select, link) and reachable with
  the keyboard.
- One `h1` per screen; headings do not skip levels; lists of cards are `ul`.
- Decorative drawings (the sky, the marks, the stars) are hidden from
  assistive technology; mana costs are read as words.
- Images keep their space and have an `alt` that names the card and says it
  is the art.

## What to avoid

- A centered column of bordered cards; a box around every section; nested
  boxes.
- A hero, a tagline or any marketing copy.
- Glass effects, backdrop blur, gradient blobs, neon, or glow outside the
  starfield, the card and the reveal.
- Panels or messages with a colored left border.
- Pill-shaped buttons, fields or badges.
- Emoji, stock illustration, generated images outside card art.
- Cropping, stretching or re-coloring card images.
- Spinners on their own, skeleton screens, bouncy or decorative motion.
- Fonts, icons or styles loaded from outside the application.
