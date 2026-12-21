-- =============================================================================
-- Hito 3 — Tratamientos con horario y registro de tomas
--
-- Solo aditiva: crea tipos, tablas y funciones nuevas. No modifica tablas
-- existentes ni datos.
--
-- Principios (docs. 13 §1–2, 17 §2 y 21 §2; propuesta del hito 3 aprobada el
-- 21 dic 2026):
--   * La plataforma no inventa dosis ni prescribe: guarda lo que la persona
--     capturó, tal como se lo indicaron.
--   * Pautas simples: varias horas fijas al día (también «cada N horas» cuando
--     N divide 24), cada 2 o 3 días a una hora, o ciertos días de la semana.
--     Todo tratamiento tiene fin (máximo 180 días, decisión D2).
--   * Las horas son locales en la zona horaria del tratamiento; cada toma se
--     guarda como instante UTC. Las tomas se crean al activar el tratamiento.
--   * Nada se borra: corregir una toma guarda la versión anterior; terminar
--     cancela las tomas futuras; anular oculta el tratamiento con un motivo.
--   * Las personas solo leen. Escribir es posible únicamente con las funciones
--     de este archivo, que exigen un vínculo de tutor vigente con el animal.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Tipos
-- -----------------------------------------------------------------------------
create type public.treatment_status as enum ('active', 'finished', 'voided');
-- 'interval' = «cada N horas» (se guarda como horas fijas del día o cada N días).
create type public.treatment_schedule as enum ('interval', 'times_per_day', 'weekdays');
create type public.dose_unit as enum ('tablet', 'capsule', 'ml', 'drops', 'application', 'other');
create type public.administration_route as enum ('oral', 'topical', 'ophthalmic', 'otic', 'injectable', 'other');
-- 'cancelled' = toma futura de un tratamiento terminado antes de tiempo.
create type public.dose_status as enum ('pending', 'given', 'skipped', 'cancelled');
create type public.dose_skip_reason as enum ('refused', 'forgot', 'vomited', 'other');

