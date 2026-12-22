-- Raza, señas particulares y microchip: alta, normalización, validación y
-- aislamiento entre personas.
begin;
select plan(20);

insert into auth.users (id, email) values
  ('a0000000-0000-4000-8000-00000000000a', 'ana@example.test'),
  ('b0000000-0000-4000-8000-00000000000b', 'beto@example.test');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "a0000000-0000-4000-8000-00000000000a", "role": "authenticated"}', true);

select lives_ok(
  $$ select set_config('tests.luna', public.create_animal(
       p_name => 'Luna',
       p_taxon_id => (select id from public.taxa where slug = 'perro'),
       p_breed => '  Mestizo ',
       p_distinguishing_marks => E'  Mancha blanca\nOreja doblada \n',
       p_microchip => '900-0000 00123456'
     )::text, true) $$,
  'Ana registra a Luna con raza, señas y microchip'
);
select results_eq(
  $$ select breed, distinguishing_marks, microchip from public.animals where id = current_setting('tests.luna')::uuid $$,
  $$ values ('Mestizo'::text, E'Mancha blanca\nOreja doblada'::text, '900000000123456'::text) $$,
  'Se guardan recortados y el microchip sin separadores'
);

select lives_ok(
  $$ select set_config('tests.michi', public.create_animal('Michi', (select id from public.taxa where slug = 'gato'))::text, true) $$,
  'La llamada anterior, sin los datos nuevos, sigue funcionando'
);
select results_eq(
  $$ select breed, distinguishing_marks, microchip from public.animals where id = current_setting('tests.michi')::uuid $$,
  $$ values (null::text, null::text, null::text) $$,
  'Lo no registrado queda nulo'
);

-- Edición.
select lives_ok(
  $$ update public.animals set breed = 'Siamés', distinguishing_marks = 'Ojos azules', microchip = 'ab12cd34e'
     where id = current_setting('tests.michi')::uuid $$,
  'La tutora edita los tres datos'
);
select is(
  (select microchip from public.animals where id = current_setting('tests.michi')::uuid),
  'AB12CD34E', 'Un chip antiguo de 9 caracteres se guarda en mayúsculas'
);
select lives_ok(
  $$ update public.animals set microchip = '900000000123456' where id = current_setting('tests.michi')::uuid $$,
  'La base admite un microchip repetido (la app solo avisa)'
);
select lives_ok(
  $$ update public.animals set breed = '   ', distinguishing_marks = '', microchip = ' - ' where id = current_setting('tests.michi')::uuid $$,
  'Vaciar los datos es válido'
);
select results_eq(
  $$ select breed, distinguishing_marks, microchip from public.animals where id = current_setting('tests.michi')::uuid $$,
  $$ values (null::text, null::text, null::text) $$,
  'Vacío se guarda como nulo'
);

-- Validación.
select throws_ok(
  $$ update public.animals set microchip = '12345' where id = current_setting('tests.luna')::uuid $$,
  '23514', null, 'Microchip corto rechazado'
);
select throws_ok(
  $$ update public.animals set microchip = '90000000012345A' where id = current_setting('tests.luna')::uuid $$,
  '23514', null, 'Microchip de 15 caracteres con letras rechazado'
);
select throws_ok(
  $$ update public.animals set breed = repeat('a', 61) where id = current_setting('tests.luna')::uuid $$,
  '23514', null, 'Raza de 61 caracteres rechazada'
);
select throws_ok(
  $$ update public.animals set breed = E'Mes\ntizo' where id = current_setting('tests.luna')::uuid $$,
  '23514', null, 'Raza con salto de línea rechazada'
);
select lives_ok(
  $$ update public.animals set distinguishing_marks = repeat('a', 300) where id = current_setting('tests.luna')::uuid $$,
  'Señas de 300 caracteres aceptadas'
);
select throws_ok(
  $$ update public.animals set distinguishing_marks = repeat('a', 301) where id = current_setting('tests.luna')::uuid $$,
  '23514', null, 'Señas de 301 caracteres rechazadas'
);
select throws_ok(
  $$ update public.animals set distinguishing_marks = E'a\x07b' where id = current_setting('tests.luna')::uuid $$,
  '23514', null, 'Señas con caracteres de control rechazadas'
);

-- Beto: ni lee ni busca por microchip ni edita.
select set_config('request.jwt.claims', '{"sub": "b0000000-0000-4000-8000-00000000000b", "role": "authenticated"}', true);
select is_empty(
  $$ select id from public.animals where microchip = '900000000123456' $$,
  'Buscar el microchip de otra persona no devuelve nada'
);
select lives_ok(
  $$ select public.create_animal(p_name => 'Toby', p_taxon_id => (select id from public.taxa where slug = 'perro'),
       p_microchip => '900000000123456') $$,
  'Registrar un microchip que ya tiene otra cuenta no falla ni lo revela'
);
select is_empty(
  $$ update public.animals set microchip = null, breed = 'Robada' where id = current_setting('tests.luna')::uuid returning id $$,
  'Beto no edita los datos de Luna'
);
reset role;

select is(
  (select microchip from public.animals where id = current_setting('tests.luna')::uuid),
  '900000000123456', 'El microchip de Luna no cambió'
);

select * from finish();
rollback;
