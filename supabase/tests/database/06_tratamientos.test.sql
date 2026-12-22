-- Tratamientos: calcular la pauta, activar, marcar, corregir, terminar y anular
-- solo como tutor vigente; aislamiento entre personas; validaciones.
begin;
select plan(51);

insert into auth.users (id, email) values
  ('a0000000-0000-4000-8000-00000000000a', 'ana@example.test'),
  ('b0000000-0000-4000-8000-00000000000b', 'beto@example.test');

-- Fecha local de hoy en la zona de las pruebas.
select set_config('tests.today', (now() at time zone 'America/Mazatlan')::date::text, true);

-- ---------------------------------------------------------------------------
-- Ana registra a Max.
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a0000000-0000-4000-8000-00000000000a", "role": "authenticated"}', true);
select set_config('tests.max', public.create_animal('Max', (select id from public.taxa where slug = 'perro'))::text, true);

-- Cada 12 horas desde mañana a las 8:00, por 7 días.
select set_config('tests.input12', jsonb_build_object(
  'medication', '  Amoxicilina 250 mg ', 'instructions', 'Una tableta cada 12 horas con comida.',
  'prescribed_by', 'Dra. Ruiz', 'dose_amount', 1, 'dose_unit', 'tablet', 'route', 'oral',
  'schedule', 'interval', 'interval_hours', 12, 'first_time', '08:00',
  'starts_on', current_setting('tests.today')::date + 1, 'duration_days', 7,
  'time_zone', 'America/Mazatlan')::text, true);

select results_eq(
  $$ select count(*)::int from public.preview_treatment(current_setting('tests.max')::uuid,
       current_setting('tests.input12')::jsonb) $$,
  $$ values (14) $$,
  'La vista previa de «cada 12 h por 7 días» da 14 tomas'
);
select is_empty(
  $$ select id from public.treatments $$,
  'La vista previa no guarda nada'
);

select lives_ok(
  $$ select set_config('tests.t12', public.create_treatment(current_setting('tests.max')::uuid,
       current_setting('tests.input12')::jsonb)::text, true) $$,
  'Ana activa el tratamiento'
);

select results_eq(
  $$ select t.medication, t.dose_count, t.times, t.status::text, t.source::text, t.created_by = p.id,
            t.duration_days::int
     from public.treatments t, public.parties p
     where t.id = current_setting('tests.t12')::uuid $$,
  $$ values ('Amoxicilina 250 mg'::text, 14, array['08:00', '20:00']::time[], 'active'::text, 'tutor'::text, true, 7) $$,
  'Se guarda con nombre recortado, 14 tomas, 8:00 y 20:00, autor de la sesión y fuente tutor'
);

select results_eq(
  $$ select count(*)::int, count(*) filter (where status = 'pending')::int,
            min(scheduled_at) = ((current_setting('tests.today')::date + 1) + time '08:00') at time zone 'America/Mazatlan',
            max(scheduled_at) = ((current_setting('tests.today')::date + 7) + time '20:00') at time zone 'America/Mazatlan'
     from public.treatment_doses where treatment_id = current_setting('tests.t12')::uuid $$,
  $$ values (14, 14, true, true) $$,
  'Se crean las 14 tomas pendientes, de mañana 8:00 al séptimo día 20:00 (hora local)'
);

select results_eq(
  $$ select count(*)::int from public.preview_treatment(current_setting('tests.max')::uuid, jsonb_build_object(
       'medication', 'Gotas', 'dose_amount', 3, 'dose_unit', 'drops', 'schedule', 'times_per_day',
       'times', jsonb_build_array('21:00', '09:00', '09:00'),
       'starts_on', current_setting('tests.today')::date + 1, 'ends_on', current_setting('tests.today')::date + 3,
       'time_zone', 'America/Mazatlan')) $$,
  $$ values (6) $$,
  'Varias veces al día con fecha de fin: horas repetidas se juntan y el último día cuenta completo'
);

select results_eq(
  $$ select count(*)::int from public.preview_treatment(current_setting('tests.max')::uuid, jsonb_build_object(
       'medication', 'Pipeta', 'dose_amount', 1, 'dose_unit', 'application', 'schedule', 'weekdays',
       'times', jsonb_build_array('09:00'), 'weekdays', jsonb_build_array(1, 4),
       'starts_on', current_setting('tests.today')::date + 1, 'duration_days', 14,
       'time_zone', 'America/Mazatlan')) $$,
  $$ values (4) $$,
  'Lunes y jueves durante 14 días da 4 tomas'
);

