-- Mensagens das pessoas para quem cuida do site. Rode no SQL Editor do Supabase; pode ser executado de novo sem perder dados.
-- Quem usa o site só envia. Só a conta marcada como dona (supabase/dono.sql) lê, marca como lida e apaga.

create table if not exists public.mensagens (
  id uuid primary key default gen_random_uuid(),
  usuario uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- Vem do acesso da pessoa, não do que o site manda: ninguém escreve em nome de outro.
  email text default (auth.jwt() ->> 'email'),
  assunto text not null check (assunto in ('exercicio', 'treino')),
  texto text not null check (char_length(btrim(texto)) between 1 and 1000),
  criada_em timestamptz not null default now(),
  lida_em timestamptz
);

alter table public.mensagens enable row level security;
revoke all on public.mensagens from anon, authenticated;
grant insert (assunto, texto) on public.mensagens to authenticated;
grant select, delete on public.mensagens to authenticated;
grant update (lida_em) on public.mensagens to authenticated;

create or replace function public.sou_dono() returns boolean
language sql stable set search_path = '' as $$
  select coalesce(auth.jwt() -> 'app_metadata' -> 'dono' = 'true'::jsonb, false);
$$;

drop policy if exists "enviar em nome proprio" on public.mensagens;
drop policy if exists "dono le" on public.mensagens;
drop policy if exists "dono marca" on public.mensagens;
drop policy if exists "dono apaga" on public.mensagens;
create policy "enviar em nome proprio" on public.mensagens for insert to authenticated
  with check ((select auth.uid()) = usuario);
create policy "dono le" on public.mensagens for select to authenticated using ((select public.sou_dono()));
create policy "dono marca" on public.mensagens for update to authenticated
  using ((select public.sou_dono())) with check ((select public.sou_dono()));
create policy "dono apaga" on public.mensagens for delete to authenticated using ((select public.sou_dono()));

-- Até 5 mensagens por pessoa em 24 horas, para ninguém encher a caixa nem gastar os e-mails do dia.
create or replace function public.limitar_mensagens() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- Uma por vez para a mesma pessoa: envios ao mesmo tempo não passam juntos pela contagem.
  perform pg_advisory_xact_lock(hashtextextended(new.usuario::text, 0));
  if (select count(*) from public.mensagens where usuario = new.usuario and criada_em > now() - interval '24 hours') >= 5 then
    raise exception 'limite de mensagens' using errcode = 'P0005';
  end if;
  return new;
end;
$$;
revoke execute on function public.limitar_mensagens() from public, anon, authenticated;

drop trigger if exists mensagens_limite on public.mensagens;
create trigger mensagens_limite before insert on public.mensagens
  for each row execute function public.limitar_mensagens();
