-- =============================================================================
-- Qué incluye una vacuna combinada (pedido el 26 dic 2026)
--
-- Solo aditiva: agrega una columna y reemplaza dos funciones privadas para que
-- la guarden. Las vacunas ya registradas quedan sin ese dato hasta que su tutor
-- lo complete.
--
-- Se guardan claves de la app («lepto», «rabies»); la lista vive en
-- src/domain/vaccines/schedule.ts.
-- =============================================================================

alter table public.health_record_vaccines
  add column components text[],
  add constraint health_record_vaccines_components_valid
    check (components is null or (pg_catalog.cardinality(components) > 0 and private.are_keys(components, 20)));

comment on column public.health_record_vaccines.components is
  'Qué incluye una vacuna combinada, según su tutor. Nulo: no se sabe o no aplica.';

-- Iguales a las de 20261231000000, más components.
create or replace function private.write_health_details(
  p_record_id uuid,
  p_kind public.health_record_kind,
  p_occurred_on date,
  p_details jsonb
)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_details jsonb := coalesce(p_details, '{}'::jsonb);
  v_next date;
begin
  if pg_catalog.jsonb_typeof(v_details) <> 'object' then
    raise exception 'Los detalles deben ser un objeto' using errcode = '22023';
  end if;

  if p_kind = 'vaccine' then
    v_next := (v_details ->> 'next_due_on')::date;
    if v_next is not null and v_next <= p_occurred_on then
      raise exception 'La próxima fecha debe ser posterior a la aplicación'
        using errcode = '22008';
    end if;

    insert into public.health_record_vaccines (record_id, vaccine_name, next_due_on, next_due_suggested, administered_by, components)
    values (
      p_record_id,
      private.clean_text(v_details ->> 'vaccine_name'),
      v_next,
      -- Sin fecha no hay nada sugerido.
      v_next is not null and coalesce((v_details ->> 'next_due_suggested')::boolean, false),
      private.clean_text(v_details ->> 'administered_by'),
      -- Una lista vacía es lo mismo que no saberlo.
      nullif(private.json_lines(v_details, 'components'), '{}')
    )
    on conflict (record_id) do update set
      vaccine_name = excluded.vaccine_name,
      next_due_on = excluded.next_due_on,
      next_due_suggested = excluded.next_due_suggested,
      administered_by = excluded.administered_by,
      components = excluded.components;

  elsif p_kind = 'weight' then
    insert into public.health_record_weights (record_id, value, unit, method)
    values (
      p_record_id,
      (v_details ->> 'value')::numeric,
      (v_details ->> 'unit')::public.weight_unit,
      (v_details ->> 'method')::public.weight_method
    )
    on conflict (record_id) do update set
      value = excluded.value,
      unit = excluded.unit,
      method = excluded.method;

  elsif p_kind::text = 'visit' then
    insert into public.health_record_visits (
      record_id, reason, detail, attended_by, instructions, questions, answers
    )
    values (
      p_record_id,
      (v_details ->> 'reason')::public.visit_reason,
      private.clean_text(v_details ->> 'detail'),
      private.clean_text(v_details ->> 'attended_by'),
      private.clean_text(v_details ->> 'instructions'),
      private.json_lines(v_details, 'questions', true),
      private.json_lines(v_details, 'answers', true)
    )
    on conflict (record_id) do update set
      reason = excluded.reason,
      detail = excluded.detail,
      attended_by = excluded.attended_by,
      instructions = excluded.instructions,
      questions = excluded.questions,
      answers = excluded.answers;
  end if;
  -- 'note': el texto vive en health_records.note.
end;
$$;

create or replace function private.health_record_snapshot(p_record_id uuid)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select pg_catalog.jsonb_build_object(
    'occurred_on', r.occurred_on,
    'occurred_precision', r.occurred_precision,
    'note', r.note,
    'updated_by', coalesce(r.updated_by, r.created_by),
    'updated_at', r.updated_at,
    'details', case r.kind::text
      when 'vaccine' then (
        select pg_catalog.jsonb_build_object(
          'vaccine_name', v.vaccine_name,
          'next_due_on', v.next_due_on,
          'next_due_suggested', v.next_due_suggested,
          'administered_by', v.administered_by,
          'components', v.components
        ) from public.health_record_vaccines v where v.record_id = r.id)
      when 'weight' then (
        select pg_catalog.jsonb_build_object('value', w.value, 'unit', w.unit, 'method', w.method)
        from public.health_record_weights w where w.record_id = r.id)
      when 'visit' then (
        select pg_catalog.to_jsonb(c) - 'record_id'
        from public.health_record_visits c where c.record_id = r.id)
      else '{}'::jsonb
    end
  )
  from public.health_records r
  where r.id = p_record_id;
$$;

-- La API vuelve a leer el esquema.
notify pgrst, 'reload schema';
