# Card Factory — Manual checks

These checks cover the acceptance criteria marked "manual" in
[spec.md](spec.md). Each check runs on a Windows computer, follows numbered
steps and ends with an expected result and a result box to tick. The startup
and shutdown behavior they exercise is described in [plan.md](plan.md),
section 9.5.

The checks are grouped by milestone. Each milestone that adds a manual check
appends a new section at the end of this file and keeps the earlier checks
valid. A milestone review runs the checks of its milestone and records the
results in place; Milestone 10 runs the full list.

How to record a result:

- Tick **Passed** only when every step matched the expected result.
- Otherwise, leave the box empty and write what happened under **Notes**.
- Write the version from the `VERSION` file of the zip and the date of the run
  in the run record of the section.

## Prepare

What you need:

- A development machine with Windows, the repository, Python and Node, to
  build the zip.
- A test computer with Windows and **no Python and no Node installed**. It may
  be the same computer only for the milestones whose demo allows it
  (specs/tasks.md, "Delivery method"); Milestone 1 and Milestone 10 need a
  separate computer.
- A way to copy the zip to the test computer (USB drive or network share).
- For CA-20: a second device (computer or phone) on the same network as the
  test computer.

Steps:

1. On the development machine, commit or stash every change, so the tree is
   clean. The build stops when an included file differs from the last commit.
2. From the repository root, run:

   ```
   python release/build_release.py
   ```

   Expected: the output ends with a smoke test line of the form
   `django <version> | sqlite <version> | FTS5 ok`, followed by
   `Release zip ready: <repository>\release\build\card-factory-<version>-windows.zip`.
   Copy the smoke test line into "Build smoke test (FTS5)" below.
3. Copy `card-factory-<version>-windows.zip` to the test computer, for
   example to the Downloads folder.
4. On the test computer, open **Settings > Apps > Installed apps** and search
   for "Python" and for "Node". Expected: neither is installed.
5. Keep the zip as it is for CA-17 (first case). For the other checks, extract
   it: right-click the zip, choose **Extract All**, and extract it to a folder
   you own, such as Documents. Explorer names the extracted folder after the
   zip. In this file, "the Card Factory folder" means that extracted folder.
6. Open the Card Factory folder. Expected: it contains the folders `python`,
   `app` and `launcher`, and the files `Start Card Factory.cmd`, `.env`,
   `README.md` and `VERSION`.

If Windows shows a security warning when a file is opened, write it under
**Notes** of the check where it appeared.

## Build smoke test (FTS5)

The release build runs the zip's own `python.exe` after assembly: it imports
Django, Django REST Framework and waitress and creates an FTS5 table
(plan.md, section 9.5). Record its output for each build that a review uses.

| Version | Date | Smoke test line | Result |
|---|---|---|---|
| 0.1.0 | 2026-11-09 | `django 5.2.19 \| sqlite 3.49.1 \| FTS5 ok` | [x] FTS5 ok |

## Milestone 1 — Double-click start

Run record: version ______ · date ______ · Windows version ______

All checks in this section run from the locally built zip on the test computer
described in "Prepare".

### CA-45: Double-click start on a computer with no Python or Node

1. In the Card Factory folder, right-click `.env`, choose **Open with**, then
   **Notepad**.
2. Fill in `LLM_PROVIDER` (`openai`, `anthropic` or `google`), `LLM_API_KEY`
   and `LLM_MODEL`. Leave `APP_PORT=47821`. Startup never contacts a provider,
   so a placeholder key such as `sk-example-not-a-real-key` is enough for this
   check.
3. Save the file and close Notepad.
4. Double-click `Start Card Factory.cmd`.

Expected: a console window flashes for under a second and closes; no
terminal stays open and nothing is typed. The default browser opens
`http://127.0.0.1:47821/` and shows the **Status** screen. The value of
`LLM_API_KEY` appears nowhere on the screen.

- [ ] Passed

Notes:

### CA-20: Reachable only from this computer, no firewall prompt

1. Make sure Card Factory is not running: open **Task Manager**, tab
   **Details**, and check that no `pythonw.exe` is listed.
2. Double-click `Start Card Factory.cmd` and watch the screen until the
   Status screen opens.
3. Find the network address of the test computer: **Settings > Network &
   internet**, open the connection in use (Wi-Fi or Ethernet), then
   **Properties**; note the IPv4 address.
