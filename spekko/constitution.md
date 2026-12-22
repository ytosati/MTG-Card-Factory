# Constitution

The rules every change respects. Work that would break one stops and asks.
Changing this file needs the maintainer's approval.

## Stack

- Backend (folder backend/): Python 3.12, Django, Django REST Framework.
  Model-view-serializer pattern plus services (business rules and writes) and
  selectors (read queries). Thin views; serializers only validate and shape data.
- Database: a single SQLite file under data/. No other database.
- Frontend (folder frontend/): React, TypeScript, Vite. The built frontend is
  served by the backend, so users do not need Node.
- LLM: LLM_PROVIDER (openai, anthropic or google), LLM_API_KEY and LLM_MODEL are
  set in .env. One factory returns the adapter for the chosen provider; call
  sites never branch on the provider.
- Images (optional): IMAGE_PROVIDER (openai or google), IMAGE_API_KEY and
  IMAGE_MODEL in .env. Without IMAGE_PROVIDER, art uses the LLM provider when it
  is image-capable. IMAGE_API_KEY may be empty when no image provider is set or
  it equals the text provider; LLM_API_KEY is then used. The same factory rule applies to image adapters.
- Port: APP_PORT in .env, default 47821. In local mode the server binds to
  127.0.0.1 and no setting changes the bind address. Hosted mode
  (CARDFACTORY_MODE=hosted, plan section 16) takes its address and hosts
  from the environment.
- Settings screen: in local mode it writes .env; in hosted mode the values
  stay in the person's browser and travel with each request that needs a
  provider (spec RN-71, RN-72).
- Saved data has an owner in both modes; local mode has one implicit user
  (plan section 16.2). Accounts use Django's own auth.
- Startup never calls a provider; keys are tried by the Status connection test
  and by generation.
- Images are stored as local files under data/; the SQLite database keeps their
  references.
- Tests: pytest with pytest-django (backend), Vitest (frontend). A fake provider
  stands in for text and image generation.
- Distribution: free and open source. No billing, advertising or telemetry.
  The hosted site runs the same code (plan section 16.7). The Windows release is a zip with a portable Python, the built
  frontend, a .env with a comment for each setting, and a double-click launcher
  that opens the browser. Building the release requires Node; running it does
  not. The GitHub repository is the download page (releases), the user guide
  (README) and the source code. A clone has a Windows start file that prepares
  everything on the first run, downloading the built frontend from the matching
  GitHub release (spec RN-45).
- Approved for distribution: the official embeddable Python package, waitress as
  the server, and a launcher run with pythonw.exe (no console window). Django
  serves the built frontend's static files. No image library: providers
  generate images and the browser displays them.

## Rules

### Never negotiable

- The user's API keys (text and image) are never written to the database, a
  log, an error message or a response, and are never sent from the
  application to the browser. In local mode they live only in .env, read in
  one place and written only by the Settings service. In hosted mode they
  live only in the person's browser; the server holds a received key in
  memory until its job ends and stores it nowhere.
- In local mode the server listens only on the local machine.
- In hosted mode every saved item belongs to one account, and no account
  can read or change another's.
- The hosted site is free: no payment, survey or subscription for any
  feature, and it shows the fan content notice on every screen.
- The repository contains no Scryfall data, no Comprehensive Rules text, and no
  card images or frames. The only images allowed are the classic mana symbols
  in frontend/src/assets/mana (spec RN-02).
- Card validators are deterministic code and never call a provider. The power
  indicator is an assessment by the text model, not a validator.
- All data access goes through the ORM or parameters. Never SQL built from text.
- The application contacts only the data sources (Scryfall and the
  Comprehensive Rules), the configured providers and, in hosted mode, the
  service that sends account emails. After the database build, Scryfall is
  contacted only to refresh the database and to download the image of a
  chosen base card. The
  start file of a clone also downloads, when preparing and only what is missing
  or changed (spec RN-45), Python and the dependencies from their official
  sources and the built frontend from the project's GitHub releases.
- The browser loads images of custom cards only from the application, images
  of existing printings from the data source's image service, and community
  art from its own hosts (spec RN-33). No font, script or style sheet comes
  from outside the application.
- No new dependency without approval: every dependency weighs on the install.

### Language and tone

- Write everything in English: code, identifiers, comments, tests, documentation, specs (spec,
  plan, tasks), commit messages, UI text, error messages, LLM prompts, and agent
  and skill files.
