-- Diario, alimentación, rutinas y paseos: solo el tutor escribe; nadie ve ni toca lo ajeno;
-- lo quitado no se borra; una rutina de varias mascotas exige ser tutor de todas.
begin;
select no_plan();

insert into auth.users (id, email) values
  ('a0000000-0000-4000-8000-00000000000a', 'ana@example.test'),
  ('b0000000-0000-4000-8000-00000000000b', 'beto@example.test');

create function pg_temp.soy(p text) returns text language sql as $$
  select set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub',
    case p when 'ana' then 'a0000000-0000-4000-8000-00000000000a' else 'b0000000-0000-4000-8000-00000000000b' end)::text, true)
$$;
create function pg_temp.id(p text) returns uuid language sql as $$ select current_setting('tests.' || p)::uuid $$;

set local role authenticated;
select pg_temp.soy('beto');
select set_config('tests.rocco', public.create_animal('Rocco', (select id from public.taxa where slug = 'perro'))::text, true);
select set_config('tests.diario_b', public.save_diary_entry(pg_temp.id('rocco'), null, '{"mood": "low"}')::text, true);
select set_config('tests.comida_b', public.save_feeding(pg_temp.id('rocco'), '{"kind": "kibble", "food": "De Rocco", "times": ["08:00"]}')::text, true);
select set_config('tests.rutina_b', public.save_routine(null, array[pg_temp.id('rocco')],
  jsonb_build_object('kind', 'bath', 'schedule', 'daily', 'starts_on', current_date))::text, true);
select public.mark_routine(pg_temp.id('rutina_b'), current_date);
select public.mark_meals(array[pg_temp.id('comida_b')], current_date, '08:00');
select set_config('tests.foto_b', 'f0000000-0000-4000-8000-00000000000b', true);
select public.add_animal_photo(pg_temp.id('rocco'), pg_temp.id('foto_b'));

select public.save_walk('c0000000-0000-4000-8000-00000000000b', array[pg_temp.id('rocco')],
  jsonb_build_object('started_at', now() - interval '1 hour', 'duration_seconds', 1200));

select pg_temp.soy('ana');
select set_config('tests.luna', public.create_animal('Luna', (select id from public.taxa where slug = 'gato'))::text, true);
select set_config('tests.sol', public.create_animal('Sol', (select id from public.taxa where slug = 'perro'))::text, true);
select set_config('tests.vieja', public.create_animal('Vieja', (select id from public.taxa where slug = 'perro'))::text, true);
select public.archive_animal(pg_temp.id('vieja'));

-- ---------------------------------------------------------------------------
-- Nada ajeno se ve
-- ---------------------------------------------------------------------------
select is_empty($$ select 1 from public.diary_entries $$, 'No ve el diario ajeno');
select is_empty($$ select 1 from public.feeding_plans $$, 'Ni lo que come');
select is_empty($$ select 1 from public.feeding_marks $$, 'Ni sus comidas marcadas');
select is_empty($$ select 1 from public.routines $$, 'Ni sus rutinas');
select is_empty($$ select 1 from public.routine_animals $$, 'Ni de quién son');
select is_empty($$ select 1 from public.routine_marks $$, 'Ni cuándo se hicieron');

select is_empty($$ select 1 from public.walks $$, 'Ni sus paseos');
select is_empty($$ select 1 from public.walk_animals $$, 'Ni quién fue');

