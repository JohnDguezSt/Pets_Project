-- =============================================================================
-- Hito 6 — Veterinarios, citas y consultas
-- (propuesta y maqueta aprobadas el 26 dic 2026)
--
-- Solo aditiva: tablas, columnas opcionales y funciones nuevas. No modifica ni
-- borra datos existentes.
--
--   * Los veterinarios guardados son privados de cada persona. Cada mascota
--     tiene uno habitual. Eliminar uno conserva su nombre en lo ya registrado.
--   * Una cita es de una sola mascota. Es una fecha y una hora de reloj, con su
--     zona: la hora puede faltar. La app la recuerda, no la reserva.
--   * Una cita que ya pasó termina en consulta, en «no fuimos» o cancelada. Solo
--     la consulta entra al historial.
--   * Una consulta es un registro de salud más: se corrige guardando la versión
--     anterior o se anula con un motivo, con las funciones que ya existen.
--   * Despedir o archivar a un animal quita sus citas pendientes; deshacerlo las
--     devuelve.
--
-- Los valores nuevos de un enum no se pueden usar en la misma transacción que
-- los crea: por eso aquí 'visit' siempre se compara como texto.
-- =============================================================================

alter type public.health_record_kind add value if not exists 'visit';

create type public.visit_reason as enum (
  'checkup', 'vaccines', 'sick', 'follow_up', 'studies', 'surgery', 'other'
);
-- 'missed' = la fecha pasó y no fueron.
create type public.appointment_status as enum ('scheduled', 'completed', 'cancelled', 'missed');

-- -----------------------------------------------------------------------------
-- 1. Validaciones compartidas
-- -----------------------------------------------------------------------------

-- Texto de una línea ya recortado y sin caracteres de control. Nulo es válido.
create function private.is_line(p_text text, p_max integer)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p_text is null
    or (p_text = pg_catalog.btrim(p_text) and pg_catalog.char_length(p_text) between 1 and p_max
        and p_text !~ '[[:cntrl:]]');
$$;

-- Lista de textos de una línea, sin huecos.
create function private.are_lines(p_lines text[], p_count integer, p_max integer)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select pg_catalog.cardinality(p_lines) <= p_count
    and coalesce(pg_catalog.array_ndims(p_lines), 1) = 1
    and not exists (
      select 1 from pg_catalog.unnest(p_lines) as l (line)
      where l.line is null or not private.is_line(l.line, p_max)
    );
$$;

-- Lista de textos de un objeto JSON, recortados. Falta o nula → lista vacía.
-- Los vacíos se quitan, salvo que su lugar importe (respuestas).
create function private.json_lines(p_input jsonb, p_key text, p_keep_empty boolean default false)
returns text[]
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_list jsonb := coalesce(nullif(p_input -> p_key, 'null'::jsonb), '[]'::jsonb);
begin
  if pg_catalog.jsonb_typeof(v_list) <> 'array' then
    raise exception 'Se esperaba una lista' using errcode = '22023';
  end if;
  return array(
    select coalesce(pg_catalog.btrim(e.value), '')
    from pg_catalog.jsonb_array_elements_text(v_list) with ordinality as e (value, place)
    where p_keep_empty or private.clean_text(e.value) is not null
    order by e.place
  );
end;
$$;

revoke all on function private.is_line(text, integer) from public;
revoke all on function private.are_lines(text[], integer, integer) from public;
revoke all on function private.json_lines(jsonb, text, boolean) from public;

-- -----------------------------------------------------------------------------
-- 2. Veterinarios de cada persona
-- -----------------------------------------------------------------------------
create table public.veterinarians (
  id uuid primary key default gen_random_uuid(),
  party_id uuid not null references public.parties (id) on delete cascade,
  -- Persona o clínica, como la nombre quien la guarda.
  name text not null,
  clinic text,
  phone text,
  hours text,
  address text,
  handles_emergencies boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint veterinarians_id_party_unique unique (id, party_id),
  constraint veterinarians_name_valid check (private.is_line(name, 120)),
  constraint veterinarians_clinic_valid check (private.is_line(clinic, 120)),
  constraint veterinarians_phone_valid check (
    private.is_line(phone, 30) and phone ~ '^[0-9A-Za-z+*#() .,/-]+$' and phone ~ '[0-9]'
  ),
  constraint veterinarians_hours_valid check (private.is_line(hours, 120)),
  constraint veterinarians_address_valid check (private.is_line(address, 200))
);

