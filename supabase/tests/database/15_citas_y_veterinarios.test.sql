-- Veterinarios privados de cada persona, citas de un animal propio y consultas
-- que entran al historial sin perder nada de lo anterior.
begin;
select plan(80);

insert into auth.users (id, email) values
  ('a0000000-0000-4000-8000-00000000000a', 'ana@example.test'),
  ('b0000000-0000-4000-8000-00000000000b', 'beto@example.test');

create function pg_temp.sesion(p_who text) returns void language sql as $$
  select set_config('request.jwt.claims', jsonb_build_object(
    'sub', case p_who when 'ana' then 'a0000000-0000-4000-8000-00000000000a' else 'b0000000-0000-4000-8000-00000000000b' end,
    'role', 'authenticated',
    'amr', jsonb_build_array(jsonb_build_object('method', 'password', 'timestamp', extract(epoch from now())::bigint))
  )::text, true);
$$;
create function pg_temp.id(p_name text) returns uuid language sql stable as
$$ select current_setting('tests.' || p_name)::uuid $$;
create function pg_temp.guardar(p_name text, p_id uuid) returns void language sql as
$$ select set_config('tests.' || p_name, p_id::text, true) $$;
-- Una cita con lo mínimo más lo que se pase.
create function pg_temp.cita(p_animal text, p_more jsonb default '{}') returns uuid language sql as $$
  select public.schedule_appointment(pg_temp.id(p_animal), jsonb_build_object(
    'reason', 'checkup', 'scheduled_on', current_date + 4, 'time_zone', 'America/Mazatlan') || p_more)
$$;
grant execute on all functions in schema pg_temp to authenticated;

set local role authenticated;
select pg_temp.sesion('beto');
select pg_temp.guardar('rocco', public.create_animal('Rocco', (select id from public.taxa where slug = 'perro')));
select pg_temp.guardar('vet_beto', public.save_veterinarian(null, '{"name": "Dr. Beto"}'));
select pg_temp.guardar('cita_beto', pg_temp.cita('rocco'));
select pg_temp.guardar('nota_beto', public.record_health(pg_temp.id('rocco'), 'note', current_date - 1, 'day', 'De Rocco'));
select pg_temp.guardar('consulta_beto', public.record_visit(pg_temp.id('rocco'), '{"reason": "sick"}', null, current_date - 1));
select pg_temp.sesion('ana');
select pg_temp.guardar('max', public.create_animal('Max', (select id from public.taxa where slug = 'perro')));
select pg_temp.guardar('luna', public.create_animal('Luna', (select id from public.taxa where slug = 'gato')));

-- ---------------------------------------------------------------------------
-- Veterinarios
-- ---------------------------------------------------------------------------
select lives_ok($$ select pg_temp.guardar('elena', public.save_veterinarian(null, jsonb_build_object(
  'name', '  Dra. Elena Ríos ', 'clinic', 'Clínica de ejemplo', 'phone', '667 000 0000 ext. 5', 'hours', '',
  'handles_emergencies', true), array[pg_temp.id('max'), pg_temp.id('luna')])) $$, 'Guarda un veterinario');
select results_eq($$ select name, clinic, hours, handles_emergencies from public.veterinarians $$,
  $$ values ('Dra. Elena Ríos', 'Clínica de ejemplo', null::text, true) $$, 'recortado, y solo ve el suyo');