-- ---------------------------------------------------------------------------
-- Diario
-- ---------------------------------------------------------------------------
select lives_ok($$ select set_config('tests.diario', public.save_diary_entry(pg_temp.id('luna'), null, '{"mood": "usual"}')::text, true) $$, 'Una carita basta');
select lives_ok($$ select public.save_diary_entry(pg_temp.id('luna'), pg_temp.id('diario'), '{"mood": "off", "signs": ["ate_little"], "note": "  Comió poco  "}') $$, 'Después agrega detalles');
select results_eq(
  $$ select mood::text, signs, note, occurred_at = now(), created_by = private.current_party_id() from public.diary_entries $$,
  $$ values ('off', array['ate_little'], 'Comió poco'::text, true, true) $$,
  'Se corrige la misma entrada y conserva su hora'
);
select throws_ok($$ select public.save_diary_entry(pg_temp.id('luna'), null, '{"note": " "}') $$, '22023', null, 'Vacía no se guarda');
select throws_ok($$ select public.save_diary_entry(pg_temp.id('luna'), null, '[]') $$, '22023', null, 'Los datos son un objeto');
select throws_ok($$ select public.save_diary_entry(pg_temp.id('luna'), null, '{"signs": ["Texto libre"]}') $$, '23514', null, 'Las señales son claves');
select throws_ok($$ select public.save_diary_entry(pg_temp.id('luna'), null, jsonb_build_object('mood', 'usual', 'occurred_at', now() + interval '1 hour')) $$, '22008', null, 'No hay entradas futuras');
select throws_ok($$ select public.save_diary_entry(pg_temp.id('rocco'), null, '{"mood": "usual"}') $$, '42501', null, 'No escribe en un diario ajeno');
select throws_ok($$ select public.save_diary_entry(pg_temp.id('luna'), pg_temp.id('diario_b'), '{"mood": "usual"}') $$, '42501', null, 'Ni corrige una entrada ajena con su mascota');
select throws_ok($$ select public.void_diary_entry(pg_temp.id('diario_b')) $$, '42501', null, 'Ni la quita');
select throws_ok($$ select public.save_diary_entry(pg_temp.id('vieja'), null, '{"mood": "usual"}') $$, '55000', null, 'Un animal archivado no recibe entradas nuevas');

-- Fotos del diario
select throws_ok($$ select public.save_diary_entry(pg_temp.id('luna'), null, jsonb_build_object('photo_id', pg_temp.id('foto_b'))) $$, '42501', null, 'No usa una foto ajena');
select lives_ok($$ select set_config('tests.con_foto', public.save_diary_entry(pg_temp.id('luna'), null, '{"photo_id": "f0000000-0000-4000-8000-000000000001"}')::text, true) $$, 'Una foto basta');
select is((select diary_only from public.animal_photos where animal_id = pg_temp.id('luna')), true, 'Queda marcada como del diario');
select is((select photo_path from public.animals where id = pg_temp.id('luna')), null, 'y no se vuelve la principal');
select public.add_animal_photo(pg_temp.id('luna'), 'f0000000-0000-4000-8000-000000000002');
select public.delete_animal_photo(pg_temp.id('luna'), 'f0000000-0000-4000-8000-000000000002');
select is((select photo_path from public.animals where id = pg_temp.id('luna')), null, 'Tampoco cuando se borra la principal');
select throws_ok($$ select public.set_photo_milestone(pg_temp.id('luna'), 'f0000000-0000-4000-8000-000000000001', 'birthday', 1) $$, '23514', null, 'Ni sirve de festejo');
select lives_ok($$ select public.delete_animal_photo(pg_temp.id('luna'), 'f0000000-0000-4000-8000-000000000001') $$, 'Se puede borrar');
select is((select photo_id from public.diary_entries where id = pg_temp.id('con_foto')), null, 'y la entrada sigue, sin foto');

select lives_ok($$ select public.void_diary_entry(pg_temp.id('diario')) $$, 'Quita una entrada');
select is((select status::text from public.diary_entries where id = pg_temp.id('diario')), 'voided', 'pero no se borra');
select throws_ok($$ select public.save_diary_entry(pg_temp.id('luna'), pg_temp.id('diario'), '{"mood": "usual"}') $$, '42501', null, 'y ya no se corrige');
select throws_ok($$ insert into public.diary_entries (animal_id, occurred_at, created_by) values (pg_temp.id('luna'), now(), private.current_party_id()) $$, '42501', null, 'Nadie escribe directo en la tabla');

