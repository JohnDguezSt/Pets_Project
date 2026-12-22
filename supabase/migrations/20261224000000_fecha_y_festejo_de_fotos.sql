-- =============================================================================
-- Fecha de cada foto y foto elegida para cada festejo.
--
-- * animal_photos.taken_on pasa a ser el día en que se tomó cualquier foto (de
--   sus metadatos o corregido por la persona), no solo la de un festejo.
-- * set_photo_date(): corrige ese día.
-- * set_photo_milestone(): pone en un festejo una foto que ya está en la
--   galería, sin importar su fecha.
-- * Cada festejo tiene una sola foto: al poner otra, la anterior se queda en la
--   galería sin festejo.
--
-- Solo agrega: no borra ni cambia datos existentes.
-- =============================================================================

comment on column public.animal_photos.taken_on is
  'Día en que se tomó (solo la fecha); nulo si la foto no la traía y nadie la indicó.';

-- -----------------------------------------------------------------------------
-- 1. Corregir el día en que se tomó
-- -----------------------------------------------------------------------------
create function public.set_photo_date(p_animal_id uuid, p_photo_id uuid, p_taken_on date)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if not private.has_active_bond(p_animal_id, array['tutor']::public.bond_kind[]) then
    raise exception 'Solo su tutor puede cambiar la fecha de una foto' using errcode = '42501';
  end if;
  -- El día más adelantado del planeta (UTC+14), igual que al agregarla.
  if p_taken_on is null
     or p_taken_on < date '1900-01-01'
     or p_taken_on > (now() at time zone 'Pacific/Kiritimati')::date then
    raise exception 'La fecha de la foto no es válida' using errcode = '22008';
  end if;

  update public.animal_photos f
  set taken_on = p_taken_on
  where f.id = p_photo_id and f.animal_id = p_animal_id;
  if not found then
    raise exception 'La foto no existe' using errcode = 'P0002';
  end if;
end;
$$;

comment on function public.set_photo_date is 'Corrige el día en que se tomó una foto de la galería.';

-- -----------------------------------------------------------------------------
-- 2. Elegir la foto de un festejo entre las que ya están
-- -----------------------------------------------------------------------------
create function public.set_photo_milestone(
  p_animal_id uuid,
  p_photo_id uuid,
  p_milestone public.photo_milestone,
  p_milestone_number integer
)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if not private.has_active_bond(p_animal_id, array['tutor']::public.bond_kind[]) then
    raise exception 'Solo su tutor puede elegir la foto de un festejo' using errcode = '42501';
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
  'Pone en un festejo una foto de la galería; la que estaba se queda sin festejo.';

-- -----------------------------------------------------------------------------
-- 3. Una sola foto por festejo, venga de donde venga la nueva
-- -----------------------------------------------------------------------------
create function private.release_milestone()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Quien ya tenía el festejo lo deja; al quedar nulo, no vuelve a dispararse.
  update public.animal_photos f
  set milestone = null, milestone_number = null
  where f.animal_id = new.animal_id
    and f.milestone = new.milestone
    and f.milestone_number = new.milestone_number
    and f.id <> new.id;
  return null;
end;
$$;

revoke all on function private.release_milestone() from public;

create trigger animal_photos_release_milestone
  after insert or update of milestone, milestone_number on public.animal_photos
  for each row when (new.milestone is not null)
  execute function private.release_milestone();

revoke all on function public.set_photo_date(uuid, uuid, date) from public, anon, authenticated;
revoke all on function public.set_photo_milestone(uuid, uuid, public.photo_milestone, integer)
  from public, anon, authenticated;
grant execute on function public.set_photo_date(uuid, uuid, date) to authenticated;
grant execute on function public.set_photo_milestone(uuid, uuid, public.photo_milestone, integer) to authenticated;
