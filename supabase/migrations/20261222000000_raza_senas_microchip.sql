-- =============================================================================
-- Raza, señas particulares y número de microchip (maqueta aprobada 2026-12-22)
--
-- Solo agrega: tres columnas opcionales en `animals`. No cambia datos.
-- create_animal() se vuelve a crear con tres parámetros opcionales al final; las
-- llamadas anteriores, sin ellos, siguen funcionando.
--
-- El microchip NO es único: hay errores de captura y chips clonados (doc. 7).
-- La app avisa si se repite entre los animales de la misma persona; nunca
-- revela que otra cuenta ya lo registró.
-- =============================================================================

alter table public.animals
  add column breed text,
  add column distinguishing_marks text,
  add column microchip text,
  add constraint animals_breed_valid check (
    breed is null
    or (
      breed = btrim(breed)
      and char_length(breed) between 1 and 60
      and breed !~ '[[:cntrl:]]'
    )
  ),
  -- Se permiten saltos de línea; ningún otro carácter de control.
  add constraint animals_marks_valid check (
    distinguishing_marks is null
    or (
      char_length(distinguishing_marks) between 1 and 300
      and distinguishing_marks ~ '[^[:space:]]'
      and translate(distinguishing_marks, E'\n', '') !~ '[[:cntrl:]]'
    )
  ),
  -- 15 dígitos (ISO 11784) o 9–10 letras y números en los chips antiguos.
  add constraint animals_microchip_valid check (
    microchip is null or microchip ~ '^([0-9]{15}|[0-9A-Z]{9,10})$'
  );

comment on column public.animals.breed is 'Raza o variedad, texto libre. Nulo = sin registrar.';
comment on column public.animals.distinguishing_marks is 'Señas particulares. Nulo = sin registrar.';
comment on column public.animals.microchip is
  'Número de microchip sin espacios ni guiones, en mayúsculas. No es único: puede repetirse.';

-- Normalización: texto recortado, vacío = nulo, microchip sin separadores.
create function private.animals_normalize_identity()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.breed := nullif(btrim(new.breed), '');
  new.distinguishing_marks := nullif(btrim(new.distinguishing_marks, E' \n'), '');
  new.microchip := nullif(upper(regexp_replace(new.microchip, '[[:space:]-]', '', 'g')), '');
  return new;
end;
$$;

revoke all on function private.animals_normalize_identity() from public;

create trigger animals_normalize_identity
  before insert or update of breed, distinguishing_marks, microchip on public.animals
  for each row execute function private.animals_normalize_identity();

-- Leer ya está permitido por la política animals_select_bonded (vínculo vigente);
-- editar, solo por animals_update_tutor.
grant update (breed, distinguishing_marks, microchip) on public.animals to authenticated;

-- Alta atómica con los datos nuevos. Se sustituye la firma anterior para que no
-- queden dos versiones entre las que PostgreSQL no sabría elegir.
drop function public.create_animal(
  text, uuid, public.taxon_certainty, public.animal_sex, date, public.date_precision, public.tri_state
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
  p_microchip text default null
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
    breed, distinguishing_marks, microchip, created_by
  )
  values (
    p_name, p_taxon_id, coalesce(p_taxon_certainty, 'certain'), p_sex,
    p_birth_date, p_birth_date_precision, p_sterilized,
    p_breed, p_distinguishing_marks, p_microchip, v_party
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
  text, text, text
) from public, anon, authenticated;
grant execute on function public.create_animal(
  text, uuid, public.taxon_certainty, public.animal_sex, date, public.date_precision, public.tri_state,
  text, text, text
) to authenticated;

-- La API vuelve a leer el esquema (firma nueva de create_animal).
notify pgrst, 'reload schema';
