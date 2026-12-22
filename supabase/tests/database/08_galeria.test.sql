-- Galería y festejos: quién agrega, ve y borra fotos; principal automática;
-- reencuadre que conserva el festejo; llegada a casa.
begin;
select plan(24);

insert into auth.users (id, email) values
  ('a0000000-0000-4000-8000-00000000000a', 'ana@example.test'),
  ('b0000000-0000-4000-8000-00000000000b', 'beto@example.test');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "b0000000-0000-4000-8000-00000000000b", "role": "authenticated"}', true);
select set_config('tests.rocco', public.create_animal('Rocco', (select id from public.taxa where slug = 'perro'))::text, true);
select set_config('request.jwt.claims', '{"sub": "a0000000-0000-4000-8000-00000000000a", "role": "authenticated"}', true);
select set_config('tests.luna', public.create_animal('Luna', (select id from public.taxa where slug = 'gato'))::text, true);

-- ---------------------------------------------------------------------------
-- Agregar
-- ---------------------------------------------------------------------------
select lives_ok(
  $$ select public.add_animal_photo(current_setting('tests.luna')::uuid, '10000000-0000-4000-8000-000000000001', 'birthday', 1, current_date) $$,
  'La tutora agrega una foto de cumpleaños'
);
select is(
  (select photo_path from public.animals where name = 'Luna'),
  current_setting('tests.luna') || '/10000000-0000-4000-8000-000000000001',
  'La primera foto queda como principal'
);
select lives_ok(
  $$ select public.add_animal_photo(current_setting('tests.luna')::uuid, '10000000-0000-4000-8000-000000000002', 'month', 5) $$,
  'Agrega una segunda foto sin hacerla principal'
);
select is(
  (select photo_path from public.animals where name = 'Luna'),
  current_setting('tests.luna') || '/10000000-0000-4000-8000-000000000001',
  'La principal no cambia'
);
select is(
  (select created_by from public.animal_photos where id = '10000000-0000-4000-8000-000000000002'),
  (select id from public.parties),
  'La autora sale de la sesión'
);
select throws_ok(
  $$ select public.add_animal_photo(current_setting('tests.luna')::uuid, gen_random_uuid(), 'month', 12) $$,
  '23514', null, 'Un festejo de mes va del 1 al 11'
);
select throws_ok(
  $$ select public.add_animal_photo(current_setting('tests.luna')::uuid, gen_random_uuid(), 'birthday', null) $$,
  '23514', null, 'El festejo necesita su número'
);
select throws_ok(
  $$ select public.add_animal_photo(current_setting('tests.luna')::uuid, gen_random_uuid(), 'birthday', 1, current_date + 3) $$,
  '22008', null, 'La fecha de la foto no puede ser futura'
);

-- Versión anterior de la app: escribe photo_path directo.
select lives_ok(
  $$ update public.animals set photo_path = id::text || '/10000000-0000-4000-8000-000000000003' where name = 'Luna' $$,
  'Escribir la principal directamente sigue funcionando'
);
select is(
  (select count(*)::int from public.animal_photos where animal_id = current_setting('tests.luna')::uuid),
  3, 'y esa foto también entra a la galería'
);

-- ---------------------------------------------------------------------------
-- Reencuadrar: la nueva hereda festejo y lugar
-- ---------------------------------------------------------------------------
select lives_ok(
  $$ select public.add_animal_photo(current_setting('tests.luna')::uuid, '10000000-0000-4000-8000-000000000004',
       p_replaces => '10000000-0000-4000-8000-000000000001') $$,
  'Reencuadra la foto de cumpleaños'
);
select results_eq(
  $$ select milestone::text, milestone_number::int, taken_on from public.animal_photos where id = '10000000-0000-4000-8000-000000000004' $$,
  $$ values ('birthday'::text, 1, current_date) $$,
  'La nueva conserva el festejo y la fecha'
);
select is_empty(
  $$ select 1 from public.animal_photos where id = '10000000-0000-4000-8000-000000000001' $$,
  'La anterior ya no está'
);
select throws_ok(
  $$ select public.add_animal_photo(current_setting('tests.luna')::uuid, gen_random_uuid(), p_replaces => gen_random_uuid()) $$,
  'P0002', null, 'No se reemplaza una foto que no existe'
);

-- ---------------------------------------------------------------------------
-- Escritura directa prohibida
-- ---------------------------------------------------------------------------
select throws_ok(
  $$ insert into public.animal_photos (id, animal_id) values (gen_random_uuid(), current_setting('tests.luna')::uuid) $$,
  '42501', null, 'Sin INSERT directo'
);
select throws_ok($$ delete from public.animal_photos $$, '42501', null, 'Sin DELETE directo');

-- ---------------------------------------------------------------------------
-- Beto no ve ni toca las fotos de Luna
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub": "b0000000-0000-4000-8000-00000000000b", "role": "authenticated"}', true);
select is_empty($$ select 1 from public.animal_photos $$, 'Beto no ve la galería de Luna');
select throws_ok(
  $$ select public.add_animal_photo(current_setting('tests.luna')::uuid, gen_random_uuid()) $$,
  '42501', null, 'Beto no agrega fotos a Luna'
);
select throws_ok(
  $$ select public.delete_animal_photo(current_setting('tests.luna')::uuid, '10000000-0000-4000-8000-000000000004') $$,
  '42501', null, 'Beto no borra fotos de Luna'
);
select throws_ok(
  $$ select public.delete_animal_photo(current_setting('tests.rocco')::uuid, '10000000-0000-4000-8000-000000000004') $$,
  'P0002', null, 'Ni diciendo que son de su propio animal'
);

-- ---------------------------------------------------------------------------
-- Borrar la principal: la más reciente toma su lugar
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub": "a0000000-0000-4000-8000-00000000000a", "role": "authenticated"}', true);
select public.delete_animal_photo(current_setting('tests.luna')::uuid, '10000000-0000-4000-8000-000000000003');
select isnt((select photo_path from public.animals where name = 'Luna'), null, 'Al borrar la principal, otra toma su lugar');
select public.delete_animal_photo(current_setting('tests.luna')::uuid, '10000000-0000-4000-8000-000000000002');
select public.delete_animal_photo(current_setting('tests.luna')::uuid, '10000000-0000-4000-8000-000000000004');
select is((select photo_path from public.animals where name = 'Luna'), null, 'Sin fotos, no hay principal');

-- ---------------------------------------------------------------------------
-- Llegada a casa
-- ---------------------------------------------------------------------------
select lives_ok($$ update public.animals set arrived_on = '2024-03-10', celebrate_months = false where name = 'Luna' $$, 'La tutora guarda cuándo llegó a casa');
select throws_ok($$ update public.animals set arrived_on = current_date + 5 where name = 'Luna' $$, '22008', null, 'La llegada no puede ser futura');

select * from finish();
rollback;
