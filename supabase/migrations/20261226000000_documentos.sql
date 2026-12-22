-- =============================================================================
-- Documentos de cada animal (cartilla, recetas, estudios) y alergias (hito 4)
--
-- * animal_documents: un documento, con su tipo, fecha y, si se quiere, el
--   registro o tratamiento al que pertenece. Una sola cartilla por animal.
-- * animal_document_files: sus hojas o PDF, en orden (hasta 10).
-- * Bucket privado animal-documents, en "<animal_id>/<archivo_id>/": hoja.webp y
--   miniatura.webp, o archivo.pdf. Solo el tutor vigente lo lee, porque una
--   receta suele traer nombre y domicilio (doc. 4, R24).
-- * Límite de 50 MB por persona, medido sobre lo que ocupa en Storage: también
--   cuenta lo subido sin registrar.
-- * Escritura solo con funciones (tutor). Eliminar borra de verdad (D3).
-- * animals.health_alerts: alergias y condiciones, texto libre opcional (D2).
--
-- Solo agrega: no borra ni cambia datos existentes.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Alergias y condiciones
-- -----------------------------------------------------------------------------
alter table public.animals
  add column health_alerts text,
  -- Se permiten saltos de línea; ningún otro carácter de control.
  add constraint animals_health_alerts_valid check (
    health_alerts is null
    or (
      char_length(health_alerts) between 1 and 500
      and health_alerts ~ '[^[:space:]]'
      and translate(health_alerts, E'\n', '') !~ '[[:cntrl:]]'
    )
  );

comment on column public.animals.health_alerts is
  'Alergias y condiciones que debe saber un veterinario. Nulo = sin registrar (no significa «ninguna»).';

create function private.animals_normalize_health_alerts()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.health_alerts := nullif(btrim(new.health_alerts, E' \n'), '');
  return new;
end;
$$;

revoke all on function private.animals_normalize_health_alerts() from public;

create trigger animals_normalize_health_alerts
  before insert or update of health_alerts on public.animals
  for each row execute function private.animals_normalize_health_alerts();

-- La política animals_update_tutor ya limita la edición al tutor activo.
grant update (health_alerts) on public.animals to authenticated;

-- -----------------------------------------------------------------------------
-- 2. Tablas
-- -----------------------------------------------------------------------------
create type public.document_kind as enum ('vaccination_card', 'prescription', 'study', 'other');

