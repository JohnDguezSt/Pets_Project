-- Próxima fecha de una vacuna: se guarda si la sugirió la app, y las versiones lo conservan.
begin;
select plan(9);

insert into auth.users (id, email) values
  ('a0000000-0000-4000-8000-00000000000a', 'ana@example.test');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a0000000-0000-4000-8000-00000000000a", "role": "authenticated"}', true);
select set_config('tests.max', public.create_animal('Max', (select id from public.taxa where slug = 'perro'))::text, true);

select set_config('tests.vac', public.record_health(current_setting('tests.max')::uuid, 'vaccine', '2026-03-12', 'day', null,
  '{"vaccine_name": "Rabia", "next_due_on": "2027-03-12", "next_due_suggested": true}')::text, true);
select results_eq(
  $$ select next_due_on, next_due_suggested from public.health_record_vaccines where record_id = current_setting('tests.vac')::uuid $$,
  $$ values (date '2027-03-12', true) $$,
  'Se guarda que la fecha es una sugerencia'
);

select set_config('tests.sin', public.record_health(current_setting('tests.max')::uuid, 'vaccine', '2026-03-12', 'day', null,
  '{"vaccine_name": "Moquillo", "next_due_on": "2027-03-12"}')::text, true);
select results_eq(
  $$ select next_due_suggested from public.health_record_vaccines where record_id = current_setting('tests.sin')::uuid $$,
  $$ values (false) $$,
  'Sin decirlo, la fecha es de la persona'
);

select set_config('tests.nada', public.record_health(current_setting('tests.max')::uuid, 'vaccine', '2026-03-12', 'day', null,
  '{"vaccine_name": "Parvovirus", "next_due_suggested": true}')::text, true);
select results_eq(
  $$ select next_due_on, next_due_suggested from public.health_record_vaccines where record_id = current_setting('tests.nada')::uuid $$,
  $$ values (null::date, false) $$,
  'Sin fecha no hay sugerencia que marcar'
);

select lives_ok(
  $$ select public.correct_health(current_setting('tests.vac')::uuid, '2026-03-12', 'day', null,
       '{"vaccine_name": "Rabia", "next_due_on": "2027-02-01", "next_due_suggested": false}') $$,
  'Al corregir se pone la fecha del veterinario'
);
select results_eq(
  $$ select next_due_on, next_due_suggested from public.health_record_vaccines where record_id = current_setting('tests.vac')::uuid $$,
  $$ values (date '2027-02-01', false) $$,
  'La fecha corregida ya no es una sugerencia'
);
select results_eq(
  $$ select data -> 'details' ->> 'next_due_on', (data -> 'details' ->> 'next_due_suggested')::boolean
     from public.health_record_versions where record_id = current_setting('tests.vac')::uuid $$,
  $$ values ('2027-03-12'::text, true) $$,
  'La versión anterior conserva que era una sugerencia'
);

select throws_ok(
  $$ update public.health_record_vaccines set next_due_suggested = true $$,
  '42501', null, 'Nadie la cambia directamente'
);

reset role;
select throws_ok(
  $$ update public.health_record_vaccines set next_due_on = null, next_due_suggested = true
     where record_id = current_setting('tests.sin')::uuid $$,
  '23514', null, 'Una sugerencia sin fecha no es válida'
);
select has_function('private', 'write_health_details', 'La función que guarda los datos sigue en su sitio');

select * from finish();
rollback;