4. On the second device, on the same network, open a browser and go to
   `http://<IPv4 address>:47821/`.
5. On the test computer, open a new browser tab and go to
   `http://<IPv4 address>:47821/`.

Expected: at step 2, no Windows Security Alert or firewall window appears. At
steps 4 and 5, the page does not load (the browser reports that it cannot
connect). The tab on `http://127.0.0.1:47821/` keeps working.

- [ ] Passed

Notes:

### CA-47: Start, second start, reload and stop after the last tab

Start with Card Factory not running (no `pythonw.exe` in **Task Manager >
Details**).

**Start**

1. Double-click `Start Card Factory.cmd`.

Expected: the default browser opens a tab on `http://127.0.0.1:47821/` with
the Status screen.

- [ ] Passed

**Second start**

1. With the first tab still open, double-click `Start Card Factory.cmd`
   again.
2. Open **Task Manager > Details** after a few seconds.

Expected: a new tab opens on `http://127.0.0.1:47821/` with the Status screen.
Only one `pythonw.exe` remains listed.

- [ ] Passed

**Second start after a port change**

1. With Card Factory running, open `.env` in Notepad, set `APP_PORT=47822`
   and save.
2. Double-click `Start Card Factory.cmd`.
3. Open `.env` again, set `APP_PORT=47821` and save.

Expected: at step 2, a new tab opens on `http://127.0.0.1:47821/`, the port
of the running instance; no error window appears.

- [ ] Passed

**Reload and background tab**

1. In a Card Factory tab, press F5 several times over one minute.
2. Close every Card Factory tab but one. Switch to another tab or minimize
   the browser, and leave it for at least five minutes.
3. Return to the Card Factory tab.

Expected: the Status screen reloads each time. After step 3, the page works
and shows no "Card Factory has stopped." banner; `pythonw.exe` is still listed
in **Task Manager > Details**.

- [ ] Passed

**Stop after the last tab**

1. Close every Card Factory tab (or close the browser). Note the time.
2. Watch **Task Manager > Details**.

Expected: `pythonw.exe` disappears within four minutes of closing the last
tab.

- [ ] Passed

**Tab left open after the application stopped**

1. Double-click `Start Card Factory.cmd` and keep the tab that opens.
2. In **Task Manager > Details**, select `pythonw.exe` and choose **End
   task**.
3. Wait about 20 seconds and look at the tab.
4. Double-click `Start Card Factory.cmd` again, then return to the old tab
   and wait about 20 seconds.

Expected: at step 3, the old tab shows the banner "Card Factory has stopped."
with the text "To start it again, double-click the start file in its folder
and use the new tab it opens." At step 4, a new tab opens on the Status
screen, and the banner on the old tab disappears.

- [ ] Passed

Notes:

