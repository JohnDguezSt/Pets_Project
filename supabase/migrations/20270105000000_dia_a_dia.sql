-- =============================================================================
-- Hito 7 — Día a día: diario, alimentación y rutinas
-- (propuesta y maqueta aprobadas el 28 dic 2026)
--
-- Solo aditiva: tablas y funciones nuevas y una columna opcional en las fotos.
-- No modifica ni borra datos existentes; las notas de antes siguen en su lugar.
--
--   * Diario: una carita, señales, unas palabras o una foto. No es un diagnóstico
--     ni una calificación. Se corrige o se anula; no se borra.
--   * Alimentación: lo que come ahora, como lo cuenta su tutor. Cambiar de
--     alimento cierra lo anterior con su fecha y lo conserva. La app no sugiere
--     alimento ni cantidades.
--   * Rutinas: una puede ser de varias mascotas y se marca una sola vez. No hay
--     «atrasada» ni rachas: solo se guarda qué días se hizo.
--   * Paseos: quién fue, cuándo y cuánto duró. El reloj corre en el teléfono y el
--     paseo se guarda al terminar; por eso trae su propio identificador y volver a
--     enviarlo no lo duplica. No se guarda ninguna ubicación.
--   * Marcar una comida o una rutina es opcional y se puede deshacer.
--   * Las personas solo leen. Escribir exige ser tutor vigente; en una rutina, de
--     todas sus mascotas.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Tipos y validaciones compartidas
-- -----------------------------------------------------------------------------
create type public.diary_mood as enum ('usual', 'lively', 'low', 'off');
create type public.food_kind as enum ('kibble', 'wet', 'homemade', 'other');
create type public.routine_schedule as enum ('daily', 'weekdays', 'every');
create type public.routine_unit as enum ('day', 'week', 'month');

-- Un día que ya llegó en alguna parte del mundo (UTC+14) y no muy lejano.
create function private.check_marked_day(p_day date)
returns void
language plpgsql
stable
set search_path = ''
as $$
begin
  if p_day is null
     or p_day > (now() at time zone 'Pacific/Kiritimati')::date
     or p_day < (now() at time zone 'UTC')::date - 60 then
    raise exception 'Ese día no se puede marcar' using errcode = '22008';
  end if;
end;
$$;

-- Bloquea al animal y exige que siga activo: despedido o archivado no recibe nada nuevo.
create function private.lock_own_active_animal(p_animal_id uuid)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v public.animals := private.lock_own_animal(p_animal_id);
begin
  if v.status <> 'active' then
    raise exception 'Este animal ya no está activo' using errcode = '55000';
  end if;
end;
$$;

-- Los datos llegan en un objeto JSON.
create function private.check_object(p_input jsonb)
returns void
language plpgsql
immutable
set search_path = ''
as $$
begin
  if p_input is null or pg_catalog.jsonb_typeof(p_input) <> 'object' then
    raise exception 'Los datos deben ser un objeto' using errcode = '22023';
  end if;
end;
$$;

revoke all on function private.check_marked_day(date) from public;
revoke all on function private.lock_own_active_animal(uuid) from public;
revoke all on function private.check_object(jsonb) from public;

-- -----------------------------------------------------------------------------
-- 2. Diario
-- -----------------------------------------------------------------------------
-- Una foto del diario no entra a la galería ni a la foto principal.
alter table public.animal_photos add column diary_only boolean not null default false;

comment on column public.animal_photos.diary_only is
  'La foto se tomó para el diario: no se muestra en la galería.';

alter table public.animal_photos
  add constraint animal_photos_diary_plain check (not diary_only or milestone is null);

