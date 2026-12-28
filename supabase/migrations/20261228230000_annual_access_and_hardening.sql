-- Acesso anual (pagamento único). Cada pagamento aprovado vira uma linha.
create table public.access_passes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  mp_payment_id text not null unique,
  amount numeric(10,2) not null,
  starts_at timestamptz not null default now(),
  expires_at timestamptz not null,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);
create index access_passes_user_idx on public.access_passes (user_id, expires_at desc);

alter table public.access_passes enable row level security;
-- Só leitura do próprio acesso. Gravação apenas pelas funções do servidor.
create policy "Users can read own access" on public.access_passes
  for select to authenticated using (auth.uid() = user_id);
revoke insert, update, delete, truncate on public.access_passes from anon, authenticated;

create or replace function public.has_access() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.access_passes
    where user_id = auth.uid() and revoked_at is null and expires_at > now()
  );
$$;
revoke all on function public.has_access() from public, anon;
grant execute on function public.has_access() to authenticated, service_role;

-- Libera 12 meses. Repetir o mesmo pagamento não soma nada; renovar antes do
-- vencimento começa a contar no fim do acesso atual.
create or replace function public.grant_access(p_user uuid, p_payment_id text, p_amount numeric)
returns timestamptz language plpgsql security definer set search_path = '' as $$
declare
  v_start timestamptz;
  v_end timestamptz;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_user::text, 0));
  select expires_at into v_end from public.access_passes where mp_payment_id = p_payment_id;
  if found then return v_end; end if;
  select greatest(now(), coalesce(max(expires_at), now())) into v_start
    from public.access_passes where user_id = p_user and revoked_at is null;
  insert into public.access_passes (user_id, mp_payment_id, amount, starts_at, expires_at)
    values (p_user, p_payment_id, p_amount, v_start, v_start + interval '1 year')
    returning expires_at into v_end;
  return v_end;
end;
$$;
revoke all on function public.grant_access(uuid, text, numeric) from public, anon, authenticated;
grant execute on function public.grant_access(uuid, text, numeric) to service_role;

-- Sem acesso ativo, o banco recusa gravar (não basta esconder a tela).
create policy "Writes require active access" on public.custom_teams
  as restrictive for insert to authenticated with check (public.has_access());
create policy "Updates require active access" on public.custom_teams
  as restrictive for update to authenticated using (public.has_access());
create policy "Writes require active access" on public.saved_lineups
  as restrictive for insert to authenticated with check (public.has_access());
create policy "Updates require active access" on public.saved_lineups
  as restrictive for update to authenticated using (public.has_access());
create policy "Broadcasts require active access" on public.live_broadcasts
  as restrictive for insert to public with check (public.has_access());
create policy "Broadcast updates require active access" on public.live_broadcasts
  as restrictive for update to public using (public.has_access());

-- Logos: só imagem, até 2 MB, e cada conta só lista a própria pasta. O endereço
-- público de cada logo continua abrindo normalmente.
update storage.buckets
  set file_size_limit = 2097152,
      allowed_mime_types = array['image/png', 'image/jpeg', 'image/webp', 'image/gif']
  where id = 'team-logos';
drop policy "Anyone can view team logos" on storage.objects;
create policy "Users can list their team logos" on storage.objects
  for select to authenticated
  using (bucket_id = 'team-logos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "Logo uploads require active access" on storage.objects
  as restrictive for insert to authenticated
  with check (bucket_id <> 'team-logos' or public.has_access());

-- Tabelas do recurso antigo de elencos automáticos, que o app não usa mais.
drop policy "Authenticated users can create squad overrides" on public.squad_overrides;
drop policy "Authenticated users can read squad overrides" on public.squad_overrides;
drop policy "Authors can undo their own squad overrides" on public.squad_overrides;
drop policy "Authenticated users can read team squads" on public.team_squads;
drop policy "Authenticated users can read team api mappings" on public.team_api_mappings;

-- Quem assiste a uma transmissão busca só a do código que recebeu.
create or replace function public.get_broadcast(p_code text)
returns table (state jsonb, match_data jsonb)
language sql stable security definer set search_path = '' as $$
  select b.state::jsonb, b.match_data::jsonb
  from public.live_broadcasts b
  where b.share_code = p_code and b.is_active;
$$;
revoke all on function public.get_broadcast(text) from public;
grant execute on function public.get_broadcast(text) to anon, authenticated;

-- Limite de chamadas por conta, usado pelas funções de pagamento.
create table public.api_rate_limits (
  user_id uuid not null references auth.users(id) on delete cascade,
  bucket text not null,
  window_start timestamptz not null,
  hits integer not null default 1,
  primary key (user_id, bucket)
);
alter table public.api_rate_limits enable row level security;
revoke all on public.api_rate_limits from anon, authenticated;

create or replace function public.hit_rate_limit(p_user uuid, p_bucket text, p_max integer, p_window interval)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  v_hits integer;
begin
  insert into public.api_rate_limits as r (user_id, bucket, window_start)
    values (p_user, p_bucket, now())
  on conflict (user_id, bucket) do update set
    window_start = case when r.window_start < now() - p_window then now() else r.window_start end,
    hits = case when r.window_start < now() - p_window then 1 else r.hits + 1 end
  returning r.hits into v_hits;
  return v_hits <= p_max;
end;
$$;
revoke all on function public.hit_rate_limit(uuid, text, integer, interval) from public, anon, authenticated;
grant execute on function public.hit_rate_limit(uuid, text, integer, interval) to service_role;

-- Teto de tamanho para o que o navegador grava (os maiores registros atuais têm cerca de 6 KB).
alter table public.custom_teams add constraint custom_teams_size
  check (char_length(name) <= 80 and octet_length(players::text) <= 100000);
alter table public.saved_lineups add constraint saved_lineups_size
  check (char_length(team_name) <= 80 and octet_length(players::text) <= 100000);
alter table public.live_broadcasts add constraint live_broadcasts_size
  check (octet_length(state::text) <= 300000 and octet_length(match_data::text) <= 300000);
