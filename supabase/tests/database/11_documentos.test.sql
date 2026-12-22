-- Documentos y alergias: solo el tutor sube, ve, edita y elimina; una cartilla,
-- 10 hojas, 50 MB por persona; enlaces solo a registros del mismo animal.
begin;
select plan(42);

insert into auth.users (id, email) values
  ('a0000000-0000-4000-8000-00000000000a', 'ana@example.test'),
  ('b0000000-0000-4000-8000-00000000000b', 'beto@example.test');

select results_eq(
  $$ select public, file_size_limit, allowed_mime_types from storage.buckets where id = 'animal-documents' $$,
  $$ values (false, 4194304::bigint, array['image/webp', 'application/pdf']) $$,
  'El bucket es privado, de 4 MB por archivo y solo WebP o PDF'
);
select is(private.document_animal_id('a/b/hoja.webp'), null, 'Una ruta con otra forma no es de ningún animal');

create function pg_temp.hoja(p_n integer) returns uuid language sql immutable as
$$ select ('10000000-0000-4000-8000-' || lpad(p_n::text, 12, '0'))::uuid $$;
-- Sube la hoja n (o el PDF) de un animal, como lo haría Storage.
create function pg_temp.subir(p_animal text, p_n integer, p_size bigint default 1000, p_file text default 'hoja.webp')
returns void language sql as $$
  insert into storage.objects (bucket_id, name, owner_id, metadata)
  values ('animal-documents',
          current_setting('tests.' || p_animal) || '/' || pg_temp.hoja(p_n) || '/' || p_file,
          auth.uid()::text, jsonb_build_object('size', p_size));
$$;
grant execute on all functions in schema pg_temp to authenticated;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "b0000000-0000-4000-8000-00000000000b", "role": "authenticated"}', true);
select set_config('tests.rocco', public.create_animal('Rocco', (select id from public.taxa where slug = 'perro'))::text, true);
select set_config('tests.nota_rocco', public.record_health(current_setting('tests.rocco')::uuid, 'note', current_date, 'day', 'Bien')::text, true);
select set_config('request.jwt.claims', '{"sub": "a0000000-0000-4000-8000-00000000000a", "role": "authenticated"}', true);
select set_config('tests.luna', public.create_animal('Luna', (select id from public.taxa where slug = 'gato'))::text, true);
select set_config('tests.nota_luna', public.record_health(current_setting('tests.luna')::uuid, 'note', current_date, 'day', 'Bien')::text, true);

-- ---------------------------------------------------------------------------
-- Subir y registrar
-- ---------------------------------------------------------------------------
select lives_ok($$ select pg_temp.subir('luna', n) from generate_series(1, 14) n $$, 'La tutora sube hojas');
select lives_ok($$ select pg_temp.subir('luna', 20, 2000, 'archivo.pdf') $$, 'y un PDF');
select throws_ok($$ select pg_temp.subir('rocco', 30) $$, '42501', null, 'No sube a la carpeta de un animal ajeno');
select throws_ok($$ select pg_temp.subir('luna', 31, 1000, 'otra.webp') $$, '42501', null, 'Ni con otro nombre de archivo');

