# CrazyGames Candidate Verification

Game: Pocket Putt. Target: Basic Launch. Initial verification: 2026-11-27.
Hazard, browser regression, compiled-build, and media verification updated 2026-12-13.

## Current hazard update

Sand now stops the ball immediately on entry, with normal launch power on
the next stroke. Pond warnings explain the reset and stroke cost. Aiming
markers and impact effects distinguish sand from water.

Moving walls are present on six holes. Each new obstacle is introduced only
when first encountered. The separate rewarded preview passed six simulated
SDK cases: success, failure, blocked, unavailable, two-player, and timeout.
No live ad delivery or portal approval was tested.

Passed: 17 physics/geometry checks including all 36 solutions, four hazard
browser configurations, and two targeted compiled Basic Launch checks
(package validation and both hazards at 320 x 568). Both web and Basic
Launch builds succeeded. The remaining regression reports and promotional
media below are from the previous build, not a complete rerun.

## Previous build results

| Suite | Passed |
| --- | ---: |
| Physics, 36-hole solvability, geometry, refresh-rate independence, bunkers | 14 |
| General browser gameplay and save regressions | 18 |
| Phone/tablet/desktop browser configurations | 14 |
| Compiled Poki compatibility regressions | 10 |
| Compiled CrazyGames candidate | 22 |
| Dedicated phone sizing, tap targets, safe areas and browser-bar resizing | 10 |
| Bunker entry, escape and restart with actual browser input | 4 |
| Cover/video format and decoded-frame verification | 5 |
| Total | 97 |

All listed checks passed locally for the previous build. The GitHub Pages workflow runs the gameplay
and build tests before deploying the web version. Media checks run separately.

The CrazyGames runtime ZIP is approximately 355 KB; see checksums.json for exact bytes. Relative assets, root index.html,
bundled licenses, absence of SDK/ad requests, and absence of development hooks
were checked. A `?poki` query cannot activate the Poki SDK in this build.

Both MP4s are 18 seconds long. Landscape is 1920 x 1080 and portrait is
1080 x 1620. Five decoded frames per video were checked for nonblank content
and change; representative frames and all cover layouts were visually reviewed.
Videos have no audio track and are under 1 MB each.

## Changes And Findings

Hazard update, 2026-12-13:
- Added sand bunkers to 13 selected holes, beginning at hole 5. The first four
  holes, hole ordering, pars, and existing stored scores remain unchanged.
- Four late holes combine bunkers with additional water or bumpers.
- Sand increases rolling drag without adding penalties or preventing escape.
  The aiming preview uses the same hazard physics as the real shot.
- All 36 holes were solved using actual simulated strokes along clear routes.
  Full-power shots in every direction settle without escaping the fairway.
- Added unit coverage for bunker slowdown, escape, prediction, and placement.
- Added mouse/touch bunker entry, escape, restart, and screenshot checks across
  desktop, phone portrait/landscape, and WebKit tablet configurations.
- Initial hazard test shots hit the tee's dogleg and a bumper; the test route
  now approaches from the fairway and angles its escape around the bumper.
  WebKit checks use delivered pointer coordinates rather than unrounded requests.
- A device test measured the old canvas size 220ms after iPad rotation. It now
  waits up to two seconds for the rendered canvas to match the board before
  applying the same fit assertions. All 14 device cases passed on the rerun.
- One compiled iPad test timed out waiting for a first-hole win. Its isolated
  retest and the full 22-check suite passed after adding canvas-sizing and
  rendering readiness checks before the test's drag gesture.
- Regenerated and verified all three covers and both silent MP4 previews.

Phone layout update, 2026-12-06:
- Compact portrait bars leave 24 additional CSS pixels for the course on narrow phones.
- Landscape phones use sidebar controls and a full-height course.
- Primary phone controls have at least 44 x 44 CSS pixel tap targets.
- Checked 320-430px portrait widths and 568-932px landscape widths, including
  simulated notch/home-indicator insets and a 56px viewport-height reduction.
- The course stays visible without page scrolling; longer menus scroll inside
  their panel on small screens. Physics and saved records are unchanged.
- One early submission test overlapped its build and encountered missing files.
  The completed build was tested again successfully.
- One iPad Pro simulation timed out during concurrent browser testing. The full
  device matrix passed when rerun on its own; physical hardware remains untested.

Previous preparation changes:

- Returning players can continue at the first unfinished hole without resetting
  their stored solo records.
- Improved existing scores show a new-best message; tying a score does not.
- New players get an animated pull gesture on the first hole. It disappears
  while aiming/after a stroke and is disabled for reduced-motion preferences.
- Fixed the result overlay immediately suspending the victory sound.
- Disabled browser text selection and touch callouts over the game surface.
- Kept all 36 layouts and original record IDs unchanged.
- Added an isolated ad-free, SDK-free Basic Launch build and automated checks.

Two initial browser failures coincided with development hot reloads and passed
after rerunning the settled code. Two submission-test failures were harness
assumptions: asynchronous audio resume and browser focus scrolling before input
testing. The assertions now wait for resume and compare against the initial
iframe scroll position; wheel/keyboard input does not scroll the parent.

Media verification rejected an initial stale-frame recording. Direct canvas
stream recording and decoded MP4 frame checks replaced that capture method.
The rejected recording is not the final upload preview.

## Limits

Chromium touch events were used for touch tests. WebKit configurations are
browser-engine tests, not physical iPhones or iPads. Installed Microsoft Edge
and Firefox were also tested. No physical devices or low-memory Chromebook
were available. No authenticated CrazyGames portal preview, application, or
publisher approval occurred.

Tests verify correctness and prevent regressions; they cannot prove that the
game is perfect or fun for everyone. The submission guide includes a short
uncoached human playtest and the remaining portal/account steps.

Raw reports and media are under `qa/` and `release/crazygames/` (git-ignored).
The prepared release folder includes report copies and SHA-256 checksums.