-- Un nombre, un veterinario: así lo reconocen los campos que lo sugieren.
create unique index veterinarians_name_unique on public.veterinarians (party_id, lower(name));

comment on table public.veterinarians is
  'Veterinarios y clínicas que guardó cada persona. Privados: solo ella los ve.';

create table public.animal_veterinarians (
  animal_id uuid not null references public.animals (id) on delete cascade,
  party_id uuid not null,
  veterinarian_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (party_id, animal_id),
  -- El veterinario siempre es de la misma persona.
  constraint animal_veterinarians_own foreign key (veterinarian_id, party_id)
    references public.veterinarians (id, party_id) on delete cascade
);

create index animal_veterinarians_animal_idx on public.animal_veterinarians (animal_id);
create index animal_veterinarians_veterinarian_idx on public.animal_veterinarians (veterinarian_id, party_id);

comment on table public.animal_veterinarians is
  'Veterinario habitual de cada mascota para cada persona: uno por mascota.';

-- -----------------------------------------------------------------------------
-- 3. Consultas: el detalle de un registro de salud de tipo 'visit'
-- -----------------------------------------------------------------------------
create table public.health_record_visits (
  record_id uuid primary key references public.health_records (id) on delete cascade,
  reason public.visit_reason not null,
  detail text,
  attended_by text,
  instructions text,
  questions text[] not null default '{}',
  -- Una por pregunta y en el mismo orden; '' = sin respuesta.
  answers text[] not null default '{}',
  constraint health_record_visits_detail_valid check (private.is_line(detail, 200)),
  constraint health_record_visits_attended_by_valid check (private.is_line(attended_by, 120)),
  constraint health_record_visits_instructions_valid check (
    instructions is null
    or (instructions = btrim(instructions) and char_length(instructions) between 1 and 1000
        and instructions !~ '[\x01-\x08\x0b\x0c\x0e-\x1f\x7f]')
  ),
  constraint health_record_visits_questions_valid check (private.are_lines(questions, 20, 200)),
  constraint health_record_visits_answers_valid check (
    cardinality(answers) = cardinality(questions)
    and private.are_lines(array_remove(answers, ''), 20, 500)
  )
);

comment on table public.health_record_visits is
  'Detalle de una consulta: motivo, quién atendió, indicaciones y preguntas con su respuesta.';

-- Lo que salió de una consulta queda unido a ella. Los documentos ya se unen con
-- animal_documents.record_id.
alter table public.health_records
  add column visit_id uuid references public.health_records (id) on delete set null,
  add constraint health_records_visit_not_self check (visit_id <> id);
alter table public.treatments
  add column visit_id uuid references public.health_records (id) on delete set null;

create index health_records_visit_idx on public.health_records (visit_id) where visit_id is not null;
create index treatments_visit_idx on public.treatments (visit_id) where visit_id is not null;

comment on column public.health_records.visit_id is 'Consulta de la que salió este peso o vacuna, si la hay.';
comment on column public.treatments.visit_id is 'Consulta en la que se indicó, si la hay.';

-- -----------------------------------------------------------------------------
-- 4. Citas
-- -----------------------------------------------------------------------------
create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  animal_id uuid not null references public.animals (id) on delete cascade,
  reason public.visit_reason not null,
  detail text,
  -- Día y hora de reloj en time_zone, como los da la clínica. Sin hora: nulo.
  scheduled_on date not null,
  scheduled_time time(0),
  time_zone text not null,
  -- El nombre se conserva aunque el veterinario guardado se elimine.
  veterinarian_id uuid references public.veterinarians (id) on delete set null,
  veterinarian_name text,
  questions text[] not null default '{}',
  -- Notas del expediente que la persona eligió llevar en la ficha.
  note_ids uuid[] not null default '{}',
  status public.appointment_status not null default 'scheduled',
  -- La quitó la despedida o el archivo: deshacerlos la devuelve.
  stopped_by_farewell boolean not null default false,
  closed_at timestamptz,
  -- La consulta en la que terminó, y la consulta de la que salió.
  visit_id uuid unique references public.health_records (id) on delete cascade,
  from_visit_id uuid references public.health_records (id) on delete set null,
  -- Sube con cada cambio: el archivo de calendario lo usa para reemplazar el evento.
  version integer not null default 1,
  created_by uuid not null references public.parties (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint appointments_detail_valid check (private.is_line(detail, 200)),
  constraint appointments_date_floor check (scheduled_on >= date '2000-01-01'),
  constraint appointments_veterinarian_valid check (
    private.is_line(veterinarian_name, 120)
    and (veterinarian_id is null or veterinarian_name is not null)
  ),
  constraint appointments_questions_valid check (private.are_lines(questions, 20, 200)),
  constraint appointments_notes_valid check (
    cardinality(note_ids) <= 20 and array_position(note_ids, null) is null
  ),
  constraint appointments_status_consistent check (
    (status = 'scheduled') = (closed_at is null)
    and (status = 'completed') = (visit_id is not null)
    and (not stopped_by_farewell or status = 'cancelled')
  )
);