select results_eq(
  $$ select count(*)::int from public.preview_treatment(current_setting('tests.max')::uuid, jsonb_build_object(
       'medication', 'Jarabe', 'dose_amount', 2.5, 'dose_unit', 'ml', 'schedule', 'interval',
       'interval_hours', 48, 'first_time', '10:00',
       'starts_on', current_setting('tests.today')::date + 1, 'duration_days', 7,
       'time_zone', 'America/Mazatlan')) $$,
  $$ values (4) $$,
  'Cada 48 horas durante 7 días da 4 tomas'
);

select results_eq(
  $$ select array_agg((scheduled_at at time zone 'America/Mazatlan')::time order by scheduled_at)
     from public.preview_treatment(current_setting('tests.max')::uuid, jsonb_build_object(
       'medication', 'Jarabe', 'dose_amount', 1, 'dose_unit', 'ml', 'schedule', 'interval',
       'interval_hours', 8, 'first_time', '14:00',
       'starts_on', current_setting('tests.today')::date + 1, 'duration_days', 1,
       'time_zone', 'America/Mazatlan')) $$,
  $$ values (array['14:00', '22:00', '06:00']::time[]) $$,
  'Cada 8 horas desde las 14:00 por un día: 14:00, 22:00 y 6:00 del día siguiente'
);

-- Validaciones.
select throws_ok(
  $$ select * from public.preview_treatment(current_setting('tests.max')::uuid,
       current_setting('tests.input12')::jsonb || '{"dose_amount": 0}') $$,
  '22023', null, 'La dosis no puede ser 0'
);
select throws_ok(
  $$ select * from public.preview_treatment(current_setting('tests.max')::uuid,
       (current_setting('tests.input12')::jsonb - 'duration_days')
       || jsonb_build_object('ends_on', current_setting('tests.today')::date)) $$,
  '22008', null, 'El fin no puede ser antes del inicio'
);
select throws_ok(
  $$ select * from public.preview_treatment(current_setting('tests.max')::uuid,
       current_setting('tests.input12')::jsonb || '{"duration_days": 181}') $$,
  '22023', null, 'Como máximo 180 días'
);
select throws_ok(
  $$ select * from public.preview_treatment(current_setting('tests.max')::uuid, jsonb_build_object(
       'medication', 'X', 'dose_amount', 1, 'dose_unit', 'tablet', 'schedule', 'times_per_day',
       'times', (select jsonb_agg(to_char(time '00:00' + make_interval(mins => n * 50), 'HH24:MI'))
                 from generate_series(0, 24) n),
       'starts_on', current_setting('tests.today')::date + 1, 'duration_days', 1,
       'time_zone', 'America/Mazatlan')) $$,
  '22023', null, 'Como máximo 24 tomas al día'
);
select throws_ok(
  $$ select * from public.preview_treatment(current_setting('tests.max')::uuid,
       current_setting('tests.input12')::jsonb || '{"interval_hours": 5}') $$,
  '22023', null, 'Solo intervalos que dividen el día (o cada 2 o 3 días)'
);
select throws_ok(
  $$ select * from public.preview_treatment(current_setting('tests.max')::uuid,
       current_setting('tests.input12')::jsonb || '{"medication": "   "}') $$,
  '22023', null, 'El medicamento es obligatorio'
);
select throws_ok(
  $$ select public.create_treatment(current_setting('tests.max')::uuid,
       current_setting('tests.input12')::jsonb || '{"dose_unit": "other"}') $$,
  '23514', null, 'La unidad «Otra» exige escribirla'
);
select throws_ok(
  $$ select * from public.preview_treatment(current_setting('tests.max')::uuid,
       current_setting('tests.input12')::jsonb || '{"time_zone": "Marte/Olimpo"}') $$,
  '22023', null, 'La zona horaria debe existir'
);
select throws_ok(
  $$ select * from public.preview_treatment(current_setting('tests.max')::uuid,
       current_setting('tests.input12')::jsonb
       || jsonb_build_object('starts_on', current_setting('tests.today')::date - 40)) $$,
  '22008', null, 'El inicio no puede ser de hace más de 30 días'
);

-- ---------------------------------------------------------------------------
-- Marcar tomas. Tratamiento de hoy a las 0:00 y 12:00 por 3 días.
-- ---------------------------------------------------------------------------
select set_config('tests.thoy', public.create_treatment(current_setting('tests.max')::uuid, jsonb_build_object(
  'medication', 'Meloxicam', 'dose_amount', 0.5, 'dose_unit', 'ml', 'schedule', 'times_per_day',
  'times', jsonb_build_array('00:00', '12:00'),
  'starts_on', current_setting('tests.today')::date, 'duration_days', 3,
  'time_zone', 'America/Mazatlan'))::text, true);
select set_config('tests.d1', (select id::text from public.treatment_doses
  where treatment_id = current_setting('tests.thoy')::uuid order by scheduled_at limit 1), true);
