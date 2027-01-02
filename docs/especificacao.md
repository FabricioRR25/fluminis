# Especificação

## Objetivo
Abrir no navegador, no PC ou no celular, ver o treino do dia, tirar dúvida de execução, registrar em poucos toques e perceber se o plano está funcionando. Os dois aparelhos mostram os mesmos dados.

**Fica de fora:** contagem de calorias, rede social e notificações.

## Como é feito
- Vite, React e TypeScript (com `allowJs`, para importar `nucleo/regras.mjs`)
- Site no GitHub Pages, com PWA: abre no navegador, pode ir para a tela inicial e funciona sem internet
- Cada registro é salvo primeiro no aparelho (IndexedDB) e depois enviado ao Supabase
- Exportar e importar JSON continua existindo, como cópia de segurança e para os comandos do terminal

Alternativas descartadas: só arquivo no aparelho (PC e celular ficariam diferentes), só Supabase (não funcionaria sem internet) e servidor próprio (precisaria ficar ligado).

## Sincronização
- Tabela única `registros`, criada por `supabase/esquema.sql`. Cada item das listas vira uma linha com o mesmo `id`; `dados` guarda o registro inteiro. O perfil usa `id` e `colecao` iguais a `perfil`
- Quando: ao entrar, ao salvar, ao voltar a internet e ao reabrir a aba
- Depois de um registro, só ele é enviado: o banco recusa o que for mais velho do que já tem. A volta completa, abaixo, roda ao abrir o site, ao voltar para ele, em "Sincronizar agora" e depois de uma falha
- Ordem da volta completa: baixar tudo em páginas (o Supabase limita as linhas por consulta), unir com `juntar`, salvar no aparelho e enviar por `upsert` só o que é mais novo aqui
- O que não foi enviado fica marcado no aparelho e é tentado de novo. A falha nunca impede registrar treino
- Mostrar o estado de forma discreta: sincronizado, pendente ou sem conexão
- Conflito: vale o último alterado, inclusive nas exclusões. O banco também recusa versão mais antiga

## Acesso
- E-mail e senha, digitados pelo usuário na tela do site; a sessão fica salva no aparelho
- Qualquer pessoa cria a própria conta no site e confirma pelo link do e-mail. "Esqueci a senha" também usa um link
- Os treinos só abrem com conta, perfil (altura, peso inicial e data de início) e um plano escolhido. Quem já tem treino registrado não passa pelo montador. A ordem das telas é decidida por `portaDeEntrada`, em `nucleo/regras.mjs`
- O perfil só é pedido depois que os dados da conta chegam. Se a busca falhar, o site oferece tentar de novo
- Quem já entrou e tem perfil continua usando sem internet, mesmo com o acesso vencido
- O link do e-mail nunca coloca o aparelho dentro de uma conta: a pessoa sempre digita a senha
- Sem o endereço e a chave do Supabase, em desenvolvimento, o login é pulado
- Ao entrar pela primeira vez, os dados locais são unidos aos da conta
- Se já houver dados locais de outra conta, perguntar antes de unir
- Ao sair, perguntar se apaga os dados deste aparelho, avisando se houver algo pendente

## Telas

### Hoje (inicial)
- Semana, fase e atividade do dia, vindas de `atividadeDoDia`
- Dia de academia: exercícios na ordem, séries, faixa de repetições, descanso e a última carga usada
- Registro da série com carga e repetições já preenchidas pela última vez, botões grandes de mais e menos e cronômetro de descanso
- Cada exercício tem uma linha por série. A próxima já vem com a carga e as repetições prováveis: tocar no círculo salva com esses números; tocar neles abre o popup de ajuste. Sem carga conhecida, a linha pede para escolher. Ao salvar, o descanso começa e a tela vai até a próxima série, que na dupla é a do outro exercício. Tocar em uma série feita corrige ou exclui
- No popup, a carga e as repetições mudam deslizando uma régua (`src/telas/Regua.tsx`), nos botões de mais e menos ou digitando. A meta de repetições aparece em verde na régua. A régua anda de 1 em 1; carga quebrada é digitada e não é arredondada
- Exercícios do bloco "dupla" aparecem juntos, com descanso só depois dos dois
- Dia de corda: mostra a sequência (aquecer, pular e descansar, voltar à calma), como fazer e abre o cronômetro. Quando um dia não pode ser marcado, explica o motivo no lugar da caixa. Domingo: mostra descanso
- Marcar cada exercício como feito; corda e caminhada têm uma marcação só. Tocar de novo desmarca
- Dá para trocar a atividade do dia ou registrar em outra data
- Botão "Senti dor": pede local e nível, de 1 a 10