create table public.animal_documents (
  id uuid primary key default gen_random_uuid(),
  animal_id uuid not null references public.animals (id),
  kind public.document_kind not null,
  -- Nulo: la app lo nombra por su tipo y fecha.
  title text,
  issued_on date,
  issued_precision public.date_precision,
  provider text,
  record_id uuid references public.health_records (id),
  treatment_id uuid references public.treatments (id),
  created_by uuid not null references public.parties (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint animal_documents_title_valid check (
    title is null
    or (title = btrim(title) and char_length(title) between 1 and 80 and title !~ '[[:cntrl:]]')
  ),
  constraint animal_documents_provider_valid check (
    provider is null
    or (provider = btrim(provider) and char_length(provider) between 1 and 120 and provider !~ '[[:cntrl:]]')
  ),
  constraint animal_documents_date_pair check ((issued_on is null) = (issued_precision is null)),
  constraint animal_documents_date_floor check (issued_on is null or issued_on >= date '1900-01-01'),
  constraint animal_documents_one_link check (num_nonnulls(record_id, treatment_id) <= 1)
);

create index animal_documents_animal_idx on public.animal_documents (animal_id, created_at desc);
create index animal_documents_record_idx on public.animal_documents (record_id) where record_id is not null;
create index animal_documents_treatment_idx on public.animal_documents (treatment_id) where treatment_id is not null;
create index animal_documents_created_by_idx on public.animal_documents (created_by);
create unique index animal_documents_one_card_idx
  on public.animal_documents (animal_id)
  where kind = 'vaccination_card';

create table public.animal_document_files (
  -- También es su carpeta en el bucket.
  id uuid primary key,
  document_id uuid not null references public.animal_documents (id) on delete cascade,
  position smallint not null,
  is_pdf boolean not null,
  -- Lo que pesa el archivo principal, según Storage.
  bytes integer not null,
  created_at timestamptz not null default now(),
  constraint animal_document_files_position_positive check (position >= 1),
  constraint animal_document_files_bytes_positive check (bytes > 0),
  constraint animal_document_files_order unique (document_id, position)
);

comment on table public.animal_documents is
  'Documentos privados de un animal. Con documento adjunto no significa validado (doc. 7 §4).';
comment on table public.animal_document_files is
  'Hojas o PDF de un documento; sus archivos están en animal-documents/<animal_id>/<id>/.';

-- -----------------------------------------------------------------------------
-- 3. Bucket privado y sus políticas
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('animal-documents', 'animal-documents', false, 4194304, array['image/webp', 'application/pdf']);

-- Animal al que pertenece un objeto según su ruta; nulo si no tiene la forma
-- esperada: así ninguna política la admite.
create function private.document_animal_id(p_name text)
returns uuid
language sql
immutable
set search_path = ''
as $$
  select case
    when p_name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/(hoja\.webp|miniatura\.webp|archivo\.pdf)$'
    then split_part(p_name, '/', 1)::uuid
  end;
$$;

create function private.document_limit_bytes()
returns bigint
language sql
immutable
set search_path = ''
as $$ select 50::bigint * 1024 * 1024; $$;

-- Lo que ocupan en Storage los documentos que subió la persona de la sesión.
create function private.document_used_bytes()
returns bigint
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(sum((o.metadata ->> 'size')::bigint), 0)::bigint
  from storage.objects o
  where o.bucket_id = 'animal-documents'
    and o.owner_id = (select auth.uid())::text;
$$;

revoke all on function private.document_animal_id(text) from public;
revoke all on function private.document_limit_bytes() from public;
revoke all on function private.document_used_bytes() from public;
grant execute on function private.document_animal_id(text) to authenticated;
grant execute on function private.document_limit_bytes() to authenticated;
grant execute on function private.document_used_bytes() to authenticated;

create policy animal_documents_files_select_tutor on storage.objects
  for select to authenticated
  using (
    bucket_id = 'animal-documents'
    and private.has_active_bond(private.document_animal_id(name), array['tutor']::public.bond_kind[])
  );

-- Al subir aún no se sabe el tamaño: aquí se exige tener espacio y al
-- registrar el documento se comprueba el total. Sin política de UPDATE.
create policy animal_documents_files_insert_tutor on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'animal-documents'
    and private.has_active_bond(private.document_animal_id(name), array['tutor']::public.bond_kind[])
    and (select private.document_used_bytes()) < (select private.document_limit_bytes())
  );

create policy animal_documents_files_delete_tutor on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'animal-documents'
    and private.has_active_bond(private.document_animal_id(name), array['tutor']::public.bond_kind[])
  );

-- -----------------------------------------------------------------------------
-- 4. Reglas compartidas por las funciones
-- -----------------------------------------------------------------------------
create function private.animal_documents_before_write()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.title := nullif(btrim(new.title), '');
  new.provider := nullif(btrim(new.provider), '');
  new.updated_at := now();

  if new.issued_precision = 'month' then
    new.issued_on := date_trunc('month', new.issued_on)::date;
  elsif new.issued_precision = 'year' then
    new.issued_on := date_trunc('year', new.issued_on)::date;
  end if;
  -- El día más adelantado del planeta (UTC+14), igual que en el expediente.
  if new.issued_on > (now() at time zone 'Pacific/Kiritimati')::date then
    raise exception 'La fecha del documento no puede estar en el futuro' using errcode = '22008';
  end if;

  if new.record_id is not null and not exists (
    select 1 from public.health_records r where r.id = new.record_id and r.animal_id = new.animal_id
  ) or new.treatment_id is not null and not exists (
    select 1 from public.treatments t where t.id = new.treatment_id and t.animal_id = new.animal_id
  ) then
    raise exception 'El registro no es de este animal' using errcode = '23503';
  end if;
  return new;
end;
$$;

revoke all on function private.animal_documents_before_write() from public;

