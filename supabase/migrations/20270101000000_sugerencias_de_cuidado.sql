-- =============================================================================
-- Vacunas y revisiones para preguntar al veterinario
-- (maqueta aprobada el 26 dic 2026)
--
-- Solo aditiva: dos tablas y dos funciones nuevas. No modifica ni borra datos
-- existentes.
--
--   * Qué se sugiere NO vive aquí: lo calcula la app con sus listas. Aquí solo se
--     guarda lo que la persona contó (cómo vive su mascota) y lo que respondió a
--     cada sugerencia.
--   * Las claves las define la app; la base solo cuida su forma. Así las listas
--     cambian sin otra migración.
--   * Solo lo ve y lo cambia el tutor o tutora de un animal activo.
-- =============================================================================

create type public.care_answer as enum ('ask', 'done', 'declined');

-- Clave corta de la app: «boarding», «vaccine_rabies».
create function private.are_keys(p_keys text[], p_count integer)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select pg_catalog.cardinality(p_keys) <= p_count
    and coalesce(pg_catalog.array_ndims(p_keys), 1) = 1
    and not exists (
      select 1 from pg_catalog.unnest(p_keys) as k (key)
      where k.key is null or k.key !~ '^[a-z][a-z0-9_]{0,39}$'
    );
$$;

revoke all on function private.are_keys(text[], integer) from public;

create table public.animal_care_profiles (
  animal_id uuid primary key references public.animals (id) on delete cascade,
  -- Vacío: todavía no responde.
  traits text[] not null default '{}',
  size text,
  updated_at timestamptz not null default now(),
  constraint animal_care_profiles_traits_valid check (private.are_keys(traits, 30)),
  constraint animal_care_profiles_size_valid check (size in ('small', 'medium', 'large'))
);

comment on table public.animal_care_profiles is
  'Cómo vive un animal, contado por su tutor: sirve para sugerir qué preguntar al veterinario.';

create table public.animal_care_answers (
  animal_id uuid not null references public.animals (id) on delete cascade,
  item text not null,
  answer public.care_answer not null,
  answered_at timestamptz not null default now(),
  primary key (animal_id, item),
  constraint animal_care_answers_item_valid check (private.are_keys(array[item], 1))
);

comment on table public.animal_care_answers is
  'Qué respondió la persona a cada vacuna o revisión sugerida: preguntar, ya la tiene o no por ahora.';

alter table public.animal_care_profiles enable row level security;
alter table public.animal_care_answers enable row level security;
revoke all on public.animal_care_profiles, public.animal_care_answers from anon, authenticated;
grant select on public.animal_care_profiles, public.animal_care_answers to authenticated;

create policy animal_care_profiles_select_tutor on public.animal_care_profiles
  for select to authenticated
  using (private.has_active_bond(animal_id, array['tutor']::public.bond_kind[]));
create policy animal_care_answers_select_tutor on public.animal_care_answers
  for select to authenticated
  using (private.has_active_bond(animal_id, array['tutor']::public.bond_kind[]));

-- Guarda cómo vive: reemplaza lo anterior.
create function public.set_care_profile(p_animal_id uuid, p_traits text[], p_size text default null)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v public.animals := private.lock_own_animal(p_animal_id);
  v_traits text[] := array(select distinct k.key from unnest(p_traits) as k (key) order by k.key);
begin
  if v.status <> 'active' then
    raise exception 'Solo para un animal activo' using errcode = '55000';
  end if;
  insert into public.animal_care_profiles (animal_id, traits, size)
  values (p_animal_id, v_traits, p_size)
  on conflict (animal_id) do update
  set traits = excluded.traits, size = excluded.size, updated_at = now();
end;
$$;

-- Responde a una sugerencia; sin respuesta, la regresa a la lista.
create function public.answer_care(p_animal_id uuid, p_item text, p_answer public.care_answer default null)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v public.animals := private.lock_own_animal(p_animal_id);
begin
  if v.status <> 'active' then
    raise exception 'Solo para un animal activo' using errcode = '55000';
  end if;
  if p_answer is null then
    delete from public.animal_care_answers a where a.animal_id = p_animal_id and a.item = p_item;
    return;
  end if;
  insert into public.animal_care_answers (animal_id, item, answer)
  values (p_animal_id, p_item, p_answer)
  on conflict (animal_id, item) do update set answer = excluded.answer, answered_at = now();
  if (select count(*) from public.animal_care_answers a where a.animal_id = p_animal_id) > 200 then
    raise exception 'Demasiadas respuestas' using errcode = '54000';
  end if;
end;
$$;

comment on function public.set_care_profile is 'Guarda cómo vive un animal activo propio.';
comment on function public.answer_care is 'Guarda o quita la respuesta a una vacuna o revisión sugerida.';

revoke all on function public.set_care_profile(uuid, text[], text) from public, anon, authenticated;
revoke all on function public.answer_care(uuid, text, public.care_answer) from public, anon, authenticated;
grant execute on function public.set_care_profile(uuid, text[], text) to authenticated;
grant execute on function public.answer_care(uuid, text, public.care_answer) to authenticated;

-- La API vuelve a leer el esquema.
notify pgrst, 'reload schema';