create index appointments_animal_idx on public.appointments (animal_id, scheduled_on desc);
create index appointments_scheduled_idx on public.appointments (scheduled_on) where status = 'scheduled';
create index appointments_veterinarian_idx on public.appointments (veterinarian_id) where veterinarian_id is not null;
create index appointments_from_visit_idx on public.appointments (from_visit_id) where from_visit_id is not null;
create index appointments_created_by_idx on public.appointments (created_by);

comment on table public.appointments is
  'Citas con el veterinario que la persona ya acordó. La app las recuerda, no las reserva.';

-- -----------------------------------------------------------------------------
-- 5. Lectura: privilegios de tabla y RLS. Nadie escribe directamente.
-- -----------------------------------------------------------------------------
revoke all on public.veterinarians, public.animal_veterinarians, public.health_record_visits,
  public.appointments from public, anon, authenticated;

alter table public.veterinarians enable row level security;
alter table public.animal_veterinarians enable row level security;
alter table public.health_record_visits enable row level security;
alter table public.appointments enable row level security;

grant select on public.veterinarians, public.animal_veterinarians, public.health_record_visits,
  public.appointments to authenticated;

create policy veterinarians_select_own on public.veterinarians
  for select to authenticated
  using (party_id = (select private.current_party_id()));

create policy animal_veterinarians_select_own on public.animal_veterinarians
  for select to authenticated
  using (party_id = (select private.current_party_id()));

-- El detalle se ve si se ve el registro, como en vacunas y peso.
create policy health_record_visits_select on public.health_record_visits
  for select to authenticated
  using (exists (select 1 from public.health_records r where r.id = record_id));

create policy appointments_select_bonded on public.appointments
  for select to authenticated
  using (private.has_active_bond(animal_id));

-- -----------------------------------------------------------------------------
-- 6. Guardar y eliminar veterinarios
-- -----------------------------------------------------------------------------

-- Busca por nombre entre los de la persona; si no está, lo guarda. Vacío → nulo.
create function private.remember_veterinarian(p_name text)
returns uuid
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_party uuid := private.current_party_id();
  v_name text := private.clean_text(p_name);
  v_id uuid;
begin
  if v_name is null then
    return null;
  end if;
  insert into public.veterinarians (party_id, name) values (v_party, v_name)
  on conflict (party_id, lower(name)) do nothing
  returning id into v_id;
  if v_id is null then
    select v.id into v_id from public.veterinarians v
    where v.party_id = v_party and pg_catalog.lower(v.name) = pg_catalog.lower(v_name);
  end if;
  return v_id;
end;
$$;

revoke all on function private.remember_veterinarian(text) from public;

-- Para los campos que hoy son texto libre (vacuna, documento).
create function public.remember_veterinarian(p_name text)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if private.current_party_id() is null then
    raise exception 'Se requiere una sesión válida' using errcode = '42501';
  end if;
  return private.remember_veterinarian(p_name);
end;
$$;

comment on function public.remember_veterinarian is
  'Guarda un veterinario solo con su nombre si la persona no lo tenía, para sugerirlo después.';

-- p_id nulo = nuevo. p_animal_ids: de qué mascotas es el habitual (nulo = no cambiar).
create function public.save_veterinarian(p_id uuid, p_input jsonb, p_animal_ids uuid[] default null)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_party uuid := private.current_party_id();
  v_id uuid;