create trigger animal_documents_before_write
  before insert or update on public.animal_documents
  for each row execute function private.animal_documents_before_write();

-- Agrega al final las hojas ya subidas. Quien llama ya comprobó el permiso.
create function private.attach_document_files(p_document_id uuid, p_animal_id uuid, p_files uuid[])
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_last integer;
  v_count integer;
  v_new integer := coalesce(array_length(p_files, 1), 0);
  v_added integer;
begin
  if v_new = 0 then
    raise exception 'El documento necesita al menos una hoja' using errcode = '22023';
  end if;

  -- Dos a la vez de la misma persona no pueden pasar juntas del límite.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended((select auth.uid())::text, 4));
  if private.document_used_bytes() > private.document_limit_bytes() then
    raise exception 'No queda espacio para más documentos' using errcode = 'PT413';
  end if;

  select coalesce(max(f.position), 0), count(*) into v_last, v_count
  from public.animal_document_files f where f.document_id = p_document_id;
  if v_count + v_new > 10 then
    raise exception 'Un documento tiene hasta 10 hojas' using errcode = 'PT409';
  end if;

  insert into public.animal_document_files (id, document_id, position, is_pdf, bytes)
  select n.id, p_document_id, v_last + n.ord, o.name like '%.pdf', (o.metadata ->> 'size')::integer
  from unnest(p_files) with ordinality as n (id, ord)
  join storage.objects o
    on o.bucket_id = 'animal-documents'
    and o.name in (
      p_animal_id::text || '/' || n.id::text || '/hoja.webp',
      p_animal_id::text || '/' || n.id::text || '/archivo.pdf'
    );
  get diagnostics v_added = row_count;
  if v_added <> v_new then
    raise exception 'Falta subir una hoja' using errcode = 'P0002';
  end if;
end;
$$;

revoke all on function private.attach_document_files(uuid, uuid, uuid[]) from public;

-- Animal de un documento, bloqueado para escribir; error si no es tutor.
create function private.lock_document(p_document_id uuid)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_animal uuid;
begin
  select d.animal_id into v_animal from public.animal_documents d where d.id = p_document_id for update;
  -- Ajeno o inexistente: la misma respuesta.
  if v_animal is null or not private.has_active_bond(v_animal, array['tutor']::public.bond_kind[]) then
    raise exception 'No encontramos este documento' using errcode = '42501';
  end if;
  return v_animal;
end;
$$;

revoke all on function private.lock_document(uuid) from public;

-- -----------------------------------------------------------------------------
-- 5. Funciones públicas (único camino de escritura)
-- -----------------------------------------------------------------------------
-- Si ya hay cartilla, las hojas nuevas se le agregan y se devuelve la misma.
create function public.add_document(
  p_animal_id uuid,
  p_kind public.document_kind,
  p_files uuid[],
  p_title text default null,
  p_issued_on date default null,
  p_issued_precision public.date_precision default null,
  p_provider text default null,
  p_record_id uuid default null,
  p_treatment_id uuid default null
)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if not private.has_active_bond(p_animal_id, array['tutor']::public.bond_kind[]) then
    raise exception 'No encontramos este animal' using errcode = '42501';
  end if;
  perform 1 from public.animals a where a.id = p_animal_id for update;

  if p_kind = 'vaccination_card' then
    update public.animal_documents d set updated_at = now()
    where d.animal_id = p_animal_id and d.kind = 'vaccination_card'
    returning d.id into v_id;
  end if;
  if v_id is null then
    insert into public.animal_documents
      (animal_id, kind, title, issued_on, issued_precision, provider, record_id, treatment_id, created_by)
    values (p_animal_id, p_kind, p_title, p_issued_on, p_issued_precision, p_provider, p_record_id,
            p_treatment_id, private.current_party_id())
    returning id into v_id;
  end if;

  perform private.attach_document_files(v_id, p_animal_id, p_files);
  return v_id;
end;
$$;

create function public.add_document_files(p_document_id uuid, p_files uuid[])
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_animal uuid := private.lock_document(p_document_id);
begin
  perform private.attach_document_files(p_document_id, v_animal, p_files);
  update public.animal_documents set updated_at = now() where id = p_document_id;
