# Um plano por pessoa

Passo 2 de 4, na ordem aprovada em conversa em 31/12/2026. Prepara o site para o montador de treino. Quem não tem plano próprio continua no plano atual, sem mudança.

## Como funciona
- Cada pessoa pode ter planos próprios, cada um valendo a partir de uma data. Vale o mais recente até o dia mostrado; antes do primeiro, o plano padrão (`dados/plano.json`).
- Trocar de plano não muda o que o calendário mostra nos dias anteriores, nem os registros.
- As semanas e fases continuam contadas pela data de início do perfil.
- O plano próprio guarda só o que muda: os dias da semana, os treinos (de A a E) e, se quiser, as fases da academia. Nomes, guias, corda e textos vêm do padrão.

## Formato
Lista `planos`, igual às outras: `{ id: "plano-<data>", data, semana, treinos: { A: [{ id, bloco }] }, fases?, atualizadoEm }`. Assim sincroniza, exporta e importa sem código próprio.

## Caminhos considerados
- **Lista com data (escolhido):** preserva o passado e reaproveita a sincronização. Pede rodar `esquema.sql` de novo.
- **Dentro do perfil:** não mexe no banco, mas trocar de plano mudaria o passado, e editar o perfil em outro aparelho poderia desfazer a troca.
- **Guardar só as respostas e recalcular:** ocupa menos, mas uma regra corrigida mudaria treinos já feitos.

## Cuidados
- Um treino registrado com letra ou exercício fora do plano do dia continua válido. Antes, isso travaria a sincronização inteira.
- Exercício repetido em dois treinos fica no mesmo bloco, porque a sugestão de carga é por exercício.
- Ainda não há tela para criar planos: ela é o montador. Até lá, um plano só entra por importação.
