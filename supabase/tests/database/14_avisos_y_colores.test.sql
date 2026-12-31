-- Avisos: cada persona solo ve y cambia los suyos, solo sobre animales con
-- vínculo, y nada de lo que hace toca la vacuna, la toma ni el tratamiento.
begin;
select plan(27);

insert into auth.users (id, email) values
  ('a0000000-0000-4000-8000-00000000000a', 'ana@example.test'),
  ('b0000000-0000-4000-8000-00000000000b', 'beto@example.test');

create function pg_temp.sesion(p_who text) returns void language sql as $$
  select set_config('request.jwt.claims', jsonb_build_object(
    'sub', case p_who when 'ana' then 'a0000000-0000-4000-8000-00000000000a' else 'b0000000-0000-4000-8000-00000000000b' end,
    'role', 'authenticated')::text, true);
$$;
create function pg_temp.id(p_name text) returns uuid language sql stable as
$$ select current_setting('tests.' || p_name)::uuid $$;
grant execute on all functions in schema pg_temp to authenticated;

set local role authenticated;
select pg_temp.sesion('ana');
select set_config('tests.max', public.create_animal('Max', (select id from public.taxa where slug = 'perro'))::text, true);
select set_config('tests.vacuna', public.record_health(pg_temp.id('max'), 'vaccine', current_date - 30, 'day', null,
  jsonb_build_object('vaccine_name', 'Rabia', 'next_due_on', current_date + 5))::text, true);
select set_config('tests.nota', public.record_health(pg_temp.id('max'), 'note', current_date, 'day', 'Bien')::text, true);
select set_config('tests.t', public.create_treatment(pg_temp.id('max'), jsonb_build_object(
  'medication', 'Gotas', 'dose_amount', 1, 'dose_unit', 'drops', 'schedule', 'interval', 'interval_hours', 12,
  'first_time', '08:00', 'duration_days', 3, 'starts_on', (now() at time zone 'America/Mazatlan')::date,
  'time_zone', 'America/Mazatlan'))::text, true);
select set_config('tests.toma', (select id from public.treatment_doses where treatment_id = pg_temp.id('t')
  order by scheduled_at limit 1)::text, true);
select set_config('tests.antes', (select jsonb_agg(d order by d.id) from public.treatment_doses d)::text, true);

-- Vacuna
select lives_ok($$ select public.set_reminder('read', p_record_id => pg_temp.id('vacuna')) $$, 'Marca como leído');
select isnt((select read_at from public.reminder_states where record_id = pg_temp.id('vacuna')), null, 'queda leído');
select lives_ok($$ select public.set_reminder('snooze', p_record_id => pg_temp.id('vacuna'), p_until => now() + interval '3 days') $$, 'Pospone');
select isnt((select read_at from public.reminder_states where record_id = pg_temp.id('vacuna')), null, 'posponer conserva «leído»');
select lives_ok($$ select public.set_reminder('archive', p_record_id => pg_temp.id('vacuna')) $$, 'Archiva');
select is((select count(*) from public.reminder_states), 1::bigint, 'un solo renglón por aviso');
select lives_ok($$ select public.set_reminder('restore', p_record_id => pg_temp.id('vacuna')) $$, 'Restaura');
select is((select archived_at from public.reminder_states), null, 'ya no está archivado');
select is((select next_due_on from public.health_record_vaccines where record_id = pg_temp.id('vacuna')),
  current_date + 5, 'La fecha de la vacuna no cambia');

-- Tomas
select lives_ok($$ select public.set_reminder('dismiss', array[pg_temp.id('toma')]) $$, 'Quita el aviso de una toma');
select is((select jsonb_agg(d order by d.id) from public.treatment_doses d)::text, current_setting('tests.antes'),
  'Las tomas quedan exactamente igual');

-- Entradas no válidas
select throws_ok($$ select public.set_reminder('borrar', array[pg_temp.id('toma')]) $$, '22023', null, 'Acción desconocida');
select throws_ok($$ select public.set_reminder('read') $$, '22023', null, 'Sin aviso');
select throws_ok($$ select public.set_reminder('read', array[pg_temp.id('toma')], pg_temp.id('vacuna')) $$, '22023', null, 'No las dos cosas');
select throws_ok($$ select public.set_reminder('snooze', array[pg_temp.id('toma')], p_until => now() - interval '1 hour') $$,
  '22008', null, 'No se pospone al pasado');
select throws_ok($$ select public.set_reminder('read', p_record_id => pg_temp.id('nota')) $$, '42501', null, 'Una nota no tiene aviso');
select throws_ok($$ insert into public.reminder_states (party_id, dose_id) values (private.current_party_id(), pg_temp.id('toma')) $$,
  '42501', null, 'No se escribe directamente en la tabla');

-- Otra persona
select pg_temp.sesion('beto');
select is((select count(*) from public.reminder_states), 0::bigint, 'Beto no ve los avisos de Ana');
select throws_ok($$ select public.set_reminder('archive', array[pg_temp.id('toma')]) $$, '42501', 'No encontramos este aviso', 'ni los de sus tomas');
select throws_ok($$ select public.set_reminder('archive', p_record_id => pg_temp.id('vacuna')) $$, '42501', 'No encontramos este aviso', 'ni los de sus vacunas');

-- Colores
select lives_ok($$ update public.parties set color_theme = 'mar' $$, 'Elige su combinación');
select throws_ok($$ update public.parties set color_theme = 'otro' $$, '23514', null, 'Solo combinaciones existentes');
select is((select show_animations from public.parties), null, 'Sin elegir, manda el dispositivo');
select lives_ok($$ update public.parties set show_animations = false $$, 'Quita las animaciones');
select pg_temp.sesion('ana');
select is((select color_theme from public.parties), 'laguna', 'La de Ana no cambió');
select is((select show_animations from public.parties), null, 'Ni sus animaciones');

set local role anon;
select throws_ok($$ select * from public.reminder_states $$, '42501', null, 'Sin sesión no se lee');
select * from finish();
rollback;
