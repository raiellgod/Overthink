# Overthink 1.2.0 — Connect

**Privacidade para você. Conexão quando você quiser.**

Data de referência: 30/12/2026. Base: 1.1.1 homologada; tag v1.1.1 preservada.
Estado: especificação de planejamento; nenhuma implementação ou migração 1.2 executada.
Branch proposta: `release/1.2`.

## 1. Objetivo e limites

Preservar o espaço pessoal e permitir que adultos compartilhem seletivamente pensamentos com psicólogos e psiquiatras verificados. Organizar discussões e sessões já combinadas entre as partes. Não é prontuário clínico, consulta emergencial, diagnóstico ou plataforma de vídeo. A classificação regulatória das interações profissionais precisa ser analisada antes do lançamento; o nome da funcionalidade não determina essa classificação.

A 1.2 complementa o contrato 1.1 de [04_VERSION_1_1.md](04_VERSION_1_1.md) e [05_V11_VAULT_API.md](05_V11_VAULT_API.md). Não modifica regras anteriores salvo quando a alteração 1.2 estiver explicitamente aprovada e testada.

## 2. Registro canônico das 29 decisões aprovadas

| ID  | Decisão aprovada                                                                                  |
| --- | ------------------------------------------------------------------------------------------------- |
| C01 | Paciente e profissional usam o mesmo aplicativo Android.                                          |
| C02 | Profissionais admitidos: psicólogos e psiquiatras.                                                |
| C03 | Uma conta com alternância entre perfil pessoal e profissional.                                    |
| C04 | Compartilhamento por cópia estática ou acesso atualizado, à escolha do paciente.                  |
| C05 | Profissional lê e comenta de forma visível ao paciente.                                           |
| C06 | Paciente e profissional podem iniciar vínculo.                                                    |
| C07 | Verificação profissional manual pelo administrador.                                               |
| C08 | Paciente pode vincular vários profissionais.                                                      |
| C09 | Compartilhamento de pasta permite escolher inclusão de futuros pensamentos.                       |
| C10 | Compartilhamento temporário ou por prazo indeterminado.                                           |
| C11 | Paciente pode responder na discussão do pensamento.                                               |
| C12 | Uso profissional gratuito inicialmente.                                                           |
| C13 | Connect disponível somente a maiores de 18 anos.                                                  |
| C14 | Convites por código temporário e link.                                                            |
| C15 | PIN profissional independente do pessoal.                                                         |
| C16 | Pensamentos com PIN individual exigem autorização individual mesmo em pasta compartilhada.        |
| C17 | Revogação preserva histórico da discussão para paciente; profissional perde acesso no aplicativo. |
| C18 | Sem exportação de pensamentos por profissionais na 1.2.0.                                         |
| C19 | Notificações internas e push sem conteúdo sensível.                                               |
| C20 | Verificação via painel administrativo web restrito.                                               |
| C21 | Profissional pode editar comentário enviado, preservando histórico.                               |
| C22 | Sem limite comercial de pacientes; limites técnicos e de segurança permitidos.                    |
| C23 | Somente profissional cadastra sessões.                                                            |
| C24 | Paciente precisa confirmar sessões propostas.                                                     |
| C25 | Recorrência semanal, quinzenal, mensal ou personalizada.                                          |
| C26 | Paciente seleciona pensamentos para discutir sem compartilhamento automático.                     |
| C27 | Reflexão posterior cria pensamento privado vinculado à sessão.                                    |
| C28 | Cancelamento e remarcação com confirmação e histórico.                                            |
| C29 | Agenda interna, sem integração a calendários externos.                                            |

## 3. Perfis e vínculos

Conta pessoal mantém as funcionalidades atuais. Solicitar perfil profissional não concede privilégios: o perfil fica pendente, aprovado, recusado, suspenso ou desativado. Apenas aprovado e ativo pode operar profissionalmente. Não usar dados editáveis pelo usuário como autoridade de perfil. Verificação confere registro e identidade do solicitante; listar um registro público não prova que a pessoa é seu titular. Psicólogos: CRP/UF; psiquiatras: CRM/UF e RQE de Psiquiatria, sujeitos à revisão de regras aplicáveis. Não mostrar dado de paciente para o verificador.

Convite deve identificar o papel de quem envia, destinatário e prazo; código opaco, uso único, armazenado como digest e sujeito a limites e expiração. O link não abre qualquer conteúdo. Exige conta autenticada e confirmação explícita. Não criar vínculo consigo mesmo. Vínculo ativo é precondição, não autorização de leitura. Um vínculo por par orientado de contas; permitir nova relação após término, sem reativar permissões antigas. Aceitar/rejeitar/cancelar são ações explícitas.

Encerramento por qualquer parte bloqueia todos os acessos profissionais associados, convites pendentes e novos comentários. Preservar histórico apropriado para paciente; sessões futuras devem ser tratadas explicitamente e não desaparecer sem aviso. Não apagar dados anteriores automaticamente. Suspensão profissional interrompe novos acessos mesmo com vínculo ativo.

## 4. Pensamentos compartilhados

