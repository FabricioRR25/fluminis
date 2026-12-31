# Treino 2027

Site pessoal para acompanhar um ano de emagrecimento com academia, corda e caminhada. É usado no navegador do PC e do celular, com os mesmos dados nos dois; na academia, muitas vezes sem internet. Dados no Supabase, site no GitHub Pages. Fale com o usuário em português do Brasil.

## Onde está cada coisa

| Arquivo | Conteúdo |
|---|---|
| `docs/especificacao.md` | O que o aplicativo faz, telas e formato dos dados |
| `docs/etapas.md` | Ordem de construção e critério de pronto de cada etapa |
| `docs/plano-de-treino.md` | O plano explicado para leitura |
| `dados/plano.json` | O plano em dados; é a fonte da verdade para o código |
| `dados/montador.json` | Perguntas, exercícios evitados e fases do montador; as fontes ficam em `docs/montador.md` |
| `dados/exercicios.json` | Guia de cada exercício: passos, erros, imagens e vídeo |
| `public/exercicios/` | Ilustrações e `CREDITOS.md` |
| `supabase/esquema.sql` | Tabela e regras de acesso do banco |
| `supabase/mensagens.sql`, `dono.sql`, `aviso-por-email.sql` | Mensagens das pessoas para quem cuida do site |
| `dados/progresso.json` | Dados pessoais do usuário; fora do Git |
| `dados/exemplo.json` | Dados fictícios para testes e telas de demonstração |
| `nucleo/regras.mjs` | Regras do plano, em funções puras e testadas |
| `nucleo/montador.mjs` | Das respostas ao plano próprio, por regras fixas |
| `nucleo/nuvem.mjs` | Chamadas ao Supabase; a ordem da sincronização e a sessão ficam em `src/conta.ts` |
| `src/` | O site: `App.tsx` tem as abas, `telas/` tem uma tela por arquivo |

## Comandos

- `npm run dev`: abre o site no computador, em modo de desenvolvimento
- `npm run build`: confere os tipos e gera o site em `dist/`
- `npm test`: testes das regras
- `npm run resumo`: resumo da semana a partir de `dados/progresso.json`
- `npm run resumo:exemplo`: o mesmo com dados fictícios

## Regras do projeto

1. **Privacidade.** Peso, medidas, dores e perfil ficam só em `dados/progresso.json`, no aparelho e no Supabase do usuário. Nunca coloque esses valores em código, testes, commits, documentação ou outros serviços. Em testes, use `dados/exemplo.json`.
2. **Uma regra, um lugar.** Fases, sugestão de carga, estagnação e tendência vêm de `nucleo/regras.mjs`. O aplicativo importa esse arquivo e não reescreve a lógica. Regra nova entra com teste.
3. **Chaves.** No código do site entra só a chave pública do Supabase, com as regras de acesso (RLS) sempre ligadas. Nunca peça, use ou grave a chave secreta (`secret` ou `service_role`) nem a senha do usuário. `.env.local` não vai para o Git.
4. **O plano é dado.** Exercícios, séries, tempos e fases vêm de `dados/plano.json`, nunca escritos direto nas telas. Ao mudar o plano, atualize também `docs/plano-de-treino.md`.
5. **Uma etapa por vez**, na ordem de `docs/etapas.md`. Só marque como pronta depois de conferir o critério.
6. **Simplicidade.** Sem servidor próprio e sem biblioteca nova quando poucas linhas resolvem.

## Limites de saúde

- Regra do montador só muda com fonte em `docs/montador.md`; o que for só prudência fica dito lá. As respostas da pessoa nunca são gravadas.
- O aplicativo registra e lembra; não dá diagnóstico nem prescreve dieta ou calorias.
- Dor no peito, tontura ou falta de ar fora do normal: a orientação é sempre parar e procurar atendimento de urgência.
- Não sugira aumentar carga ou corda quando houver dor registrada.
- Mostre a tendência do peso, não o sobe e desce diário. Nada de mensagens de culpa, punição por dia perdido ou meta de perda acima de 1 kg por semana.
