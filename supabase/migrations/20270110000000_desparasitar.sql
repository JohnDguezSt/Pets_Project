-- =============================================================================
-- Desparasitar: lombrices, pulgas y garrapatas, gusano del corazón
-- (maqueta aprobada el 31 dic 2026)
--
-- No borra ni cambia datos existentes: agrega un tipo de registro y dos tablas,
-- y reemplaza tres funciones para que lo guarden. Un producto puede proteger de
-- varias cosas, y cada una lleva su propia próxima fecha.
--
-- La base no decide ninguna frecuencia: la sugiere la app
-- (src/domain/parasites) y la persona la acepta al guardar.
-- =============================================================================

alter type public.health_record_kind add value if not exists 'parasite';

create table public.health_record_parasites (
  record_id uuid primary key references public.health_records (id) on delete cascade,
  form text not null,
  -- Como dice la caja; opcional.
  product text,
  -- Cuánto protege de pulgas y garrapatas según su caja: clave de la app.
  lasts text,
  constraint health_record_parasites_form_valid check (form in ('tablet', 'pipette', 'collar', 'syrup', 'injection')),
  constraint health_record_parasites_product_valid check (private.is_line(product, 80)),
  constraint health_record_parasites_lasts_valid check (lasts is null or private.are_keys(array[lasts], 1))
);

comment on table public.health_record_parasites is
  'Qué se le dio contra parásitos. Se escribe solo con record_health() y correct_health().';

create table public.health_record_protections (
  record_id uuid not null references public.health_record_parasites (record_id) on delete cascade,
  target text not null,
  next_due_on date,
  next_due_suggested boolean not null default false,
  primary key (record_id, target),
  constraint health_record_protections_target_valid check (target in ('worms', 'fleas_ticks', 'heartworm')),
  constraint health_record_protections_next_floor check (next_due_on is null or next_due_on >= date '1900-01-01'),
  constraint health_record_protections_suggested_has_date check (not next_due_suggested or next_due_on is not null)
);

comment on table public.health_record_protections is
  'Contra qué protege cada registro de desparasitación y cuándo le toca otra vez.';

alter table public.health_record_parasites enable row level security;
alter table public.health_record_protections enable row level security;
revoke all on public.health_record_parasites, public.health_record_protections from public, anon, authenticated;
grant select on public.health_record_parasites, public.health_record_protections to authenticated;

-- Se ven si se ve el registro, como los demás detalles.
create policy health_record_parasites_select on public.health_record_parasites
  for select to authenticated
  using (exists (select 1 from public.health_records r where r.id = record_id));
create policy health_record_protections_select on public.health_record_protections
  for select to authenticated
  using (exists (select 1 from public.health_records r where r.id = record_id));

-- -----------------------------------------------------------------------------
-- Guardar y conservar versiones: iguales a las de 20270103000000, más 'parasite'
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
  v_targets jsonb;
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

    insert into public.health_record_vaccines (record_id, vaccine_name, next_due_on, next_due_suggested, administered_by, components)
    values (
      p_record_id,
      private.clean_text(v_details ->> 'vaccine_name'),
      v_next,
      -- Sin fecha no hay nada sugerido.
      v_next is not null and coalesce((v_details ->> 'next_due_suggested')::boolean, false),
      private.clean_text(v_details ->> 'administered_by'),
      -- Una lista vacía es lo mismo que no saberlo.
      nullif(private.json_lines(v_details, 'components'), '{}')
    )
    on conflict (record_id) do update set
      vaccine_name = excluded.vaccine_name,
      next_due_on = excluded.next_due_on,
      next_due_suggested = excluded.next_due_suggested,
      administered_by = excluded.administered_by,
      components = excluded.components;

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

  elsif p_kind::text = 'parasite' then
    v_targets := coalesce(v_details -> 'targets', '[]'::jsonb);
    if pg_catalog.jsonb_typeof(v_targets) <> 'array' or pg_catalog.jsonb_array_length(v_targets) not between 1 and 5 then
      raise exception 'Indica contra qué protege' using errcode = '22023';
    end if;

    insert into public.health_record_parasites (record_id, form, product, lasts)
    values (
      p_record_id,
      v_details ->> 'form',
      private.clean_text(v_details ->> 'product'),
      private.clean_text(v_details ->> 'lasts')
    )
    on conflict (record_id) do update set
      form = excluded.form,
      product = excluded.product,
      lasts = excluded.lasts;

    -- Al corregir se reescriben; la versión anterior ya guardó las que había.
    delete from public.health_record_protections where record_id = p_record_id;
    insert into public.health_record_protections (record_id, target, next_due_on, next_due_suggested)
    select
      p_record_id,
      item ->> 'target',
      (item ->> 'next_due_on')::date,
      item ->> 'next_due_on' is not null and coalesce((item ->> 'next_due_suggested')::boolean, false)
    from pg_catalog.jsonb_array_elements(v_targets) as t (item);
    if exists (
      select 1 from public.health_record_protections p
      where p.record_id = p_record_id and p.next_due_on <= p_occurred_on
    ) then
      raise exception 'La próxima fecha debe ser posterior al día en que se le dio' using errcode = '22008';
    end if;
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
          'next_due_suggested', v.next_due_suggested,
          'administered_by', v.administered_by,
          'components', v.components
        ) from public.health_record_vaccines v where v.record_id = r.id)
      when 'weight' then (
        select pg_catalog.jsonb_build_object('value', w.value, 'unit', w.unit, 'method', w.method)
        from public.health_record_weights w where w.record_id = r.id)
      when 'visit' then (
        select pg_catalog.to_jsonb(c) - 'record_id'
        from public.health_record_visits c where c.record_id = r.id)
      when 'parasite' then (
        select pg_catalog.to_jsonb(g) - 'record_id' || pg_catalog.jsonb_build_object('targets', (
          select pg_catalog.jsonb_agg(pg_catalog.to_jsonb(p) - 'record_id' order by p.target)
          from public.health_record_protections p where p.record_id = r.id))
        from public.health_record_parasites g where g.record_id = r.id)
      else '{}'::jsonb
    end
  )
  from public.health_records r
  where r.id = p_record_id;
