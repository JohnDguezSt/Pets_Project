-- =============================================================================
-- Próxima fecha sugerida en las vacunas (maqueta aprobada el 26 dic 2026)
--
-- Solo aditiva: agrega una columna y reemplaza dos funciones privadas para que
-- la guarden. No cambia los datos existentes: las fechas ya anotadas quedan como
-- escritas por la persona.
--
-- La app puede proponer la próxima fecha según la vacuna; la persona la acepta o
-- escribe otra. Aquí se guarda si la aceptó, para decirlo siempre. El cálculo vive
-- en la app (src/domain/vaccines): la base no decide ninguna frecuencia.
-- =============================================================================

alter table public.health_record_vaccines
  add column next_due_suggested boolean not null default false,
  add constraint health_record_vaccines_suggested_has_date
    check (not next_due_suggested or next_due_on is not null);

comment on column public.health_record_vaccines.next_due_on is
  'Próxima fecha: la que escribió la persona o la que sugirió la app y la persona aceptó.';
comment on column public.health_record_vaccines.next_due_suggested is
  'La sugirió la app según la vacuna. Falso: la escribió la persona, como la indicó su veterinario.';

-- Iguales a las de 20261230000000, más next_due_suggested.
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

    insert into public.health_record_vaccines (record_id, vaccine_name, next_due_on, next_due_suggested, administered_by)
    values (
      p_record_id,
      private.clean_text(v_details ->> 'vaccine_name'),
      v_next,
      -- Sin fecha no hay nada sugerido.
      v_next is not null and coalesce((v_details ->> 'next_due_suggested')::boolean, false),
      private.clean_text(v_details ->> 'administered_by')
    )
    on conflict (record_id) do update set
      vaccine_name = excluded.vaccine_name,
      next_due_on = excluded.next_due_on,
      next_due_suggested = excluded.next_due_suggested,
      administered_by = excluded.administered_by;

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
          'administered_by', v.administered_by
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
