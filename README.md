# PHASAKU Squad Registration

A mobile-first squad registration app for the PHASAKU football tournament on **Saturday, 5 December 2026**.

## Included

- Separate public squads for Year 1, Year 2, Year 3 and Year 4.
- Interactive 4-3-3 pitch: tap an open shirt to register as a starter.
- A seven-player substitutes bench for each year.
- Live squad updates through Supabase Realtime.
- Black and warm-gold visual theme with a realistic green football pitch.
- No admin dashboard.
- Student registration numbers are used for duplicate prevention but are stored separately and never exposed in public squad data.

## Run locally

1. Install Node.js 20.19+ or 22.12+.
2. Run `npm install`.
3. Copy `.env.example` to `.env`.
4. Add your Supabase project URL and anon key to `.env`.
5. Run the SQL in `supabase/migrations/202611290001_phasaku_squads.sql` in the Supabase SQL Editor.
6. Run `npm run dev`.

## Deploy

Deploy as a Vite project (Vercel works). Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in the deployment environment.

## Squad rules

Each academic year has eleven unique starting slots and up to seven substitutes. A registration number can only be used once within its academic year. The database enforces these limits atomically.

The public `squad_players` table contains only display-safe squad details. Student registration numbers are stored in `squad_player_private`, which has no public read access. All registrations go through the `register_squad_player` database function.
