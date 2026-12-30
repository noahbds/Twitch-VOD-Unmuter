# Ideas for future versions

Everything that could go in a next version: fixes, improvements and features.
Nothing here is promised. What was released is in [CHANGELOG.md](../CHANGELOG.md).

**How to use it**

- Add an idea to the table it fits, with the next free number. A number is never
  reused, so "idea 7" always means the same thing.
- When it is planned, fill in *Version*. When it is released, remove its line:
  the changelog has it from then on.
- When it is refused, move it to [Not planned](#not-planned) with the reason, so
  it isn't discussed again from the start.

**Columns**

- *Sure?*: **tested** (seen happening), **read** (found by reading the code, not
  seen happening), **idea** (nothing is wrong, it would be better).
- *Size* is a guess: **S** is small, **M** needs some design and tests, **L** is
  a project.

## Suggested for 3.3.3

Ideas 1 and 2: they protect saved audio, which can't be downloaded again once
Twitch has deleted it.

## Fixes

| # | What | Why | Sure? | Size | Version |
|---|---|---|---|---|---|
| 1 | Deleted audio must not come back when it is being compressed | Compression writes its result without looking whether the part is still there: up to 2 parts came back after a delete (`compress-db.js`, `putRecord` in `saved-db.js`) | tested, in a simulation | S | |
| 2 | Start the storage worker again when it crashes | Nothing restarts it: saving stops in that tab until a reload, and each request can wait 20 s (`store-relay.js`, `store-client.js`). Writes sent again must not count twice. To test with a real crash, in both browsers | read | M | |
| 3 | When a saved copy can't be used, try the other qualities | The part plays muted at once, even if another quality still has its sound (`segments.js`, reason "damaged") | read | S | |
| 4 | Limit how many samples an MP4 file can announce | A damaged file could fill the memory: 10 million samples took about 950 MB (`readTraf` in `mp4-read.js`). Very unlikely with Twitch's files | tested, with a made-up file | S | |
| 5 | The copied report must not name other channels | When the browser blocks the GitHub tab, *Report a problem* copies the full report, to paste in a public issue (`diagnostics.js`) | read | S | |
| 6 | Say so when *Report a problem* fails in the menu | The button only goes back to normal, with no message (`help-tab.js`) | read | S | |
| 7 | The report must describe the right video | It takes the first video of the page, maybe not the player's (`diagnostics.js`) | read | S | |
| 17 | Save again once the browser's full storage has room | After "storage full", the open VOD stays stopped and the report still says full, until a reload. *Save again* doesn't restart it either; auto-save does at its next run (`save-parts.js`, `worker-messages.js`) | read | S | |

**Waiting for an answer:** the black screen of
[issue 27](https://github.com/noahbds/Twitch-VOD-Unmuter/issues/27). 3.3.1 fixed
a possible cause; the reporter hasn't confirmed it.

## Improvements

| # | What | Why | Sure? | Size | Version |
|---|---|---|---|---|---|
| 8 | Share a download between the player and saving | The same file can be downloaded twice when both want it at the same moment | read | M | |
| 9 | Stop the checks of a VOD you left | They go on after you open another VOD in the same tab. They are usually short, and saving should probably go on | read | S | |
| 10 | Test more things done at the same time | Two tabs saving one VOD, a backup import during auto-save, a delete during a save. Idea 1 was found this way | idea | M | |
| 11 | Keep tests with damaged media files | 400,000 damaged files were tried once (2026-12-30) with no crash or freeze: worth keeping as a test | idea | S | |
| 18 | Test the next database change on a full copy of today's | The database is at version 4. Before a version 5: old saves, an update cut in the middle, two tabs open. Only the older updates have tests | idea | S | |

## Features

| # | What | Why | Sure? | Size | Version |
|---|---|---|---|---|---|
| 12 | *Verify saved audio* | Checks that saved parts can still be read and decoded, without playing the VOD. It would only report | idea | M | |
| 13 | A download limit for auto-save | For slow or metered connections. Today auto-save only slows down in a tab you use, and *Small files* avoids the big ones | idea | M | |
| 14 | How much auto-save downloaded | A total per week in the menu, to help choose the settings | idea | S | |
| 19 | How long the storage will last | "Full in about 3 weeks", from what auto-save added lately, next to the storage bar | idea | S | |
| 20 | What auto-save saved and missed | A short summary per channel over the last weeks: saved in time, already deleted. Helps choose which channels to keep | idea | M | |

## Project

| # | What | Why | Sure? | Size | Version |
|---|---|---|---|---|---|
| 15 | Move to `@eslint/js` 10 | [Pull request 23](https://github.com/noahbds/Twitch-VOD-Unmuter/pull/23) fails its build | tested | S | |
| 16 | Security alerts of the build tools | They come from `web-ext`, which isn't in the extension: look again when it is updated | read | S | |

## Not planned

| What | Why not |
|---|---|
| Tests on `main` and in GitHub's checks | They exist, and are run before each release on the maintainer's computer: a choice |
| Settings for retries and simultaneous downloads | More to understand, for something that adapts by itself |
| A diagnostics page in the released extension | The *Help* tab and *Report a problem* cover it |
| Choosing files from success statistics | Already done per VOD: kinds of files Twitch keeps refusing are asked less often |
| Stream tables spread over several packets (MPEG-TS) | Never seen on Twitch. To look at again if it happens |
| A protocol version between the page and the storage worker | Both are in the same file: they always match |
| Removing the listener in `timed-fetch.js` | It lets the player cancel a download that has started |
| Automatic backups, or backups to an online service | Backups stay manual, and nothing leaves the browser |
| Handling a part while it downloads (streaming) | Parts last about 10 s, and the sound is spread over the whole file: the end is needed first |
