# Connect — Design e navegação 1.2

Estado: proposta de implementação visual; validar telas no Android DEV. Preservar identidade, ícone adaptativo, splash #160625, palavra-marca, Inter, Lucide, tema exclusivamente escuro e assinatura discreta existente. Tokens de interface: manter os valores efetivamente implementados em 1.1.1; os mockups da conversa não autorizam substituir a paleta. Sem redesenhar telas pessoais desnecessariamente. Base: [01_DESIGN_SYSTEM.md](01_DESIGN_SYSTEM.md).

## 1. Navegação

Proposta de barra inferior sujeita a teste de espaço e legibilidade:

- Pessoal: Pensamentos, Projetos, Connect, Agenda, Perfil. Não renomear Pensamentos para "Pensar" sem revisão; manter nome funcional.
- Profissional: Início, Pacientes, Discussões, Agenda, Perfil.
- Perfil permite alternância explícita para modo profissional, somente após aprovação. Modo pendente oferece apenas acompanhamento da verificação. Não duplicar conta.
- Trocar perfil descarta conteúdo, sessão de cofre anterior, rascunhos em memória conforme fluxo de salvamento e stacks; novo perfil bloqueado até PIN correto. Impedir retorno por histórico, deep link ou app recente.
- Profissional usa PIN independente; preservar PIN pessoal e individual. Reutilizar teclado numérico próprio de 1.1.1, nunca um campo nativo que possa reintroduzir o loop do Autofill. Login e recuperação da conta conservam campos existentes.
- Bloqueio por inatividade, minimizar, apagamento e perda real de foco; estados offline e erros falham fechados. Não expor nomes ou previews por acessibilidade, chips, cabeçalhos, contagens específicas ou busca quando bloqueado.

## 2. Inventário de telas

| Perfil       | Tela                   | Conteúdo e ações principais                                                                                                             |
| ------------ | ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Pessoal      | Pensamentos/Projetos   | Interface atual; no detalhe desbloqueado de Pensamento, ação Compartilhar e Preparar sessão.                                            |
| Pessoal      | Connect                | Meus profissionais, convites recebidos/enviados, compartilhamentos ativos/encerrados.                                                   |
| Pessoal      | Profissional vinculado | Identidade verificada, escopo autorizado, revogação por item/pasta/todas as origens, encerramento.                                      |
| Pessoal      | Compartilhar           | Selecionar destinatário, modo, prazo, itens; informar escopo futuro e exceção de PIN individual; revisão final + autorizações exigidas. |
| Pessoal      | Histórico              | Revisões, eventos de acesso, validade, discussão; não mostrar conteúdo bloqueado.                                                       |
| Pessoal      | Agenda                 | Sessões pendentes, próximas e anteriores; confirmar, solicitar remarcação/cancelamento, visualizar histórico.                           |
| Pessoal      | Preparar sessão        | Selecionar/remover pensamentos sem compartilhá-los; aviso explícito e ação Separada Compartilhar.                                       |
| Pessoal      | Reflexão posterior     | Criar pensamento privado pelo fluxo normal.                                                                                             |
| Conta        | Cadastro profissional  | Categoria, nome, CRP/CRM, UF/RQE, dados estritamente necessários para verificar identidade; ver status e corrigir dados.                |
| Profissional | Início                 | Agenda e discussões autorizadas, pendências; sem conteúdo no bloqueio.                                                                  |
| Profissional | Pacientes              | Lista e vínculo; convite; encerramento; sem busca global por pacientes.                                                                 |
| Profissional | Paciente               | Somente informações mínimas, itens compartilhados e sessões vinculadas.                                                                 |
| Profissional | Pensamento recebido    | Modalidade, revisão, validade, conteúdo e discussão; sem alterar original, exportar ou ampliar autorização.                             |
| Profissional | Discussões             | Comentários por item autorizado, edição com histórico; sem enviar mensagem fora do compartilhamento.                                    |
| Profissional | Agenda                 | Lista, criar sessão/série, propor remarcação, cancelar, registrar realização.                                                           |
| Ambos        | Notificações           | Internas e push genéricas, navegação somente após autenticação e autorização atual.                                                     |
| Admin web    | Verificação            | Fila, registro e identidade mínima, aprovar/recusar/suspender com motivo e auditoria; nenhuma tela de conteúdo de paciente.             |

## 3. Fluxos essenciais

### Vínculo

Gerar convite temporário → destinatário autenticado abre link/código → vê somente identificação essencial e papel → aceita explicitamente → vínculo ativo. Código inválido, expirado, utilizado, cancelado, usuário errado ou não verificado: erro seguro sem revelar cadastro de terceiros. Nenhum pensamento compartilhado como efeito colateral.

### Compartilhar

Pensamento desbloqueado → profissional vinculado → cópia/atualizado → prazo → conferir conteúdo/revisão e destinatário → autorizar PIN exigido → confirmação transacional → recibo/histórico. Erro de conexão com resultado incerto: conferir operação pelo identificador idempotente, não repetir cegamente.
Pasta: mostrar itens incluídos, excluídos/pendentes por PIN, opção futuros desligada por padrão. Confirmar cada individual separadamente. Se conteúdo, PIN ou conjunto mudou, atualizar revisão e pedir nova confirmação.

### Discussão

Abrir item autorizado → ler contexto/revisão → escrever comentário ou resposta → confirmar envio. Profissional edita comentário com indicação "editado" e histórico visível enquanto autorização válida. Paciente conserva discussão privada após revogação; status de acesso encerrado. Sem impressão de atendimento imediato.

### Sessão

Profissional cria proposta ou série → paciente confirma/solicita mudança → estado confirmado → preparar assuntos (seleção privada) → realizada/não realizada → reflexão privada. Cancelar registra recebimento; reprogramar requer nova confirmação; séries exibem quais ocorrências mudam. Proposta anterior fica no histórico; rejeição não cancela silenciosamente horário já confirmado.

## 4. Componentes e acessibilidade

Componentes propostos: selector de perfil, selo profissional verificado, card de vínculo, escolha de modalidade/validade, indicador de compartilhamento ativo, histórico auditável, estado de expiração, calendário/lista acessível, seletor de recorrência, discussão com histórico, aviso de privacidade. Reutilizar componentes, StyleSheet e tokens atuais; nenhuma dependência visual antes de justificar e confirmar compatibilidade Expo. Toques >= 48dp, foco e ordem lógica, rótulos descritivos, contraste e ampliação de texto; status não depende só da cor. Revisar notificações Android, leitor de tela e recents com dispositivo real.

## 5. Conteúdo e mensagens

PT-BR; usar "perfil pessoal", "perfil profissional", "vínculo", "cópia", "acesso atualizado", "sessão". Evitar "100% seguro", "criptografia ponta a ponta", "prontuário" e promessas clínicas. Notificação em qualquer estado: "Você tem uma nova atualização no Overthink." ou mensagem igualmente neutra, sem nomes, conteúdo, tipo de profissional, agenda ou tokens. Links não contêm dados sensíveis. Descrever revogação como interrupção de acesso futuro no serviço, não recall de anotações externas. Exibir aviso de que não há monitoramento nem atendimento de urgência.
