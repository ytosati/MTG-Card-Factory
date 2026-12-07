# Tasks: Card Factory

Tasks derived from `specs/spec.md` (source of truth) and `specs/plan.md`.
Commits cite the task ID in a footer (for example `Refs: T29`), as described in
`specs/git-standards.md`.

## Delivery method: vertical slices, kept light

Milestones are vertical slices. Each one ends with a capability that can be
demonstrated in the running application, crossing the layers it needs. The
goal is a working card generator as early as possible; process exists only
where it prevents real defects.

- **Goal and demo.** Each milestone states its goal and its demo (steps run by
  hand in the application). Build only what the demo needs.
- **Features, not states.** A unit of work is a feature that can be seen
  working (for example "Result screen shows art actions"), not one visual
  state or one edge case. Tasks of a milestone that touch the same feature
  are done together in one run and may share one commit that cites each ID.
  Task texts below are a description of the feature, not a checklist that
  must be exhausted.
- **Detail only the next milestone.** Milestones after the next one stay as a
  list of task titles. Their text is refined when they start, and is allowed
  to shrink.
- **Rules delivered in parts.** A rule (RN) may be delivered across several
  milestones. Behavior that is not delivered yet is absent, never faked.
- **Closed milestones stay closed.** A finding about a merged milestone
  becomes a task in the current or next milestone.
- **Inputs and stored formats.** Inputs that cannot be rebuilt later (such as
  the request of a card) are stored by the first milestone that receives them,
  and stored JSON formats only gain keys (plan section 7).
- **Migrations during development.** Data folders made by development builds
  are disposable. Before the first public release, the migrations are replaced
  by one initial migration per app (T125).
- **Screen previews.** The preview gallery of Milestone 3c stays as a
  development tool for design work, but screens are no longer previewed ahead
  of their endpoints: each screen is built for real by the task that wires it.

## Testing policy

Tests protect what is costly to get wrong, not every state. This policy
overrides the "Done when" lines of individual tasks wherever they ask for more.

- **Always tested:** card validators; the API key rules (never stored, logged,
  returned or sent to the browser); ownership of saved data; catalog import
  and the all-or-nothing build; parsing of provider responses; the generation
  pipeline's main path and its revision step.
- **One end-to-end test per milestone:** the demo's happy path through the API
  with the fake provider (`backend/tests/e2e/`). Earlier flows keep passing.
- **Screens:** `npx tsc -b` plus at most a smoke test per screen (it renders and
  its main action calls the API). No test per visual state, no tests of copy.
  The screen is checked by looking at it in the running application.
- **Edge cases:** tested only when they come from a real bug, a validator rule,
  or a security rule. Rare input combinations are not enumerated.
- **Who writes them:** the implementing agent writes the tests together with
  the code. A separate `qa` step runs only for validators, security and
  ownership work.
- Tests never touch the network or a real provider; they use the fake provider
  and fictional cards written by hand.

## Milestone cycle: build, see, adjust

Every milestone runs the same short cycle, so a whole milestone costs the
maintainer little effort and every result can be seen:

1. **Build.** The pending tasks run in one go, grouped by feature, with no
   stop except a decision that belongs to the maintainer.
2. **See it working.** Before handing over, the application is started and the
   demo is walked in a browser; each new or changed screen is checked at
   desktop and phone widths against `frontend/DESIGN.md`, and what looks
   broken, plain or generic is fixed then.
3. **Visual test guide.** The maintainer receives a short guide: how to start
   the application, then numbered steps, each with what to do, what should be
   seen and a screenshot, and a list of what is new.
