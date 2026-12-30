# Marcar o que foi feito e calendário

Aprovado pelo usuário em 30/12/2026.

**Para quê:** ver a constância no próprio site, sem anotar em outro lugar.

**O que faz**
- No começo, pede a data de início e sugere a próxima segunda-feira. Muda depois em Ajustes.
- Hoje: marca cada exercício; corda e caminhada têm uma marcação só. Tocar de novo desmarca.
- Calendário: mês atual, previsto e feito (completo ou em parte). Dias passados podem ser marcados; futuros são só consulta.
- A data vem do aparelho e muda sozinha à meia-noite e ao voltar ao site.
- Dia perdido aparece neutro.

**Fora:** carga e repetições (etapa 3), exportar e importar (etapa 2), sincronizar (etapa 6).

**Como guardar, opções avaliadas**
1. Coleção própria `feitos`, no formato do projeto. Escolhida: não inventa números e entra na cópia de segurança e na sincronização.
2. Criar um `treino` completo: exigiria carga e repetições.
3. Só no navegador, fora do formato: ficaria de fora da cópia e da sincronização.

**Decisões de construção**
- `id` é `feito-<data>-<tipo>`, para dois aparelhos não duplicarem o mesmo dia.
- `feitos` é opcional nos arquivos; os antigos continuam válidos na versão 1.
- No resumo da semana, um dia marcado em parte conta como dia de treino, como já acontece com treinos registrados.
