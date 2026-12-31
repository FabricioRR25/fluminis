# Login e cadastro antes dos treinos

Pedido do usuário, com o desenho aprovado em conversa em 31/12/2026.

## Por quê
Outras pessoas vão usar o site. Cada uma precisa de conta e perfil próprios, e os treinos só abrem depois disso. Este é o passo 1 de 4; os outros (um plano por pessoa, exercícios para casa e montador de treino por regras, sem IA paga) têm desenho próprio.

## Como funciona
1. **Sem conta:** tela inteira, sem menu, com Entrar, Criar conta e Esqueci a senha.
2. **Conta nova:** confirmada por um link no e-mail. O link volta ao site, que pede para entrar.
3. **Senha esquecida:** o link do e-mail abre a tela de nova senha.
4. **Depois de entrar:** o site busca os dados da conta. Se falhar, oferece tentar de novo, nunca um perfil em branco.
5. **Perfil:** aparece só se faltar altura, peso inicial ou data de início. Dá para importar uma cópia ou sair da conta.
6. **Treinos:** as quatro abas abrem.

Quem já entrou continua usando sem internet, mesmo com o acesso vencido. Registros que já estavam no aparelho são unidos à conta.

## Fora deste passo
Entrar com Google, apagar a conta pelo site e plano diferente por pessoa. Até o montador existir, todos veem o plano atual; por isso o site ainda não deve ser divulgado.

## Caminhos considerados
- **Chamadas diretas ao Supabase, em `nucleo/nuvem.mjs` (escolhido):** segue o que já existe e não traz biblioteca.
- **Biblioteca oficial do Supabase:** pronta, mas duplicaria a sessão e a renovação já feitas.
- **Código por e-mail, sem senha:** mais simples para a pessoa, mas depende de e-mail a cada entrada e muda o login atual.

## Decisões de construção
- A tela de login organiza o acesso; quem protege os dados é o RLS do banco.
- A sessão que vem no link do e-mail nunca vira a sessão do aparelho. Um link feito por outra pessoa não pode colocar alguém na conta dela. A de recuperação serve só para trocar a senha.
- Criar conta e recuperar senha respondem igual exista ou não a conta, para não revelar quem tem cadastro.
- Sem endereço e chave do Supabase (só em desenvolvimento), o login é pulado e o perfil continua obrigatório.