begin
  if v_party is null then
    raise exception 'Se requiere una sesión válida' using errcode = '42501';
  end if;
  if p_input is null or pg_catalog.jsonb_typeof(p_input) <> 'object'
     or private.clean_text(p_input ->> 'name') is null then
    raise exception 'Escribe el nombre del veterinario' using errcode = '22023';
  end if;

  begin
    if p_id is null then
      insert into public.veterinarians (party_id, name, clinic, phone, hours, address, handles_emergencies)
      values (
        v_party,
        private.clean_text(p_input ->> 'name'), private.clean_text(p_input ->> 'clinic'),
        private.clean_text(p_input ->> 'phone'), private.clean_text(p_input ->> 'hours'),
        private.clean_text(p_input ->> 'address'),
        coalesce((p_input ->> 'handles_emergencies')::boolean, false)
      )
      returning id into v_id;
    else
      update public.veterinarians set
        name = private.clean_text(p_input ->> 'name'),
        clinic = private.clean_text(p_input ->> 'clinic'),
        phone = private.clean_text(p_input ->> 'phone'),
        hours = private.clean_text(p_input ->> 'hours'),
        address = private.clean_text(p_input ->> 'address'),
        handles_emergencies = coalesce((p_input ->> 'handles_emergencies')::boolean, false),
        updated_at = now()
      where id = p_id and party_id = v_party
      returning id into v_id;
      if v_id is null then
        raise exception 'No encontramos este veterinario' using errcode = '42501';
      end if;
      -- Las citas por venir muestran el nombre corregido; lo ya ocurrido, no.
      update public.appointments a
      set veterinarian_name = v.name, version = a.version + 1, updated_at = now()
      from public.veterinarians v
      where v.id = v_id and a.veterinarian_id = v_id and a.status = 'scheduled'
        and a.veterinarian_name <> v.name;
    end if;
  exception when unique_violation then
    raise exception 'Ya tienes un veterinario con ese nombre' using errcode = 'PT409';
  end;

  if p_animal_ids is not null then
    if exists (
      select 1 from pg_catalog.unnest(p_animal_ids) as wanted (id)
      where wanted.id is null
         or not private.has_active_bond(wanted.id, array['tutor']::public.bond_kind[])
    ) then
      raise exception 'No encontramos este animal' using errcode = '42501';
    end if;
    delete from public.animal_veterinarians av
    where av.party_id = v_party and av.veterinarian_id = v_id and av.animal_id <> all (p_animal_ids);
    -- Cada mascota tiene uno habitual: el nuevo sustituye al anterior.
    insert into public.animal_veterinarians (animal_id, party_id, veterinarian_id)
    select distinct wanted.id, v_party, v_id from pg_catalog.unnest(p_animal_ids) as wanted (id)
    on conflict (party_id, animal_id) do update set veterinarian_id = excluded.veterinarian_id;
  end if;

  return v_id;
end;
$$;

comment on function public.save_veterinarian is
  'Agrega o edita un veterinario de la persona y de qué mascotas es el habitual.';

create function public.delete_veterinarian(p_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  delete from public.veterinarians where id = p_id and party_id = private.current_party_id();
  if not found then
    raise exception 'No encontramos este veterinario' using errcode = '42501';
  end if;
end;
$$;

comment on function public.delete_veterinarian is
  'Elimina un veterinario de la persona. Su nombre se conserva en citas, vacunas y consultas.';

-- -----------------------------------------------------------------------------
-- 7. Agendar, cambiar y cancelar citas
-- -----------------------------------------------------------------------------

-- Bloquea la cita y comprueba el vínculo de tutor. Ajena o inexistente: el mismo
-- error, para no revelar si existe.
create function private.lock_scheduled_appointment(p_appointment_id uuid)
returns public.appointments
language plpgsql
set search_path = ''
as $$
declare
  v public.appointments;
begin
  select * into v from public.appointments a where a.id = p_appointment_id for update;
  if v.id is null or not private.has_active_bond(v.animal_id, array['tutor']::public.bond_kind[]) then
    raise exception 'No encontramos esta cita' using errcode = '42501';
  end if;
  if v.status <> 'scheduled' then
    raise exception 'Esta cita ya no está pendiente' using errcode = '55000';
  end if;
  return v;
end;
$$;

-- Consulta vigente del mismo animal, o error.
create function private.check_visit(p_visit_id uuid, p_animal_id uuid)
returns void
language plpgsql
stable
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.health_records r
    where r.id = p_visit_id and r.animal_id = p_animal_id
      and r.kind::text = 'visit' and r.status = 'active'
  ) then
    raise exception 'No encontramos esta consulta' using errcode = '42501';
  end if;
end;
$$;

-- Aplica a la cita solo las claves presentes en p_input.
create function private.merge_appointment(p_current public.appointments, p_input jsonb)
returns public.appointments
language plpgsql
volatile
set search_path = ''
as $$
declare
  v public.appointments := p_current;
