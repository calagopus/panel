# Developing for Calagopus

Calagopus is a game server management panel rebuilt from the ground up in Rust, compatible with Pterodactyl/Pelican eggs and migration paths.

## Tech Stack

| Layer              | Technology                                   |
|--------------------|----------------------------------------------|
| Backend            | Rust, Axum, Tokio, SQLx                      |
| Frontend           | React 19, Mantine 9, Tailwind 4, Vite 8      |
| Database           | PostgreSQL (migrations via Drizzle)          |

## Prerequisites

- Rust (stable, ≥ 1.95.0)
- Node.js ≥ 24 and pnpm ≥ 11
- PostgreSQL
- Valkey or Redis

## Environment

Copy `.env.example` to `.env` and fill in:

```
DATABASE_URL=postgresql://postgres:password@localhost:5432/panel
REDIS_URL=redis://localhost
APP_ENCRYPTION_KEY=<random secret>
DATABASE_MIGRATE=true
PORT=8000
```

## Important Commands

### Backend

> [!NOTE]
> The frontend should be built at least once before compiling the backend. See [frontend](#frontend) for more info.

```bash
# Run the backend
cargo run

# When running the backend for the first time prepend SQLX_OFFLINE
# This will migrate the database, and bypass any schema checks during the build process
SQLX_OFFLINE=true cargo run

# Run the all-in-one binary
OCI_CONTAINER=official-aio cargo run -p panel-rs-aio

# Database migrator
cargo run -p database-migrator -- migrate
```

### Frontend

```bash
cd frontend

# Start dev server
pnpm dev

# Start dev server without a backend
pnpm dev:mock

# Production build
pnpm build

# Lint & format check
pnpm lint
pnpm fmt:check

# Lint & format fix
pnpm lint:fix
pnpm fmt
```

### Frontend without a backend

`pnpm dev:mock` starts the dev server with a mock backend in place of the real one, so neither the panel, a database, nor Wings has to run:

```bash
cd frontend
pnpm dev:mock
```

Log in with the password `password`. Every one-time code is `123456`, and emails are printed to the terminal.

| User      | What it is for                                                             |
| --------- | -------------------------------------------------------------------------- |
| `admin`   | Administrator that owns most servers                                       |
| `alex`    | Regular user with an own server, one as a subuser and one through a team   |
| `support` | User whose role grants read-only access to parts of the admin area         |
| `banned`  | Suspended user                                                             |

- All state lives in memory. It is back to the seed data in `vite-plugins/mock-backend/seed/` whenever the dev server restarts, logins survive that.
- `crash` as a console command makes the server crash. "Creative Build" asks to accept the EULA when it starts.
- To get to the setup wizard, run this in the browser console while logged in as `admin`, then reload. Finishing the wizard leads back to the panel.

  ```js
  await fetch('/api/admin/settings', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ oobe_step: 'configuration' }),
  });
  ```

- Input is validated less strictly than by the real backend. Permissions are read from `backend/src/routes/api`, the few that depend on the content of a request are not all checked. Test against the real one before you rely on either. xz, bzip2, lz4, lzip and 7z archives contain a plain tar.
- The mock is only loaded by `dev:mock`. `pnpm dev` and production builds never include it.

A new endpoint belongs into the matching file in `vite-plugins/mock-backend/routes/`. Requests without one fail with `404 route not found`. `pnpm test:mock` lists the calls in `src` that have no endpoint yet, and checks that the mock has none the backend lacks.

### Rule validator WASM

The admin egg variable rules editor validates rules in the browser with a WASM build of `rule-validator`. The generated package is committed in `frontend/src/wasm/rule-validator/`, so normal builds never compile it, and the frontend still builds and works without it (the admin pages fall back to plain inputs).

After changing anything in `rule-validator` or `rule-validator-wasm`, regenerate it, or the `check:rule-validator-wasm` CI step fails:

```bash
# One-time setup
rustup target add wasm32-unknown-unknown
cargo install wasm-pack

cd frontend

# Regenerate the package
pnpm build:rule-validator-wasm

# Check it matches the Rust sources
pnpm check:rule-validator-wasm
```
