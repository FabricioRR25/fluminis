# Plano: login e cadastro

**Desenho:** `docs/superpowers/specs/2026-12-31-login-e-cadastro-design.md`
**Limites:** sem biblioteca nova; só a chave pública; nenhum dado pessoal em testes; alvos de toque de 48 px; textos em português.

- [x] **1. Chamadas e regras, com teste primeiro**
  - `nucleo/nuvem.mjs`: `criarConta(email, senha, retorno)`, `reenviar(email, retorno)`, `recuperar(email, retorno)`, `trocarSenha(acesso, senha)` e `lerRetorno(hash)` → `{ tipo: 'confirmado' | 'recuperar' | 'vencido', acesso? } | null`.
  - `nucleo/regras.mjs`: `perfilCompleto(perfil)`, `SENHA_MIN = 8` e `portaDeEntrada(...)` → `'nova-senha' | 'login' | 'buscando' | 'sem-dados' | 'perfil' | 'treinos'`.
- [x] **2. Conta (`src/conta.ts`)**: expõe as chamadas, os erros em português, `retorno` e `buscou`. O retorno é lido uma vez e apagado do endereço.
- [x] **3. Telas**: `src/telas/Entrada.tsx`; `App.tsx` separa a entrada das abas; `Inicio.tsx` vira só o perfil; Hoje e Calendário deixam de mostrá-lo.
- [x] **4. Documentos**: especificação, etapas e passo a passo do Supabase.
- [x] **5. Conferência no navegador**, com um Supabase simulado, em 360 px e 1280 px.

**Casos fáceis de esquecer:** acesso vencido sem internet na academia; falha de sincronização enquanto o perfil é digitado; link vencido ou aberto duas vezes; aparelho com dados de outra conta; e-mail já cadastrado.
