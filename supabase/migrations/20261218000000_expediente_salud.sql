-- =============================================================================
-- Hito 2 — Expediente de salud básico: vacunas, peso y notas
--
-- Solo aditiva: crea tipos, tablas y funciones nuevas. No modifica tablas
-- existentes ni datos.
--
-- Principios (docs. 7 §4–5 y 17 §1, propuesta del hito 2 aprobada el
-- 17 dic 2026):
--   * Un registro de salud pertenece a un solo animal y tiene autor (la parte
--     de quien registra, tomada de la sesión), fecha con precisión, fuente y
--     validación profesional (siempre vacía por ahora).
--   * Correcciones no destructivas: corregir guarda la versión anterior en
--     health_record_versions; anular pide un motivo. Nada se borra.
--   * Las personas solo leen. Escribir es posible únicamente con
--     record_health(), correct_health() y void_health(), que exigen un vínculo
--     de tutor vigente con el animal.
--   * La plataforma no calcula fechas de vacunación: la próxima fecha solo se
--     guarda si la persona la captura (la indicó su veterinario).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Tipos
-- -----------------------------------------------------------------------------
create type public.health_record_kind as enum ('vaccine', 'weight', 'note');
create type public.record_status as enum ('active', 'voided');
-- Fuente (doc. 7 §4). En este hito solo existe 'tutor'.
create type public.record_source as enum (
  'tutor', 'co_tutor', 'caregiver', 'previous_tutor', 'organization', 'professional'
);
create type public.void_reason as enum ('wrong_animal', 'mistake', 'other');
create type public.weight_unit as enum ('kg', 'g', 'lb');
-- 'estimate' = valor aproximado (certeza: estimado).
create type public.weight_method as enum ('scale', 'vet', 'estimate');

-- -----------------------------------------------------------------------------
-- 2. Tablas
-- -----------------------------------------------------------------------------
create table public.health_records (
  id uuid primary key default gen_random_uuid(),
  animal_id uuid not null references public.animals (id),
  kind public.health_record_kind not null,
  occurred_on date not null,
  occurred_precision public.date_precision not null,
  -- Vacuna y peso: nota opcional. Nota: el texto de la nota (obligatorio).
  note text,
  source public.record_source not null default 'tutor',
  -- Validación profesional: no existe hasta el rol de profesional verificado.
  validated_by uuid references public.parties (id),
  schema_version smallint not null default 1,
  status public.record_status not null default 'active',
  void_reason public.void_reason,
  void_note text,
  voided_by uuid references public.parties (id),
  voided_at timestamptz,
  version integer not null default 1,
  created_by uuid not null references public.parties (id),
  created_at timestamptz not null default now(),
  updated_by uuid references public.parties (id),
  updated_at timestamptz not null default now(),
  constraint health_records_not_validated check (validated_by is null),
  constraint health_records_date_normalized check (
    occurred_precision = 'day'
    or (occurred_precision = 'month' and extract(day from occurred_on) = 1)
    or (occurred_precision = 'year' and extract(day from occurred_on) = 1 and extract(month from occurred_on) = 1)
  ),
  constraint health_records_date_floor check (occurred_on >= date '1900-01-01'),
  constraint health_records_note_valid check (
    note is null
    or (
      note = btrim(note)
      and char_length(note) between 1 and 2000
      and note !~ '[\x01-\x08\x0b\x0c\x0e-\x1f\x7f]'
    )
  ),
  constraint health_records_note_required check (kind <> 'note' or note is not null),
  constraint health_records_void_consistent check (
    (status = 'voided') = (void_reason is not null and voided_by is not null and voided_at is not null)
  ),
  constraint health_records_void_note_valid check (
    void_note is null
    or (status = 'voided' and void_note = btrim(void_note) and char_length(void_note) between 1 and 200
        and void_note !~ '[[:cntrl:]]')
  ),
  constraint health_records_version_positive check (version >= 1)
);

create index health_records_animal_idx on public.health_records (animal_id, occurred_on desc);
create index health_records_created_by_idx on public.health_records (created_by);
create index health_records_updated_by_idx on public.health_records (updated_by);
create index health_records_voided_by_idx on public.health_records (voided_by);
create index health_records_validated_by_idx on public.health_records (validated_by);

comment on table public.health_records is
  'Registros de salud de un animal (vacuna, peso, nota). Se escriben solo con record_health(), correct_health() y void_health().';
comment on column public.health_records.occurred_on is
  'Fecha normalizada según la precisión: mes → día 1; año → 1 de enero.';

create table public.health_record_vaccines (
  record_id uuid primary key references public.health_records (id),
  vaccine_name text not null,
  -- Solo si la indicó el veterinario; la plataforma no la calcula.
  next_due_on date,
  administered_by text,
  constraint health_record_vaccines_name_valid check (
    vaccine_name = btrim(vaccine_name)
    and char_length(vaccine_name) between 1 and 80
    and vaccine_name !~ '[[:cntrl:]]'
  ),
  constraint health_record_vaccines_by_valid check (
    administered_by is null
    or (administered_by = btrim(administered_by)
        and char_length(administered_by) between 1 and 120
        and administered_by !~ '[[:cntrl:]]')
  ),
  constraint health_record_vaccines_next_floor check (next_due_on is null or next_due_on >= date '1900-01-01')
);

