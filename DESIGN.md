# Design: "a night mela of signs" (Dec 2026)

The look mixes two Scarlet Recap pages (Jhoom: pink-to-purple ground, cream cards, yellow display type; Navrang: deep crimson, rainbow rule, a framed 3D scene) with bold comic phone screens
(thick ink outlines, hard offset shadows, chunky buttons, tilted stickers). All tokens live at the top of
`assets/styles.css`; change them there, never inline.

## Colour
| Token | Light | Use |
|---|---|---|
| `--g1` → `--g2` | `#E0115F` → `#7A2CF5` | The festival ground (fixed layer on `body::before`, with kolam dots) |
| `--surface` / `--surface-2` | `#FFF5E1` / `#FFE6BA` | Cream cards, sheet, settings |
| `--ink`, `--line` | `#22092F` | Text on cream; every outline and hard shadow |
| `--sun` | `#FFC72C` | Headings on the ground, primary buttons, stars |
| `--teal` `--marigold` `--rose` `--violet` | `#12B5CB` `#FF8A1F` `#FF3D7F` `#9D6EFF` | Topic colours (names used by `signs.js`; do not rename) |
| `--rainbow` | 7 stripes | The progress bar under the top bar (revealed as stars are earned), the top edge of cards and the sheet |

Dark = the same mela at night (plum ground, plum cards, cream text). High contrast flattens everything
to black/white with no gradient. Settings colours keep their saved names (`indigo` = pink-purple default,
`sunset` = red-orange, `ocean`, `forest`) because they live in people's `hsh-prefs`.

## Type
One family for every language: **Baloo 2** (served from `assets/fonts/`, variable `wght 400–800`, about 150 KB for
Latin + Devanagari). Anek Devanagari was tried for its wide axis but costs about 840 KB, too heavy for
cheap phones on slow networks. Headings: weight 800, `--sun` with a 3px ink shadow (`.display`).
Body: weight 400–600, 17px, line-height 1.55. Every size is multiplied by `--fs` (text size setting).
`--wide` is kept at 100% as a hook should a width axis ever be affordable.

## Shape and depth
`--bw: 3px` outlines; shadows are hard ink offsets: `--sh-s` 3px, `--sh` 5px, `--sh-l` 8px. Buttons press
down into their shadow on `:active` (translate 4px, shadow 1px). Radius 22px cards, pills fully round.
Stickers (topic icons, numbered steps, star badges) sit rotated ±6–14deg.

## Signature pieces
- **Progress bar** (`progressBar()` in `app.js`, on home and topic pages): stars earned out of all 60
  signs; the rainbow fills in from the left as the family learns.
- **Opening animation** (`intro()` in `app.js`): logo hands meet, rainbow petals burst, letters drop, then
  the screen closes into the top-bar logo. Once per visit (`sessionStorage hsh-intro`), over the already
  drawn page, tap or any key skips, never with reduced motion.
- **Card tilt**: topic and sign cards lean toward a mouse pointer (fine pointers only).
- **Icons**: drawn SVG in `ICONS` (app.js) and `IC` (prefs.js), stroke 2.4–2.6, round caps. Emoji stay only
  as sign/topic pictures (content).

## Motion
Ease-out `cubic-bezier(.16,1,.3,1)` for entrances, a small spring overshoot for presses and stickers.
Everything goes through `--t` and is cut to near zero by `data-motion="reduce"`. Animate transform and
opacity only; no `backdrop-filter` on the sheet (camera and video live there).

## Removed on request (15 Dec 2026)
The 3D sign wheel (WebGL), the rolling word ribbon, and the picture + word under each alphabet letter
(alphabet cards show the letter alone). Don't bring them back unless asked.
