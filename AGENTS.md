# AGENTS.md

MartenChat: end-to-end-encrypted chat. SvelteKit 3 + Svelte 5 on **Bun** (adapter-bun), Postgres via **Prisma 8 (RC)**, Redis for sessions, Tailwind v4. Playwright end-to-end tests in `tests/`.

## Toolchain

- Use `bun` / `bun run` / `bunx`, not npm/yarn/pnpm; lockfile is `bun.lock`, `.npmrc` has `engine-strict=true`. Runtime must be Bun (`Bun.password`, `redis`/`SHA256` from `"bun"`, `@types/bun`, `node:*` compat only); deployed with `@sveltejs/adapter-bun`.
- No `svelte.config.js`; SvelteKit config is passed to `sveltekit()` in `vite.config.ts`. `prepare` runs `svelte-kit sync` to regenerate `.svelte-kit`.
- Svelte 5 runes are **forced** project-wide (`compilerOptions.runes`, node_modules exempt); `experimental.async` and `experimental.remoteFunctions` are on. Use `.svelte.ts` / `.svelte.js` for `$state` outside components (e.g. `src/lib/client/keys.svelte.ts`).
- `#lib` maps to `src/lib` (`#lib/*` → `src/lib/*`); imports use `#lib/...` **with explicit `.ts` extension** (e.g. `#lib/server/sessions.ts`). Bare `#lib` maps to `src/lib/index.js`, which does not exist.
- `import "temporal-polyfill/global"` provides global `Temporal`; already imported in `src/hooks.server.ts` and `src/prisma/db.ts`. Prisma uses `Timestamptz` / `temporal.updatedAtString()`.

## Commands

- `bun run dev` (Vite dev, port 5173), `bun run build`, `bun run preview`.
- `bun run check` = `svelte-kit sync && svelte-check --tsconfig ./tsconfig.json`; `check:watch` for watch mode. Currently clean.
- `bun run test:e2e` (`playwright test`) runs the end-to-end tests against an isolated environment (embedded Postgres, in-memory Redis stand-in, fake CDN; `tests/support/server.ts`). One worker; run with `nice` to keep resource usage down. `tests/support/restart.sh` rebuilds and starts that environment in the background, `tests/support/stop-server.sh` stops it.
- `bun run lint` = `eslint .`. Prettier formatting checks are **intentionally excluded from lint** — the repo is not Prettier-clean (many committed files fail `prettier --check`), and formatting is prohibited, so do not add `prettier --check` back to lint. `bun run format` (`prettier --write .`) still exists but **do not run it** (see next bullet).
- Verification order: `lint` → `check` → `build`. **Formatting is strictly prohibited**: never run `bun run format`, `prettier --write`, or any formatter / write-mode tooling — they rewrite whole files and pollute diffs, making real changes hard to review. `bun run check` remains a valid gate, followed by the Playwright tests for behaviour changes.
- `docker compose` (`compose.yaml`): `app` + `redis` services; app reads `.env`, gets `REDIS_URL=redis://redis:6379`. Dockerfile is Bun multi-stage (`dev` / `builder` / `prod`, prod runs `bun ./build/index.js`, port 3000).

## Prisma

- Schema is Prisma 8 "contract" PSL at `src/prisma/contract.prisma`; config `prisma.config.ts` (loads `dotenv/config`, reads `POSTGRES_URL`, contract `src/prisma/contract.prisma`, generated output `src/prisma/`).
- After editing the contract run `bun run contract:emit` (`prisma contract emit`) to regenerate `src/prisma/contract.json` + `src/prisma/contract.d.ts`. These artifacts are checked in and marked generated (`.gitattributes` `linguist-generated`); don't hand-edit.
- `db` in `src/prisma/db.ts` → `@prisma/orm-postgres` runtime; query `db.orm.public.<Model>...` (e.g. `.where().select().first()/.all()`, `.create()`, `.update()`, `.delete()`). Loads `dotenv/config`, uses `POSTGRES_URL`.
- On-disk migrations live in `migrations/` (`app/`, `snapshots/`). Prisma CLI `bunx prisma migration plan` then `bunx prisma db migrate`; `prisma db verify`; `prisma skills sync` for agent skills. Note `prisma` (8.0.0-rc.24) and `@prisma/orm-postgres` (rc.18) versions differ.
- Models: `User`, `Room`, `Topic`, `Membership`, `Message`, `Attachment`, `UserConnector`, `RoomConnector`, `RoomInvite`, `Report`, `RoomBan`, `JoinRequest`. Names/content are `Bytes` `*Encrypted`, not plaintext. `User.accountNumber` is 16 digits (`@unique`, check constraint); `uuid()` ids; connectors also have a unique 6-digit `code` (`generateConnectorCode` / `createWithConnectorCode` in `src/lib/server/random.ts`).
- New migrations: `bunx prisma migration plan --from <previous contract hash> --name <name>`, then `bunx prisma migration check`. Adding a required column to a table that may have rows needs `addColumnWithTemporaryDefault` instead of the generated `addRequiredColumnToEmptyTable`.
- Env: `.env` (gitignored) needs `POSTGRES_URL`, `REDIS_URL` and the `CLOUDINARY_*` variables, see `.env.example`. Postgres is **not** in `compose.yaml` (Redis only) and must be provided separately; `.env*` exceptions `.env.example` / `.env.test` in `.gitignore`.

