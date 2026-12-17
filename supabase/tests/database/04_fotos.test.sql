-- Fotos: bucket privado, rutas por animal y permisos de ver, subir y borrar.
-- El borrado real lo hace la API de Storage (la base prohíbe DELETE directo);
-- aquí se comprueba la política con la misma expresión que usa la API.
begin;
select plan(18);

insert into auth.users (id, email) values
  ('a0000000-0000-4000-8000-00000000000a', 'ana@example.test'),
  ('b0000000-0000-4000-8000-00000000000b', 'beto@example.test');

-- Ana registra a Luna; Beto registra a Rocco.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a0000000-0000-4000-8000-00000000000a", "role": "authenticated"}', true);
select set_config('tests.luna', public.create_animal('Luna', (select id from public.taxa where slug = 'gato'))::text, true);
select set_config('request.jwt.claims', '{"sub": "b0000000-0000-4000-8000-00000000000b", "role": "authenticated"}', true);
select set_config('tests.rocco', public.create_animal('Rocco', (select id from public.taxa where slug = 'perro'))::text, true);
select set_config('tests.foto', current_setting('tests.luna') || '/c0000000-0000-4000-8000-00000000000c', true);

-- ---------------------------------------------------------------------------
-- Bucket
-- ---------------------------------------------------------------------------
reset role;
select results_eq(
  $$ select public, file_size_limit, allowed_mime_types from storage.buckets where id = 'animal-photos' $$,
  $$ values (false, 2097152::bigint, array['image/webp']) $$,
  'El bucket animal-photos es privado, de 2 MB como máximo y solo WebP'
);

select is(private.photo_animal_id('nada/que/ver.webp'), null, 'Una ruta con otra forma no pertenece a ningún animal');
select is(
  private.photo_animal_id(current_setting('tests.foto') || '/grande.webp'),
  current_setting('tests.luna')::uuid,
  'La ruta <animal>/<foto>/grande.webp pertenece a ese animal'
);
select is(
  private.photo_animal_id(current_setting('tests.foto') || '/original.webp'),
  current_setting('tests.luna')::uuid,
  'La ruta <animal>/<foto>/original.webp (para reencuadrar) pertenece a ese animal'
);
select is(private.photo_animal_id(current_setting('tests.foto') || '/original.jpg'), null, 'Solo grande, miniatura u original en WebP');

-- ---------------------------------------------------------------------------
-- Ana sube la foto de Luna
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a0000000-0000-4000-8000-00000000000a", "role": "authenticated"}', true);

select lives_ok(
  $$ insert into storage.objects (bucket_id, name)
     values ('animal-photos', current_setting('tests.foto') || '/grande.webp'),
            ('animal-photos', current_setting('tests.foto') || '/miniatura.webp'),
            ('animal-photos', current_setting('tests.foto') || '/original.webp') $$,
  'La tutora sube la foto de su animal'
);

select throws_ok(
  $$ insert into storage.objects (bucket_id, name)
     values ('animal-photos', current_setting('tests.rocco') || '/c0000000-0000-4000-8000-00000000000c/grande.webp') $$,
  '42501', null,
  'La tutora no puede subir fotos a la carpeta de un animal ajeno'
);

select throws_ok(
  $$ insert into storage.objects (bucket_id, name)
     values ('animal-photos', current_setting('tests.luna') || '/suelta.webp') $$,
  '42501', null,
  'Una ruta fuera del formato no se admite ni en la carpeta propia'
);

select lives_ok(
  $$ update public.animals set photo_path = current_setting('tests.foto')
     where id = current_setting('tests.luna')::uuid $$,
  'La tutora guarda la ruta de la foto en Luna'
);

select throws_ok(
  $$ update public.animals set photo_path = current_setting('tests.rocco') || '/c0000000-0000-4000-8000-00000000000c'
     where id = current_setting('tests.luna')::uuid $$,
  '23514', null,
  'photo_path no puede apuntar a la carpeta de otro animal'
);

select is(
  (select count(*)::int from storage.objects where bucket_id = 'animal-photos'),
  3,
  'La tutora ve los tres archivos de su foto'
);

select ok(
  (select bool_and(private.has_active_bond(private.photo_animal_id(name), array['tutor']::public.bond_kind[]))
   from storage.objects where bucket_id = 'animal-photos'),
  'La política de borrado admite a la tutora'
);

-- ---------------------------------------------------------------------------
-- Beto: no ve, no sube, no borra, no cambia la ruta
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub": "b0000000-0000-4000-8000-00000000000b", "role": "authenticated"}', true);

select is_empty(
  $$ select name from storage.objects where bucket_id = 'animal-photos' $$,
  'Beto no ve las fotos de Luna'
);

select throws_ok(
  $$ insert into storage.objects (bucket_id, name)
     values ('animal-photos', current_setting('tests.luna') || '/d0000000-0000-4000-8000-00000000000d/grande.webp') $$,
  '42501', null,
  'Beto no puede subir fotos a la carpeta de Luna'
);

select ok(
  not private.has_active_bond(
    private.photo_animal_id(current_setting('tests.foto') || '/grande.webp'),
    array['tutor']::public.bond_kind[]
  ),
  'La política de borrado no admite a Beto en la carpeta de Luna'
);

select is_empty(
  $$ update public.animals set photo_path = null where id = current_setting('tests.luna')::uuid returning id $$,
  'Beto no puede quitar la foto de Luna'
);

select lives_ok(
  $$ insert into storage.objects (bucket_id, name)
     values ('animal-photos', current_setting('tests.rocco') || '/e0000000-0000-4000-8000-00000000000e/grande.webp') $$,
  'Beto sí sube la foto de su propio animal'
);

-- ---------------------------------------------------------------------------
-- Sin sesión
-- ---------------------------------------------------------------------------
reset role;
set local role anon;
select set_config('request.jwt.claims', '{"role": "anon"}', true);
select is_empty(
  $$ select name from storage.objects where bucket_id = 'animal-photos' $$,
  'Sin sesión no se ve ninguna foto'
);

select * from finish();
rollback;
