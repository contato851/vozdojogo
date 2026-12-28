-- APLICAR SOMENTE JUNTO COM A PUBLICAÇÃO do app que usa get_broadcast().
-- Antes disso, o site antigo depende da leitura pública para mostrar a transmissão.
drop policy "Anyone can view active broadcasts" on public.live_broadcasts;
create policy "Owners can view their broadcasts" on public.live_broadcasts
  for select to authenticated using (auth.uid() = user_id);
