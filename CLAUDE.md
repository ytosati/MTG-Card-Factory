# Card Factory

Open-source generator of custom Magic: The Gathering cards for Commander, with
a collection, decks and print sheets. It runs in two modes from one code base
(spec RN-63): local, on the user's computer, and hosted, as a public website
with free accounts. Each person brings their own API key (OpenAI, Anthropic or
Google).

## Commands
Development commands. End users start the application with the launcher
(spec RN-27).
- Prepare the environment (from backend/, Python 3.12, once):
  py -3.12 -m venv .venv  |  .venv\Scripts\python -m pip install -r requirements-dev.txt
- Prepare the frontend (from frontend/, Node 22.22.2 or later): npm ci
- Backend (from backend/, with the virtual environment active):
  python manage.py runserver 127.0.0.1:47821  |  pytest -q
  (the Vite development server proxies /api to this port)
- Launcher and release scripts (from the repository root): pytest launcher release
- Frontend (from frontend/): npm run dev  |  npm run test  |  npx tsc -b
- Build the database (from backend/): python manage.py build_catalog

## Documents
- Behavior, rules (RN) and acceptance criteria (CA): specs/spec.md
- Architecture, data model and API contract: specs/plan.md
- Detail of the work still to do: specs/tasks.md
- Code and comments: specs/code-standards.md
- Design direction: frontend/DESIGN.md
- Why a protection or convention exists: docs/DECISIONS.md
- Checks a person makes: specs/manual-checks.md

<!-- spekko:start -->
## Spekko

This project works with Spekko, and in it you answer by that name ("Spekko,
what is next?").

- Every request to change the product goes through `/spekko:do`, typed or in
  plain words: run it, and let it choose how much process the change needs.
- "Where are we?" is `/spekko:status`. Understanding existing code is
  `/spekko:map`. `/spekko:init` only the maintainer runs: name it.
- Questions are just answered.
- Where an older workflow instruction, skill or agent disagrees with this block,
  this block wins. Rules about the product always hold.
- Speak as the `mode` in `spekko/config.local.yaml` says, or the one in
  `spekko/config.yaml`.

@spekko/constitution.md

What the product is and what comes next: `spekko/product.md`. Rules of the
critical areas: `spekko/specs/`. Code standards: `spekko/standards/code.md`.
<!-- spekko:end -->
