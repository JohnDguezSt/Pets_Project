-- =============================================================================
-- Paso 7: foto principal opcional de cada animal.
--
-- * Las fotos viven en un bucket PRIVADO (animal-photos). No hay enlaces
--   públicos: la app pide enlaces firmados de corta duración con la sesión
--   de la persona.
-- * Ruta de cada foto: <animal_id>/<foto_id>/(grande|miniatura).webp.
--   animals.photo_path guarda "<animal_id>/<foto_id>".
-- * Ver una foto exige un vínculo activo con el animal; subirla o borrarla,
--   un vínculo de tutor activo. Sin clave de servicio en la app.
-- * Los metadatos (GPS, cámara, fecha) se eliminan en el servidor antes de
--   subir; el bucket solo admite WebP, que es lo que produce ese proceso.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Columna en animals
-- -----------------------------------------------------------------------------
alter table public.animals
  add column photo_path text,
  -- La foto solo puede estar en la carpeta de ESTE animal.
  add constraint animals_photo_path_own check (
    photo_path is null
    or photo_path ~ ('^' || id::text || '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$')
  );

comment on column public.animals.photo_path is
  'Carpeta de la foto principal en el bucket animal-photos ("<animal_id>/<foto_id>"); nulo si no hay foto.';

-- La política animals_update_tutor ya limita la edición al tutor activo.
grant update (photo_path) on public.animals to authenticated;

-- -----------------------------------------------------------------------------
-- 2. Bucket privado
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('animal-photos', 'animal-photos', false, 2097152, array['image/webp']);

-- -----------------------------------------------------------------------------
-- 3. Animal al que pertenece un objeto del bucket, según su ruta.
--    Nulo si la ruta no tiene la forma esperada: así ninguna política la admite.
-- -----------------------------------------------------------------------------
create function private.photo_animal_id(p_name text)
returns uuid
language sql
immutable
set search_path = ''
as $$
  select case
    when p_name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/(grande|miniatura)\.webp$'
    then pg_catalog.split_part(p_name, '/', 1)::uuid
  end;
$$;

revoke all on function private.photo_animal_id(text) from public;
grant execute on function private.photo_animal_id(text) to authenticated;

-- -----------------------------------------------------------------------------
-- 4. Políticas del bucket (storage.objects ya tiene RLS activado)
--    Sin política de UPDATE: cada foto nueva usa otra ruta, nunca se
--    sobrescribe un archivo.
-- -----------------------------------------------------------------------------
create policy animal_photos_select_bonded on storage.objects
  for select to authenticated
  using (
    bucket_id = 'animal-photos'
    and private.has_active_bond(private.photo_animal_id(name))
  );

create policy animal_photos_insert_tutor on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'animal-photos'
    and private.has_active_bond(private.photo_animal_id(name), array['tutor']::public.bond_kind[])
  );

create policy animal_photos_delete_tutor on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'animal-photos'
    and private.has_active_bond(private.photo_animal_id(name), array['tutor']::public.bond_kind[])
  );
