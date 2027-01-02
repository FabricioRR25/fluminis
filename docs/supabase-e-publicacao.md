# Supabase e publicação

Os nomes dos menus podem mudar. Confira na documentação oficial se algo não estiver onde está descrito.

## 1. Supabase (feito pelo usuário)
1. Crie um projeto em https://supabase.com e guarde a senha do banco. O site não usa essa senha.
2. No **SQL Editor**, cole e rode `supabase/esquema.sql`.
3. Em **Authentication**, prepare o cadastro aberto:
   - **Sign In / Providers**: permita novos cadastros. No provedor de e-mail, mantenha a confirmação de e-mail ligada e use senha mínima de 8 caracteres. O site conta com a confirmação: sem ela, avisa de um link que não chega.
   - **URL Configuration**: em *Site URL* e em *Redirect URLs*, coloque o endereço publicado completo, com a barra no fim (`https://usuario.github.io/repositorio/`). Para testar no computador, acrescente `http://localhost:5173/`.
   - **SMTP**: ligue um serviço de envio de e-mails. Sem ele, o Supabase [só envia para membros da equipe do projeto](https://supabase.com/docs/guides/auth/auth-smtp), e outras pessoas não conseguem confirmar a conta. A senha desse serviço fica só no painel do Supabase.
   - **Email Templates**: traduza os e-mails de confirmação e de nova senha, mantendo `{{ .ConfirmationURL }}`.
4. Copie `.env.example` para `.env.local` e preencha a URL do projeto e a chave **pública** (`publishable` ou `anon`).

A chave pública pode aparecer no site: quem protege os dados são as regras de acesso do `esquema.sql`. A chave secreta (`secret` ou `service_role`) ignora essas regras e nunca deve entrar nesta pasta, no GitHub nem no chat.

Projetos gratuitos podem ser pausados após um período sem uso. Os registros feitos enquanto isso ficam no aparelho e sobem quando o projeto for reativado.

## 2. GitHub Pages
1. Confirme que o repositório pode ser público: no plano gratuito do GitHub, o Pages exige isso.
2. Antes do primeiro envio, verifique que `git ls-files` não lista `dados/progresso.json` nem `.env.local`.
3. O fluxo está em `.github/workflows/publicar.yml`: a cada envio para `master`, testa, gera e publica `dist/`.
4. Cadastre `VITE_SUPABASE_URL` e `VITE_SUPABASE_CHAVE_PUBLICA` como variáveis do repositório.
5. Em **Settings > Pages**, escolha GitHub Actions como origem.
6. Confira se o endereço publicado é o mesmo da **URL Configuration** do Supabase.

O endereço fica em uma subpasta (`usuario.github.io/repositorio/`). O `base` relativo do Vite funciona em qualquer subpasta, e as rotas usam `#`, porque o Pages não redireciona endereços internos.

Para abrir sem internet, `scripts/sem-internet.mjs` gera um `sw.js` que guarda o site inteiro no aparelho. A versão nova é baixada em segundo plano e aparece na abertura seguinte; os registros ficam no IndexedDB e não são tocados.

### Ao publicar uma versão com lista nova no banco
Rode `supabase/esquema.sql` de novo no **SQL Editor antes** de publicar. A versão com o montador grava a lista `planos`; sem isso, o banco recusa e a sincronização para. O arquivo pode ser rodado de novo sem apagar dados.

## 3. Mensagens das pessoas para você
Tudo no **SQL Editor** do Supabase. A ordem importa. Nunca grave o seu e-mail nem a chave em um arquivo desta pasta.

1. **Ligar as mensagens.** Cole e rode `supabase/mensagens.sql`.
2. **Dizer que a conta dona é a sua.** Cole `supabase/dono.sql`, troque `e-mail-da-conta` pelo e-mail com que você entra no site e rode. O resultado precisa mostrar uma linha com `true`. Depois, saia e entre de novo no site: aparece **Conta > Mensagens**.

Só com isso as mensagens já chegam no site. Para receber também por e-mail:

3. **Criar a conta no [Resend](https://resend.com)**, que envia o e-mail, com o mesmo endereço em que você quer receber. Sem um domínio próprio, ele [só entrega para o e-mail da conta](https://resend.com/docs/knowledge-base/403-error-resend-dev-domain), que é o que precisamos. O plano gratuito envia [até 100 por dia](https://resend.com/docs/knowledge-base/account-quotas-and-limits).
4. **Criar a chave** no painel do Resend, em *API Keys*, com permissão só de envio.
5. **Guardar a chave e o endereço no cofre do Supabase.** Rode, com os seus dados no lugar dos exemplos:
   ```sql
   select vault.create_secret('sua-chave-do-resend', 'resend_chave');
   select vault.create_secret('seu-email', 'email_do_dono');
   ```
6. **Ligar o aviso.** Cole e rode `supabase/aviso-por-email.sql`.
7. **Testar.** No site, mande uma mensagem em "Pedir ajuda com o treino". Se não chegar, olhe o spam e depois rode `select status_code, content from net._http_response order by created desc limit 3;`, que mostra a resposta do Resend.

## 4. Limites e apagar a conta
Cole e rode `supabase/seguranca.sql` no **SQL Editor**, depois de `esquema.sql` e `mensagens.sql` e **antes** de publicar a versão que usa isto. O resultado precisa mostrar `true` nas três colunas. Ele:
- recusa registro maior que 64 KB e conta com mais de 20 mil registros ou 10 MB, para uma conta só não encher o banco de todos;
- liga "Apagar minha conta";
- aceita as mensagens sobre dados pessoais.

Se o site publicado usar um endereço novo do Supabase, gere o site de novo: a página só aceita falar com o endereço que estava em `VITE_SUPABASE_URL` (`scripts/protecao.mjs`).

## 5. Conferência
- Uma conta de teste é criada com o aceite e depois apagada em **Conta > Privacidade**; em *Authentication > Users* ela some.
- `dist/` não contém `progresso.json` nem chave secreta.
- Uma conta nova, com e-mail de fora da equipe, recebe o link, confirma, entra e preenche o perfil. "Esqueci a senha" troca a senha.
- Duas contas diferentes não veem os dados uma da outra.
- Sem entrar na conta, consultar `registros` com a chave pública é negado.
- Uma conta comum não vê **Conta > Mensagens**, e consultar `mensagens` com o acesso dela não devolve nada.
- Os dados pertencem ao endereço em que foram gravados: o que estiver só em `localhost` aparece no site publicado depois de sincronizar.
