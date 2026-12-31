-- Marca a sua conta como a que lê as mensagens do site. Rode no SQL Editor do Supabase, com o seu e-mail no lugar indicado.
-- Não grave o e-mail neste arquivo: o repositório é público.
-- A lista aparece em Ajustes > Mensagens em até 1 hora, ou ao sair e entrar de novo.
update auth.users
set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"dono": true}'::jsonb
where email = 'e-mail-da-conta'
returning email, raw_app_meta_data -> 'dono' as liberado;
