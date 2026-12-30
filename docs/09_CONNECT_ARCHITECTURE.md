# Connect — Arquitetura e contratos propostos

Estado: modelo conceitual, não DDL executável. Os nomes são propostas em inglês; validar com o schema e os contratos existentes antes das migrations. Nenhum SQL novo acompanha o kit.

## 1. Base conferida na main

- Expo ~58.1.4, React Native 0.88.2, React 19.3.0, Expo Router e TypeScript; pnpm. Android 1.1.1, versionCode 3, package com.raielgodinho.overthink; DEV com sufixo .dev.
- Supabase Auth e schema overthink_private. Fonte atual de conteúdo: v11_entries com PK (user_id, area, id), FK composta para v11_folders. Restrição de área thoughts/projects; conteúdo, individual_pin_hash, preview_hidden, favorite e updated_at. Não acessar diretamente do cliente.
- Contrato de cofre em docs/05_V11_VAULT_API.md. Tokens de área vinculados ao usuário, sessão Auth, revisão do PIN e expiração; descarte ao bloquear/trocar área. Preservar endpoints e semântica 1.1 para clientes antigos.
- EAS appVersionSource local; ambientes development/production separados; EXPO_PUBLIC_V11_VAULT_ENABLED e guarda de URL independente. Versão 1.2 ainda não incrementada. Não repetir migrations 0001–0012 ou cutover; não executar db push em produção com histórico manual.
- Painel administrativo web é componente novo, separado por controle de acesso e deploy. A tecnologia/hosting definitivo ainda é decisão técnica da fase 1.2.04; preferir TypeScript, mínimo de dependências e não publicar rotas administrativas no APK. Site restrito não significa apenas esconder URL.

## 2. Modelo conceitual (privado)

| Entidade proposta                 | Identidade/relações e dados mínimos                                                                                                                  |
| --------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| connect_eligibility               | user_id; maioridade declarada/verificada conforme política, versão e data; não armazenar nascimento completo sem necessidade.                        |
| connect_professional_profiles     | user_id, category, nome profissional, CRP/CRM, UF, RQE aplicável, status, revisões de registro.                                                      |
| connect_verification_cases        | professional_id, estado, evidência mínima/referência, revisor, decisões, timestamps; material de verificação restrito e retido conforme política.    |
| connect_professional_pin_settings | professional_id, hash resistente, revisão, tentativas/janelas; separado do PIN pessoal; nunca exposto.                                               |
| connect_sessions                  | user_id, auth_session_id, role, token_digest, revisão PIN/estado, issued_at, last_activity_at, expires_at, revoked_at.                               |
| connect_invites                   | id, initiator_id, papel, intended_recipient_id quando aplicável, token_digest, expires_at, status, claimed_by; sem código em claro persistente.      |
| connect_links                     | id, patient_id, professional_id, status, accepted_at, ended_at; par orientado e restrição de duplicidade ativa.                                      |
| connect_folder_grants             | id, link_id, owner_id, área thoughts, folder_id, mode, include_future, starts_at, expires_at, revoked_at e versão de consentimento.                  |
| connect_entry_grants              | id, link_id, owner_id, área thoughts, entry_id, modo, origem direta/pasta, revisão autorizada, snapshot_id opcional, expires_at, revoked_at, versão. |
| connect_grant_exclusions          | link_id, owner_id, entry_id, origem/escopo, data de exclusão; não reinscrever item revogado por regras automáticas.                                  |
| connect_snapshots                 | id, grant_id, revisão de origem, conteúdo congelado; privado, nunca exposto fora de autorização e retenção.                                          |
| connect_threads                   | id, link_id, referência lógica do item/compartilhamento, estado; não cruzar participantes.                                                           |
| connect_comments                  | id, thread_id, author_id, current_revision, parent_id opcional, estado, datas.                                                                       |
| connect_comment_revisions         | comment_id, revision, content, author_id, timestamp; append-only na API normal.                                                                      |
| connect_appointment_series        | id, link_id, timezone IANA, local start, regra de recorrência, política de fim/horizonte, revisão.                                                   |
| connect_appointments              | id, link_id, series_id opcional, ocorrência, start_at/end_at UTC, timezone, modalidade, local/link, status/revisão.                                  |
| connect_appointment_events        | appointment_id, actor_id, tipo, proposta/versão, timestamps; registro de confirmação e cancelamento.                                                 |
| connect_session_preparation       | patient_id, appointment_id, referência privada do pensamento; nenhum acesso profissional.                                                            |
| connect_session_reflections       | patient_id, appointment_id, referência privada da entrada criada por fluxo do cofre.                                                                 |
| connect_notification_events       | id, recipient, categoria interna, referência opaca, estado/lido, horário; sem texto clínico.                                                         |
| connect_push_devices              | user_id, instalação, token, estado, timestamps; rotacionar/remover logout, controlar acesso.                                                         |
| connect_outbox                    | event_id/dedup_key, recipient, payload genérico, ready_at, status, attempts; worker separado e idempotente.                                          |
| connect_audit_events              | id, actor, papel, ação, IDs opacos mínimos, resultado, timestamp; sem conteúdo, PIN, código ou token.                                                |
| connect_operations                | actor, operação, idempotency_key, digest seguro do contexto, resultado mínimo, expiração; não guardar PIN/texto para replay.                         |

