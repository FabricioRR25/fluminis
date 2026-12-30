# Supabase e publicação

Os nomes dos menus podem mudar. Confira na documentação oficial se algo não estiver onde está descrito.

## 1. Supabase (feito pelo usuário)
1. Crie um projeto em https://supabase.com e guarde a senha do banco. O site não usa essa senha.
2. No **SQL Editor**, cole e rode `supabase/esquema.sql`.
3. Em **Authentication**, crie seu usuário com e-mail e senha e desative novos cadastros.
4. Copie `.env.example` para `.env.local` e preencha a URL do projeto e a chave **pública** (`publishable` ou `anon`).

A chave pública pode aparecer no site: quem protege os dados são as regras de acesso do `esquema.sql`. A chave secreta (`secret` ou `service_role`) ignora essas regras e nunca deve entrar nesta pasta, no GitHub nem no chat.

Projetos gratuitos podem ser pausados após um período sem uso. Os registros feitos enquanto isso ficam no aparelho e sobem quando o projeto for reativado.

## 2. GitHub Pages
1. Confirme que o repositório pode ser público: no plano gratuito do GitHub, o Pages exige isso.
2. Antes do primeiro envio, verifique que `git ls-files` não lista `dados/progresso.json` nem `.env.local`.
3. Crie o fluxo do GitHub Actions que testa, gera e publica `dist/`, com as versões atuais das ações oficiais.
4. Cadastre `VITE_SUPABASE_URL` e `VITE_SUPABASE_CHAVE_PUBLICA` como variáveis do repositório.
5. Em **Settings > Pages**, escolha GitHub Actions como origem.
6. No Supabase, informe o endereço publicado como URL do site.

O endereço fica em uma subpasta (`usuario.github.io/repositorio/`). Configure `base` no Vite e use rotas com `#`, porque o Pages não redireciona endereços internos.

## 3. Conferência
- `dist/` não contém `progresso.json` nem chave secreta.
- Sem entrar na conta, consultar `registros` com a chave pública é negado.
- Os dados pertencem ao endereço em que foram gravados: o que estiver só em `localhost` aparece no site publicado depois de sincronizar.
