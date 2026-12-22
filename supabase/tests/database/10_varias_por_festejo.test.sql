-- Hasta 10 fotos por festejo y su portada: solo su tutor.
begin;
select plan(17);

insert into auth.users (id, email) values
  ('a0000000-0000-4000-8000-00000000000a', 'ana@example.test'),
  ('b0000000-0000-4000-8000-00000000000b', 'beto@example.test');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "b0000000-0000-4000-8000-00000000000b", "role": "authenticated"}', true);
select set_config('tests.rocco', public.create_animal('Rocco', (select id from public.taxa where slug = 'perro'))::text, true);
select set_config('request.jwt.claims', '{"sub": "a0000000-0000-4000-8000-00000000000a", "role": "authenticated"}', true);
select set_config('tests.luna', public.create_animal('Luna', (select id from public.taxa where slug = 'gato'))::text, true);

create function pg_temp.foto(n integer) returns uuid language sql as
  $$ select ('10000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;
create function pg_temp.portada() returns uuid language sql as
  $$ select id from public.animal_photos where milestone = 'birthday' and milestone_number = 3 and milestone_cover $$;

select public.add_animal_photo(current_setting('tests.luna')::uuid, pg_temp.foto(n), 'birthday', 3)
from generate_series(1, 9) n;
select is((select count(*)::int from public.animal_photos where milestone = 'birthday'), 9, 'Un festejo guarda varias fotos');
select is(pg_temp.portada(), pg_temp.foto(1), 'La primera es la portada');

-- Límite
select public.add_animal_photo(current_setting('tests.luna')::uuid, pg_temp.foto(10));
select lives_ok(
  $$ select public.set_photo_milestone(current_setting('tests.luna')::uuid, pg_temp.foto(10), 'birthday', 3) $$,
  'La décima entra desde la galería'
);
select throws_ok(
  $$ select public.add_animal_photo(current_setting('tests.luna')::uuid, pg_temp.foto(11), 'birthday', 3) $$,
  'PT409', null, 'La undécima no entra al subirla'
);
select public.add_animal_photo(current_setting('tests.luna')::uuid, pg_temp.foto(11), 'birthday', 2);
select throws_ok(
  $$ select public.set_photo_milestone(current_setting('tests.luna')::uuid, pg_temp.foto(11), 'birthday', 3) $$,
  'PT409', null, 'Ni pasándola de otro festejo'
);
select lives_ok(
  $$ select public.add_animal_photo(current_setting('tests.luna')::uuid, pg_temp.foto(12), p_replaces => pg_temp.foto(1)) $$,
  'Con 10, reencuadrar sigue funcionando'
);
select is(pg_temp.portada(), pg_temp.foto(12), 'Y conserva la portada');

-- Portada
select lives_ok(
  $$ select public.set_photo_cover(current_setting('tests.luna')::uuid, pg_temp.foto(5)) $$,
  'Elige otra portada'
);
select is(pg_temp.portada(), pg_temp.foto(5), 'Solo hay una portada');
select throws_ok(
  $$ update public.animal_photos set milestone_cover = true $$,
  '42501', null, 'No se escribe directo en la tabla'
);

-- Quitar del festejo
select lives_ok(
  $$ select public.set_photo_milestone(current_setting('tests.luna')::uuid, pg_temp.foto(5)) $$,
  'Quita una foto del festejo'
);
select results_eq(
  $$ select milestone::text, milestone_cover from public.animal_photos where id = pg_temp.foto(5) $$,
  $$ values (null::text, false) $$,
  'Se queda en la galería, sin festejo ni portada'
);
select throws_ok(
  $$ select public.set_photo_cover(current_setting('tests.luna')::uuid, pg_temp.foto(5)) $$,
  'P0002', null, 'Sin festejo no puede ser portada'
);

-- Otra persona
select set_config('request.jwt.claims', '{"sub": "b0000000-0000-4000-8000-00000000000b", "role": "authenticated"}', true);
select throws_ok(
  $$ select public.set_photo_cover(current_setting('tests.luna')::uuid, pg_temp.foto(6)) $$,
  '42501', null, 'Beto no elige la portada de Luna'
);
select throws_ok(
  $$ select public.set_photo_cover(current_setting('tests.rocco')::uuid, pg_temp.foto(6)) $$,
  'P0002', null, 'Ni diciendo que es de su propio animal'
);
select throws_ok(
  $$ select public.set_photo_milestone(current_setting('tests.luna')::uuid, pg_temp.foto(6)) $$,
  '42501', null, 'Beto no quita fotos de un festejo de Luna'
);
reset role;
set local role anon;
select throws_ok(
  $$ select public.set_photo_cover(current_setting('tests.luna')::uuid, '10000000-0000-4000-8000-000000000006') $$,
  '42501', null, 'Sin sesión no se puede llamar'
);

select * from finish();
rollback;
