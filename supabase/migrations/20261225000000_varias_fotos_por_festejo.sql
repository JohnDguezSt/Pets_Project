-- =============================================================================
-- Hasta 10 fotos por festejo, con portada.
--
-- * Reemplaza la regla de 20261224000000 (una foto por festejo).
-- * animal_photos.milestone_cover: la portada de su festejo. La primera foto
--   que entra es la portada, hasta que se elija otra con set_photo_cover().
-- * set_photo_milestone() también quita una foto de su festejo (sin borrarla).
-- * El límite se comprueba en la base, venga de donde venga la foto.
--
-- No borra fotos ni cambia sus festejos. Se puede aplicar con la versión
-- anterior de la app en uso.
-- =============================================================================

drop trigger animal_photos_release_milestone on public.animal_photos;
drop function private.release_milestone();

-- -----------------------------------------------------------------------------
-- 1. Portada
-- -----------------------------------------------------------------------------
alter table public.animal_photos
  add column milestone_cover boolean not null default false,
  add constraint animal_photos_cover_has_milestone check (not milestone_cover or milestone is not null);

comment on column public.animal_photos.milestone_cover is
  'Portada de su festejo. Si ninguna lo es (se quitó), la app usa la más antigua.';

-- La que hoy se ve en cada festejo (la más reciente) queda como portada.
update public.animal_photos f
set milestone_cover = true
from (
  select distinct on (animal_id, milestone, milestone_number) id
  from public.animal_photos
  where milestone is not null
  order by animal_id, milestone, milestone_number, created_at desc, id
) latest
where f.id = latest.id;

create unique index animal_photos_one_cover_idx
  on public.animal_photos (animal_id, milestone, milestone_number)
  where milestone_cover;

-- -----------------------------------------------------------------------------
-- 2. Entrar a un festejo: límite y primera portada
-- -----------------------------------------------------------------------------
create function private.enter_milestone()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_others integer;
begin
  if tg_op = 'UPDATE'
     and new.milestone is not distinct from old.milestone
     and new.milestone_number is not distinct from old.milestone_number then
    return new;
  end if;
  if new.milestone is null then
    new.milestone_cover := false;
    return new;
  end if;

  -- Dos a la vez no pueden pasar juntas del límite.
  perform 1 from public.animals a where a.id = new.animal_id for update;
  select count(*) into v_others
  from public.animal_photos f
  where f.animal_id = new.animal_id
    and f.milestone = new.milestone
    and f.milestone_number = new.milestone_number
    and f.id <> new.id;
  if v_others >= 10 then
    raise exception 'Ese festejo ya tiene 10 fotos' using errcode = 'PT409';
  end if;
  -- Al reencuadrar la portada, la nueva llega ya marcada.
  new.milestone_cover := v_others = 0 or (tg_op = 'INSERT' and new.milestone_cover);
  return new;
end;
$$;

revoke all on function private.enter_milestone() from public;

create trigger animal_photos_enter_milestone
  before insert or update of milestone, milestone_number on public.animal_photos
  for each row execute function private.enter_milestone();

-- -----------------------------------------------------------------------------
-- 3. Reencuadrar conserva la portada (lo demás de la función no cambia)
-- -----------------------------------------------------------------------------
create or replace function public.add_animal_photo(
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
    insert into public.animal_photos
      (id, animal_id, milestone, milestone_number, milestone_cover, taken_on, created_by, created_at)
    values (p_photo_id, p_animal_id, v_old.milestone, v_old.milestone_number, v_old.milestone_cover,
            v_old.taken_on, private.current_party_id(), v_old.created_at);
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

-- -----------------------------------------------------------------------------
-- 4. Poner una foto en un festejo, o quitarla (sin festejo)
-- -----------------------------------------------------------------------------
create or replace function public.set_photo_milestone(
  p_animal_id uuid,
  p_photo_id uuid,
  p_milestone public.photo_milestone default null,
  p_milestone_number integer default null
)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if not private.has_active_bond(p_animal_id, array['tutor']::public.bond_kind[]) then
    raise exception 'Solo su tutor puede elegir las fotos de un festejo' using errcode = '42501';
  end if;

  update public.animal_photos f
  set milestone = p_milestone, milestone_number = p_milestone_number
  where f.id = p_photo_id and f.animal_id = p_animal_id;
  if not found then
    raise exception 'La foto no existe' using errcode = 'P0002';
  end if;
end;
$$;

comment on function public.set_photo_milestone is
  'Pone una foto de la galería en un festejo (hasta 10); sin festejo, la quita de él y se queda en la galería.';

-- -----------------------------------------------------------------------------
-- 5. Elegir la portada
-- -----------------------------------------------------------------------------
create function public.set_photo_cover(p_animal_id uuid, p_photo_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_photo public.animal_photos;
begin
  if not private.has_active_bond(p_animal_id, array['tutor']::public.bond_kind[]) then
    raise exception 'Solo su tutor puede elegir la portada' using errcode = '42501';
  end if;

  perform 1 from public.animals a where a.id = p_animal_id for update;
  select * into v_photo
  from public.animal_photos f
  where f.id = p_photo_id and f.animal_id = p_animal_id and f.milestone is not null;
  if not found then
    raise exception 'La foto no está en un festejo' using errcode = 'P0002';
  end if;

  update public.animal_photos f
  set milestone_cover = false
  where f.animal_id = p_animal_id
    and f.milestone = v_photo.milestone
    and f.milestone_number = v_photo.milestone_number
    and f.milestone_cover;
  update public.animal_photos f set milestone_cover = true where f.id = p_photo_id;
end;
$$;

comment on function public.set_photo_cover is 'Deja una foto como portada de su festejo.';

revoke all on function public.set_photo_cover(uuid, uuid) from public, anon, authenticated;
grant execute on function public.set_photo_cover(uuid, uuid) to authenticated;
