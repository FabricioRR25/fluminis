# Fluminis

Base para criar, com o Claude Code, um site de acompanhamento de treino e peso, para usar no navegador do PC e do celular.

## Começar

Precisa do Node 20 ou mais novo e do Claude Code. No terminal, dentro desta pasta:

```bash
git init
npm test
claude
```

O `git init` permite desfazer mudanças. No Claude Code, digite:

| Comando | O que faz |
|---|---|
| `/proxima-etapa` | Constrói a próxima parte do site |
| `/registrar pesei 98,4` | Salva peso, treino, corda, caminhada ou dor |
| `/revisar-semana` | Resume a semana e sugere ajustes |

`/registrar` e `/revisar-semana` já funcionam antes de o site existir.

## Seus dados

Até a etapa 6, ficam em `dados/progresso.json` e no navegador. Depois, o site sincroniza com o seu Supabase, e o PC e o celular mostram a mesma coisa. O passo a passo está em `docs/supabase-e-publicacao.md`.

O Git ignora `dados/progresso.json` e `.env.local`. Não envie esses arquivos ao GitHub.

## Imagens e vídeos

O guia de todos os exercícios e da corda está em `dados/exercicios.json`. Para trocar um vídeo, mude `titulo` e `url`. Os créditos das ilustrações estão em `public/exercicios/CREDITOS.md`.

## Privacidade

O aviso que as pessoas leem está em `src/telas/Privacidade.tsx`. Ao mudar o que o site guarda ou com quem divide, atualize o texto e `VERSAO_DA_PRIVACIDADE` em `nucleo/regras.mjs`.

Ao usar os comandos, o Claude lê `dados/progresso.json` para responder.
