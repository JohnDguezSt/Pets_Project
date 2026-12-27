-- Afecciones y antecedentes: solo el tutor los escribe; lo que no aplica a cada
-- tipo se rechaza; se anulan sin borrarse; «ninguna que yo sepa» lleva fecha.
begin;
select plan(30);

insert into auth.users (id, email) values
  ('a0000000-0000-4000-8000-00000000000a', 'ana@example.test'),
  ('b0000000-0000-4000-8000-00000000000b', 'beto@example.test');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "b0000000-0000-4000-8000-00000000000b", "role": "authenticated"}', true);
select set_config('tests.rocco', public.create_animal('Rocco', (select id from public.taxa where slug = 'perro'))::text, true);
select set_config('tests.consulta_rocco', public.record_visit(current_setting('tests.rocco')::uuid,
  '{"reason": "checkup"}', null, current_date)::text, true);
select set_config('tests.de_rocco', public.save_condition(current_setting('tests.rocco')::uuid, null,
  '{"kind": "condition", "name": "Artrosis"}')::text, true);
select set_config('request.jwt.claims', '{"sub": "a0000000-0000-4000-8000-00000000000a", "role": "authenticated"}', true);
select set_config('tests.luna', public.create_animal('Luna', (select id from public.taxa where slug = 'gato'))::text, true);

-- ---------------------------------------------------------------------------
-- «Ninguna que yo sepa»
-- ---------------------------------------------------------------------------
select lives_ok($$ select public.declare_no_conditions(current_setting('tests.luna')::uuid, current_date) $$, 'Dice que no tiene ninguna');
select is((select no_conditions_on from public.animals where name = 'Luna'), current_date, 'y queda con su fecha');
select throws_ok($$ select public.declare_no_conditions(current_setting('tests.luna')::uuid, current_date - 9) $$, '22023', null, 'No con otra fecha');
select throws_ok($$ select public.declare_no_conditions(current_setting('tests.rocco')::uuid, current_date) $$, '42501', null, 'Ni de un animal ajeno');
select throws_ok($$ update public.animals set no_conditions_on = null $$, '42501', null, 'La fecha no se edita directamente');