## Architecture

- **E2EE**: server stores only encrypted blobs; crypto is client-side WebCrypto in `src/lib/client/crypto.ts`. PBKDF2-SHA256, 250k iterations, salts `auth` / `master`; `deriveAuthKey` (hex) is verified server-side with `Bun.password.verify` against `User.authKeyHash` (`Bun.password.hash`); `deriveMasterKey` → AES-GCM-256; AES-GCM with 12-byte IV prepended; RSA-OAEP 4096 (`SHA-256`); room keys wrapped per member (`roomKeyEncrypted`, symmetric/asymmetric wrapping). Keys live in memory only (`src/lib/client/keys.svelte.ts`, waiting on the master key with `Promise.withResolvers`). Size/char limits in `src/lib/limits.ts`, valibot schemas in `src/lib/schemas.ts` (`encryptedSchema`, `uuidSchema`, `nonEmptyString`, `sessionTokenSchema`).
- **API = SvelteKit remote functions** (`query`, `command`, `form`, `getRequestEvent` from `$app/server`) in `src/routes/api/*.remote.ts`, `src/routes/(main)/remote.ts`; `*.remote.ts` handlers run server-side; validate inputs with valibot; `error()` / `invalid()` / `redirect()` from `@sveltejs/kit`. `src/lib/server`, `src/prisma`, `src/hooks.server.ts` are server-only and must not be imported client-side; `src/lib/client`, `src/lib/components` run client-side.
- **Auth**: `hooks.server.ts` reads `sessionToken` cookie → Redis session → `event.locals.userId` / `locals.sessionToken` (`App.Locals`); 24h sessions in Redis (`session:<sha256(token)>`, `user_sessions:<userId>`, `src/lib/server/sessions.ts`, Bun `redis`, `SHA256.hash(token,'hex')`); `getLocals()` = `getRequestEvent().locals`. Unauthenticated requests to `(main)` routes → 303 `/auth`; logged-in `/auth` → `/`. Inside remote functions, re-check access yourself (`getLocals()`, `verifyTopicAccess` / `getMembership` in `src/lib/server/utils.ts`).
- **Routes**: `(main)` route group (protected; `account`, `room/[roomId]`, `room/[roomId]/[topicId]`), `/auth`, `/api` (remote functions, SSE `api/events`). Tailwind entry `src/routes/layout.css`.
- **Realtime**: in-process event bus (`publish` / `subscribe` in `src/lib/server/events.ts`, event types in `src/lib/live-events.ts`) streamed to clients over SSE (`src/routes/api/events/+server.ts`); the client (`LiveUpdates.svelte`) refreshes the affected queries. Events carry ids only, and membership ids rather than user ids. Single-process only (not Redis-backed).
- **Connectors**: a `UserConnector` code (6 digits) lets a room owner look up the user's public key and send a `RoomInvite`. A `RoomConnector` code is `<6 digits>.<secret>`: the digits find the connector, the secret (never sent to the server) derives the key wrapping the room key and a verifier (`src/lib/client/crypto.ts`).
- **Contract enforcement**: clients check decrypted data (`src/lib/contract.ts`, `src/lib/client/contract.ts`) and report violations; `src/lib/server/moderation.ts` tallies reports into room removals and platform bans.
- `src/lib/types.ts` derives types from remote functions (`Message`, `Room`, `Membership`, `Topics`, ...); `src/lib/limits.ts`, `schemas.ts`, `utils.ts`; `src/lib/server/random.ts` (16-digit account numbers, 6-digit connector codes).

## Style

- Prettier: **tabs**, single quotes, no trailing commas, `printWidth: 100`, `prettier-plugin-svelte`, `prettier-plugin-tailwindcss` (`tailwindStylesheet: ./src/routes/layout.css`, `@import 'tailwindcss'`, `@plugin '@tailwindcss/forms'`, no Tailwind config file). `.prettierignore` ignores `/static`, lockfiles. **Never run `bun run format` / `prettier --write`** — write code to match the existing style manually (tabs, single quotes, no trailing commas, `printWidth: 100`).
- ESLint flat config (`eslint.config.js`): js + typescript-eslint recommended + svelte recommended + prettier; `no-undef` off on TS; `@typescript-eslint/no-unused-vars` error with `^_` prefix exemption; `svelte/prefer-svelte-reactivity` is active (disable per-line with `eslint-disable-next-line` + comment when intentional, see `keys.svelte.ts`); TS parser `ts.parser` for `.svelte`.
- TypeScript `strict`, `moduleResolution: bundler`, extends SvelteKit `$app/tsconfig`; JSON imports need `with { type: 'json' }`.
- `.svelte-kit/`, `build/`, `node_modules/` generated; `src/prisma/contract.json`, `contract.d.ts`, `migrations/snapshots/**` generated; don't commit `.env`. `README.md` documents features and setup; this file is the agent guidance. No other instruction files (`CLAUDE.md`, `.cursor/rules`, `opencode.json`) exist. CI is `.github/workflows/ci.yml` (GitHub Actions: lint → check → Playwright e2e on pushes and PRs to `main`).
