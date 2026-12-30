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
  seen happening), **measured** (tried on real streams, nothing built yet),
  **idea** (nothing is wrong, it would be better).
- *Size* is a guess: **S** is small, **M** needs some design and tests, **L** is
  a project.

## Planned for 3.4.0

Ideas 1, 2 and 17: they protect saved audio, which can't be downloaded again once
Twitch has deleted it. And idea 24: it finds sound that is missed today.

## Fixes

| # | What | Why | Sure? | Size | Version |
|---|---|---|---|---|---|
| 1 | Deleted audio must not come back when it is being compressed | Compression writes its result without looking whether the part is still there: up to 2 parts came back after a delete (`compress-db.js`, `putRecord` in `saved-db.js`) | tested, in a simulation | S | 3.4.0 |
| 2 | Start the storage worker again when it crashes | Nothing restarts it: saving stops in that tab until a reload, and each request can wait 20 s (`store-relay.js`, `store-client.js`). Writes sent again must not count twice. To test with a real crash, in both browsers | read | M | 3.4.0 |
| 3 | When a saved copy can't be used, try the other qualities | The part plays muted at once, even if another quality still has its sound (`segments.js`, reason "damaged") | read | S | |
| 4 | Limit how many samples an MP4 file can announce | A damaged file could fill the memory: 10 million samples took about 950 MB (`readTraf` in `mp4-read.js`). Very unlikely with Twitch's files | tested, with a made-up file | S | |
| 5 | The copied report must not name other channels | When the browser blocks the GitHub tab, *Report a problem* copies the full report, to paste in a public issue (`diagnostics.js`) | read | S | |
| 6 | Say so when *Report a problem* fails in the menu | The button only goes back to normal, with no message (`help-tab.js`) | read | S | |
| 7 | The report must describe the right video | It takes the first video of the page, maybe not the player's (`diagnostics.js`) | read | S | |
| 17 | Save again once the browser's full storage has room | After "storage full", the open VOD stays stopped and the report still says full, until a reload. *Save again* doesn't restart it either; auto-save does at its next run (`save-parts.js`, `worker-messages.js`) | read | S | 3.4.0 |
| 24 | Ask for every file before calling a part deleted | 480p is never asked once Source is gone (`NOT_AFTER_SOURCE` in `quality-order.js`), and a kind of file refused 10 times is asked for 1 part in 8 only (`refused-kinds.js`). So a part can be called deleted while a file is left. [Details](#24-ask-for-every-file-before-calling-a-part-deleted) | tested on Twitch, with the rules replayed | S | 3.4.0 |

**Waiting for an answer:** the black screen of
[issue 27](https://github.com/noahbds/Twitch-VOD-Unmuter/issues/27). 3.3.1 fixed
a possible cause; the reporter hasn't confirmed it.

### 24. Ask for every file before calling a part deleted

**Measured** on 2026-12-30, on 9 VODs muted in the last 60 hours, by asking for
every file of each muted part (at most 400 per VOD), and replaying today's rules
on the answers:

| Muted parts | |
|---|---|
| Gone from Source | 1,050 |
| Still in another file | 409 |
| Found with today's rules | 406 |
| Missed | 3 |

- The 3 missed parts are in one VOD, 2.5 hours after its stream. Only their 480p
  file was left. Earlier measurements had found it 0 times out of 1,029.
- Asking less often after 10 refusals missed nothing here, but 4 parts of 7,436
  in an earlier test.
- In the export of 2026-12-29, 310 of the 973 parts called deleted had at least
  one file never asked for, 480p not counted.

**Fix.** Keep today's order and shortcuts. Before calling a part deleted, ask once
for each file that was skipped, 480p included. The requests are tiny, and only for
parts found nowhere else.

**To check.** How many requests it adds on a big VOD where everything is gone, and
that *Small files* still never downloads the big ones.

## Improvements

| # | What | Why | Sure? | Size | Version |
|---|---|---|---|---|---|
| 8 | Share a download between the player and saving | The same file can be downloaded twice when both want it at the same moment | read | M | |
| 9 | Stop the checks of a VOD you left | They go on after you open another VOD in the same tab. They are usually short, and saving should probably go on | read | S | |
| 10 | Test more things done at the same time | Two tabs saving one VOD, a backup import during auto-save, a delete during a save. Idea 1 was found this way | idea | M | |
| 11 | Keep tests with damaged media files | 400,000 damaged files were tried once (2026-12-30) with no crash or freeze: worth keeping as a test | idea | S | |
| 18 | Test the next database change on a full copy of today's | The database is at version 4. Before a version 5: old saves, an update cut in the middle, two tabs open. Only the older updates have tests | idea | S | |
| 25 | On `.ts` VODs, ask for the originals before the `-unmuted` backups | The backup was there on 0 of 107 `.ts` VODs, and 0 of 346 times in the export: asked first, it is nearly always a lost request. On `.mp4` VODs it is the right one to ask first. Change the order only, never skip it (idea 24). Measured in [idea 21](#21-save-the-sound-while-the-stream-is-live) | measured | S | |

## Features

| # | What | Why | Sure? | Size | Version |
|---|---|---|---|---|---|
| 12 | *Verify saved audio* | Checks that saved parts can still be read and decoded, without playing the VOD. It would only report | idea | M | |
| 13 | A download limit for auto-save | For slow or metered connections. Today auto-save only slows down in a tab you use, and *Small files* avoids the big ones | idea | M | |
| 14 | How much auto-save downloaded | A total per week in the menu, to help choose the settings | idea | S | |
| 19 | How long the storage will last | "Full in about 3 weeks", from what auto-save added lately, next to the storage bar | idea | S | |
| 20 | What auto-save saved and missed | A short summary per channel over the last weeks: saved in time, already deleted. Helps choose which channels to keep | idea | M | |

## Big ideas

They could change what the extension can do. They are measured before any code:
only idea 21 is so far.

| # | What | Why | Sure? | Size | Version |
|---|---|---|---|---|---|
| 21 | Save the sound while the stream is live | Auto-save would no longer race against Twitch's deletions. [Design](#21-save-the-sound-while-the-stream-is-live) | measured, design written | L | |
| 22 | Auto-save on a computer that is always on | Nothing is saved while the computer sleeps | idea | L | |
| 23 | Take the sound from clips | A clip made before the muting may still have its sound | idea | M | |

### 21. Save the sound while the stream is live

**Problem.** Auto-save starts once Twitch has muted the VOD. That is often too
late: in the export of 2026-12-14 (one computer), 4,121 of 10,274 muted parts (40%)
were gone when auto-save last checked them.

**Idea.** During the stream, the recording still has all its sound. Keep the sound
of the chosen channels for a while, wait for the muting, keep the muted parts, and
delete the rest.

#### What was measured

On 2026-12-30, on real streams, without an account. The export is the one of
2026-12-29 (one computer).

| Question | Answer |
|---|---|
| Is the audio-only file there during the stream? | Yes, in 23 recordings of 23, about 5 seconds behind live |
| How big is it? | About 97 MB per hour of stream (up to 143) |
| Is its sound as good? | Same data as Source, 720p and 480p on 14 `.ts` recordings. 360p and 160p have less: 64 and 48 kbps |
| Is anything muted during the stream? | No: 0 of 167 recordings, about 1,400 hours |
| Do the files and times stay the same after the end? | Yes: 41 streams of 41, and 246 files of 246 |
| When does the muting come? | 7 of the 41 were muted: first seen between about 50 seconds and 3.5 minutes after the end. 3 of the 7 had more muted later, up to 8 minutes after the end |
| When are the files deleted? | Often **with the muting**: on 5 of the 7, no audio-only file was left at the first look (looks were about 45 seconds apart). 720p and 480p were not asked |
| How fast is catching up? | 1 hour of stream in about 10 seconds with 8 downloads at once, on a fast connection |
| Can the browser store it? | 4 hours written in about 2 seconds, and deleted in 0.5 seconds or less, in Chrome and Firefox |
| What would it have saved? | 178 of the 205 parts lost in the last 30 hours of the export, if always up to date. Two streams make up most of it |
| Which channels need it? | 8 channels of 60 have 81% of the lost parts, and 22% of the stream hours |

So waiting for the muting can't work on many VODs, however fast auto-save is: the
sound must be there **before**.

**It depends on the kind of recording.** On 146 muted VODs of 68 channels, up to 6
days old, a few parts of each were asked:

| Recording | VODs | Audio-only backup (`-unmuted`) still there |
|---|---|---|
| `.mp4` | 39 | On 33, for every part asked. The other 6 are from 2 channels, and have none |
| `.ts` | 107 | On none |

The export says the same: 0 parts lost of 2,461 on its `.mp4` VODs, 564 of 2,227 on
its `.ts` ones (VODs with requests in its log). No channel had both kinds, and all
the VODs of a channel met the same fate (44 channels of 44 with several).

**Limits of these numbers:** one hour of one night, and only 7 muted streams.

#### How it works

0. **Only where it is needed.** The kind of recording is known as soon as the stream
   starts. A `.mp4` channel whose backups were found before is left to today's
   auto-save: its sound isn't in danger. In the export, `.mp4` VODs are 127 of 229
   hours of stream. One muted VOD is enough to know a channel.
1. **Quick catch-ups, not a recording.** The recording can be read from its start at
   any time, so nothing has to run all along. Every 10 minutes, the parts that
   appeared since the last time are downloaded (60 parts, a few seconds).
2. **Always the audio-only file.** Never a video file. If it isn't there, the VOD is
   left to today's auto-save.
3. **Right after waking up,** or when the browser starts: catch up at once.
4. **One last catch-up at the end.** The end is looked for every 30 seconds while a
   chosen channel is live (one small request for all of them; every 2 minutes
   today). It doesn't wait for the muting, which can come within a minute.
5. **Sorting.** When Twitch announces muted parts, they are copied to the real saves
   and compressed as today, with the parts around them for clean joins. The rest
   waits 3 hours, in case more is muted, then is deleted.
6. **What is missing** (computer off, network) goes to today's auto-save.

Nothing is compressed before the muting: about 96% is thrown away, so that would be
work for nothing. Only the video-file wrapping is removed.

#### Storage

- **A database of its own** (for example `vod-unmuter-live`), in twitch.tv's
  storage. The real saves keep their database as it is: no update, and a bug here
  can't touch them.
- **A limit of its own**, 4 GB to start with. It never pushes out a real save, and
  is shown apart in the menu.
- **For the 8 channels above:** at most 3.2 GB at once when kept 3 hours, and about
  1.7 GB of downloads a day (20 days of the export).
- **When it is full:** first delete what waits after its muting was sorted, oldest
  first. Then stop live saving for the channel whose sound lasts longest, and leave
  it to today's auto-save. Never delete a muted part that isn't in the real saves.
- **Copy first, delete after.** A crash in between leaves a part twice, never zero
  times.

#### Looked at, and not worth it

- **Skipping silent parts:** 6 of 1,050 parts were nearly silent (0.6%).
- **Guessing which parts will be muted, from the music:** the sound must be
  downloaded first, so it saves no download. Twitch mutes blocks of about 3 minutes,
  with the talking around the music, so a wrong guess loses sound. At most, a way to
  choose what to delete first when the space is full.
- **Compressing during the stream:** about 96% would be compressed for nothing.
- **Smaller lists of parts:** reading the list again every 10 minutes is under 1% of
  the downloads. Its address works without asking for access again (55 minutes
  tested), so a catch-up needs one request before the parts.

#### When something goes wrong

| What happens | What it does |
|---|---|
| The computer sleeps during the stream | Catches up when it wakes: nothing lost if that is before the end |
| It sleeps before the end, and wakes after | Keeps what it had, up to 10 minutes behind when it went to sleep. Today's auto-save tries the rest |
| It is off for the whole stream | As today. Idea 22 is the only real answer |
| Nothing is muted | Everything is deleted 3 hours after the end. Muted later: as today |
| The VOD is deleted (seen once in the test) | Its waiting sound is deleted too |
| Subscriber-only VOD (27 of 194 refused without an account) | Opened as auto-save does, with the viewer's access. Otherwise left out, and said in the menu |
| Twitch says to slow down (429, 503) | Same limits as auto-save. The last catch-ups go first |
| The browser closes or crashes | What is stored stays. The next catch-up asks only for the missing parts |
| The channel is removed, or live saving is turned off | Its waiting sound is deleted, muted parts are kept |

#### What the viewer sees

- A choice per channel, *Save during the stream*, **off by default**, next to its
  cost: "about 100 MB per hour".
- The menu suggests it for channels whose sound is often gone (already known:
  `common/channel-lasting.js`).
- The space it takes, and what it saved that would have been lost.

#### Order of work

Each step can be tested alone. After 3.4.0: ideas 1, 2 and 17 make storing safer
first.

1. Dev version only: catch-ups and the separate database, for one channel. Nothing
   is moved to the real saves. Compare with Twitch's files after the end.
2. The faster look for the end, and the last catch-up. Measure how often it comes
   before the deletion.
3. Sorting, and cleaning up.
4. The limit, full storage, sleep, crashes, two tabs.
5. The menu, its texts in every language, the privacy page and the store texts.
6. A week of real use on the channels that lose the most, then decide.

#### Still to find out

- How often the last catch-up arrives in time. If it often doesn't, only the last
  minutes are at risk: up to 10 minutes of stream.
- A tab in the background: with no Twitch tab open, a work tab would open every 10
  minutes. Keeping it open during the stream, or catching up less often, may bother
  less.
- Memory and speed in Firefox with several streams at once.
- The sound of `.mp4` recordings, not compared yet between qualities.
- How the stores see it: whole streams are downloaded, even if most is deleted
  within hours.

**Another option, off by default:** keep the computer awake while a chosen channel
is live. Chrome should allow it with one more permission, probably not Firefox. To
check. It can't stop a laptop from sleeping when its lid is closed.

### 22. Auto-save on a computer that is always on

A small program for a NAS or a Raspberry Pi, that saves the sound and writes a
backup file to import in the extension. A second project to maintain. Idea 21
needs it less: a stream is often watched with the computer on.

### 23. Take the sound from clips

Only short moments, but often the best ones. **To measure first:** whether clips
of a muted part keep their sound, and whether their place in the VOD is known
precisely enough.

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
| Users sharing saved sound with each other | It would hand out copyrighted music, need a server, and break the privacy promise. The stores could remove the extension |
| Rebuilding the sound with AI | A muted part is silent: there is nothing to rebuild from, the result would be invented |
| Handling a part while it downloads (streaming) | Parts last about 10 s, and the sound is spread over the whole file: the end is needed first |
