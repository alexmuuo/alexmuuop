-- PHASAKU Year 2 lineup adjustment.
-- Move Abdul into the vacant left-central-midfield slot and promote Lincoln
-- from the substitutes to Abdul's former left-wing starting position.
-- Applied to the phasaku Neon project on 2026-12-05.

begin;

update public.squad_players
set position_slot = 'LCM',
    position_label = 'Left central midfield'
where id = 'ac113efa-5c8b-43cf-be91-d3116070696e'
  and academic_year = 'Year 2'
  and player_name = 'Abdul'
  and is_substitute = false;

update public.squad_players
set position_slot = 'LW',
    position_label = 'Left wing',
    is_substitute = false
where id = '794763db-fd98-4b97-9f89-a2c69c62d704'
  and academic_year = 'Year 2'
  and player_name = 'Lincoln'
  and is_substitute = true;

commit;
