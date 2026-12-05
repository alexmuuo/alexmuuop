-- PHASAKU Year 2 lineup position swap.
-- Abdul takes Lincoln's left-wing position; Lincoln takes Abdul's
-- left-central-midfield position.

begin;

-- Temporarily move Lincoln to the bench to satisfy the unique starting-slot index.
update public.squad_players
set position_slot = 'SUB',
    position_label = 'Midfielder',
    is_substitute = true
where id = '794763db-fd98-4b97-9f89-a2c69c62d704'
  and academic_year = 'Year 2'
  and player_name = 'Lincoln'
  and is_substitute = false;

update public.squad_players
set position_slot = 'LW',
    position_label = 'Left wing',
    is_substitute = false
where id = 'ac113efa-5c8b-43cf-be91-d3116070696e'
  and academic_year = 'Year 2'
  and player_name = 'Abdul'
  and is_substitute = false;

update public.squad_players
set position_slot = 'LCM',
    position_label = 'Left central midfield',
    is_substitute = false
where id = '794763db-fd98-4b97-9f89-a2c69c62d704'
  and academic_year = 'Year 2'
  and player_name = 'Lincoln'
  and is_substitute = true;

commit;
