---
name: revisar-semana
description: Analisa a semana de treino e o progresso com base em dados/progresso.json. Usar quando o usuário pedir resumo, revisão da semana, como está o progresso ou o que ajustar no treino.
---

# Revisar a semana

1. Se o usuário já usa o site, peça para exportar em Conta > Cópia de segurança, no PC, e confirme que o arquivo exportado mais recente está em `dados/progresso.json`. Antes de substituir o atual, guarde uma cópia em `dados/backups/`.
2. Rode `npm run -s resumo`. Para uma semana passada, use `npm run -s resumo -- --hoje=AAAA-MM-DD` com o domingo daquela semana. Os números vêm do comando; não calcule de cabeça.
3. Leia as observações e dores do período no arquivo.
4. Responda de forma curta:
   - **Como foi:** cumprimento da semana e tendência do peso
   - **O que ajustar:** no máximo 2 mudanças, apoiadas nos dados
   - **Próxima semana:** cargas a aumentar e fase da corda
5. Se faltarem dados, diga o que falta em vez de concluir. Compare o peso com as metas do perfil pela tendência, nunca por uma pesagem isolada.

Mantenha tom direto e respeitoso, sem culpa por dia perdido. Não prescreva dieta, calorias ou remédio. Com alerta de dor, não proponha aumento de carga nem de corda. Só altere `dados/plano.json` se o usuário aprovar a mudança.
