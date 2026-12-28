-- Color y «a cuál se parece»: alta, edición, forma del valor y aislamiento.
begin;
select plan(9);

insert into auth.users (id, email) values
  ('a0000000-0000-4000-8000-00000000000a', 'ana@example.test'),
  ('b0000000-0000-4000-8000-00000000000b', 'beto@example.test');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a0000000-0000-4000-8000-00000000000a", "role": "authenticated"}', true);

select lives_ok(
  $$ select set_config('tests.luna', public.create_animal(
       p_name => 'Luna',
       p_taxon_id => (select id from public.taxa where slug = 'perro'),
       p_color => 'miel',
       p_looks_like => 'caidas'
     )::text, true) $$,
  'Ana registra a Luna con su color y a cuál se parece'
);
select results_eq(
  $$ select color, looks_like from public.animals where id = current_setting('tests.luna')::uuid $$,
  $$ values ('miel'::text, 'caidas'::text) $$,
  'Se guardan los dos'
);
select lives_ok(
  $$ select set_config('tests.michi', public.create_animal('Michi', (select id from public.taxa where slug = 'gato'))::text, true) $$,
  'La llamada anterior, sin los datos nuevos, sigue funcionando'
);
select results_eq(
  $$ select color, looks_like from public.animals where id = current_setting('tests.michi')::uuid $$,
  $$ values (null::text, null::text) $$,
  'Lo no registrado queda nulo'
);
select results_eq(
  $$ update public.animals set color = 'gris', looks_like = null where id = current_setting('tests.luna')::uuid returning color, looks_like $$,
  $$ values ('gris'::text, null::text) $$,
  'La tutora cambia el color y quita el parecido'
);
select throws_ok(
  $$ update public.animals set color = 'Miel <b>' where id = current_setting('tests.luna')::uuid $$,
  '23514', null, 'Un color que no es de la lista de la app se rechaza por su forma'
);
select throws_ok(
  $$ update public.animals set looks_like = '' where id = current_setting('tests.luna')::uuid $$,
  '23514', null, 'Un parecido vacío se rechaza'
);

-- Beto no edita ni lee a Luna.
select set_config('request.jwt.claims', '{"sub": "b0000000-0000-4000-8000-00000000000b", "role": "authenticated"}', true);
select is_empty(
  $$ update public.animals set color = 'negro' where id = current_setting('tests.luna')::uuid returning id $$,
  'Beto no cambia el color de Luna'
);
select is_empty(
  $$ select color from public.animals where id = current_setting('tests.luna')::uuid $$,
  'Beto no ve el color de Luna'
);
reset role;

select * from finish();
rollback;