### Montador
- Depois do perfil e em Conta > Meu treino > "Refazer meu treino". Uma pergunta por slide, com botões e barra de andamento. "Voltar", na tela ou no gesto do celular, mostra a resposta dada, que pode ser mantida ou trocada
- Termina em um plano, com avisos, ou na orientação de procurar um profissional. Regras e fontes em `docs/montador.md`
- Quem não tem a corda como recomendação pode tocar em "Quero corda": vê os motivos e escolhe entre o recomendado e seguir mesmo assim
- O plano original tem 4 dias de academia e 4 de corda (`original`, em `dados/plano.json`); motivos em `docs/plano-de-treino.md`. "Usar o meu plano original" só aparece na conta dona (`dono`, `supabase/dono.sql`) ou na marcada com `plano_original` (`supabase/plano-original.sql`), as duas em `app_metadata`. É uma opção de tela, não um segredo: o plano está no código público
- Salvar um treino (montador, plano original ou próxima etapa da corda) usa o mesmo popup da troca de exercício, com o boneco pulando no círculo
- Altura e peso vêm do perfil e da última pesagem, sem perguntar de novo
- "Já tenho o treino da academia" cadastra a ficha da pessoa, também uma pergunta por vez: quantos treinos, os exercícios (por parte do corpo ou pelo nome, na ordem do toque), as séries e repetições e os dias. No fim, mostra o que foge do recomendado para ela; dá para usar mesmo assim
- A ficha fica no aparelho até virar treino, para não se perder se o celular recarregar a página. As respostas de saúde, não
- As respostas ficam só na tela; o plano entra na lista `planos` e vale a partir de hoje ou da próxima segunda
- Exercício sem carga: ao chegar ao topo das repetições em todas as séries, sem dor, a tela sugere a forma mais difícil (`maisDificil`)

### Mensagens
- "Não achei um exercício", no cadastro, e "Pedir ajuda com o treino", na entrada, abrem um popup que manda uma mensagem para quem cuida do site. Precisa de conta e de internet; se falhar, o texto continua na tela
- A pessoa é avisada de que o e-mail dela vai junto e de que não deve escrever dados de saúde
- Quem lê é só a conta marcada com `dono` em `app_metadata` (`supabase/dono.sql`): em Conta > Mensagens, com o número de novas na aba. Quem garante isso é o banco (`supabase/mensagens.sql`), não a tela
- O aviso por e-mail sai do próprio banco (`supabase/aviso-por-email.sql`). A chave e o endereço ficam no cofre do Supabase, nunca no código. Se o e-mail falhar, a mensagem continua salva
- Até 5 mensagens por pessoa em 24 horas

### Trocar exercício
- "Como fazer" e "Trocar" são botões iguais no pé do cartão, um em cada ponta, para um não ser tocado no lugar do outro. O desenho também abre "Como fazer"
- Em cada exercício ainda não começado, de hoje em diante. Oferece só o mesmo `movimento`, entre os `permitidos` do plano; sem essa lista, o catálogo todo
- Abre um popup. A troca é gravada no toque da escolha, enquanto um círculo enche por meio segundo. Se o aparelho demorar para gravar, o círculo gira até terminar. Não há "Cancelar": para desfazer, é só trocar de novo
- "Só hoje" grava o plano trocado no dia e o de antes no dia seguinte. "Daqui em diante" vale naquele treino e nos planos futuros em que couber
- Some quando não há opção, como na panturrilha

### Calendário
- Mês atual pela data do aparelho, com o previsto e o que foi feito, completo ou em parte
- Tocar em um dia mostra o resumo dele: o previsto, os músculos, o que foi feito e a dor registrada. No celular, o resumo fica preso acima do menu
- O botão do resumo abre o dia inteiro em um popup, com os mesmos cartões de Hoje. Dias passados podem ser marcados ali; futuros são só consulta
- Dia sem marcação aparece neutro
- A data muda sozinha à meia-noite e ao voltar ao site

