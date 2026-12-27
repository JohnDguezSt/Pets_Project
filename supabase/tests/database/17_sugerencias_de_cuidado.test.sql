-- Cómo vive y respuestas a lo sugerido: solo el tutor de un animal activo, solo por funciones.
begin;
select plan(20);

insert into auth.users (id, email) values
  ('a0000000-0000-4000-8000-00000000000a', 'ana@example.test'),
  ('b0000000-0000-4000-8000-00000000000b', 'beto@example.test');

create function pg_temp.sesion(p_who text) returns void language sql as $$
  select set_config('request.jwt.claims', jsonb_build_object(
    'sub', case p_who when 'ana' then 'a0000000-0000-4000-8000-00000000000a' else 'b0000000-0000-4000-8000-00000000000b' end,
    'role', 'authenticated')::text, true);
$$;
create function pg_temp.max() returns uuid language sql stable as $$ select current_setting('tests.max')::uuid $$;
grant execute on all functions in schema pg_temp to authenticated;

set local role authenticated;
select pg_temp.sesion('ana');
select set_config('tests.max', public.create_animal('Max', (select id from public.taxa where slug = 'perro'))::text, true);

select lives_ok($$ select public.set_care_profile(pg_temp.max(), array['parks', 'boarding', 'parks'], 'large') $$, 'Se guarda cómo vive');
select results_eq($$ select traits, size from public.animal_care_profiles $$, $$ values (array['boarding', 'parks'], 'large'::text) $$, 'sin repetidos');
select public.set_care_profile(pg_temp.max(), '{}');
select results_eq($$ select traits, size from public.animal_care_profiles $$, $$ values ('{}'::text[], null::text) $$, 'Lo nuevo reemplaza lo anterior');
select throws_ok($$ select public.set_care_profile(pg_temp.max(), array['Sale; a la calle']) $$, '23514', null, 'Solo claves, no texto libre');
select throws_ok($$ select public.set_care_profile(pg_temp.max(), array['parks', null]) $$, '23514', null, 'ni huecos');
select throws_ok($$ select public.set_care_profile(pg_temp.max(), '{}', 'enorme') $$, '23514', null, 'Solo tamaños conocidos');

select lives_ok($$ select public.answer_care(pg_temp.max(), 'vaccine_rabies', 'ask') $$, 'Se responde a una sugerencia');
select public.answer_care(pg_temp.max(), 'vaccine_rabies', 'done');
select results_eq($$ select item, answer::text from public.animal_care_answers $$, $$ values ('vaccine_rabies'::text, 'done'::text) $$, 'La última respuesta manda');
select throws_ok($$ select public.answer_care(pg_temp.max(), 'Rabia!', 'ask') $$, '23514', null, 'Solo claves');
select public.answer_care(pg_temp.max(), 'vaccine_rabies');
select is_empty($$ select 1 from public.animal_care_answers $$, 'Sin respuesta, vuelve a la lista');
select throws_ok($$ insert into public.animal_care_answers (animal_id, item, answer) values (pg_temp.max(), 'x', 'ask') $$, '42501', null, 'No se escribe directamente');
select throws_ok($$ update public.animal_care_profiles set size = 'small' $$, '42501', null, 'ni se edita');
select public.answer_care(pg_temp.max(), 'exam', 'ask');

select pg_temp.sesion('beto');
select is_empty($$ select 1 from public.animal_care_profiles $$, 'Otra persona no ve cómo vive');
select is_empty($$ select 1 from public.animal_care_answers $$, 'ni las respuestas');
select throws_ok($$ select public.set_care_profile(pg_temp.max(), '{}') $$, '42501', null, 'ni lo cambia');
select throws_ok($$ select public.answer_care(pg_temp.max(), 'exam', 'done') $$, '42501', null, 'ni responde');

select pg_temp.sesion('ana');
select public.farewell_animal(pg_temp.max());
select throws_ok($$ select public.answer_care(pg_temp.max(), 'exam', 'done') $$, '55000', null, 'Quien ya no está no recibe sugerencias');
select throws_ok($$ select public.set_care_profile(pg_temp.max(), '{}') $$, '55000', null, 'ni cambia cómo vivía');
reset role;
select lives_ok($$ select private.delete_animal(pg_temp.max()) $$, 'Se puede borrar con la cuenta');
select is_empty($$ select 1 from public.animal_care_answers $$, 'y sus respuestas se van con él');

select * from finish();
rollback;
