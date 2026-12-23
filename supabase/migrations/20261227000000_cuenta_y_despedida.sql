-- =============================================================================
-- Hito 5: cuenta de la persona, y despedida o archivo de un animal
-- (maqueta aprobada el 23 dic 2026)
--
-- * Despedir o archivar no borra nada: el animal cambia de estado y se detienen
--   sus tratamientos con tomas por venir. Se puede deshacer.
-- * parties: foto opcional y preferencias de festejos y aniversarios.
-- * Bucket privado party-photos, en "<party_id>/<foto_id>/": grande.webp y
--   miniatura.webp. Solo su dueña o dueño lo ve.
-- * Eliminar la cuenta: la app borra antes los archivos (my_storage_files) y
--   después llama a delete_my_account(), que exige una contraseña escrita hace
--   poco. Borra animal por animal y se detiene si alguno tiene a otra persona.
--
-- Solo agrega columnas, funciones y un bucket: aplicarla no borra ni cambia
-- datos existentes.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Datos de la despedida y del archivo
-- -----------------------------------------------------------------------------
alter table public.animals
  add column deceased_on date,
  add column deceased_precision public.date_precision,
  add column farewell_words text,
  add column archived_at timestamptz,
  add constraint animals_deceased_pair check ((deceased_on is null) = (deceased_precision is null)),
  add constraint animals_deceased_only check (
    status = 'deceased' or (deceased_on is null and farewell_words is null)
  ),
  add constraint animals_archived_only check ((status = 'archived') = (archived_at is not null)),
  -- Se permiten saltos de línea; ningún otro carácter de control.
  add constraint animals_farewell_words_valid check (
    farewell_words is null
    or (
      char_length(farewell_words) between 1 and 280
      and farewell_words ~ '[^[:space:]]'
      and translate(farewell_words, E'\n', '') !~ '[[:cntrl:]]'
    )
  );

comment on column public.animals.deceased_on is
  'Fecha del fallecimiento, normalizada según la precisión. Nulo = la persona no la indicó.';
comment on column public.animals.farewell_words is 'Palabras de recuerdo, opcionales y privadas.';

-- Para saber qué tratamientos reanudar si la despedida o el archivo se deshace.
alter table public.treatments add column stopped_by_farewell boolean not null default false;

comment on column public.treatments.stopped_by_farewell is
  'Terminado al despedir o archivar al animal; restore_animal() lo reanuda.';

-- Normaliza la fecha y exige que no sea futura ni anterior al nacimiento.
create function private.animals_check_deceased()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_last_day date;
begin
  if new.deceased_on is null then
    return new;
  end if;

  if new.deceased_precision in ('month', 'year') then
    new.deceased_on := date_trunc(new.deceased_precision::text, new.deceased_on)::date;
  end if;
  -- El día más adelantado del planeta (UTC+14), como en el nacimiento.
  if new.deceased_on > (now() at time zone 'Pacific/Kiritimati')::date then
    raise exception 'La fecha no puede estar en el futuro' using errcode = '22008';
  end if;

  -- «2026» o «marzo de 2026» solo es anterior si lo es su último día.
  v_last_day := case new.deceased_precision
    when 'year' then (new.deceased_on + interval '1 year')::date - 1
    when 'month' then (new.deceased_on + interval '1 month')::date - 1
    else new.deceased_on
  end;
  if v_last_day < new.birth_date then
    raise exception 'La fecha no puede ser anterior al nacimiento' using errcode = '22008';
  end if;
  return new;
end;
$$;

revoke all on function private.animals_check_deceased() from public;

-- El nombre lo deja después de animals_before_write, que normaliza el nacimiento.
create trigger animals_check_deceased
  before update of deceased_on, deceased_precision, birth_date, birth_date_precision on public.animals
  for each row execute function private.animals_check_deceased();

-- Un animal despedido o archivado no recibe tratamientos nuevos.
create function private.treatments_require_active_animal()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Bloquea al animal: no puede despedirse mientras se crea el tratamiento.
  perform 1 from public.animals a where a.id = new.animal_id and a.status = 'active' for share;
  if not found then
    raise exception 'Este animal ya no está activo' using errcode = '55000';
  end if;
  return new;
end;
$$;

revoke all on function private.treatments_require_active_animal() from public;