end;
$$;

-- Guarda todos los datos tal como quedan en el formulario (nulo = sin dato).
create function public.update_document(
  p_document_id uuid,
  p_kind public.document_kind,
  p_title text default null,
  p_issued_on date default null,
  p_issued_precision public.date_precision default null,
  p_provider text default null,
  p_record_id uuid default null,
  p_treatment_id uuid default null
)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform private.lock_document(p_document_id);
  update public.animal_documents
  set kind = p_kind, title = p_title, issued_on = p_issued_on, issued_precision = p_issued_precision,
      provider = p_provider, record_id = p_record_id, treatment_id = p_treatment_id
  where id = p_document_id;
exception
  when unique_violation then
    raise exception 'Este animal ya tiene cartilla' using errcode = 'PT409';
end;
$$;

create function public.delete_document_file(p_document_id uuid, p_file_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform private.lock_document(p_document_id);
  delete from public.animal_document_files f where f.id = p_file_id and f.document_id = p_document_id;
  if not found then
    raise exception 'La hoja no existe' using errcode = 'P0002';
  end if;
  if not exists (select 1 from public.animal_document_files f where f.document_id = p_document_id) then
    raise exception 'Es su única hoja: elimina el documento' using errcode = '55000';
  end if;
  update public.animal_documents set updated_at = now() where id = p_document_id;
end;
$$;

-- El registro o tratamiento relacionado no cambia.
create function public.delete_document(p_document_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform private.lock_document(p_document_id);
  delete from public.animal_documents where id = p_document_id;
end;
$$;

create function public.document_usage()
returns table (used_bytes bigint, limit_bytes bigint)
language sql
stable
security definer
set search_path = ''
as $$ select private.document_used_bytes(), private.document_limit_bytes(); $$;

comment on function public.add_document is
  'Registra un documento con sus hojas ya subidas; si es cartilla y ya existe, se las agrega.';
comment on function public.delete_document_file is 'Quita una hoja; la app borra después sus archivos.';
comment on function public.delete_document is 'Elimina un documento; la app borra después sus archivos.';
comment on function public.document_usage is 'Espacio de documentos usado y disponible de la persona de la sesión.';

revoke all on function public.add_document(uuid, public.document_kind, uuid[], text, date, public.date_precision, text, uuid, uuid)
  from public, anon, authenticated;
revoke all on function public.add_document_files(uuid, uuid[]) from public, anon, authenticated;
revoke all on function public.update_document(uuid, public.document_kind, text, date, public.date_precision, text, uuid, uuid)
  from public, anon, authenticated;
revoke all on function public.delete_document_file(uuid, uuid) from public, anon, authenticated;
revoke all on function public.delete_document(uuid) from public, anon, authenticated;
revoke all on function public.document_usage() from public, anon, authenticated;
grant execute on function public.add_document(uuid, public.document_kind, uuid[], text, date, public.date_precision, text, uuid, uuid)
  to authenticated;
grant execute on function public.add_document_files(uuid, uuid[]) to authenticated;
grant execute on function public.update_document(uuid, public.document_kind, text, date, public.date_precision, text, uuid, uuid)
  to authenticated;
grant execute on function public.delete_document_file(uuid, uuid) to authenticated;
grant execute on function public.delete_document(uuid) to authenticated;
grant execute on function public.document_usage() to authenticated;

-- -----------------------------------------------------------------------------
-- 6. RLS: solo lee el tutor vigente
-- -----------------------------------------------------------------------------
alter table public.animal_documents enable row level security;
alter table public.animal_document_files enable row level security;
revoke all on public.animal_documents, public.animal_document_files from anon, authenticated;
grant select on public.animal_documents, public.animal_document_files to authenticated;

create policy animal_documents_select_tutor on public.animal_documents
  for select to authenticated
  using (private.has_active_bond(animal_id, array['tutor']::public.bond_kind[]));

-- Las hojas se ven si se ve su documento (la subconsulta aplica su política).
create policy animal_document_files_select on public.animal_document_files
  for select to authenticated
  using (exists (select 1 from public.animal_documents d where d.id = document_id));
