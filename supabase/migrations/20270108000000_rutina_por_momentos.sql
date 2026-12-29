-- =============================================================================
-- Rutinas varias veces al día (pedido 2026-12-29)
--
-- Un paseo en la mañana y otro en la noche, cada uno con su marca. Solo agrega:
-- dos columnas con valor inicial, y la llave de las marcas suma el momento. No
-- borra datos: cada rutina conserva su hora y cada marca vale por todo su día.
-- La app anterior sigue funcionando mientras se publica la nueva.
-- Permisos y políticas no cambian.
-- =============================================================================

alter table public.routines
  add column at_times time[] not null default '{}',
  add constraint routines_times_valid check (cardinality(at_times) <= 3 and array_position(at_times, null) is null);

update public.routines set at_times = array[at_time] where at_time is not null;

comment on column public.routines.at_times is
  'Las horas a las que toca en el día, hasta tres; vacía, a cualquier hora. `at_time` es la primera.';

alter table public.routine_marks
  -- 'day' es el día completo; los demás, uno de sus momentos.
  add column moment text not null default 'day',
  add constraint routine_marks_moment_valid check (moment in ('day', 'morning', 'afternoon', 'night')),
  drop constraint routine_marks_pkey,
  add primary key (routine_id, day, moment);

comment on table public.routine_marks is
  'Días, y momentos del día, en que se hizo una rutina. La falta de una marca no significa nada.';

create or replace function public.save_routine(p_id uuid, p_animal_ids uuid[], p_input jsonb)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_animal uuid;
  v_kind text;
  v_name text;
  v_schedule public.routine_schedule;
  v_weekdays smallint[];
  v_count smallint;
  v_unit public.routine_unit;
  v_starts date;
  v_times time[];
  v_remind boolean;
begin
  if private.current_party_id() is null then
    raise exception 'Se requiere una sesión válida' using errcode = '42501';
  end if;
  if coalesce(pg_catalog.cardinality(p_animal_ids), 0) not between 1 and 20 then
    raise exception 'Elige para quién es' using errcode = '22023';
  end if;
  if p_id is not null then
    perform private.lock_own_routine(p_id);
  end if;
  -- En orden, para que dos guardados a la vez no se bloqueen entre sí.
  for v_animal in select distinct wanted.id from pg_catalog.unnest(p_animal_ids) as wanted (id) order by 1 loop
    if p_id is not null and exists (
      select 1 from public.routine_animals a where a.routine_id = p_id and a.animal_id = v_animal
    ) then
      -- Ya era de la rutina: puede haberse archivado.
      perform private.lock_own_animal(v_animal);
    else
      perform private.lock_own_active_animal(v_animal);
    end if;
  end loop;

  perform private.check_object(p_input);
  v_kind := private.clean_text(p_input ->> 'kind');
  v_name := private.clean_text(p_input ->> 'name');
  v_schedule := (p_input ->> 'schedule')::public.routine_schedule;
  v_starts := (p_input ->> 'starts_on')::date;
  if v_kind is null or v_schedule is null or v_starts is null then
    raise exception 'Faltan datos de la rutina' using errcode = '22023';
  end if;
  if v_starts > (now() at time zone 'UTC')::date + 1100 then
    raise exception 'La primera fecha está demasiado lejos' using errcode = '22008';
  end if;
  if v_schedule = 'weekdays' then
    select pg_catalog.array_agg(distinct d::smallint) into v_weekdays
    from pg_catalog.unnest(private.json_lines(p_input, 'weekdays')) as d;
    if v_weekdays is null then
      raise exception 'Elige los días' using errcode = '22023';
    end if;
  elsif v_schedule = 'every' then
    v_count := (p_input ->> 'every_count')::smallint;
    v_unit := (p_input ->> 'every_unit')::public.routine_unit;
  end if;
  -- Sus horas, en orden y sin repetir. Quien aún manda una sola (`at_time`) guarda igual que antes.
  select coalesce(pg_catalog.array_agg(distinct pg_catalog.date_trunc('minute', x.t::time)::time), '{}')
    into v_times
  from pg_catalog.unnest(
    case when p_input ? 'at_times' then private.json_lines(p_input, 'at_times') else array[p_input ->> 'at_time'] end
  ) as x (t)
  where x.t is not null;
  v_remind := coalesce((p_input ->> 'remind')::boolean, true);

  if p_id is null then
    insert into public.routines (
      kind, name, schedule, weekdays, every_count, every_unit, starts_on, at_time, at_times, remind, created_by
    )
    values (
      v_kind, v_name, v_schedule, v_weekdays, v_count, v_unit, v_starts, v_times[1], v_times, v_remind,
      private.current_party_id()
    )
    returning id into v_id;
  else
    v_id := p_id;
    update public.routines set
      kind = v_kind, name = v_name, schedule = v_schedule, weekdays = v_weekdays,
      every_count = v_count, every_unit = v_unit, starts_on = v_starts, at_time = v_times[1],
      at_times = v_times, remind = v_remind, updated_at = now()
    where id = p_id;
  end if;

  -- Primero se suman y después se quitan, para que nunca quede vacía.
  insert into public.routine_animals (routine_id, animal_id)
  select distinct v_id, wanted.id from pg_catalog.unnest(p_animal_ids) as wanted (id)
  on conflict do nothing;
  delete from public.routine_animals a where a.routine_id = v_id and a.animal_id <> all (p_animal_ids);
  return v_id;
end;
$$;

-- Suma el momento; sin él, vale por todo el día, como hasta ahora.
drop function public.mark_routine(uuid, date, boolean);

create function public.mark_routine(p_id uuid, p_day date, p_done boolean default true, p_moment text default 'day')
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform private.lock_own_routine(p_id);
  perform private.check_marked_day(p_day);
  if p_done then
    insert into public.routine_marks (routine_id, day, moment, marked_by)
    values (p_id, p_day, p_moment, private.current_party_id())
    on conflict do nothing;
  else
    -- Quitar el día quita también lo que se marcó de sus momentos.
    delete from public.routine_marks
    where routine_id = p_id and day = p_day and (p_moment = 'day' or moment = p_moment);
  end if;
  update public.routines set
    last_done_on = (select max(m.day) from public.routine_marks m where m.routine_id = p_id)
  where id = p_id;
end;
$$;

comment on function public.mark_routine is
  'Marca, o desmarca, que la rutina se hizo ese día o en uno de sus momentos. Vale para todas sus mascotas.';

revoke all on function public.mark_routine(uuid, date, boolean, text) from public, anon, authenticated;
grant execute on function public.mark_routine(uuid, date, boolean, text) to authenticated;