select lives_ok(
  $$ select set_config('tests.receta', public.add_document(current_setting('tests.luna')::uuid, 'prescription',
       array[pg_temp.hoja(1), pg_temp.hoja(2)], '  Receta  ', date '2026-03-12', 'month', ' ',
       current_setting('tests.nota_luna')::uuid)::text, true) $$,
  'Registra una receta de dos hojas ligada a un registro'
);
select results_eq(
  $$ select title, issued_on, provider, created_by = private.current_party_id() from public.animal_documents $$,
  $$ values ('Receta'::text, date '2026-03-01', null::text, true) $$,
  'Los textos se recortan, la fecha por mes se normaliza y la autora sale de la sesión'
);
select results_eq(
  $$ select id, position::int, is_pdf, bytes from public.animal_document_files order by position $$,
  $$ values (pg_temp.hoja(1), 1, false, 1000), (pg_temp.hoja(2), 2, false, 1000) $$,
  'Las hojas quedan en orden y con el tamaño que dice Storage'
);
select throws_ok(
  $$ select public.add_document(current_setting('tests.luna')::uuid, 'study', '{}') $$,
  '22023', null, 'Un documento necesita al menos una hoja'
);
select throws_ok(
  $$ select public.add_document(current_setting('tests.luna')::uuid, 'study', array[pg_temp.hoja(3), pg_temp.hoja(99)]) $$,
  'P0002', null, 'Todas sus hojas deben estar subidas'
);
select throws_ok(
  $$ select public.add_document(current_setting('tests.luna')::uuid, 'study', array[pg_temp.hoja(1)]) $$,
  '23505', null, 'Una hoja no puede estar en dos documentos'
);
select throws_ok(
  $$ select public.add_document(current_setting('tests.luna')::uuid, 'study', array[pg_temp.hoja(3)], null, current_date + 3, 'day') $$,
  '22008', null, 'La fecha no puede ser futura'
);
select throws_ok(
  $$ select public.add_document(current_setting('tests.luna')::uuid, 'study', array[pg_temp.hoja(3)], null, current_date) $$,
  '23514', null, 'La fecha necesita su precisión'
);
select throws_ok(
  $$ select public.add_document(current_setting('tests.luna')::uuid, 'study', array[pg_temp.hoja(3)],
       p_record_id => current_setting('tests.nota_rocco')::uuid) $$,
  '23503', null, 'No se liga al registro de otro animal'
);
select throws_ok(
  $$ select public.add_document(current_setting('tests.rocco')::uuid, 'study', array[pg_temp.hoja(3)]) $$,
  '42501', null, 'No registra documentos en un animal ajeno'
);

-- ---------------------------------------------------------------------------
-- Cartilla: una sola, a la que se agregan hojas
-- ---------------------------------------------------------------------------
select set_config('tests.cartilla', public.add_document(current_setting('tests.luna')::uuid, 'vaccination_card',
  array[pg_temp.hoja(3)])::text, true);
select is(
  public.add_document(current_setting('tests.luna')::uuid, 'vaccination_card', array[pg_temp.hoja(4), pg_temp.hoja(20)])::text,
  current_setting('tests.cartilla'), 'Agregar a la cartilla usa la que ya existe'
);
select results_eq(
  $$ select id, is_pdf from public.animal_document_files where document_id = current_setting('tests.cartilla')::uuid order by position $$,
  $$ values (pg_temp.hoja(3), false), (pg_temp.hoja(4), false), (pg_temp.hoja(20), true) $$,
  'y las hojas nuevas van al final'
);
select throws_ok(
  $$ select public.update_document(current_setting('tests.receta')::uuid, 'vaccination_card') $$,
  'PT409', null, 'Una receta no puede volverse una segunda cartilla'
);
select lives_ok(
  $$ select public.add_document_files(current_setting('tests.cartilla')::uuid,
       (select array_agg(pg_temp.hoja(n)) from generate_series(5, 11) n)) $$,
  'Llega a 10 hojas'
);
select throws_ok(
  $$ select public.add_document_files(current_setting('tests.cartilla')::uuid, array[pg_temp.hoja(12)]) $$,
  'PT409', null, 'y no admite la 11'
);

