-- Expediente de salud: registrar, corregir y anular solo como tutor vigente;
-- aislamiento entre personas; validaciones; versiones inmutables.
begin;
select plan(41);

insert into auth.users (id, email) values
  ('a0000000-0000-4000-8000-00000000000a', 'ana@example.test'),
  ('b0000000-0000-4000-8000-00000000000b', 'beto@example.test');

-- ---------------------------------------------------------------------------
-- Ana registra a Max y su expediente.
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a0000000-0000-4000-8000-00000000000a", "role": "authenticated"}', true);

select set_config('tests.max', public.create_animal('Max', (select id from public.taxa where slug = 'perro'))::text, true);

select lives_ok(
  $$ select set_config('tests.vac', public.record_health(
       p_animal_id => current_setting('tests.max')::uuid,
       p_kind => 'vaccine',
       p_occurred_on => '2026-03-12',
       p_note => '  Lote 123  ',
       p_details => '{"vaccine_name": "  Rabia ", "next_due_on": "2027-03-12", "administered_by": "Clínica Patitas"}'
     )::text, true) $$,
  'Ana registra una vacuna'
);

select results_eq(
  $$ select r.kind::text, r.occurred_on, r.occurred_precision::text, r.note, r.source::text, r.status::text,
            r.version, r.validated_by, v.vaccine_name, v.next_due_on, v.administered_by
     from public.health_records r join public.health_record_vaccines v on v.record_id = r.id
     where r.id = current_setting('tests.vac')::uuid $$,
  $$ values ('vaccine'::text, date '2026-03-12', 'day'::text, 'Lote 123'::text, 'tutor'::text, 'active'::text,
             1, null::uuid, 'Rabia'::text, date '2027-03-12', 'Clínica Patitas'::text) $$,
  'La vacuna se guarda con textos recortados, fuente tutor y sin validación'
);

select results_eq(
  $$ select r.created_by = p.id from public.health_records r, public.parties p
     where r.id = current_setting('tests.vac')::uuid $$,
  $$ values (true) $$,
  'El autor es la parte de la sesión'
);

select lives_ok(
  $$ select set_config('tests.peso', public.record_health(
       current_setting('tests.max')::uuid, 'weight', '2026-12-02', 'day', null,
       '{"value": 24.5, "unit": "kg", "method": "scale"}')::text, true) $$,
  'Ana registra un peso'
);

select results_eq(
  $$ select value, unit::text, grams, method::text from public.health_record_weights
     where record_id = current_setting('tests.peso')::uuid $$,
  $$ values (24.5::numeric, 'kg'::text, 24500::numeric, 'scale'::text) $$,
  'El peso guarda valor y unidad originales y los gramos'
);

select set_config('tests.lb', public.record_health(current_setting('tests.max')::uuid, 'weight', '2026-11-01', 'day', null,
  '{"value": 10, "unit": "lb", "method": "estimate"}')::text, true);
select results_eq(
  $$ select round(grams) from public.health_record_weights
     where record_id = current_setting('tests.lb')::uuid $$,
  $$ values (4536::numeric) $$,
  'Las libras se convierten a gramos'
);

select lives_ok(
  $$ select set_config('tests.nota', public.record_health(
       current_setting('tests.max')::uuid, 'note', '2026-11-15', 'day',
       E'Le cortaron las uñas.\nSe portó muy bien.')::text, true) $$,
  'Ana registra una nota de varias líneas'
);

select lives_ok(
  $$ select public.record_health(current_setting('tests.max')::uuid, 'vaccine', '2024-07-19', 'year', null,
       '{"vaccine_name": "Múltiple"}') $$,
  'Ana registra una vacuna con solo el año'
);

select results_eq(
  $$ select occurred_on from public.health_records r join public.health_record_vaccines v on v.record_id = r.id
     where v.vaccine_name = 'Múltiple' $$,
  $$ values (date '2024-01-01') $$,
  'La fecha con solo año se normaliza al 1 de enero'
);

