-- =============================================================================
-- Galería de fotos y festejos (cumpleaños, cada mes y aniversario en casa).
--
-- * animal_photos: una fila por foto. Los archivos siguen en el bucket privado
--   animal-photos, en "<animal_id>/<foto_id>/", con las mismas políticas.
-- * animals.photo_path sigue siendo la foto PRINCIPAL (la de Inicio y Mis
--   mascotas). Un disparador registra en la galería cualquier foto principal,
--   así la versión anterior de la app sigue funcionando.
-- * animals.arrived_on: día en que llegó a casa (opcional), para festejar a
--   quien no tiene fecha de nacimiento conocida.
-- * animals.celebrate_months: festejar cada mes durante su primer año.
-- * Escritura solo con add_animal_photo() y delete_animal_photo() (tutor).
--
-- Solo agrega: no borra ni cambia datos existentes.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Columnas nuevas en animals
-- -----------------------------------------------------------------------------
alter table public.animals
  add column arrived_on date,
  add column celebrate_months boolean not null default true,
  add constraint animals_arrived_on_floor check (arrived_on is null or arrived_on >= date '1900-01-01');

comment on column public.animals.arrived_on is
  'Día en que llegó a casa; nulo = no se registró. Se festeja su aniversario si no se conoce su nacimiento.';
comment on column public.animals.celebrate_months is
  'Festejar cada mes durante su primer año (solo con día de nacimiento conocido).';

-- La política animals_update_tutor ya limita la edición al tutor activo.
grant update (arrived_on, celebrate_months) on public.animals to authenticated;

create function private.animals_check_arrival()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- El día más adelantado del planeta (UTC+14), igual que el nacimiento.
  if new.arrived_on > (now() at time zone 'Pacific/Kiritimati')::date then
    raise exception 'La fecha de llegada no puede estar en el futuro'
      using errcode = '22008';
  end if;
  return new;
end;
$$;

revoke all on function private.animals_check_arrival() from public;

create trigger animals_check_arrival
  before insert or update of arrived_on on public.animals
  for each row when (new.arrived_on is not null)
  execute function private.animals_check_arrival();

-- -----------------------------------------------------------------------------
-- 2. Fotos de cada animal
-- -----------------------------------------------------------------------------
-- birthday: cumplió N años · month: cumplió N meses · home: N años en casa
create type public.photo_milestone as enum ('birthday', 'month', 'home');

create table public.animal_photos (
  id uuid primary key,
  animal_id uuid not null references public.animals (id),
  milestone public.photo_milestone,
  milestone_number smallint,
  taken_on date,
  created_by uuid references public.parties (id),
  created_at timestamptz not null default now(),
  constraint animal_photos_milestone_pair check ((milestone is null) = (milestone_number is null)),
  constraint animal_photos_milestone_range check (
    milestone is null
    or (milestone = 'month' and milestone_number between 1 and 11)
    or (milestone <> 'month' and milestone_number between 1 and 150)
  )
);

create index animal_photos_animal_idx on public.animal_photos (animal_id, created_at desc);
create index animal_photos_created_by_idx on public.animal_photos (created_by);

comment on table public.animal_photos is
  'Galería: una fila por foto; sus archivos están en animal-photos/<animal_id>/<id>/.';
comment on column public.animal_photos.taken_on is
  'Día del festejo en que se tomó; nulo si se agregó después o sin festejo.';

-- Las fotos que ya existen entran a la galería con el día en que se subieron
-- (sin autor: no se guardaba).
insert into public.animal_photos (id, animal_id, created_at)
select
  split_part(a.photo_path, '/', 2)::uuid,
  a.id,
  coalesce(
    (select min(o.created_at) from storage.objects o
     where o.bucket_id = 'animal-photos' and o.name like a.photo_path || '/%'),
    now()
  )
from public.animals a
where a.photo_path is not null;

alter table public.animal_photos enable row level security;
revoke all on public.animal_photos from anon, authenticated;
grant select on public.animal_photos to authenticated;