-- ---------------------------------------------------------------------------
-- Editar y quitar
-- ---------------------------------------------------------------------------
select lives_ok(
  $$ select public.update_document(current_setting('tests.receta')::uuid, 'other', 'Constancia', p_provider => 'Clínica') $$,
  'Edita los datos'
);
select results_eq(
  $$ select kind::text, title, issued_on, provider, record_id from public.animal_documents where id = current_setting('tests.receta')::uuid $$,
  $$ values ('other'::text, 'Constancia'::text, null::date, 'Clínica'::text, null::uuid) $$,
  'Lo que se deja vacío se quita'
);
select lives_ok(
  $$ select public.delete_document_file(current_setting('tests.receta')::uuid, pg_temp.hoja(1)) $$, 'Quita una hoja'
);
select throws_ok(
  $$ select public.delete_document_file(current_setting('tests.receta')::uuid, pg_temp.hoja(2)) $$,
  '55000', null, 'pero no la última'
);
select throws_ok(
  $$ insert into public.animal_documents (animal_id, kind, created_by)
     values (current_setting('tests.luna')::uuid, 'other', private.current_party_id()) $$,
  '42501', null, 'No se escribe directo en la tabla'
);
select throws_ok($$ delete from public.animal_document_files $$, '42501', null, 'ni se borran hojas directo');

-- ---------------------------------------------------------------------------
-- Espacio
-- ---------------------------------------------------------------------------
select results_eq(
  $$ select used_bytes, limit_bytes from public.document_usage() $$,
  $$ values (16000::bigint, 52428800::bigint) $$,
  'Cuenta todo lo subido, también lo que no se registró'
);
select lives_ok($$ select pg_temp.subir('luna', 40, 52428800) $$, 'Con espacio libre se puede subir');
select throws_ok(
  $$ select public.add_document(current_setting('tests.luna')::uuid, 'study', array[pg_temp.hoja(40)]) $$,
  'PT413', null, 'pero si se pasa del límite no se registra'
);
select throws_ok($$ select pg_temp.subir('luna', 41) $$, '42501', null, 'y ya no se sube nada más');
select isnt_empty(
  $$ select 1 from storage.objects where bucket_id = 'animal-documents' $$, 'Lo guardado se sigue viendo'
);

-- ---------------------------------------------------------------------------
-- Alergias
-- ---------------------------------------------------------------------------
select lives_ok(
  $$ update public.animals set health_alerts = E'  Pulgas\nCadera ' where id = current_setting('tests.luna')::uuid $$,
  'Guarda sus alergias'
);
select is((select health_alerts from public.animals where name = 'Luna'), E'Pulgas\nCadera', 'recortadas');
update public.animals set health_alerts = '   ' where name = 'Luna';
select is((select health_alerts from public.animals where name = 'Luna'), null, 'Vacío es sin registrar');

-- ---------------------------------------------------------------------------
-- Beto: ni ve ni toca lo de Luna
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub": "b0000000-0000-4000-8000-00000000000b", "role": "authenticated"}', true);
select is_empty($$ select 1 from public.animal_documents $$, 'Otra cuenta no ve los documentos');
select is_empty($$ select 1 from public.animal_document_files $$, 'ni sus hojas');
select is_empty($$ select 1 from storage.objects where bucket_id = 'animal-documents' $$, 'ni sus archivos');
select throws_ok(
  $$ select public.delete_document(current_setting('tests.receta')::uuid) $$, '42501', null, 'ni los elimina'
);
select lives_ok($$ select pg_temp.subir('rocco', 50) $$, 'El límite de otra persona no le afecta');

-- ---------------------------------------------------------------------------
-- Eliminar, y tutora que deja de serlo
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub": "a0000000-0000-4000-8000-00000000000a", "role": "authenticated"}', true);
select public.update_document(current_setting('tests.receta')::uuid, 'other', p_record_id => current_setting('tests.nota_luna')::uuid);
select public.delete_document(current_setting('tests.receta')::uuid);
select results_eq(
  $$ select (select count(*)::int from public.animal_document_files where id = pg_temp.hoja(2)),
            (select count(*)::int from public.health_records where id = current_setting('tests.nota_luna')::uuid) $$,
  $$ values (0, 1) $$, 'Eliminar borra el documento y sus hojas; el registro se queda'
);

reset role;
update public.bonds set kind = 'caregiver' where animal_id = current_setting('tests.luna')::uuid;
set local role authenticated;
select is_empty($$ select 1 from public.animal_documents $$, 'Un vínculo que no es de tutor no ve los documentos');

select * from finish();
rollback;
