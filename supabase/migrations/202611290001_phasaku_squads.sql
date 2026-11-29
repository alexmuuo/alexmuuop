-- PHASAKU squad registration
-- Public squad data deliberately excludes student registration numbers.

create table if not exists public.squad_players (
  id uuid primary key default gen_random_uuid(),
  academic_year text not null check (academic_year in ('Year 1', 'Year 2', 'Year 3', 'Year 4')),
  player_name text not null check (char_length(trim(player_name)) between 2 and 80),
  registration_number text not null check (char_length(trim(registration_number)) between 3 and 40),
  position_label text not null,
  position_slot text not null,
  is_substitute boolean not null default false,
  created_at timestamptz not null default now()
);

create unique index if not exists squad_players_year_registration_unique
  on public.squad_players (academic_year, lower(registration_number));

create unique index if not exists squad_players_starting_slot_unique
  on public.squad_players (academic_year, position_slot)
  where is_substitute = false;

create index if not exists squad_players_year_created_idx
  on public.squad_players (academic_year, is_substitute, created_at);

alter table public.squad_players enable row level security;

-- No direct table access: the public view and registration RPC are the only interfaces.
revoke all on public.squad_players from anon, authenticated;

create or replace view public.public_squad_players as
  select id, academic_year, player_name, position_label, position_slot,
         is_substitute, created_at
  from public.squad_players;

grant select on public.public_squad_players to anon, authenticated;

create or replace function public.register_squad_player(
  p_academic_year text,
  p_player_name text,
  p_registration_number text,
  p_position_label text,
  p_position_slot text,
  p_is_substitute boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
  v_id uuid;
  v_year text := trim(coalesce(p_academic_year, ''));
  v_name text := trim(coalesce(p_player_name, ''));
  v_reg text := upper(regexp_replace(trim(coalesce(p_registration_number, '')), '\\s+', '', 'g'));
  v_position text := trim(coalesce(p_position_label, ''));
  v_slot text := trim(coalesce(p_position_slot, ''));
begin
  if v_year not in ('Year 1', 'Year 2', 'Year 3', 'Year 4') then
    raise exception 'Choose a valid academic year.';
  end if;
  if char_length(v_name) < 2 or char_length(v_name) > 80 then
    raise exception 'Enter your full name (2–80 characters).';
  end if;
  if char_length(v_reg) < 3 or char_length(v_reg) > 40 then
    raise exception 'Enter a valid student registration number.';
  end if;
  if v_position = '' then
    raise exception 'Choose a playing position.';
  end if;

  perform pg_advisory_xact_lock(hashtext(v_year));

  if exists (
    select 1 from public.squad_players
    where academic_year = v_year and lower(registration_number) = lower(v_reg)
  ) then
    raise exception 'That registration number is already registered for this year.';
  end if;

  if coalesce(p_is_substitute, false) then
    select count(*) into v_count
    from public.squad_players
    where academic_year = v_year and is_substitute = true;
    if v_count >= 7 then
      raise exception 'The substitutes bench is full (7 players).';
    end if;
    v_slot := 'SUB';
  else
    if v_slot not in ('GK','LB','LCB','RCB','RB','CDM','LCM','RCM','LW','ST','RW') then
      raise exception 'That starting position is not valid.';
    end if;
    if exists (
      select 1 from public.squad_players
      where academic_year = v_year and position_slot = v_slot and is_substitute = false
    ) then
      raise exception 'That position has already been taken. Choose another available shirt.';
    end if;
  end if;

  insert into public.squad_players (
    academic_year, player_name, registration_number,
    position_label, position_slot, is_substitute
  ) values (
    v_year, v_name, v_reg, v_position, v_slot, coalesce(p_is_substitute, false)
  )
  returning id into v_id;

  return jsonb_build_object('id', v_id, 'message', 'You are in the squad.');
end;
$$;

revoke all on function public.register_squad_player(text,text,text,text,text,boolean) from public;
grant execute on function public.register_squad_player(text,text,text,text,text,boolean) to anon, authenticated;
