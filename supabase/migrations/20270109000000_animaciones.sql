-- Quitar las animaciones (pedido del responsable, 29 dic 2026): cada persona decide
-- en Cuenta → Apariencia. Sin elegir (null), la app sigue lo que pida su dispositivo.
alter table public.parties
  add column show_animations boolean;

grant update (show_animations) on public.parties to authenticated;

comment on column public.parties.show_animations is
  'Con o sin animaciones en la app, elegido en Cuenta. Null: lo que pida el dispositivo («reducir movimiento»).';

-- La API vuelve a leer el esquema.
notify pgrst, 'reload schema';