-- -----------------------------------------------------------------------------
-- 2. Tablas
-- -----------------------------------------------------------------------------
create table public.treatments (
  id uuid primary key default gen_random_uuid(),
  animal_id uuid not null references public.animals (id),
  medication text not null,
  -- Indicación tal como se la dieron (texto libre, opcional).
  instructions text,
  prescribed_by text,
  dose_amount numeric(10, 3) not null,
  dose_unit public.dose_unit not null,
  dose_unit_other text,
  route public.administration_route,
  schedule public.treatment_schedule not null,
  -- Solo para 'interval': 1, 2, 3, 4, 6, 8, 12, 24, 48 o 72 horas.
  interval_hours smallint,
  -- Horas locales de cada día con toma, ordenadas y sin repetir.
  times time[] not null,
  -- Solo para 'weekdays': días ISO (1 = lunes … 7 = domingo).
  weekdays smallint[],
  -- Cada cuántos días hay tomas (1, o 2 y 3 para «cada 48/72 horas»).
  day_step smallint not null default 1,
  -- Inicio (primera toma) y fin exclusivo, en hora local del tratamiento.
  starts_at_local timestamp not null,
  ends_before_local timestamp not null,
  -- Si la persona eligió «por días»; nulo si eligió una fecha de fin.
  duration_days smallint,
  time_zone text not null,
  dose_count integer not null,
  source public.record_source not null default 'tutor',
  status public.treatment_status not null default 'active',
  finished_at timestamptz,
  finished_by uuid references public.parties (id),
  void_reason public.void_reason,
  void_note text,
  voided_by uuid references public.parties (id),
  voided_at timestamptz,
  created_by uuid not null references public.parties (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint treatments_medication_valid check (
    medication = btrim(medication) and char_length(medication) between 1 and 120
    and medication !~ '[[:cntrl:]]'
  ),
  constraint treatments_instructions_valid check (
    instructions is null
    or (instructions = btrim(instructions) and char_length(instructions) between 1 and 2000
        and instructions !~ '[\x01-\x08\x0b\x0c\x0e-\x1f\x7f]')
  ),
  constraint treatments_prescribed_by_valid check (
    prescribed_by is null
    or (prescribed_by = btrim(prescribed_by) and char_length(prescribed_by) between 1 and 120
        and prescribed_by !~ '[[:cntrl:]]')
  ),
  constraint treatments_dose_valid check (dose_amount > 0 and dose_amount <= 10000),
  constraint treatments_unit_other_valid check (
    (dose_unit = 'other') = (dose_unit_other is not null)
    and (dose_unit_other is null
         or (dose_unit_other = btrim(dose_unit_other) and char_length(dose_unit_other) between 1 and 30
             and dose_unit_other !~ '[[:cntrl:]]'))
  ),
  constraint treatments_interval_valid check (
    (schedule = 'interval') = (interval_hours is not null)
    and (interval_hours is null or interval_hours in (1, 2, 3, 4, 6, 8, 12, 24, 48, 72))
  ),
  constraint treatments_times_valid check (
    cardinality(times) between 1 and 24 and array_position(times, null) is null
  ),
  constraint treatments_weekdays_valid check (
    (schedule = 'weekdays') = (weekdays is not null)
    and (weekdays is null
         or (cardinality(weekdays) between 1 and 7 and weekdays <@ array[1, 2, 3, 4, 5, 6, 7]::smallint[]))
  ),
  constraint treatments_day_step_valid check (
    day_step in (1, 2, 3) and (day_step = 1 or schedule = 'interval')
  ),
  constraint treatments_period_valid check (
    ends_before_local > starts_at_local
    and ends_before_local <= starts_at_local + interval '181 days'
    and starts_at_local >= timestamp '2000-01-01'
  ),
  constraint treatments_duration_valid check (duration_days is null or duration_days between 1 and 180),
  constraint treatments_dose_count_valid check (dose_count between 1 and 4320),
  constraint treatments_finish_consistent check (
    (finished_at is null) = (finished_by is null)
    and (status <> 'finished' or finished_at is not null)
  ),
  constraint treatments_void_consistent check (
    (status = 'voided') = (void_reason is not null and voided_by is not null and voided_at is not null)
  ),
  constraint treatments_void_note_valid check (
    void_note is null
    or (status = 'voided' and void_note = btrim(void_note) and char_length(void_note) between 1 and 200
        and void_note !~ '[[:cntrl:]]')
  )
);

create index treatments_animal_idx on public.treatments (animal_id, status);
create index treatments_created_by_idx on public.treatments (created_by);
create index treatments_finished_by_idx on public.treatments (finished_by);
create index treatments_voided_by_idx on public.treatments (voided_by);

comment on table public.treatments is
  'Tratamientos con horario de un animal. Se escriben solo con create_treatment(), finish_treatment() y void_treatment().';
comment on column public.treatments.times is
  'Horas locales (zona time_zone) de cada día con toma.';
comment on column public.treatments.ends_before_local is
  'Fin exclusivo en hora local: no hay tomas en este instante ni después.';

create table public.treatment_doses (
  id uuid primary key default gen_random_uuid(),
  treatment_id uuid not null references public.treatments (id),
  -- Copia del animal del tratamiento para filtrar y aplicar RLS sin unir.
  animal_id uuid not null references public.animals (id),
  scheduled_at timestamptz not null,
  status public.dose_status not null default 'pending',
  -- Toma extra registrada a propósito sobre una ya registrada.
  extra boolean not null default false,
  given_at timestamptz,
  skip_reason public.dose_skip_reason,
  note text,
  marked_by uuid references public.parties (id),
  marked_at timestamptz,
  version integer not null default 1,
  constraint treatment_doses_given_consistent check ((status = 'given') = (given_at is not null)),
  constraint treatment_doses_skip_consistent check (skip_reason is null or status = 'skipped'),
  constraint treatment_doses_marked_consistent check (
    (status in ('given', 'skipped')) = (marked_by is not null and marked_at is not null)
  ),
  constraint treatment_doses_extra_given check (not extra or status = 'given'),
  constraint treatment_doses_note_valid check (
    note is null
    or (note = btrim(note) and char_length(note) between 1 and 500 and note !~ '[[:cntrl:]]')
  ),
  constraint treatment_doses_version_positive check (version >= 1)
);

-- Una sola toma programada por instante; las extras no cuentan.
create unique index treatment_doses_slot_idx on public.treatment_doses (treatment_id, scheduled_at)
  where not extra;
create index treatment_doses_animal_time_idx on public.treatment_doses (animal_id, scheduled_at);
create index treatment_doses_marked_by_idx on public.treatment_doses (marked_by);

comment on table public.treatment_doses is
  'Tomas de un tratamiento, creadas al activarlo. «Atrasada» = pendiente con la hora ya pasada (no se guarda).';

create table public.treatment_dose_versions (
  id uuid primary key default gen_random_uuid(),
  dose_id uuid not null references public.treatment_doses (id),
  version integer not null,
  data jsonb not null,
  replaced_by uuid not null references public.parties (id),
  replaced_at timestamptz not null default now(),
  constraint treatment_dose_versions_unique unique (dose_id, version)
);

create index treatment_dose_versions_replaced_by_idx on public.treatment_dose_versions (replaced_by);

-- -----------------------------------------------------------------------------
-- 3. Cálculo de la pauta (privado)
-- -----------------------------------------------------------------------------

-- Los datos de un tratamiento a partir de lo que envía la app, validados.
-- No escribe nada: lo usan preview_treatment() y create_treatment().
create function private.treatment_from_input(p_animal_id uuid, p_input jsonb)
returns public.treatments
language plpgsql
stable
set search_path = ''
as $$
declare
  v public.treatments;
  v_input jsonb := coalesce(p_input, '{}'::jsonb);
  v_start_date date;
  v_first time;
  v_end_date date;
  v_tz text;
begin
  if pg_catalog.jsonb_typeof(v_input) <> 'object' then
    raise exception 'Los datos deben ser un objeto' using errcode = '22023';
  end if;

  v.animal_id := p_animal_id;
  v.medication := private.clean_text(v_input ->> 'medication');
  v.instructions := private.clean_text(v_input ->> 'instructions');
  v.prescribed_by := private.clean_text(v_input ->> 'prescribed_by');
  v.dose_amount := (v_input ->> 'dose_amount')::numeric;
  v.dose_unit := (v_input ->> 'dose_unit')::public.dose_unit;
  v.dose_unit_other := case when v.dose_unit = 'other' then private.clean_text(v_input ->> 'dose_unit_other') end;
  v.route := (v_input ->> 'route')::public.administration_route;
  v.schedule := (v_input ->> 'schedule')::public.treatment_schedule;

  if v.medication is null then
    raise exception 'Escribe el nombre del medicamento' using errcode = '22023';
  end if;
  if v.dose_amount is null or v.dose_amount <= 0 then
    raise exception 'La dosis debe ser mayor que cero' using errcode = '22023';
  end if;
  if v.dose_unit is null or v.schedule is null then
    raise exception 'Faltan la unidad o la frecuencia' using errcode = '22023';
  end if;

  -- Horas: ordenadas y sin repetir. Solo minutos exactos.
  select pg_catalog.array_agg(distinct pg_catalog.date_trunc('minute', t::time)::time order by pg_catalog.date_trunc('minute', t::time)::time)
    into v.times
  from pg_catalog.jsonb_array_elements_text(coalesce(v_input -> 'times', '[]'::jsonb)) as t;

  v_first := (v_input ->> 'first_time')::time;

  if v.schedule = 'interval' then
    v.interval_hours := (v_input ->> 'interval_hours')::smallint;
    if v.interval_hours is null or v.interval_hours not in (1, 2, 3, 4, 6, 8, 12, 24, 48, 72) then
      raise exception 'Elige cada cuántas horas' using errcode = '22023';
    end if;
    if v_first is null then
      raise exception 'Indica la hora de la primera toma' using errcode = '22023';
    end if;
    v_first := pg_catalog.date_trunc('minute', v_first)::time;
    if v.interval_hours <= 24 then
      v.day_step := 1;
      -- Horas calculadas, salvo que la persona las haya cambiado.
      if v.times is null then
        select pg_catalog.array_agg(h order by h) into v.times
        from (
          select (v_first + pg_catalog.make_interval(hours => (n * v.interval_hours)::int))::time as h
          from pg_catalog.generate_series(0, 24 / v.interval_hours - 1) as n
        ) s;
      end if;
    else
      v.day_step := v.interval_hours / 24;
      v.times := array[v_first];
    end if;
  else
    v.day_step := 1;
    if v_first is null and v.times is not null then
      v_first := v.times[1];
    end if;
  end if;

  if v.times is null or pg_catalog.cardinality(v.times) = 0 then
    raise exception 'Indica al menos una hora' using errcode = '22023';
  end if;
  if pg_catalog.cardinality(v.times) > 24 then
    raise exception 'Como máximo 24 tomas al día' using errcode = '22023';
  end if;

  if v.schedule = 'weekdays' then
    select pg_catalog.array_agg(distinct d::smallint order by d::smallint) into v.weekdays
    from pg_catalog.jsonb_array_elements_text(coalesce(v_input -> 'weekdays', '[]'::jsonb)) as d;
    if v.weekdays is null or not v.weekdays <@ array[1, 2, 3, 4, 5, 6, 7]::smallint[] then
      raise exception 'Elige los días de la semana' using errcode = '22023';
    end if;
  end if;

  -- Zona horaria: la que envía la app o, si no, la de la persona.
  v_tz := coalesce(
    private.clean_text(v_input ->> 'time_zone'),
    (select p.time_zone from public.parties p where p.user_id = (select auth.uid()))
  );
  if v_tz is null or not private.is_valid_time_zone(v_tz) then
    raise exception 'Zona horaria no válida' using errcode = '22023';
  end if;
  v.time_zone := v_tz;

  -- Periodo.
  v_start_date := (v_input ->> 'starts_on')::date;
  if v_start_date is null then
    raise exception 'Indica cuándo empieza' using errcode = '22023';
  end if;
  v.starts_at_local := v_start_date + coalesce(v_first, v.times[1]);
  v.duration_days := (v_input ->> 'duration_days')::smallint;
  v_end_date := (v_input ->> 'ends_on')::date;

  if v.duration_days is not null then
    if v.duration_days not between 1 and 180 then
      raise exception 'La duración debe ser de 1 a 180 días' using errcode = '22023';
    end if;
    v.ends_before_local := v.starts_at_local + pg_catalog.make_interval(days => v.duration_days);
  elsif v_end_date is not null then
    if v_end_date < v_start_date then
      raise exception 'El fin no puede ser antes del inicio' using errcode = '22008';
    end if;
    v.ends_before_local := (v_end_date + 1)::timestamp;
  else
    raise exception 'Indica cuándo termina' using errcode = '22023';
  end if;

  if v.ends_before_local > v.starts_at_local + interval '181 days' then
    raise exception 'Como máximo 180 días' using errcode = '22023';
  end if;
  if v.starts_at_local < (pg_catalog.now() at time zone v.time_zone) - interval '30 days' then
    raise exception 'El inicio no puede ser de hace más de 30 días' using errcode = '22008';
  end if;
  if v.starts_at_local > (pg_catalog.now() at time zone v.time_zone) + interval '365 days' then
    raise exception 'El inicio no puede ser dentro de más de un año' using errcode = '22008';
  end if;

  return v;
end;
$$;

-- Las tomas de un tratamiento: cada día del periodo (según la pauta) a cada
-- hora local, dentro de [inicio, fin). Instantes en UTC; las horas locales no
-- se mueven con el horario de verano.
create function private.treatment_slots(p public.treatments)
returns table (scheduled_at timestamptz)
language sql
stable
set search_path = ''
as $$
  select distinct (s.local_ts at time zone p.time_zone) as scheduled_at
  from (
    select (d::date + t) as local_ts, d::date as day
    from pg_catalog.generate_series(
      p.starts_at_local::date, (p.ends_before_local - interval '1 microsecond')::date, interval '1 day'
    ) as d
    cross join pg_catalog.unnest(p.times) as t
  ) s
  where s.local_ts >= p.starts_at_local
    and s.local_ts < p.ends_before_local
    and ((s.day - p.starts_at_local::date) % p.day_step) = 0
    and (p.weekdays is null or extract(isodow from s.day)::smallint = any (p.weekdays))
  order by 1;
$$;

revoke all on function private.treatment_from_input(uuid, jsonb) from public;
revoke all on function private.treatment_slots(public.treatments) from public;

-- -----------------------------------------------------------------------------
-- 4. Disparador de fecha de actualización
-- -----------------------------------------------------------------------------
create function private.treatments_before_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

revoke all on function private.treatments_before_update() from public;

create trigger treatments_before_update
  before update on public.treatments
  for each row execute function private.treatments_before_update();

-- -----------------------------------------------------------------------------
-- 5. Funciones auxiliares de permisos (privadas)
-- -----------------------------------------------------------------------------

-- Bloquea el tratamiento y comprueba que quien llama es tutor vigente.
-- Uno ajeno o inexistente da el mismo error: no se revela si existe.
create function private.lock_own_treatment(p_treatment_id uuid)
returns public.treatments
language plpgsql
set search_path = ''
as $$
declare
  v public.treatments;
begin
  select * into v from public.treatments where id = p_treatment_id for update;
  if v.id is null or not private.has_active_bond(v.animal_id, array['tutor']::public.bond_kind[]) then
    raise exception 'No encontramos este tratamiento' using errcode = '42501';
  end if;
  return v;
end;
$$;

-- Bloquea la toma (y comprueba el tratamiento). La toma de un tratamiento
-- anulado o una cancelada no se pueden marcar.
create function private.lock_own_dose(p_dose_id uuid)
returns public.treatment_doses
language plpgsql
set search_path = ''
as $$
declare
  v public.treatment_doses;
  v_status public.treatment_status;
begin
  select * into v from public.treatment_doses where id = p_dose_id for update;
  if v.id is null or not private.has_active_bond(v.animal_id, array['tutor']::public.bond_kind[]) then
    raise exception 'No encontramos esta toma' using errcode = '42501';
  end if;
  select status into v_status from public.treatments where id = v.treatment_id;
  if v_status = 'voided' or v.status = 'cancelled' then
    raise exception 'Esta toma ya no se puede registrar' using errcode = '55000';
  end if;
  return v;
end;
$$;

create function private.dose_snapshot(p public.treatment_doses)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select pg_catalog.jsonb_build_object(
    'status', p.status, 'given_at', p.given_at, 'skip_reason', p.skip_reason,
    'note', p.note, 'marked_by', p.marked_by, 'marked_at', p.marked_at
  );
$$;

-- Valida la hora real de una toma administrada.
create function private.check_given_at(p_scheduled_at timestamptz, p_given_at timestamptz)
returns void
language plpgsql
stable
set search_path = ''
as $$
begin
  if p_given_at > now() + interval '5 minutes' then
    raise exception 'La hora no puede estar en el futuro' using errcode = '22008';
  end if;
  if p_given_at < p_scheduled_at - interval '24 hours' then
    raise exception 'La hora está demasiado lejos de la toma programada' using errcode = '22008';
  end if;
end;
$$;

revoke all on function private.lock_own_treatment(uuid) from public;
revoke all on function private.lock_own_dose(uuid) from public;
revoke all on function private.dose_snapshot(public.treatment_doses) from public;
revoke all on function private.check_given_at(timestamptz, timestamptz) from public;

-- -----------------------------------------------------------------------------
-- 6. Funciones públicas (único camino de escritura)
-- SECURITY DEFINER porque las personas no tienen INSERT ni UPDATE sobre estas
-- tablas. La identidad sale de auth.uid(); no se acepta autor como parámetro.
-- -----------------------------------------------------------------------------

-- Calcula el tratamiento y sus tomas sin guardar nada (paso «Revisar»).
create function public.preview_treatment(p_animal_id uuid, p_input jsonb)
returns table (scheduled_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v public.treatments;
begin
  if private.current_party_id() is null then
    raise exception 'Se requiere una sesión válida' using errcode = '42501';
  end if;
  if not private.has_active_bond(p_animal_id, array['tutor']::public.bond_kind[]) then
    raise exception 'No encontramos este animal' using errcode = '42501';
  end if;

  v := private.treatment_from_input(p_animal_id, p_input);
  return query select s.scheduled_at from private.treatment_slots(v) s;
end;
$$;

comment on function public.preview_treatment is
  'Devuelve las tomas que tendría un tratamiento, sin guardarlo. Mismas reglas que create_treatment().';

create function public.create_treatment(p_animal_id uuid, p_input jsonb)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v public.treatments;
  v_party uuid;
  v_count integer;
begin
  v_party := private.current_party_id();
  if v_party is null then
    raise exception 'Se requiere una sesión válida' using errcode = '42501';
  end if;
  if not private.has_active_bond(p_animal_id, array['tutor']::public.bond_kind[]) then
    raise exception 'No encontramos este animal' using errcode = '42501';
  end if;

  v := private.treatment_from_input(p_animal_id, p_input);
  select count(*) into v_count from private.treatment_slots(v);
  if v_count = 0 then
    raise exception 'Con estos datos no hay ninguna toma' using errcode = '22023';
  end if;

  insert into public.treatments (
    animal_id, medication, instructions, prescribed_by, dose_amount, dose_unit, dose_unit_other,
    route, schedule, interval_hours, times, weekdays, day_step, starts_at_local, ends_before_local,
    duration_days, time_zone, dose_count, source, created_by
  )
  values (
    v.animal_id, v.medication, v.instructions, v.prescribed_by, v.dose_amount, v.dose_unit, v.dose_unit_other,
    v.route, v.schedule, v.interval_hours, v.times, v.weekdays, v.day_step, v.starts_at_local, v.ends_before_local,
    v.duration_days, v.time_zone, v_count, 'tutor', v_party
  )
  returning * into v;

  insert into public.treatment_doses (treatment_id, animal_id, scheduled_at)
  select v.id, v.animal_id, s.scheduled_at from private.treatment_slots(v) s;

  return v.id;
end;
$$;

comment on function public.create_treatment is
  'Activa un tratamiento y crea todas sus tomas; exige vínculo de tutor vigente.';

-- Marca una toma como administrada u omitida. Si ya estaba registrada, falla
-- con «ya registrada» (SQLSTATE PT409) salvo que se pida una toma extra.
create function public.mark_dose(
  p_dose_id uuid,
  p_status public.dose_status,
  p_given_at timestamptz default null,
  p_skip_reason public.dose_skip_reason default null,
  p_note text default null,
  p_extra boolean default false
)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_party uuid;
  v public.treatment_doses;
  v_given timestamptz;
  v_id uuid;
begin
  v_party := private.current_party_id();
  if v_party is null then
    raise exception 'Se requiere una sesión válida' using errcode = '42501';
  end if;
  if p_status not in ('given', 'skipped') then
    raise exception 'Estado no válido' using errcode = '22023';
  end if;

  v := private.lock_own_dose(p_dose_id);
  v_given := case when p_status = 'given' then coalesce(p_given_at, now()) end;

  if v.status <> 'pending' then
    if not p_extra or p_status <> 'given' then
      raise exception 'Esta toma ya está registrada' using errcode = 'PT409',
        detail = pg_catalog.jsonb_build_object('status', v.status, 'given_at', v.given_at)::text;
    end if;
    perform private.check_given_at(v.scheduled_at, v_given);
    insert into public.treatment_doses (
      treatment_id, animal_id, scheduled_at, status, extra, given_at, note, marked_by, marked_at
    )
    values (
      v.treatment_id, v.animal_id, v.scheduled_at, 'given', true, v_given,
      private.clean_text(p_note), v_party, now()
    )
    returning id into v_id;
    return v_id;
  end if;

  if p_status = 'given' then
    perform private.check_given_at(v.scheduled_at, v_given);
  end if;

  update public.treatment_doses set
    status = p_status,
    given_at = v_given,
    skip_reason = case when p_status = 'skipped' then p_skip_reason end,
    note = private.clean_text(p_note),
    marked_by = v_party,
    marked_at = now()
  where id = v.id;

  return v.id;
end;
$$;

comment on function public.mark_dose is
  'Registra una toma (administrada u omitida). Una toma ya registrada falla con PT409, salvo toma extra.';

-- Corrige una toma ya registrada (también «Deshacer»: vuelve a pendiente).
-- Guarda la versión anterior.
create function public.correct_dose(
  p_dose_id uuid,
  p_status public.dose_status,
  p_given_at timestamptz default null,
  p_skip_reason public.dose_skip_reason default null,
  p_note text default null
)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_party uuid;
  v public.treatment_doses;
begin
  v_party := private.current_party_id();
  if v_party is null then
    raise exception 'Se requiere una sesión válida' using errcode = '42501';
  end if;
  if p_status not in ('pending', 'given', 'skipped') then
    raise exception 'Estado no válido' using errcode = '22023';
  end if;

  v := private.lock_own_dose(p_dose_id);
  if v.status = 'pending' then
    raise exception 'Esta toma aún no está registrada' using errcode = '55000';
  end if;
  if v.extra and p_status <> 'given' then
    raise exception 'Una toma extra solo puede corregir su hora o nota' using errcode = '22023';
  end if;
  if p_status = 'given' then
    if p_given_at is null then
      raise exception 'Indica la hora' using errcode = '22023';
    end if;
    perform private.check_given_at(v.scheduled_at, p_given_at);
  end if;

  insert into public.treatment_dose_versions (dose_id, version, data, replaced_by)
  values (v.id, v.version, private.dose_snapshot(v), v_party);

  update public.treatment_doses set
    status = p_status,
    given_at = case when p_status = 'given' then p_given_at end,
    skip_reason = case when p_status = 'skipped' then p_skip_reason end,
    note = case when p_status = 'pending' then null else private.clean_text(p_note) end,
    marked_by = case when p_status = 'pending' then null else v_party end,
    marked_at = case when p_status = 'pending' then null else now() end,
    version = v.version + 1
  where id = v.id;
end;
$$;

comment on function public.correct_dose is
  'Corrige una toma registrada guardando la versión anterior; con estado pendiente la deshace.';

-- Termina un tratamiento antes de tiempo: las tomas pendientes futuras se
-- cancelan. Las pasadas no se tocan.
create function public.finish_treatment(p_treatment_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_party uuid;
  v public.treatments;
begin
  v_party := private.current_party_id();
  if v_party is null then
    raise exception 'Se requiere una sesión válida' using errcode = '42501';
  end if;

  v := private.lock_own_treatment(p_treatment_id);
  if v.status <> 'active' then
    raise exception 'El tratamiento ya no está activo' using errcode = '55000';
  end if;

  update public.treatments set status = 'finished', finished_at = now(), finished_by = v_party
  where id = v.id;

  update public.treatment_doses set status = 'cancelled'
  where treatment_id = v.id and status = 'pending' and scheduled_at > now();
end;
$$;

comment on function public.finish_treatment is
  'Termina un tratamiento activo y cancela sus tomas pendientes futuras.';

create function public.void_treatment(
  p_treatment_id uuid,
  p_reason public.void_reason,
  p_note text default null
)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_party uuid;
  v public.treatments;
begin
  v_party := private.current_party_id();
  if v_party is null then
    raise exception 'Se requiere una sesión válida' using errcode = '42501';
  end if;

  v := private.lock_own_treatment(p_treatment_id);
  if v.status = 'voided' then
    raise exception 'El tratamiento ya está anulado' using errcode = '55000';
  end if;

  update public.treatments set
    status = 'voided',
    void_reason = p_reason,
    void_note = private.clean_text(p_note),
    voided_by = v_party,
    voided_at = now()
  where id = v.id;
end;
$$;

comment on function public.void_treatment is
  'Anula un tratamiento capturado por error. Se conserva con sus tomas; no se borra.';

revoke all on function public.preview_treatment(uuid, jsonb) from public, anon, authenticated;
revoke all on function public.create_treatment(uuid, jsonb) from public, anon, authenticated;
revoke all on function public.mark_dose(uuid, public.dose_status, timestamptz, public.dose_skip_reason, text, boolean)
  from public, anon, authenticated;
revoke all on function public.correct_dose(uuid, public.dose_status, timestamptz, public.dose_skip_reason, text)
  from public, anon, authenticated;
revoke all on function public.finish_treatment(uuid) from public, anon, authenticated;
revoke all on function public.void_treatment(uuid, public.void_reason, text) from public, anon, authenticated;

grant execute on function public.preview_treatment(uuid, jsonb) to authenticated;
grant execute on function public.create_treatment(uuid, jsonb) to authenticated;
grant execute on function public.mark_dose(uuid, public.dose_status, timestamptz, public.dose_skip_reason, text, boolean)
  to authenticated;
grant execute on function public.correct_dose(uuid, public.dose_status, timestamptz, public.dose_skip_reason, text)
  to authenticated;
grant execute on function public.finish_treatment(uuid) to authenticated;
grant execute on function public.void_treatment(uuid, public.void_reason, text) to authenticated;

-- -----------------------------------------------------------------------------
-- 7. Privilegios de tabla y RLS: las personas solo leen
-- -----------------------------------------------------------------------------
revoke all on public.treatments, public.treatment_doses, public.treatment_dose_versions
  from anon, authenticated;

alter table public.treatments enable row level security;
alter table public.treatment_doses enable row level security;
alter table public.treatment_dose_versions enable row level security;

grant select on public.treatments, public.treatment_doses, public.treatment_dose_versions
  to authenticated;

-- Misma regla que el perfil y el expediente: cualquier vínculo vigente.
create policy treatments_select_bonded on public.treatments
  for select to authenticated
  using (private.has_active_bond(animal_id));

create policy treatment_doses_select_bonded on public.treatment_doses
  for select to authenticated
  using (private.has_active_bond(animal_id));

create policy treatment_dose_versions_select on public.treatment_dose_versions
  for select to authenticated
  using (exists (select 1 from public.treatment_doses d where d.id = dose_id));
