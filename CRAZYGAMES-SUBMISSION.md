# Pocket Putt: CrazyGames Submission

Prepared 2026-11-27; course hazards updated 2026-12-13 for **Basic Launch**, not Full Launch.
No application has been submitted, agreement accepted, or account created by Codex.

## Upload Files

All prepared assets are in `release/crazygames/`:

| Field | File |
| --- | --- |
| Playable HTML5 build | `Pocket-Putt-CrazyGames.zip` |
| Landscape cover | `Pocket-Putt-cover-landscape.png` (1920 x 1080) |
| Portrait cover | `Pocket-Putt-cover-portrait.png` (800 x 1200) |
| Square cover | `Pocket-Putt-cover-square.png` (800 x 800) |
| Landscape preview | `Pocket-Putt-preview-landscape.mp4` (1920 x 1080) |
| Portrait preview | `Pocket-Putt-preview-portrait.mp4` (1080 x 1620) |

The videos are silent, approximately 18 seconds long, with an opening cover frame
followed by real game rendering and real mouse putts at normal speed.
The covers use original game artwork and the title only. No third-party logos.
MP4 is the prepared upload format; WebM recordings are retained as source backups.
Additional gameplay screenshots and a file checksum manifest are in the same folder.
Upload the **CrazyGames ZIP**, not the older Poki ZIP or the project source folder.
`index.html` is at the ZIP root; dependencies and license notices are bundled.

## Form Answers

**Title:** Pocket Putt

**Engine:** Phaser 3 (JavaScript, HTML5; Vite build tooling).

**Short description:**

Putt through 36 colorful mini-golf holes. Navigate bunkers, dodge water, and beat
your best scores, solo or with a friend on the same device.

**Full description:**

Pocket Putt is a miniature golf game with 36 shaped holes across Garden Club,
Blue Lagoon, and Afterglow Links. Pull back from the ball, line up your shot,
and release. Time your putt past moving walls, bank off rails, and dodge bumpers
and water to reach the cup in fewer strokes. Sand bunkers stop your ball, while
later holes combine obstacles for more demanding routes. The first four holes
keep things approachable before the extra challenges begin.

Play solo to beat your saved personal bests, or take turns with a friend in
same-device two-player mode. Every hole is available from the course picker,
so you can practice a favorite or jump to a new challenge.

**Controls:**

- Mouse: drag backward from the ball, then release to putt.
- Touch: touch the ball, pull backward, and release.
- Pull farther for more power. The ball travels opposite the drag.
- R restarts the hole. The on-screen pause, restart, and course buttons work
  with mouse or touch. Escape cancels aiming or pauses (it can also exit
  browser fullscreen, so use the on-screen pause button on the portal).
- Two players take turns on one device; each finishes the hole before handoff.

**Suggested categories/tags:** Sports, Golf, Mini Golf, Casual, 2 Player.
Use only matching categories offered by the form.

**Players:** 1 or 2, local same-device play. No online multiplayer.

**Devices/orientations:** Desktop, phone, tablet; portrait and landscape.
Browser testing is complete; physical-device checks remain recommended below.

**Already released:** Yes, publicly playable on GitHub Pages.

**Existing public URL:** https://timmyrow.github.io/Pocket-Golf/

The public URL serves the web version. Upload the prepared ZIP for the
separate CrazyGames candidate.

**Source:** https://github.com/TimmyRow/Pocket-Golf

**SDK integrated:** No. This is a Basic Launch build with no monetization.
Do not mark it as Full Launch-ready or SDK-integrated.

**Development disclosure, if requested:** Built with Phaser 3 and JavaScript,
with AI-assisted development using ChatGPT/Codex. Course artwork is rendered
by the game; Phaser and Lucide notices are included.

**Privacy/save behavior:** No game account, analytics, backend, or personal-data
collection in this build. Completed solo scores are stored in localStorage for
this browser profile and site, along with which obstacle tips have been shown.
They do not sync between devices, profiles, or
the GitHub and CrazyGames origins. Clearing site data/private browsing can erase
scores. In-progress putts and two-player session totals are not saved.

## Submission Steps Requiring You

1. Open https://developer.crazygames.com/ with a parent/guardian. Review account
   eligibility, terms, and the role of the adult before accepting any agreement.
   Use truthful details; this packet does not supply personal/account information.
2. Confirm that you have not signed a conflicting exclusive publishing agreement.
   A pending application is different from a signed agreement.
3. Start a new game submission and upload the CrazyGames ZIP.
4. Run the portal's preview/test tools. Check that it opens Pocket Putt, all
   36 holes are present, and it makes no Poki requests.
5. Add the prepared text, three covers, and landscape/portrait previews.
   Recheck live form fields and accepted media formats before upload.
6. Review all answers, submit once, and keep the confirmation/game ID.

Do not upload the private source or tests. Do not claim acceptance or income.
Basic Launch has no ads or monetization. If selected for Full Launch, integrate
the CrazyGames SDK, applicable save/data functionality, and platform advertising,
then rerun platform tests and review payment arrangements with a parent/guardian.

## Remaining Human Playtest

Automation verifies behavior, not whether every player will find a game fun.
Before submitting, ask two people unfamiliar with it to play without coaching:

- Can they discover the pull-back motion on hole 1?
- Do they choose another hole after finishing the first three?
- Does aiming feel controllable on a real iPhone/iPad and Android phone?
- Do touch cancellation, rotation, and returning from another app work?
- Does sound resume after a phone interruption and tapping Resume?
- Can each person explain how to improve their score?

Record confusion and frustration, not just whether they say they like it.
Physical-device, low-memory Chromebook, and authenticated CrazyGames portal
testing are not replaced by browser emulation. Acceptance is not guaranteed.

## Official References

- Launch process: https://docs.crazygames.com/
- Technical: https://docs.crazygames.com/requirements/technical/
- Gameplay: https://docs.crazygames.com/requirements/gameplay/
- Covers and videos: https://docs.crazygames.com/requirements/game-covers/
- Quality: https://docs.crazygames.com/requirements/quality/

Requirements were checked on 2026-11-27. Recheck before final submission.

## Rebuilding The Packet

Run `npm run build:crazygames`, `npm run test:crazygames`, and the other test
commands in README. With the dev server running, `npm run media:crazygames`
recreates covers and raw WebM captures. Set the `FFMPEG` environment variable to
a local FFmpeg executable to also create H.264 MP4s with the cover opening frame.
FFmpeg is a local preparation tool, not a shipped game dependency.
Run `node scripts/verify-crazygames-media.mjs` after recording and encoding.
Finally run `powershell -NoProfile -File scripts/package-crazygames.ps1` from
the project root. This creates the runtime ZIP, copies this guide and test
results, validates the archive entries, and creates SHA-256 file checksums.
