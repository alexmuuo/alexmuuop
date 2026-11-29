-- PHASAKU production PostgreSQL schema for Neon.
-- Run once in the Neon SQL Editor. Student registration numbers are private.
create extension if not exists pgcrypto;
create table if not exists public.squad_players (
 id uuid primary key default gen_random_uuid(),
 academic_year text not null check (academic_year in ('Year 1','Year 2','Year 3','Year 4')),
 player_name text not null check (char_length(trim(player_name)) between 2 and 80),
 position_label text not null,
 position_slot text not null,
 is_substitute boolean not null default false,
 created_at timestamptz not null default now(),
 constraint squad_players_valid_slot check (
  (is_substitute and position_slot='SUB' and position_label in ('Goalkeeper','Defender','Midfielder','Forward'))
  or (not is_substitute and (
   (position_slot='GK' and position_label='Goalkeeper') or
   (position_slot='LB' and position_label='Left back') or
   (position_slot='LCB' and position_label='Left centre back') or
   (position_slot='RCB' and position_label='Right centre back') or
   (position_slot='RB' and position_label='Right back') or
   (position_slot='CDM' and position_label='Defensive midfield') or
   (position_slot='LCM' and position_label='Left central midfield') or
   (position_slot='RCM' and position_label='Right central midfield') or
   (position_slot='LW' and position_label='Left wing') or
   (position_slot='ST' and position_label='Striker') or
   (position_slot='RW' and position_label='Right wing')
  ))
 )
);
create table if not exists public.squad_player_private (
 player_id uuid primary key references public.squad_players(id) on delete cascade,
 registration_number text not null
);
create unique index if not exists squad_player_private_registration_unique on public.squad_player_private(registration_number);
create unique index if not exists squad_players_starting_slot_unique on public.squad_players(academic_year,position_slot) where is_substitute=false;
create index if not exists squad_players_year_created_idx on public.squad_players(academic_year,is_substitute,created_at);
-- Only the server-side Vercel API connects with DATABASE_URL.
revoke all on public.squad_players from public;
revoke all on public.squad_player_private from public;

-- PHASAKU payments and representative audit (safe to re-run).
create table if not exists public.squad_payment_attempts (
 id uuid primary key default gen_random_uuid(),
 academic_year text not null check (academic_year in ('Year 1','Year 2','Year 3','Year 4')),
 player_name text not null, registration_number text not null, phone_number text not null,
 position_label text not null, position_slot text not null, is_substitute boolean not null default false,
 amount integer not null default 100 check(amount=100), merchant_request_id text, checkout_request_id text unique,
 mpesa_receipt text unique, status text not null default 'pending' check(status in ('pending','paid','failed','expired')),
 result_description text, created_at timestamptz not null default now(),
 expires_at timestamptz not null default now()+interval '10 minutes', paid_at timestamptz,
 player_id uuid references public.squad_players(id) on delete set null
);
create index if not exists squad_payment_attempts_status_expiry_idx on public.squad_payment_attempts(status,expires_at);
create unique index if not exists squad_payment_pending_start_slot_unique on public.squad_payment_attempts(academic_year,position_slot) where status='pending' and is_substitute=false;
create unique index if not exists squad_payment_paid_reg_unique on public.squad_payment_attempts(registration_number) where status='paid';
create table if not exists public.squad_rep_audit (
 id bigserial primary key, academic_year text not null, action text not null, player_id uuid,
 changed_by text not null, details jsonb not null default '{}'::jsonb, created_at timestamptz not null default now()
);
revoke all on public.squad_payment_attempts from public;
revoke all on public.squad_rep_audit from public;
