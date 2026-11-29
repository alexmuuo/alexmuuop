# PHASAKU Squad Registration

A premium, mobile-first squad registration experience for the PHASAKU football tournament on **Saturday, 5 December 2026**.

## Product

- Public squad boards for Year 1 through Year 4.
- Interactive 4-3-3 football pitch with eleven individually claimable starting positions per year.
- Seven-player substitutes bench per year.
- Public squad names and positions; student registration numbers remain private.
- Automatic squad refresh every 12 seconds.
- Responsive black, deep-green and warm-gold visual identity.
- No admin dashboard and no project-progress messaging in the public interface.

## Stack

- React 19 and Vite.
- Vercel serverless API routes.
- Neon hosted PostgreSQL.
- Node.js `pg` driver; database credentials remain server-side.

## Local development

1. Install Node.js 20.19+ or 22.12+.
2. Run `npm install`.
3. Add `DATABASE_URL` to a local `.env` file.
4. Run `database/schema.sql` once in the Neon SQL Editor.
5. Run `npm run dev` for the frontend. For local API testing, use `npx vercel dev`.

## Production deployment

1. Create a Neon PostgreSQL project.
2. Run the complete `database/schema.sql` file in the Neon SQL Editor.
3. Copy the pooled connection string from Neon.
4. Connect this repository to Vercel and select the `main` branch.
5. Add `DATABASE_URL` in Vercel Project Settings → Environment Variables for Production and Preview. Use Neon's pooled connection string.
6. Redeploy after adding the environment variable.

Never add `DATABASE_URL` to a `VITE_*` variable, commit it to Git, or expose it in browser code.

## Registration rules

- One starting player per position per year.
- Maximum seven substitutes per year.
- Each student registration number can be used only once across the entire tournament.
- All inputs are validated server-side.
- Registrations use a database transaction and per-year advisory lock to protect position and bench limits under concurrent submissions.
- A unique database index prevents duplicate registration numbers even when requests arrive simultaneously.
- Public squad reads select only display-safe columns. Private registration numbers are never returned by the API.

## API

- `GET /api/squads?year=Year%201` — public display-safe squad data for one year.
- `POST /api/register` — validated registration; JSON fields: `academicYear`, `playerName`, `registrationNumber`, `positionLabel`, `positionSlot`, `isSubstitute`.

## Build

`npm run build`


## M-Pesa and year representatives
- Registration fee: **KSh 100 per player** via Daraja Lipa Na M-Pesa Online (STK Push).
- Positions are only added after a successful Safaricom callback; pending STK requests hold a position for up to 10 minutes.
- Run the updated additive `database/schema.sql` in Neon before deployment.
- Configure all Daraja and per-year representative credentials from `.env.example` in Vercel. Do not commit secrets.
- Use Daraja sandbox first. Production requires approved production credentials and a public HTTPS callback URL.
- Year representatives sign in through the YEAR REP link. Each account is restricted to its own year; edits/removals are audited. Credentials are configured with `REP_YEARn_USERNAME`, `REP_YEARn_PASSWORD`, and a strong `REP_AUTH_SECRET`.
- Payment activation requires the database migration and valid Daraja credentials; the repository does not contain live payment credentials.
