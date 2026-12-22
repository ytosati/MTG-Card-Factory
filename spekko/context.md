# The system today

## What it is made of

A Django REST API over SQLite that serves a React application, started on
Windows by a double-click launcher. An idea goes from the Request screen to a
job, to the text provider, to the validators, and is saved as a card version.
Outside systems: OpenAI, Anthropic and Google (only through
`backend/providers/transport.py`) and Scryfall (only through
`backend/catalog/download.py`). Hosted mode, accounts and art are not built.

## Where things are

| Path | What it holds |
|---|---|
| `backend/api/` | routes, thin views, serializers, origin check, error envelope |
| `backend/core/` | configuration and keys, logs, jobs, startup, upgrade, watchdog, paths |
| `backend/catalog/` | reference database: download, import, search |
| `backend/providers/` | one adapter per provider, the factory, the fake used by tests |
| `backend/generation/` | pipeline, quick adjustments, prompts, search evaluation |
| `backend/validators/` | pure checks: mana cost, color identity, card type |
| `backend/cards/` | cards, versions, usage: services write, selectors read |
| `frontend/src/screens/` | one container per screen, its view, `copy.ts` and styles |
| `frontend/src/api/` | client, types, and contract samples written by the backend tests |
| `frontend/src/preview/` | development gallery (`#/preview`), kept out of the build |
| `launcher/`, `release/` | start of the zip; zip build, pinned downloads, content check |

The critical areas today: **api-keys** in `core/config.py`, `core/log_redaction.py`
and `providers/factory.py`, swept by `tests/test_sweep_keys_and_connections.py`;
**accounts-and-ownership** in `core/owners.py` and `cards/`, with
`tests/test_ownership.py`; **card-validators** in `validators/composition.py`,
with `tests/test_validators_*.py`.

## Commands

| Purpose | Command | Works | Time |
|---|---|---|---|
| Fast tests | `commands.test`: critical areas, generation, catalog search; frontend | yes, 1425 tests | 1.5 min |
| Whole suite | `commands.test_full`: backend 3447, launcher and release 223, frontend 449 | yes, in the CI | 3 min there, 20 here |
| Types, repository content, migrations | `commands.typecheck`, `lint` and `migrations` | yes | 15 s, 6 s, 1 min |
| Build | `npm run build`, which also refuses outside addresses | yes | 40 s |
| Audit | `npm audit --audit-level=high` | no, see below | 5 s |
| Application | `commands.run`, on port 5173 with the API behind it | yes | |

The whole suite in the CI: `tests.yml`, on every push; it is not run here.

## Already failing

From before Spekko. A fixed one leaves; a new one needs the maintainer's yes.

| What | Why | Where |
|---|---|---|
| `test_t6_ca75_startup_reads_the_port_once_and_never_blocks[invalid]` | the application takes more than its 60 s limit to start | only the setup computer |
| `test_rn40_checks_import_no_django_and_no_network` | a `sitecustomize` of that Python loads network modules first | only the setup computer |
| audit: `vite` 7.3.7, critical | a development server open to the network runs remote code; fixed in 7.3.8 | everywhere |
| audit: `parse5`, high | denial of service, through `jsdom` in the tests; fixed in 8.1.1 | everywhere |

## Conventions to follow

- The frontend branches on the fixed error codes of `core/errors.py`.
- The backend tests write the contract samples (`CARDFACTORY_UPDATE_CONTRACT=1`).
- Long work is a job, followed by polling (`hooks/useJob.ts`).

## Handle with care

- **Fields of a card version** are listed separately in `cards/services.py`,
  `generation/text.py` and `generation/adjust.py`, and read one by one in
  `ResultScreen.tsx`: a new field missing from one of them is lost (inferred).
- **Upgrade of a person's database** (`core/startup.py`): after a failed restore,
  a later start can replace the backup (T132).
- **Launcher** (`launcher/launch.py`): sensitive to order, tested with replaced
  parts. Most of `release/build_release.py` has no test.
- **Large, busy files:** `RequestView.tsx` (898 lines), `ResultScreen.tsx` (538).
- **Art slot:** `NightCard.tsx` already accepts an image but crops to a wide
  window, while generated art is a full card image (RN-44). The key sweep has
  no image provider case yet.
- **Jobs have no owner,** and a reloaded page stops following its job.
- **Unknown:** the upgrade and the start on a clean Windows computer (T83).
