# Set Relay UI review

## What needed work

- The welcome headline could belong to any habit app. A large empty space separated it from the first action.
- The artwork competed with the workout name on small phones.
- Equal emphasis on multiple controls made the main action harder to spot.
- Two generic progress bars hid the distinctive part of the product. Each person contributes one weekly visit.
- During the redesign, the food diary showed a full ring after a small meal. The chart and the nutrient totals were using different units.

## Design direction

**Audience.** Two beginners who may share a gym, a schedule or just a goal.

**Tone.** Direct, encouraging and comfortable after a missed day.

**Visual language.** Weight plates, marks on a track and the arc of a timer.

**Key moments.** Starting a workout and seeing what changed when a visit is saved.

**Signature.** Two separate lanes fill as the friends share their first visits of the week.

## Changes in the running app

1. **Spacing.** A four-pixel rhythm, consistent card padding and a separate artwork column keep the workout name visible.
2. **Colour.** SKG’s dark green background, top glow and glass navigation remain. Lime draws attention to the main action and earned progress.
3. **Icons.** Lucide icons share a consistent stroke. A sliders icon signals training settings.
4. **Type.** Manrope headings use compact spacing. Tabular digits prevent numbers from jumping as the timer ticks.
5. **Copy.** The opening describes shared training. Today names the actual workout and shows time, date and choices for a shorter return.
6. **Layout.** The app stays within 436 CSS pixels on desktop. The workout controls stay available while scrolling.
7. **Controls.** Touch targets, focus outlines, labels, sheet handles and selected states support one-handed use.
8. **Artwork.** Original SVG plates, a segmented set count, an XP ring and paired lanes reflect the product. The weights on the plates are decorative. The unpaired illustration explains the idea and the counter starts at zero.
9. **Motion.** The plates approach once. Checking a set advances the meter and starts a countdown. Completed lanes draw separately. Reduced motion preserves the text and final state.

## Verification and limits

Automated checks cover widths of 320, 375, 390, 430 and 1366 CSS pixels. They check horizontal overflow, the main action above navigation, standard and reduced motion, set logging and skipping rest. Food checks compare a known entry with the arc, visible percentage, nutrient bar and accessible value. No physical phone test or participant study is implied.

Review method adapted from [Unslop by Damir Sokolovsky](https://github.com/heydamir/unslop) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The SKG visual requirements take precedence. See [interaction references](market-notes.md). All changes live in the project's React, CSS and SVG source.

## Version 6, January 1, 2027

The review above describes v5. A second review, by Claude Code, measured the running app and changed these things.

| Screen | v5 | v6 |
| --- | --- | --- |
| Workout | 62 controls on a page 3.4 screens long | 10 to 18 controls, 1.1 to 1.3 screens |
| Together, paired | 2.2 screens | 1.3 to 1.4 screens |
| Setup | Three steps | Two steps |
| Exercise pictures | 23 of 45, still | 45 of 45, moving |

- The lanes now show real progress. Each checked set moves one, on both phones.
- On short phones (360 by 640) the form clip shrinks so sets, weight and reps stay above the main button.
- Weekly challenges, the month, sharing and links sit under one heading, so Together opens on the relay.
- Still open: the food screen uses more colours than the rest of the app, and nobody outside the project has tried it.
