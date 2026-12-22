-- Fecha de cada foto y foto de cada festejo: solo su tutor; una foto por festejo.
begin;
select plan(16);

insert into auth.users (id, email) values
  ('a0000000-0000-4000-8000-00000000000a', 'ana@example.test'),
  ('b0000000-0000-4000-8000-00000000000b', 'beto@example.test');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "b0000000-0000-4000-8000-00000000000b", "role": "authenticated"}', true);
select set_config('tests.rocco', public.create_animal('Rocco', (select id from public.taxa where slug = 'perro'))::text, true);
select set_config('request.jwt.claims', '{"sub": "a0000000-0000-4000-8000-00000000000a", "role": "authenticated"}', true);
select set_config('tests.luna', public.create_animal('Luna', (select id from public.taxa where slug = 'gato'))::text, true);
select public.add_animal_photo(current_setting('tests.luna')::uuid, '10000000-0000-4000-8000-000000000001', 'birthday', 3);
select public.add_animal_photo(current_setting('tests.luna')::uuid, '10000000-0000-4000-8000-000000000002', p_taken_on => '2020-05-01');

-- Fecha
select is(
  (select taken_on from public.animal_photos where id = '10000000-0000-4000-8000-000000000002'),
  '2020-05-01'::date, 'Una foto sin festejo guarda el día en que se tomó'
);
select lives_ok(
  $$ select public.set_photo_date(current_setting('tests.luna')::uuid, '10000000-0000-4000-8000-000000000002', '2021-06-07') $$,
  'La tutora corrige la fecha'
);
select is(
  (select taken_on from public.animal_photos where id = '10000000-0000-4000-8000-000000000002'),
  '2021-06-07'::date, 'La fecha queda corregida'
);
select throws_ok(
  $$ select public.set_photo_date(current_setting('tests.luna')::uuid, '10000000-0000-4000-8000-000000000002', current_date + 3) $$,
  '22008', null, 'No puede ser futura'
);
select throws_ok(
  $$ select public.set_photo_date(current_setting('tests.luna')::uuid, '10000000-0000-4000-8000-000000000002', null) $$,
  '22008', null, 'Ni quedar vacía'
);
select throws_ok(
  $$ update public.animal_photos set taken_on = '2020-01-01' $$,
  '42501', null, 'No se escribe directo en la tabla'
);

-- Festejo
select lives_ok(
  $$ select public.set_photo_milestone(current_setting('tests.luna')::uuid, '10000000-0000-4000-8000-000000000002', 'birthday', 3) $$,
  'Elige otra foto para sus 3 años, sin importar su fecha'
);
select results_eq(
  $$ select id, milestone_number::int from public.animal_photos order by id $$,
  $$ values ('10000000-0000-4000-8000-000000000001'::uuid, null::int), ('10000000-0000-4000-8000-000000000002'::uuid, 3) $$,
  'La anterior se queda en la galería sin festejo'
);
select public.add_animal_photo(current_setting('tests.luna')::uuid, '10000000-0000-4000-8000-000000000003', 'birthday', 3);
select results_eq(
  $$ select id from public.animal_photos where milestone = 'birthday' $$,
  $$ values ('10000000-0000-4000-8000-000000000003'::uuid) $$,
  'Subir una nueva también reemplaza a la del festejo'
);
select public.add_animal_photo(current_setting('tests.luna')::uuid, '10000000-0000-4000-8000-000000000004', p_replaces => '10000000-0000-4000-8000-000000000003');
select results_eq(
  $$ select id from public.animal_photos where milestone = 'birthday' $$,
  $$ values ('10000000-0000-4000-8000-000000000004'::uuid) $$,
  'Al reencuadrar conserva su festejo'
);
select throws_ok(
  $$ select public.set_photo_milestone(current_setting('tests.luna')::uuid, '10000000-0000-4000-8000-000000000002', 'month', 12) $$,
  '23514', null, 'El festejo respeta sus límites'
);

-- Otra persona
select set_config('request.jwt.claims', '{"sub": "b0000000-0000-4000-8000-00000000000b", "role": "authenticated"}', true);
select throws_ok(
  $$ select public.set_photo_date(current_setting('tests.luna')::uuid, '10000000-0000-4000-8000-000000000002', '2020-01-01') $$,
  '42501', null, 'Beto no cambia la fecha de una foto de Luna'
);
select throws_ok(
  $$ select public.set_photo_date(current_setting('tests.rocco')::uuid, '10000000-0000-4000-8000-000000000002', '2020-01-01') $$,
  'P0002', null, 'Ni diciendo que es de su propio animal'
);
select throws_ok(
  $$ select public.set_photo_milestone(current_setting('tests.luna')::uuid, '10000000-0000-4000-8000-000000000002', 'birthday', 1) $$,
  '42501', null, 'Beto no elige la foto de un festejo de Luna'
);
select throws_ok(
  $$ select public.set_photo_milestone(current_setting('tests.rocco')::uuid, '10000000-0000-4000-8000-000000000002', 'birthday', 1) $$,
  'P0002', null, 'Ni diciendo que es de su propio animal'
);
reset role;
set local role anon;
select throws_ok(
  $$ select public.set_photo_date(current_setting('tests.luna')::uuid, '10000000-0000-4000-8000-000000000002', '2020-01-01') $$,
  '42501', null, 'Sin sesión no se puede llamar'
);

select * from finish();
rollback;