select set_config('tests.d2', (select id::text from public.treatment_doses
  where treatment_id = current_setting('tests.thoy')::uuid order by scheduled_at offset 1 limit 1), true);
select set_config('tests.dlast', (select id::text from public.treatment_doses
  where treatment_id = current_setting('tests.thoy')::uuid order by scheduled_at desc limit 1), true);

select lives_ok(
  $$ select public.mark_dose(current_setting('tests.d1')::uuid, 'given') $$,
  'Ana marca la primera toma como administrada'
);
select results_eq(
  $$ select d.status::text, d.given_at is not null, d.marked_by = p.id, d.version
     from public.treatment_doses d, public.parties p where d.id = current_setting('tests.d1')::uuid $$,
  $$ values ('given'::text, true, true, 1) $$,
  'La toma queda administrada, con hora y autor'
);
select throws_ok(
  $$ select public.mark_dose(current_setting('tests.d1')::uuid, 'given') $$,
  'PT409', 'Esta toma ya está registrada', 'Marcarla otra vez avisa que ya está registrada'
);
select throws_ok(
  $$ select public.mark_dose(current_setting('tests.d1')::uuid, 'skipped') $$,
  'PT409', null, 'Tampoco se puede omitir una toma ya registrada'
);
select lives_ok(
  $$ select public.mark_dose(current_setting('tests.d1')::uuid, 'given', p_extra => true, p_note => 'Dosis extra') $$,
  'Con confirmación se registra una dosis extra'
);
select results_eq(
  $$ select count(*)::int, bool_and(status = 'given') from public.treatment_doses
     where treatment_id = current_setting('tests.thoy')::uuid and extra $$,
  $$ values (1, true) $$,
  'La dosis extra es otra fila; la original no cambia'
);
select lives_ok(
  $$ select public.mark_dose(current_setting('tests.d2')::uuid, 'skipped', p_skip_reason => 'refused', p_note => ' No se dejó ') $$,
  'Ana omite la segunda toma con motivo'
);
select results_eq(
  $$ select status::text, skip_reason::text, note, given_at from public.treatment_doses
     where id = current_setting('tests.d2')::uuid $$,
  $$ values ('skipped'::text, 'refused'::text, 'No se dejó'::text, null::timestamptz) $$,
  'La omitida guarda motivo y nota, sin hora de administración'
);
select throws_ok(
  $$ select public.mark_dose(current_setting('tests.dlast')::uuid, 'given') $$,
  '22008', null, 'No se marca como administrada una toma de dentro de más de 24 h'
);
select throws_ok(
  $$ select public.mark_dose(current_setting('tests.dlast')::uuid, 'given', now() + interval '1 hour') $$,
  '22008', null, 'La hora de administración no puede estar en el futuro'
);
select throws_ok(
  $$ select public.mark_dose(current_setting('tests.dlast')::uuid, 'pending') $$,
  '22023', null, 'Marcar solo acepta administrada u omitida'
);

-- Corregir y deshacer.
select lives_ok(
  $$ select public.correct_dose(current_setting('tests.d2')::uuid, 'pending') $$,
  'Deshacer devuelve la toma a pendiente'
);
select results_eq(
  $$ select d.status::text, d.version, d.marked_by, d.note, v.version, v.data ->> 'status', v.data ->> 'skip_reason'
     from public.treatment_doses d join public.treatment_dose_versions v on v.dose_id = d.id
     where d.id = current_setting('tests.d2')::uuid $$,
  $$ values ('pending'::text, 2, null::uuid, null::text, 1, 'skipped'::text, 'refused'::text) $$,
  'La versión anterior queda guardada'
);
select throws_ok(
  $$ select public.correct_dose(current_setting('tests.d2')::uuid, 'given', now()) $$,
  '55000', null, 'No se corrige una toma pendiente (se marca)'
);

-- Escritura directa prohibida.
select throws_ok(
  $$ update public.treatment_doses set status = 'given' where id = current_setting('tests.d2')::uuid $$,
  '42501', null, 'No se actualizan tomas directamente'
);
select throws_ok(
  $$ insert into public.treatments (animal_id, medication, dose_amount, dose_unit, schedule, times,
       starts_at_local, ends_before_local, time_zone, dose_count, created_by)
     values (current_setting('tests.max')::uuid, 'X', 1, 'tablet', 'times_per_day', '{08:00}',
       now()::timestamp, now()::timestamp + interval '1 day', 'UTC', 1, gen_random_uuid()) $$,
  '42501', null, 'No se insertan tratamientos directamente'
);
select throws_ok(
  $$ update public.treatment_dose_versions set data = '{}' $$,
  '42501', null, 'Las versiones no se pueden cambiar'
);
select throws_ok(
  $$ delete from public.treatment_doses where id = current_setting('tests.d1')::uuid $$,
  '42501', null, 'Las tomas no se borran'
);