Apenas área Pensamentos neste escopo, nunca Projetos por consequência de transferência. Seleção por item ou pasta, destinatário específico, modalidade e validade. Mostrar o que está sendo compartilhado e pedir autorização do cofre conforme o PIN aplicável. Nome de pasta, prévias, texto e metadados são privados até autorização. Compartilhar não desativa PIN nem altera favorito ou prévia pessoal.

- Cópia: conteúdo congelado em revisão confirmada; edições posteriores não sincronizam. Cópia no serviço permanece sujeita à permissão, expiração e revogação. Não é exportação ou arquivo entregue ao profissional.
- Atualizado: consulta autorizada da revisão atual; profissional não edita original. Verificar autorização em cada leitura, comentário e resposta.
- Pasta sem futuros: materializar somente os itens elegíveis confirmados naquele instante. Pasta com futuros: materializar inscrições conforme política explícita, não conceder acesso amplo à tabela. Ao inserir item comum, adicionar somente se estiver na pasta elegível, compartilhar estiver ativo e o paciente tiver confirmado a opção. Itens individuais nunca entram automaticamente; pedir consentimento específico e PIN correspondente.
- Prazo indeterminado significa até revogação ou perda de elegibilidade. Prazo temporário é validado no servidor; não confiar no relógio do Android.
- Usar uma permissão efetiva verificável por origem. Revogação de uma origem não deve ser mascarada por outra: informar outras autorizações existentes; disponibilizar revogação total do item/profissional, inclusive impedir reinscrição automática até consentimento explícito.

Comentários são discussões específicas de compartilhamentos; só paciente e profissional destinatário participam. Editar gera revisão, preservando autor, conteúdo anterior e data conforme política de retenção. Sem chat livre, arquivos ou anexos. Após expiração/revogação/encerramento, paciente pode consultar histórico privado; profissional não lê nem edita. Não confundir com eliminação de cópias externas. Se houver diferença entre revisão compartilhada e atual, mostrar contexto da versão.

## 5. Agenda

Somente profissional verificado de vínculo ativo cria proposta; paciente confirma ou solicita horário alternativo. Campos: data/hora inicial, duração, zona horária, modalidade, endereço/link opcional, recorrência e observação opcional. Tratar todos como privados. Status: pendente, confirmada, remarcação solicitada, realizada, cancelada, não realizada. Histórico preserva propostas, confirmadores, datas e alterações.

Recorrência: semanal, quinzenal, mensal ou personalizada, com limite técnico e horizonte finito; indicar ocorrências e confirmação. Cada ocorrência tem ID e estado próprios. Alteração futura não reescreve ocorrências encerradas. Datas exibidas no fuso apropriado, não usar strings locais como instante. Paciente não cria sessão, apenas seleciona pensamentos privados, confirma e solicita remarcação/cancelamento. Seleção não é compartilhamento. Reflexão posterior é entrada da área Pensamentos protegida pelo fluxo normal, vínculo privado ao identificador da sessão. Não compartilhar automaticamente nem com o profissional daquela sessão.

## 6. Comportamentos propostos para validação técnica (não novas decisões já homologadas)

- Ao trocar de perfil, bloquear anterior; sessão do novo perfil começa bloqueada. Não persistir conteúdo profissional offline.
- Remarcação só altera horário após confirmação do paciente; nova proposta invalida confirmação anterior. Cancelamento deve registrar autor, motivo opcional e recebimento pela outra parte; proposta de UX: não exigir veto da outra parte para cancelamento se tornar efetivo. Validar essa distinção com Raiel na fase de agenda.
- Cópia preserva a revisão originalmente autorizada enquanto ativa; se original for excluído, revogar todas as modalidades por padrão, sem destruição cega do histórico. Remover item da pasta, mover para Projetos ou alterar seu PIN individual deve invalidar autorizações derivadas/atualizadas que perderam elegibilidade, de forma atômica. Revalidar comportamento exato na fase de compartilhamento; sempre falhar fechado.
- Proteger link/endereço de sessão e nome do profissional também no modo bloqueado. Push genérico com consulta autenticada após desbloqueio.
- Sessões recorrentes têm confirmação explícita pela série ou por ocorrência, mostrando alcance; alterações materiais exigem nova confirmação. Proposta: horizonte de 90 dias, ajustável após testes de capacidade.
- Limites técnicos iniciais serão dimensionados/testados, não inventados como limites comerciais. Incluir concorrência, paginação, tamanho de texto, convites, ocorrências, filas e dispositivos.

## 7. Fora de escopo

Pagamento, assinatura, cobrança, prontuário, prescrição, vídeo, chat geral, calendário externo, menores no Connect, inteligência artificial, alertas clínicos de crise, exportação pelo profissional, compartilhamento de Projetos. Sem mudança de marca, sem E2EE prometida ou introduzida implicitamente; decisão de proteção criptográfica e avaliação de risco em [10_CONNECT_SECURITY.md](10_CONNECT_SECURITY.md).

## 8. Referências internas

- [Design e fluxos](08_CONNECT_DESIGN.md)
- [Arquitetura e contrato proposto](09_CONNECT_ARCHITECTURE.md)
- [Segurança, privacidade e gates](10_CONNECT_SECURITY.md)
- [Roadmap e entrega](11_CONNECT_ROADMAP.md)
- [Critérios de aceitação](12_CONNECT_ACCEPTANCE.md)