create trigger treatments_require_active_animal
  before insert on public.treatments
  for each row execute function private.treatments_require_active_animal();

-- -----------------------------------------------------------------------------
-- 2. Despedir, archivar y deshacer
-- -----------------------------------------------------------------------------

-- Bloquea al animal y comprueba el vínculo de tutor. Ajeno o inexistente: el
-- mismo error, para no revelar si existe.
create function private.lock_own_animal(p_animal_id uuid)
returns public.animals
language plpgsql
set search_path = ''
as $$
declare
  v public.animals;
begin
  select * into v from public.animals a where a.id = p_animal_id for update;
  if v.id is null or not private.has_active_bond(v.id, array['tutor']::public.bond_kind[]) then
    raise exception 'No encontramos este animal' using errcode = '42501';
  end if;
  return v;
end;
$$;

-- Termina los tratamientos activos que aún tienen tomas por venir y las cancela.
create function private.stop_treatments(p_animal_id uuid)
returns void
language plpgsql
set search_path = ''
as $$
begin
  update public.treatments t
  set status = 'finished', finished_at = now(), finished_by = private.current_party_id(),
      stopped_by_farewell = true
  where t.animal_id = p_animal_id
    and t.status = 'active'
    and exists (
      select 1 from public.treatment_doses d
      where d.treatment_id = t.id and d.status = 'pending' and d.scheduled_at > now()
    );

  update public.treatment_doses d
  set status = 'cancelled'
  from public.treatments t
  where t.id = d.treatment_id and t.animal_id = p_animal_id and t.stopped_by_farewell
    and d.status = 'pending' and d.scheduled_at > now();
end;
$$;

revoke all on function private.lock_own_animal(uuid) from public;
revoke all on function private.stop_treatments(uuid) from public;

-- También corrige la fecha o las palabras de un animal ya despedido.
create function public.farewell_animal(
  p_animal_id uuid,
  p_deceased_on date default null,
  p_deceased_precision public.date_precision default null,
  p_words text default null
)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform private.lock_own_animal(p_animal_id);
  update public.animals
  set status = 'deceased', archived_at = null,
      deceased_on = p_deceased_on, deceased_precision = p_deceased_precision,
      farewell_words = nullif(btrim(p_words, E' \n'), '')
  where id = p_animal_id;
  perform private.stop_treatments(p_animal_id);
end;
$$;

create function public.archive_animal(p_animal_id uuid)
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
    raise exception 'Solo se archiva a un animal activo' using errcode = '55000';
  end if;
  update public.animals set status = 'archived', archived_at = now() where id = p_animal_id;
  perform private.stop_treatments(p_animal_id);
end;
$$;

