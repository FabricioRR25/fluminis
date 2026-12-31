-- Rode uma vez no SQL Editor do Supabase. Pode ser executado de novo sem perder dados.
-- Cada linha guarda um registro do progresso, igual ao formato de docs/especificacao.md.

create table if not exists public.registros (
  usuario uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null,
  colecao text not null,
  dados jsonb not null,
  atualizado_em timestamptz not null,
  primary key (usuario, id)
);

-- Fora do "create table" para também atualizar um banco criado antes de uma lista nova.
alter table public.registros drop constraint if exists registros_colecao_check;
alter table public.registros add constraint registros_colecao_check
  check (colecao in ('perfil', 'pesos', 'cinturas', 'treinos', 'cordas', 'caminhadas', 'feitos', 'planos'));

-- Cada pessoa só enxerga e altera as próprias linhas.
alter table public.registros enable row level security;
revoke all on public.registros from anon, authenticated;
grant select, insert, update, delete on public.registros to authenticated;

drop policy if exists "ler os proprios" on public.registros;
drop policy if exists "criar os proprios" on public.registros;
drop policy if exists "alterar os proprios" on public.registros;
drop policy if exists "apagar os proprios" on public.registros;
create policy "ler os proprios" on public.registros for select to authenticated
  using ((select auth.uid()) = usuario);
create policy "criar os proprios" on public.registros for insert to authenticated
  with check ((select auth.uid()) = usuario);
create policy "alterar os proprios" on public.registros for update to authenticated
  using ((select auth.uid()) = usuario) with check ((select auth.uid()) = usuario);
create policy "apagar os proprios" on public.registros for delete to authenticated
  using ((select auth.uid()) = usuario);

-- Um aparelho atrasado não sobrescreve um registro mais novo.
create or replace function public.manter_mais_novo() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.atualizado_em <= old.atualizado_em then
    return null;
  end if;
  return new;
end;
$$;

drop trigger if exists registros_mais_novo on public.registros;
create trigger registros_mais_novo before update on public.registros
  for each row execute function public.manter_mais_novo();