-- ---------------------------------------------------------------------------
-- Beto no ve ni toca nada de Max.
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub": "b0000000-0000-4000-8000-00000000000b", "role": "authenticated"}', true);

select is_empty(
  $$ select id from public.treatments union all select id from public.treatment_doses
     union all select id from public.treatment_dose_versions $$,
  'Beto no ve tratamientos, tomas ni versiones ajenas'
);
select throws_ok(
  $$ select * from public.preview_treatment(current_setting('tests.max')::uuid, current_setting('tests.input12')::jsonb) $$,
  '42501', null, 'Beto no calcula tratamientos para Max'
);
select throws_ok(
  $$ select public.create_treatment(current_setting('tests.max')::uuid, current_setting('tests.input12')::jsonb) $$,
  '42501', null, 'Beto no crea tratamientos para Max'
);
select throws_ok(
  $$ select public.mark_dose(current_setting('tests.d2')::uuid, 'given') $$,
  '42501', null, 'Beto no marca tomas de Max'
);
select throws_ok(
  $$ select public.finish_treatment(current_setting('tests.thoy')::uuid) $$,
  '42501', null, 'Beto no termina tratamientos de Max'
);
select throws_ok(
  $$ select public.mark_dose(gen_random_uuid(), 'given') $$,
  '42501', null, 'Una toma inexistente da el mismo error que una ajena'
);

-- ---------------------------------------------------------------------------
-- Terminar y anular.
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub": "a0000000-0000-4000-8000-00000000000a", "role": "authenticated"}', true);

select lives_ok(
  $$ select public.finish_treatment(current_setting('tests.thoy')::uuid) $$,
  'Ana termina el tratamiento antes de tiempo'
);
select results_eq(
  $$ select t.status::text,
            (select count(*)::int from public.treatment_doses d
             where d.treatment_id = t.id and d.status = 'pending' and d.scheduled_at > now()),
            (select count(*) > 0 from public.treatment_doses d where d.treatment_id = t.id and d.status = 'cancelled'),
            (select status::text from public.treatment_doses where id = current_setting('tests.d1')::uuid)
     from public.treatments t where t.id = current_setting('tests.thoy')::uuid $$,
  $$ values ('finished'::text, 0, true, 'given'::text) $$,
  'Queda terminado: las tomas futuras se cancelan y las ya dadas no cambian'
);
select throws_ok(
  $$ select public.mark_dose(current_setting('tests.dlast')::uuid, 'skipped') $$,
  '55000', null, 'Una toma cancelada no se registra'
);
select throws_ok(
  $$ select public.finish_treatment(current_setting('tests.thoy')::uuid) $$,
  '55000', null, 'Un tratamiento terminado no se termina otra vez'
);

select lives_ok(
  $$ select public.void_treatment(current_setting('tests.t12')::uuid, 'mistake', 'Lo capturé dos veces') $$,
  'Ana anula un tratamiento con motivo'
);
select throws_ok(
  $$ select public.mark_dose((select id from public.treatment_doses
       where treatment_id = current_setting('tests.t12')::uuid limit 1), 'skipped') $$,
  '55000', null, 'Las tomas de un tratamiento anulado no se registran'
);

-- ---------------------------------------------------------------------------
-- Si el vínculo de Ana termina, pierde el acceso.
-- ---------------------------------------------------------------------------
reset role;
update public.bonds set status = 'ended', ends_at = now(), end_reason = 'Prueba'
where animal_id = current_setting('tests.max')::uuid;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a0000000-0000-4000-8000-00000000000a", "role": "authenticated"}', true);

select is_empty(
  $$ select id from public.treatments union all select id from public.treatment_doses $$,
  'Con el vínculo terminado, Ana ya no ve tratamientos ni tomas'
);

-- anon no puede nada.
reset role;
set local role anon;
select throws_ok(
  $$ select * from public.treatment_doses $$, '42501', null, 'anon no lee tomas'
);
reset role;

-- Horario de verano: la hora local se mantiene (8:00 antes y después del cambio).
select results_eq(
  $$ select array_agg(extract(hour from scheduled_at at time zone 'UTC')::int order by scheduled_at)
     from private.treatment_slots(jsonb_populate_record(null::public.treatments, jsonb_build_object(
       'times', array['08:00'], 'day_step', 1, 'time_zone', 'America/New_York',
       'starts_at_local', '2027-03-13 08:00', 'ends_before_local', '2027-03-15 00:00'))) $$,
  $$ values (array[13, 12]) $$,
  'Con el cambio de horario, las 8:00 locales siguen siendo las 8:00 (UTC cambia)'
);

select * from finish();
rollback;
