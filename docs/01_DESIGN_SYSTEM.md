# Design system — histórico 1.0 e identidade 1.1

Tema exclusivamente escuro. Inter; ícones Lucide. StyleSheet nativo. Palavra-marca `overthink.`; sem logo final nesta fase.

| Token      | Valor   |
| ---------- | ------- |
| Background | #101014 |
| Surface    | #202026 |
| Accent     | #B4A2E4 |
| Text       | #E4E4E7 |
| Muted      | #A1A1AA |
| Danger     | #D97777 |

Navegação inferior com Pensamentos e Projetos; botão + contextual: pensamento, pasta, projeto ou ideia. Cabeçalho com conta e configuração de segurança. Interfaces com alvos de toque de pelo menos 48dp, suporte a leitor de tela, escala de fonte, contraste verificado e teclado. Sem animações desnecessárias.

Telas: login/cadastro/recuperação; configuração inicial de PIN de privacidade; lista diária bloqueada; criação; prompt de PIN numérico de seis dígitos; leitura; edição; pastas/projetos/ideias protegidos; configurações; confirmação de exclusão. Nunca mostrar conteúdo nos estados de carregamento, erro, notificações, acessibilidade de telas bloqueadas ou recentes. Ocultar senha digitada. Bloquear captura nas telas sensíveis, quando suportado. Bloquear ao perder foco relevante e retornar da área de apps recentes. Tempo de inatividade proposto: 60 segundos (validar em testes).

## Prioridade de implementação

Componentes mínimos reutilizáveis (botão, campo, card bloqueado, modal PIN, estado vazio/erro/loading). Sem trabalho de branding adicional ou animações antes do APK. Validar a proteção em aparelho real; protótipos não contam como testes.

## Identidade visual aprovada na 1.1.0

- Novo ícone do Overthink: cérebro estilizado com espiral e tons de roxo, aprovado para a versão 1.1.0.
- Ícone adaptativo Android com camadas próprias, incluindo versão monocromática para o sistema.
- Tela de abertura alinhada à nova identidade: fundo `#160625`, símbolo central e largura de imagem configurada em 160 dp.
- Tema exclusivamente escuro e tipografia Inter preservados. A nova paleta de branding não substitui automaticamente os tokens da interface.
- Os fluxos e regras de privacidade da 1.1 estão em [04_VERSION_1_1.md](04_VERSION_1_1.md), que prevalece sobre as descrições históricas acima.