### Como fazer
- Botão em cada exercício, no dia de treino e na corda. Abre por cima da tela sem perder o que foi digitado
- Mostra as imagens de início e fim, músculos, passos e erros comuns de `dados/exercicios.json`. Sem vídeo escolhido, o botão abre a busca
- Botão "Ver vídeo" abre o YouTube em outra aba, só quando tocado. "Procurar outro vídeo" usa `buscaDeVideo`, para o caso de o vídeo sair do ar
- As imagens são guardadas para uso sem internet; o vídeo precisa de conexão
- Imagens sempre sobre fundo claro, porque o traço é preto, com texto alternativo
- Mostrar `creditoImagem`, com link para a licença

### Cronômetro de corda
- Abre pelo dia de corda, em Hoje ou no Calendário; não tem aba própria
- Intervalos da fase atual, com contagem de 5 s para começar
- Som, vibração quando o aparelho permitir e cor diferente para pular e descansar
- Tela ligada durante o treino (Wake Lock, quando disponível)
- O tempo é calculado pelo relógio, não por contagem de ticks, para não atrasar em segundo plano
- Pausar, encerrar antes e salvar os intervalos realmente feitos
- A fase vem de `semanaDaCorda`, calculada pelos registros de corda e dor, sem gravar nada; os dias futuros supõem o plano seguido. No dia com `aquecerComCorda`, aparece antes do treino um bloco com `antesDoTreino` repetições e marcação própria, que não conta como exercício
- Na fase com 4 a 5 repetições, a pessoa escolhe; com dor registrada nos últimos 7 dias, vale o mínimo
- A sessão em andamento fica só no aparelho e continua se a página recarregar. O último descanso conta no tempo total
- Em dia que ainda não chegou, abre como teste e não salva

### Cronômetro de exercício de tempo
- Prancha, prancha lateral e equilíbrio têm "Cronometrar série", só no dia de hoje. Os tempos vêm do plano e o lembrete, de `dados/exercicios.json`
- 10 s para tomar a posição, com bipe nos 3 últimos; depois conta para cima. Laranja até a meta mínima, verde dela em diante, para ver do chão
- Termina sozinho no máximo do plano. Sustentar mais não é incentivado: o que se pede é postura firme, sem prender o ar. Ver `docs/plano-de-treino.md`
- Com `porLado`, mede os dois lados, com 10 s para trocar, e vale o mais curto
- Só mede: ao parar, abre o popup da série já preenchido, e é ele que confere e grava. Começar apaga o descanso, para o aviso não tocar no meio

### Progresso
- No computador, os cartões vão aos pares com a mesma altura: a semana na linha toda, Peso e Cintura, Cargas e Histórico. O que sobra sem par ocupa a linha
- Peso: pontos, linha de tendência das últimas 4 semanas e faixa da próxima meta do perfil. O número em destaque é a tendência, não a última pesagem
- Cintura por mês: vale a última medida de cada mês
- Anotar, corrigir e excluir peso e cintura, uma medida por dia. O `id` criado no site é `peso-<data>` ou `cintura-<data>`
- Evolução por exercício: a maior carga do dia ou, sem carga, os segundos ou as repetições
- Cargas para aumentar, iguais às do resumo. Com dor nos últimos 7 dias, nenhuma
- Cumprimento da semana: academia, corda e minutos de caminhada
- A caminhada tem meta semanal (`caminhadaMin` da fase da corda) e é somada em blocos em qualquer dia, sem trocar a atividade. Um registro por dia, com `id` `caminhada-<data>`
- Alertas de `resumoDaSemana`

