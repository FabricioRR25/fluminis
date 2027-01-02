# Etapas

Faça uma por vez, com `/proxima-etapa`. Marque a caixa só depois de conferir o critério.

- [x] **1. Estrutura.** Vite, React e TypeScript nesta pasta, sem apagar o que existe. Quatro abas: Hoje, Calendário, Progresso e Conta, antes chamada Ajustes (a de corda saiu a pedido do usuário; ela fica no dia de treino). Lê `dados/plano.json` e usa `nucleo/regras.mjs`.
  *Pronto quando:* `npm run dev` abre, as abas funcionam em 360 px e em 1280 px, `npm run build` e `npm test` passam.
- [x] **1.1. Marcar e calendário** (pedido do usuário). Data de início, marcação do que foi feito, calendário e gravação em IndexedDB.
  *Pronto quando:* marcar, fechar e reabrir mantém tudo; o calendário destaca a data do aparelho e muda à meia-noite; dias futuros não podem ser marcados.
- [x] **2. Perfil e dados no aparelho.** Primeiro acesso pede o perfil completo (a data de início e o IndexedDB já vieram na 1.1). Exportar e importar.
  *Pronto quando:* `dados/exemplo.json` entra, sai igual após exportar e importar de novo não duplica nada. Arquivo inválido é recusado sem alterar dados.
- [x] **3. Hoje, registro e Como fazer.** (O guia com imagens e vídeo já foi adiantado, a pedido do usuário.) Tela do dia, séries, cronômetro de descanso, dor, correção de registros e guia com imagens e vídeo.
  *Pronto quando:* dá para registrar um treino A inteiro, abrir o guia no meio de uma série, fechar o site e continuar sem perder nada. Os 16 guias abrem com imagem e link.
- [x] **4. Cronômetro de corda.** Abre pelo dia de corda, sem aba própria. Fase atual, som, vibração, pausa e registro.
  *Pronto quando:* uma sessão de 6 x 20 s / 40 s termina no tempo certo mesmo com a aba trocada no meio.
- [x] **5. Progresso.** Peso, cintura, cargas, cumprimento da semana e alertas.
  *Pronto quando:* com os dados de exemplo, os números batem com `npm run resumo:exemplo`, e a tela sem dados explica o que registrar.
- [ ] **6. Conta e sincronização.** Supabase, conforme `docs/supabase-e-publicacao.md`.
  *Pronto quando:* em duas janelas separadas, um registro feito em uma aparece na outra; um registro feito sem internet sobe depois; uma exclusão não volta; sem entrar na conta, uma consulta à tabela é negada.
- [ ] **7. Publicar.** GitHub Pages e PWA sem internet.
  *Pronto quando:* o mesmo registro aparece no PC e no celular, o site abre em modo avião com as imagens, e a versão nova não apaga os dados.
- [x] **8. Login e cadastro** (pedido do usuário). Conta e perfil antes dos treinos, com cadastro aberto. Conferido com um Supabase simulado e, no projeto real, pelo usuário.
  *Pronto quando:* uma pessoa nova cria a conta, confirma pelo e-mail, preenche o perfil e só então vê os treinos; a senha pode ser recuperada; quem já entrou abre o site sem internet.
- [ ] **9. Um plano por pessoa.** Cada plano vale a partir de uma data; quem não tem um próprio usa o atual. Construído; falta rodar `supabase/esquema.sql` de novo no projeto real.
  *Pronto quando:* com um plano próprio, os dias a partir da data dele mudam e os anteriores não; o plano sincroniza; quem não tem plano próprio não percebe diferença.
- [x] **10. Exercícios para casa.** Oito exercícios novos, com guia e ilustração: flexão, flexão com apoio alto, remada com halter, remada com elástico, agachamento na cadeira, avanço, ponte de glúteos e terra romeno com halteres. O plano padrão não muda.
  *Pronto quando:* um plano só com exercícios de casa abre, registra e mostra os guias; cada exercício diz o que pede (nada, halteres ou elástico).
- [ ] **11. Montador de treino.** Perguntas com botões, por regras, sem IA paga. Aparece depois do perfil e em Conta > Meu treino. Com peso alto para a altura, oferece a entrada gradual na corda, em três etapas. Cada exercício ainda não começado tem "Trocar exercício", só no dia ou de vez. Fontes e limites em `docs/montador.md`. Construído e conferido no navegador; faltam a publicação e a revisão de um profissional, que deve vir antes de divulgar o site.
  *Pronto quando:* toda combinação de respostas termina em um plano aceito ou em orientação para procurar um profissional; refazer não muda os dias anteriores; as respostas não ficam gravadas.
- [ ] **12. Treino da academia e mensagens** (pedido do usuário). A pessoa cadastra a ficha que já tem, com aviso do que foge do recomendado para ela, e pode escrever para quem cuida do site. Construído; falta rodar os arquivos de `supabase/` da seção 3 de `docs/supabase-e-publicacao.md` no projeto real.
  *Pronto quando:* a ficha cadastrada aparece igual no dia de treino; toda fuga do recomendado gera aviso; uma mensagem mandada por outra conta chega em Conta > Mensagens e no e-mail da conta dona, e nenhuma outra conta consegue lê-la.
- [ ] **13. Segurança e privacidade** (pedido do usuário). Limite de dados por conta, aviso de privacidade com aceite, apagar a própria conta e barreira contra código injetado. Construído; falta rodar `supabase/seguranca.sql` no projeto real e conferir.
  *Pronto quando:* sem o aceite a conta não é criada; apagar a conta exige a senha e não deixa nada no banco nem no aparelho; dados além do limite são recusados; um código colocado na página não roda.

As etapas 6 e 7 podem vir logo depois da 3, se o usuário quiser usar no celular antes.