- Generated cards are in English (default) or Portuguese (Brazil), both with
  full rules validation (spec RN-30).
- Repository content is public and professional. It describes the project only:
  no first person, no personal context, no references to how the work was
  organized (specs/code-standards.md).

### Behavior and documents

- `specs/spec.md` describes the behavior; a delivery that changes it updates it
  on the same branch. Read it by ID (RN, CA) or heading, never whole.
- IDs of the spec are stable: a new rule or criterion takes a new ID, and a
  removed one is never reused.
- `specs/plan.md` describes the architecture and the API contract, under the
  same rule.
- A request that a provider refuses is never rewritten to get around the
  refusal.
- A rule of a critical area goes to `spekko/specs/` when a delivery first
  changes it, citing its RN.
- Decisions that are costly to change, and why a protection exists, are
  recorded in `docs/DECISIONS.md`, in place of `spekko/decisions.md`.
- An open question of the spec ("Open questions" and `[DECIDE]`) is answered by
  the maintainer before the delivery that depends on it.
- A check that only a person can make (a real key, a clean Windows machine, a
  printed sheet) is a step of `specs/manual-checks.md`, and is never reported
  as passed by the agent.
- v1 and v2 are done as "Definition of done" of `specs/spec.md` says.

### Tests and data

- Tests never touch the network or a real provider. They use the fake provider
  and fictional cards written by hand.
- What to test follows the Testing policy of `specs/tasks.md`.
- Stored JSON formats only gain keys (plan section 7).
- Every change of a model comes with its migration.
- Data folders made by development builds are disposable. Before the first
  public release, the migrations are replaced by one initial migration per app
  (T125); from that release on, an applied migration is never edited.
- Provider calls with a real key cost money: they are run only with the
  maintainer's yes.

### Interface

- A screen meets the Design bar of `specs/tasks.md`, the direction of
  `frontend/DESIGN.md` and the Interface section of `specs/code-standards.md`.
- No code, asset or data is copied from another project, except pixel-art
  effects from pixelfx (MIT), kept under `frontend/src/vendor/pixelfx/` with
  their license and notice.

### Versions

- `VERSION` holds the application version in Semantic Versioning
  (`MAJOR.MINOR.PATCH`).
- A release tag is `v` followed by `VERSION` (for example `v1.2.0`), and the
  `frontend-dist` asset of that release carries the same version (spec RN-45).
- `VERSION` changes in the commit that prepares a release, never on its own.
- Merging into `main` deploys nothing today. When the hosted release changes
  that, saving asks first.

## Critical areas

What each area in `spekko/config.yaml` must always guarantee.

- **api-keys:** a person's key never leaves the place the never negotiable
  rules give it: not in the database, a log, an error, a response, a URL, a
  prompt or the repository, and never from the application to the browser
  (RN-05, RN-06, RN-08, RN-71, RN-72).
- **accounts-and-ownership:** every saved item has one owner; another person's
  item is answered as if it did not exist; about a person, only what RN-93
  lists is stored (RN-64 to RN-67, RN-92, RN-93). Local mode has one implicit
  owner.
- **card-validators:** the same card always gets the same verdict, from pure
  code with no provider, network or write, and every rejection names its cause
  (RN-16 to RN-20, RN-57).

## Dependencies

No new dependency without approval, given in the plan. Approved so far:

- Runtime (approved): Django, Django REST Framework, waitress; embeddable Python
  for the zip.
- Development: pytest, pytest-django (backend); Vite, TypeScript, React, Vitest,
  jsdom, @testing-library/react, @types/react and @types/react-dom (frontend,
  approved for T9). JSX is compiled by Vite's own esbuild, with no React
  plugin. Further testing helpers need approval in the task that first needs them.
- Versions: Python 3.12 (development and the embeddable package); Django 5.2
  LTS; Node 22.22.2 or later for frontend development, tests and the release
  build (required by jsdom), declared in `engines` of `frontend/package.json`.
- Not added: SDKs of the providers, `python-dotenv`, an image library, a router
  library (the frontend uses a small hash-based switch), a task queue (jobs run
  in a thread pool inside the process), an animation library, a component or
  icon library, and fonts from a CDN (the interface uses CSS transitions and
  local files; specs/code-standards.md, Interface).