-- ---------------------------------------------------------------------------
-- Alimentación
-- ---------------------------------------------------------------------------
select lives_ok($$ select set_config('tests.comida', public.save_feeding(pg_temp.id('luna'),
  '{"kind": "kibble", "food": " Croquetas ", "portion": "1 taza", "times": ["19:00", "07:30", "07:30"]}')::text, true) $$, 'Guarda lo que come');
select is(public.save_feeding(pg_temp.id('luna'), '{"kind": "kibble", "food": "Croquetas", "portion": "2 tazas", "times": ["19:00", "07:30"], "remind": true}'), pg_temp.id('comida'), 'Volver a guardar corrige el mismo');
select results_eq($$ select food, portion, times, remind, started_on from public.feeding_plans $$,
  $$ values ('Croquetas'::text, '2 tazas'::text, array['07:30', '19:00']::time[], true, null::date) $$, 'Horas en orden y sin repetir');
select throws_ok($$ select public.save_feeding(pg_temp.id('luna'), '{"kind": "kibble", "food": " "}') $$, '22023', null, 'Sin alimento no se guarda');
select throws_ok($$ select public.save_feeding(pg_temp.id('luna'), '{"kind": "wet", "food": "Lata", "remind": true}') $$, '23514', null, 'Sin horas no hay recordatorio');
select throws_ok($$ select public.save_feeding(pg_temp.id('rocco'), '{"kind": "wet", "food": "Lata"}') $$, '42501', null, 'No cambia lo que come un animal ajeno');
select throws_ok($$ select public.save_feeding(pg_temp.id('vieja'), '{"kind": "wet", "food": "Lata"}') $$, '55000', null, 'Ni uno archivado');

select lives_ok($$ select public.mark_meals(array[pg_temp.id('comida')], current_date, '07:30') $$, 'Marca una comida');
select lives_ok($$ select public.mark_meals(array[pg_temp.id('comida')], current_date, '07:30') $$, 'Marcarla dos veces no falla');
select is((select count(*)::int from public.feeding_marks), 1, 'ni se duplica');
select throws_ok($$ select public.mark_meals(array[pg_temp.id('comida'), pg_temp.id('comida_b')], current_date, '07:30') $$, '42501', null, 'No marca una comida ajena, ni mezclada con la suya');
select throws_ok($$ select public.mark_meals(array[pg_temp.id('comida')], current_date, '12:00') $$, '55000', null, 'Solo sus horas');
select throws_ok($$ select public.mark_meals(array[pg_temp.id('comida')], current_date + 3, '07:30') $$, '22008', null, 'No días futuros');
select throws_ok($$ select public.mark_meals(array[pg_temp.id('comida')], current_date - 90, '07:30') $$, '22008', null, 'Ni muy viejos');
select lives_ok($$ select public.mark_meals(array[pg_temp.id('comida')], current_date, '07:30', false) $$, 'Se deshace');
select is_empty($$ select 1 from public.feeding_marks $$, 'y no queda marca');

-- Plato combinado
select lives_ok($$ select public.save_feeding(pg_temp.id('luna'), '{"kind": "raw", "mixed_with": ["wet", "kibble", "wet", "raw"], "food": "BARF con sobre", "portion": "2 tazas", "times": ["19:00", "07:30"], "remind": true}') $$, 'Un plato lleva varios alimentos');
select results_eq($$ select kind::text, mixed_with::text[] from public.feeding_plans where id = pg_temp.id('comida') $$, $$ values ('raw', array['wet', 'kibble']) $$, 'en su orden y sin repetir');
select throws_ok($$ select public.save_feeding(pg_temp.id('luna'), '{"kind": "raw", "mixed_with": ["sopa"], "food": "Algo"}') $$, '22P02', null, 'Solo los tipos que existen');
select public.save_feeding(pg_temp.id('luna'), '{"kind": "kibble", "food": "Croquetas", "portion": "2 tazas", "times": ["19:00", "07:30"], "remind": true}');
select results_eq($$ select mixed_with::text[] from public.feeding_plans where id = pg_temp.id('comida') $$, $$ values (array[]::text[]) $$, 'y vuelve a ser uno solo');