select is((select count(*) from public.animal_veterinarians), 2::bigint, 'Es el habitual de dos mascotas');
select throws_ok($$ select public.save_veterinarian(null, '{"name": "dra. elena ríos"}') $$, 'PT409', null, 'Un nombre, un veterinario');
select throws_ok($$ select public.save_veterinarian(null, '{"name": "  "}') $$, '22023', null, 'El nombre es obligatorio');
select throws_ok($$ select public.save_veterinarian(null, '{"name": "X", "phone": "sin número"}') $$, '23514', null, 'Teléfono sin dígitos');
select throws_ok($$ select public.save_veterinarian(null, jsonb_build_object('name', repeat('a', 121))) $$, '23514', null, 'Nombre demasiado largo');
select throws_ok($$ select public.save_veterinarian(null, '{"name": "Otro"}', array[pg_temp.id('rocco')]) $$, '42501', 'No encontramos este animal', 'No es el habitual de una mascota ajena');
select throws_ok($$ select public.save_veterinarian(pg_temp.id('vet_beto'), '{"name": "Mío"}') $$, '42501', 'No encontramos este veterinario', 'No edita uno ajeno');
select throws_ok($$ select public.delete_veterinarian(pg_temp.id('vet_beto')) $$, '42501', 'No encontramos este veterinario', 'ni lo elimina');
select throws_ok($$ insert into public.veterinarians (party_id, name) values (private.current_party_id(), 'Directo') $$, '42501', null, 'No se escribe directamente');
select lives_ok($$ select pg_temp.guardar('hospital', public.save_veterinarian(null, '{"name": "Hospital"}', array[pg_temp.id('luna')])) $$, 'Otro pasa a ser el habitual de Luna');
select results_eq($$ select animal_id, veterinarian_id from public.animal_veterinarians order by animal_id = pg_temp.id('luna') $$,
  $$ values (pg_temp.id('max'), pg_temp.id('elena')), (pg_temp.id('luna'), pg_temp.id('hospital')) $$, 'Cada mascota conserva uno solo');
select lives_ok($$ select public.save_veterinarian(pg_temp.id('hospital'), '{"name": "Hospital", "clinic": "Centro"}') $$, 'Edita sin tocar los habituales');
select is((select count(*) from public.animal_veterinarians where veterinarian_id = pg_temp.id('hospital')), 1::bigint, 'que siguen igual');
select is(public.remember_veterinarian(' HOSPITAL '), pg_temp.id('hospital'), 'Recordar uno que ya está no lo repite');
select is(public.remember_veterinarian(' '), null, 'ni guarda un nombre vacío');

-- ---------------------------------------------------------------------------
-- Citas
-- ---------------------------------------------------------------------------
select pg_temp.guardar('nota', public.record_health(pg_temp.id('max'), 'note', current_date - 1, 'day', 'Comió menos'));
select lives_ok($$ select pg_temp.guardar('cita', pg_temp.cita('max', jsonb_build_object(
  'reason', 'follow_up', 'detail', ' Revisar el oído. ', 'scheduled_time', '11:30', 'veterinarian', 'Dr. Nuevo',
  'questions', jsonb_build_array(' ¿Dejamos las gotas? ', ' '), 'note_ids', jsonb_build_array(pg_temp.id('nota'))))) $$, 'Agenda una cita');
select results_eq(
  $$ select reason::text, detail, scheduled_time, veterinarian_name, questions, status::text from public.appointments $$,
  $$ values ('follow_up', 'Revisar el oído.', time '11:30', 'Dr. Nuevo', array['¿Dejamos las gotas?'], 'scheduled') $$,
  'con sus datos limpios, y no ve las ajenas');
