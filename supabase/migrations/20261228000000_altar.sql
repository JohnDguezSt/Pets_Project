-- =============================================================================
-- Hito 5: altar opcional para un animal que falleció
-- (maqueta aprobada el 23 dic 2026)
--
-- * Un altar por animal: velas, flores, juguetes (hasta tres) y detalles, más el
--   momento en que se encendieron las velas. La app las muestra encendidas un
--   día; aquí no hay tareas programadas ni avisos.
-- * Solo lo ve y lo cambia su tutor o tutora, y solo si el animal falleció.
-- * Si la despedida se deshace, su altar se quita con ella.
--
-- Solo agrega una tabla y funciones: aplicarla no borra ni cambia datos
-- existentes.
-- =============================================================================

create table public.animal_altars (
  animal_id uuid primary key references public.animals (id) on delete cascade,
  candles smallint not null default 0,
  flowers text,
  -- En el orden en que se eligieron: así se acomodan.
  toys text[] not null default '{}',
  details text[] not null default '{}',
  candles_lit_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint animal_altars_candles_valid check (candles in (0, 1, 2, 4)),
  constraint animal_altars_flowers_valid check (flowers in ('cempasuchil', 'margarita', 'girasol', 'violeta')),
  constraint animal_altars_toys_valid check (
    cardinality(toys) <= 3 and toys <@ array['pelota', 'hueso', 'estambre', 'raton', 'cuerda']
  ),
  constraint animal_altars_details_valid check (
    cardinality(details) <= 3 and details <@ array['papel_picado', 'plato', 'collar']
  ),
  constraint animal_altars_lit_needs_candles check (candles_lit_at is null or candles > 0)
);

comment on table public.animal_altars is 'Altar opcional y privado de un animal que falleció.';
comment on column public.animal_altars.candles_lit_at is
  'Cuándo se encendieron las velas; la app las muestra encendidas durante un día.';

alter table public.animal_altars enable row level security;
revoke all on public.animal_altars from anon, authenticated;
grant select on public.animal_altars to authenticated;

create policy animal_altars_select_tutor on public.animal_altars
  for select to authenticated
  using (private.has_active_bond(animal_id, array['tutor']::public.bond_kind[]));

-- Pone el altar o cambia sus adornos. Las velas encendidas siguen encendidas.
create function public.set_altar(
  p_animal_id uuid,
  p_candles integer default 0,
  p_flowers text default null,
  p_toys text[] default '{}',
  p_details text[] default '{}'
)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v public.animals := private.lock_own_animal(p_animal_id);
  -- Sin repetidos y en el orden en que se eligieron.
  v_toys text[] := array(
    select u.item from unnest(p_toys) with ordinality as u (item, n) group by u.item order by min(u.n)
  );
  v_details text[] := array(
    select u.item from unnest(p_details) with ordinality as u (item, n) group by u.item order by min(u.n)
  );
begin
  if v.status <> 'deceased' then
    raise exception 'Solo hay altar para un animal que falleció' using errcode = '55000';
  end if;
  insert into public.animal_altars as a (animal_id, candles, flowers, toys, details)
  values (p_animal_id, p_candles, p_flowers, v_toys, v_details)
  on conflict (animal_id) do update
  set candles = excluded.candles, flowers = excluded.flowers,
      toys = excluded.toys, details = excluded.details,
      candles_lit_at = case when excluded.candles > 0 then a.candles_lit_at end,
      updated_at = now();
end;
$$;

create function public.light_altar_candles(p_animal_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform private.lock_own_animal(p_animal_id);
  update public.animal_altars set candles_lit_at = now() where animal_id = p_animal_id and candles > 0;
  if not found then
    raise exception 'Este altar no tiene velas' using errcode = '55000';
  end if;
end;
$$;

create function public.remove_altar(p_animal_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform private.lock_own_animal(p_animal_id);
  delete from public.animal_altars where animal_id = p_animal_id;
end;
$$;

comment on function public.set_altar is 'Pone o cambia el altar de un animal que falleció.';
comment on function public.light_altar_candles is 'Enciende las velas del altar durante un día.';
comment on function public.remove_altar is 'Quita el altar. No cambia nada más del animal.';

-- Deshacer la despedida (restore_animal) también quita el altar.
create function private.animals_drop_altar()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.animal_altars where animal_id = new.id;
  return null;
end;
$$;

create trigger animals_drop_altar
  after update of status on public.animals
  for each row when (old.status = 'deceased' and new.status <> 'deceased')
  execute function private.animals_drop_altar();

revoke all on function private.animals_drop_altar() from public;
revoke all on function public.set_altar(uuid, integer, text, text[], text[]) from public, anon, authenticated;
revoke all on function public.light_altar_candles(uuid) from public, anon, authenticated;
revoke all on function public.remove_altar(uuid) from public, anon, authenticated;
grant execute on function public.set_altar(uuid, integer, text, text[], text[]) to authenticated;
grant execute on function public.light_altar_candles(uuid) to authenticated;
grant execute on function public.remove_altar(uuid) to authenticated;

-- La API vuelve a leer el esquema.
notify pgrst, 'reload schema';
