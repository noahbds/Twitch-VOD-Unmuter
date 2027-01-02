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
Twitch has deleted it. And ideas 24 and 25: the first finds sound that is missed today,
the second saves requests in the same code. All five are written (2026-12-30), not
released yet.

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
| 25 | On `.ts` VODs, ask for the originals before the `-unmuted` backups | The backup was there on 0 of 107 `.ts` VODs, and 0 of 346 times in the export: asked first, it is nearly always a lost request. On `.mp4` VODs it is the right one to ask first. Change the order only, never skip it (idea 24). Measured in [idea 21](#21-save-the-sound-while-the-stream-is-live) | measured | S | 3.4.0 |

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
of the channels at risk for a while, wait for the muting, keep the muted parts, and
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

**The end of a stream, second by second.** Twitch's site gets a message when a
stream ends (`wss://hermes.twitch.tv/v1`, topic `video-playback-by-id.<channel id>`,
type `stream-down`). Followed for 11 minutes on 272 live channels, without an
account; 6 streams ended:

- The message came 1 to 6 seconds after the end of the recording, and about 1 second
  before Twitch's API said it had ended.
- The list of parts was already complete: nothing was added in the next 30 seconds
  (5 streams of 5 that could be read).
- One was muted, 45 seconds after the message. At that moment its audio-only, 480p
  and 720p files were gone for the 8 parts asked. Source had 4 of 8, then 1 of 8
  six seconds later.

Another project measured the same message in October 2026
([LurkLoot](https://github.com/jamezrin/lurkloot/pull/768)): 36 ends in 25 minutes
on 200 channels, all without an account. It isn't documented by Twitch, so it can
change or stop.

**The work for the computer.** For each part, about 12 ms of processor time (Apple
M5): 6 to download, 4 to take the sound out and pack it, 2 to store it. That is 5 to
10 seconds per hour of stream, and several times more on a slow computer. Measured
in Node, except for storing: the browser adds its own.

#### How it works

0. **The extension chooses the channels,** unless the viewer wants to (see *What the
   viewer sees*). Among those auto-save follows: a channel that was muted before, or is new. Not one
   never muted, and not an `.mp4` recording: Twitch keeps its sound, so it is left to today's auto-save.
1. **Quick catch-ups, not a recording.** The recording can be read from its start at
   any time, so nothing has to run all along. Every 10 minutes, the parts that
   appeared since the last time are downloaded (60 parts, a few seconds).
2. **Always the audio-only file.** Never a video file. If it isn't there, the VOD is
   left to today's auto-save.
3. **Right after waking up,** or when the browser starts: catch up at once.
4. **One last catch-up at the end,** as soon as Twitch's message arrives. It goes
   before every other download, and doesn't wait for the muting. One connection is
   enough for all the channels. As the message can stop working, the API is still
   asked every 30 seconds while such a channel is live (one small request for all).
5. **Sorting.** When Twitch announces muted parts, they are copied to the real saves
   and compressed as today, with the parts around them for clean joins. The rest
   waits 3 hours, in case more is muted, then is deleted.
6. **What is missing** (computer off, network) goes to today's auto-save.
7. **At most 6 streams at once** in automatic, those that lose the most first. They share one
   queue of downloads: more streams make it longer, not heavier. It slows down in a
   tab the viewer uses, like auto-save.

**The choice of channels** was first "after a first loss". On 2026-12-30 it was tried
again on the same 20 days of the export (288 streams, 60 channels, 3,507 parts lost),
with the kind of each recording asked to Twitch. The computer is taken as always on.

| Kind | Streams | Muted parts | Lost |
|---|---|---|---|
| `.mp4` | 124 | 12,169 | 15, on 1 stream |
| `.ts` | 164 | 9,919 | **3,492, on 48 streams** |

| Rule | Lost parts covered | Only streams checked within 3 hours | Downloads a day |
|---|---|---|---|
| After a first loss, 5 at once (before) | 52% | 79% | 2.2 GB |
| `.ts`, muted before, 5 at once | 64% | 97% | 2.3 GB |
| `.ts`, muted before or new, 5 at once | 91% | 95% | 3.1 GB |
| **`.ts`, muted before or new, 6 at once (now)** | **98%** | not counted | 3.3 GB |
| The same, 8 at once | 98% | not counted | 3.5 GB |
| Every `.ts` stream, no limit | 100% | not counted | 4.8 GB |

- **A channel can have both kinds:** 8 of the 60 did. So each stream is looked at when it is
  first followed: its list of parts is read, and an `.mp4` one is left at once.
- Before, sound that lasted on a channel's `.mp4` recordings kept its `.ts` ones from
  being saved: Ponce lost 33 parts on one of those.
- Auto-save notes the kind of each VOD it checks (`mp4`), for the menu and its estimates.
- **Limits:** one user's channels, 20 days. Some of the losses were on streams only
  checked days later, where a prompt auto-save might have been enough. Hence the third column.
- On the web, nothing better was found: other tools give from some hours to a day or more
  for how long the sound lasts, and none says what it depends on.

Nothing is compressed before the muting: about 96% is thrown away, so that would be
work for nothing. Only the video-file wrapping is removed.

#### Storage

- **A database of its own** (for example `vod-unmuter-live`), in twitch.tv's
  storage. The real saves keep their database as it is: no update, and a bug here
  can't touch them.
- **A limit of its own**, at most 4 GB, less when the disk has little room. The
  extension sets it. It never pushes out a real save, and is shown apart in the menu.
- **For the 8 channels that lose the most:** at most 3.2 GB at once when kept 3
  hours, and about 1.7 GB of downloads a day. Packed, it may be less: 73% of the
  files' size on one `.ts` recording.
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
| Twitch's message doesn't come | The API's answer, up to 30 seconds later |
| Two streams end together | Both last catch-ups go before the rest. Not seen within a minute on the 8 channels that lose the most (48 streams) |
| The browser unloads or freezes our tab | Asked not to: `autoDiscardable: false` (Chrome, and Firefox from 116). Chrome doesn't freeze a tab that holds a Web Lock others wait for |
| The channel is removed, or live saving is turned off | Its waiting sound is deleted, muted parts are kept |

#### What the viewer sees

**One switch, off by default:** *Save during the stream*. Once on, it has two modes:

| Mode | Which channels | For whom |
|---|---|---|
| **Automatic** (the default) | The extension chooses, and changes its choice as it learns. Nothing to do | Nearly everyone |
| **I choose** | Only the channels ticked by the viewer, even one that never lost sound | Those who want one channel for sure, or fewer downloads |

- **The choice is in the auto-save channel list,** where each channel already has its
  own options (pause, days kept). A tick, *Save during the stream*, appears there in
  *I choose* only. In automatic, the list only shows which channels are saved live.
- **Going to *I choose* starts from what automatic had chosen,** so there is no empty
  list to fill. Going back to automatic keeps the ticks for the next time.
- **A ticked channel is never left out by the limit of 5.** The space limit still
  counts for all. If it stops a ticked channel, the menu says so.
- **Next to each tick,** the channel's own cost and need: "about 1.2 GB a week, lost
  34 parts lately", or "Twitch keeps its sound: not needed".
- **Only auto-save channels** can be ticked. A paused channel isn't saved live either.
- **Stored** as one setting for the mode (`off`, `auto`, `manual`) and `live: true` in
  the channel's existing rule (`channelRules`), which stays small enough to be synced.

Turning it on shows what it implies, to accept or cancel:

> **Save during the stream?**
>
> Twitch often deletes the sound as soon as it mutes a VOD. With this on, VOD
> Unmuter saves the sound while the stream is still live, for channels that often
> lose it. You can also choose the channels yourself.
>
> - **Downloads:** about 100 MB per hour of stream. It can reach several GB a day:
>   avoid it on a limited connection.
> - **Space:** up to 4 GB for a few hours. Parts that aren't muted are then deleted.
> - **Your computer must be on,** with the browser open, during the stream.

- **With the viewer's own numbers** once auto-save has run for a few days: "about 2 GB
  a day with your channels".
- **Said once, when it would have helped:** a line in the menu, "12 parts were deleted
  before they could be saved. Saving during the stream could help." Once dismissed,
  it doesn't come back.
- **In the menu while it is on:** which channels are saved live and why, the space it
  takes, and what it saved that would have been lost.
- **Turned off:** it stops downloading, and deletes what waits. Muted parts already in
  the real saves stay.

#### The Dev page's *Live saving* tab

In the dev version only (`dev-debugging`). It shows, measures and records; it starts
nothing and changes nothing. It is built **with step 1**, not after: it is how the
prototype is judged.

**Now**

- Each stream followed: channel, `.ts` or `.mp4`, live since, parts stored out of
  parts there, how far behind live, next catch-up.
- The mode, and for **every** auto-save channel why it is saved live or not (lost
  before, backups last, never muted, over 5, ticked, no space).
- The connection for Twitch's messages: open or not, since when, last message,
  reconnections.
- The waiting space: used, limit, per channel, and what will be deleted when.

**Each stream, in order** (a timeline with exact times)

- Catch-ups: why (10 minutes, waking up, end), parts, bytes, time, failures.
- The end: when the recording ended, when the message came, when the API said it, and
  when the last catch-up started and finished.
- The muting: when it was seen, which parts, and **the margin**: how long the last part
  was safe before it. Negative means too late.
- The sorting: parts moved to the real saves, parts missing and why, parts deleted.
- The result: **parts saved that would have been lost**, by asking Twitch which files
  are still there, at the muting and again 10 minutes later. Once isn't enough: see
  *What is built*.

**Totals and graphs**

- The margins of all streams, and how many were too late.
- Parts rescued, against bytes downloaded and bytes thrown away.
- Per hour of stream: downloads, time spent unpacking and storing, space at its peak.
- The automatic choice, judged afterwards: channels chosen for nothing, and channels
  that lost sound without being chosen.
- Memory where the browser tells it (Chrome). Processor time can't be read by an
  extension: the time spent in each step is shown instead.

**Problems it points out by itself**

- A last catch-up later than the muting; a message that never came or came after the
  API; a gap in the parts; a catch-up skipped, and why (asleep, no tab, another run).
- Waiting sound past its time, more space used than counted, a part in neither place.
- A part whose stored sound differs from Twitch's file, on a few parts per stream.

**Log and export**

- Every step in the log, under its own stage (`live`), to filter on it alone.
- Kept apart from the other traces, so that a night of streams doesn't push them out.
- In the export: `live/` with one file per stream, `tables/live.csv` with one line per
  stream, and a part in `ai-summary.md`. As elsewhere, no token and no address.

**Where.** `src/pages/dev/tabs/live-tab.js` (the tab), `src/dev/collect/` (what is
recorded, in the background, the page and the storage worker), `src/dev/analysis/live.js`
(the numbers) and `src/dev/analysis/findings/` (the problems).

#### What is built (steps 1 to 5)

Measured on 2026-12-30 with the extension itself, on real streams, without an account.
Eight `.ts` streams of channels muted before were followed at once in Chrome, with a
copy of the build whose limit of one stream was raised.

| What | Result |
|---|---|
| Followed | 8 streams for 75 minutes, 31 hours of sound: 60 catch-ups, none failed, no part missing |
| First catch-up | 1.7 to 3.9 hours of stream in 8 to 66 seconds |
| Every 10 minutes | About 60 parts, in 1.1 seconds (half of them under that; at most 6.4) |
| Downloaded | 101 MB per hour of stream, stored as 75 MB |
| Time per part | 8 ms to take the sound out, 1 ms to store it. Page memory: up to 62 MB |
| Same sound as Twitch's files | Yes, on 16 parts of 16 downloaded again |
| Muted | The 3 streams that ended. **113 muted parts of 113 were stored** |
| Firefox | One stream: 0.55 hour in 4.3 seconds, and 3 parts of 3 the same |

The three ends (the end was seen by the API, 40 to 68 seconds after it):

| Muted parts | Last part stored | Twitch's files |
|---|---|---|
| 76 | 28 to 58 seconds before the muting | Audio-only still there 5 seconds after the muting was seen. 80 seconds after: none, in any quality (19 parts asked) |
| 18 | From 29 seconds before the muting was seen to 1 second too late | Audio-only still there 2 seconds after. 25 seconds after: none (5 parts asked) |
| 19 | **At least 1 second too late:** the end and the muting were in the same answer, 45 seconds after the end | 18 of the 19 gone 2 seconds after |

- **The last catch-up can lose the race** with a look every 2 minutes. Nothing was lost
  the third time only because the muted parts were older than the last 20 added. Step 2
  (Twitch's message) is needed.
- **Asking Twitch once at the muting isn't enough:** the files can go a minute later. The
  first version counted 0 rescued on the first two streams. It now asks again 10
  minutes later (tested, but not seen yet on a real muted stream).

With Twitch's message (step 2), the same day: 10 `.ts` streams followed at once for 85
minutes, 41 hours of sound. 163 catch-ups, none failed; the connection never broke. 5 ended:

| Stream | Last sound stored after the message | The API said it | Muting first seen after the message | Muted parts stored | Twitch's files then |
|---|---|---|---|---|---|
| 1 | 0.4 second | 11 seconds after the message | 1 min 41 s | 180 of 180, in 2 goes | All 40 asked still there, also 10 minutes later |
| 2 | 0.4 second | 23 seconds | 4 min 53 s | 18 of 18 | **All 18 gone** |
| 3 | 1.7 seconds | 22 seconds | Not muted | | |
| 4 | 0.5 second | 12 seconds | 1 min 12 s | 227 of 227, in 2 goes | All 40 asked still there |
| 5 | 1.0 second | 2 seconds | 1 min 2 s | 36 of 36 | **All 36 gone** |

- **Every last catch-up was in time,** by at least 31 seconds, and all 461 muted parts
  were stored and moved to the real saves.
- **Twitch can mute in several goes,** up to 8 minutes apart here. Each was sorted when
  it was seen.
- **It isn't needed on every `.ts` stream.** 54 of the 461 parts were gone from Twitch when
  the muting was seen, on 2 streams of 4. Auto-save would probably have been enough for the
  other 2. The week of real use must say how often each happens.

What it does otherwise than written above:

- **A catch-up is 20 minutes of stream at most** (120 parts, about 2 seconds). A long
  stream begun late is caught up with piece by piece, in turn with the others, and a
  stream that ends goes before the next piece.
- **The end:** Twitch's message, on one WebSocket for all the streams followed, without
  an account; the API is asked every 30 seconds meanwhile. If the API still says live 90
  seconds after the message, the stream was only cut, and is followed again.
- **Space getting short** (the last fifth of the 4 GB): in automatic, fewer and fewer
  streams are followed, and those that lose the least are left, one after the other. What
  they stored stays, and is sorted. Ticked channels are never left for that. No space at
  all isn't a failure: it is tried again, as streams that end make room.
- **Our own tab stays open** while a stream is followed, instead of opening every 10
  minutes. It says so. It isn't unloaded (`autoDiscardable`), and holds a Web Lock.
- **The 4 GB count only sound from before a stream's end.** What waits after the end is
  deleted within hours, so it doesn't stop a stream being saved. When 4 GB are reached, it
  stops.
- **It leaves 2 GB free** in twitch.tv's storage for the real saves, so the limit can be
  under 4 GB. When little is left, what remains of streams already sorted goes first.
- **Turned off, or the channel removed:** the sound isn't deleted at once. It is sorted
  and cleaned like the rest, so a wrong click loses nothing. If the end isn't known
  (auto-save no longer looks at the channel), 3 hours after the last thing known of it.
- **A VOD deleted on Twitch:** its waiting sound goes after 3 refusals, an hour apart.
- A recording can also be deleted by hand in the menu's *Live* tab; a stream still live is
  then no longer followed.
- **A tab of its own in the menu,** *Live* (not ticks in the auto-save list), in the dev
  version only until it is released: the switch with its warning, what is
  happening now (with how far a download is, or why none can start), what is stored and the
  room left, each recording with what Twitch muted and whether that sound is stored, its
  history, and why each channel is saved live or not.

How sorting works (built on 2026-12-30):

- As soon as the muting is seen, the muted parts are copied to the real saves 10 at a
  time, with the frames around each stretch, and deleted from the waiting sound once the copy
  is written. They are made smaller, count in the *Storage limit*, and play like any save.
- No room there: they stay, are never deleted by the cleaning, and are tried again every hour.
- Before the cleaning, 3 hours after the end, the list of parts is read once more: what was
  muted meanwhile is moved first. Without that list, nothing is deleted.
- A VOD whose saved sound you deleted, or that you watched whole, gets nothing.
- What only live saving kept still counts as lost for the automatic choice, or a channel
  saved well would stop being chosen.

Checked on a real muted VOD (`test/suites/live-sorting.cjs`): 18 muted parts of 18 moved,
and heard in the player with every original of them refused. Not seen yet: the whole chain, from
a stream's real end to the cleaning 3 hours later.

Not measured yet: `.mp4` recordings, a real sleep of the computer, a slow computer or
connection, Firefox over a whole stream.

#### Order of work

Each step can be tested alone. After 3.4.0: ideas 1, 2 and 17 make storing safer
first.

1. **Built on 2026-12-30** (on a branch of `dev-debugging`; see *What is built*). Dev
   version only: catch-ups and the separate database, for one channel, **with the
   Dev page's tab**. Compare with Twitch's files after the end.
2. **Built on 2026-12-30.** The end of the stream: Twitch's message, the API as a fallback, and the last
   catch-up. Measure how often it comes before the deletion.
3. **Built on 2026-12-30.** Sorting, cleaning up, and the choice of the channels.
4. **Built on 2026-12-30.** The limit, full storage, sleep, crashes, several streams.
5. **Built on 2026-12-30.** The switch, its two modes and its warning, the menu, the texts in every language, the
   privacy page and the store texts. To do when it is released: take away the dev version's
   gate (`isDevMode` in `live-save.js`, `startInDev` in `menu/live-tab.js`), a part in the
   README, a store image.
6. A week of real use on the channels that lose the most, then decide.

#### Two days of use (2026-12-30 to 2027-01-02, one computer, Firefox)

- 5 streams followed to their end, 28.5 hours: 10,238 parts of 10,238 stored. Twitch's
  message came 5 to 14 seconds after each end, and the last parts were stored within
  1.5 seconds of it.
- 1 of the 5 was muted: 265 parts, all stored. About 66 were gone at Twitch (from 40
  asked about), for 2.2 GB downloaded in all. Too few to decide on a release.
- The extension ran 26% of the time. Most of the 150 other lost parts were streamed
  while the computer slept.
- Fixed since: a stream is followed as soon as a run finds it (it waited for the next
  2-minute look, and the computer could sleep first: 3 streams missed, 2 an hour late);
  audio-only files that the list of qualities leaves out are found in their folder;
  auto-save waits up to 2 minutes for the muted parts to be moved, instead of
  downloading them too.

#### Still to find out

- Why caseoh_'s stream of 2026-12-31 wasn't in Twitch's list of the channel's VODs during its
  first 80 minutes (4 runs): such a stream can't be followed. Another way to
  see it is live is needed.

- How often the last catch-up arrives in time, over many streams: with Twitch's message,
  5 of 5 so far.
- Whether the connection for Twitch's message stays open for hours in Firefox. Left alone
  for 2 minutes, it did, with the 30-second looks. In Chrome it stayed open for the whole
  85 minutes.
- How much it saves that auto-save would have missed. If that is very little, it isn't
  worth releasing.
- Long streams muted while still live: a user of TwitchDownloader
  [says it happens](https://github.com/lay295/TwitchDownloader/issues/1309). Not seen
  on 167 recordings; the regular catch-ups would cover most of it.
- Memory and speed in Firefox with several streams at once.
- The sound of `.mp4` recordings, not compared yet between qualities.
- How the stores see it: whole streams are downloaded, even if most is deleted
  within hours.

**Left out:** keeping the computer awake during a stream. Chrome allows it with one
more permission (`power`), Firefox doesn't seem to, it uses battery, and it can't stop
a laptop from sleeping when its lid is closed.

**Others do it too:** [twitch-dlp](https://github.com/DmitryScaletta/twitch-dlp)
downloads recordings from their start while the stream is live, and TwitchDownloader's
authors see no other way than downloading before Twitch deletes the files.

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
