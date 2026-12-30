---
name: proxima-etapa
description: Constrói a próxima etapa pendente do aplicativo Treino 2027. Usar quando o usuário pedir para começar, continuar ou avançar a construção do aplicativo.
---

# Próxima etapa

1. Leia `docs/etapas.md` e pegue a primeira etapa sem marcação. Se o usuário indicou outra, avise o que ela pressupõe antes de seguir.
2. Leia a parte correspondente de `docs/especificacao.md`. Nas etapas de sincronização e publicação, leia também `docs/supabase-e-publicacao.md`; oriente o usuário a criar o projeto, a conta e a senha ele mesmo, e não peça para ver senhas nem a chave secreta.
3. Diga em poucas linhas o que vai ser construído. Pergunte só o que a especificação não responde e que muda o resultado.
4. Construa apenas essa etapa.
5. Confira o critério "Pronto quando" rodando de verdade: `npm test`, `npm run build` e o aplicativo aberto em largura de celular, quando houver como. Diga o que não conseguiu conferir, como o teste em um aparelho real, e peça ao usuário para testar.
6. Critério atendido: marque a caixa. Critério pendente de teste do usuário: deixe desmarcada e explique o que falta.
7. Termine dizendo como o usuário experimenta o que ficou pronto. Só faça commit ou publique se ele pedir.
