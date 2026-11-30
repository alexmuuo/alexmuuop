# PHASAKU Campus Cup

A public, mobile-first PHASAKU football tournament website for Saturday, 5 December 2026.

## Public website

- Public squad boards for Year 1, Year 2, Year 3 and the combined Year 4 & 5 team.
- Starting XI displayed on a 4-3-3 pitch and up to seven substitutes per team.
- Public Match Centre with upcoming fixtures, live matches, completed results, kick-off times, venues and match notes.
- Squad and fixture boards refresh automatically.

## Private management

- Four class representative accounts can manage only their own squad.
- The Tournament Admin account manages all fixtures: create, edit, publish scores, change status, and delete.
- Player and fixture changes are stored in Neon PostgreSQL.
- No public registration or payment information is collected.

## Stack

- React 19 and Vite.
- Vercel serverless API routes.
- Neon PostgreSQL; database credentials remain server-side.

## Vercel environment variables

Set these in the Vercel project's Production environment (and Preview if needed), then redeploy:

- `DATABASE_URL`: Neon pooled connection string.
- `REP_AUTH_SECRET`: long random secret (at least 32 random bytes), used to sign representative and admin sessions.
- `REP_YEAR1_PASSWORD`, `REP_YEAR2_PASSWORD`, `REP_YEAR3_PASSWORD`, `REP_YEAR4_PASSWORD`: representative passwords. The combined Year 4 & 5 representative uses `REP_YEAR4_PASSWORD`.

Never commit real passwords, database credentials or signing secrets.

## Database setup

Run `database/schema.sql` in the Neon SQL Editor. It is safe to re-run. It migrates existing Year 4 squad and audit rows to Year 4 & 5 without deleting them, creates the fixtures and admin tables, and seeds the initial admin only if that username does not already exist. Re-running the schema will not reset a changed admin password.

## Representative accounts

- Year 1: `class rep yr1`
- Year 2: `class rep yr2`
- Year 3: `class rep yr3`
- Year 4 & 5: `class rep yr4&5`

Representative passwords use the corresponding `REP_YEARn_PASSWORD` environment variable.

## Tournament admin

- Username: `tournamentadmin`.
- Password: the one-time initial password supplied to the project owner; the database stores only a salted PBKDF2 hash.
- The Tournament Admin button is beside Class Rep Login.
- Admin sessions expire after eight hours.

## API

- `GET /api/squads?year=Year%201` — public squad data.
- `POST /api/rep-login` — representative sign-in.
- `GET/POST/PATCH/DELETE /api/rep-manage` — representative-scoped squad management.
- `POST /api/admin-login` — tournament admin sign-in.
- `GET /api/fixtures` — public fixture list.
- `POST/PATCH/DELETE /api/fixtures` — protected fixture management.

## Build

```bash
npm install
npm run build
```