create policy animal_photos_select_bonded on public.animal_photos
  for select to authenticated
  using (private.has_active_bond(animal_id));

-- -----------------------------------------------------------------------------
-- 3. Toda foto principal está en la galería
-- -----------------------------------------------------------------------------
create function private.register_main_photo()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.animal_photos (id, animal_id, created_by)
  values (pg_catalog.split_part(new.photo_path, '/', 2)::uuid, new.id, private.current_party_id())
  on conflict (id) do nothing;
  return null;
end;
$$;

revoke all on function private.register_main_photo() from public;

create trigger animals_register_main_photo
  after update of photo_path on public.animals
  for each row when (new.photo_path is not null and new.photo_path is distinct from old.photo_path)
  execute function private.register_main_photo();

-- -----------------------------------------------------------------------------
-- 4. Agregar una foto (los archivos ya se subieron con la sesión)
-- -----------------------------------------------------------------------------
-- p_main: dejarla como principal; si el animal no tiene principal, lo es siempre.
-- p_replaces: foto que se reencuadra; la nueva toma su lugar, festejo y fecha.
create function public.add_animal_photo(
  p_animal_id uuid,
  p_photo_id uuid,
  p_milestone public.photo_milestone default null,
  p_milestone_number integer default null,
  p_taken_on date default null,
  p_main boolean default false,
  p_replaces uuid default null
)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_old public.animal_photos;
  v_main text;
  v_path text := p_animal_id::text || '/' || p_photo_id::text;
begin
  if not private.has_active_bond(p_animal_id, array['tutor']::public.bond_kind[]) then
    raise exception 'Solo su tutor puede agregar fotos' using errcode = '42501';
  end if;

  select a.photo_path into v_main from public.animals a where a.id = p_animal_id for update;

  if p_replaces is not null then
    delete from public.animal_photos f
    where f.id = p_replaces and f.animal_id = p_animal_id
    returning * into v_old;
    if not found then
      raise exception 'La foto que se reemplaza no existe' using errcode = 'P0002';
    end if;
    insert into public.animal_photos (id, animal_id, milestone, milestone_number, taken_on, created_by, created_at)
    values (p_photo_id, p_animal_id, v_old.milestone, v_old.milestone_number, v_old.taken_on,
            private.current_party_id(), v_old.created_at);
  else
    if p_taken_on > (now() at time zone 'Pacific/Kiritimati')::date then
      raise exception 'La fecha de la foto no puede estar en el futuro' using errcode = '22008';
    end if;
    insert into public.animal_photos (id, animal_id, milestone, milestone_number, taken_on, created_by)
    values (p_photo_id, p_animal_id, p_milestone, p_milestone_number, p_taken_on, private.current_party_id());
  end if;

  if p_main or v_main is null or v_main = p_animal_id::text || '/' || p_replaces::text then
    update public.animals set photo_path = v_path where id = p_animal_id;
  end if;
end;
$$;

comment on function public.add_animal_photo is
  'Agrega a la galería una foto ya subida; opcionalmente con su festejo, como principal o en lugar de otra.';

-- -----------------------------------------------------------------------------
-- 5. Borrar una foto. Si era la principal, la más reciente toma su lugar.
-- -----------------------------------------------------------------------------
create function public.delete_animal_photo(p_animal_id uuid, p_photo_id uuid)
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
      where f.animal_id = p_animal_id
      order by f.created_at desc, f.id
      limit 1
    )
    where a.id = p_animal_id;
  end if;
end;
$$;

comment on function public.delete_animal_photo is
  'Quita una foto de la galería; la app borra después sus archivos.';

revoke all on function public.add_animal_photo(uuid, uuid, public.photo_milestone, integer, date, boolean, uuid)
  from public, anon, authenticated;
revoke all on function public.delete_animal_photo(uuid, uuid) from public, anon, authenticated;
grant execute on function public.add_animal_photo(uuid, uuid, public.photo_milestone, integer, date, boolean, uuid)
  to authenticated;
grant execute on function public.delete_animal_photo(uuid, uuid) to authenticated;