begin
  if p_input is null or pg_catalog.jsonb_typeof(p_input) <> 'object' then
    raise exception 'Los datos de la cita deben ser un objeto' using errcode = '22023';
  end if;

  if p_input ? 'reason' then v.reason := (p_input ->> 'reason')::public.visit_reason; end if;
  if p_input ? 'detail' then v.detail := private.clean_text(p_input ->> 'detail'); end if;
  if p_input ? 'scheduled_time' then
    v.scheduled_time := private.clean_text(p_input ->> 'scheduled_time')::time(0);
  end if;
  if p_input ? 'time_zone' then v.time_zone := private.clean_text(p_input ->> 'time_zone'); end if;
  if p_input ? 'scheduled_on' then v.scheduled_on := (p_input ->> 'scheduled_on')::date; end if;
  if p_input ? 'questions' then v.questions := private.json_lines(p_input, 'questions'); end if;
  if p_input ? 'veterinarian' then
    v.veterinarian_name := private.clean_text(p_input ->> 'veterinarian');
    v.veterinarian_id := private.remember_veterinarian(v.veterinarian_name);
  end if;
  if p_input ? 'note_ids' then
    v.note_ids := private.json_lines(p_input, 'note_ids')::uuid[];
    if exists (
      select 1 from pg_catalog.unnest(v.note_ids) as wanted (id)
      left join public.health_records r on r.id = wanted.id
        and r.animal_id = v.animal_id and r.kind::text = 'note' and r.status = 'active'
      where r.id is null
    ) then
      raise exception 'No encontramos esta nota' using errcode = '42501';
    end if;
  end if;

  if v.reason is null or v.scheduled_on is null then
    raise exception 'La cita necesita un motivo y un día' using errcode = '22023';
  end if;
  if v.time_zone is null or not private.is_valid_time_zone(v.time_zone) then
    raise exception 'Zona horaria no válida' using errcode = '22023';
  end if;
  -- Una fecha que ya pasó se registra como consulta. Al editar solo importa si
  -- la fecha cambia: a una cita de ayer aún se le puede corregir lo demás.
  if v.scheduled_on is distinct from p_current.scheduled_on
     and (v.scheduled_on < (now() at time zone v.time_zone)::date
          or v.scheduled_on > (now() at time zone v.time_zone)::date + 1100) then
    raise exception 'Elige un día a partir de hoy' using errcode = '22008';
  end if;
  return v;
end;
$$;

revoke all on function private.lock_scheduled_appointment(uuid) from public;
revoke all on function private.check_visit(uuid, uuid) from public;
revoke all on function private.merge_appointment(public.appointments, jsonb) from public;

-- p_input: reason, scheduled_on; opcionales: detail, scheduled_time, time_zone,
-- veterinarian (nombre), questions, note_ids y from_visit_id.
create function public.schedule_appointment(p_animal_id uuid, p_input jsonb)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_animal public.animals := private.lock_own_animal(p_animal_id);
  v public.appointments;
begin
  if v_animal.status <> 'active' then
    raise exception 'Solo se agendan citas de un animal activo' using errcode = '55000';
  end if;

  v.animal_id := p_animal_id;
  v.questions := '{}';
  v.note_ids := '{}';
  select p.time_zone into v.time_zone from public.parties p where p.id = private.current_party_id();
  v := private.merge_appointment(v, p_input);
  v.from_visit_id := private.clean_text(p_input ->> 'from_visit_id')::uuid;
  if v.from_visit_id is not null then
    perform private.check_visit(v.from_visit_id, p_animal_id);
  end if;

  insert into public.appointments (
    animal_id, reason, detail, scheduled_on, scheduled_time, time_zone, veterinarian_id,
    veterinarian_name, questions, note_ids, from_visit_id, created_by
  )
  values (
    v.animal_id, v.reason, v.detail, v.scheduled_on, v.scheduled_time, v.time_zone, v.veterinarian_id,
    v.veterinarian_name, v.questions, v.note_ids, v.from_visit_id, private.current_party_id()
  )
  returning id into v.id;
  return v.id;
end;
$$;

comment on function public.schedule_appointment is
  'Agenda una cita de un animal activo, a partir de hoy. Recuerda al veterinario si es nuevo.';