select throws_ok($$ select public.change_feeding(pg_temp.id('luna'), '{"kind": "wet", "food": "Lata"}') $$, '22023', null, 'Cambiar pide desde cuándo');
select throws_ok($$ select public.change_feeding(pg_temp.id('sol'), jsonb_build_object('kind', 'wet', 'food', 'Lata', 'started_on', current_date)) $$, '55000', null, 'No hay qué cambiar si no hay nada');
select throws_ok($$ select public.change_feeding(pg_temp.id('rocco'), jsonb_build_object('kind', 'wet', 'food', 'Lata', 'started_on', current_date)) $$, '42501', null, 'Ni en un animal ajeno');
select lives_ok($$ select set_config('tests.lata', public.change_feeding(pg_temp.id('luna'),
  jsonb_build_object('kind', 'wet', 'food', 'Lata', 'started_on', current_date - 5, 'change_reason', 'No le gustaba'))::text, true) $$, 'Cambia de alimento');
select results_eq($$ select food, started_on, ended_on from public.feeding_plans order by ended_on nulls last $$,
  $$ values ('Croquetas'::text, null::date, current_date - 5), ('Lata', current_date - 5, null) $$, 'El anterior se conserva con su fecha');
select throws_ok($$ select public.change_feeding(pg_temp.id('luna'), jsonb_build_object('kind', 'wet', 'food', 'Otra', 'started_on', current_date - 9)) $$, '22008', null, 'No antes de empezar el actual');
select throws_ok($$ select public.mark_meals(array[pg_temp.id('comida')], current_date, '07:30') $$, '55000', null, 'El anterior ya no se marca');
select throws_ok($$ select public.void_feeding(pg_temp.id('comida_b')) $$, '42501', null, 'No quita un alimento ajeno');
select lives_ok($$ select public.void_feeding(pg_temp.id('lata')) $$, 'Quita el suyo');
select isnt(public.save_feeding(pg_temp.id('luna'), '{"kind": "wet", "food": "Paté"}'), pg_temp.id('lata'), 'y puede empezar otro');

-- ---------------------------------------------------------------------------
-- Rutinas
-- ---------------------------------------------------------------------------
select lives_ok($$ select set_config('tests.rutina', public.save_routine(null, array[pg_temp.id('luna'), pg_temp.id('sol')],
  jsonb_build_object('kind', 'bath', 'schedule', 'every', 'every_count', 3, 'every_unit', 'week', 'starts_on', current_date))::text, true) $$, 'Una rutina para dos mascotas');
select is((select count(*)::int from public.routine_animals), 2, 'queda con las dos');
select throws_ok($$ select public.save_routine(null, array[pg_temp.id('luna'), pg_temp.id('rocco')],
  jsonb_build_object('kind', 'bath', 'schedule', 'daily', 'starts_on', current_date)) $$, '42501', null, 'No incluye una mascota ajena');
select throws_ok($$ select public.save_routine(pg_temp.id('rutina'), array[pg_temp.id('luna'), pg_temp.id('rocco')],
  jsonb_build_object('kind', 'bath', 'schedule', 'daily', 'starts_on', current_date)) $$, '42501', null, 'Ni al corregir');
select throws_ok($$ select public.save_routine(pg_temp.id('rutina_b'), array[pg_temp.id('luna')],
  jsonb_build_object('kind', 'bath', 'schedule', 'daily', 'starts_on', current_date)) $$, '42501', null, 'Ni se queda con una rutina ajena');
