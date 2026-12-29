-- =============================================================================
-- Plato combinado y BARF (pedido 2026-12-29)
--
-- Solo agrega: un tipo de alimento (`raw`) y una columna con valor inicial. No
-- cambia ni borra datos. Vuelve a crear las tres funciones que guardan lo que
-- come, para que acepten `mixed_with`; quien no lo mande guarda igual que antes.
-- Permisos y políticas no cambian.
-- =============================================================================

alter type public.food_kind add value if not exists 'raw' before 'other';

alter table public.feeding_plans
  -- `kind` es el primero que se eligió; aquí va lo demás: croquetas con sobre.
  add column mixed_with public.food_kind[] not null default '{}',
  add constraint feeding_plans_mixed_valid check (
    cardinality(mixed_with) <= 4 and array_position(mixed_with, null) is null and kind <> all (mixed_with)
  );

comment on column public.feeding_plans.mixed_with is
  'Los demás tipos de alimento que lleva el mismo plato, además de `kind`.';

create or replace function private.feeding_from_input(p_input jsonb)
returns public.feeding_plans
language plpgsql
stable
set search_path = ''
as $$
declare
  v public.feeding_plans;
begin
  perform private.check_object(p_input);
  v.kind := (p_input ->> 'kind')::public.food_kind;
  v.food := private.clean_text(p_input ->> 'food');
  if v.kind is null or v.food is null then
    raise exception 'Escribe qué come' using errcode = '22023';
  end if;
  -- Lo demás que lleva el plato, sin repetir y en el orden en que se eligió.
  select coalesce(pg_catalog.array_agg(m.kind order by m.first), '{}') into v.mixed_with
  from (
    select k::public.food_kind as kind, min(n) as first
    from pg_catalog.unnest(private.json_lines(p_input, 'mixed_with')) with ordinality as x (k, n)
    group by 1
  ) m
  where m.kind <> v.kind;
  v.portion := private.clean_text(p_input ->> 'portion');
  select coalesce(pg_catalog.array_agg(distinct pg_catalog.date_trunc('minute', t::time)::time), '{}')
    into v.times
  from pg_catalog.unnest(private.json_lines(p_input, 'times')) as t;
  v.by_vet := coalesce((p_input ->> 'by_vet')::boolean, false);
  v.avoid := private.json_lines(p_input, 'avoid');
  v.remind := coalesce((p_input ->> 'remind')::boolean, false);
  v.started_on := (p_input ->> 'started_on')::date;
  if v.started_on > (now() at time zone 'Pacific/Kiritimati')::date then
    raise exception 'La fecha no puede estar en el futuro' using errcode = '22008';
  end if;
  v.change_reason := private.clean_text(p_input ->> 'change_reason');
  return v;
end;
$$;

create or replace function public.save_feeding(p_animal_id uuid, p_input jsonb)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v public.feeding_plans;
  v_id uuid;
begin
  perform private.lock_own_active_animal(p_animal_id);
  v := private.feeding_from_input(p_input);

  update public.feeding_plans set
    kind = v.kind, mixed_with = v.mixed_with, food = v.food, portion = v.portion, times = v.times, by_vet = v.by_vet,
    avoid = v.avoid, remind = v.remind, updated_at = now(),
    -- Desde cuándo y por qué solo cambian si vienen en los datos.
    started_on = case when p_input ? 'started_on' then v.started_on else started_on end,
    change_reason = case when p_input ? 'change_reason' then v.change_reason else change_reason end
  where animal_id = p_animal_id and ended_on is null and status = 'active'
  returning id into v_id;

  if v_id is null then
    insert into public.feeding_plans (
      animal_id, kind, mixed_with, food, portion, times, by_vet, avoid, remind, started_on, change_reason, created_by
    )
    values (
      p_animal_id, v.kind, v.mixed_with, v.food, v.portion, v.times, v.by_vet, v.avoid, v.remind, v.started_on,
      v.change_reason, private.current_party_id()
    )
    returning id into v_id;
  end if;
  return v_id;
end;
$$;

create or replace function public.change_feeding(p_animal_id uuid, p_input jsonb)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v public.feeding_plans;
  v_current public.feeding_plans;
  v_id uuid;
begin
  perform private.lock_own_active_animal(p_animal_id);
  v := private.feeding_from_input(p_input);
  if v.started_on is null then
    raise exception 'Indica desde cuándo' using errcode = '22023';
  end if;

  select * into v_current from public.feeding_plans
  where animal_id = p_animal_id and ended_on is null and status = 'active' for update;
  if v_current.id is null then
    raise exception 'Todavía no hay un alimento que cambiar' using errcode = '55000';
  end if;
  -- Tampoco antes de que terminara el alimento anterior a este.
  if v.started_on < greatest(
    v_current.started_on,
    (select max(f.ended_on) from public.feeding_plans f
     where f.animal_id = p_animal_id and f.status = 'active')
  ) then
    raise exception 'El cambio no puede ser antes de empezar el alimento actual' using errcode = '22008';
  end if;

  update public.feeding_plans set ended_on = v.started_on, updated_at = now() where id = v_current.id;
  insert into public.feeding_plans (
    animal_id, kind, mixed_with, food, portion, times, by_vet, avoid, remind, started_on, change_reason, created_by
  )
  values (
    p_animal_id, v.kind, v.mixed_with, v.food, v.portion, v.times, v.by_vet, v.avoid, v.remind, v.started_on,
    v.change_reason, private.current_party_id()
  )
  returning id into v_id;
  return v_id;
end;
$$;
