-- =============================================================================
-- Color y «a cuál se parece» (maqueta aprobada 2026-12-28)
--
-- Solo agrega: dos columnas opcionales en `animals`. No cambia datos.
-- Con la raza y el color, la app elige el personaje de cada mascota; «a cuál se
-- parece» solo se pregunta cuando la raza no lo dice.
-- create_animal() se vuelve a crear con dos parámetros opcionales al final; las
-- llamadas anteriores, sin ellos, siguen funcionando.
-- =============================================================================

-- La lista de colores y de tipos vive en la app (src/domain/animals), para
-- poder ampliarla sin migraciones; la base solo cuida la forma del valor.
alter table public.animals
  add column color text,
  add column looks_like text,
  add constraint animals_color_valid check (color ~ '^[a-z]{2,20}$'),
  add constraint animals_looks_like_valid check (looks_like ~ '^[a-z]{2,20}$');

comment on column public.animals.color is 'Color de la lista de la app (p. ej. «miel»). Nulo = sin registrar.';
comment on column public.animals.looks_like is
  'Tipo al que se parece (p. ej. «caidas»), si su raza no lo dice. Nulo = sin registrar.';

-- Leer ya está permitido por la política animals_select_bonded (vínculo vigente);
-- editar, solo por animals_update_tutor.
grant update (color, looks_like) on public.animals to authenticated;

-- Alta atómica con los datos nuevos. Se sustituye la firma anterior para que no
-- queden dos versiones entre las que PostgreSQL no sabría elegir.
drop function public.create_animal(
  text, uuid, public.taxon_certainty, public.animal_sex, date, public.date_precision, public.tri_state,
  text, text, text
);

create function public.create_animal(
  p_name text,
  p_taxon_id uuid,
  p_taxon_certainty public.taxon_certainty default 'certain',
  p_sex public.animal_sex default null,
  p_birth_date date default null,
  p_birth_date_precision public.date_precision default null,
  p_sterilized public.tri_state default null,
  p_breed text default null,
  p_distinguishing_marks text default null,
  p_microchip text default null,
  p_color text default null,
  p_looks_like text default null
)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_party uuid;
  v_animal uuid;
begin
  v_party := private.current_party_id();
  if v_party is null then
    raise exception 'Se requiere una sesión válida'
      using errcode = '42501';
  end if;

  insert into public.animals (
    name, taxon_id, taxon_certainty, sex,
    birth_date, birth_date_precision, sterilized,
    breed, distinguishing_marks, microchip, color, looks_like, created_by
  )
  values (
    p_name, p_taxon_id, coalesce(p_taxon_certainty, 'certain'), p_sex,
    p_birth_date, p_birth_date_precision, p_sterilized,
    p_breed, p_distinguishing_marks, p_microchip, p_color, p_looks_like, v_party
  )
  returning id into v_animal;

  insert into public.bonds (party_id, animal_id, kind, status, origin, created_by)
  values (v_party, v_animal, 'tutor', 'active', 'creation', v_party);

  return v_animal;
end;
$$;

comment on function public.create_animal is
  'Registra un animal y el vínculo tutor/activo de la persona autenticada en una sola transacción.';

revoke all on function public.create_animal(
  text, uuid, public.taxon_certainty, public.animal_sex, date, public.date_precision, public.tri_state,
  text, text, text, text, text
) from public, anon, authenticated;
grant execute on function public.create_animal(
  text, uuid, public.taxon_certainty, public.animal_sex, date, public.date_precision, public.tri_state,
  text, text, text, text, text
) to authenticated;

-- La API vuelve a leer el esquema (firma nueva de create_animal).
notify pgrst, 'reload schema';