-- ---------------------------------------------------------------------------
-- Validaciones.
-- ---------------------------------------------------------------------------
select throws_ok(
  $$ select public.record_health(current_setting('tests.max')::uuid, 'note', '2026-11-15', 'day', '   ') $$,
  '23514', null, 'Una nota vacía no se guarda'
);
select throws_ok(
  $$ select public.record_health(current_setting('tests.max')::uuid, 'vaccine', '2026-03-12', 'day', null,
       '{"vaccine_name": "  "}') $$,
  '23502', null, 'Una vacuna sin nombre no se guarda'
);
select throws_ok(
  $$ select public.record_health(current_setting('tests.max')::uuid, 'vaccine', current_date + 30, 'day', null,
       '{"vaccine_name": "Rabia"}') $$,
  '22008', null, 'No se registra una vacuna aplicada en el futuro'
);
select throws_ok(
  $$ select public.record_health(current_setting('tests.max')::uuid, 'vaccine', '2026-03-12', 'day', null,
       '{"vaccine_name": "Rabia", "next_due_on": "2026-03-01"}') $$,
  '22008', null, 'La próxima fecha debe ser posterior a la aplicación'
);
select throws_ok(
  $$ select public.record_health(current_setting('tests.max')::uuid, 'weight', '2026-12-01', 'day', null,
       '{"value": 0, "unit": "kg", "method": "scale"}') $$,
  '23514', null, 'Un peso de cero no se guarda'
);
select throws_ok(
  $$ select public.record_health(current_setting('tests.max')::uuid, 'weight', '2026-12-01', 'day', null,
       '{"value": 2500, "unit": "kg", "method": "scale"}') $$,
  '23514', null, 'Un peso fuera de rango no se guarda'
);
select throws_ok(
  $$ select public.record_health(current_setting('tests.max')::uuid, 'weight', '2026-12-01', 'day', null,
       '{"value": 5, "unit": "ton", "method": "scale"}') $$,
  '22P02', null, 'Una unidad desconocida no se guarda'
);
select throws_ok(
  $$ select public.record_health(current_setting('tests.max')::uuid, 'note', '2026-12-01', 'day', E'Hola\x07') $$,
  '23514', null, 'Una nota con caracteres de control no se guarda'
);
select throws_ok(
  $$ select public.record_health(current_setting('tests.max')::uuid, 'note', '2026-12-01', 'day', repeat('a', 2001)) $$,
  '23514', null, 'Una nota de más de 2000 caracteres no se guarda'
);

-- ---------------------------------------------------------------------------
-- Escritura directa prohibida, incluso para la tutora.
-- ---------------------------------------------------------------------------
select throws_ok(
  $$ insert into public.health_records (animal_id, kind, occurred_on, occurred_precision, note, created_by)
     values (current_setting('tests.max')::uuid, 'note', '2026-01-01', 'day', 'x', (select id from public.parties)) $$,
  '42501', null, 'No se insertan registros sin record_health()'
);
select throws_ok(
  $$ update public.health_records set note = 'otra' where id = current_setting('tests.nota')::uuid $$,
  '42501', null, 'No se editan registros sin correct_health()'
);
select throws_ok(
  $$ delete from public.health_records where id = current_setting('tests.nota')::uuid $$,
  '42501', null, 'Los registros no se borran'
);
select throws_ok(
  $$ insert into public.health_record_versions (record_id, version, data, replaced_by)
     values (current_setting('tests.nota')::uuid, 9, '{}', (select id from public.parties)) $$,
  '42501', null, 'Nadie escribe versiones directamente'
);

-- ---------------------------------------------------------------------------
-- Corregir guarda la versión anterior.
-- ---------------------------------------------------------------------------
select lives_ok(
  $$ select public.correct_health(current_setting('tests.peso')::uuid, '2026-12-03', 'day', 'Después de comer',
       '{"value": 24.1, "unit": "kg", "method": "vet"}') $$,
  'Ana corrige un peso'
);