select throws_ok($$ select public.mark_routine(pg_temp.id('rutina_b'), current_date) $$, '42501', null, 'Ni la marca');
select throws_ok($$ select public.void_routine(pg_temp.id('rutina_b')) $$, '42501', null, 'Ni la quita');
select throws_ok($$ select public.save_routine(null, '{}', jsonb_build_object('kind', 'bath', 'schedule', 'daily', 'starts_on', current_date)) $$, '22023', null, 'Pide para quién');
select throws_ok($$ select public.save_routine(null, array[pg_temp.id('vieja')], jsonb_build_object('kind', 'bath', 'schedule', 'daily', 'starts_on', current_date)) $$, '55000', null, 'No para un animal archivado');
select throws_ok($$ select public.save_routine(null, array[pg_temp.id('luna')], jsonb_build_object('kind', 'other', 'schedule', 'daily', 'starts_on', current_date)) $$, '23514', null, '«Otra» lleva nombre');
select throws_ok($$ select public.save_routine(null, array[pg_temp.id('luna')], jsonb_build_object('kind', 'walk', 'schedule', 'every', 'starts_on', current_date)) $$, '23514', null, '«Cada tanto» dice cada cuánto');
select throws_ok($$ select public.save_routine(null, array[pg_temp.id('luna')], jsonb_build_object('kind', 'walk', 'schedule', 'weekdays', 'starts_on', current_date)) $$, '22023', null, '«Ciertos días» dice cuáles');
select throws_ok($$ select public.save_routine(null, array[pg_temp.id('luna')], jsonb_build_object('kind', 'walk', 'schedule', 'weekdays', 'weekdays', '[8]'::jsonb, 'starts_on', current_date)) $$, '23514', null, 'y son de la semana');
select lives_ok($$ select set_config('tests.paseo', public.save_routine(null, array[pg_temp.id('sol')],
  jsonb_build_object('kind', 'walk', 'schedule', 'weekdays', 'weekdays', '[5, 1, 1]'::jsonb, 'starts_on', current_date, 'at_time', '18:00'))::text, true) $$, 'Lunes y viernes');
select is((select weekdays from public.routines where id = pg_temp.id('paseo')), array[1, 5]::smallint[], 'en orden y sin repetir');

select lives_ok($$ select public.mark_routine(pg_temp.id('rutina'), current_date - 2) $$, 'La marca un día');
select lives_ok($$ select public.mark_routine(pg_temp.id('rutina'), current_date) $$, 'y otro');
select is((select last_done_on from public.routines where id = pg_temp.id('rutina')), current_date, 'La siguiente cuenta desde el último');
select lives_ok($$ select public.mark_routine(pg_temp.id('rutina'), current_date, false) $$, 'Se deshace');
select is((select last_done_on from public.routines where id = pg_temp.id('rutina')), current_date - 2, 'y vuelve al anterior');
select throws_ok($$ select public.mark_routine(pg_temp.id('rutina'), current_date + 3) $$, '22008', null, 'No se marca a futuro');

-- ---------------------------------------------------------------------------
-- Paseos
-- ---------------------------------------------------------------------------
select set_config('tests.salida', 'c0000000-0000-4000-8000-000000000001', true);
select lives_ok($$ select public.save_walk(pg_temp.id('salida'), array[pg_temp.id('sol'), pg_temp.id('luna')],
  jsonb_build_object('started_at', now() - interval '1 hour', 'duration_seconds', 1680)) $$, 'Guarda un paseo de dos');
select lives_ok($$ select public.save_walk(pg_temp.id('salida'), array[pg_temp.id('sol')],
  jsonb_build_object('started_at', now() - interval '1 hour', 'duration_seconds', 1700)) $$, 'Enviarlo otra vez lo corrige');
select results_eq($$ select duration_seconds, distance_meters, (select count(*)::int from public.walk_animals) from public.walks $$,
  $$ values (1700, null::integer, 1) $$, 'y no lo duplica');
select throws_ok($$ select public.save_walk('c0000000-0000-4000-8000-00000000000b', array[pg_temp.id('sol')],
  jsonb_build_object('started_at', now() - interval '1 hour', 'duration_seconds', 60)) $$, '42501', null, 'No corrige un paseo ajeno');
select throws_ok($$ select public.void_walk('c0000000-0000-4000-8000-00000000000b') $$, '42501', null, 'Ni lo quita');
select throws_ok($$ select public.save_walk(gen_random_uuid(), array[pg_temp.id('sol'), pg_temp.id('rocco')],
  jsonb_build_object('started_at', now() - interval '1 hour', 'duration_seconds', 60)) $$, '42501', null, 'No pasea una mascota ajena');