### Conta
- Abre em um menu; cada opção tem a sua tela e o seu endereço (`#conta/treino`, `mensagens`, `perfil`, `acesso`, `copia`, `privacidade`, `instalar`), e o voltar do celular volta ao menu. Mensagens só aparece para a conta dona
- Perfil: altura, peso inicial, data de início e metas
- Meta de peso: um peso e em quantos meses, com a frase que diz a data e o ritmo. Pedir mais de 1 kg de perda por semana é recusado, dizendo o que cabe no prazo e o prazo que cabe no peso. No arquivo, `minKg` e `maxKg` ficam iguais; as faixas antigas continuam valendo até o número mudar
- Instalar o aplicativo: só aparece no navegador, não no aplicativo instalado. Tem o botão, quando o navegador permite, o passo a passo do aparelho e como tirar o "Treino 2027" antigo
- O manifesto não tem `id`: o navegador o resolve pela raiz do domínio, e o aplicativo antigo e o novo ficavam com a mesma identidade. Sem ele, vale o endereço com a pasta
- Entrar, sair e estado da sincronização
- Privacidade: o que é guardado, para quê, onde fica, quem vê e os direitos da pessoa, com "Perguntar sobre meus dados". O mesmo aviso abre na entrada, sem conta
- Criar a conta pede o aceite em uma caixa própria, que começa desmarcada. A versão aceita fica em `user_metadata.privacidade`. Quem já tinha conta aceita uma vez; mudar `VERSAO_DA_PRIVACIDADE` pede de novo a todos
- O pedido de aceite só aparece ao abrir o site ou ao entrar, nunca no meio de um treino. Sem internet ou sem resposta da conta, a pessoa treina normalmente e o pedido fica para a próxima abertura
- Apagar minha conta: pede a senha, e o banco só aceita nos 10 minutos depois de ela ser digitada (`supabase/seguranca.sql`). Apaga a conta, os registros, as mensagens e o que está neste aparelho. Outro aparelho guarda a cópia dele até a pessoa apagar lá
- Créditos das ilustrações
- Exportar e importar o progresso
- Aviso de cópia de segurança quando a última exportação tiver mais de 30 dias, ou 7 dias se não houver conta

## Formato de `progresso.json`

```json
{
  "versao": 1,
  "perfil": { "alturaCm": 175, "pesoInicialKg": 100, "dataInicio": "2027-01-04", "atualizadoEm": "…",
              "metas": [{ "mes": 3, "minKg": 94, "maxKg": 96 }] },
  "pesos": [{ "id": "…", "data": "2027-01-04", "kg": 100, "atualizadoEm": "2027-01-04T10:00:00Z" }],
  "cinturas": [{ "id": "…", "data": "2027-01-04", "cm": 109, "atualizadoEm": "…" }],
  "treinos": [{ "id": "…", "data": "2027-01-04", "treino": "A", "atualizadoEm": "…",
                "series": [{ "exercicio": "leg-press", "kg": 80, "reps": 12 },
                           { "exercicio": "prancha", "segundos": 30 }],
                "dor": { "local": "joelho", "nivel": 3 }, "observacao": "opcional" }],
  "cordas": [{ "id": "…", "data": "2027-01-05", "repeticoes": 6, "pularS": 20, "descansarS": 40, "atualizadoEm": "…" }],
  "caminhadas": [{ "id": "…", "data": "2027-01-05", "minutos": 15, "atualizadoEm": "…" }],
  "feitos": [{ "id": "feito-2027-01-04-academia", "data": "2027-01-04", "tipo": "academia", "treino": "A",
               "exercicios": ["leg-press", "prancha"], "atualizadoEm": "…" },
             { "id": "feito-2027-01-05-corda", "data": "2027-01-05", "tipo": "corda", "atualizadoEm": "…" }]
}
```