-- Vuelve a la lista. Los tratamientos que se detuvieron siguen con las tomas que
-- aún no llegan; las que pasaron mientras tanto quedan canceladas.
create function public.restore_animal(p_animal_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v public.animals := private.lock_own_animal(p_animal_id);
begin
  if v.status = 'active' then
    raise exception 'Este animal ya está activo' using errcode = '55000';
  end if;
  update public.animals
  set status = 'active', archived_at = null,
      deceased_on = null, deceased_precision = null, farewell_words = null
  where id = p_animal_id;

  update public.treatments t
  set status = 'active', finished_at = null, finished_by = null
  where t.animal_id = p_animal_id and t.stopped_by_farewell and t.status = 'finished'
    and exists (
      select 1 from public.treatment_doses d
      where d.treatment_id = t.id and d.status = 'cancelled' and d.scheduled_at > now()
    );
  update public.treatment_doses d
  set status = 'pending'
  from public.treatments t
  where t.id = d.treatment_id and t.animal_id = p_animal_id and t.stopped_by_farewell
    and t.status = 'active' and d.status = 'cancelled' and d.scheduled_at > now();
  update public.treatments t set stopped_by_farewell = false
  where t.animal_id = p_animal_id and t.stopped_by_farewell;
end;
$$;

comment on function public.farewell_animal is
  'Registra el fallecimiento (fecha y palabras opcionales) y detiene lo pendiente; repetida, corrige los datos.';
comment on function public.archive_animal is 'Archiva a un animal activo y detiene lo pendiente. No borra nada.';
comment on function public.restore_animal is
  'Deshace la despedida o el archivo y reanuda los tratamientos que se detuvieron.';

-- -----------------------------------------------------------------------------
-- 3. Foto y preferencias de la persona
-- -----------------------------------------------------------------------------
alter table public.parties
  add column photo_path text,
  add column show_celebrations boolean not null default true,
  add column show_remembrances boolean not null default false,
  -- La foto solo puede estar en la carpeta de ESTA persona.
  add constraint parties_photo_path_own check (
    photo_path is null
    or photo_path ~ ('^' || id::text || '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$')
  );

comment on column public.parties.photo_path is
  'Carpeta de su foto en el bucket party-photos ("<party_id>/<foto_id>"); nulo si no hay.';
comment on column public.parties.show_celebrations is 'Mostrar cumpleaños y festejos dentro de la app.';
comment on column public.parties.show_remembrances is
  'Mostrar el aniversario de los animales que fallecieron. Apagado salvo que la persona lo pida.';

-- La política parties_update_own ya limita la edición a la propia fila.
grant update (photo_path, show_celebrations, show_remembrances) on public.parties to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('party-photos', 'party-photos', false, 2097152, array['image/webp']);

-- Persona a la que pertenece un objeto según su ruta; nulo si no tiene la forma
-- esperada: así ninguna política la admite.
create function private.photo_party_id(p_name text)
returns uuid
language sql
immutable
set search_path = ''
as $$
  select case
    when p_name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/(grande|miniatura)\.webp$'
    then split_part(p_name, '/', 1)::uuid
  end;
$$;

revoke all on function private.photo_party_id(text) from public;
grant execute on function private.photo_party_id(text) to authenticated;

-- Sin política de UPDATE: cada foto nueva usa otra ruta.
create policy party_photos_select_own on storage.objects
  for select to authenticated
  using (bucket_id = 'party-photos' and private.photo_party_id(name) = (select private.current_party_id()));

create policy party_photos_insert_own on storage.objects
  for insert to authenticated
  with check (bucket_id = 'party-photos' and private.photo_party_id(name) = (select private.current_party_id()));

create policy party_photos_delete_own on storage.objects
  for delete to authenticated
  using (bucket_id = 'party-photos' and private.photo_party_id(name) = (select private.current_party_id()));

-- -----------------------------------------------------------------------------
-- 4. Eliminar la cuenta
-- -----------------------------------------------------------------------------

-- Animales con los que la persona tiene o tuvo algún vínculo.
create function private.my_animal_ids()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select b.animal_id from public.bonds b where b.party_id = private.current_party_id()
  union
  select a.id from public.animals a where a.created_by = private.current_party_id();
$$;

-- Detiene la eliminación si algún animal tiene (o tuvo) a otra persona. Hoy no
-- puede ocurrir. Aquí se sumarán las comprobaciones de los asuntos abiertos
-- cuando existan el cuidado compartido y las adopciones.
create function private.check_account_deletable()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if exists (
    select 1 from public.bonds b
    where b.animal_id in (select private.my_animal_ids())
      and b.party_id <> private.current_party_id()
  ) then
    raise exception 'Hay un animal con otra persona a cargo' using errcode = '55000';
  end if;
end;
$$;

-- Archivos de la persona y de sus animales, estén o no registrados.
create function public.my_storage_files()
returns table (bucket text, path text, bytes bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select o.bucket_id, o.name, coalesce((o.metadata ->> 'size')::bigint, 0)
  from storage.objects o
  where o.owner_id = (select auth.uid())::text
     or (o.bucket_id = 'animal-photos'
         and private.photo_animal_id(o.name) in (select private.my_animal_ids()))
     or (o.bucket_id = 'animal-documents'
         and private.document_animal_id(o.name) in (select private.my_animal_ids()))
     or (o.bucket_id = 'party-photos'
         and private.photo_party_id(o.name) = (select private.current_party_id()))
  order by o.bucket_id, o.name;
$$;

-- Borra un animal con todo su expediente. Los archivos ya se borraron.
create function private.delete_animal(p_animal_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  -- Las hojas se van con su documento.
  delete from public.animal_documents where animal_id = p_animal_id;
  delete from public.animal_photos where animal_id = p_animal_id;

  delete from public.treatment_dose_versions v
  using public.treatment_doses d
  where d.id = v.dose_id and d.animal_id = p_animal_id;
  delete from public.treatment_doses where animal_id = p_animal_id;
  delete from public.treatments where animal_id = p_animal_id;

  delete from public.health_record_versions v
  using public.health_records r
  where r.id = v.record_id and r.animal_id = p_animal_id;
  delete from public.health_record_vaccines v
  using public.health_records r
  where r.id = v.record_id and r.animal_id = p_animal_id;
  delete from public.health_record_weights w
  using public.health_records r
  where r.id = w.record_id and r.animal_id = p_animal_id;
  delete from public.health_records where animal_id = p_animal_id;

  delete from public.bonds where animal_id = p_animal_id;
  delete from public.animals where id = p_animal_id;
end;
$$;

-- ¿La sesión se abrió escribiendo la contraseña en los últimos 10 minutos?
-- Una sesión robada o abandonada no basta para eliminar la cuenta.
create function private.has_recent_password()
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (
    select 1
    from pg_catalog.jsonb_array_elements(
      case when pg_catalog.jsonb_typeof((select auth.jwt()) -> 'amr') = 'array'
        then (select auth.jwt()) -> 'amr' else '[]'::jsonb end
    ) as m
    where m ->> 'method' = 'password'
      and pg_catalog.to_timestamp((m ->> 'timestamp')::double precision) > now() - interval '10 minutes'
  );
$$;

create function public.delete_my_account()
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_party uuid;
  v_animal uuid;
begin
  select p.id into v_party from public.parties p where p.user_id = v_user for update;
  if v_party is null then
    raise exception 'Se requiere una sesión válida' using errcode = '42501';
  end if;
  if not private.has_recent_password() then
    raise exception 'Escribe tu contraseña otra vez' using errcode = 'PT401';
  end if;
  -- Primero se bloquean los animales: nadie más puede vincularse a ellos.
  perform 1 from public.animals a
  where a.id in (select private.my_animal_ids())
  order by a.id for update;
  perform private.check_account_deletable();
  if exists (select 1 from public.my_storage_files()) then
    raise exception 'Todavía quedan archivos por borrar' using errcode = 'PT409';
  end if;

  for v_animal in select private.my_animal_ids() loop
    perform private.delete_animal(v_animal);
  end loop;
  delete from public.parties where id = v_party;
  -- También se van sus sesiones e identidades.
  delete from auth.users where id = v_user;
end;
$$;

-- La app la consulta antes de borrar archivos, para no dejar nada a medias.
create function public.check_my_account_deletion()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if private.current_party_id() is null then
    raise exception 'Se requiere una sesión válida' using errcode = '42501';
  end if;
  if not private.has_recent_password() then
    raise exception 'Escribe tu contraseña otra vez' using errcode = 'PT401';
  end if;
  perform private.check_account_deletable();
end;
$$;

comment on function public.my_storage_files is
  'Archivos de la persona de la sesión y de sus animales; la app los borra antes de eliminar la cuenta.';
comment on function public.check_my_account_deletion is
  'Comprueba que la cuenta se puede eliminar, antes de borrar sus archivos. No cambia nada.';
comment on function public.delete_my_account is
  'Elimina para siempre la cuenta de la sesión con sus animales. Exige contraseña reciente y cero archivos.';

revoke all on function private.my_animal_ids() from public;
revoke all on function private.check_account_deletable() from public;
revoke all on function private.delete_animal(uuid) from public;
revoke all on function private.has_recent_password() from public;

revoke all on function public.farewell_animal(uuid, date, public.date_precision, text) from public, anon, authenticated;
revoke all on function public.archive_animal(uuid) from public, anon, authenticated;
revoke all on function public.restore_animal(uuid) from public, anon, authenticated;
revoke all on function public.my_storage_files() from public, anon, authenticated;
revoke all on function public.check_my_account_deletion() from public, anon, authenticated;
revoke all on function public.delete_my_account() from public, anon, authenticated;
grant execute on function public.farewell_animal(uuid, date, public.date_precision, text) to authenticated;
grant execute on function public.archive_animal(uuid) to authenticated;
grant execute on function public.restore_animal(uuid) to authenticated;
grant execute on function public.my_storage_files() to authenticated;
grant execute on function public.check_my_account_deletion() to authenticated;
grant execute on function public.delete_my_account() to authenticated;

-- La API vuelve a leer el esquema.
notify pgrst, 'reload schema';