create function public.update_appointment(p_appointment_id uuid, p_input jsonb)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v public.appointments := private.lock_scheduled_appointment(p_appointment_id);
begin
  v := private.merge_appointment(v, p_input);
  update public.appointments set
    reason = v.reason, detail = v.detail, scheduled_on = v.scheduled_on,
    scheduled_time = v.scheduled_time, time_zone = v.time_zone,
    veterinarian_id = v.veterinarian_id, veterinarian_name = v.veterinarian_name,
    questions = v.questions, note_ids = v.note_ids,
    version = version + 1, updated_at = now()
  where id = v.id;
end;
$$;

comment on function public.update_appointment is
  'Cambia una cita pendiente: solo los datos presentes en p_input (también preguntas y notas).';

create function public.cancel_appointment(p_appointment_id uuid, p_missed boolean default false)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v public.appointments := private.lock_scheduled_appointment(p_appointment_id);
begin
  if p_missed and v.scheduled_on > (now() at time zone v.time_zone)::date then
    raise exception 'Esta cita todavía no llega' using errcode = '22008';
  end if;
  update public.appointments set
    status = case when p_missed then 'missed' else 'cancelled' end::public.appointment_status,
    closed_at = now(), version = version + 1, updated_at = now()
  where id = v.id;
end;
$$;

comment on function public.cancel_appointment is
  'Cancela una cita pendiente, o la marca como «no fuimos» si ya pasó. No entra al historial.';

-- Despedir o archivar quita las citas pendientes, también las que ya pasaron: no
-- se pregunta «¿cómo les fue?». Volver a activo las devuelve.
create function private.animals_appointments_follow_status()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status <> 'active' then
    update public.appointments
    set status = 'cancelled', closed_at = now(), stopped_by_farewell = true, updated_at = now()
    where animal_id = new.id and status = 'scheduled';
  else
    update public.appointments
    set status = 'scheduled', closed_at = null, stopped_by_farewell = false, updated_at = now()
    where animal_id = new.id and stopped_by_farewell;
  end if;
  return null;
end;
$$;

revoke all on function private.animals_appointments_follow_status() from public;

create trigger animals_appointments_follow_status
  after update of status on public.animals
  for each row when (old.status is distinct from new.status)
  execute function private.animals_appointments_follow_status();

-- -----------------------------------------------------------------------------
-- 8. Consultas
-- Se amplían las dos funciones privadas que escriben y copian el detalle de un
-- registro; lo de vacuna, peso y nota queda igual.
-- -----------------------------------------------------------------------------
create or replace function private.write_health_details(
  p_record_id uuid,
  p_kind public.health_record_kind,
  p_occurred_on date,
  p_details jsonb
)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_details jsonb := coalesce(p_details, '{}'::jsonb);
  v_next date;
begin
  if pg_catalog.jsonb_typeof(v_details) <> 'object' then
    raise exception 'Los detalles deben ser un objeto' using errcode = '22023';
  end if;

  if p_kind = 'vaccine' then
    v_next := (v_details ->> 'next_due_on')::date;
    if v_next is not null and v_next <= p_occurred_on then
      raise exception 'La próxima fecha debe ser posterior a la aplicación'
        using errcode = '22008';
    end if;

    insert into public.health_record_vaccines (record_id, vaccine_name, next_due_on, administered_by)
    values (
      p_record_id,
      private.clean_text(v_details ->> 'vaccine_name'),
      v_next,
      private.clean_text(v_details ->> 'administered_by')
    )
    on conflict (record_id) do update set
      vaccine_name = excluded.vaccine_name,
      next_due_on = excluded.next_due_on,
      administered_by = excluded.administered_by;

  elsif p_kind = 'weight' then
    insert into public.health_record_weights (record_id, value, unit, method)
    values (
      p_record_id,
      (v_details ->> 'value')::numeric,
      (v_details ->> 'unit')::public.weight_unit,
      (v_details ->> 'method')::public.weight_method
    )
    on conflict (record_id) do update set
      value = excluded.value,
      unit = excluded.unit,
      method = excluded.method;

  elsif p_kind::text = 'visit' then
    insert into public.health_record_visits (
      record_id, reason, detail, attended_by, instructions, questions, answers
    )
    values (
      p_record_id,
      (v_details ->> 'reason')::public.visit_reason,
      private.clean_text(v_details ->> 'detail'),
      private.clean_text(v_details ->> 'attended_by'),
      private.clean_text(v_details ->> 'instructions'),
      private.json_lines(v_details, 'questions', true),
      private.json_lines(v_details, 'answers', true)
    )
    on conflict (record_id) do update set
      reason = excluded.reason,
      detail = excluded.detail,
      attended_by = excluded.attended_by,
      instructions = excluded.instructions,
      questions = excluded.questions,
      answers = excluded.answers;
  end if;
  -- 'note': el texto vive en health_records.note.
