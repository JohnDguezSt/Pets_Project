-- Desparasitar: qué protege, sus fechas, sus versiones, quién lo ve y sus avisos.
begin;
select plan(24);

insert into auth.users (id, email) values
  ('a0000000-0000-4000-8000-00000000000a', 'ana@example.test'),
  ('b0000000-0000-4000-8000-00000000000b', 'beto@example.test');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a0000000-0000-4000-8000-00000000000a", "role": "authenticated"}', true);
select set_config('tests.max', public.create_animal('Max', (select id from public.taxa where slug = 'perro'))::text, true);
select set_config('tests.rec', public.record_health(current_setting('tests.max')::uuid, 'parasite', '2026-12-01', 'day', null,
  '{"form": "tablet", "product": "  Pastilla X ", "lasts": "m1", "targets": [
    {"target": "worms", "next_due_on": "2027-03-01", "next_due_suggested": true},
    {"target": "fleas_ticks", "next_due_on": "2027-01-01"}]}')::text, true);

select results_eq(
  $$ select form, product, lasts from public.health_record_parasites where record_id = current_setting('tests.rec')::uuid $$,
  $$ values ('tablet'::text, 'Pastilla X'::text, 'm1'::text) $$, 'Guarda qué se le dio');
select results_eq(
  $$ select target, next_due_on, next_due_suggested from public.health_record_protections where record_id = current_setting('tests.rec')::uuid order by target $$,
  $$ values ('fleas_ticks'::text, date '2027-01-01', false), ('worms', date '2027-03-01', true) $$, 'Cada protección lleva su fecha');

select throws_ok($$ select public.record_health(current_setting('tests.max')::uuid, 'parasite', '2026-12-01', 'day', null, '{"form": "tablet", "targets": []}') $$,
  '22023', null, 'Hay que decir contra qué');
select throws_ok($$ select public.record_health(current_setting('tests.max')::uuid, 'parasite', '2026-12-01', 'day', null, '{"form": "tablet"}') $$,
  '22023', null, 'Sin la lista tampoco');
select throws_ok($$ select public.record_health(current_setting('tests.max')::uuid, 'parasite', '2026-12-01', 'day', null, '{"form": "tablet", "targets": [{"target": "otra"}]}') $$,
  '23514', null, 'Solo lo que la app conoce');
select throws_ok($$ select public.record_health(current_setting('tests.max')::uuid, 'parasite', '2026-12-01', 'day', null, '{"form": "magia", "targets": [{"target": "worms"}]}') $$,
  '23514', null, 'La forma debe ser válida');
select throws_ok($$ select public.record_health(current_setting('tests.max')::uuid, 'parasite', '2026-12-01', 'day', null, '{"form": "tablet", "targets": [{"target": "worms", "next_due_on": "2026-12-01"}]}') $$,
  '22008', null, 'La próxima es después');
select lives_ok($$ select public.record_health(current_setting('tests.max')::uuid, 'parasite', '2026-11-01', 'day', null, '{"form": "syrup", "targets": [{"target": "worms", "next_due_suggested": true}]}') $$,
  'La fecha puede faltar');

-- Avisos
select lives_ok($$ select public.set_reminder('archive', null, current_setting('tests.rec')::uuid, null, array['fleas_ticks']) $$, 'Se archiva el aviso de una protección');
select results_eq($$ select target, due_on, archived_at is not null from public.reminder_states $$,
  $$ values ('fleas_ticks'::text, date '2027-01-01', true) $$, 'El de la otra no cambia');
select lives_ok($$ select public.set_reminder('snooze', p_record_id => current_setting('tests.rec')::uuid, p_until => now() + interval '1 day', p_targets => array['worms', 'fleas_ticks']) $$, 'Se posponen las dos juntas');
select is((select count(*)::int from public.reminder_states where snoozed_until is not null), 2, 'Las dos quedan pospuestas');
select throws_ok($$ select public.set_reminder('read', null, current_setting('tests.rec')::uuid, null, array['heartworm']) $$, '42501', null, 'Sin esa protección no hay aviso');
select throws_ok($$ select public.set_reminder('read', null, current_setting('tests.rec')::uuid) $$, '42501', null, 'Hay que decir de cuál es');
select set_config('tests.vac', public.record_health(current_setting('tests.max')::uuid, 'vaccine', '2026-03-12', 'day', null, '{"vaccine_name": "Rabia", "next_due_on": "2027-03-12"}')::text, true);
select lives_ok($$ select public.set_reminder('read', null, current_setting('tests.vac')::uuid) $$, 'Las vacunas siguen igual');

-- Corregir
select lives_ok($$ select public.correct_health(current_setting('tests.rec')::uuid, '2026-12-01', 'day', null,
  '{"form": "pipette", "targets": [{"target": "fleas_ticks", "next_due_on": "2027-01-05"}]}') $$, 'Se corrige');
select results_eq($$ select target, next_due_on from public.health_record_protections where record_id = current_setting('tests.rec')::uuid $$,
  $$ values ('fleas_ticks'::text, date '2027-01-05') $$, 'Queda solo lo corregido');
select is((select jsonb_array_length(data -> 'details' -> 'targets') from public.health_record_versions where record_id = current_setting('tests.rec')::uuid), 2, 'La versión anterior conserva las dos');
select lives_ok($$ select public.set_reminder('read', null, current_setting('tests.rec')::uuid, null, array['fleas_ticks']) $$, 'El aviso vale para la fecha nueva');
select results_eq($$ select due_on, archived_at is null from public.reminder_states where record_id = current_setting('tests.rec')::uuid $$,
  $$ values (date '2027-01-05', true) $$, 'Lo de la fecha anterior ya no cuenta');

-- Permisos
select throws_ok($$ update public.health_record_protections set next_due_on = null $$, '42501', null, 'Nadie las cambia directamente');
select throws_ok($$ insert into public.health_record_parasites (record_id, form) values (current_setting('tests.vac')::uuid, 'tablet') $$, '42501', null, 'Ni las agrega');
select set_config('request.jwt.claims', '{"sub": "b0000000-0000-4000-8000-00000000000b", "role": "authenticated"}', true);
select is((select count(*)::int from public.health_record_parasites) + (select count(*)::int from public.health_record_protections), 0, 'Otra persona no las ve');
select throws_ok($$ select public.set_reminder('read', null, current_setting('tests.rec')::uuid, null, array['fleas_ticks']) $$, '42501', null, 'Ni toca sus avisos');

select * from finish();
rollback;
