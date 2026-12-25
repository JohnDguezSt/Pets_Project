-- =============================================================================
-- Avisos de la Agenda y combinación de colores
--
-- Solo aditiva: una tabla, una función y una columna nuevas. No modifica ni
-- borra datos existentes.
--
--   * Marcar como leído, posponer, archivar o quitar un aviso es de cada
--     persona y NUNCA cambia la vacuna, la toma ni el tratamiento.
--   * El aviso de una vacuna vale para la fecha indicada: si esa fecha se
--     corrige, el aviso vuelve a aparecer.
--   * La combinación de colores se guarda en la cuenta.
-- =============================================================================

create table public.reminder_states (
  id uuid primary key default gen_random_uuid(),
  party_id uuid not null references public.parties (id) on delete cascade,
  -- De qué es el aviso: una toma o la próxima fecha de una vacuna.
  dose_id uuid references public.treatment_doses (id) on delete cascade,
  record_id uuid references public.health_records (id) on delete cascade,
  due_on date,
  read_at timestamptz,
  snoozed_until timestamptz,
  archived_at timestamptz,
  dismissed_at timestamptz,
  updated_at timestamptz not null default now(),
  constraint reminder_states_one_target check ((dose_id is null) <> (record_id is null)),
  constraint reminder_states_due_only_vaccines check ((record_id is null) = (due_on is null)),
  constraint reminder_states_dose_unique unique (party_id, dose_id),
  constraint reminder_states_record_unique unique (party_id, record_id)
);

create index reminder_states_dose_idx on public.reminder_states (dose_id);
create index reminder_states_record_idx on public.reminder_states (record_id);

comment on table public.reminder_states is
  'Qué hizo cada persona con sus avisos (leído, pospuesto, archivado, quitado). Se escribe solo con set_reminder().';

alter table public.reminder_states enable row level security;
revoke all on public.reminder_states from public, anon, authenticated;
grant select on public.reminder_states to authenticated;

create policy reminder_states_select_own on public.reminder_states
  for select to authenticated
  using (party_id = (select private.current_party_id()));

create function public.set_reminder(
  p_action text,
  p_dose_ids uuid[] default null,
  p_record_id uuid default null,
  p_until timestamptz default null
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
  v_due date;
begin
  if v_party is null then
    raise exception 'Se requiere una sesión válida' using errcode = '42501';
  end if;
  if p_action is null or p_action not in ('read', 'unread', 'snooze', 'unsnooze', 'archive', 'dismiss', 'restore') then
    raise exception 'Acción no válida' using errcode = '22023';
  end if;
  if (v_count > 0) = (p_record_id is not null) or v_count > 100 then
    raise exception 'Indica las tomas o la vacuna del aviso' using errcode = '22023';
  end if;
  if p_action = 'snooze'
     and (p_until is null or p_until <= now() or p_until > now() + interval '400 days') then
    raise exception 'Elige hasta cuándo posponer' using errcode = '22008';
  end if;

  if p_record_id is not null then
    select v.next_due_on into v_due
    from public.health_records r
    join public.health_record_vaccines v on v.record_id = r.id
    where r.id = p_record_id and r.status = 'active' and private.has_active_bond(r.animal_id, v_kinds);
    if v_due is null then
      raise exception 'No encontramos este aviso' using errcode = '42501';
    end if;
    -- La fecha indicada cambió: lo que se hizo con el aviso anterior ya no cuenta.
    delete from public.reminder_states
    where party_id = v_party and record_id = p_record_id and due_on <> v_due;
    insert into public.reminder_states (party_id, record_id, due_on)
    values (v_party, p_record_id, v_due)
    on conflict (party_id, record_id) do nothing;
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
  where party_id = v_party and (record_id = p_record_id or dose_id = any (p_dose_ids));
end;
$$;

comment on function public.set_reminder is
  'Marca como leído, pospone, archiva o quita un aviso de la persona de la sesión. No toca la vacuna ni el tratamiento.';

revoke all on function public.set_reminder(text, uuid[], uuid, timestamptz) from public, anon, authenticated;
grant execute on function public.set_reminder(text, uuid[], uuid, timestamptz) to authenticated;

-- -----------------------------------------------------------------------------
-- Combinación de colores que elige cada persona
-- -----------------------------------------------------------------------------
alter table public.parties
  add column color_theme text not null default 'laguna',
  add constraint parties_color_theme_valid check (
    color_theme in ('laguna', 'uva', 'mar', 'bosque', 'cereza', 'arena', 'rosa', 'menta')
  );

grant update (color_theme) on public.parties to authenticated;

comment on column public.parties.color_theme is
  'Combinación de colores de la app (menú, contenedores y acento), elegida en Cuenta.';

-- La API vuelve a leer el esquema.
notify pgrst, 'reload schema';
