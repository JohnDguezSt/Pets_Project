-- Contacto de emergencia y «Lo que hay que saber»: son privados, solo los cambia
-- quien es tutor vigente y se rechaza lo que no tiene la forma esperada.
begin;
select plan(20);

insert into auth.users (id, email) values
  ('a0000000-0000-4000-8000-00000000000a', 'ana@example.test'),
  ('b0000000-0000-4000-8000-00000000000b', 'beto@example.test');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a0000000-0000-4000-8000-00000000000a", "role": "authenticated"}', true);
select set_config('tests.luna', public.create_animal('Luna', (select id from public.taxa where slug = 'perro'))::text, true);

select lives_ok(
  $$ select public.set_emergency_contacts(current_setting('tests.luna')::uuid,
       '[{"name": " Caro Ejemplo ", "relation": "Mi hermana", "phone": "555 000 0101"}, {"name": "Leo Ejemplo", "relation": " ", "phone": "+52 555 000 0102"}]') $$,
  'La tutora guarda dos contactos'
);
select results_eq(
  $$ select position::int, name, relation, phone from public.animal_emergency_contacts order by position $$,
  $$ values (1, 'Caro Ejemplo'::text, 'Mi hermana'::text, '555 000 0101'::text), (2, 'Leo Ejemplo', null, '+52 555 000 0102') $$,
  'Quedan en orden, recortados y con lo vacío como nulo'
);
select throws_ok(
  $$ select public.set_emergency_contacts(current_setting('tests.luna')::uuid,
       '[{"name": "A", "phone": "1"}, {"name": "B", "phone": "2"}, {"name": "C", "phone": "3"}]') $$,
  '22023', null, 'Un tercero se rechaza'
);
select throws_ok($$ select public.set_emergency_contacts(current_setting('tests.luna')::uuid, '{"name": "A"}') $$, '22023', null, 'Tiene que ser una lista');
select throws_ok($$ select public.set_emergency_contacts(current_setting('tests.luna')::uuid, null) $$, '22023', null, 'Sin lista no borra nada');
select throws_ok($$ select public.set_emergency_contacts(current_setting('tests.luna')::uuid, '[{"name": "Caro"}]') $$, '23502', null, 'Sin teléfono no se guarda');
select throws_ok($$ select public.set_emergency_contacts(current_setting('tests.luna')::uuid, '[{"phone": "555"}]') $$, '23502', null, 'Sin nombre tampoco');
select throws_ok($$ select public.set_emergency_contacts(current_setting('tests.luna')::uuid, '[{"name": "Caro", "phone": "llámame"}]') $$, '23514', null, 'El teléfono lleva números');
select is((select count(*)::int from public.animal_emergency_contacts), 2, 'Un intento rechazado deja los que había');
select throws_ok($$ insert into public.animal_emergency_contacts (animal_id, position, name, phone) values (current_setting('tests.luna')::uuid, 1, 'X', '1') $$, '42501', null, 'No se escribe directo en la tabla');
select throws_ok($$ delete from public.animal_emergency_contacts $$, '42501', null, 'Ni se borra directo');

select results_eq(
  $$ update public.animals set handling_notes = E'Se asusta con los cohetes.\nPasea con pechera.' where id = current_setting('tests.luna')::uuid returning handling_notes $$,
  $$ values (E'Se asusta con los cohetes.\nPasea con pechera.'::text) $$,
  'La tutora anota lo que hay que saber, en varios renglones'
);
select throws_ok($$ update public.animals set handling_notes = repeat('a', 301) where id = current_setting('tests.luna')::uuid $$, '23514', null, 'Máximo 300 caracteres');

-- Beto no tiene vínculo con Luna.
select set_config('request.jwt.claims', '{"sub": "b0000000-0000-4000-8000-00000000000b", "role": "authenticated"}', true);
select is_empty($$ select 1 from public.animal_emergency_contacts $$, 'Beto no ve los contactos de Luna');
select throws_ok($$ select public.set_emergency_contacts(current_setting('tests.luna')::uuid, '[]') $$, '42501', null, 'Ni los cambia');
select is_empty(
  $$ update public.animals set handling_notes = 'x' where id = current_setting('tests.luna')::uuid returning id $$,
  'Ni cambia lo que hay que saber'
);

-- Al terminar el vínculo, deja de verlos.
reset role;
update public.bonds set status = 'ended', ends_at = now(), end_reason = 'Prueba' where animal_id = current_setting('tests.luna')::uuid;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a0000000-0000-4000-8000-00000000000a", "role": "authenticated"}', true);
select is_empty($$ select 1 from public.animal_emergency_contacts $$, 'Sin vínculo vigente, Ana tampoco los ve');
reset role;
update public.bonds set status = 'active', ends_at = null, end_reason = null where animal_id = current_setting('tests.luna')::uuid;
set local role authenticated;

select lives_ok($$ select public.set_emergency_contacts(current_setting('tests.luna')::uuid, '[]') $$, 'Una lista vacía los quita');
select is((select count(*)::int from public.animal_emergency_contacts), 0, 'y no queda ninguno');

-- Despedida: ya no se cambian.
reset role;
update public.animals set status = 'archived', archived_at = now() where id = current_setting('tests.luna')::uuid;
set local role authenticated;
select throws_ok($$ select public.set_emergency_contacts(current_setting('tests.luna')::uuid, '[]') $$, '55000', null, 'De un animal que ya no está activo no se cambian');
reset role;

select * from finish();
rollback;