end;
$$;

create or replace function private.health_record_snapshot(p_record_id uuid)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select pg_catalog.jsonb_build_object(
    'occurred_on', r.occurred_on,
    'occurred_precision', r.occurred_precision,
    'note', r.note,
    'updated_by', coalesce(r.updated_by, r.created_by),
    'updated_at', r.updated_at,
    'details', case r.kind::text
      when 'vaccine' then (
        select pg_catalog.jsonb_build_object(
          'vaccine_name', v.vaccine_name,
          'next_due_on', v.next_due_on,
          'administered_by', v.administered_by
        ) from public.health_record_vaccines v where v.record_id = r.id)
      when 'weight' then (
        select pg_catalog.jsonb_build_object('value', w.value, 'unit', w.unit, 'method', w.method)
        from public.health_record_weights w where w.record_id = r.id)
      when 'visit' then (
        select pg_catalog.to_jsonb(c) - 'record_id'
        from public.health_record_visits c where c.record_id = r.id)
      else '{}'::jsonb
    end
  )
  from public.health_records r
  where r.id = p_record_id;
$$;

-- Peso que se tomó en la consulta: un registro de peso normal, unido a ella.
-- Nulo quita (anula) el que hubiera.
create function private.write_visit_weight(p_visit public.health_records, p_weight jsonb)
returns void
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_old uuid;
  v_details jsonb := pg_catalog.jsonb_build_object(
    'value', p_weight -> 'value', 'unit', p_weight -> 'unit', 'method', 'vet');
  v_new uuid;
begin
  select r.id into v_old from public.health_records r
  where r.visit_id = p_visit.id and r.kind = 'weight' and r.status = 'active'
  order by r.created_at desc limit 1;

  if p_weight ->> 'value' is null then
    if v_old is not null then
      perform public.void_health(v_old, 'mistake');
    end if;
  elsif v_old is null then
    v_new := public.record_health(
      p_visit.animal_id, 'weight', p_visit.occurred_on, p_visit.occurred_precision, null, v_details);
    update public.health_records set visit_id = p_visit.id where id = v_new;
  elsif not exists (
    select 1 from public.health_record_weights w
    join public.health_records r on r.id = w.record_id
    where w.record_id = v_old and w.value = (p_weight ->> 'value')::numeric
      and w.unit = (p_weight ->> 'unit')::public.weight_unit
      and r.occurred_on = p_visit.occurred_on and r.occurred_precision = p_visit.occurred_precision
  ) then
    perform public.correct_health(
      v_old, p_visit.occurred_on, p_visit.occurred_precision,
      (select r.note from public.health_records r where r.id = v_old), v_details);
  end if;
end;
$$;

revoke all on function private.write_visit_weight(public.health_records, jsonb) from public;

-- Con p_appointment_id, la cita pasa a ser esta consulta: aporta el día, el
-- motivo, el detalle y sus preguntas. Sin ella, p_details los trae todos.
-- p_details: reason, detail, attended_by, instructions, questions, answers y
-- weight ({value, unit}).
create function public.record_visit(
  p_animal_id uuid,
  p_details jsonb,
  p_appointment_id uuid default null,
  p_occurred_on date default null,
  p_occurred_precision public.date_precision default 'day'
)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_appointment public.appointments;
  v_details jsonb := coalesce(p_details, '{}'::jsonb);
  v_visit public.health_records;
begin
  if pg_catalog.jsonb_typeof(v_details) <> 'object' then
    raise exception 'Los detalles deben ser un objeto' using errcode = '22023';
  end if;
  if p_appointment_id is not null then
    v_appointment := private.lock_scheduled_appointment(p_appointment_id);
    if v_appointment.animal_id is distinct from p_animal_id then
      raise exception 'No encontramos esta cita' using errcode = '42501';
    end if;
    v_details := v_details || pg_catalog.jsonb_build_object(
      'reason', v_appointment.reason,
      'detail', v_appointment.detail,
      'questions', pg_catalog.to_jsonb(v_appointment.questions)
    );
  end if;

  v_visit.id := public.record_health(
    p_animal_id, 'visit', coalesce(v_appointment.scheduled_on, p_occurred_on),
    case when p_appointment_id is null then p_occurred_precision else 'day' end, null, v_details);
  select * into v_visit from public.health_records r where r.id = v_visit.id;

  perform private.remember_veterinarian(v_details ->> 'attended_by');
  perform private.write_visit_weight(v_visit, v_details -> 'weight');

  if p_appointment_id is not null then
    update public.appointments set
      status = 'completed', closed_at = now(), visit_id = v_visit.id,
      version = version + 1, updated_at = now()
    where id = p_appointment_id;
  end if;
  return v_visit.id;