The part of CA-47 about the database build or a generation keeping the
application running is checked in Milestone 4 (see "CA-47: Last tab closed
during a database build or a generation").

### CA-17: Startup problems show the problem and the fix

**Started from inside the zip**

1. In Explorer, double-click the zip (do not extract it) to browse its
   contents.
2. Double-click `Start Card Factory.cmd` inside it.

Expected: a console window stays open with "Card Factory cannot start from
here.", the folder where the file was looked for, and the fix: extract the
whole zip first (right-click the zip, then **Extract All**), open the
extracted folder and double-click `Start Card Factory.cmd` there. It closes
when a key is pressed.

- [ ] Passed

**Folder without write permission**

1. Make sure Card Factory is not running.
2. Right-click the Card Factory folder, choose **Properties > Security >
   Edit**, select your user name and tick **Deny** for **Write**. Apply.
3. Double-click `Start Card Factory.cmd`.
4. Undo step 2: untick **Deny** for **Write** and apply.

Expected: at step 3, a message box titled "Card Factory" says "Card Factory
cannot write to its folder:" with the folder path, and tells you to move the
Card Factory folder to a place where you can create files, such as your
Documents folder, and start it again from there. No browser tab opens.

- [ ] Passed

**Data folder that cannot be written**

1. Make sure Card Factory is not running.
2. In the Card Factory folder, rename the `data` folder to `data-saved`.
3. Create an empty file named `data` with no extension (in Explorer, turn on
   **View > Show > File name extensions** first).
4. Double-click `Start Card Factory.cmd`.
5. Delete the `data` file and rename `data-saved` back to `data`.

Expected: at step 4, a message box titled "Card Factory" says "Card Factory
cannot write to its data folder:" with the path, and tells you to make sure
the data folder is a folder you can write to (not read-only and not a file),
or to move the Card Factory folder to your Documents folder, and start it
again.

- [ ] Passed

**No configuration file**

1. Make sure Card Factory is not running.
2. Rename `.env` to `env-saved.txt`.
3. Double-click `Start Card Factory.cmd`.
4. Rename `env-saved.txt` back to `.env`.

Expected: at step 3, a message box titled "Card Factory" says "The
configuration file .env is missing:" with the path, and tells you to extract
the release zip again, or copy the `.env` file from it into the Card Factory
folder, then start Card Factory again.

- [ ] Passed

Notes:

### CA-53: Default port in use

**Port used by another program**

1. Make sure Card Factory is not running.
2. Open **Windows PowerShell** (this terminal only simulates another program
   holding the port) and run:

   ```
   $listener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, 47821)
   $listener.Start()
   ```

3. Double-click `Start Card Factory.cmd`.
4. Open `.env`, set `APP_PORT=47822` and save.
5. Double-click `Start Card Factory.cmd`.
6. Close every Card Factory tab, run `$listener.Stop()` in PowerShell, close
   PowerShell, and set `APP_PORT=47821` in `.env` again.

Expected: at step 3, a message box titled "Card Factory" says "Card Factory
cannot use port 47821:" and that another program is using it (or may be using
it), and tells you to close the program that uses port 47821, or set
`APP_PORT` in `.env` to another port, then start Card Factory again. At step
5, the browser opens `http://127.0.0.1:47822/` with the Status screen.

- [ ] Passed

**Port used by a Card Factory from another folder**

1. Extract the same zip a second time, to another folder (for example
   Documents\Card Factory 2), and fill in its `.env` as in CA-45.
2. Start Card Factory from the first folder and keep its tab open.
3. Double-click `Start Card Factory.cmd` in the second folder.
4. In the second folder, set `APP_PORT=47822` in `.env` and save.
5. Double-click `Start Card Factory.cmd` in the second folder.
6. Close every Card Factory tab and let both stop.

Expected: at step 3, a message box titled "Card Factory" says "Card Factory
cannot use port 47821: another Card Factory, started from another folder, is
using it.", and tells you to close the other Card Factory, or set `APP_PORT`
in `.env` to another port, then start Card Factory again. At step 5, the
browser opens `http://127.0.0.1:47822/` with the Status screen of the second
folder, while the first one keeps running on port 47821.

- [ ] Passed

Notes:

## Milestone 2 — Reference database

Run record: version 0.1.0 · date 2026-11-09 · Windows 11 Pro, development
machine, from the locally built zip.

Demo (specs/tasks.md, Milestone 2): the Setup screen shows the download size
and the free space needed, the build runs with progress until ready, an
interrupted build is rebuilt without duplicates, and the Status screen lists
the source with its publication and download dates.

- [x] Passed

### Build measurements

| Measure | Value |
|---|---|
| Source | Scryfall Oracle Cards, gzip-compressed JSON Lines |
| Download size (`compressed_size`) | 25,444,300 bytes |
| Downloaded bytes equal `compressed_size` | yes (the build checks the size before the import) |
| Database file after the build | 30,144 KB |
| Import transaction (write lock held) | 4.05 s |
| Total build time | not measured |
| Free space asked (download × 10) | 254,443,000 bytes |

Notes: before this run, the listing format of the source had changed from a
JSON array (`download_uri`, `size`) to gzip-compressed JSON Lines
(`jsonl_download_uri`, `compressed_size`); the build reads both. The space
factor of 10 covers the download, the extract, a database of about 30 MB and
its write-ahead log with a wide margin.

## Milestone 3 — First card

Run record: version 0.1.0 · date 2026-11-11 · Windows 11 Pro, development
machine, from the locally built zip, OpenAI as text provider with a real key.

Demo (specs/tasks.md, Milestone 3): a request sent from the Request screen,
the job followed to its end, and the Result screen read: card text, approved
or rejected with causes, design intent, rationale, comparables, power
indicator with its justification, artist credit and text usage.

- [x] Passed

