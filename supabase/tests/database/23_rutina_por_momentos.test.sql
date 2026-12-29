-- Rutinas varias veces al día: cada momento se marca aparte; la app anterior sigue guardando igual.
begin;
select no_plan();

insert into auth.users (id, email) values
  ('a0000000-0000-4000-8000-00000000000a', 'ana@example.test'),
  ('b0000000-0000-4000-8000-00000000000b', 'beto@example.test');

create function pg_temp.soy(p text) returns text language sql as $$
  select set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub',
    case p when 'ana' then 'a0000000-0000-4000-8000-00000000000a' else 'b0000000-0000-4000-8000-00000000000b' end)::text, true)
$$;
create function pg_temp.id(p text) returns uuid language sql as $$ select current_setting('tests.' || p)::uuid $$;
create function pg_temp.paseo(p jsonb) returns jsonb language sql as $$
  select jsonb_build_object('kind', 'walk', 'schedule', 'daily', 'starts_on', current_date) || p
$$;
create function pg_temp.marcas() returns text language sql as $$
  select coalesce(string_agg(moment, ',' order by moment), '') from public.routine_marks where routine_id = pg_temp.id('paseo')
$$;

set local role authenticated;
select pg_temp.soy('ana');
select set_config('tests.luna', public.create_animal('Luna', (select id from public.taxa where slug = 'perro'))::text, true);

select lives_ok($$ select set_config('tests.paseo', public.save_routine(null, array[pg_temp.id('luna')],
  pg_temp.paseo('{"at_times": ["19:00", "08:00", "19:00"]}'))::text, true) $$, 'Guarda un paseo dos veces al día');
select results_eq($$ select at_times, at_time from public.routines where id = pg_temp.id('paseo') $$,
  $$ values (array['08:00', '19:00']::time[], '08:00'::time) $$, 'en orden, sin repetir, y la primera donde siempre');
select throws_ok($$ select public.save_routine(null, array[pg_temp.id('luna')],
  pg_temp.paseo('{"at_times": ["08:00", "12:00", "16:00", "20:00"]}')) $$, '23514', null, 'Son tres como máximo');

select lives_ok($$ select public.mark_routine(pg_temp.id('paseo'), current_date, true, 'morning') $$, 'Marca la mañana');
select is(pg_temp.marcas(), 'morning', 'y solo la mañana');
select public.mark_routine(pg_temp.id('paseo'), current_date, true, 'night');
select public.mark_routine(pg_temp.id('paseo'), current_date, true, 'night');
select is(pg_temp.marcas(), 'morning,night', 'Cada momento lleva una marca');
select public.mark_routine(pg_temp.id('paseo'), current_date, false, 'morning');
select is(pg_temp.marcas(), 'night', 'y se quita por separado');
select is((select last_done_on from public.routines where id = pg_temp.id('paseo')), current_date, 'Con una basta para que cuente el día');
select public.mark_routine(pg_temp.id('paseo'), current_date, false);
select is(pg_temp.marcas(), '', 'Quitar el día quita todos sus momentos');
select is((select last_done_on from public.routines where id = pg_temp.id('paseo')), null, 'y ya no cuenta');
select throws_ok($$ select public.mark_routine(pg_temp.id('paseo'), current_date, true, 'ayer') $$, '23514', null, 'No hay otros momentos');

-- La app anterior: una sola hora y sin momento.
select public.save_routine(pg_temp.id('paseo'), array[pg_temp.id('luna')], pg_temp.paseo('{"at_time": "07:30"}'));
select results_eq($$ select at_times, at_time from public.routines where id = pg_temp.id('paseo') $$,
  $$ values (array['07:30']::time[], '07:30'::time) $$, 'Una sola hora se guarda como antes');
select public.save_routine(pg_temp.id('paseo'), array[pg_temp.id('luna')], pg_temp.paseo('{"at_time": null}'));
select results_eq($$ select at_times, at_time from public.routines where id = pg_temp.id('paseo') $$,
  $$ values ('{}'::time[], null::time) $$, 'y a cualquier hora también');
select public.mark_routine(pg_temp.id('paseo'), current_date);
select is(pg_temp.marcas(), 'day', 'Sin momento, vale por todo el día');

select pg_temp.soy('beto');
select throws_ok($$ select public.mark_routine(pg_temp.id('paseo'), current_date, true, 'night') $$, '42501', null, 'Otra persona no la marca');
select is(pg_temp.marcas(), '', 'ni ve sus marcas');
reset role;
set local role anon;
select throws_ok($$ select public.mark_routine(pg_temp.id('paseo'), current_date, true, 'night') $$, '42501', null, 'Sin sesión tampoco');

select * from finish();
rollback;