create index health_record_vaccines_next_idx on public.health_record_vaccines (next_due_on)
  where next_due_on is not null;

create table public.health_record_weights (
  record_id uuid primary key references public.health_records (id),
  -- Valor y unidad tal como se capturaron.
  value numeric(10, 3) not null,
  unit public.weight_unit not null,
  -- Valor canónico en gramos.
  grams numeric(14, 3) generated always as (
    case unit
      when 'kg' then value * 1000
      when 'g' then value
      when 'lb' then value * 453.59237
    end
  ) stored,
  method public.weight_method not null,
  -- Mayor que cero y como máximo unas 2 toneladas (caballos, vacas).
  constraint health_record_weights_value_range check (
    value > 0
    and case unit
      when 'kg' then value <= 2000
      when 'g' then value <= 2000000
      when 'lb' then value <= 4409
    end
  )
);

-- Versiones anteriores de un registro: se escriben solo al corregir.
create table public.health_record_versions (
  id uuid primary key default gen_random_uuid(),
  record_id uuid not null references public.health_records (id),
  version integer not null,
  data jsonb not null,
  replaced_by uuid not null references public.parties (id),
  replaced_at timestamptz not null default now(),
  constraint health_record_versions_unique unique (record_id, version)
);

create index health_record_versions_replaced_by_idx on public.health_record_versions (replaced_by);

-- -----------------------------------------------------------------------------
-- 3. Disparador: normalizar la fecha parcial y rechazar fechas futuras
-- -----------------------------------------------------------------------------
create function private.health_records_before_write()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.occurred_precision = 'month' then
    new.occurred_on := date_trunc('month', new.occurred_on)::date;
  elsif new.occurred_precision = 'year' then
    new.occurred_on := date_trunc('year', new.occurred_on)::date;
  end if;

  -- El día más adelantado del planeta (UTC+14), como en el nacimiento.
  if new.occurred_on > (now() at time zone 'Pacific/Kiritimati')::date then
    raise exception 'La fecha no puede estar en el futuro'
      using errcode = '22008';
  end if;

  if tg_op = 'UPDATE' then
    new.updated_at := now();
  end if;

  return new;
end;
$$;

revoke all on function private.health_records_before_write() from public;

create trigger health_records_before_write
  before insert or update on public.health_records
  for each row execute function private.health_records_before_write();

-- -----------------------------------------------------------------------------
-- 4. Funciones auxiliares (privadas)
-- -----------------------------------------------------------------------------

-- Texto opcional: recortado; vacío → nulo.
create function private.clean_text(p_text text)
returns text
language sql
immutable
set search_path = ''
as $$
  select nullif(pg_catalog.btrim(p_text), '');
$$;

-- Escribe (o reescribe) el detalle de un registro según su tipo.
create function private.write_health_details(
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
  end if;
  -- 'note': el texto vive en health_records.note.
end;
$$;

-- Copia completa de un registro (datos comunes + detalle) para su historial.
create function private.health_record_snapshot(p_record_id uuid)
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
    'details', case r.kind
      when 'vaccine' then (
        select pg_catalog.jsonb_build_object(
          'vaccine_name', v.vaccine_name,
          'next_due_on', v.next_due_on,
          'administered_by', v.administered_by
        ) from public.health_record_vaccines v where v.record_id = r.id)
      when 'weight' then (
        select pg_catalog.jsonb_build_object('value', w.value, 'unit', w.unit, 'method', w.method)
        from public.health_record_weights w where w.record_id = r.id)
      else '{}'::jsonb
    end
  )
  from public.health_records r
  where r.id = p_record_id;
$$;

revoke all on function private.clean_text(text) from public;
revoke all on function private.write_health_details(uuid, public.health_record_kind, date, jsonb) from public;
revoke all on function private.health_record_snapshot(uuid) from public;

-- Bloquea el registro y comprueba que quien llama es tutor vigente del animal.
-- Un registro ajeno o inexistente da el mismo error: no se revela si existe.
create function private.lock_own_health_record(p_record_id uuid)
returns public.health_records
language plpgsql
set search_path = ''
as $$
declare
  v_record public.health_records;
begin
  select * into v_record from public.health_records where id = p_record_id for update;

  if v_record.id is null
     or not private.has_active_bond(v_record.animal_id, array['tutor']::public.bond_kind[]) then
    raise exception 'No encontramos este registro' using errcode = '42501';
  end if;

  if v_record.status <> 'active' then
    raise exception 'El registro está anulado' using errcode = '55000';
  end if;

  return v_record;
end;
$$;

revoke all on function private.lock_own_health_record(uuid) from public;