- `id` único em todo o arquivo (`crypto.randomUUID()`); `data` no dia local; `atualizadoEm` em UTC
- `feitos` guarda as marcações, sem carga nem tempo. O `id` é `feito-<data>-<tipo>`, para dois aparelhos não duplicarem o dia. A lista pode faltar em arquivos antigos
- Em `dados/plano.json`, `catalogo` lista os exercícios que só entram em planos próprios. `casa` diz o que é preciso para fazer em casa: `[]` é nada, `["halteres"]` ou `["elastico"]`; sem o campo, só na academia. Com `cargaOpcional`, a série pode ser salva sem carga
- `planos` guarda os planos próprios da pessoa e pode faltar. Cada um vale a partir de `data`, até o seguinte; sem nenhum, vale `dados/plano.json`. Formato: `{ "id": "plano-<data>", "data", "semana", "treinos": { "A": [{ "id", "bloco" }] }, "fases" (opcional), "caminhada" (opcional, metas nos planos sem corda), "permitidos" (opcional, ids aceitos em trocas), "corda" (opcional, `{ "etapa": "preparo", "entrada" ou "completa", "desde" }`, só na entrada gradual), "atualizadoEm" }`, com treinos de A a E. O dia usa sempre `planoDoDia`
- Um registro com treino ou exercício que não está no plano do dia continua válido: foi feito com outro plano
- `dor` e `observacao` são opcionais; `dor` também vale em `cordas` e em `feitos`. Um treino pode ter só `dor`, sem séries; nesse caso não conta como treino feito
- Um exercício fica feito com a marcação ou com todas as séries da fase. O `id` de treino criado no site é `treino-<data>-<letra>`
- Cada sessão do cronômetro é um registro em `cordas`, com `id` `corda-<data>-<instante em que foi aberta>`; pode haver mais de uma no dia, que conta uma vez só no resumo. A dor do dia de corda é gravada em `feitos`, para não sumir com a exclusão da sessão
- Exclusão marca `"excluido": true` e atualiza `atualizadoEm`, para o registro não voltar na importação
- No perfil, `alturaCm`, `pesoInicialKg` e `dataInicio` podem ser `null` enquanto não preenchidos
- Importar: validar com `validar`, mostrar o que vai mudar e juntar com `juntar`. Vale o perfil com `atualizadoEm` mais novo; `null` conta como o mais antigo
- Arquivo inválido não altera nada

## Regras de acompanhamento

| Situação | O que acontece |
|---|---|
| Todas as séries no topo da faixa, mesma carga, sem dor | Sugerir de 2 a 5% a mais; até 10% nos exercícios com `aumentoMaxPct` |
| O próximo peso disponível passa de 5% (comum em halteres) | Chegar a 2 repetições acima do topo em todas as séries; aí o limite passa a 10% |
| Metade ou mais dos exercícios principais sem evolução em 3 semanas, comparadas às 3 anteriores | Conferir sono, faltas e dor; tirar a corda de um dos dias de academia só se a maioria for de perna; depois, semana leve |
| Semana com menos dias de corda que `diasParaAvancar` | Repetir a semana da progressão |
| Dor, ou 2 semanas sem pular (de novo com 4) | Voltar uma fase da corda |
| Dor registrada na semana | Não pular corda, com caminhada ou bicicleta como opção; não aumentar carga |
| Perda acima de 1 kg por semana depois da semana 4 | Sugerir conversa com médico ou nutricionista |

## Visual
Legível a um braço de distância: números grandes, contraste alto, alvos de toque de pelo menos 48 px. Usável com uma mão em telas a partir de 360 px. No PC, aproveita a largura: treino e guia lado a lado, gráficos maiores.

- **Cores:** fundo grafite, laranja para agir e para a corda, verde para o que foi feito. Sempre escuro, mesmo com o aparelho no tema claro. Títulos e números em Barlow Condensed e textos em Barlow, servidas pelo próprio site (`public/fontes/`, licença OFL)
- **Marca:** um halter branco acima de um rio laranja. Vem do nome: *fluminis* é "do rio" em latim. O boneco pulando fica só no que é da corda e no círculo de salvar
- **Colunas:** toda tela tem uma coluna centralizada (`--coluna`: 40rem; Calendário e Progresso, 60rem)
- **Abertura:** a água balança embaixo do halter, acima do nome, e a tela some assim que os dados chegam, sem espera artificial
- **Marcar:** um círculo só com o contorno até ser feito, e verde com ✓ depois, igual no exercício, na série e na corda. Nada branco no meio do grafite, fora os desenhos
- **Dias em círculos:** o anel fecha conforme o que foi feito. Um dia perdido fica neutro, e não há contagem de dias seguidos
- **Cronômetro de corda:** o anel é a corda e encurta com o tempo; a figura pula ou repousa. A cor da tela inteira muda a cada troca
- **Histórico em Progresso:** os dias com atividade, do mais novo para o mais antigo, por `historico` em `nucleo/regras.mjs`
- **Trocar de tela:** pelo menu ou arrastando para os lados (`src/arraste.ts`); a tela vizinha acompanha o dedo. Não vale na borda, no gráfico nem em campos
- **Cronômetro de corda:** o boneco pula em "Pule" e, em "Descanse" ou na pausa, fica em pé com a corda na mão, respirando. O anel anda em passos, sem máscara nem transição, para não pesar no celular
- **Menos movimento:** com essa opção ligada no aparelho, as animações param
