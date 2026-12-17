-- =============================================================================
-- Foto original para volver a encuadrar.
--
-- Además de grande.webp y miniatura.webp, cada foto guarda original.webp: la
-- foto completa (orientada, de 2048 px como máximo y SIN metadatos, igual que
-- los otros tamaños) para que la persona pueda reencuadrarla después.
-- Mismo bucket privado y mismas políticas: solo cambia qué nombres de archivo
-- se admiten en la ruta. No borra ni modifica datos.
-- =============================================================================

create or replace function private.photo_animal_id(p_name text)
returns uuid
language sql
immutable
set search_path = ''
as $$
  select case
    when p_name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/(grande|miniatura|original)\.webp$'
    then pg_catalog.split_part(p_name, '/', 1)::uuid
  end;
$$;

-- create or replace conserva los privilegios; se repiten por claridad.
revoke all on function private.photo_animal_id(text) from public;
grant execute on function private.photo_animal_id(text) to authenticated;