Second run, after T153, T154 and T160: version 0.1.0 · date 2026-11-11 ·
same machine and provider, from a newly built zip.

- [x] Passed

### Search quality evaluation (T26), first run

Search plans written with the requests (plan section 9.1); relevant cards in
the top ten of each request, marked by hand.

| Request | Relevant | Request | Relevant |
|---|---|---|---|
| 01-elf-mana | 4 | 11-goblin-warcry | 2 |
| 02-spell-draw | 5 | 12-any-color-artifact | 9 |
| 03-exile-enchantment | 10 | 13-demon-sacrifice | 2 |
| 04-wrath | 3 | 14-mill-enters | 10 |
| 05-cheap-counter | 7 | 15-small-flier | 8 |
| 06-life-tutor | 5 | 16-burn-instant | 10 |
| 07-zombie-return | 4 | 17-colorless-rock | 5 |
| 08-soldier-army | 3 | 18-five-color-land | 10 |
| 09-cleric-lifegain | 6 | 19-pay-life-draw | 4 |
| 10-team-indestructible | 4 | 20-bant-guardian | 1 |

Result: 11 of 20 requests with five or more relevant cards; the pass rule
asks for 16. **Fail.**

Failed requests: 01, 04, 07, 08, 10, 11, 13, 19 and 20. Observed while
marking: candidates without the requested creature type (01, 07, 08, 11, 13),
candidates that match only common words (10, 19, 20), and candidates outside
the requested power level (04, 13, 20). Decision: better role patterns and
keywords, no embeddings (T160), then a second run.

### Search quality evaluation (T26), second run (after T160)

Same requests and search plans as the first run; the search ranks a creature
type named in the keywords first, then cards with a less common keyword, by
BM25 within each tier (strong adds popularity within the tier), and accepts
one mana value beyond each edge of the plan's range. Marked by hand with
stricter criteria: a card is relevant when a designer would use it to
calibrate the requested card; a card that covers only part of a compound
request is a borderline case and does not count.

| Request | Relevant | Request | Relevant |
|---|---|---|---|
| 01-elf-mana | 1 | 11-goblin-warcry | 5 |
| 02-spell-draw | 6 | 12-any-color-artifact | 6 |
| 03-exile-enchantment | 10 | 13-demon-sacrifice | 0 |
| 04-wrath | 10 | 14-mill-enters | 10 |
| 05-cheap-counter | 9 | 15-small-flier | 5 |
| 06-life-tutor | 6 | 16-burn-instant | 8 |
| 07-zombie-return | 8 | 17-colorless-rock | 6 |
| 08-soldier-army | 3 | 18-five-color-land | 5 |
| 09-cleric-lifegain | 10 | 19-pay-life-draw | 5 |
| 10-team-indestructible | 9 | 20-bant-guardian | 0 |

Result: 16 of 20 requests with five or more relevant cards. **Pass.**
Embeddings stay out.

Failed requests: 01, 08, 13 and 20. Observed while marking: generic mana
creatures outrank the cards that scale with Forests or Elves (01); most
candidates cover only one part of a compound request (08, 20); the search
plan of 13 names no creature type, so no Demon is ranked first.

## Milestone 3b — Generation controls

Run record: version 0.1.0 · date 2026-11-29 · Windows 11 Pro, development
machine, development server, OpenAI as text provider (`gpt-5`) with a real key.

Demo (specs/tasks.md, Milestone 3b): the same idea generated with low, medium
and high effort, tokens compared, design notes only on high; the step names
change while a generation runs; a card named after an existing card is
accepted; casual, medium and strong cards come out common, rare and mythic; a
planeswalker is generated with its starting loyalty.

From the development server, observed: the step names advanced from design
intent to validation; the high-effort card showed design notes and the low
and medium cards did not; a medium card was rare and a strong planeswalker was
mythic, legendary, with a starting loyalty of 4; every card was approved on
its draft, so no revision call was made.

### Tokens per effort

Idea "An old elf druid who wakes the forest's ancient treefolk to defend the
grove", green, medium power. Each card was approved on its draft (two calls).

| Effort | Design call (in / out) | Draft call (in / out) | Seconds (design + draft) | Design notes |
|---|---|---|---|---|
| Low | 891 / 1,067 | 2,269 / 2,946 | 8.7 + 27.5 | no |
| Medium | 891 / 939 | 3,046 / 4,180 | 7.8 + 29.2 | no |
| High | 891 / 1,010 | 4,439 / 4,631 | 9.4 + 29.7 | yes |

