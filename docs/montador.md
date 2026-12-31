# Montador de treino

Perguntas com botões que terminam em um plano próprio. Usa regras fixas, sem IA, sem custo por uso e sem internet. As perguntas, os exercícios evitados, as fases e os textos estão em `dados/montador.json`; a lógica, em `nucleo/montador.mjs`. `testes/montador.test.mjs` percorre todas as combinações de respostas.

**Limite:** é informação geral, não prescrição. As regras ainda não foram revisadas por um profissional; antes de divulgar o site, peça a revisão de alguém de educação física ou fisioterapia, começando pelas listas `evitar` e `bloqueios`.

## Como decide
1. **Pode montar?** Menor de 18, gravidez ou parto nos últimos 6 meses: não monta. Sintoma, doença ou dor com sinal de alerta: só depois de avaliação médica.
2. **Ritmo.** 65 anos ou mais, dor ou liberação médica: início leve por 8 semanas e depois ritmo moderado, sem a fase de força. Quem está começando faz 4 semanas de adaptação. Os demais vão direto ao objetivo.
3. **Exercícios.** Cada treino pede movimentos (joelho, quadril, empurrar, puxar, centro do corpo). Entra o exercício permitido menos usado na semana; o evitado é trocado por outro do mesmo movimento.
4. **Aeróbico.** Corda só sem dor, sem restrição, antes dos 65 e com IMC abaixo de 30. Com IMC de 30 a menos de 40, a pessoa pode escolher a entrada gradual, abaixo. Nos outros casos, caminhada.
5. **"Quero corda".** Quem não teria corda no começo pode pedir. O site mostra por que não recomenda, com os motivos daquela pessoa, e só monta com corda se ela confirmar; o plano traz o aviso de novo. É uma escolha da pessoa, não uma recomendação. Os bloqueios do item 1 continuam valendo, e a dor registrada segue fazendo a corda voltar uma fase.

## Quantos dias por semana
| Dias | Divisão |
|---|---|
| 2 e 3 | Corpo inteiro, nunca em dias seguidos |
| 4 | Cima, baixo, cima, baixo |
| 5 | Cima com mais empurrar, baixo, cima com mais puxar, folga, baixo, cima com mais braço |

- Mais dias não querem dizer mais séries: em todos, cada movimento fica entre 4 e 12 séries por semana, em 2 dias ou mais, sem se repetir em dias seguidos, e há um dia inteiro de descanso. `testes/montador.test.mjs` confere isso em todas as combinações.
- Os exercícios só de braço e só de ombro ficam fora dessa conta: 2 séries cada, no bloco final, depois dos principais.
- Quem está começando pode escolher 4 ou 5, mas vê que 2 ou 3 já funcionam bem. Em casa, 4 e 5 pedem halteres: sem eles faltam exercícios para dividir.
- Nos planos de 5 dias, a corda fica nos dias de cima e no dia sem musculação, nunca nos dias de perna.

## Braços
- Bíceps e tríceps têm exercício próprio, de 2 séries de 12 a 15. Na academia, cada um aparece em pelo menos 2 dias por semana. Aos 65 ou mais, um por treino, alternado, porque o equilíbrio já ocupa um lugar.
- Vêm depois das puxadas e dos supinos, que já trabalham os braços. Por isso são poucas séries.
- Em casa sem halteres nem elástico não há bíceps; o plano avisa.

## Catálogo e trocas
São os exercícios comuns de academia, em `dados/plano.json`. O montador começa pelos mais simples; os outros entram pelo botão de trocar, entre os do mesmo movimento. Os que mexem uma articulação só (crucifixo, elevação lateral, cadeira abdutora) usam 10 a 15 repetições em qualquer bloco, pelo campo `alvo`.

## Entrada gradual na corda
| Etapa | O que faz | Para passar |
|---|---|---|
| 1. Preparo | Só caminhada | 8 semanas, 100 min ou mais em 3 das últimas 4, e 4 semanas sem dor |
| 2. Entrada | 2 dias de corda, de 4 vezes de 10 s a 6 vezes de 20 s; a caminhada continua | 10 semanas cumpridas, com os 2 dias, e 4 semanas sem dor |
| 3. Completa | A tabela de corda do plano original, 4 dias, com a caminhada diminuindo até sair | - |