select throws_ok($$ select public.save_walk(gen_random_uuid(), array[pg_temp.id('sol')],
  jsonb_build_object('started_at', now(), 'duration_seconds', 3600)) $$, '22008', null, 'No termina en el futuro');
select throws_ok($$ select public.save_walk(gen_random_uuid(), array[pg_temp.id('sol')],
  jsonb_build_object('started_at', now() - interval '3 days', 'duration_seconds', 90000)) $$, '23514', null, 'Ni dura más de un día');
select throws_ok($$ select public.save_walk(gen_random_uuid(), array[pg_temp.id('vieja')],
  jsonb_build_object('started_at', now() - interval '1 hour', 'duration_seconds', 60)) $$, '55000', null, 'Ni con un animal archivado');

-- Un cuidador de una sola de las dos: ve la rutina y solo a esa mascota; no escribe.
reset role;
insert into public.bonds (animal_id, party_id, kind, status, origin, created_by)
select pg_temp.id('sol'), b.party_id, 'caregiver', 'active', 'invitation', b.party_id from public.bonds b where b.animal_id = pg_temp.id('rocco') limit 1;
set local role authenticated;
select pg_temp.soy('beto');
select results_eq($$ select animal_id from public.routine_animals where routine_id = pg_temp.id('rutina') $$, $$ values (pg_temp.id('sol')) $$, 'Ve solo la mascota con la que tiene vínculo');
select is((select count(*)::int from public.routine_marks where routine_id = pg_temp.id('rutina')), 1, 'y si ya se hizo');
select throws_ok($$ select public.mark_routine(pg_temp.id('rutina'), current_date) $$, '42501', null, 'pero no la marca');
select throws_ok($$ select public.save_diary_entry(pg_temp.id('sol'), null, '{"mood": "usual"}') $$, '42501', null, 'ni escribe en su diario');
select is((select count(*)::int from public.walks where id = pg_temp.id('salida')), 1, 've su paseo');
select throws_ok($$ select public.void_walk(pg_temp.id('salida')) $$, '42501', null, 'y no lo quita');
select pg_temp.soy('ana');
select lives_ok($$ select public.void_walk(pg_temp.id('salida')) $$, 'Quien paseó sí lo quita');

select lives_ok($$ select public.save_routine(pg_temp.id('rutina'), array[pg_temp.id('sol')],
  jsonb_build_object('kind', 'bath', 'schedule', 'daily', 'starts_on', current_date)) $$, 'Cambia para quién es');
select results_eq($$ select animal_id from public.routine_animals where routine_id = pg_temp.id('rutina') $$, $$ values (pg_temp.id('sol')) $$, 'y solo queda Sol');
select lives_ok($$ select public.void_routine(pg_temp.id('paseo')) $$, 'Quita una rutina');
select throws_ok($$ select public.mark_routine(pg_temp.id('paseo'), current_date) $$, '42501', null, 'y ya no se marca');

-- Al eliminar una mascota se va lo suyo; una rutina compartida sigue con las demás.
select public.save_routine(pg_temp.id('rutina'), array[pg_temp.id('sol'), pg_temp.id('luna')],
  jsonb_build_object('kind', 'bath', 'schedule', 'daily', 'starts_on', current_date));
reset role;
select lives_ok($$ select private.delete_animal(pg_temp.id('luna')) $$, 'Se elimina una mascota con diario, comida y rutinas');
select is((select count(*)::int from public.routines where id = pg_temp.id('rutina')), 1, 'La rutina sigue con la otra');
select lives_ok($$ select private.delete_animal(pg_temp.id('sol')) $$, 'Se elimina la otra');
select is_empty($$ select 1 from public.routines where id in (pg_temp.id('rutina'), pg_temp.id('paseo')) $$, 'y con ella sus rutinas');
select is_empty($$ select 1 from public.walks where id = pg_temp.id('salida') $$, 'y sus paseos');

select * from finish();
rollback;