end;
$$;

comment on function public.record_visit is
  'Guarda una consulta en el historial, desde una cita o directa, con su peso si se tomó.';

create function public.correct_visit(
  p_visit_id uuid,
  p_details jsonb,
  p_occurred_on date,
  p_occurred_precision public.date_precision default 'day'
)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_visit public.health_records;
begin
  v_visit := private.lock_own_health_record(p_visit_id);
  if v_visit.kind::text <> 'visit' then
    raise exception 'No encontramos esta consulta' using errcode = '42501';
  end if;
  perform public.correct_health(p_visit_id, p_occurred_on, p_occurred_precision, null, p_details);
  -- La fecha ya normalizada, para el peso.
  select * into v_visit from public.health_records r where r.id = p_visit_id;
  perform private.remember_veterinarian(p_details ->> 'attended_by');
  -- Sin la clave 'weight', el peso no se toca.
  if p_details ? 'weight' then
    perform private.write_visit_weight(v_visit, p_details -> 'weight');
  end if;
end;
$$;

comment on function public.correct_visit is
  'Corrige una consulta y su peso; guarda las versiones anteriores. Para anularla: void_health().';

-- Une a una consulta un registro o un tratamiento del mismo animal.
create function public.link_to_visit(
  p_visit_id uuid,
  p_record_id uuid default null,
  p_treatment_id uuid default null
)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_animal uuid;
begin
  if (p_record_id is null) = (p_treatment_id is null) then
    raise exception 'Indica un registro o un tratamiento' using errcode = '22023';
  end if;
  select r.animal_id into v_animal from public.health_records r where r.id = p_visit_id;
  if v_animal is null or not private.has_active_bond(v_animal, array['tutor']::public.bond_kind[]) then
    raise exception 'No encontramos esta consulta' using errcode = '42501';
  end if;
  perform private.check_visit(p_visit_id, v_animal);

  if p_record_id is not null then
    -- Una consulta no sale de otra: para eso está la próxima cita.
    update public.health_records set visit_id = p_visit_id
    where id = p_record_id and animal_id = v_animal and status = 'active' and kind::text <> 'visit';
  else
    update public.treatments set visit_id = p_visit_id
    where id = p_treatment_id and animal_id = v_animal and status <> 'voided';
  end if;
  if not found then
    raise exception 'No encontramos este registro' using errcode = '42501';
  end if;
end;
$$;

comment on function public.link_to_visit is
  'Une a una consulta la vacuna, el peso, la nota o el tratamiento que salió de ella.';

-- -----------------------------------------------------------------------------
-- 9. Quién puede llamar a cada función
-- -----------------------------------------------------------------------------
revoke all on function
  public.remember_veterinarian(text),
  public.save_veterinarian(uuid, jsonb, uuid[]),
  public.delete_veterinarian(uuid),
  public.schedule_appointment(uuid, jsonb),
  public.update_appointment(uuid, jsonb),
  public.cancel_appointment(uuid, boolean),
  public.record_visit(uuid, jsonb, uuid, date, public.date_precision),
  public.correct_visit(uuid, jsonb, date, public.date_precision),
  public.link_to_visit(uuid, uuid, uuid)
  from public, anon, authenticated;
grant execute on function
  public.remember_veterinarian(text),
  public.save_veterinarian(uuid, jsonb, uuid[]),
  public.delete_veterinarian(uuid),
  public.schedule_appointment(uuid, jsonb),
  public.update_appointment(uuid, jsonb),
  public.cancel_appointment(uuid, boolean),
  public.record_visit(uuid, jsonb, uuid, date, public.date_precision),
  public.correct_visit(uuid, jsonb, date, public.date_precision),
  public.link_to_visit(uuid, uuid, uuid)
  to authenticated;

-- La API vuelve a leer el esquema.
notify pgrst, 'reload schema';