select is((select v.name from public.veterinarians v join public.appointments a on a.veterinarian_id = v.id), 'Dr. Nuevo', 'El veterinario nuevo queda guardado');
select throws_ok($$ select pg_temp.cita('rocco') $$, '42501', 'No encontramos este animal', 'No agenda para una mascota ajena');
select throws_ok($$ select pg_temp.cita('max', jsonb_build_object('scheduled_on', current_date - 3)) $$, '22008', null, 'No agenda en el pasado');
select throws_ok($$ select pg_temp.cita('max', jsonb_build_object('scheduled_on', current_date + 2000)) $$, '22008', null, 'ni a varios años');
select throws_ok($$ select pg_temp.cita('max', '{"scheduled_on": null}') $$, '22023', null, 'El día es obligatorio');
select throws_ok($$ select pg_temp.cita('max', '{"reason": null}') $$, '22023', null, 'y el motivo');
select throws_ok($$ select pg_temp.cita('max', '{"time_zone": "Marte/Base"}') $$, '22023', null, 'Zona inexistente');
select throws_ok($$ select pg_temp.cita('max', jsonb_build_object('questions', jsonb_build_array(repeat('a', 201)))) $$, '23514', null, 'Pregunta demasiado larga');
select throws_ok($$ select pg_temp.cita('max', '{"questions": "una"}') $$, '22023', null, 'Las preguntas son una lista');
select throws_ok($$ select pg_temp.cita('max', jsonb_build_object('note_ids', jsonb_build_array(pg_temp.id('nota_beto')))) $$, '42501', 'No encontramos esta nota', 'No lleva notas ajenas');
select throws_ok($$ select pg_temp.cita('max', jsonb_build_object('from_visit_id', pg_temp.id('consulta_beto'))) $$, '42501', 'No encontramos esta consulta', 'ni sale de una consulta ajena');
select throws_ok($$ select public.update_appointment(pg_temp.id('cita_beto'), '{"detail": "x"}') $$, '42501', 'No encontramos esta cita', 'No cambia una cita ajena');
select throws_ok($$ select public.cancel_appointment(pg_temp.id('cita_beto')) $$, '42501', 'No encontramos esta cita', 'ni la cancela');
select throws_ok($$ select public.record_visit(pg_temp.id('max'), '{}', pg_temp.id('cita_beto')) $$, '42501', 'No encontramos esta cita', 'ni la convierte en consulta');
select throws_ok($$ update public.appointments set detail = 'x' $$, '42501', null, 'No se escribe directamente');
select lives_ok($$ select public.update_appointment(pg_temp.id('cita'), jsonb_build_object('scheduled_time', null, 'scheduled_on', current_date + 6)) $$, 'Cambia el día y quita la hora');
select results_eq($$ select scheduled_on, scheduled_time, detail, cardinality(questions), version from public.appointments $$,
  $$ values (current_date + 6, null::time, 'Revisar el oído.', 1, 2) $$, 'sin perder lo demás');
select throws_ok($$ select public.update_appointment(pg_temp.id('cita'), jsonb_build_object('scheduled_on', current_date - 3)) $$, '22008', null, 'Tampoco se mueve al pasado');
select throws_ok($$ select public.cancel_appointment(pg_temp.id('cita'), true) $$, '22008', null, '«No fuimos» no aplica a una cita futura');

-- Renombrar corrige la cita por venir; eliminar conserva el nombre.
select public.save_veterinarian((select veterinarian_id from public.appointments), '{"name": "Dr. Corregido"}');
select is((select veterinarian_name from public.appointments), 'Dr. Corregido', 'La cita muestra el nombre corregido');
select public.delete_veterinarian((select veterinarian_id from public.appointments));
select results_eq($$ select veterinarian_name, veterinarian_id from public.appointments $$,
  $$ values ('Dr. Corregido', null::uuid) $$, 'Eliminar al veterinario conserva su nombre');

-- Despedir o archivar las quita; deshacer las devuelve.
select pg_temp.guardar('cancelada', pg_temp.cita('max'));
select public.cancel_appointment(pg_temp.id('cancelada'));
select public.archive_animal(pg_temp.id('max'));
select is((select count(*) from public.appointments where status = 'scheduled'), 0::bigint, 'Archivar quita sus citas');
select throws_ok($$ select pg_temp.cita('max') $$, '55000', null, 'Archivado no recibe citas');
select public.farewell_animal(pg_temp.id('max'));
select public.restore_animal(pg_temp.id('max'));
select results_eq($$ select id from public.appointments where status = 'scheduled' $$,
  $$ values (pg_temp.id('cita')) $$, 'Deshacer devuelve la pendiente, no la que se canceló');
select throws_ok($$ select public.update_appointment(pg_temp.id('cancelada'), '{"detail": "x"}') $$, '55000', null, 'Una cancelada ya no cambia');