-- Igual que antes, salvo que al borrar la foto principal nunca la sustituye una del diario.
create or replace function public.delete_animal_photo(p_animal_id uuid, p_photo_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_main text;
begin
  if not private.has_active_bond(p_animal_id, array['tutor']::public.bond_kind[]) then
    raise exception 'Solo su tutor puede borrar fotos' using errcode = '42501';
  end if;

  select a.photo_path into v_main from public.animals a where a.id = p_animal_id for update;

  delete from public.animal_photos f where f.id = p_photo_id and f.animal_id = p_animal_id;
  if not found then
    raise exception 'La foto no existe' using errcode = 'P0002';
  end if;

  if v_main = p_animal_id::text || '/' || p_photo_id::text then
    update public.animals a
    set photo_path = (
      select f.animal_id::text || '/' || f.id::text
      from public.animal_photos f
      where f.animal_id = p_animal_id and not f.diary_only
      order by f.created_at desc, f.id
      limit 1
    )
    where a.id = p_animal_id;
  end if;
end;
$$;

create table public.diary_entries (
  id uuid primary key default gen_random_uuid(),
  animal_id uuid not null references public.animals (id) on delete cascade,
  occurred_at timestamptz not null,
  mood public.diary_mood,
  -- Claves de la app (are_keys), no texto libre: la lista crece sin tocar la base.
  signs text[] not null default '{}',
  note text,
  photo_id uuid references public.animal_photos (id) on delete set null,
  status public.record_status not null default 'active',
  created_by uuid not null references public.parties (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint diary_entries_signs_valid check (private.are_keys(signs, 12)),
  constraint diary_entries_note_valid check (
    note is null
    or (note = btrim(note) and char_length(note) between 1 and 2000
        and note !~ '[\x01-\x08\x0b\x0c\x0e-\x1f\x7f]')
  ),
  constraint diary_entries_date_floor check (occurred_at >= timestamptz '1900-01-01 00:00+00')
);

create index diary_entries_animal_idx on public.diary_entries (animal_id, occurred_at desc);
create index diary_entries_photo_idx on public.diary_entries (photo_id) where photo_id is not null;
create index diary_entries_created_by_idx on public.diary_entries (created_by);

comment on table public.diary_entries is
  'Diario de un animal: cómo estuvo, según su tutor. No es un diagnóstico. Se escribe solo con save_diary_entry() y void_diary_entry().';

-- p_id nulo = nueva. La foto ya está subida; aquí se registra.
create function public.save_diary_entry(p_animal_id uuid, p_id uuid, p_input jsonb)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_party uuid := private.current_party_id();
  v_at timestamptz;
  v_mood public.diary_mood;
  v_signs text[];
  v_note text;
  v_photo uuid;
  v_photo_animal uuid;
begin
  if p_id is null then
    perform private.lock_own_active_animal(p_animal_id);
  else
    perform private.lock_own_animal(p_animal_id);
  end if;
  perform private.check_object(p_input);

  v_at := coalesce((p_input ->> 'occurred_at')::timestamptz, now());
  if v_at > now() + interval '5 minutes' then
    raise exception 'La fecha no puede estar en el futuro' using errcode = '22008';
  end if;
  v_mood := (p_input ->> 'mood')::public.diary_mood;
  v_signs := private.json_lines(p_input, 'signs');
  v_note := private.clean_text(p_input ->> 'note');
  v_photo := (p_input ->> 'photo_id')::uuid;
  if v_mood is null and v_note is null and v_photo is null and pg_catalog.cardinality(v_signs) = 0 then
    raise exception 'Cuenta algo de cómo está' using errcode = '22023';
  end if;

  if v_photo is not null then
    insert into public.animal_photos (id, animal_id, taken_on, diary_only, created_by)
    values (v_photo, p_animal_id, (v_at at time zone 'UTC')::date, true, v_party)
    on conflict (id) do nothing;
    select f.animal_id into v_photo_animal from public.animal_photos f where f.id = v_photo;
    if v_photo_animal <> p_animal_id then
      raise exception 'No encontramos esta foto' using errcode = '42501';
    end if;
  end if;

  if p_id is null then
    insert into public.diary_entries (animal_id, occurred_at, mood, signs, note, photo_id, created_by)
    values (p_animal_id, v_at, v_mood, v_signs, v_note, v_photo, v_party)
    returning id into v_id;
  else
    update public.diary_entries set
      occurred_at = coalesce((p_input ->> 'occurred_at')::timestamptz, occurred_at),
      mood = v_mood, signs = v_signs, note = v_note, photo_id = v_photo, updated_at = now()
    where id = p_id and animal_id = p_animal_id and status = 'active'
    returning id into v_id;
    if v_id is null then
      raise exception 'No encontramos esta entrada del diario' using errcode = '42501';
    end if;
  end if;
  return v_id;
end;
$$;

comment on function public.save_diary_entry is
  'Agrega o corrige una entrada del diario del animal; exige vínculo de tutor vigente.';

create function public.void_diary_entry(p_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_animal uuid;
begin
  select e.animal_id into v_animal from public.diary_entries e where e.id = p_id and e.status = 'active';
  if v_animal is null or not private.has_active_bond(v_animal, array['tutor']::public.bond_kind[]) then
    raise exception 'No encontramos esta entrada del diario' using errcode = '42501';
  end if;
  update public.diary_entries set status = 'voided', updated_at = now() where id = p_id;
end;
$$;

comment on function public.void_diary_entry is
  'Quita una entrada del diario: deja de verse, pero no se borra.';

-- -----------------------------------------------------------------------------
-- 3. Alimentación
-- -----------------------------------------------------------------------------
create table public.feeding_plans (
  id uuid primary key default gen_random_uuid(),
  animal_id uuid not null references public.animals (id) on delete cascade,
  kind public.food_kind not null,
  food text not null,
  -- La porción, como la mide la persona. La app no la sugiere ni la interpreta.
  portion text,
  -- Horas locales de quien la ve.
  times time[] not null default '{}',
  by_vet boolean not null default false,
  -- Lo que prefiere que no coma. Las alergias viven en animal_conditions.
  avoid text[] not null default '{}',
  remind boolean not null default false,
  -- Nulo: no se sabe desde cuándo.
  started_on date,
  -- Nulo: es lo que come ahora.
  ended_on date,
  -- Por qué se cambió a este alimento.
  change_reason text,
  status public.record_status not null default 'active',
  created_by uuid not null references public.parties (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint feeding_plans_food_valid check (private.is_line(food, 120)),
  constraint feeding_plans_portion_valid check (private.is_line(portion, 80)),
  constraint feeding_plans_times_valid check (
    cardinality(times) <= 8 and array_position(times, null) is null
  ),
  constraint feeding_plans_avoid_valid check (private.are_lines(avoid, 20, 60)),
  constraint feeding_plans_remind_valid check (not remind or cardinality(times) > 0),
  constraint feeding_plans_reason_valid check (private.is_line(change_reason, 200)),
  constraint feeding_plans_start_floor check (started_on >= date '1900-01-01'),
  constraint feeding_plans_period_valid check (ended_on >= started_on)
);

create unique index feeding_plans_current_idx on public.feeding_plans (animal_id)
  where ended_on is null and status = 'active';
create index feeding_plans_animal_idx on public.feeding_plans (animal_id, ended_on desc);
create index feeding_plans_created_by_idx on public.feeding_plans (created_by);

comment on table public.feeding_plans is
  'Qué come un animal, según su tutor. Uno vigente por animal; los anteriores se conservan con sus fechas. Se escribe solo con save_feeding(), change_feeding() y void_feeding().';

-- Comidas marcadas como dadas. Opcional: la falta de una marca no significa nada.
create table public.feeding_marks (
  plan_id uuid not null references public.feeding_plans (id) on delete cascade,
  day date not null,
  at_time time not null,
  marked_by uuid not null references public.parties (id),
  marked_at timestamptz not null default now(),
  primary key (plan_id, day, at_time)
);

create index feeding_marks_marked_by_idx on public.feeding_marks (marked_by);

comment on table public.feeding_marks is
  'Comidas que alguien marcó como dadas. Se escribe solo con mark_meals().';

-- Datos comunes de un plan, sin guardar.
create function private.feeding_from_input(p_input jsonb)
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

revoke all on function private.feeding_from_input(jsonb) from public;

-- Guarda lo que come ahora: lo crea la primera vez y después lo corrige.
create function public.save_feeding(p_animal_id uuid, p_input jsonb)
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
    kind = v.kind, food = v.food, portion = v.portion, times = v.times, by_vet = v.by_vet,
    avoid = v.avoid, remind = v.remind, updated_at = now(),
    -- Desde cuándo y por qué solo cambian si vienen en los datos.
    started_on = case when p_input ? 'started_on' then v.started_on else started_on end,
    change_reason = case when p_input ? 'change_reason' then v.change_reason else change_reason end
  where animal_id = p_animal_id and ended_on is null and status = 'active'
  returning id into v_id;

  if v_id is null then
    insert into public.feeding_plans (
      animal_id, kind, food, portion, times, by_vet, avoid, remind, started_on, change_reason, created_by
    )
    values (
      p_animal_id, v.kind, v.food, v.portion, v.times, v.by_vet, v.avoid, v.remind, v.started_on,
      v.change_reason, private.current_party_id()
    )
    returning id into v_id;
  end if;
  return v_id;
end;
$$;

comment on function public.save_feeding is
  'Guarda o corrige lo que come ahora el animal; exige vínculo de tutor vigente.';

-- Cambia de alimento: cierra lo anterior ese día y empieza lo nuevo.
create function public.change_feeding(p_animal_id uuid, p_input jsonb)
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
    animal_id, kind, food, portion, times, by_vet, avoid, remind, started_on, change_reason, created_by
  )
  values (
    p_animal_id, v.kind, v.food, v.portion, v.times, v.by_vet, v.avoid, v.remind, v.started_on,
    v.change_reason, private.current_party_id()
  )
  returning id into v_id;
  return v_id;
end;
$$;

comment on function public.change_feeding is
  'Cambia de alimento: conserva el anterior con su fecha de fin y empieza el nuevo.';

create function public.void_feeding(p_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_animal uuid;
begin
  select f.animal_id into v_animal from public.feeding_plans f where f.id = p_id and f.status = 'active';
  if v_animal is null or not private.has_active_bond(v_animal, array['tutor']::public.bond_kind[]) then
    raise exception 'No encontramos este alimento' using errcode = '42501';
  end if;
  update public.feeding_plans set status = 'voided', updated_at = now() where id = p_id;
end;
$$;

comment on function public.void_feeding is
  'Quita un alimento, actual o anterior: deja de verse, pero no se borra.';

-- Marca (o desmarca) una comida; varias mascotas pueden comer a la misma hora.
create function public.mark_meals(p_plan_ids uuid[], p_day date, p_time time, p_done boolean default true)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform private.check_marked_day(p_day);
  if coalesce(pg_catalog.cardinality(p_plan_ids), 0) not between 1 and 50 then
    raise exception 'Indica qué comida' using errcode = '22023';
  end if;
  -- Una comida ajena o inexistente da el mismo error: no se revela si existe.
  if exists (
    select 1 from pg_catalog.unnest(p_plan_ids) as wanted (id)
    left join public.feeding_plans f on f.id = wanted.id
    where f.id is null or f.status <> 'active' or not private.has_active_bond(f.animal_id, array['tutor']::public.bond_kind[])
  ) then
    raise exception 'No encontramos esta comida' using errcode = '42501';
  end if;

  if not p_done then
    delete from public.feeding_marks
    where plan_id = any (p_plan_ids) and day = p_day and at_time = p_time;
    return;
  end if;
  if exists (
    select 1 from public.feeding_plans f
    where f.id = any (p_plan_ids) and (f.ended_on is not null or not p_time = any (f.times))
  ) then
    raise exception 'Esa hora ya no es de sus comidas' using errcode = '55000';
  end if;
  insert into public.feeding_marks (plan_id, day, at_time, marked_by)
  select distinct wanted.id, p_day, p_time, private.current_party_id()
  from pg_catalog.unnest(p_plan_ids) as wanted (id)
  on conflict do nothing;
end;
$$;

comment on function public.mark_meals is
  'Marca como dada, o desmarca, la comida de una hora para una o varias mascotas propias.';

-- -----------------------------------------------------------------------------
-- 4. Rutinas
-- -----------------------------------------------------------------------------
create table public.routines (
  id uuid primary key default gen_random_uuid(),
  -- Clave del dibujo (walk, bath, nails…). 'other' lleva nombre.
  kind text not null,
  name text,
  schedule public.routine_schedule not null,
  -- Solo 'weekdays': días ISO (1 = lunes … 7 = domingo).
  weekdays smallint[],
  -- Solo 'every': cada N días, semanas o meses.
  every_count smallint,
  every_unit public.routine_unit,
  -- Día de la primera.
  starts_on date not null,
  at_time time,
  remind boolean not null default true,
  -- Último día que se hizo: de aquí se cuenta la siguiente. Lo mantiene mark_routine().
  last_done_on date,
  status public.record_status not null default 'active',
  created_by uuid not null references public.parties (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint routines_kind_valid check (private.are_keys(array[kind], 1)),
  constraint routines_name_valid check (private.is_line(name, 60)),
  constraint routines_other_named check (kind <> 'other' or name is not null),
  constraint routines_weekdays_valid check (
    (schedule = 'weekdays') = (weekdays is not null)
    and (weekdays is null
         or (cardinality(weekdays) between 1 and 7 and array_position(weekdays, null) is null
             and weekdays <@ array[1, 2, 3, 4, 5, 6, 7]::smallint[]))
  ),
  constraint routines_every_valid check (
    (schedule = 'every') = (every_count is not null and every_unit is not null)
    and (every_count is null) = (every_unit is null)
    and every_count between 1 and 365
  ),
  constraint routines_start_floor check (starts_on >= date '2000-01-01')
);

create index routines_created_by_idx on public.routines (created_by);

comment on table public.routines is
  'Rutinas de cuidado de una o varias mascotas. Se escriben solo con save_routine(), mark_routine() y void_routine().';

create table public.routine_animals (
  routine_id uuid not null references public.routines (id) on delete cascade,
  animal_id uuid not null references public.animals (id) on delete cascade,
  primary key (routine_id, animal_id)
);

create index routine_animals_animal_idx on public.routine_animals (animal_id);

comment on table public.routine_animals is
  'Mascotas de una rutina. Cada quien ve solo aquellas con las que tiene vínculo.';

create table public.routine_marks (
  routine_id uuid not null references public.routines (id) on delete cascade,
  day date not null,
  marked_by uuid not null references public.parties (id),
  marked_at timestamptz not null default now(),
  primary key (routine_id, day)
);

create index routine_marks_marked_by_idx on public.routine_marks (marked_by);

comment on table public.routine_marks is
  'Días en que se hizo una rutina. La falta de una marca no significa nada.';

-- Una rutina se va con la última de sus mascotas.
create function private.drop_empty_routine()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.routines r
  where r.id = old.routine_id
    and not exists (select 1 from public.routine_animals a where a.routine_id = r.id);
  return null;
end;
$$;

revoke all on function private.drop_empty_routine() from public;

create constraint trigger routine_animals_drop_empty
  after delete on public.routine_animals
  deferrable initially immediate
  for each row execute function private.drop_empty_routine();

-- Bloquea la rutina y exige ser tutor de todas sus mascotas.
create function private.lock_own_routine(p_id uuid)
returns public.routines
language plpgsql
set search_path = ''
as $$
declare
  v public.routines;
begin
  select * into v from public.routines r where r.id = p_id for update;
  if v.id is null or v.status <> 'active' or exists (
    select 1 from public.routine_animals a
    where a.routine_id = p_id
      and not private.has_active_bond(a.animal_id, array['tutor']::public.bond_kind[])
  ) then
    raise exception 'No encontramos esta rutina' using errcode = '42501';
  end if;
  return v;
end;
$$;

revoke all on function private.lock_own_routine(uuid) from public;

-- p_id nulo = nueva. p_animal_ids son todas las mascotas de la rutina.
create function public.save_routine(p_id uuid, p_animal_ids uuid[], p_input jsonb)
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
  v_time time;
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
  v_time := pg_catalog.date_trunc('minute', (p_input ->> 'at_time')::time)::time;
  v_remind := coalesce((p_input ->> 'remind')::boolean, true);

  if p_id is null then
    insert into public.routines (
      kind, name, schedule, weekdays, every_count, every_unit, starts_on, at_time, remind, created_by
    )
    values (
      v_kind, v_name, v_schedule, v_weekdays, v_count, v_unit, v_starts, v_time, v_remind,
      private.current_party_id()
    )
    returning id into v_id;
  else
    v_id := p_id;
    update public.routines set
      kind = v_kind, name = v_name, schedule = v_schedule, weekdays = v_weekdays,
      every_count = v_count, every_unit = v_unit, starts_on = v_starts, at_time = v_time,
      remind = v_remind, updated_at = now()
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

comment on function public.save_routine is
  'Agrega o corrige una rutina de una o varias mascotas; exige ser tutor vigente de todas.';

create function public.mark_routine(p_id uuid, p_day date, p_done boolean default true)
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
    insert into public.routine_marks (routine_id, day, marked_by)
    values (p_id, p_day, private.current_party_id())
    on conflict do nothing;
  else
    delete from public.routine_marks where routine_id = p_id and day = p_day;
  end if;
  update public.routines set
    last_done_on = (select max(m.day) from public.routine_marks m where m.routine_id = p_id)
  where id = p_id;
end;
$$;

comment on function public.mark_routine is
  'Marca, o desmarca, que la rutina se hizo ese día. Vale para todas sus mascotas.';

create function public.void_routine(p_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform private.lock_own_routine(p_id);
  update public.routines set status = 'voided', updated_at = now() where id = p_id;
end;
$$;

comment on function public.void_routine is
  'Quita una rutina: deja de verse, pero no se borra.';

-- -----------------------------------------------------------------------------
-- 5. Paseos
-- -----------------------------------------------------------------------------
create table public.walks (
  -- Lo pone el teléfono, para poder reintentar sin duplicar.
  id uuid primary key,
  started_at timestamptz not null,
  -- Tiempo caminado, sin contar las pausas.
  duration_seconds integer not null,
  -- Nulo: solo se midió el tiempo.
  distance_meters integer,
  status public.record_status not null default 'active',
  -- Quien paseó.
  created_by uuid not null references public.parties (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint walks_start_floor check (started_at >= timestamptz '2000-01-01 00:00+00'),
  constraint walks_duration_valid check (duration_seconds between 1 and 86400),
  constraint walks_distance_valid check (distance_meters between 0 and 200000)
);

create index walks_created_by_idx on public.walks (created_by, started_at desc);

comment on table public.walks is
  'Paseos de una o varias mascotas, sin ubicación. Se escriben solo con save_walk() y void_walk().';

create table public.walk_animals (
  walk_id uuid not null references public.walks (id) on delete cascade,
  animal_id uuid not null references public.animals (id) on delete cascade,
  primary key (walk_id, animal_id)
);

create index walk_animals_animal_idx on public.walk_animals (animal_id);

comment on table public.walk_animals is
  'Mascotas de un paseo. Cada quien ve solo aquellas con las que tiene vínculo.';

-- Un paseo se va con la última de sus mascotas.
create function private.drop_empty_walk()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.walks w
  where w.id = old.walk_id
    and not exists (select 1 from public.walk_animals a where a.walk_id = w.id);
  return null;
end;
$$;

revoke all on function private.drop_empty_walk() from public;

create constraint trigger walk_animals_drop_empty
  after delete on public.walk_animals
  deferrable initially immediate
  for each row execute function private.drop_empty_walk();

-- Bloquea el paseo y exige ser quien paseó y seguir siendo tutor de todas.
create function private.lock_own_walk(p_id uuid)
returns void
language plpgsql
set search_path = ''
as $$
begin
  perform 1 from public.walks w
  where w.id = p_id and w.status = 'active' and w.created_by = private.current_party_id()
  for update;
  if not found or exists (
    select 1 from public.walk_animals a
    where a.walk_id = p_id
      and not private.has_active_bond(a.animal_id, array['tutor']::public.bond_kind[])
  ) then
    raise exception 'No encontramos este paseo' using errcode = '42501';
  end if;
end;
$$;

revoke all on function private.lock_own_walk(uuid) from public;

-- Guarda un paseo terminado, o corrige uno propio con el mismo identificador.
create function public.save_walk(p_id uuid, p_animal_ids uuid[], p_input jsonb)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_new boolean := not exists (select 1 from public.walks w where w.id = p_id);
  v_animal uuid;
  v_started timestamptz;
  v_seconds integer;
  v_meters integer;
begin
  if private.current_party_id() is null then
    raise exception 'Se requiere una sesión válida' using errcode = '42501';
  end if;
  if p_id is null or coalesce(pg_catalog.cardinality(p_animal_ids), 0) not between 1 and 20 then
    raise exception 'Elige quién paseó' using errcode = '22023';
  end if;
  if not v_new then
    perform private.lock_own_walk(p_id);
  end if;
  for v_animal in select distinct wanted.id from pg_catalog.unnest(p_animal_ids) as wanted (id) order by 1 loop
    if v_new or not exists (
      select 1 from public.walk_animals a where a.walk_id = p_id and a.animal_id = v_animal
    ) then
      perform private.lock_own_active_animal(v_animal);
    end if;
  end loop;

  perform private.check_object(p_input);
  v_started := (p_input ->> 'started_at')::timestamptz;
  v_seconds := (p_input ->> 'duration_seconds')::integer;
  v_meters := (p_input ->> 'distance_meters')::integer;
  if v_started is null or v_seconds is null then
    raise exception 'Faltan datos del paseo' using errcode = '22023';
  end if;
  if v_started + pg_catalog.make_interval(secs => v_seconds) > now() + interval '5 minutes' then
    raise exception 'El paseo no puede terminar en el futuro' using errcode = '22008';
  end if;

  if v_new then
    insert into public.walks (id, started_at, duration_seconds, distance_meters, created_by)
    values (p_id, v_started, v_seconds, v_meters, private.current_party_id());
  else
    update public.walks set
      started_at = v_started, duration_seconds = v_seconds, distance_meters = v_meters, updated_at = now()
    where id = p_id;
  end if;
  insert into public.walk_animals (walk_id, animal_id)
  select distinct p_id, wanted.id from pg_catalog.unnest(p_animal_ids) as wanted (id)
  on conflict do nothing;
  delete from public.walk_animals a where a.walk_id = p_id and a.animal_id <> all (p_animal_ids);
end;
$$;

comment on function public.save_walk is
  'Guarda un paseo terminado de una o varias mascotas propias, o corrige el suyo.';

create function public.void_walk(p_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform private.lock_own_walk(p_id);
  update public.walks set status = 'voided', updated_at = now() where id = p_id;
end;
$$;

comment on function public.void_walk is
  'Quita un paseo: deja de verse, pero no se borra.';

-- -----------------------------------------------------------------------------
-- 6. Lectura: privilegios de tabla y RLS. Nadie escribe directamente.
-- -----------------------------------------------------------------------------
revoke all on public.diary_entries, public.feeding_plans, public.feeding_marks,
  public.routines, public.routine_animals, public.routine_marks,
  public.walks, public.walk_animals
  from public, anon, authenticated;

alter table public.diary_entries enable row level security;
alter table public.feeding_plans enable row level security;
alter table public.feeding_marks enable row level security;
alter table public.routines enable row level security;
alter table public.routine_animals enable row level security;
alter table public.routine_marks enable row level security;
alter table public.walks enable row level security;
alter table public.walk_animals enable row level security;

grant select on public.diary_entries, public.feeding_plans, public.feeding_marks,
  public.routines, public.routine_animals, public.routine_marks,
  public.walks, public.walk_animals
  to authenticated;

create policy diary_entries_select_bonded on public.diary_entries
  for select to authenticated
  using (private.has_active_bond(animal_id));

create policy feeding_plans_select_bonded on public.feeding_plans
  for select to authenticated
  using (private.has_active_bond(animal_id));

-- Lo marcado se ve si se ve el plan o la rutina (la subconsulta aplica su política).
create policy feeding_marks_select on public.feeding_marks
  for select to authenticated
  using (exists (select 1 from public.feeding_plans f where f.id = feeding_marks.plan_id));

create policy routine_animals_select_bonded on public.routine_animals
  for select to authenticated
  using (private.has_active_bond(animal_id));

create policy routines_select on public.routines
  for select to authenticated
  using (exists (select 1 from public.routine_animals a where a.routine_id = routines.id));

create policy routine_marks_select on public.routine_marks
  for select to authenticated
  using (exists (select 1 from public.routine_animals a where a.routine_id = routine_marks.routine_id));

create policy walk_animals_select_bonded on public.walk_animals
  for select to authenticated
  using (private.has_active_bond(animal_id));

create policy walks_select on public.walks
  for select to authenticated
  using (exists (select 1 from public.walk_animals a where a.walk_id = walks.id));

revoke all on function public.save_walk(uuid, uuid[], jsonb) from public, anon, authenticated;
revoke all on function public.void_walk(uuid) from public, anon, authenticated;
grant execute on function public.save_walk(uuid, uuid[], jsonb) to authenticated;
grant execute on function public.void_walk(uuid) to authenticated;
revoke all on function public.save_diary_entry(uuid, uuid, jsonb) from public, anon, authenticated;
revoke all on function public.void_diary_entry(uuid) from public, anon, authenticated;
revoke all on function public.save_feeding(uuid, jsonb) from public, anon, authenticated;
revoke all on function public.change_feeding(uuid, jsonb) from public, anon, authenticated;
revoke all on function public.void_feeding(uuid) from public, anon, authenticated;
revoke all on function public.mark_meals(uuid[], date, time, boolean) from public, anon, authenticated;
revoke all on function public.save_routine(uuid, uuid[], jsonb) from public, anon, authenticated;
revoke all on function public.mark_routine(uuid, date, boolean) from public, anon, authenticated;
revoke all on function public.void_routine(uuid) from public, anon, authenticated;
grant execute on function public.save_diary_entry(uuid, uuid, jsonb) to authenticated;
grant execute on function public.void_diary_entry(uuid) to authenticated;
grant execute on function public.save_feeding(uuid, jsonb) to authenticated;
grant execute on function public.change_feeding(uuid, jsonb) to authenticated;
grant execute on function public.void_feeding(uuid) to authenticated;
grant execute on function public.mark_meals(uuid[], date, time, boolean) to authenticated;
grant execute on function public.save_routine(uuid, uuid[], jsonb) to authenticated;
grant execute on function public.mark_routine(uuid, date, boolean) to authenticated;
grant execute on function public.void_routine(uuid) to authenticated;

-- La API vuelve a leer el esquema.
notify pgrst, 'reload schema';
