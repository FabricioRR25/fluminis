---
name: registrar
description: Registra peso, cintura, treino, corda, caminhada ou dor em dados/progresso.json. Usar quando o usuário contar o que fez ou quanto pesou, como "pesei 98,4" ou "fiz o treino A, leg press 100 kg 3x8".
---

# Registrar

1. Leia `dados/progresso.json` e, para treinos, os ids dos exercícios em `dados/plano.json`. O formato está em `docs/especificacao.md`.
2. Se `perfil.dataInicio` for `null`, pergunte quando o programa começa e sugira uma segunda-feira. Ao mudar o perfil, atualize também `perfil.atualizadoEm`.
3. Converta o que o usuário disse:
   - Sem data, use o dia de hoje no fuso do computador (`date +%F`).
   - `3x8 com 100` vira três séries iguais.
   - Na corda, sem detalhes, use a fase atual do plano.
   - Se faltar carga ou repetição, pergunte. Nunca invente números.
4. Se já houver registro igual no mesmo dia, pergunte se é correção ou um novo. Na correção, altere o registro e atualize `atualizadoEm`.
5. Acrescente com `id` novo (`crypto.randomUUID()`) e `atualizadoEm` em UTC. Não altere outros registros. Para excluir, marque `"excluido": true`.
6. Rode `npm run -s resumo`, que também valida o arquivo. Corrija se apontar erro.
7. Responda em uma ou duas linhas com o que foi salvo e qualquer alerta. Se o site já estiver em uso, lembre que este arquivo é separado: para o registro aparecer lá, é preciso importar em Conta > Cópia de segurança. No dia a dia, o melhor é registrar direto no site.

Se o usuário relatar dor no peito, tontura ou falta de ar fora do normal, oriente primeiro a parar e procurar atendimento de urgência; registre depois.
