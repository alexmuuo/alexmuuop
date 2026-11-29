# PHASAKU Campus Cup

A public, mobile-first tournament squad website for the PHASAKU football tournament on **Saturday, 5 December 2026**.

## What it does

- Public visitors can view Year 1–Year 4 squads, player names, positions, the 4-3-3 pitch and substitutes bench without signing in.
- Four class representative accounts can manage only their own year's squad.
- Representatives can add, edit and remove players in their year group.
- Each year has eleven unique starting positions and a maximum of seven substitutes.
- Squad changes are recorded in an audit log.
- Student registration numbers and payment information are not collected.
- No payments, M-Pesa integration, public registration or super-admin dashboard.
- Squad boards refresh automatically every 12 seconds.

## Stack

- React 19 and Vite.
- Vercel serverless API routes.
- Neon PostgreSQL; the database connection remains server-side.

## Deploy / configure

1. Run `database/schema.sql` in the Neon SQL Editor (safe to re-run).
2. Set `DATABASE_URL` in Vercel to the Neon pooled connection string.
3. Set `REP_AUTH_SECRET` to a long random secret (at least 32 random bytes).
4. Set the four `REP_YEARn_PASSWORD` environment variables to the supplied representative passwords.
5. Redeploy the Vercel project after setting the environment variables.

The usernames are fixed in the application:
- Year 1: `class rep yr1`
- Year 2: `class rep yr2`
- Year 3: `class rep yr3`
- Year 4: `class rep yr4`

Do not commit real passwords, database credentials or the representative signing secret.

## Database

The schema creates the squad and audit tables. Existing tournament squad data is preserved when the schema is re-run. Public API responses contain only display-safe player fields. The representative API verifies a signed, expiring token and scopes every read/write/delete to the academic year embedded in that token.

## API

- `GET /api/squads?year=Year%201` — public squad data.
- `POST /api/rep-login` — representative sign-in.
- `GET /api/rep-manage` — list the signed-in representative's squad.
- `POST /api/rep-manage` — add a player.
- `PATCH /api/rep-manage` — edit a player.
- `DELETE /api/rep-manage` — remove a player.

## Build

`npm install`
`npm run build`
