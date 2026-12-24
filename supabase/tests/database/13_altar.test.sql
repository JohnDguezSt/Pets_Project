-- Altar: solo de un animal propio que falleció, con adornos conocidos; se va al
-- deshacer la despedida o al borrar al animal.
begin;
select plan(24);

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

select throws_ok($$ select public.set_altar(pg_temp.max(), 2) $$, '55000', null, 'Un animal activo no lleva altar');
select public.farewell_animal(pg_temp.max());
select throws_ok($$ select public.light_altar_candles(pg_temp.max()) $$, '55000', null, 'Sin altar no hay velas que encender');
select lives_ok(
  $$ select public.set_altar(pg_temp.max(), 2, 'cempasuchil', array['pelota', 'hueso', 'pelota'], array['papel_picado']) $$,
  'Se pone el altar');
select results_eq(
  $$ select candles::int, flowers, toys, details, candles_lit_at from public.animal_altars $$,
  $$ values (2, 'cempasuchil'::text, array['pelota', 'hueso'], array['papel_picado'], null::timestamptz) $$,
  'con sus adornos sin repetir y las velas apagadas');

select throws_ok($$ select public.set_altar(pg_temp.max(), 3) $$, '23514', null, 'Las velas son 0, 1, 2 o 4');
select throws_ok($$ select public.set_altar(pg_temp.max(), 1, 'rosa') $$, '23514', null, 'Solo flores conocidas');
select throws_ok($$ select public.set_altar(pg_temp.max(), 1, null, array['pelota', null]) $$, '23514', null,
  'Un juguete vacío no se guarda');
select throws_ok(
  $$ select public.set_altar(pg_temp.max(), 1, null, array['pelota', 'hueso', 'raton', 'cuerda']) $$,
  '23514', null, 'Hasta tres juguetes');
select throws_ok($$ select public.set_altar(pg_temp.max(), 1, null, '{}', array['globo']) $$, '23514', null,
  'Solo detalles conocidos');

select lives_ok($$ select public.light_altar_candles(pg_temp.max()) $$, 'Se encienden las velas');
select public.set_altar(pg_temp.max(), 4);
select isnt((select candles_lit_at from public.animal_altars), null, 'y siguen encendidas al cambiar los adornos');
select public.set_altar(pg_temp.max(), 0);
select is((select candles_lit_at from public.animal_altars), null, 'Sin velas no queda nada encendido');
select throws_ok($$ select public.light_altar_candles(pg_temp.max()) $$, '55000', null, 'ni se pueden encender');
select throws_ok($$ update public.animal_altars set candles = 1 $$, '42501', null, 'No se edita directamente');
select throws_ok($$ delete from public.animal_altars $$, '42501', null, 'ni se borra directamente');

select pg_temp.sesion('beto');
select is_empty($$ select 1 from public.animal_altars $$, 'Otra persona no ve el altar');
select throws_ok($$ select public.set_altar(pg_temp.max(), 1) $$, '42501', null, 'ni lo cambia');
select throws_ok($$ select public.light_altar_candles(pg_temp.max()) $$, '42501', null, 'ni enciende sus velas');
select throws_ok($$ select public.remove_altar(pg_temp.max()) $$, '42501', null, 'ni lo quita');

select pg_temp.sesion('ana');
select lives_ok($$ select public.remove_altar(pg_temp.max()) $$, 'Se puede quitar');
select is_empty($$ select 1 from public.animal_altars $$, 'y ya no está');
select public.set_altar(pg_temp.max(), 1);
select public.restore_animal(pg_temp.max());
select is_empty($$ select 1 from public.animal_altars $$, 'Deshacer la despedida quita el altar');

select public.farewell_animal(pg_temp.max());
select public.set_altar(pg_temp.max(), 1);
reset role;
select lives_ok($$ select private.delete_animal(pg_temp.max()) $$, 'Un animal con altar se puede borrar con la cuenta');
select is_empty($$ select 1 from public.animal_altars $$, 'y su altar se va con él');

select * from finish();
rollback;
