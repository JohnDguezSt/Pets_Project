-- =============================================================================
-- Contacto de emergencia y «Lo que hay que saber» (pedido 2026-12-29)
--
-- Solo agrega: una columna opcional en `animals`, una tabla y una función.
-- No cambia ni borra datos.
--
--   * «Lo que hay que saber» es cómo tratar a la mascota en el día a día. Lo de
--     salud va en sus antecedentes (animal_conditions).
--   * Hasta dos contactos por mascota. Son datos de otra persona: solo los lee
--     quien tiene un vínculo vigente con la mascota y solo los cambia su tutor.
--     Nada los hace públicos; si un día salen en una placa con código, será con
--     un permiso explícito y aparte.
-- =============================================================================

alter table public.animals
  add column handling_notes text,
  -- Se permiten saltos de línea; ningún otro carácter de control.
  add constraint animals_handling_notes_valid check (
    handling_notes is null
    or (
      char_length(handling_notes) between 1 and 300
      and handling_notes ~ '[^[:space:]]'
      and translate(handling_notes, E'\n', '') !~ '[[:cntrl:]]'
    )
  );

comment on column public.animals.handling_notes is
  'Lo que hay que saber para tratarla en el día a día; lo de salud va en animal_conditions. Nulo = sin registrar.';

-- Leer ya está permitido por la política animals_select_bonded (vínculo vigente);
-- editar, solo por animals_update_tutor.
grant update (handling_notes) on public.animals to authenticated;

create table public.animal_emergency_contacts (
  animal_id uuid not null references public.animals (id) on delete cascade,
  -- 1 = a quién llamar primero.
  position smallint not null,
  name text not null,
  -- Quién es: «Mi hermana», «Vecino».
  relation text,
  phone text not null,
  updated_at timestamptz not null default now(),
  primary key (animal_id, position),
  constraint animal_emergency_contacts_position_valid check (position in (1, 2)),
  constraint animal_emergency_contacts_name_valid check (private.is_line(name, 80)),
  constraint animal_emergency_contacts_relation_valid check (private.is_line(relation, 40)),
  constraint animal_emergency_contacts_phone_valid check (
    private.is_line(phone, 30) and phone ~ '^[0-9+*#() .-]+$' and phone ~ '[0-9]'
  )
);

comment on table public.animal_emergency_contacts is
  'A quién llamar si su tutor no puede atender a la mascota. Privado: solo con vínculo vigente.';

alter table public.animal_emergency_contacts enable row level security;
revoke all on public.animal_emergency_contacts from public, anon, authenticated;
grant select on public.animal_emergency_contacts to authenticated;

create policy animal_emergency_contacts_select_bonded on public.animal_emergency_contacts
  for select to authenticated
  using (private.has_active_bond(animal_id));

-- Reemplaza los contactos de un animal activo propio: [{name, relation, phone}], en orden.
create function public.set_emergency_contacts(p_animal_id uuid, p_contacts jsonb)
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
    raise exception 'Solo para un animal activo' using errcode = '55000';
  end if;
  if p_contacts is null or pg_catalog.jsonb_typeof(p_contacts) <> 'array' or pg_catalog.jsonb_array_length(p_contacts) > 2 then
    raise exception 'Se esperaban hasta dos contactos' using errcode = '22023';
  end if;
  delete from public.animal_emergency_contacts c where c.animal_id = p_animal_id;
  insert into public.animal_emergency_contacts (animal_id, position, name, relation, phone)
  select p_animal_id, e.place::smallint,
    private.clean_text(e.value ->> 'name'), private.clean_text(e.value ->> 'relation'), private.clean_text(e.value ->> 'phone')
  from pg_catalog.jsonb_array_elements(p_contacts) with ordinality as e (value, place);
end;
$$;

comment on function public.set_emergency_contacts is
  'Guarda los contactos de emergencia de un animal activo propio; reemplaza los anteriores.';

revoke all on function public.set_emergency_contacts(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.set_emergency_contacts(uuid, jsonb) to authenticated;

-- La API vuelve a leer el esquema.
notify pgrst, 'reload schema';