-- ---------------------------------------------------------------------------
-- Consultas
-- ---------------------------------------------------------------------------
select throws_ok($$ select public.record_visit(pg_temp.id('max'), '{}', pg_temp.id('cita')) $$, '22008', null, 'Una cita futura no es consulta todavía');
reset role;
update public.appointments set scheduled_on = current_date - 2 where id = pg_temp.id('cita');
set local role authenticated;
select lives_ok($$ select public.update_appointment(pg_temp.id('cita'), '{"detail": "Oído"}') $$, 'A una cita que ya pasó se le corrige lo demás');
select throws_ok($$ select public.record_visit(pg_temp.id('luna'), '{}', pg_temp.id('cita')) $$, '42501', null, 'La cita es de una sola mascota');
select lives_ok($$ select pg_temp.guardar('consulta', public.record_visit(pg_temp.id('max'), jsonb_build_object(
  'reason', 'surgery', 'attended_by', 'Dra. Ruiz', 'instructions', E'Limpiar.\nVolver.', 'answers', jsonb_build_array('Sí'),
  'weight', jsonb_build_object('value', 31.4, 'unit', 'kg')), pg_temp.id('cita'))) $$, 'La cita se convierte en consulta');
select results_eq(
  $$ select r.kind::text, r.occurred_on, v.reason::text, v.detail, v.attended_by, v.instructions, v.questions, v.answers
     from public.health_records r join public.health_record_visits v on v.record_id = r.id $$,
  $$ values ('visit', current_date - 2, 'follow_up', 'Oído', 'Dra. Ruiz', E'Limpiar.\nVolver.', array['¿Dejamos las gotas?'], array['Sí']) $$,
  'con el día, el motivo y las preguntas de la cita');
select results_eq($$ select status::text, visit_id from public.appointments where id = pg_temp.id('cita') $$,
  $$ values ('completed', pg_temp.id('consulta')) $$, 'La cita queda cerrada');
select ok(exists (select 1 from public.veterinarians where name = 'Dra. Ruiz'), 'Quien atendió queda guardado');
select results_eq($$ select w.grams, w.method::text, r.occurred_on from public.health_records r
  join public.health_record_weights w on w.record_id = r.id where r.visit_id = pg_temp.id('consulta') $$,
  $$ values (31400.000, 'vet', current_date - 2) $$, 'El peso entra a su gráfica');
select throws_ok($$ select public.record_visit(pg_temp.id('max'), '{}', pg_temp.id('cita')) $$, '55000', null, 'Repetirlo no crea otra consulta');
select throws_ok($$ select public.record_visit(pg_temp.id('max'), '{"reason": "sick"}', null, current_date + 3) $$, '22008', null, 'Una consulta no es futura');
select throws_ok($$ select public.record_visit(pg_temp.id('max'), '{}', null, current_date) $$, '23502', null, 'Sin cita, el motivo es obligatorio');
select throws_ok($$ select public.record_visit(pg_temp.id('max'), '{"reason": "sick", "questions": ["¿A?"]}', null, current_date) $$, '23514', null, 'Una respuesta por pregunta');
select throws_ok($$ select public.record_visit(pg_temp.id('rocco'), '{"reason": "sick"}', null, current_date) $$, '42501', null, 'No registra consultas ajenas');