select results_eq(
  $$ select r.version, r.occurred_on, r.note, w.value, w.method::text
     from public.health_records r join public.health_record_weights w on w.record_id = r.id
     where r.id = current_setting('tests.peso')::uuid $$,
  $$ values (2, date '2026-12-03', 'Después de comer'::text, 24.1::numeric, 'vet'::text) $$,
  'El registro muestra la versión nueva'
);

select results_eq(
  $$ select version, data -> 'details' ->> 'value', data ->> 'occurred_on', data ->> 'note'
     from public.health_record_versions where record_id = current_setting('tests.peso')::uuid $$,
  $$ values (1, '24.500'::text, '2026-12-02'::text, null::text) $$,
  'La versión anterior queda guardada completa'
);

select throws_ok(
  $$ update public.health_record_versions set data = '{}' where record_id = current_setting('tests.peso')::uuid $$,
  '42501', null, 'Las versiones no se pueden cambiar'
);

-- ---------------------------------------------------------------------------
-- Anular conserva el registro.
-- ---------------------------------------------------------------------------
select lives_ok(
  $$ select public.void_health(current_setting('tests.nota')::uuid, 'wrong_animal') $$,
  'Ana anula una nota'
);

select results_eq(
  $$ select status::text, void_reason::text, voided_at is not null, note
     from public.health_records where id = current_setting('tests.nota')::uuid $$,
  $$ values ('voided'::text, 'wrong_animal'::text, true, E'Le cortaron las uñas.\nSe portó muy bien.'::text) $$,
  'El registro anulado sigue existiendo, con su motivo'
);

select throws_ok(
  $$ select public.correct_health(current_setting('tests.nota')::uuid, '2026-11-15', 'day', 'otra') $$,
  '55000', null, 'Un registro anulado no se corrige'
);
select throws_ok(
  $$ select public.void_health(current_setting('tests.nota')::uuid, 'mistake') $$,
  '55000', null, 'Un registro anulado no se vuelve a anular'
);

-- ---------------------------------------------------------------------------
-- Beto (otra cuenta) no ve ni toca nada de Max.
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub": "b0000000-0000-4000-8000-00000000000b", "role": "authenticated"}', true);

select is_empty(
  $$ select id from public.health_records where animal_id = current_setting('tests.max')::uuid $$,
  'Beto no ve los registros de Max'
);
select is_empty(
  $$ select record_id from public.health_record_vaccines $$,
  'Beto no ve el detalle de las vacunas'
);
select is_empty(
  $$ select record_id from public.health_record_weights $$,
  'Beto no ve el detalle de los pesos'
);
select is_empty(
  $$ select record_id from public.health_record_versions $$,
  'Beto no ve las versiones'
);
select throws_ok(
  $$ select public.record_health(current_setting('tests.max')::uuid, 'note', '2026-12-01', 'day', 'intruso') $$,
  '42501', null, 'Beto no registra en el expediente de Max'
);
select throws_ok(
  $$ select public.correct_health(current_setting('tests.vac')::uuid, '2026-03-12', 'day', null,
       '{"vaccine_name": "Falsa"}') $$,
  '42501', null, 'Beto no corrige registros de Max'
);
select throws_ok(
  $$ select public.void_health(current_setting('tests.vac')::uuid, 'mistake') $$,
  '42501', null, 'Beto no anula registros de Max'
);
select throws_ok(
  $$ select public.void_health(gen_random_uuid(), 'mistake') $$,
  '42501', null, 'Un registro inexistente da el mismo error que uno ajeno'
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
  $$ select id from public.health_records where animal_id = current_setting('tests.max')::uuid $$,
  'Con el vínculo terminado, Ana ya no ve los registros'
);
select throws_ok(
  $$ select public.record_health(current_setting('tests.max')::uuid, 'note', '2026-12-01', 'day', 'tarde') $$,
  '42501', null, 'Con el vínculo terminado, Ana ya no registra'
);

-- anon no puede nada.
reset role;
set local role anon;
select throws_ok(
  $$ select * from public.health_records $$, '42501', null, 'anon no lee registros'
);
reset role;

select * from finish();
rollback;