$$;

-- -----------------------------------------------------------------------------
-- Avisos: uno por cada próxima fecha del registro
-- -----------------------------------------------------------------------------
alter table public.reminder_states
  add column target text not null default '',
  drop constraint reminder_states_record_unique,
  add constraint reminder_states_record_unique unique (party_id, record_id, target);

comment on column public.reminder_states.target is
  'Contra qué protegía, si el aviso es de desparasitación; vacío en lo demás.';

-- Las próximas fechas de un registro: la de la vacuna o las de cada protección.
create function private.record_due_dates(p_record_id uuid)
returns table (target text, due_on date)
language sql
stable
set search_path = ''
as $$
  select ''::text, v.next_due_on from public.health_record_vaccines v
  where v.record_id = p_record_id and v.next_due_on is not null
  union all
  select p.target, p.next_due_on from public.health_record_protections p
  where p.record_id = p_record_id and p.next_due_on is not null;
$$;

revoke all on function private.record_due_dates(uuid) from public;

-- Igual que antes, con un dato más (opcional): la app anterior sigue funcionando.
drop function public.set_reminder(text, uuid[], uuid, timestamptz);
create function public.set_reminder(
  p_action text,
  p_dose_ids uuid[] default null,
  p_record_id uuid default null,
  p_until timestamptz default null,
  -- Contra qué protegía, en un aviso de desparasitación; vacío en una vacuna.
  p_targets text[] default null
)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_party uuid := private.current_party_id();
  v_kinds public.bond_kind[] := pg_catalog.enum_range(null::public.bond_kind);
  v_count integer := coalesce(pg_catalog.cardinality(p_dose_ids), 0);
  v_targets text[] := coalesce(nullif(p_targets, '{}'), array['']);
  v_found integer;
begin
  if v_party is null then
    raise exception 'Se requiere una sesión válida' using errcode = '42501';
  end if;
  if p_action is null or p_action not in ('read', 'unread', 'snooze', 'unsnooze', 'archive', 'dismiss', 'restore') then
    raise exception 'Acción no válida' using errcode = '22023';
  end if;
  if (v_count > 0) = (p_record_id is not null) or v_count > 100 then
    raise exception 'Indica las tomas o el registro del aviso' using errcode = '22023';
  end if;
  if p_action = 'snooze'
     and (p_until is null or p_until <= now() or p_until > now() + interval '400 days') then
    raise exception 'Elige hasta cuándo posponer' using errcode = '22008';
  end if;

  if p_record_id is not null then
    if not exists (
      select 1 from public.health_records r
      where r.id = p_record_id and r.status = 'active' and private.has_active_bond(r.animal_id, v_kinds)
    ) then
      raise exception 'No encontramos este aviso' using errcode = '42501';
    end if;
    -- La fecha indicada cambió: lo que se hizo con el aviso anterior ya no cuenta.
    delete from public.reminder_states s
    where s.party_id = v_party and s.record_id = p_record_id
      and not exists (
        select 1 from private.record_due_dates(p_record_id) d
        where d.target = s.target and d.due_on = s.due_on
      );
    insert into public.reminder_states (party_id, record_id, target, due_on)
    select v_party, p_record_id, d.target, d.due_on
    from private.record_due_dates(p_record_id) d
    where d.target = any (v_targets)
    on conflict (party_id, record_id, target) do nothing;
    select count(*) into v_found from public.reminder_states s
    where s.party_id = v_party and s.record_id = p_record_id
      and s.target = any (v_targets);
    if v_found = 0 then
      raise exception 'No encontramos este aviso' using errcode = '42501';
    end if;
  else
    -- Una toma ajena o inexistente da el mismo error: no se revela si existe.
    if exists (
      select 1 from pg_catalog.unnest(p_dose_ids) as wanted (id)
      left join public.treatment_doses d on d.id = wanted.id
      where d.id is null or not private.has_active_bond(d.animal_id, v_kinds)
    ) then
      raise exception 'No encontramos este aviso' using errcode = '42501';
    end if;
    insert into public.reminder_states (party_id, dose_id)
    select distinct v_party, wanted.id from pg_catalog.unnest(p_dose_ids) as wanted (id)
    on conflict (party_id, dose_id) do nothing;
  end if;

  update public.reminder_states set
    read_at = case p_action when 'read' then now() when 'unread' then null else read_at end,
    snoozed_until = case p_action when 'snooze' then p_until when 'unsnooze' then null else snoozed_until end,
    archived_at = case p_action when 'archive' then now() when 'restore' then null else archived_at end,
    dismissed_at = case p_action when 'dismiss' then now() when 'restore' then null else dismissed_at end,
    updated_at = now()
  where party_id = v_party and (
    dose_id = any (p_dose_ids)
    or (record_id = p_record_id and target = any (v_targets))
  );
end;
$$;

comment on function public.set_reminder is
  'Marca como leído, pospone, archiva o quita un aviso de la persona de la sesión. No toca el registro ni el tratamiento.';

revoke all on function public.set_reminder(text, uuid[], uuid, timestamptz, text[]) from public, anon, authenticated;
grant execute on function public.set_reminder(text, uuid[], uuid, timestamptz, text[]) to authenticated;

-- La API vuelve a leer el esquema.
notify pgrst, 'reload schema';