select lives_ok($$ select public.correct_visit(pg_temp.id('consulta'), '{"reason": "follow_up", "attended_by": "Dra. Ruiz",
  "questions": ["¿Dejamos las gotas?"], "answers": [""], "weight": {"value": 31.6, "unit": "kg"}}', current_date - 1) $$, 'Corrige la consulta');
select is((select data -> 'details' ->> 'instructions' from public.health_record_versions where record_id = pg_temp.id('consulta')),
  E'Limpiar.\nVolver.', 'y guarda la versión anterior');
select results_eq($$ select w.value, r.occurred_on, r.version from public.health_records r
  join public.health_record_weights w on w.record_id = r.id where r.visit_id = pg_temp.id('consulta') $$,
  $$ values (31.600, current_date - 1, 2) $$, 'El mismo peso se corrige con ella');
select lives_ok($$ select public.correct_visit(pg_temp.id('consulta'), '{"reason": "follow_up"}', current_date - 1) $$, 'Corregir sin mencionar el peso');
select is((select status::text from public.health_records where visit_id = pg_temp.id('consulta')), 'active', 'no lo toca');
select lives_ok($$ select public.correct_visit(pg_temp.id('consulta'), '{"reason": "follow_up", "weight": null}', current_date - 1) $$, 'Quitar el peso');
select is((select status::text from public.health_records where visit_id = pg_temp.id('consulta')), 'voided', 'lo anula, no lo borra');
select throws_ok($$ select public.correct_visit(pg_temp.id('nota'), '{}', current_date) $$, '42501', null, 'Una nota no es una consulta');
select is((select version from public.health_records where id = pg_temp.id('nota')), 1, 'y queda intacta');
select throws_ok($$ select public.correct_visit(pg_temp.id('consulta_beto'), '{"reason": "sick"}', current_date) $$, '42501', null, 'No corrige una consulta ajena');

-- Lo que sale de la consulta
select pg_temp.guardar('vacuna', public.record_health(pg_temp.id('max'), 'vaccine', current_date - 1, 'day', null, '{"vaccine_name": "Rabia"}'));
select lives_ok($$ select public.link_to_visit(pg_temp.id('consulta'), pg_temp.id('vacuna')) $$, 'Une la vacuna a la consulta');
select is((select visit_id from public.health_records where id = pg_temp.id('vacuna')), pg_temp.id('consulta'), 'y queda unida');
select throws_ok($$ select public.link_to_visit(pg_temp.id('consulta'), pg_temp.id('nota_beto')) $$, '42501', 'No encontramos este registro', 'No une un registro ajeno');
select throws_ok($$ select public.link_to_visit(pg_temp.id('consulta_beto'), pg_temp.id('vacuna')) $$, '42501', 'No encontramos esta consulta', 'ni a una consulta ajena');
select lives_ok($$ select pg_temp.guardar('siguiente', pg_temp.cita('max', jsonb_build_object('from_visit_id', pg_temp.id('consulta')))) $$, 'Agenda la próxima cita desde la consulta');
select lives_ok($$ select public.void_health(pg_temp.id('consulta'), 'other', 'Está repetida') $$, 'Anula la consulta con su motivo');
select is((select status::text from public.health_records where id = pg_temp.id('vacuna')), 'active', 'Lo que salió de ella se queda');
select throws_ok($$ select public.link_to_visit(pg_temp.id('consulta'), pg_temp.id('vacuna')) $$, '42501', null, 'A una anulada no se le une nada');

-- ---------------------------------------------------------------------------
-- Otra persona, sin sesión y eliminar la cuenta
-- ---------------------------------------------------------------------------
select pg_temp.sesion('beto');
select is((select count(*) from public.appointments where animal_id = pg_temp.id('max')) + (select count(*) from public.health_record_visits
  where record_id = pg_temp.id('consulta')) + (select count(*) from public.veterinarians where name <> 'Dr. Beto')
  + (select count(*) from public.animal_veterinarians), 0::bigint, 'Beto no ve nada de Ana');
select pg_temp.sesion('ana');
select lives_ok($$ select public.delete_my_account() $$, 'Eliminar la cuenta no se atora con citas ni consultas');
reset role;
select is((select count(*) from public.appointments where animal_id = pg_temp.id('max')) + (select count(*) from public.health_record_visits
  where record_id = pg_temp.id('consulta')) + (select count(*) from public.veterinarians where name <> 'Dr. Beto'),
  0::bigint, 'y no deja citas, consultas ni veterinarios');
select ok(exists (select 1 from public.appointments where id = pg_temp.id('cita_beto')), 'Lo de Beto sigue');

set local role anon;
select throws_ok($$ select * from public.veterinarians $$, '42501', null, 'Sin sesión no se lee');
select * from finish();
rollback;
