# Pocket Putt

A miniature golf game with 36 original shaped fairways, bank shots, bunkers, bumpers, and water.
Three 12-hole courses have distinct palettes: Garden Club, Blue Lagoon, and
Afterglow Links. The original 18 holes keep their layouts and saved-score IDs.
The course picker groups holes into tabs with par and personal-best scores.
Striped turf, raised rails, water ripples, and ball trails use the existing
Phaser renderer; static course artwork is cached separately from animation.
Pull backward from the ball and release to putt. Drag distance controls power; the ball
moves opposite the drag. Tiny drags cancel without counting a stroke. The cup is always
open, but a fast ball can roll over it. Water returns the ball to its last lie; the
stroke still counts, with no additional penalty.
Sand stops the ball on entry. The next stroke launches normally from the bunker.
First encounters with water, sand, bumpers and moving walls show tips once per
browser, even when holes are played out of order. Moving walls on 8, 17, 21,
28, 31 and 34 share their collision path with the aiming preview. Each leaves
a clear route, and walls stop short of a stationary ball.
Thirteen selected holes add bunkers, with extra water and bumpers on four late holes.
The opening four holes remain unchanged. Existing personal records are retained.

Play solo for a personal best or choose 2 players for local pass-and-play.
Player 1 finishes each hole, then Player 2 plays the same hole from the tee.
Both scores are shown, the lower score wins the hole, and totals accumulate.
There is no online matchmaking or iMessage integration.

Solo records live only in this browser under `pocket-putt-golf-v1`.
Previous star-puzzle records are left untouched but are not imported into these
different courses. Match totals last for the current session. Restarting a hole
resets both players' results for that hole. In-progress strokes are not saved.

## Development

- `npm install`
- `npm run dev` (http://127.0.0.1:5188)
- `npm test`
- `npm run test:browser` with the dev server running
- `npm run test:devices` for the 14-configuration browser/device matrix
- `npm run test:phones` for phone tap targets, safe areas, short viewports, and course framing
- `npm run test:hazards` for real mouse/touch putts into and out of sand, plus restart checks
- `npm run build:rewarded` then `npm run test:rewarded` for the isolated SDK preview with simulated ad callbacks
- `npm run build` for the static production build in `dist`

Install test browsers with `npx playwright install chromium webkit firefox`.

## GitHub Pages

Repository: https://github.com/TimmyRow/Pocket-Golf

The Pages workflow tests and builds each push to `main`, then deploys only `dist`.
Set GitHub Pages to GitHub Actions. Vite uses relative asset paths so the build
loads under `/Pocket-Golf/` without changing the Poki build.
The device test also accepts `QA_URL` to validate a hosted build.

Phaser renders the course. A separate fixed-step simulation handles rolling and
collisions. A single tile definition drives visual rails and collision boundaries.
Pointer capture keeps drags attached when the pointer leaves the canvas.
Cancel, focus loss, or resizing clears the aim without shooting.
The course camera fits each fairway to the available screen dimensions.

## Poki build

`npm run build:poki` creates a separate upload build in `poki-dist`.
`npm run test:poki` tests that compiled build without a dev server.
The GitHub workflow publishes it as the `Pocket-Golf-Poki` artifact.
See [POKI-SUBMISSION.md](POKI-SUBMISSION.md) for the upload checklist and form text.
The regular preview only enables it with `?poki`.
Automated tests use a simulated SDK, not live advertising.
Poki Inspector and physical iOS testing are still needed before release.
See `QA.md` for coverage. This project is not an approved Poki submission.

Reference: https://developers.poki.com/guide/sdk-html5

## CrazyGames Basic Launch

`npm run build:crazygames` produces `crazygames-dist`, separately from web and Poki.
This build has no platform SDK, ads, external runtime requests, or automation hooks.
Even a `?poki` query cannot enable Poki integration in this bundle.
`npm run test:crazygames` serves and tests the actual compiled files, including
the required portal viewports, touch cancellation, saves, and local two-player mode.
On Windows the test also exercises installed Microsoft Edge.
`npm run media:crazygames` captures the original renderer for three cover sizes
and two silent, normal-speed gameplay previews; the dev server must be running.
See [CRAZYGAMES-SUBMISSION.md](CRAZYGAMES-SUBMISSION.md) for submission text,
files, Basic Launch limitations, and remaining human checks.

Returning solo players continue at the first unfinished hole. Improved records
receive a new-best callout. The first hole shows a nonverbal drag cue until the
first stroke; reduced-motion players do not see the animation.

## CrazyGames rewarded preview

This separate build is for SDK testing after Basic Launch, not the initial upload.
Package it with `powershell -NoProfile -File scripts/package-crazygames.ps1 -Rewarded`.
Only an initialized CrazyGames environment with unblocked ads can offer a skip
in Pause, after a settled solo stroke on an unfinished, non-final hole. The
course picker remains free. Only adFinished advances Continue; no score is
awarded. Skips are stored separately until the player completes the hole.
No real ads run in the automated tests. Verify the SDK in CrazyGames' preview
and review Full Launch requirements before using that build.

Phones use compact portrait bars and a full-height course with sidebar controls
in landscape. Main phone controls have 44px tap targets. Dynamic viewport height
and safe-area padding keep the game inside browser chrome, notches, and home indicators.