- Nada muda só pela data: o site oferece a etapa seguinte e a pessoa confirma que está sem dor. A mudança vale na próxima segunda.
- Hoje e Conta > Meu treino mostram a data prevista para a etapa seguinte. Ela sai das mesmas condições da tabela, com o que já foi registrado e supondo o plano seguido dali em diante; dor ou caminhada parada empurram a data. É previsão, não promessa, e a tela diz isso.
- Dor ou 2 semanas sem pular fazem a corda voltar uma fase, como no plano original.
- Os números ficam em `corda.entrada`, no `dados/plano.json`.
- **É escolha prudente, sem estudo direto.** Um [ensaio com corredores iniciantes](https://doi.org/10.1136/bjsports-2012-091397) (R) não viu menos lesões com um preparo de 4 semanas; por isso o preparo não é promessa de proteção, e o que segura o avanço é a dor. O limite de IMC 40 também é nosso.
- Refazer o treino pelo montador recomeça da etapa 1.

As respostas não são gravadas nem enviadas. Só o plano é salvo, com a lista de exercícios permitidos para trocas, sem dizer por que algum ficou fora.

## Cadastrar o treino da academia
A pessoa responde às mesmas perguntas de saúde e copia a ficha: quantos treinos, os exercícios de cada um, as séries e repetições e os dias. A lógica está em `nucleo/cadastro.mjs`; os limites e textos, em `cadastro`, no `dados/montador.json`; os testes, em `testes/cadastro.test.mjs`.

- Os **bloqueios continuam valendo**: menor de 18, gravidez ou parto recente, sintoma, doença ou dor com sinal de alerta sem avaliação.
- O resto é **aviso, não impedimento**. A ficha pode ter vindo de um profissional que conhece a pessoa: o site mostra o que foge e ela decide.

| Avisa quando | Para quem |
|---|---|
| O exercício está nas listas `evitar` | Quem tem dor, começa, tem 65 ou mais ou, pelo peso e altura, evita impacto |
| Mais de 3 dias por semana | Quem começa, tem dor, 65 ou mais ou treina com liberação médica |
| O mesmo movimento em dias seguidos | Os mesmos |
| Mais de 12 séries por movimento na semana | Os mesmos; para os demais, mais de 20 |
| Menos de 8 repetições | Os mesmos |
| Falta um dos quatro movimentos principais, ou ele aparece em 1 dia só | Todos |
| Nenhum dia sem musculação | Todos |
| Equilíbrio em menos de 3 dias | 65 ou mais |

- Só contam para movimento e séries os exercícios que não têm `alvo` no catálogo: crucifixo e elevação lateral não valem como o principal do peito e ombros.
- Nas trocas entram os exercícios recomendados para a pessoa, com as séries da ficha.
- Os dias da ficha não mudam. A caminhada ou a corda ocupam os dias livres, sempre sobrando um de descanso.

## Em que cada regra se apoia
Pesquisa de dezembro de 2026. **T**: trechos do texto completo consultados. **R**: só o resumo.

| Regra | Base | Certeza |
|---|---|---|
| Cada movimento em 2 ou mais dias por semana; 2 a 3 séries por exercício | [ACSM 2026](https://pmc.ncbi.nlm.nih.gov/articles/PMC12965823), 137 revisões (T) | Boa em adultos saudáveis. A revisão **não incluiu** pessoas com obesidade ou doença |
| De 2 a 5 dias, com o mesmo limite de séries | [Pelland 2026](https://doi.org/10.1007/s40279-025-02344-w) (R): para músculo, o número de dias não mostrou efeito próprio claro; para força, mais dias ajudaram. [Revisão de 2018](https://pubmed.ncbi.nlm.nih.gov/29470825/) (R): com séries iguais, sem diferença clara na força | Boa para músculo, incerta para força. Quase nada sobre iniciantes em 4 ou 5 dias |
| Sugerir 2 ou 3 dias a quem começa | [ACSM 2009](https://www.researchgate.net/publication/235653976_Progression_models_in_resistance_training_for_healthy_adults_ACSM_position_stand) (R): 2 a 3 dias para iniciantes, 4 a 5 para avançados | Consenso |
| Escolher por empurrar e puxar, parte de cima e de baixo | ACSM 2026 (T) | Opinião dos autores |
| Exercício próprio para bíceps e tríceps, com poucas séries | [Rosa 2022](https://www.researchgate.net/publication/359785878_Hypertrophic_Effects_of_Single-_Versus_Multi-Joint_Exercise_of_the_Limb_Muscles_A_Systematic_Review_and_Meta-analysis) (R), 7 estudos: crescimento parecido com exercícios de uma ou de várias articulações. [Ensaio com homens treinados](https://www.researchgate.net/publication/275018077_The_effects_of_adding_single-joint_exercises_to_a_multi-joint_exercise_resistance_training_program_on_upper_body_muscle_strength_and_size_in_trained_men) (R): somar os isolados não mudou o resultado em 8 semanas. [Rosca contra remada](https://pubmed.ncbi.nlm.nih.gov/31268995/) (R): o bíceps cresceu mais com a rosca | Baixa: o ganho extra é incerto. Entra por preferência, em dose pequena |
| Parar com 2 a 3 repetições de sobra | ACSM 2026 (T): ir até a falha não traz ganho | Boa; o número exato é incerto |
| 4 a 12 séries por movimento na semana | [Pelland 2026](https://doi.org/10.1007/s40279-025-02344-w) (R): mais séries ajudam cada vez menos | Boa para a direção; os limites são escolha nossa |
| Avisar acima de 20 séries por semana, para quem já treina | [Baz-Valle 2022](https://pubmed.ncbi.nlm.nih.gov/35291645/) (R), 7 estudos: 12 a 20 séries por músculo parecem bastar; acima disso, sem diferença na coxa e no bíceps, com vantagem no tríceps | Baixa: homens jovens treinados. Contar por movimento, e não por músculo, é escolha nossa |
| Dias seguidos: avisar só quem começa ou precisa de folga | [Ensaio de 12 semanas, 2018](https://pmc.ncbi.nlm.nih.gov/articles/PMC6015912/) (R) e [ensaio de 7 semanas](https://pubmed.ncbi.nlm.nih.gov/27682004/) (R): resultado parecido em 3 dias seguidos ou alternados | Baixa: poucos homens jovens e ativos. Para os outros casos não achamos estudo; avisar é prudência |
| 6 a 8 repetições para força; faixas mais altas também servem para músculo | ACSM 2026 (T); [Lopez 2021](https://doi.org/10.1249/mss.0000000000002585) (R) | Boa |
| Casa e elástico funcionam | ACSM 2026 (T); [Lopes 2019](https://doi.org/10.1177/2050312119831116) (R) | Moderada |
| Flexão no lugar do supino | [Calatayud 2015](https://doi.org/10.1519/jsc.0000000000000589) (R) | Baixa: 30 jovens treinados, 5 semanas |
| Musculação com excesso de peso | [Lopez 2022](https://doi.org/10.1111/obr.13428) (R), 114 ensaios | Boa para composição corporal |
| Começar com pouco, subir aos poucos, chegar a 150 min | [OMS 2020](https://pmc.ncbi.nlm.nih.gov/articles/PMC7719906) (T) | Boa; os degraus são escolha nossa |
| 150 a 200 min para emagrecer | [Jayedi 2024](https://pmc.ncbi.nlm.nih.gov/articles/PMC11672165) (T), 116 ensaios: o efeito cresce até 300 min | Moderada |
| "Sozinho costuma mudar poucos quilos" | [Bellicha 2021](https://doi.org/10.1111/obr.13256) (R): 1,5 a 3,5 kg | Boa |
| Sem corda com IMC a partir de 30 | Corredores iniciantes: [ensaio de 2018](https://doi.org/10.26603/ijspt20180943) (T), sem diferença clara na análise principal, e coorte de 2014 (R) | Baixa e indireta. Corda em adultos acima do peso: só achamos ensaios pequenos, como [este de 12 semanas com 20 jovens](https://www.researchgate.net/publication/381494476_Jump_Roping_High-Intensity_Interval_Training_Enhances_Vascular_Function_in_Adults_with_OverweightObesity) (R) e [este piloto de 2021](https://pmc.ncbi.nlm.nih.gov/articles/PMC8467906/) (R), **sem dado de lesão** |
| Sem corda recomendada aos 65 ou mais | [Meta-análise de saltos em idosos, 2018](https://pubmed.ncbi.nlm.nih.gov/30341594/) (R): 9 estudos, 275 pessoas, uma lesão aguda relatada; [revisão de treino com saltos](https://d-nb.info/1174049464/34) (R): parte dos estudos não informa eventos adversos | Baixa: quase só pessoas saudáveis, e não era corda. Não recomendar é prudência |
| Sem corda recomendada com dor | [Ensaio de 12 meses](https://doi.org/10.1002/jbmr.2015) (R): saltos não pioraram a cartilagem em mulheres de 50 a 65 anos com artrose leve no joelho | Baixa para os demais casos. Não recomendar é prudência |
| Sintoma ou doença conhecida: avaliação antes | [ACSM 2015](https://doi.org/10.1249/mss.0000000000000664) (R) e [aplicação em 2017](https://pmc.ncbi.nlm.nih.gov/articles/PMC7059860) (T) | Consenso. Somos mais rígidos: a regra original libera parte de quem já treina |
| Sem doença nem sintoma, não exigir médico para esforço leve ou moderado | OMS 2020 (T) | Consenso |
| 65 ou mais: equilíbrio em 3 dias | OMS 2020 (T); [Sherrington 2017](https://doi.org/10.1136/bjsports-2016-096547) (R), 21% menos quedas | Boa. Os estudos usaram programas maiores que um exercício por treino |
| Dor no joelho: manter exercício | [NICE NG226](https://www.nice.org.uk/guidance/ng226/chapter/Recommendations) (T); [revisão de 120 ensaios, 2026](https://doi.org/10.1016/j.rehab.2026.102122) (R); [guia de dor na frente do joelho](https://doi.org/10.1136/bjsports-2024-108110) (R) | Moderada a boa para artrose |
| Com dor, sem carga alta | [START 2021](https://doi.org/10.1001/jama.2021.0411) (R): carga alta não foi melhor que baixa na artrose do joelho | Boa no joelho; nos outros lugares é prudência |
| Dor lombar crônica: manter exercício | [Cochrane 2021](https://doi.org/10.1002/14651858.CD009790.pub2) (R); [com e sem carga, 2025](https://doi.org/10.33393/aop.2025.3533) (R) | Moderada |
| Dor no ombro: exercício gradual | [Diretriz holandesa 2026](https://pmc.ncbi.nlm.nih.gov/articles/PMC12908218) (T) | Baixa; não define qual exercício |
| Desconforto leve pode ser aceito | [Revisão de 2025](https://doi.org/10.2519/jospt.2025.13253) (R) | Muito baixa a baixa |
| Sinais de alerta da dor lombar | [Comparação de diretrizes, 2016](https://doi.org/10.1007/s00586-016-4684-0) (R) | Consenso; a precisão de cada sinal é pouco conhecida |

## Escolhas prudentes, sem estudo direto
- **Quais exercícios tirar em cada dor.** As pesquisas não mostram que eles fazem mal; alguns até entram na reabilitação. Saem porque aqui ninguém está vendo a pessoa treinar. Vale também para tirar o abdominal aos 65 ou mais, a flexão no chão e o avanço de quem começa.
- **Barra livre, terra, barra fixa e mergulho só para quem já treina.** Pedem técnica ou alguém por perto. Quem começa vê máquinas e halteres; depois de 3 meses, refaz o treino e eles aparecem nas trocas.
- As durações de 4 e 8 semanas, o prazo de 6 meses para cirurgia e parto, e até 3 dias para quem tem dor ou só treina com liberação médica; aos 65 ou mais, 3 dias fixos.
- O IMC usa a altura do perfil e o peso mais recente registrado; o montador não pergunta o peso. Quem fica abaixo de 18,5 e pede para emagrecer recebe um plano de saúde e a sugestão de procurar orientação.
- O IMC não separa músculo de gordura. Aqui ele só decide impacto, nunca vira diagnóstico na tela.

## Para mudar uma regra
Altere `dados/montador.json`, atualize a tabela acima e rode `npm test`. Planos já salvos não mudam: a pessoa precisa refazer.