The draft's input grows with the number of candidates (at most 8, 20 and 40);
the design call does not depend on the effort.

### Demo from the zip

Same steps from the locally built zip, with a real key in its configuration
file.

- [x] Passed (2026-12-06, run by the maintainer)

Not yet observed with a real key: a revision call (and whether the provider
reports cached tokens for the shared prefix), a provider refusal, and a read
timeout.

## Milestone 4 — Text providers

Run record: version ______ · date ______ · Windows version ______

Demo (specs/tasks.md, Milestone 4): with each text provider and a real key,
run the connection test on the Status screen, then send a request and read the
Result screen.

What you need:

- The Card Factory folder of the locally built zip, as in "Prepare", on the
  test computer.
- A real key and a model name for each provider you check: OpenAI, Anthropic
  and Google. Each provider is a separate check; tick only the ones you ran.
- Optional: a second, cheaper model of the same provider for `LLM_MODEL_FAST`.
  Without it, the connection test tries only the main model.
- The reference database ready (Setup screen finished). If it is not, finish
  the Setup screen first.

Never paste a key into this file or into the Notes. If a key appears on any
screen during a check, the check fails; write where it appeared.

### Real-key generation, one provider at a time

Repeat the section below once per provider, using the values of the table.
Use the model names that the provider's documentation lists at the time of the
run; they change.

| Provider | `LLM_PROVIDER` | `LLM_API_KEY` | `LLM_MODEL` | `LLM_MODEL_FAST` (optional) |
|---|---|---|---|---|
| OpenAI | `openai` | your OpenAI key | a main model | a cheaper OpenAI model |
| Anthropic | `anthropic` | your Anthropic key | a main model | a cheaper Anthropic model |
| Google | `google` | your Google key | a main model | a cheaper Google model |

**Set the values and start**

1. Make sure Card Factory is not running (no `pythonw.exe` in **Task Manager >
   Details**).
2. In the Card Factory folder, open `.env` in Notepad. Set `LLM_PROVIDER`,
   `LLM_API_KEY`, `LLM_MODEL` and, optionally, `LLM_MODEL_FAST` from the table.
   Leave `IMAGE_PROVIDER` empty. Save and close Notepad.
3. Double-click `Start Card Factory.cmd`.

Expected: the browser opens the Status screen. It shows the provider you set
and that the text key is set. The key appears nowhere on the screen.

**Connection test**

4. On the Status screen, use the connection test button.

Expected: the test reports success for the main model and, when
`LLM_MODEL_FAST` is set, for the fast model too. The key is not shown. The
call counts as usage that belongs to no card.

**Request and result**

