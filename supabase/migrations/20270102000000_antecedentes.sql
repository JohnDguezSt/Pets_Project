-- =============================================================================
-- Afecciones y antecedentes (propuesta y maqueta aprobadas el 26 dic 2026)
--
-- Solo aditiva: una tabla, una columna opcional y funciones nuevas. No modifica
-- ni borra datos existentes.
--
--   * Cada afección, alergia, reacción o cirugía es un registro propio, no un
--     texto libre. Solo el nombre es obligatorio.
--   * Una afección la dijo el veterinario o es sospecha de la persona, y la tiene
--     ahora o ya pasó. Solo la vigente y confirmada puede llevar «toma medicina».
--   * Se corrige o se anula; no se borra.
--   * «Ninguna que yo sepa» es una respuesta con fecha, distinta de no haber
--     contestado. Registrar algo la quita.
--   * animals.health_alerts (el texto libre de antes) se conserva: la persona
--     dice qué es cada cosa y la app la pasa a su registro.
-- =============================================================================

create type public.condition_kind as enum ('condition', 'allergy', 'reaction', 'surgery');

create table public.animal_conditions (
  id uuid primary key default gen_random_uuid(),
  animal_id uuid not null references public.animals (id) on delete cascade,
  kind public.condition_kind not null,
  name text not null,
  -- Solo de una afección: sospecha de la persona, sin confirmar por el veterinario.
  suspected boolean not null default false,
  -- Solo de una afección: ya no la tiene.
  resolved boolean not null default false,
  on_medication boolean not null default false,
  -- Desde cuándo o cuándo fue, con la precisión que se sepa.
  since_on date,
  since_precision public.date_precision,
  veterinarian_name text,
  note text,
  -- Consulta en la que se la encontraron.
  visit_id uuid references public.health_records (id) on delete set null,
  status public.record_status not null default 'active',
  created_by uuid not null references public.parties (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint animal_conditions_name_valid check (private.is_line(name, 80)),
  constraint animal_conditions_veterinarian_valid check (private.is_line(veterinarian_name, 120)),
  constraint animal_conditions_note_valid check (private.is_line(note, 500)),
  constraint animal_conditions_only_condition check (
    kind = 'condition' or not (suspected or resolved or on_medication or veterinarian_name is not null)
  ),
  constraint animal_conditions_suspected_valid check (not suspected or veterinarian_name is null),
  constraint animal_conditions_medication_valid check (not on_medication or not (suspected or resolved)),
  constraint animal_conditions_since_consistent check ((since_on is null) = (since_precision is null)),
  constraint animal_conditions_since_floor check (since_on >= date '1900-01-01'),
  constraint animal_conditions_since_normalized check (
    since_precision = 'day'
    or (since_precision = 'month' and extract(day from since_on) = 1)
    or (since_precision = 'year' and extract(day from since_on) = 1 and extract(month from since_on) = 1)
  )
);

create index animal_conditions_animal_idx on public.animal_conditions (animal_id, created_at);
create index animal_conditions_visit_idx on public.animal_conditions (visit_id) where visit_id is not null;
create index animal_conditions_created_by_idx on public.animal_conditions (created_by);

comment on table public.animal_conditions is
  'Afecciones, alergias, reacciones y cirugías de un animal, como las cuenta su tutor. Se escriben solo con save_condition() y void_condition().';

alter table public.animals add column no_conditions_on date;

comment on column public.animals.no_conditions_on is
  'Día en que su tutor dijo que no tiene ninguna afección ni alergia, que él sepa. Nulo: no ha contestado.';

-- -----------------------------------------------------------------------------
-- Lectura: privilegios de tabla y RLS. Nadie escribe directamente.
-- -----------------------------------------------------------------------------
revoke all on public.animal_conditions from public, anon, authenticated;
alter table public.animal_conditions enable row level security;
grant select on public.animal_conditions to authenticated;

create policy animal_conditions_select_bonded on public.animal_conditions
  for select to authenticated
  using (private.has_active_bond(animal_id));

-- -----------------------------------------------------------------------------
-- Escritura
-- -----------------------------------------------------------------------------

-- p_id nulo = nuevo. Lo que no aplica al tipo se rechaza con las reglas de la tabla.
create function public.save_condition(p_animal_id uuid, p_id uuid, p_input jsonb)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_visit uuid;
  v_since date;
  v_precision public.date_precision;
  v_vet text;
begin
  perform private.lock_own_animal(p_animal_id);
  if p_input is null or pg_catalog.jsonb_typeof(p_input) <> 'object'
     or private.clean_text(p_input ->> 'name') is null then
    raise exception 'Escribe qué es' using errcode = '22023';
  end if;

  v_since := (p_input ->> 'since_on')::date;
  v_precision := (p_input ->> 'since_precision')::public.date_precision;
  if v_precision in ('month', 'year') then
    v_since := pg_catalog.date_trunc(v_precision::text, v_since)::date;
  end if;
  -- El día más adelantado del planeta (UTC+14), como en los demás registros.
  if v_since > (now() at time zone 'Pacific/Kiritimati')::date then
    raise exception 'La fecha no puede estar en el futuro' using errcode = '22008';
  end if;

  v_visit := (p_input ->> 'visit_id')::uuid;
  if v_visit is not null then
    perform private.check_visit(v_visit, p_animal_id);
  end if;
  v_vet := private.clean_text(p_input ->> 'veterinarian_name');

  if p_id is null then
    insert into public.animal_conditions (
      animal_id, kind, name, suspected, resolved, on_medication,
      since_on, since_precision, veterinarian_name, note, visit_id, created_by
    )
    values (
      p_animal_id, (p_input ->> 'kind')::public.condition_kind, private.clean_text(p_input ->> 'name'),
      coalesce((p_input ->> 'suspected')::boolean, false),
      coalesce((p_input ->> 'resolved')::boolean, false),
      coalesce((p_input ->> 'on_medication')::boolean, false),
      v_since, v_precision, v_vet, private.clean_text(p_input ->> 'note'), v_visit,
      private.current_party_id()
    )
    returning id into v_id;
    update public.animals set no_conditions_on = null
    where id = p_animal_id and no_conditions_on is not null;
  else
    -- La consulta en la que se la encontraron no cambia al corregir.
    update public.animal_conditions set
      kind = (p_input ->> 'kind')::public.condition_kind,
      name = private.clean_text(p_input ->> 'name'),
      suspected = coalesce((p_input ->> 'suspected')::boolean, false),
      resolved = coalesce((p_input ->> 'resolved')::boolean, false),
      on_medication = coalesce((p_input ->> 'on_medication')::boolean, false),
      since_on = v_since,
      since_precision = v_precision,
      veterinarian_name = v_vet,
      note = private.clean_text(p_input ->> 'note'),
      updated_at = now()
    where id = p_id and animal_id = p_animal_id and status = 'active'
    returning id into v_id;
    if v_id is null then
      raise exception 'No encontramos este antecedente' using errcode = '42501';
    end if;
  end if;

  perform private.remember_veterinarian(v_vet);
  return v_id;
end;
$$;

comment on function public.save_condition is
  'Agrega o corrige una afección, alergia, reacción o cirugía del animal; exige vínculo de tutor vigente.';

create function public.void_condition(p_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_animal uuid;
begin
  select c.animal_id into v_animal from public.animal_conditions c where c.id = p_id and c.status = 'active';
  if v_animal is null or not private.has_active_bond(v_animal, array['tutor']::public.bond_kind[]) then
    raise exception 'No encontramos este antecedente' using errcode = '42501';
  end if;
  update public.animal_conditions set status = 'voided', updated_at = now() where id = p_id;
end;
$$;

comment on function public.void_condition is
  'Anula un antecedente registrado por error: deja de contar, pero no se borra.';

-- «Ninguna que yo sepa». p_today: el día de la persona.
create function public.declare_no_conditions(p_animal_id uuid, p_today date)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_animal public.animals;
begin
  v_animal := private.lock_own_animal(p_animal_id);
  if p_today is null or abs(p_today - (now() at time zone 'UTC')::date) > 1 then
    raise exception 'La fecha debe ser la de hoy' using errcode = '22023';
  end if;
  if v_animal.health_alerts is not null or exists (
    select 1 from public.animal_conditions c where c.animal_id = p_animal_id and c.status = 'active'
  ) then
    raise exception 'Ya tiene antecedentes registrados' using errcode = '55000';
  end if;
  update public.animals set no_conditions_on = p_today where id = p_animal_id;
end;
$$;

comment on function public.declare_no_conditions is
  'Guarda que el tutor dijo que no tiene ninguna, que él sepa, y qué día lo dijo.';

revoke all on function public.save_condition(uuid, uuid, jsonb) from public, anon;
revoke all on function public.void_condition(uuid) from public, anon;
revoke all on function public.declare_no_conditions(uuid, date) from public, anon;
grant execute on function public.save_condition(uuid, uuid, jsonb) to authenticated;
grant execute on function public.void_condition(uuid) to authenticated;
grant execute on function public.declare_no_conditions(uuid, date) to authenticated;
