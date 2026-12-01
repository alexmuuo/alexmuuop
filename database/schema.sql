-- PHASAKU tournament schema (Neon PostgreSQL).
-- Safe to re-run. Existing Year 4 squads are retained and become Year 4 & 5.

create extension if not exists pgcrypto;

create table if not exists public.squad_players (
 id uuid primary key default gen_random_uuid(),
 academic_year text not null,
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

create table if not exists public.squad_rep_audit (
 id bigserial primary key,
 academic_year text not null,
 action text not null check (action in ('add_player','edit_player','remove_player')),
 player_id uuid,
 changed_by text not null,
 details jsonb not null default '{}'::jsonb,
 created_at timestamptz not null default now()
);

-- Migrate the existing Year 4 squad and audit history without deleting rows.
alter table public.squad_players drop constraint if exists squad_players_academic_year_check;
alter table public.squad_players drop constraint if exists squad_players_year_check;
update public.squad_players set academic_year='Year 4 & 5' where academic_year='Year 4';
alter table public.squad_players
 add constraint squad_players_academic_year_check
 check (academic_year in ('Year 1','Year 2','Year 3','Year 4 & 5'));

alter table public.squad_rep_audit drop constraint if exists squad_rep_audit_academic_year_check;
alter table public.squad_rep_audit drop constraint if exists squad_rep_audit_year_check;
update public.squad_rep_audit set academic_year='Year 4 & 5' where academic_year='Year 4';
alter table public.squad_rep_audit
 add constraint squad_rep_audit_academic_year_check
 check (academic_year in ('Year 1','Year 2','Year 3','Year 4 & 5'));

create unique index if not exists squad_players_starting_slot_unique
 on public.squad_players(academic_year,position_slot) where is_substitute=false;
create index if not exists squad_players_year_created_idx
 on public.squad_players(academic_year,is_substitute,created_at);
create index if not exists squad_rep_audit_year_created_idx
 on public.squad_rep_audit(academic_year,created_at desc);

create table if not exists public.tournament_fixtures (
 id uuid primary key default gen_random_uuid(),
 home_team text not null check (char_length(trim(home_team)) between 2 and 80),
 away_team text not null check (char_length(trim(away_team)) between 2 and 80),
 venue text,
 kickoff_at timestamptz not null,
 status text not null default 'upcoming'
   check (status in ('upcoming','live','completed','postponed','cancelled')),
 home_score integer check (home_score between 0 and 99),
 away_score integer check (away_score between 0 and 99),
 notes text,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 constraint tournament_fixtures_different_teams check (lower(trim(home_team)) <> lower(trim(away_team))),
 constraint tournament_fixtures_score_pair check ((home_score is null) = (away_score is null))
);
create index if not exists tournament_fixtures_kickoff_idx
 on public.tournament_fixtures(kickoff_at,created_at);

create table if not exists public.tournament_admins (
 username text primary key check (char_length(trim(username)) between 3 and 80),
 password_hash text not null,
 is_active boolean not null default true,
 created_at timestamptz not null default now()
);


-- Only server-side Vercel API routes connect with DATABASE_URL.
revoke all on public.squad_players from public;
revoke all on public.squad_rep_audit from public;
revoke all on public.tournament_fixtures from public;

-- One-time initial tournament admin account. ON CONFLICT preserves later password changes.
insert into public.tournament_admins (username,password_hash,is_active)
values ('tournamentadmin','pbkdf2_sha256$310000$8yxIP2U4txJTcdEYWKo08Q$u4rie1lBtnby9r0GVfH8eNGC7WtyTBJ7ao2X1KLxPnc',true)
on conflict (username) do nothing;
revoke all on public.tournament_admins from public;


-- Per-year representative-selected tactical formation.
create table if not exists public.squad_team_settings (
 academic_year text primary key check (academic_year in ('Year 1','Year 2','Year 3','Year 4 & 5')),
 formation text not null default '4-3-3' check (formation in ('4-3-3','4-4-2','4-2-3-1','4-1-4-1','3-5-2','3-4-3','5-3-2','5-4-1','4-3-2-1','4-5-1')),
 updated_at timestamptz not null default now()
);
insert into public.squad_team_settings (academic_year, formation) values ('Year 1','4-3-3'),('Year 2','4-3-3'),('Year 3','4-3-3'),('Year 4 & 5','4-3-3') on conflict (academic_year) do nothing;
revoke all on public.squad_team_settings from public;
