-- Despedida y archivo (reversibles), foto y preferencias de la persona, y
-- eliminación de la cuenta: solo lo propio, con contraseña reciente y sin
-- dejar archivos ni filas.
begin;
select plan(46);

insert into auth.users (id, email) values
  ('a0000000-0000-4000-8000-00000000000a', 'ana@example.test'),
  ('b0000000-0000-4000-8000-00000000000b', 'beto@example.test');

-- Cambia de persona; p_minutes: hace cuánto escribió su contraseña.
create function pg_temp.sesion(p_who text, p_minutes integer default 0, p_method text default 'password')
returns void language sql as $$
  select set_config('request.jwt.claims', jsonb_build_object(
    'sub', case p_who when 'ana' then 'a0000000-0000-4000-8000-00000000000a' else 'b0000000-0000-4000-8000-00000000000b' end,
    'role', 'authenticated',
    'amr', jsonb_build_array(jsonb_build_object('method', p_method,
      'timestamp', extract(epoch from now() - make_interval(mins => p_minutes))::bigint))
  )::text, true);
$$;
create function pg_temp.id(p_name text) returns uuid language sql stable as
$$ select current_setting('tests.' || p_name)::uuid $$;
create function pg_temp.subir(p_bucket text, p_name text) returns void language sql as $$
  insert into storage.objects (bucket_id, name, owner_id, metadata)
  values (p_bucket, p_name, auth.uid()::text, '{"size": 1000}');
$$;
grant execute on all functions in schema pg_temp to authenticated;

set local role authenticated;
select pg_temp.sesion('beto');
select set_config('tests.rocco', public.create_animal('Rocco', (select id from public.taxa where slug = 'perro'))::text, true);
select set_config('tests.nota_rocco', public.record_health(pg_temp.id('rocco'), 'note', current_date, 'day', 'Bien')::text, true);
select set_config('tests.beto', private.current_party_id()::text, true);
select pg_temp.sesion('ana');
select set_config('tests.ana', private.current_party_id()::text, true);
select set_config('tests.max', public.create_animal('Max', (select id from public.taxa where slug = 'perro'),
  p_birth_date => date '2015-03-10', p_birth_date_precision => 'day')::text, true);
select set_config('tests.luna', public.create_animal('Luna', (select id from public.taxa where slug = 'gato'))::text, true);
select set_config('tests.input', jsonb_build_object(
  'medication', 'Amoxicilina', 'dose_amount', 1, 'dose_unit', 'tablet', 'schedule', 'interval',
  'interval_hours', 24, 'first_time', '08:00', 'duration_days', 6,
  'starts_on', (now() at time zone 'America/Mazatlan')::date - 2, 'time_zone', 'America/Mazatlan')::text, true);
select set_config('tests.t', public.create_treatment(pg_temp.id('max'), current_setting('tests.input')::jsonb)::text, true);
-- Uno que la persona ya había terminado: nunca debe reanudarse.
select set_config('tests.viejo', public.create_treatment(pg_temp.id('max'), current_setting('tests.input')::jsonb)::text, true);
select public.finish_treatment(pg_temp.id('viejo'));
select set_config('tests.futuras', (select count(*) from public.treatment_doses
  where treatment_id = pg_temp.id('t') and scheduled_at > now())::text, true);

-- ---------------------------------------------------------------------------
-- Despedir
-- ---------------------------------------------------------------------------
select throws_ok($$ update public.animals set status = 'deceased' where id = pg_temp.id('max') $$,
  '42501', null, 'El estado no se edita directamente');
select throws_ok($$ select public.farewell_animal(pg_temp.id('rocco')) $$, '42501', 'No encontramos este animal',
  'No se despide a un animal ajeno');
select throws_ok($$ select public.archive_animal(pg_temp.id('rocco')) $$, '42501', null, 'ni se archiva');
select throws_ok($$ select public.restore_animal(pg_temp.id('rocco')) $$, '42501', null, 'ni se restaura');
select throws_ok($$ select public.farewell_animal(pg_temp.id('max'), current_date + 3, 'day') $$,
  '22008', null, 'La fecha no puede ser futura');
select throws_ok($$ select public.farewell_animal(pg_temp.id('max'), date '2015-03-09', 'day') $$,
  '22008', null, 'ni anterior al nacimiento');
select throws_ok($$ select public.farewell_animal(pg_temp.id('max'), date '2020-01-01') $$,
  '23514', null, 'Una fecha necesita su precisión');
select throws_ok($$ select public.farewell_animal(pg_temp.id('max'), null, null, repeat('a', 281)) $$,
  '23514', null, 'Las palabras tienen hasta 280 caracteres');
