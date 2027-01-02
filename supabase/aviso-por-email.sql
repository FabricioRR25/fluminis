-- Avisa por e-mail quando chega uma mensagem. Opcional: sem isto, as mensagens aparecem só no site.
-- Rode no SQL Editor do Supabase, depois de supabase/mensagens.sql. O passo a passo está em docs/supabase-e-publicacao.md.
-- A chave e o e-mail ficam no cofre do Supabase (Vault). Nunca grave os dois neste arquivo: o repositório é público.

create extension if not exists pg_net;

create or replace function public.avisar_dono() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  chave text;
  destino text;
begin
  select decrypted_secret into chave from vault.decrypted_secrets where name = 'resend_chave';
  select decrypted_secret into destino from vault.decrypted_secrets where name = 'email_do_dono';
  if chave is null or destino is null then
    return null;
  end if;
  perform net.http_post(
    url := 'https://api.resend.com/emails',
    headers := jsonb_build_object('Authorization', 'Bearer ' || chave, 'Content-Type', 'application/json'),
    body := jsonb_strip_nulls(jsonb_build_object(
      'from', 'Fluminis <onboarding@resend.dev>',
      'to', jsonb_build_array(destino),
      'reply_to', new.email,
      'subject', case new.assunto when 'exercicio' then 'Fluminis: falta um exercício' when 'privacidade' then 'Fluminis: dados pessoais' else 'Fluminis: pedido de treino' end,
      'text', new.texto || E'\n\nDe: ' || coalesce(new.email, 'sem e-mail') || E'\nTambém está em Conta > Mensagens, no site.'
    ))
  );
  return null;
exception when others then
  -- O e-mail é só o aviso: se ele falhar, a mensagem continua salva.
  raise warning 'aviso por e-mail não enviado: %', sqlerrm;
  return null;
end;
$$;
revoke execute on function public.avisar_dono() from public, anon, authenticated;

drop trigger if exists mensagens_aviso on public.mensagens;
create trigger mensagens_aviso after insert on public.mensagens
  for each row execute function public.avisar_dono();
