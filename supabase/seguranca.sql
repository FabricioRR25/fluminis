-- Limites por conta, apagar a própria conta e mensagens sobre privacidade.
-- Rode no SQL Editor do Supabase, depois de esquema.sql e mensagens.sql e antes de publicar a versão do site que usa isto.
-- Pode ser executado de novo sem perder dados. No fim, a linha de conferência precisa mostrar true nas três colunas.

-- Um registro de verdade tem perto de 1 KB. "not valid": vale para o que for gravado daqui em diante.
alter table public.registros drop constraint if exists registros_tamanho;
alter table public.registros add constraint registros_tamanho
  check (char_length(id) <= 100 and octet_length(dados::text) <= 65536) not valid;

-- Até 20 mil registros e 10 MB por conta: anos de uso, sem uma conta só encher o banco de todos.
create or replace function public.limitar_registros() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  quem uuid := auth.uid();
begin
  -- Sem conta é o SQL Editor.
  if quem is null then
    return null;
  end if;
  -- Um por vez para a mesma conta: envios ao mesmo tempo não passam juntos pela soma.
  perform pg_advisory_xact_lock(hashtextextended('registros:' || quem::text, 0));
  if (select count(*) > 20000 or coalesce(sum(pg_column_size(dados)), 0) > 10485760 from public.registros where usuario = quem) then
    raise exception 'limite de registros' using errcode = 'P0006';
  end if;
  return null;
end;
$$;
revoke execute on function public.limitar_registros() from public, anon, authenticated;

drop trigger if exists registros_limite on public.registros;
create trigger registros_limite after insert or update on public.registros
  for each statement execute function public.limitar_registros();

-- Apaga a conta de quem chama e, em cascata, os registros e as mensagens dela. Só nos 10 minutos depois de digitar a senha:
-- um aparelho esquecido aberto não basta.
create or replace function public.apagar_conta() returns void
language plpgsql security definer set search_path = '' as $$
declare
  quem uuid := auth.uid();
  senha_em bigint;
begin
  select max((m ->> 'timestamp')::bigint) into senha_em
  from jsonb_array_elements(coalesce(auth.jwt() -> 'amr', '[]'::jsonb)) as m
  where m ->> 'method' = 'password';
  if quem is null or senha_em is null or senha_em < extract(epoch from now()) - 600 then
    raise exception 'digite a senha de novo' using errcode = 'P0007';
  end if;
  delete from auth.users where id = quem;
end;
$$;
revoke execute on function public.apagar_conta() from public, anon, authenticated;
grant execute on function public.apagar_conta() to authenticated;

alter table public.mensagens drop constraint if exists mensagens_assunto_check;
alter table public.mensagens add constraint mensagens_assunto_check check (assunto in ('exercicio', 'treino', 'privacidade'));

select
  exists (select 1 from pg_trigger where tgname = 'registros_limite') as limites,
  has_function_privilege('authenticated', 'public.apagar_conta()', 'execute')
    and not has_function_privilege('anon', 'public.apagar_conta()', 'execute') as apagar_conta,
  has_table_privilege(current_user, 'auth.users', 'delete') as pode_apagar;