5. Open the Request screen. Write one idea (for example, "A patient river
   spirit that returns what the tide takes"), choose one color, power level
   medium and effort medium. Send the request.
6. Follow the step names until the job ends, without closing the tab.
7. On the Result screen, read the card.

Expected: the job ends with a card on the Result screen. The card is approved,
or rejected with the causes of each failed check listed. The screen shows the
design intent, the rationale, the comparables, the power indicator with its
justification, and the text usage with the seconds of each call. The key
appears nowhere. The card is shaped like the cards of the other providers: the
same fields, in English.

**Negative step (once, with any one provider)**

8. Close every Card Factory tab and wait until `pythonw.exe` disappears. In
   `.env`, change `LLM_MODEL` to a name that does not exist, such as
   `model-that-does-not-exist`. Save and start Card Factory again.
9. Use the connection test button, then send a request as in step 5.

Expected (CA-25, CA-76): the connection test fails and names `LLM_MODEL` as
the setting to fix. The request does not produce a card, and the message
names `LLM_MODEL` too. No card is saved. The key appears nowhere.

10. Restore the correct `LLM_MODEL`. If `LLM_MODEL_FAST` is set, you may also
    change it to a name that does not exist and use the connection test.
    Expected: the failure names `LLM_MODEL_FAST`, not `LLM_MODEL`. Restore
    the value afterwards.

#### OpenAI

Run record: version ______ · date ______ · model ______ · fast model ______

- [ ] Passed

Notes: on 2026-12-06, from the development server with `gpt-5` and no fast
model, the connection test answered (5.2 s) and a medium-effort request was
approved on its draft (design 886 / 1,043 tokens, draft 2,678 / 4,674). An
earlier run had found that a 50-token output limit left a reasoning model no
room to answer; the connection test now allows 2,000. Not yet run from the
zip, and not yet with a fast model.

#### Anthropic

Run record: version ______ · date ______ · model ______ · fast model ______

- [ ] Passed

Notes: not run; no key was available when Milestone 4 closed. To check with
a real key: the API version header, `output_config.format` with the
configured model, `effort: low`, cache reads on the revision (the draft and
the revision use different effort hints), a 404 for an unknown model.

#### Google

Run record: version ______ · date ______ · model ______ · fast model ______

- [ ] Passed

Notes: not run; no key was available when Milestone 4 closed. To check with
a real key: `responseJsonSchema` with the design and card schemas,
`thinkingLevel: low`, the revision without a thought signature, the usage
numbers, and the bodies of an invalid key, an unknown model and a daily 429.

### CA-47: Last tab closed during a database build or a generation

Run these two cases after one of the provider checks above, so a working key
is in `.env`. They check RN-41 and CA-70: a running job keeps the application
alive, and the four-minute countdown starts when the job ends.

**During a database build**

What you need: permission to rebuild the reference database. If the Setup
screen offers the build only before the first one, use a copy of the Card
Factory folder whose `data` folder is empty, or the refresh of the database if
the interface offers it.

1. Make sure Card Factory is not running.
2. Double-click `Start Card Factory.cmd`. On the Setup screen, start the
   database build.
3. While the progress shows the build running, close every Card Factory tab
   (or the browser). Note the time.
4. Watch **Task Manager > Details** for at least five minutes. Note when the
   build would end if you cannot see it: open `http://127.0.0.1:47821/` in a
   new tab after about one minute to check its progress, then close the tab
   again.
5. After the build ends, close every tab again, if you opened one, and note
   the time.

Expected: at step 4, `pythonw.exe` stays listed while the build runs, even
with no tab open. After the build ends with no tab open, `pythonw.exe`
disappears within four minutes. When you open a tab during the build, it shows
the build still running or ready, not a stopped application, and the database
is complete.

- [ ] Passed

**During a generation**

1. Make sure Card Factory is not running. Double-click `Start Card Factory.cmd`.
2. Send a request as in step 5 of the provider check, with effort high so it
   runs for a while.
3. As soon as the step names show the generation running, close every Card
   Factory tab (or the browser). Note the time.
4. Watch **Task Manager > Details** for at least five minutes.
5. Open `http://127.0.0.1:47821/` in a new tab after the generation should
   have ended, if `pythonw.exe` is still listed, and check the result in the
   library. If `pythonw.exe` already disappeared, double-click
   `Start Card Factory.cmd` and check the library.

Expected: `pythonw.exe` stays listed while the generation runs, with no tab
open. It disappears within four minutes after the generation ends. The card
of the generation is saved and available in the library.

- [ ] Passed

Notes:

## Milestone 6 — Library and versions

Run record: version 0.1.0 · date 2026-12-07 · Windows 11 Pro, development
machine, development server, OpenAI as text provider (`gpt-5`) with a real key.

Demo (specs/tasks.md, Milestone 6): after a restart, find a card in the
library, favorite it, edit its cost to a malformed value and see it rejected
without a provider call, fix it, apply "cheaper", restore the first version,
and delete another card.

From the development server, observed: the favorite was listed under
Favorites with no new version; the cost `{G}{G}{2}` was saved as version 2,
rejected for the symbol order, with the power indicator marked possibly
outdated; `{2}{G}{G}` was saved as version 3, approved; "cheaper" saved
version 4 at `{1}{G}{G}`, approved, with the mark cleared (2,309 / 979
tokens, 13.7 s); restoring version 1 saved version 5; another card was
deleted and left the list.

Upgrade on real data: the development data folder, with cards made by
Milestones 3 to 4, was upgraded through the two new migrations; every card
and version was kept and given to the local user. That run found that the
new version date took the time of the upgrade; the migration now gives each
earlier version its card's creation time.

### Demo from the zip, with the data folder of the previous zip

- [ ] Passed

Notes: not run when Milestone 6 closed.