4. **Adjust.** The maintainer's notes are applied as a batch, directly, with
   no new task IDs (commits cite the milestone's review task), and the guide
   steps they touch are shown again. This repeats until the maintainer is
   satisfied.
5. **Close.** Suites pass, one review of the milestone diff, merge into
   `main`.

Every milestone is visual: its demo runs in the application's screens, never
only through the API or the logs. A milestone whose work is mostly backend
(providers, validation, data) shows its result on a screen it already has or
adds the smallest screen part that shows it.

## Design bar

The interface is a showcase, not a form: distinctive, striking and crafted,
in the identity of `frontend/DESIGN.md` (Milestone 3d). A screen that works
but looks plain, template-like or generic is not done. Screens are judged by
looking at them in the running application, not by tests.

## Process

- Milestone order: 3d, 3b, 4, 6, 7, 5, 8, 9, 10, then 10b to 17. Art and the
  library come before the remaining validators so the application becomes
  visual early; nothing is cut.
- One milestone at a time, on its own branch created from `main`
  (`milestone/<id>-<name>`). Tasks have no branches of their own.
- Small changes (a few files, no security rule involved) are made directly,
  without a subagent. Larger features use one implementing agent per feature.
- Review: one `reviewer` pass per milestone, on the milestone diff. Work that
  touches keys, accounts or ownership gets its own review when it is done.
- The design audit and critique of changed screens run once per milestone,
  in step 2 of the cycle, before the guide.
- Spec changes: a change of rule updates `specs/spec.md` in the same commit as
  the code, with a short line; `/spec-change` is for changes that affect
  several rules or milestones.
- The card generator is the main delivery: Milestones 3d to 10 end with its
  public release; Milestones 10b to 17 follow.
- Every feature is specified in the spec and built in this stack, under
  these standards and in English, whatever inspired it. No code, asset or
  data is copied from another project, except pixel-art effects from
  pixelfx (MIT), kept under `frontend/src/vendor/pixelfx/` with their license
  and notice.
- No new dependency without approval.

## Progress

A task is checked when its commits are on its milestone branch. A
milestone is complete when its review task is checked and its branch is
merged into `main`.

### Milestone 0 — Foundation

- [x] T1: Backend project skeleton
- [x] T2: Runtime folders ignored and repository content check
- [x] T3: Test network guard
- [x] T4: Configuration loader and settings to fix
- [x] T5: Django secret key and key redaction in logs
- [x] T6: Status endpoint (configuration part)
- [x] T126: API contract samples
- [x] T9: Frontend skeleton and Status screen (configuration part)
- [x] T10: Django serves the built frontend
- [x] T86: CI for the test suites
- [x] T87: Application log
- [x] T127: Configuration re-read on a same-time change
- [x] T128: Model values that look like a key
- [x] T129: Unreadable configuration file
- [x] T130: Fictional key values that no secret scanner matches
- [x] T12: Milestone 0 review

### Milestone 1 — Double-click start

- [x] T7: Local server entry point and startup errors
- [x] T8: Instance and heartbeat endpoints with watchdog
- [x] T85: Origin check and JSON-only parsers
- [x] T11: Frontend heartbeat hook
- [x] T72: Database upgrade service
- [x] T73: VERSION file and launcher prerequisite checks
- [x] T74: Launcher startup sequence
- [x] T75: Local release zip build
- [x] T82: Manual acceptance checklist (start and stop)
- [x] T131: Free-port check on every interface and lock released before an error window
- [x] T88: Milestone 1 review

### Milestone 2 — Reference database

- [x] T13: Job model and in-process runner
- [x] T14: Catalog models and card full-text table
- [x] T15: Source downloader
- [x] T16: Oracle cards import with Commander legality
- [x] T20: Role tagging
- [x] T21: All-or-nothing build and management command
- [x] T22: Setup endpoints and readiness gate
- [x] T62: App shell, job polling and readiness gate
- [x] T63: Setup screen
- [x] T64: Status screen: data sources and readiness
- [x] T116: Milestone 2 end-to-end flow test
- [x] T89: Milestone 2 review

### Milestone 3 — First card

- [x] T35: Provider protocol, error set and fake adapter
- [x] T39: Shared HTTP transport for adapters
- [x] T40: OpenAI text adapter
- [x] T36: Provider factory for text
- [x] T37: Card models and version service
- [x] T38: Usage recording and usage endpoint (text)
- [x] T28: Validation result and mana cost validator
- [x] T29: Color identity validator
- [x] T138: Name validator against existing cards
- [x] T23: Comparables search
- [x] T26: Search quality evaluation script
- [x] T46: Generation prompts and output schemas
- [x] T47a: Design intent, search plan and retrieval
- [x] T47b: Draft call and discard of comparables
- [x] T48: Validation, one automatic revision and saving
- [x] T49: Generation endpoint and request serializer
- [x] T61: Key-leak and outgoing connection sweep
- [x] T65: Request screen (idea, color identity, power level)
- [x] T67: Result screen: card text
- [x] T139: Tab title, application icon and no external loads
- [x] T133: Database busy errors in the API
- [x] T137: Error codes in one place and module table
- [x] T117: Milestone 3 end-to-end flow test
- [x] T153: Card and its usage saved together
- [x] T154: Provider error codes owned by the adapter
- [x] T160: Comparables search quality after the first evaluation
- [x] T94: Milestone 3 review

### Milestone 3c — Screen previews

- [x] T167: Preview gallery, fixtures and shared card components
- [x] T168: Request screen preview: generation fields
- [x] T180: Design direction and tokens
- [x] T174: Milestone 3c review

T169 to T173 are retired: screens are built directly by the tasks that wire
them.

### Milestone 3d — Visual identity

- [x] T251: Visual concepts
- [x] T252: Design direction and tokens for the chosen concept
- [x] T253: Application shell in the new identity
- [x] T254: Existing screens in the new identity
- [x] T255: Milestone 3d review

### Milestone 3b — Generation controls

- [x] T140: Request generation effort and planeswalker fields
- [x] T142: Job step while a job runs
- [x] T143: Planeswalker and Battle checks
- [x] T161: Remove the name check against existing cards
- [x] T162: Rarity from the power level
- [x] T141: Generation effort, design notes and steps in the pipeline
- [x] T145: Existing characters in the prompts
- [x] T146: Request and Result screens: effort, steps, design notes and loyalty
- [x] T156: Cost {0} alone and no leading zero
- [x] T157: Revision failure saved with the version
- [x] T158: Power level meanings and a new request from a card
- [x] T175: Mana value computed by the application
- [x] T176: Prompts: shared prefix, lighter candidates, no mana value
- [x] T177: Provider calls: effort per step, timeouts and usage details
- [x] T178: Seconds of each call in the usage
- [x] T179: Result screen: seconds of each call
- [x] T147: Milestone 3b end-to-end flow test
- [x] T148: Milestone 3b review

### Milestone 4 — Text providers

- [x] T41: Anthropic text adapter
- [x] T42: Google text adapter
- [x] T118: Same card across text providers
- [x] T45: Connection test endpoint (text key)
- [x] T92: Status screen: connection test
- [x] T93: Manual checks: real-key generation
- [x] T159: Keys with whitespace or # are settings to fix
- [x] T184: Fast text model setting
- [x] T185: Fast text model in the pipeline
- [x] T119: Milestone 4 review

### Milestone 6 — Library and versions

- [x] T188: Owner of saved data
- [x] T54: Library API
- [x] T55: Edit with revalidation
- [x] T56: Versions and restore API
- [x] T52: Quick adjustment service
- [x] T57: Quick adjustment endpoint
- [x] T69: Adjustments and versions screen
- [x] T70: Library screen
- [x] T121: Milestone 6 end-to-end flow test
- [x] T97: Milestone 6 review

### Milestone 7 — Art

- [ ] T90: Art availability in the factory and in status
- [ ] T43: OpenAI image adapter
- [ ] T44: Google image adapter
- [ ] T91: Connection test: image key
- [ ] T50: Image storage service
- [ ] T115: Generation request: art option
- [ ] T51: Art pipeline
- [ ] T58: Art generation endpoint and image serving
- [ ] T59: Image upload
- [ ] T101: Status screen: art availability
- [ ] T98: Request screen: art option
- [ ] T99: Result screen: card image
- [ ] T68: Result screen: art actions, notices and usage
- [ ] T100: Versions and library: art
- [ ] T113: Manual checks: art with real keys
- [ ] T122: Milestone 7 end-to-end flow test
- [ ] T102: Milestone 7 review

### Milestone 5 — Rules validation

- [ ] T18: Comprehensive Rules import and English terms
- [ ] T24: Rules search and English lexicon selector
- [ ] T30: Type line validator
- [ ] T31: Keyword validator
- [ ] T32: Text limits validator
- [ ] T95: Rules sections and every validator in generation
- [ ] T134: Download files cleaned after a build
- [ ] T135: Progress during downloads
- [ ] T136: Source listing cache that expires
- [ ] T155: Comparables search without a scan of the whole catalog
- [ ] T149: Advanced options in the request
- [ ] T150: Advanced options check
- [ ] T151: Advanced options in the prompts
- [ ] T152: Request screen: advanced options
- [ ] T120: Milestone 5 end-to-end flow test
- [ ] T96: Milestone 5 review

### Milestone 8 — Base card

- [ ] T17: Printings import
- [ ] T25: Base card search selectors
- [ ] T60: Base card endpoints, base image cache and request field
- [ ] T103: Base card in the generation prompts
- [ ] T104: Art template and fallback
- [ ] T66: Base card picker
- [ ] T105: Result screen: base card and template notice
- [ ] T163: Custom art version request and card
- [ ] T164: Custom art version image
- [ ] T165: Card Factory set symbol in generated images
- [ ] T166: Screens: custom art versions
- [ ] T114: Manual checks: base card template
- [ ] T123: Milestone 8 end-to-end flow test
- [ ] T106: Milestone 8 review

### Milestone 9 — Portuguese cards

- [ ] T19: Portuguese terms
- [ ] T107: Portuguese lexicon selector
- [ ] T33: Language-aware validation and card language
- [ ] T108: Card language in the prompts
- [ ] T109: Card language on the Request and Result screens
- [ ] T124: Milestone 9 end-to-end flow test
- [ ] T110: Milestone 9 review

### Milestone 10 — Public release

- [ ] T111: Release assets: license, notices and frontend-dist
- [ ] T125: Migration baseline for the first release
- [ ] T76: Clone start file: runtime preparation
- [ ] T77: Clone start file: built interface by version
- [ ] T78: CI release artifacts
- [ ] T79: README user guide
- [ ] T80: License
- [ ] T81: Community files
- [ ] T112: Manual checks: clone and contrast
- [ ] T132: Startup integration test and hardening
- [ ] T83: Clean-machine installation test
- [ ] T250: Footer: fan content notice and source link
- [ ] T84: Milestone 10 review

### Milestone 10b — Settings screen

- [ ] T181: Previews: Settings, Home, accounts and the footer
- [ ] T186: Settings endpoints and the configuration file writer
- [ ] T187: Settings screen
- [ ] T248: Milestone 10b end-to-end flow test
- [ ] T249: Milestone 10b review

### Milestone 11 — Accounts and hosted mode

- [ ] T189: Mode setting and hosted server settings
- [ ] T190: Accounts: create, sign in, sign out, password change
- [ ] T191: Password reset by email
- [ ] T192: Ownership in every endpoint
- [ ] T193: Ownership sweep test
- [ ] T194: Provider settings sent with the request
- [ ] T195: Factory from a given configuration
- [ ] T196: Generations per account and the site limit
- [ ] T197: Account limits, Account endpoints and account deletion
- [ ] T198: Signed-out visitors
- [ ] T199: Screens: Home, Sign in, Create account, Account
- [ ] T200: Settings kept in the browser
- [ ] T201: Footer, Privacy and Terms
- [ ] T202: Milestone 11 end-to-end flow test
- [ ] T203: Milestone 11 review

### Milestone 12 — Hosted release

- [ ] T204: Reference database in its own file and refresh
- [ ] T205: Status screen: refresh
- [ ] T206: Hosted upgrade and scheduled refresh
- [ ] T207: Container image and deployment
- [ ] T208: Storage backup
- [ ] T209: Operator guide and hosted user guide
- [ ] T210: Manual checks: hosted site
- [ ] T211: Milestone 12 review

### Milestone 13 — Collection

- [ ] T182: Previews: Collection, Decks and Deck
- [ ] T212: Prices and printing data for lists
- [ ] T213: Collection models, services and endpoints
- [ ] T214: Statistics selector
- [ ] T215: Collection screen
- [ ] T216: Milestone 13 end-to-end flow test
- [ ] T217: Milestone 13 review

### Milestone 14 — Decks

- [ ] T218: Deck, deck entry and tag API
- [ ] T219: Links to the collection, owned and missing
- [ ] T220: Commander pair rule and deck checks
- [ ] T221: Custom cards in the collection and decks
- [ ] T222: Decks screen
- [ ] T223: Deck screen
- [ ] T224: Library and Result: add to collection and deck
- [ ] T225: Milestone 14 end-to-end flow test
- [ ] T226: Milestone 14 review

### Milestone 15 — Import, export and backup

- [ ] T183: Previews: Print, Extras, Import and export, art selection
- [ ] T227: List import: parser, lookup and report
- [ ] T228: List exports
- [ ] T229: Backup and restore
- [ ] T230: Import and export screen
- [ ] T231: Deck picture
- [ ] T232: Milestone 15 end-to-end flow test
- [ ] T233: Milestone 15 review

### Milestone 16 — Print and extras

- [ ] T234: Extras in the reference database
- [ ] T235: Print queue API
- [ ] T236: Extras screen
- [ ] T237: Print screen and print sheets
- [ ] T238: PDF download
- [ ] T239: Manual checks: printed sheets
- [ ] T240: Milestone 16 end-to-end flow test
- [ ] T241: Milestone 16 review

### Milestone 17 — Art selection and community art

- [ ] T242: Art choice API and own art
- [ ] T243: Art selection screen
- [ ] T244: Community order file and pasted link
- [ ] T245: Community art in the screens
- [ ] T246: Milestone 17 end-to-end flow test
- [ ] T247: Milestone 17 review
## Milestone 0 — Foundation

Goal: a walking skeleton. The backend runs on `127.0.0.1`, serves the built
interface, and the Status screen shows the configuration read from `.env` and
the settings to fix.
Demo: with a `.env` that lacks the text key, run the backend with the built
frontend, open the application, and see the Status screen name the missing
setting with no key value anywhere; add the key and reopen the screen without a
restart.
Later: the double-click start (M1), data sources in Status (M2), connection
test (M4), art availability (M7).
Done before the change to vertical slices: T1, T2, T3.

### T1: Backend project skeleton
Create the Django project `cardfactory` and the empty apps `core`, `catalog`,
`providers`, `validators`, `generation`, `cards` and `api`, for Python 3.12,
with pinned `requirements.txt` (Django 5.2 LTS, Django REST Framework, waitress)
and `requirements-dev.txt` (pytest, pytest-django). Add `core.paths`, which
resolves the application home from `CARDFACTORY_HOME` (default: the repository
root) as in plan section 7. Settings: `DEBUG` on only when
`CARDFACTORY_DEBUG=1`, `ALLOWED_HOSTS` limited to `127.0.0.1` and `localhost`,
the SQLite database at `<home>/data/cardfactory.sqlite3` in WAL mode with a
busy timeout, and a development placeholder `SECRET_KEY` that T5 replaces. The
qa agent adds `backend/pytest.ini` with the smoke test.
Covers: RN-29
Agent: backend-dev
Depends on: none
Done when: `pytest -q` passes, with a smoke test that checks the settings for allowed hosts, `DEBUG` (off without `CARDFACTORY_DEBUG`), the database path under a temporary `CARDFACTORY_HOME`, and WAL mode.

### T2: Runtime folders ignored and repository content check
Make sure `.gitignore` covers `data/`, `runtime/`, `.env` and the built frontend.
Add a check script under `release/` that fails when the repository tracks card
data, rules text, card images or frame images (file types, sizes, known source
file names). Its own test fixtures under `release/tests/fixtures/` are excluded
through an explicit list in the script.
Covers: RN-02, CA-23
Agent: release-dev
Depends on: none
Done when: `pytest launcher release` passes from the repository root: the check script exits with 0 on the repository and with an error on a test fixture folder that contains a fake bulk card file.

### T3: Test network guard
Add a global pytest fixture that fails any outgoing socket connection, so that
no test can reach the network or a provider.
Covers: RN-29, CA-19
Agent: qa
Depends on: T1
Done when: `pytest -q` passes, and a test proves that an attempted connection fails with a clear error.

### T4: Configuration loader and settings to fix
Implement `core.config`, the only module that reads `.env`. It uses a
standard-library parser (comments, blank lines, quotes, spaces, UTF-8
byte-order mark; process environment variables override `.env` only when
`CARDFACTORY_DEBUG=1`, so a global `LLM_MODEL` never changes a release) and
returns a frozen config. Keys are `Secret` values that print as `***`. It
reports a list of settings to fix: unknown provider, missing key or model, and
image settings checked separately. Provider values are trimmed and compared
case-insensitively, so `OpenAI` is `openai`. The image key falls back to the
text key. Empty image settings only make art unavailable; set but invalid ones
(an unknown or non-image-capable image provider) are settings to fix; an image
key with no image provider is ignored with a notice, and so is an image model
with no image provider when the text provider is not image-capable. `APP_PORT` defaults to
47821, and an invalid value falls back to it as a setting to fix.
`get_config()` reads the file again when its modification time changed; the
port is read once at startup. Update `.env.example` with a comment for each
setting.
Covers: RN-05, RN-06, RN-07, RN-08, RN-27, RN-47, CA-05, CA-73, CA-74, CA-75
Agent: backend-dev
Depends on: T1
Done when: parser and check tests pass for every case in RN-05 and RN-08, including the image key fallback, CA-74, CA-75, a changed file read again (CA-73) and a `Secret` whose `str` and `repr` never reveal the value. The loader takes the file path as a parameter; tests use temporary files and a cleared environment, and no test reads the repository `.env`.

### T5: Django secret key and key redaction in logs
On first start, generate `data/secret_key` from the standard library and read it
on later starts. Add a logging filter that redacts the configured text and image
key values from every log record, using the current configuration (T4).
Covers: RN-06, CA-06
Agent: backend-dev
Depends on: T4
Done when: tests show that the secret key is created once and reused, that a log record containing a key value is written with the value redacted, and that an empty or very short key (under 8 characters) changes nothing in a record.

### T6: Status endpoint (configuration part)
Add `GET /api/status` with the text provider, the model, whether a key is
configured (boolean), the image provider and image model, and the settings to
fix, each as `{setting, code, message}` (plan section 6). Invalid
configuration values never block startup. Add the error envelope and the DRF
exception handler of plan section 6: every API error, including an unknown
`/api/` path (404), uses the envelope. The qa agent adds the reusable test
helper that calls endpoints with a fake configuration and asserts that no key
value appears in a response.
Decided: when the port in the file becomes invalid or empty while the application runs, the status reports both parts that apply (RN-08, RN-47). An invalid value names the port setting to fix; an empty or missing value is not a setting to fix. In either case, when the port for the next start (the default) differs from the running port, the status reports the change for the next start.
Covers: RN-06, RN-08, RN-40, CA-06, CA-46, CA-73, CA-74, CA-75
Agent: backend-dev
Depends on: T4, T5
Done when: tests pass for a missing key (the setting is named, the response contains no key), a fix in the file seen on the next call (CA-73), the image cases of CA-74, an invalid port (CA-75), a changed port reported for the next start, a full configuration (the response contains booleans only, never the key), and an unknown `/api/` path answered with 404 in the envelope.

### T126: API contract samples
The backend test helper of plan section 6 that writes
`frontend/src/api/contract/samples.ts` from real responses (normalized, fake
configuration), with samples for `GET /api/status` (full configuration, missing
key, invalid image settings) and an error envelope. The test fails when the
committed file differs; `CARDFACTORY_UPDATE_CONTRACT=1` rewrites it. The key
sweep (T61) later covers the generated file.
Covers: RN-06, CA-06
Agent: qa
Depends on: T6
Done when: the samples are generated and committed, the test fails on a changed response, and no sample contains a key value.

### T9: Frontend skeleton and Status screen (configuration part)
Create the Vite, React and TypeScript app with Vitest, a single design-tokens
file, a small hash-based screen switch, a typed API client base, and the Status
screen for the configuration part of `GET /api/status`: text provider, model,
whether a key is configured (yes or no), image provider and image model, the
settings to fix, the image key notice, and a changed port reported for the next
start. The screen reads the status again each time it opens (CA-73). It handles
loading and error states, every field has a label and focus is visible. All
interface labels are in English. The Vite development server proxies `/api` to
the backend and sends the backend's own origin, so the origin check (T85) needs
no development exception. Approved development dependencies for this
task: jsdom, @testing-library/react, @types/react and @types/react-dom. The
client types are written so the contract samples (T126) type-check with
`satisfies`, and the screen tests build their mocks from them.
Covers: RN-08, RN-30, RN-40, RN-49, CA-46, CA-73, CA-74
Agent: frontend-dev
Depends on: T6, T126
Done when: `npm run test` and `npx tsc -b` pass (the contract samples included), with tests that render the Status screen from mocks built from the contract samples for a missing key setting named (CA-46), the image cases of CA-74 and a reload after a fix (CA-73), and `npm run build` produces the built files.

### T10: Django serves the built frontend
Every non-API path returns the built `index.html`, and `/assets/*` is served
from the built folder through an explicit static view that works with `DEBUG`
off. The built folder is resolved by `core.paths` (`frontend/dist` in a clone
or in development, `app/frontend/` in the zip). When no build is present, the response is a clear message that names the
build step.
Covers: RN-27, RN-33, CA-38
Agent: backend-dev
Depends on: T1, T9
Done when: tests with a fixture build folder pass for `index.html` on an unknown path, for an asset with the right content type, and for the message when no build is present.

### T86: CI for the test suites
A GitHub Actions workflow that runs `pytest -q`, `pytest launcher release`,
`npm run test` and `npx tsc -b` on every push and pull request, with Python
3.12 and the pinned requirements.
Covers: none (project tooling)
Agent: release-dev
Depends on: T1, T2, T9
Done when: the workflow file passes a syntax check, and a run on a branch (authorized by the maintainer) executes the test jobs.

### T87: Application log
Log to `<home>/data/logs/app.log` with size-based rotation, through the key
redaction filter of T5 on every handler. Logs record events, causes and
identifiers, never card contents, prompts or keys.
Decided: a key value under 8 characters is left alone and recorded as an accepted risk in the plan, section 8 (RN-06, CA-06).
Decided: the log filter keeps redacting every key value seen since the process started, in memory only, so a key replaced in `.env` stays redacted until the process stops; the log format is limited to the message, the standard record fields, the exception and the stack, so `extra` fields never reach the file (RN-06, CA-06).
Covers: RN-06, CA-06
Agent: backend-dev
Depends on: T5
Done when: tests in a temporary home pass for the log file location, the rotation setting, and a logged exception that contains a key value written with the value redacted.

### T127: Configuration re-read on a same-time change
`get_config()` reads `.env` again when its modification time or its size
changed, so a fix saved within the timestamp precision of the file system
(2 seconds on FAT32) is still seen. Found in the Milestone 0 review.
Covers: RN-08, CA-73
Agent: backend-dev
Depends on: T4
Done when: a test that rewrites the file with different content and the same modification time (`os.utime`) gets the new configuration, and the existing reload tests still pass.

### T128: Model values that look like a key
A key pasted into `LLM_MODEL` or `IMAGE_MODEL` must not reach the browser or a
provider. A model value that equals a configured key value, or starts with a
known key prefix (`sk-`, `AIza`), is not kept in the configuration, like an
unknown provider value, and is reported as the model setting to fix
(`config_invalid`); the status returns the model as not set (plan section 8).
Found in the Milestone 0 review.
Covers: RN-06, RN-08, CA-06, CA-78
Agent: backend-dev
Depends on: T6, T87
Done when: tests pass for a text model and an image model set to a value with each prefix and to the configured key value (the model setting is named, the model is returned as not set, and the key-sweep helper, given the value as a secret, finds it in no response), and for ordinary model names returned unchanged.

### T129: Unreadable configuration file
`core.config` reads UTF-8 (with or without a byte-order mark) and UTF-16 with a
byte-order mark, and replaces an invalid UTF-8 byte. A file that exists but
cannot be opened, or holds NUL bytes after decoding, reads as empty and is
reported as the single settings item `config_invalid` with `setting` `.env` and
a message for its cause (check its permissions, or save it as UTF-8); no other
setting to fix and no port change are reported while it cannot be read. A read
that fails is never cached (plan sections 6 and 8). Found in the Milestone 0
review; it closes the unreadable `.env` question of T73.
Covers: RN-08, RN-40, CA-06, CA-73, CA-77
Agent: backend-dev
Depends on: T127
Done when: tests pass for a UTF-16 file with a byte-order mark read like UTF-8, a stray invalid byte in a comment that keeps the other settings, a file that cannot be opened and a UTF-16 file with no byte-order mark (each the single `.env` item with its message, no port change, no part of the file in the response), a contract sample of the unreadable case that type-checks, and a file made readable again with the same modification time and size read on the next call (CA-73).

### T130: Fictional key values that no secret scanner matches
Replace the fictional values in the backend tests that match the format of a
real provider key (such as `AIza` followed by 35 key characters), so that
secret scanning on push raises no alert in the public repository. Test values
that start with a key prefix stay recognizable as fictional and differ in
length from every real key format. Found in the Milestone 0 review.
Covers: none (test data)
Agent: qa
Depends on: T128
Done when: `git grep -nE "AIza[0-9A-Za-z_-]{35}"` finds nothing in the repository, and `pytest -q` passes with the CA-78 tests still covering both prefixes.

### T12: Milestone 0 review
Run every test suite. Check the coverage of the RN and CA parts that the
coverage table assigns to the tasks of this milestone. Run the demo: `runserver`
with the built frontend on `127.0.0.1`, the Status screen naming a missing key
setting, and the fix seen on reopening. Record the findings, and check the
Milestone 1 tasks against the spec.
Covers: none (review)
Agent: maintainer
Depends on: T1–T6, T9, T10, T86, T87, T126, T127, T128, T129, T130
Done when: every suite passes, the demo works, the findings are recorded as new tasks or as spec questions, and the blocking items of Milestone 1 are listed.

## Milestone 1 — Double-click start

Goal: the application starts from a locally built Windows zip with a double
click, opens the browser on the Status screen, and stops on its own after the
last tab closes. From this milestone on, every demo runs from the zip.
Demo: build the zip, extract it on a Windows computer with no Python installed,
fill in `.env`, double-click the start file, see the Status screen, start it
again (a new tab of the same instance), close every tab and see it stop within
four minutes; start it with the port in use by another program and see the
message.
Later: the license and third-party notices in the zip, the `frontend-dist`
asset, CI release artifacts and the clone start file (M10).

### T7: Local server entry point and startup errors
Add `core.startup`, the only backend module the launcher calls besides
`core.config` (plan section 9.5), with `StartupError(problem, fix)` and
`serve(stop_event)`, which binds waitress to `127.0.0.1` and
`settings.RUNNING_PORT` with exclusive address use and exposes a stop that
closes the server. A bind failure raises `StartupError` naming `APP_PORT`.
`get_secret_key()` replaces a file whose content is not UTF-8 and raises
`StartupError` naming `data/secret_key` when the file cannot be read or written
(plan section 8). The host is always `127.0.0.1`; there is no setting to change
it. The qa step adds a test that imports `core.config` with no Django settings.
Covers: RN-29, RN-40, RN-47, CA-20
Agent: backend-dev
Depends on: T12
Done when: tests pass for the bind to `127.0.0.1` on the configured port without a real listener on another interface, a port already held by a local socket (`StartupError` naming `APP_PORT`), a secret key file that is a folder or cannot be read (`StartupError` naming the file), a secret key file that is not UTF-8 (replaced), and `core.config` imported with no Django settings.

### T8: Instance and heartbeat endpoints with watchdog
Add `GET /api/instance` and `POST /api/heartbeat` with the instance contract of
plan section 6 (`{app: "card-factory", version, home}`; `version` from the
`VERSION` file in the home, or `0.0.0+unknown`; the heartbeat takes a JSON body
and answers 204). Add a watchdog that calls a stop callback when no
heartbeat has arrived for 180 seconds after the last one, or when no first
heartbeat arrived within 120 seconds of being armed (the launcher arms it when
it opens the browser, plan section 9.5). It checks every 5 seconds and calls
the callback at most once. Only the launcher creates it; with no watchdog, a
heartbeat does nothing. Holds for running jobs come with T13.
Covers: RN-41, RN-47, CA-47
Agent: backend-dev
Depends on: T12
Done when: watchdog tests with a fake clock pass (a stop 120 seconds after arming with no heartbeat, no stop while heartbeats arrive, including gaps of 60 seconds, a stop 180 seconds after the last one, a single callback), contract samples for the instance and the heartbeat are generated, and the qa step writes `launcher/tests/fixtures/instance.json` from the real response.

### T85: Origin check and JSON-only parsers
Refuse every non-GET request whose `Origin` (or, when absent, `Referer`) is not
the application's own origin, with the error envelope from plan section 6.
`http://127.0.0.1:<port>` and `http://localhost:<port>` both count as the own
origin. A request with neither header is accepted, since browsers always send
`Origin` on cross-site POST; only local non-browser clients omit both. The
heartbeat (T11) is sent as JSON with `fetch` and `keepalive`, never with
`sendBeacon`. Set
the DRF parsers to JSON only; the upload endpoint adds multipart when it exists.
Decided: a malformed JSON body (400), an unsupported media type (415) and an unacceptable `Accept` header (406) answer with the new error code `bad_request`, a fixed message and their own status, instead of `internal`; plan section 6 lists the code (Milestone 0 review).
Covers: RN-29
Agent: backend-dev
Depends on: T8
Done when: tests pass for a POST from another origin (refused), a POST with no `Origin` and a foreign `Referer` (refused), same-origin POSTs from `127.0.0.1` and `localhost` (accepted), a POST with neither header (accepted), a same-origin form-encoded POST to the heartbeat (`bad_request`, 415), a malformed JSON body (`bad_request`, 400) and a request that accepts only XML (`bad_request`, 406).

### T11: Frontend heartbeat hook
Add a hook that sends a heartbeat when it mounts, every 15 seconds, when the tab
becomes visible again and on `pagehide`, mounted once in the application root.
Heartbeats are JSON `fetch` calls with `keepalive` (T85). When a heartbeat
fails, the root shows that the application stopped and how to start it again; a
later heartbeat that succeeds clears the notice.
Covers: RN-41, CA-47
Agent: frontend-dev
Depends on: T8, T85
Done when: a Vitest test with fake timers shows the heartbeat calls on mount, at the right interval, on visibility change and on `pagehide`, the stopped notice after a failed heartbeat, and the notice cleared after a later success.

### T72: Database upgrade service
A backend function in `core.startup`, called by the launcher, that, when
migrations are pending, copies the database to `data/backups/cardfactory.sqlite3`
with the SQLite backup API of the standard library (replacing the previous
backup), runs them, and raises `StartupError` when the database is newer than
the application. There is no backup when the database file does not exist; a
backup that cannot be written stops before migrating. On a failed migration it
closes the connections and restores the database from the backup. It never
writes to stdout or stderr. Housekeeping of orphan jobs is added to this
startup step by T13, when jobs exist.
Covers: RN-42, CA-48
Agent: backend-dev
Depends on: T7
Done when: tests pass for an upgrade from an older fixture database that keeps its records, the refusal of a newer database with the data left unchanged, a failed migration that leaves the database as it was, a backup that cannot be written (no migration), and a run with `sys.stdout` and `sys.stderr` set to None. The CA-48 check with cards, versions and images is repeated in T84, once those exist.

### T73: VERSION file and launcher prerequisite checks
Add `VERSION` (Semantic Versioning, `MAJOR.MINOR.PATCH`, equal to the release
tag without the `v`), the source of `Start Card Factory.cmd` under `launcher/`
and the `launcher/start.pyw` checks of plan section 9.5, step 2, with no Django
and no network: the home and `data/` writable, and `.env` present as a file.
The `.cmd` checks that `python\pythonw.exe` and `launcher\start.pyw` exist next
to it (`%~dp0`); when they do not (started from inside the zip, or a partial
extraction), it shows the problem and the fix in its console and waits for a
key. Each `start.pyw` check failure shows a Windows message box (through
`ctypes`) that names the problem and the fix.
Decided: the port is not read here; the launcher reads it from the Django settings (T74), so one parser applies the RN-47 rule. An unreadable `.env` is a Status screen case (T129, CA-77), not a window. An unreadable `data/secret_key` is a `StartupError` from T7 (RN-40, Milestone 0 review).
Covers: RN-40, CA-17
Agent: release-dev
Depends on: T12
Done when: unit tests for each check pass with the message box replaced by a recorder (a read-only home, a read-only `data/`, `.env` missing and `.env` as a folder); the `.cmd` started from inside the zip is a manual check in T82 (CA-17).

### T74: Launcher startup sequence
The startup sequence of plan section 9.5, in order: bootstrap (home from
`__file__`, code folder and `launcher/` on `sys.path`, `CARDFACTORY_HOME`,
`os.devnull` for a missing stdout or stderr), the T73 checks, the
single-instance lock `data/launcher.lock`, the Django settings, the port probe,
the upgrade (T72), the bind and the server (T7), `data/instance.json`, the
browser on `http://127.0.0.1:<port>/`, and the watchdog armed (T8). When the
lock is held, wait up to 30 seconds for `data/instance.json`, open a tab of
that port and exit. The probe uses `http.client` with a 2-second timeout: a
Card Factory with the same home (after `os.path.realpath` and
`os.path.normcase`) → open a tab and exit; a Card Factory with another home →
message naming `APP_PORT` that says another Card Factory uses it; any other
answer or a timeout → message naming `APP_PORT`. Every `StartupError` is a
message box; any other exception is a fixed message box that points to
`data/logs/app.log`, never the exception text. The qa step puts `backend/` on
`sys.path` for `pytest launcher release` and uses the instance fixture of T8.
Decided: only a Card Factory from the same folder gets a tab; one from another folder gets the port message, which says so (RN-41, RN-47, CA-53, Milestone 0 review).
Covers: RN-29, RN-40, RN-41, RN-42, RN-47, CA-20, CA-47, CA-48, CA-53
Agent: release-dev
Depends on: T7, T8, T72, T73
Done when: unit tests with fakes pass for the order of steps, the second-start path (new tab, no second server), a second start after `APP_PORT` changed (tab of the running port), a second launcher started while the first is upgrading (tab, no server), the same home written with another case and a trailing separator (tab), another home on the port (port message naming another Card Factory), a non-JSON answer and a timeout (port message), a `StartupError` and an unexpected exception (message boxes with no exception text), and the stop on watchdog.

### T75: Local release zip build
`release/build_release.py` and `release/versions.json` (pinned embeddable
Python and hashes). It builds the frontend and assembles the Windows zip
(`python/`, `app/`, `launcher/`, `Start Card Factory.cmd`, `.env` from
`.env.example`, `README.md`, `VERSION`) with the version written into it, from
tracked files only through an explicit include list (plan section 9.5): no
tests, `conftest.py`, `__pycache__`, `data/` or local `.env`, and the zip's
`.env` is a byte copy of `.env.example`. `python312._pth` lists the standard
library, `Lib\site-packages` and `import site`; the pinned requirements are
installed with `pip install --target` as binary wheels for win_amd64 and
Python 3.12. After assembly, a smoke test runs the zip's own `python.exe`
(imports Django, Django REST Framework and waitress, and creates an FTS5
table). The repository content check runs first. The license, the third-party
notices and the `frontend-dist` asset are added in T111.
Covers: RN-02, RN-27, CA-23, CA-45
Agent: release-dev
Depends on: T2, T11, T74, T85
Done when: running the script on a Windows machine produces the zip with the expected layout and the version written into it, and the smoke test passes; a test in `release/tests` assembles the layout from fake entries and asserts that no `data/`, test file or local `.env` is included and that the `.env` equals `.env.example`.

### T82: Manual acceptance checklist (start and stop)
Create `specs/manual-checks.md` with step-by-step checks on a Windows computer
with no Python or Node installed, each with the expected result: CA-17, CA-20,
CA-45, CA-47 (start, second start, stop after the last tab, reload) and CA-53,
run from the locally built zip. Later milestones append
their checks (T93, T113, T114, T112).
Covers: CA-17, CA-20, CA-45, CA-47, CA-53
Agent: docs-writer
Depends on: T75
Done when: each listed CA has steps and an expected result.

### T131: Free-port check on every interface and lock released before an error window
`port_is_free` (T74) binds only `127.0.0.1`, so a program that holds the port on
`0.0.0.0` or `[::]` counts as free on Windows; the probe is skipped and the
database upgrade (backup and migration) runs before the bind fails with the port
message. Check the wildcard addresses too, with the same exclusive bind as
`core.startup` uses (T7). Release the single-instance lock before a startup error
window is shown, so a second start while that window is open runs on its own
instead of waiting 30 seconds and reporting that the first is still starting.
Found by the Milestone 1 review.
Covers: RN-41, RN-42, RN-47, CA-53
Agent: release-dev
Depends on: T74
Done when: tests pass for a port held on `0.0.0.0` (not free: probe and port message, no upgrade, no backup), a port held on `127.0.0.1` (not free), a free port (free), and a startup error whose window is shown after the lock is released.

### T88: Milestone 1 review
Run every test suite. Check the coverage of the RN and CA parts of this
milestone. Run the demo from the zip on a Windows computer with no Python
installed, following `specs/manual-checks.md`. Record the result of the FTS5
smoke test of the zip build (T75; plan section 9.1). Record the findings, and check the Milestone 2 tasks
against the spec.
Covers: none (review)
Agent: maintainer
Depends on: T7, T8, T11, T72, T73, T74, T75, T82, T85, T131
Done when: every suite passes, the manual checks of this milestone are recorded as passed or as new tasks, the FTS5 result is recorded, and the blocking items of Milestone 2 are listed.

## Milestone 2 — Reference database

Goal: on first start, the Setup screen builds the local card database from
Scryfall Oracle Cards with progress, all or nothing; when it is ready, the
normal screens open and the Status screen shows the source.
Demo: from the zip with an empty data folder, see the Setup screen with the
download size and the free space needed, start the build, watch the progress,
interrupt one build (end the `pythonw.exe` process in Task Manager) and see the next start rebuild
without duplicates, then see the Status screen list the source with its date.
Later: printings (M8), the Comprehensive Rules and terms (M5), Portuguese
printings (M9). Each of those milestones adds its source to the build.

### T13: Job model and in-process runner
Add the `Job` model and the runner: a thread pool with an injectable executor
(inline for unit tests, the real pool for the end-to-end suite), `submit`,
`get_job`, and orphan detection (plan section 7): a job persisted as queued or
running whose id this runner does not know is stored and reported as failed;
the startup step of T72 also cleans them up. `Job.error` stores the error
envelope of plan section 6, never the text of an exception. Add the in-memory
usage queue that a build flushes when it ends (plan section 7, Concurrency).
Add counted holds to the watchdog (T8): while any hold is active it never
stops, and after the last one is released it stops 180 seconds after the later
of the last heartbeat and the release. Every running job holds the watchdog
and releases it when it ends, whatever the outcome. Add `GET /api/jobs/{id}` with the shape of plan
section 6. The test database is a file in the temporary home, and job tests
that use threads run with `transaction=True`.
The pool runs one generation job at a time (RN-50): a card generation, an
art generation or a quick adjustment submitted while one runs is refused with
the error code `generation_running`. The build is not a generation job.
Covers: RN-03, RN-10, RN-41, RN-50, CA-70
Agent: backend-dev
Depends on: T88
Done when: tests pass for a successful job, a failing job (error envelope, no partial result, no exception text stored), an orphan reported as failed by `get_job` and cleaned at startup, the watchdog held while a job runs and released after it succeeds or fails (CA-70), and watchdog tests with a fake clock for no stop while held, no stop while one of two holds remains, and a stop 180 seconds after the last hold is released with no heartbeat.

### T14: Catalog models and card full-text table
Add `SourceRecord`, `BuildRun` (completed builds only, with their
`catalog_version`, plan section 4) and `OracleCard`, and the FTS5 table
`oracle_fts` through a migration with fixed SQL. Add the source registry and
`CATALOG_VERSION` (plan section 7) and the `is_ready()` selector.
`Printing` comes with T17; `RuleSection`, `Term` and `rules_fts` with T18.
Covers: RN-01, RN-03, RN-04
Agent: backend-dev
Depends on: T88
Done when: migrations apply on an empty database, and tests show that the running Python's SQLite has FTS5, that the FTS5 table accepts parameterized queries, and that `is_ready()` is false until a `BuildRun` with the current `CATALOG_VERSION` exists, and false again when the constant is raised.

### T15: Source downloader
Download each source to `data/downloads/` with the standard library, a
descriptive User-Agent and an Accept header. The size is checked against the
listing or the `Content-Length`; a SHA-256 is computed and recorded in the
source record. A download resumes with `If-Range` (ETag or Last-Modified) only
when the server accepts it; otherwise, or when the source changed since the
partial download, it starts over. Errors map to clear causes (no network, source failure,
disk full). The retry count is the named constant `DOWNLOAD_ATTEMPTS` (3 attempts in all,
RN-28) with a short growing pause between attempts.
Covers: RN-01, RN-03, RN-28, RN-29
Agent: backend-dev
Depends on: T14
Done when: tests with a fake transport pass for success, resume with `If-Range`, a restart when `Range` is refused or the source changed, a size mismatch, network failure and disk full, and assert the User-Agent header.

### T16: Oracle cards import with Commander legality
Import the Oracle Cards bulk file as a stream, one record at a time (never
loading the whole file), into `OracleCard`, including
faces, Commander legality (legal, banned, not legal), the Game Changer flag and
EDHREC rank.
Covers: RN-01, RN-04
Agent: backend-dev
Depends on: T14
Done when: an import test with a hand-written fictional bulk file stores the expected rows and legality values.

### T20: Role tagging
Implement `tag_roles()` with fixed patterns over rules text and type line for
the roles listed in plan section 9.6. Cards with no match keep an empty list.
Covers: RN-12
Agent: backend-dev
Depends on: T16
Done when: tests with fictional cards pass, with at least one positive and one negative example for each role.

### T21: All-or-nothing build and management command
Implement `run_build()` and the `build_catalog` management command over the
source registry, with the Oracle Cards source. Phase 1, outside any
transaction: downloads and extraction to a compact JSON-lines file. Phase 2:
the import, the FTS rebuild, the role tagging, the `SourceRecord` rows and the
ready `BuildRun` in one short transaction that never touches user tables (plan
section 7). When the database is ready for the current `CATALOG_VERSION`, a new
run downloads nothing. The build runs as a job, so it holds the watchdog (T13)
while it runs, and flushes the usage queue when it ends. Later milestones add
their sources to the registry and raise `CATALOG_VERSION`.
Covers: RN-01, RN-03, RN-28, RN-41, CA-07, CA-08
Agent: backend-dev
Depends on: T13, T15, T16, T20
Done when: tests pass for an interrupted import (not ready, no duplicates after a rerun), a rerun on a ready database (no download), a disk-full failure (the cause is reported), a process killed mid-build reported as failed with a retry at the next start (not running), a raised `CATALOG_VERSION` that makes the database not ready and a rerun that rebuilds it with user rows untouched, and the watchdog held during the build and released after it.

### T22: Setup endpoints and readiness gate
Add `GET /api/setup` (build progress) and `POST /api/setup/build`, which starts
the build as a job. Nothing is downloaded before `POST /api/setup/build`.
`GET /api/setup` states the expected download size, the sum over the source
registry, read from the data source's download listing (T15) and cached for the session because the screen polls, and
the free disk space needed on the drive that holds the data folder, computed as
the download size times the named constant `BUILD_SPACE_FACTOR` (3: downloads,
database and the write-ahead log of the import); when the listing cannot be
reached, it returns the cause. Reading the listing is allowed before the person
starts the build; no data file is downloaded.
`POST /api/setup/build` refuses to start when there is not enough free space,
and while a build runs it returns that build's job instead of starting a second
one. Extend `/api/status` with readiness and the origin, publication date and
download date of each source. The readiness gate is a default DRF permission
(plan section 6): every endpoint answers `database_not_ready` until the build
is ready, except the views that opt out (status, connection test, setup, jobs,
instance, heartbeat).
Covers: RN-01, RN-28, CA-08, CA-18, CA-60
Agent: backend-dev
Depends on: T21
Done when: tests pass for the gate before and after a ready build (a test walks the URL configuration and lists the opt-outs), a repeated `POST /api/setup/build` that returns the running job, for no build started by `GET /api/setup` (CA-18), for progress reporting, for a refused build with too little free space (CA-60), for an unreachable listing with its cause, and for the sources listed in status.

### T62: App shell, job polling and readiness gate
Add a job polling hook and extend the typed API client with the endpoints of
this milestone; later milestones extend it with theirs. The app shell opens the
Setup screen while the database is not ready and allows only Status during the
build. When the database is ready and there are settings to fix, the shell
opens on the Status screen (RN-40). The shell has keyboard navigation between
screens with visible focus (RN-49).
Covers: RN-28, RN-40, RN-49, CA-18, CA-46, CA-59
Agent: frontend-dev
Depends on: T22
Done when: Vitest tests pass for the gate (not ready: Setup and Status only; ready: every screen that exists), for the Status screen opened first when settings need fixing (CA-46), for job polling until done or failed, and for keyboard focus moving through the navigation (CA-59).

### T63: Setup screen
Opens first while the database is not ready. Shows the expected download size
and free disk space needed, starts the build only when the person starts it,
shows the build progress,
shows the cause of a failure with a retry, and, when settings need fixing, a
notice with a link to Status.
Covers: RN-28, RN-49, CA-18, CA-60
Agent: frontend-dev
Depends on: T62
Done when: Vitest tests pass for no build before the person starts it (CA-18), progress, failure with its cause, a refused build for lack of disk space (CA-60), the settings notice with its link, and the move to the normal screens when ready.

### T64: Status screen: data sources and readiness
Extend the Status screen with the database readiness and the origin,
publication date and download date of each source. While the configuration
file cannot be read (the `.env` settings item, CA-77), the configuration fields
are not shown as missing values: the screen shows the `.env` item in their
place. Found in the Milestone 0 review.
Covers: RN-01, RN-49, CA-08, CA-77
Agent: frontend-dev
Depends on: T62
Done when: Vitest tests pass for the listed sources with their origin and both dates, for a database that is not ready, for an unreadable configuration file shown with no "Not set" field and no missing key (mock from the contract sample of CA-77), and for visible focus on the screen's controls reached with the keyboard (RN-49).

### T116: Milestone 2 end-to-end flow test
Create the end-to-end suite in `backend/tests/e2e/` with its shared fixtures
(temporary home, fake transport serving fictional bulk files, fake adapter) and
the demo path of this milestone: status before the build, `GET /api/setup`,
`POST /api/setup/build`, the job followed to its end, an interrupted build
rerun without duplicates, the readiness gate before and after, and every
source of the registry in status. A fake importer pauses inside the import
transaction while `GET /api/setup` and `GET /api/status` answer and a
connection-test usage record waits in the queue, exercising WAL and IMMEDIATE
transactions with the real thread pool.
Covers: RN-01, RN-03, RN-28, CA-07, CA-08, CA-18
Agent: qa
Depends on: T22
Done when: the end-to-end suite passes with the flows of earlier milestones unchanged.

### T89: Milestone 2 review
Run every test suite. Check the coverage of the RN and CA parts of this
milestone. Run the demo from the zip: a real `build_catalog` through the Setup
screen reaches ready, an interrupted build is redone without duplicates, and
the Status screen lists the source with its publication and download dates.
Record the build time, the download size
and the database size. Answer the open question on whether a new application
version requires a rebuild of the database (spec, open questions; RN-42), since
Milestones 5, 8 and 9 add sources to the build: whether readiness depends on
the set of sources the version needs (the catalog version of plan section 7
proposes yes), and whether refreshing the database later is in scope or Future
work. Record the findings, and check
the Milestone 3 tasks against the spec.
Covers: none (review)
Agent: maintainer
Depends on: T13–T16, T20, T21, T22, T62, T63, T64, T116
Done when: every suite passes, the demo works, the measurements and findings are recorded (including how long the import transaction held the write lock, the peak disk use against `compressed_size`, and that `compressed_size` equals the downloaded bytes), the rebuild question is answered in the spec, and the blocking items of Milestone 3 are listed.

## Milestone 3 — First card

Goal: a person writes a request (idea, color identity, power level) and gets a
card generated end to end with OpenAI as text provider: design intent,
comparables from the local database, draft, mana cost and color identity
validation, at most one automatic revision, and the saved result on the Result
screen with its usage.
Demo: with OpenAI and a real key, send a request, watch the job, and read the
Result screen: card text, approved or rejected with causes, design intent,
rationale, comparables, power indicator with its justification, artist credit
and text usage. Run the T26 evaluation against the real database.
Later: Anthropic, Google and the connection test (M4), the type line, keyword
and limits validators and the rules sections in the draft call (M5), editing
and versions (M6), art (M7), base card (M8), Portuguese (M9).

### T35: Provider protocol, error set and fake adapter
Define the text adapter protocol (`complete_json`), the JSON validator for the
schema subset of plan section 9.2, and the error set (`AuthError`, `QuotaError`,
`ProviderUnavailable`, `InvalidResponse`, `ContentRefused`,
`TemplateUnsupported`, `ModelNotFound`). Errors raised after the provider
answered (`InvalidResponse`, `ContentRefused`) carry the usage the provider
reported (plan section 9.2). Add a scriptable fake text adapter that records
the calls it receives. The image protocol and its fake come with T90.
Covers: RN-07, RN-10
Agent: llm-engineer
Depends on: T89
Done when: tests show that the fake adapter returns scripted responses, raises scripted errors (with usage when the provider answered) and records the calls, and that the validator accepts and refuses fictional responses for each keyword of the subset.

### T39: Shared HTTP transport for adapters
A standard-library HTTP helper with named timeouts (connect 10 s, text read
180 s, image read 300 s), one retry on 5xx and network errors, and mapping of
status codes to the error set, with 429 split into quota and rate limit (plan
section 9.2). Error messages never contain the key, the authorization header or
the provider's response body. Multipart support is added by T43.
Covers: RN-06, RN-10, RN-29
Agent: llm-engineer
Depends on: T35
Done when: tests with a fake transport pass for the timeout, the retry and the mapping (including both kinds of 429), and assert that the key and a response body that echoes a masked key are absent from every error text.

### T40: OpenAI text adapter
JSON-structured completion for OpenAI. Usage is read from the response, and the
JSON is checked against the schema (invalid means `InvalidResponse`).
Covers: RN-07, RN-08, RN-10, CA-06, CA-25, CA-76
Agent: llm-engineer
Depends on: T39
Done when: tests with recorded fictional responses pass for success, rejected key, unknown model (CA-76), usage limit and invalid JSON (with its usage).

### T36: Provider factory for text
Implement `providers.factory`, the only reader of `LLM_PROVIDER` and the only
caller of `Secret.reveal()` apart from the log filter (plan section 8). It provides `text_adapter()`, with the OpenAI
adapter; T41 and T42 register theirs. Until then, `anthropic` or `google` as
`LLM_PROVIDER` returns no adapter with the error code
`provider_not_available_yet` and no setting (the value is valid); this
development state ends with T41 and T42. Tests replace the factory functions with a pytest fixture that returns the
fake adapter; the fake is never selectable from `.env`. The image side of the
factory comes with T90.
Covers: RN-05, RN-06, RN-07, RN-08, CA-78
Agent: llm-engineer
Depends on: T35, T40
Done when: tests pass for `openai` returning its adapter, an invalid configuration returning no adapter with the setting named (including a model value that looks like a key, CA-78, with no adapter call), and the key revealed only inside the factory and the log filter (plan section 8).

### T37: Card models and version service
Add `Card`, `CardVersion` (immutable, numbered per card) and `UsageRecord` with
the fields this milestone needs (plan section 4): the request the card came from
(idea, requested color identity, power level), text fields, design intent,
rationale, comparables, power indicator with its justification, status,
validation causes. Revalidation in Milestone 6 reads the stored request. Image, base card and language fields come with the
milestones that need them. Add `save_version()`, which creates a version and
moves `current_version` in one transaction, numbering the version inside it
with a unique `(card, number)` constraint. No foreign key points to a catalog
table (plan section 7).
Covers: RN-14, RN-25, RN-26
Agent: backend-dev
Depends on: T89
Done when: tests pass for the stored request, version numbering, immutability and an atomic save that leaves nothing behind on error.

### T38: Usage recording and usage endpoint (text)
Implement `record_usage()` for text generations (provider, model, input and
output tokens, outcome ok or failed, card optional), `usage_for(card)`, and
`GET /api/usage`. Image usage is added by T50.
Usage written while a build runs goes through the in-memory queue of T13
(plan section 7, Concurrency).
Covers: RN-09, CA-16
Agent: backend-dev
Depends on: T37
Done when: tests pass for a text record, a failed record with no card, and the endpoint output for a card.

### T28: Validation result and mana cost validator
Define the `ValidationResult` in the stored format of plan section 7 (status,
checks run, causes with a stable check name and code, skipped checks) and the
`validate(card, lexicon, request)` composition with no Django imports (the
request gives the requested identity and the idea text). Add the mana cost
validator: official symbols in printed order, a mana value computed as the
Comprehensive Rules define, a stated value that matches it, and a missing cost
accepted with mana value 0, distinct from {0}.
Covers: RN-17, CA-02, CA-66
Agent: backend-dev
Depends on: T89
Done when: tests pass, including CA-02 (the cost {2}{G} with a stated value of 4 is rejected and the cause is named) and every case of CA-66.

### T29: Color identity validator
Compute the color identity from the cost and the rules text (hybrid, Phyrexian
and colored symbols in text), excluding reminder text in parentheses, and
reject anything outside the requested identity, including any colored symbol
for a colorless request. An ability that defines the card's color ("This card
is blue", "is all colors") adds those colors.
Covers: RN-16, CA-01, CA-57, CA-62, CA-72
Agent: backend-dev
Depends on: T28
Done when: tests pass, including CA-01 (a green request with a blue symbol in the text is rejected with the cause), CA-57 (a {G/U} hybrid symbol is rejected; a {U} inside reminder text is not) CA-62 (a colorless request rejects {G} and accepts {C}) and CA-72 (a color-defining ability outside the request is rejected).

### T23: Comparables search
Implement `search_cards(query, filters)`. It filters by color identity within
the request, Commander legality, roles, types and mana value. Banned cards come
back only marked as counterexamples. The power level shapes the candidates
(plan section 9.1: strong, medium, casual). Results are ranked with FTS5 BM25
and widened deterministically when there are fewer than 10. User text passed
to `MATCH` is quoted per token.
Covers: RN-04, RN-12, CA-24
Agent: backend-dev
Depends on: T89
Done when: tests with fictional cards pass for the identity filter, the banned counterexample marking, the power level shaping for each level, the widening order, and a query with FTS5 operator characters that is treated as plain text.

### T26: Search quality evaluation script
The script for the evaluation that decides on embeddings (plan section 9.1).
Write twenty requests that cover the main roles, every color and the three power
levels, plus a manual script under `backend/generation/evaluation/`, outside the
test suite, that prints the top ten candidates of each request against a real
local database and records which ones a person marks as relevant. Commit only
the request texts; the counts are recorded in T94.
Covers: RN-04, RN-12
Agent: llm-engineer
Depends on: T23
Done when: the script runs against a database built by `build_catalog` (checked by hand) and prints, for each request, the ten candidates and a place to mark them; the request texts are committed with no card data.

### T46: Generation prompts and output schemas
Prompts and JSON schemas for the design intent and search plan, the card draft
(fields, rationale, comparables, power indicator with justification) and the
revision, for English cards. The base card (T103), the card language (T108)
and the quick adjustments (T52) extend them later.
Covers: RN-12, RN-13, RN-22, CA-21
Agent: llm-engineer
Depends on: T35
Done when: tests pass for the prompt content (English card text whatever the language of the request), for schema checks on valid and invalid fictional responses, and for every schema using only the keyword subset of plan section 9.2.

### T47a: Design intent, search plan and retrieval
The first model call returns the design intent and the search plan; the
pipeline then runs `search_cards` with it and assembles the candidates for the
draft call. Rules sections are added by T95 and the base card by T103.
Covers: RN-12, CA-24
Agent: llm-engineer
Depends on: T23, T36, T46
Done when: tests with the fake adapter pass for the search plan passed to the selector and banned candidates marked as counterexamples (CA-24).

### T47b: Draft call and discard of comparables
The draft call, and the discard of comparables that were not returned as legal
(none left means `InvalidResponse`). The power indicator comes from the model
and is not a validation.
Covers: RN-12, RN-13, RN-22, CA-27, CA-29, CA-56
Agent: llm-engineer
Depends on: T47a
Done when: tests with the fake adapter pass for a discarded and a banned comparable (CA-56), no valid comparable left, design intent, rationale and comparables present (CA-27), and a "too strong" indicator kept (CA-29).

### T48: Validation, one automatic revision and saving
Validate the draft with the validators delivered so far. Allow at most one
revision. Save the result as approved or rejected with its causes, and save the
first draft as rejected when the revision call fails. Record usage for every
call the provider answered, including invalid responses; calls with no answer
(network, rejected key) record nothing. An invalid draft response saves no
card; an invalid revision response saves the first draft as rejected (RN-15).
Covers: RN-09, RN-10, RN-14, RN-15, CA-10, CA-11, CA-15, CA-16
Agent: llm-engineer
Depends on: T29, T138, T38, T40, T47b
Done when: tests pass for CA-10, CA-11 (both cases), CA-15 and CA-16 (two records for a draft and its revision, a record for a failure with no card).

### T49: Generation endpoint and request serializer
`POST /api/generations` validates the request (idea, color identity and power
level required) and checks the configuration before any provider call. It then
starts the generation as a job, through `core.jobs.submit`.
A generation started while another one runs answers `generation_running`
(RN-50).
`GET /api/cards/{id}` returns the card with its current version: the text
fields, validation result, design intent, rationale, comparables, power
indicator and text usage; T54 adds the list, favorite and delete. The base card
(T60), art (T115) and language (T33) fields are added by later milestones.
The idea is limited to 1,000 characters (CA-80; the art description limit
comes with T115).
Covers: RN-08, RN-11, RN-50, CA-05, CA-25, CA-26, CA-80
Agent: backend-dev
Depends on: T13, T22, T48
Done when: tests pass for each missing field being named in the `fields` of the envelope (CA-26), invalid configuration with no provider call and no card (CA-05), a rejected key with no card (CA-25), the job run through the runner (CA-70), and the saved card read back by `GET /api/cards/{id}`.

### T61: Key-leak and outgoing connection sweep
One test sends every endpoint, including failures and provider errors, through
a fake configuration and asserts that no key value appears. A second test
checks that connections are only attempted by the adapters, the ingest
downloader and, once it exists, the base image fetch. The endpoint list is read
from the URL configuration, so endpoints added by later milestones are swept
without editing the test; each later review confirms that they are. The first
test also scans the contract samples of T126 for key values.
Covers: RN-06, RN-29, CA-06, CA-19
Agent: qa
Depends on: T49
Done when: both sweep tests pass over every endpoint in the URL configuration.

### T65: Request screen (idea, color identity, power level)
Idea or theme, color identity (colors, or colorless chosen explicitly) and power
level. Missing required fields are named and the request is not sent. Sending
starts the generation job and follows it until the Result screen opens or the
cause of a failure is shown. The base card picker (T66), the art option (T98)
and the card language (T109) are added later.
Covers: RN-11, RN-49, CA-26, CA-80
Agent: frontend-dev
Depends on: T49, T62
Done when: Vitest tests pass for CA-26 (including colorless only when chosen), a provider failure shown with its cause, and the move to the Result screen when the job is done.

### T67: Result screen: card text
The card text in rules format (name, mana cost, type line, rules text, power and
toughness), the artist credit "Card Factory", the approved or rejected status
with its causes, the design intent, rationale, comparables, power indicator with
its justification, and the text usage of the card. The card image (T99), base
card (T105), skipped checks (T109) and the outdated mark (T69) are added later.
Covers: RN-09, RN-12, RN-13, RN-14, RN-15, RN-22, RN-48, RN-49, CA-16, CA-27, CA-29, CA-58
Agent: frontend-dev
Depends on: T62, T49
Done when: Vitest tests pass for an approved card, a rejected card with its causes, a "too strong" indicator on an approved card, the artist credit shown (CA-58) and the text usage shown.

### T139: Tab title, application icon and no external loads
Every screen sets the tab title from its fixed name (Setup, Status, Request,
Result, Library, Versions) as `<Screen> · Card Factory`, and the title is
"Card Factory" before a screen is shown. An original SVG icon in the project's
accent color lives in `frontend/src/assets/` and is linked from `index.html`,
so it is built under `/assets/` (plan 9.5). A check of the built files fails
when they reference an address outside the local application for images,
fonts, scripts or style sheets. Screens added later set their titles in their
own tasks.
Covers: RN-33, RN-52, CA-38, CA-82
Agent: frontend-dev
Depends on: T65, T67
Done when: Vitest tests pass for the title of each M3 screen, the Setup title when the database is not ready and the Request address is opened, and "Card Factory" while readiness loads; the built `index.html` links an icon under `/assets/` (or inlined); the external-address check passes on the build; the icon is seen in the tab by hand.

### T138: Name validator against existing cards
Reject a card whose name is the name of an existing card or face in the
reference database (RN-51), with the cause. The pipeline passes the set of
normalized existing names, read by a catalog selector, to `validate`; the
validator itself imports no Django code. Found in the Milestone 2 review.
Covers: RN-51, CA-79
Agent: backend-dev
Depends on: T28
Done when: tests with fictional names and no database pass for CA-79, and a selector test returns the normalized names of cards and faces.

### T133: Database busy errors in the API
An `OperationalError` for a locked database raised in a request answers
`database_busy` with HTTP 503 in the error envelope, through one mapping in
`core` shared with the build. Record the status in plan section 6. Found in the
Milestone 2 review.
Covers: RN-10, RN-28
Agent: backend-dev
Depends on: T22
Done when: tests pass for a simulated lock on `POST /api/setup/build` and on a read endpoint, with no exception text in the response.

### T137: Error codes in one place and module table
Keep the error codes of plan section 6 and the job status sets in one place in
`core`, remove the duplicates, and update the module table of plan section 5
(catalog.setup, catalog.download, catalog.sources, catalog.build,
core.selectors, and that `core.status` reads catalog readiness). Found in the
Milestone 2 review.
Covers: none (maintenance)
Agent: backend-dev
Depends on: T22
Done when: every suite passes and no error code string is defined twice.

### T117: Milestone 3 end-to-end flow test
Extend the end-to-end suite with the demo path of this milestone: a request
sent through `POST /api/generations`, the job followed to its end, and the card,
its usage and its validation read back through the API, with the fake adapter
scripted as an approved draft, a rejected draft fixed by the revision, a draft
rejected twice, an invalid draft response, and an invalid revision response
after a rejected draft.
Covers: RN-10, RN-11, RN-14, RN-15, CA-10, CA-11, CA-15, CA-27
Agent: qa
Depends on: T49, T61
Done when: the end-to-end suite passes with the Milestone 2 flow unchanged.

### T153: Card and its usage saved together
Found in T94: the card is saved before its usage records, which are written
one by one outside its transaction. A usage write that fails (for example with
`database_busy`) ends the job with an error while the card stays saved, so a
new attempt leaves a duplicate card, and the remaining records are lost. Save
the card and every usage record of the generation in one transaction; a
generation with no card keeps recording its usage on its own.
Covers: RN-09, RN-10, CA-16
Agent: backend-dev
Depends on: T48, T133
Done when: tests pass for a usage write that fails with a busy database after the draft (no card and no usage record saved, the job ends with `database_busy`), the approved and the revised paths (card and records saved together), and a failed generation that still records its usage with no card.

### T154: Provider error codes owned by the adapter
Found in T94: the OpenAI adapter compares the provider's error code with the
application's `model_not_found` code, which only works because both strings
are equal; and a 4xx answer with no mapping becomes `provider_unavailable`,
whose message says the provider is not answering although it answered (for
example a model without structured output). The adapter keeps the provider's
wire codes as its own constants, and an unmapped 4xx answer gets a code whose
fixed message says the provider refused the request and points to the model
setting (plan section 6, error codes).
Covers: RN-10
Agent: llm-engineer
Depends on: T40, T137
Done when: tests pass for the wire code `model_not_found` mapped through the adapter's own constant, and for an unmapped 400 answer shown with the new code and its fixed message, never the provider's text; contract samples are regenerated.

### T160: Comparables search quality after the first evaluation
Found in T94: the first run of the T26 evaluation failed, 11 of 20 requests
with five or more relevant cards (specs/manual-checks.md, Milestone 3).
Candidates lacked the requested creature type (01, 07, 08, 11, 13), matched
only common words (10, 19, 20), or fell outside the requested power level
(04, 13, 20). Improve the search without embeddings: creature types named in
the search plan rank the cards that have them first, common words weigh less
in the ranking, a plan with several roles takes cards with any of them, and
the shaping by power level is checked against the failed requests. The
request texts and their search plans stay as committed.
Covers: RN-04, RN-12, CA-24
Agent: backend-dev
Depends on: T23, T26
Done when: tests with fictional cards pass for the creature type ranking, the lower weight of common words, a plan with two roles and the power level shaping, the tests of T23 still pass, and a second run of the T26 evaluation by the maintainer passes the rule (at least 16 of 20), recorded in specs/manual-checks.md.

### T94: Milestone 3 review
Run every test suite and confirm that the sweep of T61 covers every endpoint.
Check the coverage of the RN and CA parts of this milestone. Run the demo from
the zip with OpenAI and a real key. Run the T26 script, mark
the relevant cards in each top ten, and apply the pass rule: at least 16 of 20
requests with five or more relevant cards. On a fail, list the failed requests
with a proposal for approval (better role patterns and keywords, or
embeddings). Commit only the counts. Confirm that only the factory and the log filter reveal keys. Record the
findings, and check the Milestone 3b tasks against the spec.
Covers: none (review)
Agent: maintainer
Depends on: T23, T26, T28, T29, T35–T40, T46–T49, T61, T65, T67, T117, T133, T137, T138, T139, T153, T154, T160
Done when: every suite passes, a card was generated with OpenAI, the T26 counts are recorded with the pass rule applied, the findings are recorded, and the blocking items of Milestone 3b are listed.

## Milestone 3c — Screen previews

Goal: every screen of the spec can be seen, in each of its states, before its
endpoints exist, so the design can be judged and refined early (Delivery
method, "Screen previews").
Demo: run `npm run dev`, open `#/preview`, and walk through every screen and
state listed in T168 to T173; then build the frontend and see that the
preview gallery and its fixtures are absent from the built files.
Later: each screen is wired to the API by the screen task of the milestone
that adds its endpoint (T146, T158, T92, T152, T69, T70, T101, T98, T99, T68,
T100, T66, T105, T166, T109).

Rules for every task of this milestone: frontend-only, no backend change and no
API call; fixtures are fictional cards written by hand; layout, copy and
accessibility follow the spec's Screens section, RN-49 and the Interface
section of `specs/code-standards.md`; each state is a gallery entry with a
name and an address; existing screens keep their behavior, and a preview
reuses their components where they exist. Every task follows the frontend
structure for frequent visual changes (plan section 14): tokens, one CSS
Module per component, views apart from containers, copy in `copy.ts`, motion
from tokens, images through the image component, and tests that never check
class names, styles or snapshots.

Design changes. The maintainer reviews the gallery and asks for changes
(layout, motion, images, copy). Each request becomes a task of this
milestone, added when asked, with the next free ID under "Design changes" in
Progress, its agent frontend-dev and the states it touches named by address.
A change that adds no field, state or behavior skips the `qa` test-first step
and is done when the existing tests and `npx tsc -b` pass and the maintainer
accepts it in the gallery.

### T167: Preview gallery, fixtures and shared card components
Add the `#/preview` gallery, available only in the development server and
left out of the production build (plan section 2, `src/preview/`): an index of
screens and, for each, its named states. Add the fixture types, shaped like
the API contract of plan section 6 (current contract samples where they
exist, draft types where they do not), and fictional fixtures: an approved
card, a rejected card with causes, a planeswalker, a card with design notes,
a card with an image, a custom art version and a card with no image. Extract
the shared parts the screens need: the card text in rules format, the
card-shaped image area (RN-44), the running step indicator, the notice and the
image component. Set up the structure of plan section 14: add the motion,
shadow and z-index tokens with the reduced-motion rule; split the existing
screens into container and view, with their text in `copy.ts`; and move their
rules from `global.css` into CSS Modules, with no visible change. The gallery
gives each state an address and switches the width and reduced motion.
Covers: RN-44, RN-49 (in part)
Agent: frontend-dev
Depends on: T94
Done when: Vitest tests pass for the gallery index, a state opened by its address and the width switch; the built-file check finds no preview code or fixture in the production build; existing screen tests pass with only their imports changed; the existing screens look the same by hand; `global.css` holds only resets and element defaults; and `npx tsc -b` passes.

### T168: Request screen preview: generation fields
The Request screen with every generation field: idea, color identity
(colors or colorless), power level with its one-line meaning, generation
effort, the advanced options hidden until requested (card types, supertypes,
subtypes, mana value, power and toughness, starting loyalty), card language,
and the running step while a generation runs. States: empty, filled, a
refused field named, generating at each step, one-at-a-time refusal (RN-50),
provider refusal with the option to edit the request (RN-56), and prefilled
from a card (RN-58).
Covers: RN-11, RN-49, RN-53, RN-54, RN-55, RN-58 (visual part)
Agent: frontend-dev
Depends on: T167
Done when: Vitest tests render each named state with a label for every field and a single `h1`; `npx tsc -b` passes.

### T180: Design direction and tokens
Write `frontend/DESIGN.md` (plan section 16.9): the character of the product
now that it holds a generator, a collection and decks; type families and
scale; spacing rhythm and density; the use of the purple accent; the shape of
lists, tables and card displays; motion. Update `tokens.css` to carry it, and
show the direction on two gallery states (one form screen, one list screen)
for the maintainer to accept before the other previews follow it. A bundled
font family is proposed here and added only when approved.
Covers: RN-49
Agent: frontend-dev
Depends on: T167, T168
Done when: the maintainer accepts the direction in the gallery, the existing tests and `npx tsc -b` pass, and screenshots of the two states at 360, 768 and 1280 px are in the task report.

### T169: Request screen preview: base card, art and custom art version
The base card picker (search by part of a name, printing, face of a
two-faced card, download failure), the art option (generated with an art
description and the billing notice, unavailable with the reason and the
setting, uploaded with the file checked when chosen, refused file with the
reason, small-image notice), and the choice between a new card and a custom
art version, which shows only the card search among cards with one face, the
printing and the art.
Covers: RN-35, RN-36, RN-39, RN-43, RN-49, RN-59 (visual part)
Agent: frontend-dev
Depends on: T168, T180
Done when: Vitest tests render each named state, including the custom art version with only its fields; `npx tsc -b` passes.

### T170: Result screen preview
The Result screen in the manner of a card page on Scryfall: the card image
beside the card text, or the text alone; artist credit; validation result
(approved, rejected with causes, revision failure); design intent, rationale,
design notes with the possibly-outdated mark; comparables; base card; power
indicator with its justification and the possibly-outdated mark; starting
loyalty of a planeswalker; rarity; skipped checks; usage with text and art
apart; the notices (outdated text, print quality, image not kept, no
template, set symbol described in text); the art actions (generate, retry,
upload), the new request from this card and the full-resolution link. A custom
art version shows its mark with the base card and rarity and none of the
design sections, validation result, editing or quick adjustments.
Covers: RN-13, RN-15, RN-22, RN-32, RN-34, RN-44, RN-48, RN-49, RN-53, RN-60 (visual part)
Agent: frontend-dev
Depends on: T167, T180
Done when: Vitest tests render each named state, including the custom art version and the card with no image; `npx tsc -b` passes.

### T171: Library screen preview
Saved cards with an image thumbnail when present, custom art versions marked,
favorites, deletion with its confirmation, and the empty library.
Covers: RN-26, RN-49 (visual part)
Agent: frontend-dev
Depends on: T167, T180
Done when: Vitest tests render each named state; `npx tsc -b` passes.

### T172: Adjustments and versions screen preview
Editing the text fields with the revalidation result, quick adjustments
(stronger, weaker, cheaper, more expensive, simplify text) with a failed
adjustment, the list of versions with their origins, restoring a version, new
or uploaded art, and a custom art version where only art, restore, favorite
and delete are offered.
Covers: RN-23, RN-24, RN-25, RN-34, RN-49, RN-60 (visual part)
Agent: frontend-dev
Depends on: T167, T180
Done when: Vitest tests render each named state; `npx tsc -b` passes.

### T173: Status screen preview: art and connection test
The parts of the Status screen not built yet: image provider, image model and
art availability with the reason, the ignored image key or model notice, the
port-changed notice, and the connection test (running, passed, each failure
cause with the setting to fix).
Covers: RN-07, RN-08, RN-49 (visual part)
Agent: frontend-dev
Depends on: T167, T180
Done when: Vitest tests render each named state; the current Status screen behavior and its tests are unchanged; `npx tsc -b` passes.

### T174: Milestone 3c review
Run every test suite, walk the gallery against the spec's Screens section and
list any screen part or state missing, record the design findings, confirm
the preview is absent from the built zip, and check the Milestone 3b tasks
against the spec.
Covers: none (review)
Agent: maintainer
Depends on: T167, T168, T180
Done when: every suite passes and the design direction (T180) is in place.
Closed after the move to the lighter method: the remaining previews (T169 to
T173) were retired.

## Milestone 3d — Visual identity

Goal: the application looks like a crafted product for card designers, not a
generic web form: a distinctive, striking visual identity that later screens
inherit. Every screen that exists today is rebuilt in it.
Demo: open the application and walk Setup, Status, Request and Result (with a
generated card) at desktop and phone widths; compare with the screenshots of
the previous look.
Later: each screen added by a later milestone is built in this identity from
the start.

Rules for every task of this milestone: frontend-only; the identity is
original (no card frames, set symbols, fonts or art copied from Magic: The
Gathering or any other product), except the classic mana symbols, which are
shown as the maintainer's chosen reference sheet; fonts and images are local files of the
application; the Interface section of `specs/code-standards.md` applies, and
this milestone may change it with the maintainer's approval.

### T251: Visual concepts
Three clearly different visual concepts for Card Factory, each shown as a
full-page mockup of the Request screen and of the Result screen with a
fictional generated card, in the preview gallery of the development server.
Each concept names its typography, color, depth, texture, motion and the way
a card is presented. The maintainer chooses one, or a mix, before T252.
Covers: RN-49 (visual part)
Agent: frontend-dev
Depends on: T180
Done when: the three concepts can be opened in the gallery at desktop and phone widths, and the maintainer has chosen.

Outcome: five concepts were shown (A Nocturne, B Drafting Table, C Gallery
Wall, D Forge, E Starfield) and the maintainer chose E, "Starfield": a modern,
minimal interface inspired by the mysteries of space with a touch of arcane
magic, kept in the gallery under `src/preview/concepts/starfield/` (the other
concepts were removed from the repository). Decided for T252 to T254:
- a dark scheme: ground #0e0d16 and #15141b, deep indigo #1b1c3a, arcane
  violet #8b3dff for actions, focus and selection, starlight cyan #5bd2fe used
  sparingly, text #e9f1fb; a calm starfield behind every screen that travels
  faster while a card is generated;
- the high-contrast serif for titles and the card, a clean sans for the tool,
  small tracked capitals for labels;
- the classic mana symbols, cut from the reference sheet the maintainer chose,
  with pixel-art bursts when a color is picked (pixelfx); no sounds;
- while generating, runes are written into the card's name, type line and
  rules text, and a mythic constellation draws itself in the art window;
- the finished card lies face down and is revealed with a burst whose
  strength follows the power level;
- text fields show focus on their own line, with no box; drop-down menus are
  rounded boxes; no glass effects, gradient blobs or cards with a colored left
  border;
- the power indicator is one line (Weak, In range, Strong with its
  justification), and the comparables take the place beside the card;
- open: whether Request, Generating and Result become one page with the card
  fixed in the center (the "Studio" layout test) or stay separate screens.
The interface standards (`specs/code-standards.md`) change in T252 to allow
the dark scheme, the starfield and the reveal effects.

### T252: Design direction and tokens for the chosen concept
`frontend/DESIGN.md` and `src/styles/tokens.css` are rewritten for the chosen
concept: type scale and local font files, color schemes, surfaces and depth,
the card presentation component, motion and its reduced-motion form.
Covers: RN-49 (visual part)
Agent: frontend-dev
Depends on: T251
Done when: the direction file and tokens describe the concept, and `npx tsc -b` and the frontend suite pass.

### T253: Application shell in the new identity
Header, navigation, page background, layout grid, screen transitions, the
loading and error states shared by every screen, and the readiness gate.
Covers: RN-49 (visual part)
Agent: frontend-dev
Depends on: T252
Done when: every existing screen renders inside the new shell at desktop and phone widths.

### T254: Existing screens in the new identity
Setup, Status, Request and Result are rebuilt in the new identity, with the
generated card presented as the visual center of the Result screen and a
generation wait that feels alive.
Covers: RN-49 (visual part)
Agent: frontend-dev
Depends on: T253
Done when: the four screens match the direction at desktop and phone widths and the frontend suite passes.

### T255: Milestone 3d review
Run the suites, walk the visual test guide with the maintainer and apply the
adjustments asked for.
Covers: none (review)
Agent: maintainer
Depends on: T251, T252, T253, T254
Done when: the maintainer approves the look of the four screens.

## Milestone 3b — Generation controls

Goal: the person chooses how much the generation analyzes, sees the running
step, gets design notes on high effort, and can ask for cards about existing
characters and for planeswalkers.
Demo: with OpenAI and a real key, generate the same idea with low, medium and
high effort and compare the tokens and the result (design notes only on high);
watch the step names change; generate a card named after an existing card
and see it accepted, check that casual, medium and strong cards come out
common, rare and mythic, and generate a planeswalker with its starting
loyalty.
Later: advanced options (M5, once the game's types and subtypes are imported),
the art side of existing characters (M7, T68), Battle stays out of scope.

### T140: Request generation effort and planeswalker fields
The request takes a generation effort (low, medium or high, required) and the
card version a starting loyalty; both are stored (the effort with the card's
request, plan section 7). `GET /api/cards/{id}` returns them, and the design
notes with their possibly-outdated mark once T141 fills them.
Covers: RN-11, RN-53, CA-26
Agent: backend-dev
Depends on: T255
Done when: tests pass for a missing or unknown effort named in `fields`, the effort stored with the card, and the starting loyalty and design notes stored and returned; contract samples are regenerated.

### T142: Job step while a job runs
A running job reports a named step besides its progress, and
`GET /api/jobs/{id}` returns it; steps of a generation are design, search,
draft, validation and revision (art comes with M7).
Covers: RN-55
Agent: backend-dev
Depends on: T255
Done when: tests pass for a step reported by a job function and read back through the jobs endpoint, and for a job with no step.

### T143: Planeswalker and Battle checks
A card with the Battle type is rejected; a planeswalker that is not legendary
or has no starting loyalty is rejected; a card that is not a planeswalker and
has a starting loyalty is rejected (RN-57, last sentence).
Covers: RN-57, CA-87
Agent: backend-dev
Depends on: T140
Done when: tests pass for every case of CA-87.

### T144: Existing-character name exception
Obsolete: RN-51 no longer checks names, so there is no exception to add
(T161). The ID is not reused.

### T161: Remove the name check against existing cards
RN-51 now allows the name of an existing card. Remove the name check added in
T138 from the validators and the pipeline, together with
`catalog.selectors.existing_card_names()` and the `existing_names` parameter
of `validate` (plan sections 5 and 11). Revalidation after an edit, an
adjustment or a restore no longer looks at names.
Covers: RN-51, CA-91
Agent: backend-dev
Depends on: T255
Done when: tests pass for CA-91 (a generated card and a manual edit named after an existing card and after a face of a two-faced card), the CA-79 tests are removed, and no skipped check names the name check.

### T162: Rarity from the power level
The text model no longer chooses the rarity: `rarity` leaves the card output
schemas and prompts, and the pipeline sets it from the request's power level
(casual common, medium rare, strong mythic) on the draft, the revision and
every later version.
Covers: CA-94 (rarity part)
Agent: llm-engineer
Depends on: T255
Done when: tests with the fake adapter pass for each power level giving its rarity, a scripted response with no rarity accepted, and the revision keeping the rarity.

### T141: Generation effort, design notes and steps in the pipeline
The draft call receives at most 8, 20 or 40 related cards for low, medium and
high effort; only high effort asks for design notes, and its revision returns
them; the card schemas and prompts carry the starting loyalty of a
planeswalker; the pipeline reports each step through T142. Input tokens are
cut where the result does not need them (shorter candidate text, the design
call's output kept small).
Covers: RN-15, RN-53, RN-55, CA-83
Agent: llm-engineer
Depends on: T140, T142, T143
Done when: tests with the fake adapter pass for CA-83 (candidate counts per effort, design notes only on high, the revision replacing them), a planeswalker draft with its loyalty, and the steps reported in order.

### T145: Existing characters in the prompts
When the idea names an existing character, the prompts ask for that
character's name and flavor in the manner of the Universes Beyond cards. The
idea is sent unchanged, and a refusal (`ContentRefused`) ends the generation
with that cause (RN-10).
Covers: RN-56, CA-88
Agent: llm-engineer
Depends on: T141
Done when: tests pass for the idea reaching the provider unchanged, the prompt content, and a refused generation with its cause and no card.

### T146: Request and Result screens: effort, steps, design notes and loyalty
The Request screen asks for the generation effort, shows the running step
while a generation runs, and on a refusal offers to edit the request. The
Result screen shows the starting loyalty of a planeswalker and the design
notes, with the possibly-outdated mark after an edit.
Built directly in the visual identity of Milestone 3d (`frontend/DESIGN.md`), with the contract samples as its types.
Covers: RN-11, RN-49, RN-53, RN-55, RN-56, CA-26, CA-85, CA-88
Agent: frontend-dev
Depends on: T140, T141, T142, T145, T168
Done when: Vitest tests pass for the effort as a required field, CA-85, the refusal with the edit option, design notes shown only when present, and the loyalty of a planeswalker.

### T156: Cost {0} alone and no leading zero
Found in T94: the mana cost validator accepts {0} combined with other symbols.
The cost {0} is written alone, and a generic number has no leading zero.
Covers: RN-17, CA-66
Agent: backend-dev
Depends on: T28, T94
Done when: tests pass for the cost {0} accepted with mana value 0 and the costs {0}{G}, {X}{0}, {0}{C} and {00} rejected, with the earlier CA-66 cases unchanged.

### T157: Revision failure saved with the version
Found in T94: the failure of the automatic revision is only in the job result,
so it is lost when the Result screen is opened again. Save its code and fixed
message with the version saved after the failed revision, copy it on a
restore, and return it in `GET /api/cards/{id}` (plan sections 4 and 6).
Covers: RN-15, CA-11
Agent: backend-dev
Depends on: T48, T140
Done when: tests pass for a failed and an invalid revision whose failure is read back through `GET /api/cards/{id}`, an approved or revised card with no failure, and the end-to-end flow of T117 unchanged; contract samples are regenerated.

### T158: Power level meanings and a new request from a card
The Request screen shows the one-line meaning of each power level (spec,
Concepts). The Result screen shows the revision failure read from the card
instead of the job, and offers to start a new request from the card: the
Request screen opens with its idea, color identity, power level and generation
effort, the other fields at their defaults, and nothing sent.
Built directly in the visual identity of Milestone 3d (`frontend/DESIGN.md`), with the contract samples as its types.
Covers: RN-15, RN-58, CA-11, CA-90
Agent: frontend-dev
Depends on: T146, T157, T168
Done when: Vitest tests pass for the three meanings, the failure shown after a reload of `#/result/<id>`, and CA-90 with no request sent; `npx tsc -b` passes.

### T175: Mana value computed by the application
The card services compute the mana value from the mana cost for generated,
revised, adjusted and edited cards; the mana cost validator no longer has a
cause for a stated value that differs. Replaces the stated-value check of T28.
Covers: RN-17, CA-02
Agent: backend-dev
Depends on: T255
Done when: tests pass for the computed value of the costs of CA-66, for a draft saved with the computed value, and for no cause about a stated value.

### T176: Prompts: shared prefix, lighter candidates, no mana value
One system prompt for the draft and the revision, with the revision's
instructions after the causes; candidates sent with a short alias, without
reminder text and with a one-word status, the alias mapped back by the
pipeline; no mana value and no comparable name in the output schema (plan
section 9.2).
Covers: RN-12, RN-15, RN-17, CA-02, CA-56
Agent: llm-engineer
Depends on: T175, T141
Done when: tests with the fake adapter pass for the alias mapping (including an alias the search did not return), for a revision whose messages start with the draft's messages, and for schemas with no mana value; the search evaluation script still runs.

### T177: Provider calls: effort per step, timeouts and usage details
The text protocol takes an effort hint, low for the design intent and the
revision; a read timeout is not retried; `Usage` carries the seconds of the
call and, when reported, cached and reasoning tokens, which go to the
application log; an output token limit per step (plan section 9.2).
Covers: RN-09, RN-10
Agent: llm-engineer
Depends on: T255
Done when: tests pass for the hint reaching the OpenAI request only for a model that accepts it, for one attempt after a read timeout and two after a refused connection, and for the seconds on a successful and on a failed call.

### T178: Seconds of each call in the usage
The usage record stores the seconds of its call and the usage endpoint
returns them. Each attempt sent to a provider is one record, including a
repeated attempt and an attempt that fails with no usage reported (zero
tokens).
Covers: RN-09, CA-134
Agent: backend-dev
Depends on: T177
Done when: tests pass for the seconds of a draft, of a revision and of a failed call, for a record with zero tokens after a read timeout, for two records after a refused connection and its repeat, and the contract sample of the usage endpoint has the field.

### T179: Result screen: seconds of each call
The usage on the Result screen shows the seconds of each call with one
decimal.
Covers: RN-09, CA-134
Agent: frontend-dev
Depends on: T178, T146
Done when: the screen test passes with the contract sample.

### T147: Milestone 3b end-to-end flow test
Extend the end-to-end suite with a generation at each effort, a high-effort
card with design notes, a card named after an existing card, the rarity of
each power level, and a planeswalker with its loyalty; the earlier flows stay
unchanged.
Covers: RN-51, RN-53, RN-55, RN-57, CA-83, CA-87, CA-91, CA-94
Agent: qa
Depends on: T141, T145, T161, T162
Done when: the end-to-end suite passes with the flows of earlier milestones unchanged.

### T148: Milestone 3b review
Run every test suite, check the coverage of this milestone's RN and CA parts,
run the demo from the zip with a real key (compare the tokens per effort),
record the findings, and check the Milestone 4 tasks against the spec.
Covers: none (review)
Agent: maintainer
Depends on: T140–T143, T145–T147, T156–T158, T161, T162, T175, T176, T177, T178, T179
Done when: every suite passes, the demo works, the token counts per effort are recorded, the findings are recorded, and the blocking items of Milestone 4 are listed.

## Milestone 4 — Text providers

Goal: the same request yields the same kind of card with OpenAI, Anthropic and
Google, and the Status screen tests the text key.
Demo: with each text provider and a real key, run the connection test on the
Status screen, then send a request and read the Result screen.
Later: the image key in the connection test (M7).

### T41: Anthropic text adapter
The same contract as T40 with the additions of T177, for Anthropic, registered
in the factory (T36): the effort hint mapped to the provider's parameter or
omitted, the output token limit, the seconds and usage of every attempt, a read
timeout not retried, and the cache breakpoints of plan section 9.2.
Covers: RN-07, RN-08, RN-10, CA-06, CA-25, CA-76
Agent: llm-engineer
Depends on: T94
Done when: the T40 test set passes against the Anthropic adapter with its own recorded fictional responses, and the factory returns it for `anthropic`.

### T42: Google text adapter
The same contract as T40 with the additions of T177, for Google, registered in
the factory (T36). The key travels in the
`x-goog-api-key` header, never in the URL.
Covers: RN-07, RN-08, RN-10, CA-06, CA-25, CA-76
Agent: llm-engineer
Depends on: T94
Done when: the T40 test set passes against the Google adapter with its own recorded fictional responses, and the factory returns it for `google`.

### T118: Same card across text providers
An end-to-end test over the Milestone 3 flow, parametrized by provider: the same
scripted card, shaped as each provider's recorded fictional response and passed
through its real adapter with a fake transport, yields the same saved card and
the same validation result. It also checks that only `providers.factory` maps the provider value to an
adapter (`core.config` validates it and the status reports it as text).
Covers: RN-07, CA-14
Agent: qa
Depends on: T41, T42
Done when: the test passes for OpenAI, Anthropic and Google.

### T45: Connection test endpoint (text key)
`POST /api/status/connection-test` tries the text key and reports the result,
naming the setting to fix when it fails. Trying the image key is added by T91.
The test is a minimal completion with the configured model, so a rejected key,
an unknown model and the usage limit are all reported (RN-08); its call is
recorded as usage not linked to a card (RN-09).
Covers: RN-08, CA-25
Agent: backend-dev
Depends on: T94
Done when: tests with the fake adapter pass for a working text key and for a rejected text key with the setting named.

### T92: Status screen: connection test
Add the connection test button to the Status screen, with the result of the
text key and the setting to fix when it fails.
Built directly in the visual identity of Milestone 3d (`frontend/DESIGN.md`), with the contract samples as its types.
Covers: RN-08, RN-49, CA-25
Agent: frontend-dev
Depends on: T45
Done when: Vitest tests pass for a working key, a rejected key with the setting named, and the button operable with the keyboard.

### T93: Manual checks: real-key generation
Append to `specs/manual-checks.md` one end-to-end generation with a real key for
each text provider (OpenAI, Anthropic, Google), run from the zip, with the
connection test first and the expected result, and the CA-47 steps for closing
the last tab during a database build and during a generation.
Covers: RN-07, RN-41, CA-47
Agent: docs-writer
Depends on: T65, T67
Done when: each provider has steps and an expected result.

### T159: Keys with whitespace or # are settings to fix
Found in T94: a key with a comment written after it on the same line reached
the provider and was refused as invalid. In the configuration file only a line
starting with # is a comment; a text or image key that still contains a
whitespace character or # after spaces and quotes are removed is a setting to
fix, never shown; an ignored image key is not checked.
Covers: RN-08, CA-89
Agent: backend-dev
Depends on: T45
Done when: tests pass for CA-89 (text key: Status, generation and connection test call no provider; image key: art unavailable, text keeps working), a key in quotes with surrounding spaces accepted, and an ignored image key with # not reported.

### T184: Fast text model setting
The configuration loader reads the optional fast text model, with the checks
of a model (RN-08); the status endpoint reports whether it is set; the
configuration template documents it.
Covers: RN-05, RN-08
Agent: backend-dev
Depends on: T94
Done when: tests pass for an empty value (no setting to fix), a value that looks like a key (setting to fix, never shown) and a valid value.

### T185: Fast text model in the pipeline
The factory returns the adapter for a step; the design intent step uses the
fast text model when set. Quick adjustments use it when T52 adds them.
Covers: RN-05, CA-133
Agent: llm-engineer
Depends on: T184
Done when: tests with the fake adapter pass for the model of each call with and without a fast text model.

### T119: Milestone 4 review
Run every test suite and confirm that the sweep of T61 covers the connection
test endpoint. Check the coverage of the RN and CA parts of this milestone. Run
the demo from the zip with each text provider and a real key (T93). Confirm that
call sites never branch on the provider. Record the findings, and check the
Milestone 5 tasks against the spec.
Covers: none (review)
Agent: maintainer
Depends on: T41, T42, T45, T92, T93, T118, T159, T184, T185
Done when: every suite passes, a card was generated with each text provider, the findings are recorded, and the blocking items of Milestone 5 are listed.

## Milestone 5 — Rules validation

Goal: generated cards go through every English validator: type line, keywords
and text limits, using terms built from the Comprehensive Rules, and the draft
call receives the rules sections of the keywords it uses.
Demo: generate cards that use keywords, ability words and subtypes; see an
invented keyword or a wrong subtype rejected with its cause, and see the
revision fix it when it can.
Later: Portuguese terms and language-aware validation (M9).

### T18: Comprehensive Rules import and English terms
Add `RuleSection`, `Term` and the FTS5 table `rules_fts` (migration with fixed
SQL), and add the Comprehensive Rules source to the registry with a raised
`CATALOG_VERSION` (T21). Find the rules
text link on the official rules page, store the sections in `RuleSection`, and
derive the English `Term` rows for card types, supertypes, subtypes, keyword
abilities, keyword actions and ability words (sections 205, 701, 702 and the
ability word list in 207.2c). In a pass over the stored oracle text, derive the
English `number_word` terms: the words that existing cards follow with a
number, outside reminder text.
Terms come only from the Comprehensive Rules, so un-set and digital-only terms
are absent. Each subtype is stored with every card type it belongs to (creature
types belong to Creature and Kindred; spell types to Instant and Sorcery), and
card types and supertypes are marked with the fixed Commander list in plan
section 4.
Covers: RN-01, RN-18, RN-19, CA-65
Agent: backend-dev
Depends on: T102
Done when: tests with a fictional rules page and a fictional rules text extract the link, the sections, the expected terms, the card types of each subtype (including a creature type under Kindred and a spell type under both Instant and Sorcery) and the types and supertypes not allowed in a Commander deck, the expected English number words, and the build stores them in the same transaction as the cards.

### T24: Rules search and English lexicon selector
Implement `search_rules(keywords)` over `rules_fts`, plus the sections of the
keywords a draft uses. Implement `get_lexicon("en")`: the English terms, the
parent card types of each subtype, the card types allowed in Commander, the
ability words, and the words that existing cards follow with a number. The
Portuguese lexicon is added by T107.
Covers: RN-12, RN-18, RN-19
Agent: backend-dev
Depends on: T18
Done when: tests with fictional rules and terms pass for both selectors.

### T30: Type line validator
Check every card type, supertype and subtype against the lexicon: card types
limited to those a Commander deck can contain, and each subtype belonging to
one of the card's types.
Covers: RN-18, CA-03, CA-65
Agent: backend-dev
Depends on: T24
Done when: tests pass for valid English type lines (including a legendary creature, a basic land and a land with no subtype), an unknown subtype (CA-03), a Scheme type and "Instant — Elf" (CA-65). Portuguese type lines are tested in T33.

### T31: Keyword validator
Check the keywords of the rules text against the lexicon, ignoring reminder
text (RN-19): keyword abilities at the start of a line, alone or in a
comma-separated list, with their parameter; a word followed by a number in the
middle of a sentence, accepted when it is a keyword action or a word that
existing cards use the same way; ability words before a dash, accepted when
they exist or appear in the idea of the request or were written in a manual
edit.
Covers: RN-19, CA-04, CA-63, CA-64, CA-65
Agent: backend-dev
Depends on: T24
Done when: tests pass for CA-04 (alone and in a list; "Protection from red" and "Equip—Pay 3 life" accepted), CA-63 ("then glorp 2" rejected; "deals 3 damage" and "scry 2" accepted), CA-64 (an invented ability word rejected, and accepted when it appears in the idea or a manual edit) and CA-65 (an un-set keyword rejected).

### T32: Text limits validator
Check the number of abilities and the text length against named parameters.
TODO: decide the RN-20 limits (number of abilities and text length) before this task.
Covers: RN-20, CA-28
Agent: backend-dev
Depends on: T28
Done when: tests pass, rejecting a text over each limit and naming the exceeded limit, with the values decided in RN-20.

### T95: Rules sections and every validator in generation
The draft and revision calls receive the rules sections from `search_rules`
(plan section 9.1, step 5), and the pipeline validates with every validator and
the English lexicon.
Covers: RN-12, RN-14, RN-15, RN-19
Agent: llm-engineer
Depends on: T24, T30, T31, T32
Done when: tests with the fake adapter pass for the rules sections sent with the draft, a draft rejected by the keyword validator and fixed by the revision, and a draft rejected by the type line validator twice and saved as rejected.

### T134: Download files cleaned after a build
After a successful build, delete every downloaded file of each source in the
downloads folder, whatever its format, including partial files and files of an
older listing layout. After a disk-full failure, discard the partial download
too, so the space is freed. Found in the Milestone 2 review.
Covers: RN-03, RN-28
Agent: backend-dev
Depends on: T21
Done when: tests pass for leftover files of the older layout removed after a build, and no partial file kept after a disk-full failure.

### T135: Progress during downloads
Report download progress by bytes received against the expected size, so the
Setup progress moves during each download. Found in the Milestone 2 review;
needed before the larger sources of Milestones 8 and 9.
Covers: RN-28, CA-18
Agent: backend-dev
Depends on: T21
Done when: tests pass for progress values that grow during a download with a fake transport, staying between 0 and 1 and never decreasing.

### T136: Source listing cache that expires
The cached source listing of the Setup screen expires after a named number of
minutes (10) and is cleared after a failed build, so sizes and the free space
check follow the current listing. Found in the Milestone 2 review.
Covers: RN-28, CA-60
Agent: backend-dev
Depends on: T22
Done when: tests with a fake clock pass for a cached listing reused within the period, read again after it, and read again after a failed build.

### T149: Advanced options in the request
The request takes the optional advanced options of RN-54 (card types,
supertypes and subtypes from the imported terms, mana value, power and
toughness, starting loyalty; rarity is not an option), refuses values outside their sets and
combinations RN-54 refuses, naming the field, before any provider call, and
stores them with the card's request.
Covers: RN-11, RN-54, CA-84
Agent: backend-dev
Depends on: T24, T140
Done when: tests pass for each refused value and combination of CA-84 with no provider call, and the options stored with the card.

### T150: Advanced options check
A draft and its revision match every chosen option (RN-57): the chosen types
and supertypes are the card's only ones, the chosen subtypes are among its
subtypes, and the chosen numbers are the card's. Manual edits,
quick adjustments and restores are not checked against them.
Covers: RN-57, CA-84
Agent: backend-dev
Depends on: T149, T30
Done when: tests pass for CA-84 (the 2/2 rejected, the 2/3 Elf Warrior accepted) and for an edit that changes a chosen value staying approved.

### T151: Advanced options in the prompts
The design and draft calls receive the chosen options as fixed parts of the
card, and the revision keeps them.
Covers: RN-54, RN-57
Agent: llm-engineer
Depends on: T149, T150, T95
Done when: tests with the fake adapter pass for the options in the prompts and a revision fixing a draft that broke an option.

### T152: Request screen: advanced options
The advanced options are hidden until the person asks for them; each is
optional, offers only valid values (types and subtypes from the imported
terms), and the screen names a refused field.
Built directly in the visual identity of Milestone 3d (`frontend/DESIGN.md`), with the contract samples as its types.
Covers: RN-49, RN-54, CA-84
Agent: frontend-dev
Depends on: T149, T168
Done when: Vitest tests pass for the hidden options, each value set, a refused combination named on the screen, and a request sent with no option chosen.

### T155: Comparables search without a scan of the whole catalog
Found in T94: when a request yields few usable keywords, the color identity and
role filters of `search_cards` run in Python over every legal or banned card of
the catalog, on each generation. Move these filters into the database query so
the result and its order stay the same while only the candidates are loaded.
Covers: RN-04, RN-12
Agent: backend-dev
Depends on: T94
Done when: the existing tests of T23 pass unchanged, and a test with a request with no usable keyword checks the same results and order as before with the filters applied in the query.

### T120: Milestone 5 end-to-end flow test
Extend the end-to-end suite with the demo path of this milestone: a build
that includes the fictional rules text, then a generation whose draft uses an
invented keyword and is fixed by the revision, and one whose type line is
rejected twice and saved as rejected with the cause.
Covers: RN-15, RN-18, RN-19, CA-03, CA-04
Agent: qa
Depends on: T95, T117
Done when: the end-to-end suite passes with the flows of earlier milestones unchanged.

### T96: Milestone 5 review
Run every test suite. Check the coverage of the RN and CA parts of this
milestone. Confirm that validators import no Django models and make no network
or provider call. Run the demo from the zip with a rebuilt database and a real
key. Record the findings, and check the Milestone 6 tasks against the spec.
Covers: none (review)
Agent: maintainer
Depends on: T18, T24, T30, T31, T32, T95, T120, T149–T152, T155
Done when: every suite passes, the demo works, the findings are recorded, and the blocking items of Milestone 6 are listed.

## Milestone 6 — Library and versions

Goal: saved cards are listed, favorited and deleted; a person edits a card with
immediate revalidation, applies quick adjustments, and restores earlier
versions.
Demo: after a restart, find a card in the library, favorite it, edit its cost
to a malformed value and see it rejected without a provider call, fix it, apply
"cheaper", restore the first version, and delete another card.
Later: art in versions and the library (M7).

### T188: Owner of saved data
Every saved model gets a required owner (plan section 16.2): the single local
user is created by the upgrade service, every request acts as it, and the
card and usage services and selectors take the owner. No account screen or
sign-in is added.
Covers: RN-26, RN-63, CA-105
Agent: backend-dev
Depends on: T119
Done when: tests pass for cards and usage saved and listed under the local user, for a selector that returns nothing for another owner, and for an upgraded data folder whose earlier cards belong to the local user.

### T54: Library API
`GET /api/cards?favorite=`, favorite through `PATCH` (no new version, RN-25), and `DELETE`, which removes
the card and its versions. Removing image files on delete is added by T50.
Covers: RN-25, RN-26, CA-31
Agent: backend-dev
Depends on: T119
Done when: tests pass for CA-31: listed after a new test client session, listed among the favorites with no new version, and gone after deletion.

### T55: Edit with revalidation
`PATCH /api/cards/{id}` with card fields calls `edit_fields()`. Only name, mana
cost, type line, rules text, power and toughness are editable; the mana value
is recomputed from the cost. Each saved edit creates one new version,
revalidated with no provider call; the power indicator is kept and marked as
possibly outdated.
Covers: RN-23, RN-25, CA-12, CA-55
Agent: backend-dev
Depends on: T54
Done when: tests pass for CA-12 (a malformed cost rejected; a valid cost edit recomputes the mana value and creates one version), a refused edit of a non-editable field, and the outdated mark set with no provider call (CA-55).

### T56: Versions and restore API
`GET /api/cards/{id}/versions` and `POST .../versions/{n}/restore`. A restore
creates a new version with the fields, the power indicator with its
justification and the possibly-outdated mark of version n, revalidated.
Restoring art is added by T50.
Covers: RN-25, CA-13
Agent: backend-dev
Depends on: T54
Done when: tests pass for CA-13, including the power indicator and its mark.

### T52: Quick adjustment service
`quick_adjust(card, kind)` (stronger, weaker, cheaper, more expensive, simplify
text), with its prompts and schema, is a text generation with no automatic
revision. It validates the result, reassesses the power indicator, clears the
outdated mark and records usage. On failure the current version is unchanged.
An edit may be saved while an adjustment runs on the same card; the change
saved second is refused with `card_changed` (RN-25), through
`save_version(..., based_on=n)` refusing when the current version is no longer
n (plan section 6).
Covers: RN-09, RN-23, RN-24, CA-30, CA-55
Agent: llm-engineer
Depends on: T54
Done when: tests pass for CA-30 (both cases) and the outdated mark removed (CA-55).

### T57: Quick adjustment endpoint
`POST /api/cards/{id}/adjustments` starts `quick_adjust` as a job through
`core.jobs.submit`, so it holds the watchdog (CA-70).
Covers: RN-24, CA-30
Agent: backend-dev
Depends on: T52
Done when: endpoint tests with the fake adapter pass for success and for failure (current version unchanged, cause in the job error).

### T69: Adjustments and versions screen
Edit fields with the revalidation result shown right away, the
possibly-outdated mark of the power indicator on the Result screen, the quick
adjustments, and the version list with restore. New or uploaded art is added by
T100.
Built directly in the visual identity of Milestone 3d (`frontend/DESIGN.md`), with the contract samples as its types.
Covers: RN-23, RN-24, RN-25, RN-49, CA-12, CA-13, CA-30, CA-55
Agent: frontend-dev
Depends on: T55, T56, T57
Done when: Vitest tests pass for an edit that ends rejected (CA-12), the outdated mark after an edit (CA-55), a restore that appears as a new version (CA-13) and a failed adjustment with its cause (CA-30).

### T70: Library screen
Saved cards, a favorites filter, and deletion with confirmation. Image
thumbnails are added by T100.
Built directly in the visual identity of Milestone 3d (`frontend/DESIGN.md`), with the contract samples as its types.
Covers: RN-26, RN-49, CA-31
Agent: frontend-dev
Depends on: T54
Done when: Vitest tests pass for the list, the favorites filter and the removal after deletion.

### T121: Milestone 6 end-to-end flow test
Extend the end-to-end suite with the demo path of this milestone: a generated
card listed in the library, favorited with no new version, edited to a
malformed cost and rejected with no provider call, fixed, adjusted, an earlier
version restored, and another card deleted. Then a raised catalog version
makes the reference database not ready, Setup asks for the rebuild, and after
it every saved card, version and image is listed (CA-81).
Covers: RN-23, RN-24, RN-25, RN-26, RN-42, CA-12, CA-13, CA-30, CA-31, CA-81
Agent: qa
Depends on: T55, T56, T57, T117
Done when: the end-to-end suite passes with the flows of earlier milestones unchanged.

### T97: Milestone 6 review
Run every test suite. Check the coverage of the RN and CA parts of this
milestone. Run the demo from the zip, including a start of this milestone's zip with the
data folder of the previous milestone's zip, to exercise the upgrade service
(RN-42) on real data. Record the findings, and check
the Milestone 7 tasks against the spec.
Covers: none (review)
Agent: maintainer
Depends on: T52, T54, T55, T56, T57, T69, T70, T121, T188
Done when: every suite passes, the demo works, the upgrade keeps every card and version, the findings are recorded, and the blocking items of Milestone 7 are listed.

## Milestone 7 — Art

Goal: a person asks for art in the request or later, generated by an
image-capable provider or uploaded, and sees the card image beside the card
text; art availability, billing notice and image usage are shown.
Demo: with OpenAI and with Google as image provider and a real key, request a
card with art and see one version with text and art; generate new art for an
existing card, upload an image, open it at full resolution, restore the earlier
art; with Anthropic and no image provider, see art unavailable with the reason.
Later: the base card template (M8).

### T90: Art availability in the factory and in status
Add the image adapter protocol (`generate_image`, `capabilities`) and the
scriptable fake image adapter (plan section 9.2). Extend `providers.factory`
with `image_adapter()` and `art_availability()`
(reason and setting that enables art, and whether the image model accepts
images as input, from a list of model names kept per provider; an unknown name
does not); it is the only module that branches on `IMAGE_PROVIDER`.
Extend `GET /api/status` with art availability and its reason.
Decided: an invalid `IMAGE_PROVIDER` is stored as empty, while the image key and model set with it stay in the configuration; art availability reads the settings to fix, so an invalid image provider makes art unavailable and never falls back to the text provider with the image key (RN-08, Milestone 0 review).
Covers: RN-05, RN-07, RN-08, CA-32, CA-33, CA-67, CA-68, CA-74
Agent: llm-engineer
Depends on: T97
Done when: tests pass for Anthropic with no image provider (art unavailable, setting named), Anthropic with an image provider (image adapter returned), invalid image settings (text still available; with OpenAI or Google as text provider and an invalid image provider, art unavailable and the image provider named), the same provider with an empty image key using the text key (CA-67), and an image provider with no image model (art unavailable, image model named, CA-68).

### T43: OpenAI image adapter
Image generation without a template, adding multipart support to the shared
transport (T39). It requests the portrait size closest to
the card proportions, at least 745 × 1040 when the model allows it.
Content-policy refusals map to the error set. Requests that carry input
images (a reference image, or uploaded art to frame) are sent to models that
accept them, and the adapter says whether its model does (read by T90).
Template requests are added by T104.
Covers: RN-31, RN-32, RN-43, RN-44, CA-50, CA-135, CA-136
Agent: llm-engineer
Depends on: T97
Done when: tests pass for the size choice, a refusal and a model name the provider does not know.

### T44: Google image adapter
Image generation for Google image models, without a template. Size choice,
error mapping and input images are the same as in T43. Template requests are
added by T104.
Covers: RN-31, RN-32, RN-43, RN-44, CA-50, CA-135, CA-136
Agent: llm-engineer
Depends on: T97
Done when: the T43 test set passes against the Google adapter.

### T91: Connection test: image key
Extend `POST /api/status/connection-test` to try the image key when art is
available, reported separately from the text key, naming the setting to fix.
Covers: RN-08, CA-34
Agent: backend-dev
Depends on: T90, T43, T44
Done when: tests with the fake adapter pass for a valid text key with an invalid image key (the image key setting is named, text is reported working) and for no provider call at startup (CA-34).

### T50: Image storage service
Add `CardImage`, the image reference of `CardVersion`, and the image fields of
`UsageRecord` (number of images, image size), with `GET /api/usage` keeping
text and art separate. `attach_image()` stores image bytes under
`data/images/cards/{card_id}/`. Art from the request is attached to the card's
first version by the same generation job; later art creates a new version that
keeps the text fields. Editing, quick adjustments and restoring keep or bring
back the art of the version (RN-34). A failure leaves no file. Deleting a card
removes the image files of every version.
An image chosen in the request (uploaded art or reference image) is stored
when chosen through `POST /api/uploads` and attached by the generation job;
unused uploads are deleted at the next start; a reference image is kept with
the card for retries; retrying failed request art completes version 1 while
it is current and has no art (RN-32, RN-43, plan section 6).
Covers: RN-09, RN-25, RN-32, RN-33, RN-34, RN-43, CA-31, CA-35, CA-39, CA-69, CA-137, CA-138
Agent: backend-dev
Depends on: T97
Done when: tests in a temporary data folder pass for the stored file, art attached to the first version (CA-69), a new version for later art, art kept on edit and adjustment and restored with its version (CA-39), cleanup after a failed write, deletion of every image (CA-31), and image usage kept separate from text usage (CA-35).

### T115: Generation request: art option
Extend the request serializer of `POST /api/generations` with the art option
(art requested with an optional description, or an uploaded image), checked
against art availability before any provider call, following the decision
recorded in T50: `POST /api/uploads` stores a chosen image and
the request refers to it by id (uploaded art, or a reference image with
generated art, refused with the reason when the image model does not accept
images). The art description is limited to 500 characters (CA-80).
Covers: RN-07, RN-11, RN-31, RN-43, CA-80, CA-135, CA-137
Agent: backend-dev
Depends on: T50, T90
Done when: tests pass for art requested while unavailable (refused with the reason and the setting, no image request, CA-32), art requested while available, a reference image refused when the image model does not accept images, a request naming an upload that is gone refused naming the field, and an uploaded image attached by the job (CA-137).

### T51: Art pipeline
`generate_art(card, description)` runs after the card is saved, for approved and
rejected cards alike. It builds the prompt from the card fields, the color
identity, the design intent, the optional art description and the artist credit
"Card Factory". The base card template is added by T104. It records usage (a
refused call with zero images), and on failure keeps the card unchanged with
the cause. A generation job with art requested chains this step and attaches
the art to the first version.
With art requested, the draft and the revision also return an art direction
(RN-31), sent to the image model with the card, the design intent, the art
description unchanged, the artist credit and the reference image when given
(CA-36, CA-135). An uploaded image is framed by an image model that accepts
images (CA-136), or used as is.
Covers: RN-09, RN-31, RN-32, RN-43, RN-44, RN-48, CA-33, CA-35, CA-36, CA-37, CA-58, CA-69, CA-135, CA-136
Agent: llm-engineer
Depends on: T43, T44, T50, T90, T115
Done when: tests with the fake adapter pass for CA-36 (no image request and no art direction without art; card fields, color identity, design intent, art direction, art description and artist credit sent), CA-135 (reference image sent, or unavailable), CA-136 (uploaded image framed), CA-37, image usage recorded including a refusal with zero images (CA-35), the artist credit requested (CA-58), and a request with art that ends with one version holding text and art (CA-69).

### T58: Art generation endpoint and image serving
`POST /api/cards/{id}/art` starts art generation as a job through
`core.jobs.submit` (CA-70) when art is available, or refuses with the reason and the setting. `GET /api/images/{id}`
returns the stored file unchanged, with its content type.
Covers: RN-07, RN-31, RN-32, RN-33, RN-44, CA-32, CA-37, CA-38, CA-50, CA-138
Agent: backend-dev
Depends on: T51
Done when: tests pass for an unavailable art option with no image request (CA-32), retrying art alone (CA-37), and byte-identical image serving (CA-50).

### T59: Image upload
`POST /api/cards/{id}/art/upload` accepts PNG, JPEG and WebP up to 10 MB,
checked by content. It reads the dimensions from the file headers with the
standard library, adds the low print-quality notice below 745 × 1040, and makes
no provider call and no usage record.
An image chosen in the request does not use this endpoint: it goes through
`POST /api/uploads` (T50, T115). With framing on and an image model that
accepts images, the upload starts an art job that frames it (T51) and answers
202; otherwise it is saved as is (201) with no provider call and no usage. A
failed framing keeps the image as is with the cause; `POST
/api/cards/{id}/art/frame` retries it.
Covers: RN-35, RN-43, RN-44, RN-50, RN-55, CA-49, CA-50, CA-136, CA-138
Agent: backend-dev
Depends on: T50, T51
Done when: tests pass for CA-49 (PNG accepted as a new version; a renamed text file and an oversized file refused with the reason) and for a 400 × 560 image accepted with the notice (CA-50).

### T101: Status screen: art availability
Extend the Status screen with art availability and its reason, and the image
key result of the connection test.
Built directly in the visual identity of Milestone 3d (`frontend/DESIGN.md`), with the contract samples as its types.
Covers: RN-07, RN-08, RN-49, CA-32, CA-34, CA-74
Agent: frontend-dev
Depends on: T90, T91
Done when: Vitest tests pass for unavailable art with its reason (CA-32), an invalid image key named by the connection test (CA-34), and the image cases of CA-74.

### T98: Request screen: art option
Optional art in the request: generated (with a description given as
additional instructions, an optional reference image and the billing notice)
or uploaded (with a frame switch, on by default, and a line saying whether a
frame will be drawn), shown as unavailable with the reason when art is not
available; the reference image and framing are unavailable with the reason
when the image model does not accept images. An image chosen in the request is checked when chosen (PNG, JPEG or
WebP by content, up to 10 MB); when no card is saved, it is not kept and the
person is told (RN-43).
An image chosen in the request (uploaded art or reference image) is sent to
`POST /api/uploads` when chosen, and the request carries its id (T50).
Built directly in the visual identity of Milestone 3d (`frontend/DESIGN.md`), with the contract samples as its types.
Covers: RN-07, RN-35, RN-43, RN-49, CA-32, CA-40, CA-61
Agent: frontend-dev
Depends on: T115
Done when: Vitest tests pass for the billing notice before sending (CA-40), unavailable art (CA-32), a renamed text file refused when chosen, and a failed generation with an uploaded image that is not kept, with a notice (CA-61).

### T99: Result screen: card image
The card image fitted into a card-shaped area (whole image, proportions kept,
loaded only from the local application) beside the card text, or the text
alone.
Built directly in the visual identity of Milestone 3d (`frontend/DESIGN.md`), with the contract samples as its types.
Covers: RN-33, RN-44, RN-49, CA-38, CA-50
Agent: frontend-dev
Depends on: T58
Done when: Vitest tests pass for a card with and without an image, the fitted display, and image sources limited to local paths (CA-38).

### T68: Result screen: art actions, notices and usage
Generate (with an optional reference image), retry, upload (with the frame
switch) or retry framing (with the billing notice); open the image at full
resolution; the outdated-text notice after an edit or adjustment; the
print-quality notice for a small uploaded image; the notice that no frame was
added; usage with text and art
shown separately; and an art refusal shown as a refusal, with the options to
edit the art description or upload an image (RN-56).
Built directly in the visual identity of Milestone 3d (`frontend/DESIGN.md`), with the contract samples as its types.
Covers: RN-09, RN-23, RN-32, RN-34, RN-35, RN-43, RN-44, RN-49, RN-56, CA-35, CA-37, CA-39, CA-40, CA-50, CA-88
Agent: frontend-dev
Depends on: T58, T59, T99
Done when: Vitest tests pass for the art failure cause with retry, the outdated-text notice, the print-quality notice, the separate usage lists and the full-resolution link.

### T100: Versions and library: art
The versions screen offers new or uploaded art and shows the art of each
version; the library shows an image thumbnail when present.
Built directly in the visual identity of Milestone 3d (`frontend/DESIGN.md`), with the contract samples as its types.
Covers: RN-26, RN-33, RN-34, RN-43, RN-49, CA-39, CA-49
Agent: frontend-dev
Depends on: T68
Done when: Vitest tests pass for a refused upload with its reason (CA-49), a restore that brings back the earlier art (CA-39) and the library thumbnail.

### T113: Manual checks: art with real keys
Append to `specs/manual-checks.md` art generation with a real key for OpenAI and
for Google as image provider, without a base card, run from the zip, with the
expected result.
Covers: RN-31
Agent: docs-writer
Depends on: T98, T99, T68
Done when: each image provider has steps and an expected result.

### T122: Milestone 7 end-to-end flow test
Extend the end-to-end suite with the demo path of this milestone: a request
with art that ends with one version holding text and art, the image served
unchanged, new art and an upload that add versions, a restore that brings the
earlier art back, a refused art call, and art unavailable with no image
provider.
Covers: RN-31, RN-32, RN-33, RN-34, RN-43, CA-32, CA-37, CA-39, CA-49, CA-69
Agent: qa
Depends on: T58, T59, T115
Done when: the end-to-end suite passes with the flows of earlier milestones unchanged.

### T102: Milestone 7 review
Run every test suite and confirm that the sweep of T61 covers the new
endpoints. Check the coverage of the RN and CA parts of this milestone. Run the
demo and the checks of T113 from the zip. Record the findings, and check the
Milestone 8 tasks against the spec.
Covers: none (review)
Agent: maintainer
Depends on: T43, T44, T50, T51, T58, T59, T68, T90, T91, T98–T101, T113, T115, T122
Done when: every suite passes, art was generated with each image provider, the findings are recorded, and the blocking items of Milestone 8 are listed.

## Milestone 8 — Base card

Goal: a person picks an existing card as a base: its name and rules text guide
the new card's design, and the image of the chosen printing is the template of
the generated card image. A person can also make a custom art version of an
existing card, and every generated image shows the Card Factory set symbol.
Demo: search a base card by part of its name, pick a printing and a face of a
two-faced card, generate a card with art, and see the rationale state what was
taken from the base card and the image follow its frame; with no network, see
the cause and the card still generated without the template; make a custom art
version of a card with one face, once with the printing's frame and once with
"full art" in the art description, and see the Card Factory set symbol in the
rarity's color on each image.
Later: none.

### T17: Printings import
Add `Printing`, and the Default Cards source to the registry with a raised
`CATALOG_VERSION` (T21). Import the
printings: set, collector number, frame, border, frame effects, release date
and the image URL of each face.
Covers: RN-36, RN-38
Agent: backend-dev
Depends on: T96
Done when: an import test with a fictional bulk file stores the printings, including a two-faced card with one image URL per face, and the build imports them in the same transaction as the cards.

### T25: Base card search selectors
Implement `find_base_cards(name)`, a case-insensitive search by part of the
name over every card (banned cards included), with `icontains` and not FTS, and `list_printings(oracle_id)`, which returns
the printings with their faces.
Covers: RN-36, CA-41
Agent: backend-dev
Depends on: T17
Done when: tests pass for a partial name that matches a banned card, and for a two-faced card that lists both faces.

### T60: Base card endpoints, base image cache and request field
`GET /api/catalog/cards?q=`, `GET /api/catalog/cards/{oracle_id}/printings` and
`POST /api/catalog/printings/{scryfall_id}/image`. Choosing a printing fetches
its image once through `fetch_base_image()` into `data/images/base/`
(`BaseCardImage`). A download failure is reported with its cause, and the base
card stays usable as a design example. The request serializer accepts the base
card (printing and face), and `CardVersion` stores its snapshot.
Covers: RN-29, RN-36, RN-39, CA-19, CA-41, CA-44
Agent: backend-dev
Depends on: T25
Done when: tests pass for the search with no network (CA-41), a download failure with the cause reported (CA-44), a second choice with no download, and the snapshot saved with the version.

### T103: Base card in the generation prompts
The design intent, search plan and draft calls receive the base card's name and
rules text; the search covers cards related to the base card; the rationale
states what was taken from it. The color identity still comes from the request.
TODO: restrict the "never as models" wording of RN-04 to comparables, since a banned card can be a base card (RN-36, RN-37) (T102).
Covers: RN-12, RN-37, CA-42
Agent: llm-engineer
Depends on: T60
Done when: tests with the fake adapter pass for CA-42 (a blue base card and a green request: green identity, base name and rules text sent, rationale citing the base card).

### T104: Art template and fallback
The OpenAI image adapter adds image edit with a template, and the Google image
adapter adds the image models that accept an input image; each declares
`image_template` in its capabilities, and a model without template support
raises `TemplateUnsupported`. The art pipeline uses the cached base printing
image as template, and falls back
to no template when the image is missing, when the adapter's capabilities
exclude templates, or on `TemplateUnsupported`, returning a notice (plan
section 9.2).
TODO: answer the open question on whether the data source's terms allow its card images to be sent to an image model as a template; a no removes RN-38, RN-39, CA-43, CA-44 and CA-71 (T102).
Covers: RN-38, RN-39, CA-43, CA-44, CA-71
Agent: llm-engineer
Depends on: T60, T103
Done when: tests pass for the template request of each image adapter with recorded fictional responses, and, with the fake adapter, for CA-43, the template fallback from CA-44 and a model without template support (CA-71).

### T66: Base card picker
Search by part of the name, then choose the printing and, for cards with more
than one face, the face. A failed image download shows its cause.
Built directly in the visual identity of Milestone 3d (`frontend/DESIGN.md`), with the contract samples as its types.
Covers: RN-36, RN-39, RN-49, CA-41, CA-44
Agent: frontend-dev
Depends on: T60
Done when: Vitest tests pass for picking a face of a two-faced card and for the download failure message.

### T105: Result screen: base card and template notice
Show the base card of the version and the notice when art was generated without
the base card template.
Built directly in the visual identity of Milestone 3d (`frontend/DESIGN.md`), with the contract samples as its types.
Covers: RN-37, RN-38, RN-49, CA-71
Agent: frontend-dev
Depends on: T104
Done when: Vitest tests pass for the base card shown and the no-template notice (CA-71).

### T163: Custom art version request and card
The request takes a kind (new card or custom art version). A custom art
version request has only the base card printing and the art (generated with
an optional description, or uploaded); art is required, and a card with more
than one face is refused, each naming the field before any provider call.
The card copies name, mana cost, mana value, type line, Oracle text, power
and toughness and starting loyalty from the card and the rarity from the
printing, once, with no color indicator; it calls no text model and stores no
validation result. Edits and quick adjustments are refused for it; a restore
runs no validation. `GET /api/cards/{id}` and the library return the kind and
the base card (plan sections 4 and 6). The base card search can be limited to
cards with one face.
Covers: RN-11, RN-25, RN-51, RN-58, RN-59, RN-60, CA-13, CA-92
Agent: backend-dev
Depends on: T60
Done when: tests pass for CA-92 (copied fields, no text call, art usage only, no validation result, two-faced card refused, missing art refused, art failure leaving the card saved), an edit and a quick adjustment refused, a restore with no validation, and values outside the RN-54 sets kept as written; contract samples are regenerated.

### T164: Custom art version image
The art pipeline builds the image request of a custom art version from the
copied fields, the printing's image as the template, "Card Factory" as the
artist credit and the art description unchanged; a frame or layout change
asked in the description is passed on. Without the template (missing image,
no template support), it falls back as T104 does, with the notice.
Covers: RN-48, RN-55, RN-60, RN-61, CA-93
Agent: llm-engineer
Depends on: T104, T163
Done when: tests with the fake adapter pass for CA-93 (template, copied fields, credit and description sent; fallback with the notice) and the art step as the only reported step.

### T165: Card Factory set symbol in generated images
Every image request, new card or custom art version, sends the Card Factory
set symbol of the card's rarity (plan section 9.2) as an input image for the
set symbol area. An adapter whose capabilities exclude input images gets the
symbol described in text, and the result carries a notice. Uploaded images
are untouched.
Blocked until the maintainer adds the symbol files (spec, open questions).
Covers: RN-62, CA-94
Agent: llm-engineer
Depends on: T104, T162
Done when: tests with the fake adapter pass for CA-94 (the symbol of each rarity sent, the silver symbol for an uncommon custom art version, the text fallback with the notice), and an uploaded image sends nothing.

### T166: Screens: custom art versions
The Request screen offers a choice between a new card and a custom art
version; the latter asks only for the card (search among cards with one
face), the printing and the art (generated with description and billing
notice, or uploaded). The Result screen marks a custom art version with its
base card and rarity, shows no validation result, design sections or power
indicator, and offers no editing or quick adjustments; a new request from it
opens in custom art mode with the base card and printing filled in. The
Library marks custom art versions. The set symbol notice is shown when
present.
Built directly in the visual identity of Milestone 3d (`frontend/DESIGN.md`), with the contract samples as its types.
Covers: RN-49, RN-58, RN-59, RN-60, RN-62, CA-92, CA-94
Agent: frontend-dev
Depends on: T66, T105, T163, T164
Done when: Vitest tests pass for the mode choice with only its fields, art required, the Result and Library marks, no edit or adjustment actions, the new request in custom art mode, and the set symbol notice; `npx tsc -b` passes.

### T114: Manual checks: base card template
Append to `specs/manual-checks.md` art generation with a base card and a real
key for OpenAI and for Google, run from the zip, with the expected result;
also a custom art version with the printing's frame and with "full art" in
the art description, and the Card Factory set symbol in the rarity's color.
Covers: RN-38, RN-61, RN-62, CA-93
Agent: docs-writer
Depends on: T66, T105, T166
Done when: each image provider has steps and an expected result.

### T123: Milestone 8 end-to-end flow test
Extend the end-to-end suite with the demo path of this milestone: a base card
found by part of its name, a printing and a face chosen, its image fetched once
through the fake transport, and a generation with art that sends the base card
to the text model and the template to the image model; then the same with the
image fetch failing; then a custom art version of a card with one face whose
image request carries the template and the set symbol of the printing's
rarity.
Covers: RN-36, RN-37, RN-38, RN-39, RN-59, RN-60, RN-61, RN-62, CA-41, CA-42, CA-43, CA-44, CA-92, CA-93, CA-94
Agent: qa
Depends on: T60, T103, T104, T163, T164, T165
Done when: the end-to-end suite passes with the flows of earlier milestones unchanged.

### T106: Milestone 8 review
Run every test suite and confirm that the sweep of T61 covers the new endpoints
and the base image fetch. Check the coverage of the RN and CA parts of this
milestone. Run the demo and the checks of T114 from the zip with a rebuilt
database. Record the findings, and check the Milestone 9 tasks against the
spec.
Covers: none (review)
Agent: maintainer
Depends on: T17, T25, T60, T66, T103, T104, T105, T114, T123, T163–T166
Done when: every suite passes, the demo works, the findings are recorded, and the blocking items of Milestone 9 are listed.

## Milestone 9 — Portuguese cards

Goal: a person chooses Portuguese (Brazil) as the card language; the card text
is in Portuguese and goes through every validation with the official
Portuguese terms, and keyword checks skipped for unknown terms are named.
Demo: generate a Portuguese card with keywords and subtypes, see it validated,
and see a skipped keyword check named on the Result screen.
Later: none.

### T19: Portuguese terms
Add the All Cards source to the registry with a raised `CATALOG_VERSION`
(T21); phase 1 streams it and keeps only Portuguese printings. Derive Portuguese type words by aligning the printed type line with
the type line, and keyword names by majority from the printed text. Keywords
without a Portuguese term are recorded as missing. Also derive the Portuguese
ability words by majority from the printed text, and record the Portuguese words
that printed texts follow with a number (`number_word`, plan section 4).
Covers: RN-30
Agent: backend-dev
Depends on: T106
Done when: tests with fictional Portuguese printings produce the expected type and keyword terms, and the missing keywords are listed.

### T107: Portuguese lexicon selector
Extend `get_lexicon` with `"pt"`: the Portuguese terms, the missing Portuguese
keywords, and the Portuguese ability words and number words.
Covers: RN-18, RN-19, RN-30
Agent: backend-dev
Depends on: T19
Done when: tests with fictional terms pass, including a Portuguese keyword with no known term.

### T33: Language-aware validation and card language
The request serializer accepts the card language (English by default, or
Portuguese), and `Card` stores it. `validate()` runs every check for English
and Portuguese cards, with the lexicon of the card language. In a Portuguese
card, a keyword whose Portuguese term is not known to the database is accepted
when written with its official English name and listed as a skipped check; any
other unknown term is rejected.
Covers: RN-11, RN-18, RN-30, CA-54
Agent: backend-dev
Depends on: T107
Done when: tests pass for a Portuguese card with every check passing (including a Portuguese type line), for a keyword with no known Portuguese term written in English and listed as skipped (CA-54, second part), for an unknown term where a keyword goes rejected (CA-54, first part), and for English as the default language.

### T108: Card language in the prompts
The draft, revision and quick adjustment prompts write the card in the chosen
language, whatever the language of the request, and the pipeline validates with
the lexicon of that language.
Covers: RN-30, CA-21, CA-22
Agent: llm-engineer
Depends on: T33
Done when: tests with the fake adapter pass for CA-21 (no language chosen: English card text) and CA-22 (Portuguese chosen: Portuguese card text).

### T109: Card language on the Request and Result screens
The Request screen offers the card language (English by default, Portuguese as
the only other option); the Result screen shows the skipped checks. Interface
labels stay in English.
Built directly in the visual identity of Milestone 3d (`frontend/DESIGN.md`), with the contract samples as its types.
Covers: RN-30, RN-49, CA-21, CA-22, CA-54
Agent: frontend-dev
Depends on: T33, T168
Done when: Vitest tests pass for English as the default with Portuguese as the only other option, labels in English for a Portuguese card (CA-22), and the skipped checks shown (CA-54).

### T124: Milestone 9 end-to-end flow test
Extend the end-to-end suite with the demo path of this milestone: a build that
includes fictional Portuguese printings, then a Portuguese request whose card
is validated with the Portuguese lexicon and lists a skipped keyword check.
Covers: RN-30, CA-22, CA-54
Agent: qa
Depends on: T33, T108
Done when: the end-to-end suite passes with the flows of earlier milestones unchanged.

### T110: Milestone 9 review
Run every test suite. Check the coverage of the RN and CA parts of this
milestone. Run the demo from the zip with a rebuilt database and a real key.
Measure the disk space and the write-lock time of a build with every source,
and check `BUILD_SPACE_FACTOR` against it. Record the findings, and check the
Milestone 10 tasks against the spec.
Covers: none (review)
Agent: maintainer
Depends on: T19, T33, T107, T108, T109, T124
Done when: every suite passes, the demo works, the findings are recorded, and the blocking items of Milestone 10 are listed.

## Milestone 10 — Public release

Goal: the first public release: the zip and the `frontend-dist` asset are built
by CI on a version tag, a fresh clone starts with its start file, the README
guides users, and every manual check passes on a clean Windows machine.
Demo: the full manual checklist, from the release zip and from a fresh clone.
Later: Future work in the spec.

### T111: Release assets: license, notices and frontend-dist
Extend the release build (T75) with `LICENSE`, a `THIRD_PARTY_NOTICES` folder
with the license texts of Python, Django, Django REST Framework and waitress,
and the `frontend-dist-v{VERSION}.zip` asset.
Covers: RN-27, RN-45
Agent: release-dev
Depends on: T80
Done when: running the script on a Windows machine produces both archives with the expected layout and the version written into both.

### T125: Migration baseline for the first release
Replace the development migrations with one initial migration per app, so the
first public release starts from a clean migration history. A data folder made
by a development build has migrations the release does not know, so the
upgrade service refuses it as a newer database (T72) with its message.
Covers: RN-42, CA-48
Agent: backend-dev
Depends on: T110
Done when: migrations apply on an empty database, every suite passes, and a test shows that a database with an unknown development migration is refused with the data unchanged.

### T76: Clone start file: runtime preparation
`start.cmd` prepares `runtime/` in `runtime/.staging/`: the pinned embeddable
Python from python.org, pip and the pinned requirements from PyPI. It renames
into place only on success, writes `runtime/prepared.json`, and redoes only what
differs.
Covers: RN-29, RN-45, CA-51
Agent: release-dev
Depends on: T110
Done when: a manual run on Windows prepares the runtime, a second run downloads nothing, and an interrupted run is redone on the next start.

### T77: Clone start file: built interface by version
Download `frontend-dist-v{VERSION}.zip` from the GitHub release whose tag
equals `VERSION`. When no such release exists, show a message that points to
the latest release and to the development commands. Then call the launcher.
Covers: RN-45, CA-51
Agent: release-dev
Depends on: T76, T111
Done when: a manual run on a released version starts the application, and a run with an unreleased `VERSION` shows the message.

### T78: CI release artifacts
Extend the CI of T86: on a version tag, build the frontend, the release zip and
the `frontend-dist` asset as release artifacts. Publishing a release stays a
maintainer action.
Covers: RN-27, RN-45
Agent: release-dev
Depends on: T86, T111
Done when: the workflow file passes a syntax check, and a run on a test tag (authorized by the maintainer) produces both artifacts.

### T79: README user guide
A user guide for the zip and for a clone: every setting of the configuration
file (text provider, model, key, image provider, image model with an example
value for OpenAI and for Google, image key, local port), the first-run build,
upgrading by copying `data/` and `.env`, and the development commands for other
systems.
TODO: decide whether the guide states that an empty local port uses the default, the valid port range, and that a `#` after a value is part of the value (RN-46, RN-47).
Covers: RN-27, RN-42, RN-45, RN-46, CA-52
Agent: docs-writer
Depends on: T77
Done when: every setting in `.env.example` appears in the guide for both install paths, checked line by line.

### T80: License
Add the license file chosen by the maintainer and reference it in the README.
Covers: none (open question in the spec)
Agent: docs-writer
Depends on: the maintainer's license decision (the README reference is added in T79 or later)
Done when: the license file is present and the README names it.

### T81: Community files
Contributing guide (spec-first workflow, vertical slices, tests with the fake
provider, git standards), `SECURITY.md` (how to report a vulnerability
privately), code of conduct, and issue templates for bug reports and feature
requests.
Covers: none (project files)
Agent: docs-writer
Depends on: T80
Done when: the files exist and the README links to them.

### T112: Manual checks: clone and contrast
Append to `specs/manual-checks.md` the clone checks of CA-51 and the contrast
check of CA-59 on every screen, each with the expected result, and review that
every manual CA of the spec is in the checklist.
Covers: RN-45, RN-49, CA-51, CA-59
Agent: docs-writer
Depends on: T77
Done when: each listed CA has steps and an expected result, and the checklist covers every CA marked manual.

### T132: Startup integration test and hardening
A launcher test that runs `launch.main` with the real settings and server on a
temporary home (browser and message box replaced), sends a real HTTP heartbeat
with the own `Origin` and sees it reach the installed watchdog. The release smoke
test also imports `launch` and `core.startup` through the zip's own paths.
Logging is configured before the Django settings load, so an early unexpected
error reaches `data/logs/app.log` that the fixed message names. A database file
that is not SQLite is a `StartupError` naming the data file. When a failed
migration cannot be undone, the backup is kept and never replaced by a later
start. The frontend heartbeat gives up after a timeout and counts as failed.
Found by the Milestone 1 review.
Covers: RN-40, RN-41, RN-42, CA-47
Agent: release-dev
Depends on: T131
Done when: tests pass for the integration path, an early error logged to the file, a corrupt database file (`StartupError`), a second start after a failed restore (backup unchanged), and a heartbeat that never answers (stopped notice); the release smoke test imports the launcher modules.

### T83: Clean-machine installation test
Run `specs/manual-checks.md` on a Windows computer with no Python or Node, once
from the release zip and once from a fresh clone.
Covers: RN-27, RN-29, RN-40, RN-41, RN-45, RN-47, CA-17, CA-20, CA-45, CA-47, CA-51, CA-53
Agent: maintainer
Depends on: T78, T79, T81, T112
Done when: every check in the checklist is recorded as passed, or failures are recorded as new tasks.

### T250: Footer: fan content notice and source link
Every screen shows a footer with the fan content notice and a link to the
source code. The links to Privacy and Terms come with hosted mode (T201).
TODO: the exact fan content notice is delivered by the maintainer (spec, Open questions).
Covers: RN-69, CA-125
Agent: frontend-dev
Depends on: T80
Done when: a test over every screen finds the notice with the delivered text and the link, and the built-file check still passes.

### T84: Milestone 10 review
Run every test suite and the repository content check. Repeat CA-48 with a data
folder that holds cards, versions and images, made by the release candidate and
upgraded by a build with one more fictional migration. Confirm that every RN and CA in the coverage table has a passing test
or a recorded manual check, and that the definition of done of the spec holds.
Record the findings.
Covers: none (review)
Agent: maintainer
Depends on: T76–T83, T111, T112, T125, T132, T250
Done when: every suite and the content check pass, and the coverage table has no open entry.

## Milestone 10b — Settings screen

Goal: the person sets the providers, models and keys on a screen instead of
editing the configuration file by hand.
Demo: start the zip with an empty configuration file; the Request screen
points to Settings; save a provider, a model and a key; see the key field
empty and marked as set, the comments of the file kept, and a card generated
without a restart.
Later: the settings kept in the browser in hosted mode (Milestone 11).
This milestone and the following ones start after the public release of the
generator (Process).

### T181: Previews: Settings, Home, accounts and the footer
Gallery states for Settings in local and hosted mode (empty, key set, a field
refused, saved, where the keys are kept), Home, Sign in, Create account,
Account (limits, backup, deletion), Privacy, Terms, the footer of RN-69 on
every screen, the Request notice of RN-94 and the hosted "site is being
prepared" notice.
Covers: RN-52, RN-64, RN-66, RN-67, RN-69, RN-71, RN-72, RN-93, RN-94
Agent: frontend-dev
Depends on: T180, T84
Done when: every state has a gallery address, the tests for titles, labels and keyboard use pass, and the screenshots are in the task report.

### T186: Settings endpoints and the configuration file writer
`GET /api/settings` (values, a boolean per key) and `PUT /api/settings`
(changed fields only), with the local store of plan section 16.4: comments
and other lines kept, line breaks and control characters refused, a missing
file created from the template, an unreadable or unwritable file refused with
the cause, the file unchanged after a failed write, an invalid port refused.
Covers: RN-05, RN-06, RN-08, RN-71, RN-72, CA-95, CA-96, CA-98
Agent: backend-dev
Depends on: T184, T159
Done when: tests pass for each case of CA-95, CA-96 and CA-98 against temporary configuration files, no response contains a key, and the contract samples exist.

### T187: Settings screen
The Settings screen wired to T186, from the preview of T181: write-only key
fields, show-while-typing, the refusal naming the field, the connection test,
where the keys are kept. Status links each setting to fix to Settings, and
the Request screen shows the notice of RN-94.
Covers: RN-52, RN-71, RN-72, RN-94, CA-95, CA-98, CA-99
Agent: frontend-dev
Depends on: T186, T92, T181
Done when: the screen tests pass with the contract samples, including an empty key field after saving and the link from Request with no settings.

### T248: Milestone 10b end-to-end flow test
The demo path through the API with a temporary configuration file.
Covers: RN-71, RN-72, CA-96
Agent: qa
Depends on: T187
Done when: the flow passes and the earlier flows keep passing.

### T249: Milestone 10b review
Suites, coverage, the demo from the locally built zip, a key-leak sweep that
includes the settings endpoints, and the README user guide updated for the
Settings screen (RN-46).
Agent: maintainer
Depends on: T248
Done when: the demo passes and the findings are recorded.

## Milestone 11 — Accounts and hosted mode

Goal: the same application, started in hosted mode, serves several people,
each with an account and their own data, using a key that stays in the
browser.
Demo: start the development server in hosted mode; create two accounts in two
browsers; set a key in Settings and generate a card in each; see that neither
sees the other's card, that the key is in no log or database row, that a
signed-out visitor can search cards and is asked to sign in for the Library,
and delete one account.
Later: the public site, its domain, email service and refresh (Milestone 12).

### T189: Mode setting and hosted server settings
`CARDFACTORY_MODE` and `core.mode.is_hosted()`; hosted settings (hosts and
origin from the environment, secure cookies, HSTS, CSRF, the
Content-Security-Policy of plan section 16.4); no launcher, watchdog, Setup
or port in hosted mode.
Covers: RN-29, RN-63, CA-105
Agent: backend-dev
Depends on: T249
Done when: tests pass for both modes of the settings, for the CSRF refusal in hosted mode and for the response headers; the local suite is unchanged.

### T190: Accounts: create, sign in, sign out, password change
Endpoints for RN-64 with Django's users and sessions: the password length,
the email in use, the same message for an unknown email and a wrong password,
the lockout, the limit of new accounts per address, the other sessions ended
by a password change. Hosted mode only; local mode answers these as not
found.
Covers: RN-64, CA-100, CA-132
Agent: backend-dev
Depends on: T189
Done when: tests pass for each case of CA-100 and the session part of CA-132, and no response or log line holds a password.

### T191: Password reset by email
The reset request and confirmation, a link that works once and for one hour,
the same answer for any email, sent through Django's email framework (console
backend in tests).
Covers: RN-29, RN-64, CA-132
Agent: backend-dev
Depends on: T190
Done when: tests pass for a reset, a reused link, an expired link and an unknown email, with the message captured in memory.

### T192: Ownership in every endpoint
Every endpoint takes the signed-in user as the owner in hosted mode; images
are served only to their owner; another owner's item is not found.
Covers: RN-33, RN-65, CA-101
Agent: backend-dev
Depends on: T190
Done when: tests pass for each kind of item of CA-101 with two accounts.

### T193: Ownership sweep test
A test that enumerates the URL configuration and calls every endpoint that
takes an identifier as a second account and as a signed-out visitor, so
endpoints added later are covered without editing it.
Covers: RN-65, RN-92, CA-101
Agent: qa
Depends on: T192
Done when: the sweep passes and fails when an endpoint is given no owner filter (shown once with a deliberately broken test double).

### T194: Provider settings sent with the request
In hosted mode the endpoints that start a provider call read the settings
from the request headers, run the checks of RN-08, hand the configuration to
the job and drop it when the job ends; the values join the log redaction set;
jobs left running by a restart are marked failed.
Covers: RN-06, RN-08, RN-72, CA-06, CA-97, CA-99
Agent: backend-dev
Depends on: T192, T195
Done when: tests pass for a generation with header settings, for the refusals of CA-99, for a search of the database, the data folder and the log for the key after the job, and for a job marked failed on start.

### T195: Factory from a given configuration
`providers.factory` and the pipelines take the configuration as an argument
instead of reading it, so the local file and the hosted request use one path.
Covers: RN-05, RN-06, RN-07
Agent: llm-engineer
Depends on: T189
Done when: the existing provider and pipeline tests pass with the configuration passed in, and no module under `providers/` or `generation/` reads the configuration itself.

### T196: Generations per account and the site limit
One job at a time per owner, the operator's limit of generations at once with
the busy message, and the job read back by its owner after a reload.
Covers: RN-50, CA-127
Agent: backend-dev
Depends on: T192
Done when: tests pass for each case of CA-127.
TODO: the default of the operator's limit, measured on the hosted machine in Milestone 12.

### T197: Account limits, Account endpoints and account deletion
The limits of RN-67 with their use, refusals before any provider call, and
the deletion of an account with everything that belongs to it.
TODO: the limits are [DECIDE] in RN-67.
Covers: RN-66, RN-67, CA-102, CA-104
Agent: backend-dev
Depends on: T192
Done when: tests pass for CA-102 and CA-104, and no file of a deleted account remains.

### T198: Signed-out visitors
The screens and endpoints of RN-92 are open in hosted mode and the others
answer that sign-in is needed; the hosted notice of RN-28 while the reference
database is not ready.
Covers: RN-28, RN-92, CA-103, CA-131
Agent: backend-dev
Depends on: T192
Done when: tests pass for the open and the closed endpoints as a visitor and for the not-ready notice.

### T199: Screens: Home, Sign in, Create account, Account
The screens from the previews of T181 wired to T190, T191 and T197, with the
return to the requested screen after sign-in.
Covers: RN-52, RN-64, RN-66, RN-67, RN-92, CA-100, CA-102, CA-103, CA-104
Agent: frontend-dev
Depends on: T190, T191, T197, T198
Done when: the screen tests pass with the contract samples, and no account screen is reachable in local mode.

### T200: Settings kept in the browser
In hosted mode the Settings screen keeps the values in the browser (until it
closes, or remembered on the device), sends them only with the requests that
start a provider call, and removes them on sign-out, on a different account
and on account deletion.
Covers: RN-06, RN-71, RN-72, RN-94, CA-95, CA-97, CA-99
Agent: frontend-dev
Depends on: T194, T199, T187
Done when: tests pass for both storage choices, for the removal cases, and for no settings header on a request that starts no provider call.

### T201: Footer, Privacy and Terms
The footer of RN-69 on every screen, and the Privacy and Terms screens with
the maintainer's texts.
TODO: the fan content notice, the privacy notice and the terms are delivered by the maintainer (spec, Open questions).
Covers: RN-52, RN-69, RN-93, CA-125, CA-131
Agent: frontend-dev
Depends on: T199
Done when: a test over every screen finds the notice and the links, and the texts are the delivered ones.

### T202: Milestone 11 end-to-end flow test
The demo path through the API in hosted mode with two accounts, and the whole
earlier suite still passing in local mode.
Covers: RN-63, RN-65, RN-72, CA-97, CA-101, CA-105
Agent: qa
Depends on: T200, T201, T193, T196
Done when: the flow passes in hosted mode and every earlier flow passes in local mode.

### T203: Milestone 11 review
Suites, coverage, the demo, a key-leak sweep in hosted mode (T61 extended to
request headers), and the readiness of Milestone 12. The review of this
milestone runs on Opus (accounts, ownership, keys).
Agent: maintainer
Depends on: T202
Done when: the demo passes, the findings are recorded and the blocking items of Milestone 12 are listed.

## Milestone 12 — Hosted release

Goal: the hosted application runs on the project's domain, keeps its data
across deployments and refreshes its reference database weekly.
Demo: open the site on its domain, create an account, generate a card with a
real key, deploy a new version and see the card still there, run the refresh
and see the new dates on Status; in the local zip, refresh from Status.
Later: object storage for images if the volume fills.

### T204: Reference database in its own file and refresh
The catalog in its own database file behind a router, and the refresh of plan
section 16.6: build aside, swap when complete, the earlier file kept after a
failure, the free-space check, the refresh as a job in local mode, the
endpoint that starts it and the last refresh in the status endpoint.
Covers: RN-03, RN-28, RN-41, RN-68, CA-106
Agent: backend-dev
Depends on: T203
Done when: tests pass for each case of CA-106 with fictional source files, and an upgraded data folder moves its catalog without a rebuild.

### T205: Status screen: refresh
The refresh action with the download size and its progress in local mode, the
last refresh and its failure in hosted mode.
Covers: RN-68, CA-106
Agent: frontend-dev
Depends on: T204
Done when: the screen tests pass with the contract samples in both modes.

### T206: Hosted upgrade and scheduled refresh
The command that upgrades the stored data before the hosted server starts,
leaving it unchanged on failure, and the weekly refresh command, which also
clears expired sign-in counters.
Covers: RN-68, RN-81, CA-128
Agent: backend-dev
Depends on: T204
Done when: tests pass for CA-128 and for a refresh command run twice.

### T207: Container image and deployment
The container image, the Fly.io configuration (one machine, São Paulo, a
volume for the data folder, the weekly schedule), the deployment from a
tagged release in CI, and the domain and TLS steps (plan section 16.7). The
base image and any new tool need approval first.
Covers: RN-29, RN-81
Agent: release-dev
Depends on: T206
Done when: the image builds in CI, a local container run in hosted mode passes a smoke test, and the remaining steps are listed as manual checks.

### T208: Storage backup
The nightly copy of the databases (through SQLite's online backup), the
images and the secret key to storage outside the host, and the documented
restore. The storage service needs approval first.
Covers: RN-81
Agent: release-dev
Depends on: T207
Done when: the backup command passes its tests against a temporary folder and a restore from its output starts the application with the data.

### T209: Operator guide and hosted user guide
The operator guide (deployment, environment values, limits, backup, restore,
refresh) and the user guide for the site, including where keys are kept.
Covers: RN-46, RN-72, RN-93
Agent: docs-writer
Depends on: T207
Done when: every command and setting in the guides exists in the code, and the gaps are listed.

### T210: Manual checks: hosted site
The manual checks of the hosted site on its domain: a real-key generation,
the key absent from the server's logs, password reset by a real email, a
deployment that keeps the data, the weekly refresh.
Covers: RN-06, RN-64, RN-68, RN-81
Agent: docs-writer
Depends on: T207
Done when: the checks are in `specs/manual-checks.md` with their CA and expected result.

### T211: Milestone 12 review
Suites, coverage, the demo on the domain, the security review of the hosted
configuration, and the operator's limit of generations measured on the
machine.
Agent: maintainer
Depends on: T205, T208, T209, T210
Done when: the demo passes on the domain and the findings are recorded.

## Milestone 13 — Collection

Goal: the person keeps a collection of printings and custom cards.
Demo: add two printings and a generated card, change quantities and foil,
filter by color and availability, sort by price, see the totals and the
statistics.
Later: in use and available come from decks (Milestone 14); art changes
(Milestone 17).

### T182: Previews: Collection, Decks and Deck
Gallery states for the Collection (list, compact list, grid, filters, empty,
a printing no longer in the reference database, a custom card), the Decks
list (tags, covers, search) and the Deck (categories, checks, statistics,
owned and missing).
Covers: RN-70, RN-73, RN-74, RN-75, RN-76, RN-78, RN-79, RN-80, RN-95
Agent: frontend-dev
Depends on: T180, T211
Done when: every state has a gallery address, the tests pass, and the screenshots are in the task report.

### T212: Prices and printing data for lists
The printings import keeps each printing's prices, rarity, artist, release
date and image addresses, and a selector searches printings by name for lists.
Covers: RN-33, RN-73, RN-95
Agent: backend-dev
Depends on: T188, T17
Done when: tests with fictional source files pass for the stored fields and the search.

### T213: Collection models, services and endpoints
Collection entries of printings and custom cards: add (merging equal
entries), change, delete one or several, list with search, filters, sorting
and totals, the price with the date of the reference database, and an entry
whose printing left the reference database.
Covers: RN-65, RN-68, RN-73, RN-74, RN-95, CA-107, CA-108, CA-109
Agent: backend-dev
Depends on: T212
Done when: tests pass for CA-107, CA-109 and the filter and sort parts of CA-108, and the contract samples exist.

### T214: Statistics selector
One selector for the statistics of RN-79 over a set of cards, used by the
collection now and by decks later.
Covers: RN-79, CA-113
Agent: backend-dev
Depends on: T213
Done when: tests pass for CA-113 over fictional cards.

### T215: Collection screen
The Collection screen from the preview of T182 wired to T213 and T214, with
images of printings loaded from the data source's image service and the
built-file check of CA-126.
Covers: RN-33, RN-52, RN-70, RN-73, RN-74, RN-79, RN-95, CA-107, CA-108, CA-109, CA-126
Agent: frontend-dev
Depends on: T213, T214, T182
Done when: the screen tests pass with the contract samples and the built-file check allows only the listed image hosts.

### T216: Milestone 13 end-to-end flow test
Covers: RN-73, RN-74, CA-107
Agent: qa
Depends on: T215
Done when: the demo path passes through the API and the earlier flows keep passing.

### T217: Milestone 13 review
Agent: maintainer
Depends on: T216
Done when: the demo passes and the findings are recorded.

## Milestone 14 — Decks

Goal: decks of existing and custom cards, with Commander checks, statistics
and what is owned or missing.
Demo: create a Commander deck, pick two partner commanders, add cards and a
generated card, see the checks for a banned card and a color outside the
identity, the statistics, the missing cards, and add them to the collection.
Later: lists pasted in (Milestone 15), printing (Milestone 16).

### T218: Deck, deck entry and tag API
Decks with their fields, one entry per copy with a category, tags with their
rules, the deck list with tag filter and search, duplicate and delete.
Covers: RN-65, RN-75, RN-80, CA-110, CA-114
Agent: backend-dev
Depends on: T217
Done when: tests pass for the entry part of CA-110 and for CA-114, and the contract samples exist.

### T219: Links to the collection, owned and missing
The link of a deck entry to a collection entry, in use and available in the
collection, owned and missing in the deck, the action that adds the missing
cards, and links dropped when a printing or foil changes or an entry is
deleted.
Covers: RN-73, RN-74, RN-75, RN-76, CA-108, CA-110
Agent: backend-dev
Depends on: T218
Done when: tests pass for CA-110 and the in-use part of CA-108.

### T220: Commander pair rule and deck checks
Pure functions for the pairs of RN-77 and the checks of RN-78, and their
results in the deck endpoint.
Covers: RN-77, RN-78, CA-111, CA-112
Agent: backend-dev
Depends on: T218
Done when: tests pass for each case of CA-111 and CA-112 over fictional cards.

### T221: Custom cards in the collection and decks
Custom cards as collection and deck entries shown with their current
version, the custom mark, and the deletion of a custom card in use.
Covers: RN-26, RN-70, RN-73, RN-75, RN-78, CA-125, CA-129
Agent: backend-dev
Depends on: T219
Done when: tests pass for CA-129, for a rejected generated card listed in the checks and for the mark in the list responses.

### T222: Decks screen
Covers: RN-52, RN-70, RN-80, CA-114
Agent: frontend-dev
Depends on: T218, T182
Done when: the screen tests pass with the contract samples.

### T223: Deck screen
The Deck screen: entries by category, adding cards, the checks, the
statistics, owned and missing.
Covers: RN-52, RN-70, RN-75, RN-76, RN-77, RN-78, RN-79, CA-110, CA-111, CA-112, CA-113, CA-125
Agent: frontend-dev
Depends on: T219, T220, T221, T222
Done when: the screen tests pass with the contract samples.

### T224: Library and Result: add to collection and deck
Covers: RN-26, RN-73, RN-75, CA-129
Agent: frontend-dev
Depends on: T221
Done when: the screen tests pass, including the confirmation that names the decks before a card in use is deleted.

### T225: Milestone 14 end-to-end flow test
Covers: RN-75, RN-76, RN-78, CA-110, CA-112
Agent: qa
Depends on: T223, T224
Done when: the demo path passes through the API and the earlier flows keep passing.

### T226: Milestone 14 review
Agent: maintainer
Depends on: T225
Done when: the demo passes and the findings are recorded.

## Milestone 15 — Import, export and backup

Goal: lists move in and out of the application, and a person can take all
their data away and bring it back.
Demo: paste a deck list with a foil line, a comment and an unknown card,
read the report, confirm; export the deck and import it into a new deck;
export its picture; download a backup, restore it with merge and with
replace.

### T183: Previews: Print, Extras, Import and export, art selection
Gallery states for Print (queue, options, presets, the hosted notice of
RN-88), Extras, Import and export (the import report, backup, restore) and
the art selection. This task proposes the values still marked [DECIDE] in
RN-87, RN-89 and RN-90 (presets and option values, markers, printing
filters) for the maintainer to settle through /spec-change.
Covers: RN-82, RN-85, RN-86, RN-87, RN-88, RN-89, RN-90, RN-91, RN-96
Agent: frontend-dev
Depends on: T180, T226
Done when: every state has a gallery address, the tests pass, the screenshots are in the task report, and the proposed values are listed for the maintainer.

### T227: List import: parser, lookup and report
The parser of RN-82 as a pure function, the lookup in the reference database,
the report, and the save on confirmation, into the collection, a new deck or
an existing deck.
Covers: RN-82, CA-115
Agent: backend-dev
Depends on: T226
Done when: tests pass for each case of CA-115 and for a list of 2,001 lines.

### T228: List exports
The text forms, CSV and JSON of RN-83 for a deck and for the collection.
Covers: RN-83, CA-116
Agent: backend-dev
Depends on: T227
Done when: tests pass for CA-116.

### T229: Backup and restore
The backup file and the restore of RN-85 (plan section 16.8), with the
limits of hosted mode.
TODO: the largest backup file is [DECIDE] in RN-85.
Covers: RN-43, RN-66, RN-67, RN-85, CA-117
Agent: backend-dev
Depends on: T226
Done when: tests pass for CA-117, for a restore that fails midway and leaves no row or file, and for a search of the backup for a key.

### T230: Import and export screen
Covers: RN-52, RN-82, RN-83, RN-85, CA-115, CA-116, CA-117
Agent: frontend-dev
Depends on: T227, T228, T229, T183
Done when: the screen tests pass with the contract samples.

### T231: Deck picture
The picture of a deck drawn in the browser with the choices of RN-84 and the
frame for an image that cannot be read.
Covers: RN-70, RN-84, CA-130
Agent: frontend-dev
Depends on: T223
Done when: tests pass for the layout of CA-130 computed for a fictional deck; the file types are a manual check.

### T232: Milestone 15 end-to-end flow test
Covers: RN-82, RN-83, RN-85, CA-116, CA-117
Agent: qa
Depends on: T230, T231
Done when: the demo path passes through the API and the earlier flows keep passing.

### T233: Milestone 15 review
Agent: maintainer
Depends on: T232
Done when: the demo passes and the findings are recorded.

## Milestone 16 — Print and extras

Goal: cards printed at their real size, and tokens and other extras at hand.
Demo: queue a generated card, a deck and a token in local mode, choose a
preset, print and download the PDF, measure a printed card; in hosted mode
see that only custom cards can be queued.

### T234: Extras in the reference database
The build imports the extras by kind, and selectors list and search them;
extras stay out of the base card search, the comparables and the import.
Covers: RN-36, RN-89, CA-122
Agent: backend-dev
Depends on: T233
Done when: tests with fictional source files pass for CA-122 and for an import line that names a token.

### T235: Print queue API
The queue of RN-86 with its sources, the two items of a two-faced card, and
the refusal of existing printings, extras and community art in hosted mode.
Covers: RN-65, RN-86, RN-88, CA-118, CA-120
Agent: backend-dev
Depends on: T234
Done when: tests pass for CA-118 and for CA-120 in both modes.

### T236: Extras screen
TODO: the list of markers is [DECIDE] in RN-89 (proposed by T183).
Covers: RN-52, RN-89, CA-122
Agent: frontend-dev
Depends on: T234, T183
Done when: the screen tests pass with the contract samples.

### T237: Print screen and print sheets
The queue, the options and presets, the sheets at physical size for the
browser's print dialog, the line of RN-96, the frame for an unreadable
image, and the hosted notice.
TODO: the presets and option values are [DECIDE] in RN-87 (proposed by T183).
Covers: RN-52, RN-70, RN-86, RN-87, RN-88, RN-96, CA-119, CA-121
Agent: frontend-dev
Depends on: T235, T183
Done when: tests pass for the page split and the card sizes of CA-119 computed from the sheet layout, and for CA-121.

### T238: PDF download
The PDF of the sheets made in the browser (plan section 16.8). A PDF writer
is a new dependency: this task starts with its approval, and without it the
download is the browser's own "save as PDF" with instructions.
Covers: RN-87, CA-119
Agent: frontend-dev
Depends on: T237
Done when: the card areas of the produced file measure 63 × 88 mm in a test, or the instructions are shown when no writer is approved.

### T239: Manual checks: printed sheets
Covers: RN-87, CA-119
Agent: docs-writer
Depends on: T237
Done when: the measuring check at 100% scale is in `specs/manual-checks.md`.

### T240: Milestone 16 end-to-end flow test
Covers: RN-86, RN-88, CA-118, CA-120
Agent: qa
Depends on: T236, T237
Done when: the demo path passes through the API in both modes and the earlier flows keep passing.

### T241: Milestone 16 review
Agent: maintainer
Depends on: T238, T239, T240
Done when: the demo passes, a printed sheet was measured and the findings are recorded.

## Milestone 17 — Art selection and community art

Goal: an entry shows the printing, the own art or the community art the
person chose.
Demo: change one copy of a card in a deck to another printing, upload own art
on a collection entry, import a community order file, paste a community image
link, and see each marked as custom art where it applies.
Later: the community art search, when the open question of RN-91 is answered.

### T242: Art choice API and own art
The printings of a card with their sorting and filters, the choice of a
printing per entry and per face, and own art uploaded under the checks of
RN-43, stored and served like card images.
TODO: the printing filters are [DECIDE] in RN-90 (proposed by T183).
Covers: RN-33, RN-43, RN-67, RN-90, CA-123
Agent: backend-dev
Depends on: T241
Done when: tests pass for each case of CA-123.

### T243: Art selection screen
Covers: RN-70, RN-90, CA-123
Agent: frontend-dev
Depends on: T242, T183
Done when: the screen tests pass with the contract samples.

### T244: Community order file and pasted link
The order file parsed in the backend with its cards matched by name, its
destinations per mode, the reference of a pasted link accepted only for the
listed hosts, and the references stored without the images.
Covers: RN-29, RN-88, RN-91, CA-124
Agent: backend-dev
Depends on: T242
Done when: tests pass for CA-124 with a fictional order file, including a file with an entity declaration, which is refused.

### T245: Community art in the screens
The order file import, the pasted link and the notice of RN-91 in the art
selection and on the Import and export screen; the built-file check allows
the community image hosts. The search is not built.
Covers: RN-33, RN-91, CA-124, CA-126
Agent: frontend-dev
Depends on: T243, T244
Done when: the screen tests pass with the contract samples.

### T246: Milestone 17 end-to-end flow test
Covers: RN-90, RN-91, CA-123, CA-124
Agent: qa
Depends on: T245
Done when: the demo path passes through the API and the earlier flows keep passing.

### T247: Milestone 17 review
The definition of done v2 of the spec applies in full here.
Agent: maintainer
Depends on: T246
Done when: the demo passes, every RN and CA is covered or recorded as a manual check, and the findings are recorded.

## Reserved

Interface quality tasks (the generation wait experience, screen review passes,
a final consistency pass) will be appended with the next free IDs. The design
guidelines live in the Interface section of `specs/code-standards.md`. The wait
experience fits in Milestone 3. A screen review pass fits in each milestone that
changes screens, before its review task, and the final consistency pass before
T84; those review tasks then add the new IDs to their dependencies.

## Retired

IDs that are never reused: T27, T34, T53 and T71 (review tasks of the earlier
horizontal milestones A to D, replaced by the review tasks of Milestones 2 to
10). T169, T170, T171, T172 and T173 (screen previews ahead of
their endpoints, replaced by building each screen directly).

## Coverage

| RN / CA | Tasks |
|---|---|
| RN-01 | T14, T15, T16, T21, T22, T64, T116, T18 |
| RN-02 | T2, T75 |
| RN-03 | T13, T14, T15, T21, T116, T134, T204 |
| RN-04 | T14, T16, T23, T26 |
| RN-05 | T4, T36, T90, T195, T184, T185, T186 |
| RN-06 | T4, T5, T6, T126, T87, T128, T39, T36, T61, T194, T195, T200, T210, T186 |
| RN-07 | T4, T35, T40, T36, T41, T42, T118, T93, T90, T115, T58, T101, T98, T195 |
| RN-08 | T4, T6, T9, T127, T128, T129, T40, T36, T49, T41, T42, T45, T92, T90, T91, T101, T194, T184, T186 |
| RN-09 | T38, T48, T67, T52, T50, T51, T68, T177, T178, T179 |
| RN-10 | T13, T35, T39, T40, T48, T117, T133, T41, T42, T177 |
| RN-11 | T49, T65, T117, T115, T33, T140, T146, T149 |
| RN-12 | T20, T23, T26, T46, T47a, T47b, T67, T24, T95, T103, T176 |
| RN-13 | T46, T47b, T67 |
| RN-14 | T37, T48, T67, T117, T95 |
| RN-15 | T48, T67, T117, T95, T120, T141, T176 |
| RN-16 | T29 |
| RN-17 | T28, T175, T176 |
| RN-18 | T18, T24, T30, T120, T107, T33 |
| RN-19 | T18, T24, T31, T95, T120, T107 |
| RN-20 | T32 |
| RN-22 | T46, T47b, T67 |
| RN-23 | T55, T52, T69, T121, T68 |
| RN-24 | T52, T57, T69, T121 |
| RN-25 | T37, T54, T55, T56, T69, T121, T50 |
| RN-26 | T37, T54, T70, T121, T100, T221, T224, T188 |
| RN-27 | T4, T10, T75, T111, T78, T79, T83 |
| RN-28 | T15, T21, T22, T62, T63, T116, T133, T134, T135, T136, T198, T204 |
| RN-29 | T1, T3, T7, T85, T74, T15, T39, T61, T60, T76, T83, T189, T191, T207, T244 |
| RN-30 | T9, T19, T107, T33, T108, T109, T124 |
| RN-31 | T43, T44, T51, T58, T113, T122 |
| RN-32 | T43, T44, T50, T51, T58, T68, T122 |
| RN-33 | T10, T50, T58, T99, T100, T122, T139, T192, T212, T215, T242, T245 |
| RN-34 | T50, T68, T100, T122 |
| RN-35 | T98, T68 |
| RN-36 | T17, T25, T60, T66, T123, T234 |
| RN-37 | T103, T105, T123 |
| RN-38 | T17, T104, T105, T114, T123 |
| RN-39 | T60, T104, T66, T123 |
| RN-40 | T6, T9, T129, T7, T73, T74, T62, T132, T83 |
| RN-41 | T8, T11, T74, T131, T13, T21, T93, T132, T83, T204 |
| RN-42 | T72, T74, T131, T21, T22, T63, T125, T79, T132, T121 |
| RN-43 | T50, T115, T59, T98, T68, T100, T122, T229, T242 |
| RN-44 | T43, T44, T51, T58, T59, T99, T68 |
| RN-45 | T111, T76, T77, T78, T79, T112, T83 |
| RN-46 | T79, T209 |
| RN-47 | T4, T7, T8, T74, T131, T83 |
| RN-48 | T67, T51 |
| RN-49 | T167, T168, T251–T254, T146, T152, T9, T62, T63, T64, T65, T67, T92, T69, T70, T101, T98, T99, T68, T100, T66, T105, T109, T112, T180 |
| RN-50 | T13, T49, T196 |
| RN-51 | T138, T161, T147, T163 |
| RN-52 | T139, T199, T201, T215, T222, T223, T230, T236, T237, T181, T187 |
| RN-53 | T140, T141, T146, T147 |
| RN-54 | T149, T151, T152 |
| RN-55 | T142, T141, T146, T147 |
| RN-56 | T145, T146, T68 |
| RN-57 | T143, T147, T150, T151 |
| RN-59 | T163, T166, T123 |
| RN-60 | T163, T164, T166, T123 |
| RN-61 | T164, T114, T123 |
| RN-62 | T165, T166, T114, T123 |
| RN-63 | T189, T202, T188 |
| RN-64 | T190, T191, T199, T210, T181 |
| RN-65 | T192, T193, T202, T213, T218, T235 |
| RN-66 | T197, T199, T229, T181 |
| RN-67 | T197, T199, T229, T242, T181 |
| RN-68 | T204, T205, T206, T210, T213 |
| RN-69 | T250, T201, T181 |
| RN-70 | T215, T221, T222, T223, T231, T237, T243, T182 |
| RN-71 | T200, T181, T186, T187, T248 |
| RN-72 | T194, T200, T202, T209, T181, T186, T187, T248 |
| RN-73 | T212, T213, T215, T216, T219, T221, T224, T182 |
| RN-74 | T213, T215, T216, T219, T182 |
| RN-75 | T218, T219, T221, T223, T224, T225, T182 |
| RN-76 | T219, T223, T225, T182 |
| RN-77 | T220, T223 |
| RN-78 | T220, T221, T223, T225, T182 |
| RN-79 | T214, T215, T223, T182 |
| RN-80 | T218, T222, T182 |
| RN-81 | T206, T207, T208, T210 |
| RN-82 | T227, T230, T232, T183 |
| RN-83 | T228, T230, T232 |
| RN-84 | T231 |
| RN-85 | T229, T230, T232, T183 |
| RN-86 | T235, T237, T240, T183 |
| RN-87 | T237, T238, T239, T183 |
| RN-88 | T235, T237, T240, T244, T183 |
| RN-89 | T234, T236, T183 |
| RN-90 | T242, T243, T246, T183 |
| RN-91 | T244, T245, T246, T183 |
| RN-92 | T193, T198, T199 |
| RN-93 | T201, T209, T181 |
| RN-94 | T200, T181, T187 |
| RN-95 | T212, T213, T215, T182 |
| RN-96 | T237, T183 |
| CA-01 | T29 |
| CA-02 | T28, T175, T176 |
| CA-03 | T30, T120 |
| CA-04 | T31, T120 |
| CA-05 | T4, T49 |
| CA-06 | T5, T6, T126, T87, T128, T129, T40, T61, T41, T42, T194 |
| CA-07 | T21, T116 |
| CA-08 | T21, T22, T64, T116 |
| CA-10 | T48, T117 |
| CA-11 | T48, T117 |
| CA-12 | T55, T69, T121 |
| CA-13 | T56, T69, T121 |
| CA-14 | T118 |
| CA-15 | T48, T117 |
| CA-16 | T38, T48, T67 |
| CA-17 | T73, T82, T83 |
| CA-18 | T22, T62, T63, T116, T135 |
| CA-19 | T3, T61, T60 |
| CA-20 | T7, T74, T82, T83 |
| CA-21 | T46, T108, T109 |
| CA-22 | T108, T109, T124 |
| CA-23 | T2, T75 |
| CA-24 | T23, T47a |
| CA-25 | T40, T49, T41, T42, T45, T92 |
| CA-26 | T49, T65, T140, T146 |
| CA-27 | T47b, T67, T117 |
| CA-28 | T32 |
| CA-29 | T47b, T67 |
| CA-30 | T52, T57, T69, T121 |
| CA-31 | T54, T70, T121, T50 |
| CA-32 | T90, T58, T101, T98, T122 |
| CA-33 | T90, T51 |
| CA-34 | T91, T101 |
| CA-35 | T50, T51, T68 |
| CA-36 | T51 |
| CA-37 | T51, T58, T68, T122 |
| CA-38 | T10, T58, T99, T139 |
| CA-39 | T50, T68, T100, T122 |
| CA-40 | T98, T68 |
| CA-41 | T25, T60, T66, T123 |
| CA-42 | T103, T123 |
| CA-43 | T104, T123 |
| CA-44 | T60, T104, T66, T123 |
| CA-45 | T75, T82, T83 |
| CA-46 | T6, T9, T62 |
| CA-47 | T8, T11, T74, T82, T93, T132, T83 |
| CA-48 | T72, T74, T125 |
| CA-49 | T59, T100, T122 |
| CA-50 | T43, T44, T58, T59, T99, T68 |
| CA-51 | T76, T77, T112, T83 |
| CA-52 | T79 |
| CA-53 | T74, T82, T131, T83 |
| CA-54 | T33, T109, T124 |
| CA-55 | T55, T52, T69 |
| CA-56 | T47b, T176 |
| CA-57 | T29 |
| CA-58 | T67, T51 |
| CA-59 | T62, T112 |
| CA-60 | T22, T63, T136 |
| CA-61 | T98 |
| CA-62 | T29 |
| CA-63 | T31 |
| CA-64 | T31 |
| CA-65 | T18, T30, T31 |
| CA-66 | T28 |
| CA-67 | T4, T90 |
| CA-68 | T4, T90 |
| CA-69 | T50, T51, T122 |
| CA-70 | T13 |
| CA-71 | T104, T105 |
| CA-72 | T29 |
| CA-73 | T4, T6, T9, T127, T129 |
| CA-74 | T4, T6, T9, T90, T101 |
| CA-75 | T4, T6 |
| CA-76 | T40, T41, T42 |
| CA-77 | T129, T64 |
| CA-78 | T128, T36 |
| CA-79 | T138 (removed) |
| CA-80 | T49, T65, T115 |
| CA-81 | T121 |
| CA-82 | T139 |
| CA-83 | T141, T147 |
| CA-84 | T149, T150, T152 |
| CA-85 | T146 |
| CA-86 | removed |
| CA-87 | T143, T147 |
| CA-88 | T145, T146, T68 |
| CA-91 | T161, T147 |
| CA-92 | T163, T166, T123 |
| CA-93 | T164, T114, T123 |
| CA-94 | T162, T165, T166, T147, T123 |
| CA-95 | T200, T186, T187 |
| CA-96 | T186, T248 |
| CA-97 | T194, T200, T202 |
| CA-98 | T186, T187 |
| CA-99 | T194, T200, T187 |
| CA-100 | T190, T199 |
| CA-101 | T192, T193, T202 |
| CA-102 | T197, T199 |
| CA-103 | T198, T199 |
| CA-104 | T197, T199 |
| CA-105 | T189, T202, T188 |
| CA-106 | T204, T205 |
| CA-107 | T213, T215, T216 |
| CA-108 | T213, T215, T219 |
| CA-109 | T213, T215 |
| CA-110 | T218, T219, T223, T225 |
| CA-111 | T220, T223 |
| CA-112 | T220, T223, T225 |
| CA-113 | T214, T223 |
| CA-114 | T218, T222 |
| CA-115 | T227, T230 |
| CA-116 | T228, T230, T232 |
| CA-117 | T229, T230, T232 |
| CA-118 | T235, T240 |
| CA-119 | T237, T238, T239 |
| CA-120 | T235, T240 |
| CA-121 | T237 |
| CA-122 | T234, T236 |
| CA-123 | T242, T243, T246 |
| CA-124 | T244, T245, T246 |
| CA-125 | T250, T201, T221, T223 |
| CA-126 | T215, T245 |
| CA-127 | T196 |
| CA-128 | T206 |
| CA-129 | T221, T224 |
| CA-130 | T231 |
| CA-131 | T198, T201 |
| CA-132 | T190, T191 |
| CA-133 | T185 |
| CA-134 | T178, T179 |