select lives_ok($$ select public.farewell_animal(pg_temp.id('max'), date '2015-08-20', 'year') $$,
  'El mismo año del nacimiento es válido');
select lives_ok($$ select public.farewell_animal(pg_temp.id('max'), date '2026-02-14', 'month', E' El mejor.\n ') $$,
  'Repetirla corrige la fecha y las palabras');
select results_eq(
  $$ select status::text, deceased_on, deceased_precision::text, farewell_words from public.animals where id = pg_temp.id('max') $$,
  $$ values ('deceased'::text, date '2026-02-01', 'month'::text, 'El mejor.'::text) $$,
  'La fecha se normaliza y el texto se recorta'
);
select results_eq(
  $$ select status::text, stopped_by_farewell from public.treatments where id = pg_temp.id('t') $$,
  $$ values ('finished'::text, true) $$, 'Su tratamiento se detiene'
);
select is_empty(
  $$ select 1 from public.treatment_doses where animal_id = pg_temp.id('max') and status = 'pending' and scheduled_at > now() $$,
  'No le quedan tomas por venir'
);
select throws_ok($$ select public.create_treatment(pg_temp.id('max'), current_setting('tests.input')::jsonb) $$,
  '55000', null, 'No recibe tratamientos nuevos');
select throws_ok($$ select public.archive_animal(pg_temp.id('max')) $$, '55000', null, 'No se archiva a quien falleció');
select lives_ok($$ select public.add_animal_photo(pg_temp.id('max'), gen_random_uuid()) $$, 'Sí se pueden agregar fotos');

-- ---------------------------------------------------------------------------
-- Deshacer y archivar
-- ---------------------------------------------------------------------------
select lives_ok($$ select public.restore_animal(pg_temp.id('max')) $$, 'La despedida se deshace');
select results_eq(
  $$ select status::text, deceased_on, farewell_words from public.animals where id = pg_temp.id('max') $$,
  $$ values ('active'::text, null::date, null::text) $$, 'y no deja rastro en el perfil'
);
select results_eq(
  $$ select status::text, stopped_by_farewell, finished_at from public.treatments where id = pg_temp.id('t') $$,
  $$ values ('active'::text, false, null::timestamptz) $$, 'El tratamiento detenido sigue'
);
select is(
  (select count(*) from public.treatment_doses
   where treatment_id = pg_temp.id('t') and status = 'pending' and scheduled_at > now()),
  current_setting('tests.futuras')::bigint, 'con todas sus tomas por venir'
);
select is((select status::text from public.treatments where id = pg_temp.id('viejo')), 'finished',
  'El que ya estaba terminado sigue terminado');
select throws_ok($$ select public.restore_animal(pg_temp.id('max')) $$, '55000', null, 'No se restaura a un animal activo');
select lives_ok($$ select public.archive_animal(pg_temp.id('max')) $$, 'Se archiva');
select results_eq(
  $$ select a.status::text, a.archived_at is not null, t.status::text
     from public.animals a join public.treatments t on t.id = pg_temp.id('t') where a.id = pg_temp.id('max') $$,
  $$ values ('archived'::text, true, 'finished'::text) $$, 'y también detiene su tratamiento'
);

-- ---------------------------------------------------------------------------
-- Foto y preferencias de la persona
-- ---------------------------------------------------------------------------
select results_eq($$ select show_celebrations, show_remembrances from public.parties $$,
  $$ values (true, false) $$, 'Festejos encendidos y aniversarios de fallecidos apagados de entrada');
select lives_ok(
  $$ select pg_temp.subir('party-photos', current_setting('tests.ana') || '/c0000000-0000-4000-8000-00000000000c/grande.webp') $$,
  'Sube su foto a su carpeta');
select throws_ok(
  $$ select pg_temp.subir('party-photos', current_setting('tests.beto') || '/c0000000-0000-4000-8000-00000000000c/grande.webp') $$,
  '42501', null, 'pero no a la de otra persona');
select throws_ok($$ select pg_temp.subir('party-photos', current_setting('tests.ana') || '/x.webp') $$,
  '42501', null, 'ni con otra forma de ruta');
select throws_ok(
  $$ update public.parties set photo_path = current_setting('tests.beto') || '/c0000000-0000-4000-8000-00000000000c' $$,
  '23514', null, 'Su foto no puede apuntar a la carpeta de otra persona');
select lives_ok(
  $$ update public.parties set show_remembrances = true,
       photo_path = current_setting('tests.ana') || '/c0000000-0000-4000-8000-00000000000c' $$,
  'Guarda su foto y sus preferencias');
