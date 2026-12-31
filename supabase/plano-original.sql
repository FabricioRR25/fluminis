-- Libera o plano original do site para uma conta. Rode no SQL Editor do Supabase, com o e-mail da conta no lugar indicado.
-- Não grave o e-mail neste arquivo: o repositório é público.
-- A opção aparece em Conta > Meu treino > Refazer meu treino em até 1 hora, ou ao sair e entrar de novo.
update auth.users
set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"plano_original": true}'::jsonb
where email = 'e-mail-da-conta'
returning email, raw_app_meta_data -> 'plano_original' as liberado;