-- ---------------------------------------------------------------------------
-- Agregar
-- ---------------------------------------------------------------------------
select lives_ok(
  $$ select set_config('tests.epilepsia', public.save_condition(current_setting('tests.luna')::uuid, null,
       '{"kind": "condition", "name": "  Epilepsia ", "on_medication": true, "since_on": "2025-05-20", "since_precision": "month",
         "veterinarian_name": "Dra. Ejemplo", "note": " "}')::text, true) $$,
  'La tutora agrega una afección'
);
select results_eq(
  $$ select name, suspected, resolved, on_medication, since_on, since_precision::text, veterinarian_name, note,
            created_by = private.current_party_id() from public.animal_conditions $$,
  $$ values ('Epilepsia'::text, false, false, true, date '2025-05-01', 'month', 'Dra. Ejemplo'::text, null::text, true) $$,
  'Los textos se recortan, la fecha por mes se normaliza y la autora sale de la sesión'
);
select is((select no_conditions_on from public.animals where name = 'Luna'), null, 'Registrar algo quita «ninguna que yo sepa»');
select is((select count(*)::int from public.veterinarians where name = 'Dra. Ejemplo'), 1, 'El veterinario se recuerda');
select throws_ok($$ select public.declare_no_conditions(current_setting('tests.luna')::uuid, current_date) $$, '55000', null, 'Con algo registrado ya no puede decir «ninguna»');
select lives_ok($$ select public.save_condition(current_setting('tests.luna')::uuid, null, '{"kind": "allergy", "name": "Pollo"}') $$, 'Solo el nombre es obligatorio');
select throws_ok($$ select public.save_condition(current_setting('tests.luna')::uuid, null, '{"kind": "allergy", "name": " "}') $$, '22023', null, 'Sin nombre no se guarda');
select throws_ok($$ select public.save_condition(current_setting('tests.luna')::uuid, null, '{"kind": "allergy", "name": "Pollo", "suspected": true}') $$, '23514', null, 'Una alergia no lleva «es sospecha»');
select throws_ok($$ select public.save_condition(current_setting('tests.luna')::uuid, null, '{"kind": "condition", "name": "Asma", "suspected": true, "on_medication": true}') $$, '23514', null, 'Una sospecha no lleva medicina');
select throws_ok($$ select public.save_condition(current_setting('tests.luna')::uuid, null, '{"kind": "condition", "name": "Asma", "since_on": "2025-01-01"}') $$, '23514', null, 'Una fecha dice qué tan exacta es');
select throws_ok(
  $$ select public.save_condition(current_setting('tests.luna')::uuid, null,
       jsonb_build_object('kind', 'surgery', 'name', 'Fractura', 'since_on', current_date + 3, 'since_precision', 'day')) $$,
  '22008', null, 'No hay fechas futuras'
);
select throws_ok($$ select public.save_condition(current_setting('tests.rocco')::uuid, null, '{"kind": "allergy", "name": "Pollo"}') $$, '42501', null, 'No agrega a un animal ajeno');
select throws_ok(
  $$ select public.save_condition(current_setting('tests.luna')::uuid, null,
       jsonb_build_object('kind', 'condition', 'name', 'Asma', 'visit_id', current_setting('tests.consulta_rocco'))) $$,
  '42501', null, 'Ni la liga a la consulta de otro animal'
);

-- ---------------------------------------------------------------------------
-- Leer, corregir y anular
-- ---------------------------------------------------------------------------
select is((select count(*)::int from public.animal_conditions), 2, 'Solo ve los de sus animales');
select throws_ok($$ insert into public.animal_conditions (animal_id, kind, name, created_by) select id, 'allergy', 'Res', created_by from public.animals $$, '42501', null, 'No inserta directamente');
select throws_ok($$ delete from public.animal_conditions $$, '42501', null, 'ni borra');
select lives_ok(
  $$ select public.save_condition(current_setting('tests.luna')::uuid, current_setting('tests.epilepsia')::uuid,
       '{"kind": "condition", "name": "Epilepsia", "resolved": true, "since_on": "2024-03-09", "since_precision": "year"}') $$,
  'Corrige'
);
select results_eq(
  $$ select resolved, on_medication, since_on, veterinarian_name from public.animal_conditions where name = 'Epilepsia' $$,
  $$ values (true, false, date '2024-01-01', null::text) $$, 'y queda lo corregido'
);
select throws_ok(
  $$ select public.save_condition(current_setting('tests.luna')::uuid, current_setting('tests.de_rocco')::uuid, '{"kind": "allergy", "name": "Pollo"}') $$,
  '42501', null, 'No corrige el de otro animal'
);
select throws_ok($$ select public.void_condition(current_setting('tests.de_rocco')::uuid) $$, '42501', null, 'ni lo anula');
select lives_ok($$ select public.void_condition(current_setting('tests.epilepsia')::uuid) $$, 'Anula');
select is((select status::text from public.animal_conditions where name = 'Epilepsia'), 'voided', 'y se conserva como anulado');
select throws_ok(
  $$ select public.save_condition(current_setting('tests.luna')::uuid, current_setting('tests.epilepsia')::uuid, '{"kind": "allergy", "name": "Pollo"}') $$,
  '42501', null, 'Lo anulado ya no se corrige'
);

-- Con el texto de antes sin clasificar tampoco puede decir «ninguna».
select public.void_condition(id) from public.animal_conditions where status = 'active';
update public.animals set health_alerts = 'Alergia al pollo' where name = 'Luna';
select throws_ok($$ select public.declare_no_conditions(current_setting('tests.luna')::uuid, current_date) $$, '55000', null, 'El texto de antes también cuenta');

-- ---------------------------------------------------------------------------
-- Eliminar al animal con su expediente
-- ---------------------------------------------------------------------------
reset role;
select private.delete_animal(current_setting('tests.luna')::uuid);
select is((select count(*)::int from public.animal_conditions where animal_id = current_setting('tests.luna')::uuid), 0, 'Se van con el animal');

select * from finish();
rollback;