select pg_temp.sesion('beto');
select is_empty($$ select 1 from storage.objects where bucket_id = 'party-photos' $$, 'Otra persona no ve su foto');
select is((select show_remembrances from public.parties), false, 'ni cambian sus preferencias');
select is_empty($$ select 1 from public.my_storage_files() $$, 'my_storage_files no lista archivos ajenos');

-- ---------------------------------------------------------------------------
-- Eliminar la cuenta
-- ---------------------------------------------------------------------------
select pg_temp.sesion('ana');
-- Expediente completo de Luna, para comprobar que no queda nada.
select pg_temp.subir('animal-documents', current_setting('tests.luna') || '/d0000000-0000-4000-8000-00000000000d/hoja.webp');
select public.add_document(pg_temp.id('luna'), 'study', array['d0000000-0000-4000-8000-00000000000d'::uuid]);
select set_config('tests.vac', public.record_health(pg_temp.id('luna'), 'vaccine', current_date, 'day', null, '{"vaccine_name": "Triple"}')::text, true);
select public.correct_health(pg_temp.id('vac'), current_date, 'day', 'Corregida', '{"vaccine_name": "Triple felina"}');
select public.record_health(pg_temp.id('luna'), 'weight', current_date, 'day', null, '{"value": 4, "unit": "kg", "method": "scale"}');
select set_config('tests.t2', public.create_treatment(pg_temp.id('luna'), current_setting('tests.input')::jsonb)::text, true);
select set_config('tests.toma', (select id from public.treatment_doses where treatment_id = pg_temp.id('t2') order by scheduled_at limit 1)::text, true);
select public.mark_dose(pg_temp.id('toma'), 'skipped');
select public.correct_dose(pg_temp.id('toma'), 'pending');

select is((select count(*) from public.my_storage_files()), 2::bigint, 'Lista su foto y la hoja de Luna');
select pg_temp.sesion('ana', 11);
select throws_ok($$ select public.delete_my_account() $$, 'PT401', null, 'Exige haber escrito la contraseña hace poco');
select pg_temp.sesion('ana', 0, 'otp');
select throws_ok($$ select public.check_my_account_deletion() $$, 'PT401', null, 'Entrar con un enlace no basta');
select pg_temp.sesion('ana');
select lives_ok($$ select public.check_my_account_deletion() $$, 'Con contraseña reciente se puede eliminar');
select throws_ok($$ select public.delete_my_account() $$, 'PT409', null, 'No se elimina si quedan archivos');

reset role;
-- Como si la API de Storage ya los hubiera borrado.
update storage.objects set owner_id = null, name = 'borrado/' || id::text
where bucket_id in ('party-photos', 'animal-documents');
-- Un animal con otra persona a cargo detiene todo.
insert into public.bonds (party_id, animal_id, kind, status, origin)
values (pg_temp.id('beto'), pg_temp.id('luna'), 'co_tutor', 'active', 'invitation');
set local role authenticated;
select throws_ok($$ select public.delete_my_account() $$, '55000', null,
  'No se elimina si un animal tiene a otra persona');
select throws_ok($$ select public.check_my_account_deletion() $$, '55000', null, 'y se avisa antes de borrar archivos');
reset role;
delete from public.bonds where party_id = pg_temp.id('beto') and animal_id = pg_temp.id('luna');
set local role authenticated;
select lives_ok($$ select public.delete_my_account() $$, 'Elimina la cuenta');
select throws_ok($$ select public.create_animal('Otro', (select id from public.taxa where slug = 'perro')) $$,
  '42501', null, 'Su sesión, aunque siga abierta, ya no sirve para escribir');

reset role;
select is_empty($$ select 1 from auth.users where email = 'ana@example.test' $$, 'Ya no existe el usuario');
select is_empty($$ select 1 from public.parties where id = pg_temp.id('ana') $$, 'ni su perfil');
select results_eq($$ select name from public.animals $$, $$ values ('Rocco'::text) $$, 'ni sus animales; el de Beto sigue');
select results_eq(
  $$ select (select count(*) from public.health_records), (select count(*) from public.health_record_versions),
       (select count(*) from public.health_record_vaccines), (select count(*) from public.health_record_weights),
       (select count(*) from public.treatments), (select count(*) from public.treatment_doses),
       (select count(*) from public.treatment_dose_versions), (select count(*) from public.animal_documents),
       (select count(*) from public.animal_document_files), (select count(*) from public.animal_photos),
       (select count(*) from public.bonds) $$,
  $$ values (1::bigint, 0::bigint, 0::bigint, 0::bigint, 0::bigint, 0::bigint, 0::bigint, 0::bigint, 0::bigint, 0::bigint, 1::bigint) $$,
  'No queda ningún registro suyo; el de Beto está intacto'
);

select * from finish();
rollback;
