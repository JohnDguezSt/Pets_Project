-- Qué incluye una vacuna combinada: se guarda, se corrige y las versiones lo conservan.
begin;
select plan(9);

insert into auth.users (id, email) values
  ('a0000000-0000-4000-8000-00000000000a', 'ana@example.test'),
  ('b0000000-0000-4000-8000-00000000000b', 'beto@example.test');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a0000000-0000-4000-8000-00000000000a", "role": "authenticated"}', true);
select set_config('tests.max', public.create_animal('Max', (select id from public.taxa where slug = 'perro'))::text, true);

select set_config('tests.vac', public.record_health(current_setting('tests.max')::uuid, 'vaccine', '2026-03-12', 'day', null,
  '{"vaccine_name": "Múltiple", "administered_by": "Clínica", "components": ["distemper", "lepto"]}')::text, true);
select results_eq(
  $$ select components, administered_by from public.health_record_vaccines where record_id = current_setting('tests.vac')::uuid $$,
  $$ values (array['distemper', 'lepto'], 'Clínica'::text) $$,
  'Se guarda lo que incluye, y lo demás sigue igual'
);

select set_config('tests.sin', public.record_health(current_setting('tests.max')::uuid, 'vaccine', '2026-03-12', 'day', null,
  '{"vaccine_name": "Múltiple"}')::text, true);
select set_config('tests.vacia', public.record_health(current_setting('tests.max')::uuid, 'vaccine', '2026-03-12', 'day', null,
  '{"vaccine_name": "Múltiple", "components": []}')::text, true);
select is_empty(
  $$ select 1 from public.health_record_vaccines
     where record_id in (current_setting('tests.sin')::uuid, current_setting('tests.vacia')::uuid) and components is not null $$,
  'Sin decirlo, o con la lista vacía, no se sabe'
);

select throws_ok(
  $$ select public.record_health(current_setting('tests.max')::uuid, 'vaccine', '2026-03-12', 'day', null,
       '{"vaccine_name": "Múltiple", "components": ["Texto libre"]}') $$,
  '23514', null, 'Solo claves de la app, no texto libre'
);
select throws_ok(
  $$ select public.record_health(current_setting('tests.max')::uuid, 'vaccine', '2026-03-12', 'day', null,
       '{"vaccine_name": "Múltiple", "components": "lepto"}') $$,
  '22023', null, 'Tiene que ser una lista'
);

select public.correct_health(current_setting('tests.vac')::uuid, '2026-03-12', 'day', null, '{"vaccine_name": "Múltiple", "components": ["rabies"]}');
select results_eq(
  $$ select components from public.health_record_vaccines where record_id = current_setting('tests.vac')::uuid $$,
  $$ values (array['rabies']) $$, 'Se corrige'
);
select results_eq(
  $$ select data -> 'details' -> 'components' from public.health_record_versions where record_id = current_setting('tests.vac')::uuid $$,
  $$ values ('["distemper", "lepto"]'::jsonb) $$, 'La versión anterior conserva lo que decía'
);
select throws_ok(
  $$ update public.health_record_vaccines set components = null $$,
  '42501', null, 'Nadie lo cambia directamente'
);

select set_config('request.jwt.claims', '{"sub": "b0000000-0000-4000-8000-00000000000b", "role": "authenticated"}', true);
select is_empty($$ select components from public.health_record_vaccines $$, 'Otra persona no lo ve');
select throws_ok(
  $$ select public.correct_health(current_setting('tests.vac')::uuid, '2026-03-12', 'day', null, '{"vaccine_name": "Múltiple", "components": ["lepto"]}') $$,
  '42501', null, 'Otra persona no lo corrige'
);

select * from finish();
rollback;
