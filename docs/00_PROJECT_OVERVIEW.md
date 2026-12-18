# Overthink — Escopo 1.0

Objetivo: tirar pensamentos da cabeça e guardar ideias de projetos, com interface Android simples em PT-BR. Entrega: APK instalável. Sem planejamento de versões futuras.

## Regras

- Login por e-mail/senha ou Google; recuperação da conta por e-mail; logout.
- Pensamentos em texto livre, sem título obrigatório, agrupados pelo dia local de criação, mais recentes primeiro. Edição preserva data original. Sem limite artificial de caracteres, sujeito a limites técnicos.
- Projetos: desbloqueio único por PIN padrão durante a sessão da aba. A autorização é descartada ao sair da aba, minimizar, apagar a tela ou bloquear automaticamente.
- Projetos: pastas temáticas → projetos → ideias. Pastas livres de categorias predefinidas; criar, editar e excluir cada entidade. Projetos têm nome e descrição; ideias são textos livres.
- Copiar ou mover pensamento para projeto, com autenticação e confirmação; mover só exclui origem após gravação confirmada e operação atômica.
- Botão + contextual. Tela inicial de pensamentos. Conta/configurações acessíveis pelo cabeçalho.
- Lista de pensamentos mostra somente data, horário e indicador de bloqueio. Não exibir título, trecho ou conteúdo sem senha. Nomes de pastas/projetos e ideias também protegidos.
- Criação de pensamento não exige desbloqueio de conteúdo existente, mas requer conta autenticada e PIN padrão já configurado. Leitura, edição, exclusão, transferência e alteração de senha exigem senha correspondente; sem biometria ou sessão de privacidade global persistente. Nos pensamentos, a leitura de um item não autoriza outro e a edição exige nova confirmação. Projetos utilizam sessão temporária própria.
- Senha padrão obrigatória, senha individual opcional por pensamento, substituindo a padrão. Alterar senha exige senha atual; senha padrão não contorna senha individual. Bloquear ao sair da tela, minimizar, apagar a tela e por inatividade. Confirmação para exclusões, inclusive pastas com descendentes, sem contornar senhas individuais.
- Sem IA, analytics de conteúdo, social, tarefas, gamificação ou sincronização offline. Internet necessária. Recuperar login não desbloqueia automaticamente os registros; não haverá recuperação de PIN individual na 1.0.

## Entrega intensiva

Meta de desenvolvimento: dois dias, sem ampliar escopo. A segurança aprovada não é negociável por prazo. Repositório público para portfólio, dados pessoais privados. Não confundir ausência de criptografia ponta a ponta com ausência de controles de acesso.