FKs compostas precisam vincular proprietário, área, item/pasta e par paciente-profissional; o ID sozinho não é autorização. Exclusão física do original não pode causar perda cega de histórico; projetar tombstone/referência histórica e revogação transacional sem copiar conteúdo invisivelmente. Definir índices, constraints e retenção antes do SQL. Dados pessoais existentes não serão duplicados para DEV.

## 3. Autorização server-side

Acesso profissional a uma entrada exige simultaneamente:

1. auth.uid() e sessão Auth válida; papel profissional ativo e verificado; sessão de cofre profissional válida (token digest, revisão do PIN e expiração).
2. vínculo ativo em que o requester é o profissional destinatário; paciente elegível ao Connect; item/pasta do paciente correto com área thoughts.
3. grant efetivo não revogado/expirado e origem elegível; aplicar exclusões e exigência de autorização individual. Se múltiplas origens, mostrar escopo efetivo ao titular; revogação total exclui todas.
4. modo snapshot retorna somente a revisão autorizada; modo live lê revisão atual elegível. Nunca retornar PIN hashes, conteúdo fora do grant ou metadados de outras pastas.
5. transações de revogar/mover/excluir/alterar PIN e leitura/mutação usam estratégia de concorrência consistente, com ponto de linearização documentado. Requisição iniciada antes da revogação pode ter lido conteúdo autorizado; não reiniciar sessão/cache após resposta tardia. Bloqueio cliente remove imediatamente visualização; invalidação servidor verificada a cada acesso.

Paciente exige sua própria autorização de cofre para conceder/revogar de modo protegido, ler histórico e escrever; oferecer fluxo de emergência de revogação por autenticação forte sem exposição de conteúdo a definir em segurança. Comandos de agenda protegidos por perfil e vínculo. Admin revalida identidade/role/MFA no servidor; não é profissional por consequência da role admin.

## 4. Operações propostas (não implementadas)

RPCs agrupadas, nomes finais após compatibilidade:

- connect_profile_status/submit/withdraw; admin_verify/deny/suspend (backend restrito).
- connect_unlock/close/activity; gestão e recuperação de PIN profissional sem confundir o PIN pessoal.
- connect_invite_create/accept/decline/cancel; connect_link_list/end.
- connect_share_preview/confirm; connect_grants_list/revoke/revoke_all; connect_shared_list/read.
- connect_thread_list/read/comment/revise; histórico de revisões e acesso conforme papel.
- connect_appointment_propose/confirm/request_reschedule/propose_reschedule/cancel/acknowledge/record_outcome/list/history.
- connect_series_propose/confirm/change_future; preparação e reflexão privadas com fluxo de autorização do cofre.
- connect_notifications_list/mark_read; device_register/revoke; worker de envio com payload genérico e dedup.

Parâmetros de autorização do cofre nunca em URL. Derivar identidade do JWT validado e não aceitar user_id de request como identidade. Erro estável e sem dados: NOT_AUTHENTICATED, LOCKED, NOT_ELIGIBLE, NOT_FOUND_OR_FORBIDDEN, EXPIRED, CONFLICT, RATE_LIMITED, INVALID_INPUT. Para revogação e alterações relevantes, exigir revisão esperada e idempotência; não vazar existência de objetos por erro, tamanho ou contagens. Não retornar tokens em logs, cache ou telemetria. Grants de EXECUTE mínimos, funções com search_path fixado e revogação de acesso direto, RLS/constraints defense-in-depth; conferir privilégios de SECURITY DEFINER e usuários reais.

## 5. Agenda e notificações

Usar instantes UTC (timestamptz) + timezone IANA e horário local original para gerar recorrência. Implementar série limitada por data/quantidade, materialização incremental e deduplicação por ocorrência; cobrir fuso, horário de verão, dias 29–31 e conflito. Proposta para mês sem dia escolhido: pedir regra explícita (último dia ou pular), nunca mudar silenciosamente. Reagendamento é proposta até confirmação para a revisão exata. Validar pertencimento de preparação/reflexão ao paciente independentemente de link; excluir conexão não dá acesso ao profissional.

Outbox transacional com fila minimizada, processamento separado, dedup e rechecagem de elegibilidade antes de entregar. Push não é canal de dados privados nem garantia de entrega. Texto genérico e ID opaco; deep link revalida Auth/cofre/ACL. Em logout/desvínculo desativar tokens de instalação e suprimir eventos obsoletos. Sem conteúdo em provedores de push.

## 6. Migrações e operação

Adicionar estruturas em migrations sequenciais após 0012 somente após auditoria do número atual; nenhum cutover 1.1 novo, nenhuma alteração destrutiva. Testar regressão APK 1.1.1 contra schema expandido; feature flags server-side desligadas por padrão, não confiar somente em EXPO_PUBLIC. Usar Kill switch para novas operações e revogar sessões sem bloquear acesso pessoal; disponibilizar revogação pelo titular mesmo quando novos compartilhamentos suspensos. Testar restaurabilidade/reconciliação e não destruir escritas novas ao reverter. Produção requer autorização específica, plano e homologação; SQL de fixtures somente DEV isolado.