-- -----------------------------------------------------------------------------
-- 5. Funciones públicas (único camino de escritura)
-- SECURITY DEFINER porque las personas no tienen INSERT ni UPDATE sobre estas
-- tablas. La identidad sale de auth.uid(); no se acepta autor como parámetro.
-- -----------------------------------------------------------------------------
create function public.record_health(
  p_animal_id uuid,
  p_kind public.health_record_kind,
  p_occurred_on date,
  p_occurred_precision public.date_precision default 'day',
  p_note text default null,
  p_details jsonb default '{}'::jsonb
)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_party uuid;
  v_record uuid;
begin
  v_party := private.current_party_id();
  if v_party is null then
    raise exception 'Se requiere una sesión válida' using errcode = '42501';
  end if;

  if not private.has_active_bond(p_animal_id, array['tutor']::public.bond_kind[]) then
    raise exception 'No encontramos este animal' using errcode = '42501';
  end if;

  insert into public.health_records (
    animal_id, kind, occurred_on, occurred_precision, note, source, created_by
  )
  values (
    p_animal_id, p_kind, p_occurred_on, p_occurred_precision,
    private.clean_text(p_note), 'tutor', v_party
  )
  returning id into v_record;

  -- La fecha ya normalizada por el disparador.
  perform private.write_health_details(
    v_record, p_kind,
    (select occurred_on from public.health_records where id = v_record),
    p_details
  );

  return v_record;
end;
$$;

comment on function public.record_health is
  'Crea un registro de salud (vacuna, peso o nota) del animal; exige vínculo de tutor vigente.';

create function public.correct_health(
  p_record_id uuid,
  p_occurred_on date,
  p_occurred_precision public.date_precision default 'day',
  p_note text default null,
  p_details jsonb default '{}'::jsonb
)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_party uuid;
  v_record public.health_records;
begin
  v_party := private.current_party_id();
  if v_party is null then
    raise exception 'Se requiere una sesión válida' using errcode = '42501';
  end if;

  v_record := private.lock_own_health_record(p_record_id);

  insert into public.health_record_versions (record_id, version, data, replaced_by)
  values (v_record.id, v_record.version, private.health_record_snapshot(v_record.id), v_party);

  update public.health_records set
    occurred_on = p_occurred_on,
    occurred_precision = p_occurred_precision,
    note = private.clean_text(p_note),
    version = v_record.version + 1,
    updated_by = v_party
  where id = v_record.id;

  perform private.write_health_details(
    v_record.id, v_record.kind,
    (select occurred_on from public.health_records where id = v_record.id),
    p_details
  );
end;
$$;

comment on function public.correct_health is
  'Corrige un registro: guarda la versión anterior y escribe la nueva. El tipo y el animal no cambian.';

create function public.void_health(
  p_record_id uuid,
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
  v_record public.health_records;
begin
  v_party := private.current_party_id();
  if v_party is null then
    raise exception 'Se requiere una sesión válida' using errcode = '42501';
  end if;

  v_record := private.lock_own_health_record(p_record_id);

  update public.health_records set
    status = 'voided',
    void_reason = p_reason,
    void_note = private.clean_text(p_note),
    voided_by = v_party,
    voided_at = now(),
    updated_by = v_party
  where id = v_record.id;
end;
$$;

comment on function public.void_health is
  'Anula un registro con un motivo. Se conserva en el historial; no se borra.';

revoke all on function public.record_health(uuid, public.health_record_kind, date, public.date_precision, text, jsonb)
  from public, anon, authenticated;
revoke all on function public.correct_health(uuid, date, public.date_precision, text, jsonb)
  from public, anon, authenticated;
revoke all on function public.void_health(uuid, public.void_reason, text)
  from public, anon, authenticated;
grant execute on function public.record_health(uuid, public.health_record_kind, date, public.date_precision, text, jsonb)
  to authenticated;
grant execute on function public.correct_health(uuid, date, public.date_precision, text, jsonb)
  to authenticated;
grant execute on function public.void_health(uuid, public.void_reason, text)
  to authenticated;

-- -----------------------------------------------------------------------------
-- 6. Privilegios de tabla y RLS: las personas solo leen
-- -----------------------------------------------------------------------------
revoke all on public.health_records, public.health_record_vaccines,
  public.health_record_weights, public.health_record_versions
  from anon, authenticated;

alter table public.health_records enable row level security;
alter table public.health_record_vaccines enable row level security;
alter table public.health_record_weights enable row level security;
alter table public.health_record_versions enable row level security;

grant select on public.health_records, public.health_record_vaccines,
  public.health_record_weights, public.health_record_versions
  to authenticated;

-- Misma regla que el perfil del animal: cualquier vínculo vigente.
create policy health_records_select_bonded on public.health_records
  for select to authenticated
  using (private.has_active_bond(animal_id));

-- El detalle y las versiones se ven si se ve el registro (la subconsulta
-- aplica la política de health_records).
create policy health_record_vaccines_select on public.health_record_vaccines
  for select to authenticated
  using (exists (select 1 from public.health_records r where r.id = record_id));

create policy health_record_weights_select on public.health_record_weights
  for select to authenticated
  using (exists (select 1 from public.health_records r where r.id = record_id));

create policy health_record_versions_select on public.health_record_versions
  for select to authenticated
  using (exists (select 1 from public.health_records r where r.id = record_id));
