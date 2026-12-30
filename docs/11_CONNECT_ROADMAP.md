# Connect — Roadmap, desenvolvimento e release

Estado inicial: fase 1.2.00, documentação e escopo funcional consolidados; revisão ainda pendente. Histórico de produção 1.1 permanece em docs/03_DEV_STATE.md e docs/06_RELEASE_1_1.md.

| Fase   | Entrega                                   | Gate de saída                                                                                                                                         |
| ------ | ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1.2.00 | Escopo, docs e plano de segurança         | Revisar 29 decisões, pendências explicitadas, branch e baseline verificadas.                                                                          |
| 1.2.01 | Interface, navegação e estados bloqueados | Protótipo/Android DEV, regressão navegação e PIN próprio 1.1.1, acessibilidade, sem conteúdo exposto.                                                 |
| 1.2.02 | Schema incremental e contratos            | Auditar migrations e funções atuais, aprovar decisões de proteção/retensão necessárias, SQL transacional em DEV e regressão antiga; flags desligadas. |
| 1.2.03 | Perfis e PIN profissional                 | Role servidor, isolamento, maioridade, sessão segregada, recuperação, rate limit; Android e SQL negativos.                                            |
| 1.2.04 | Painel web restrito                       | Escolher stack/hosting; admin MFA, verificação titularidade e registros, revisão/suspensão, sem acesso às notas; teste de role/IDOR.                  |
| 1.2.05 | Convites e vínculos                       | Código/link temporário, uso único, par orientado, encerramento, concorrência e antifraude.                                                            |
| 1.2.06 | Compartilhamento                          | Snapshot/live, pasta/futuros, PIN individual, escopos sobrepostos, revogação/expiração e testes de transferência/exclusão.                            |
| 1.2.07 | Discussões                                | Comentários/respostas, revisão, escopo, acesso após revogação, histórico privado.                                                                     |
| 1.2.08 | Agenda                                    | Propostas, confirmação, recorrência, cancelamentos/remarcações, histórico, fusos.                                                                     |
| 1.2.09 | Preparação/reflexão                       | Seleções privadas e criação de entrada privada, nenhuma autorização implícita.                                                                        |
| 1.2.10 | Notificações                              | Device tokens, outbox/push genéricos, opt-in e preferências, logout e dedup; DEV build se dependência nativa aprovada.                                |
| 1.2.11 | Auditoria                                 | Gate de [10_CONNECT_SECURITY.md](10_CONNECT_SECURITY.md), avaliação regulatória, restauração, teste de abuso, compatibilidade 1.1.1.                  |
| 1.2.12 | Testes integrados e homologação           | Evidências das matrizes, regressão geral, revisão final e aprovação humana.                                                                           |
| 1.2.13 | Build e publicação                        | Número/assinatura/URL/artefato verificados, plano de release aprovado, homologação controlada em produção, release e suporte.                         |

Nenhuma fase marcada concluída automaticamente. Aprofundar cada fase com entregáveis pequenos, aprovar antes de alterações estruturalmente relevantes. Registrar contagens reais (executados/aprovados/ignorados; ambiente/commit/data) em docs/03_DEV_STATE.md. Não converter lista planejada em resultados.

## Fluxo Git sugerido

Base: main contendo hotfix homologado, tag v1.1.1 preservada. Antes de iniciar, confirmar publicação/download e integridade do APK 1.1.1 se não registrado. Usar release/1.2, commits em inglês e documentação PT-BR. Não reescrever histórico, tags ou fazer force push. Conferir git status, git diff, pnpm lint, pnpm typecheck, pnpm format:check e suites aplicáveis. Antes de usar Expo/RN/EAS APIs, seguir AGENTS.md e ler docs da versão SDK correspondente. Não atualizar SDK nem adicionar dependências por conveniência.

No início somente docs; não incrementar app.json/package.json/versionCode, mexer na URL/flags, dependências, .env ou Supabase. Antes do build de release, definir 1.2.0 e próximo versionCode superior ao maior distribuído (4 é candidato, não certeza); manter identidade e assinatura e testar atualização sobre 1.1.1. Nunca reutilizar versionCode distribuído.

## Fases de implantação

1. DEV separado, exclusivamente fixtures sintéticas e próprios dispositivos. APIs e flags server-side de Connect desligadas por padrão; testar cliente antigo contra schema expandido.
2. Produção: revisar estado e histórico de migrations manual, backup verificável e restauração isolada autorizada; não copiar dados reais para ambiente dev. Preparar release incremental aditiva, sem cutover do cofre 1.1 nem reexecutar migrations antigas.
3. Pedir autorização explícita para produzir mudanças, conferir URL de produção independente e chave publishable; não expor segredos. Aplicar somente alterações novas verificadas, com transações quando adequadas. Garantir que Kill switch impeça compartilhamentos novos e acesso profissional inseguro, sem bloquear cofre pessoal e meios de revogação.
4. Build EAS com perfil correto, package/assinatura/versionCode, checksums e verificação em dispositivo. Só habilitar Connect para grupo de teste autorizado após gates de privacidade e segurança.
5. Validar Android em produção com conta de teste, inclusive isolamento, sessão antiga, assinatura e acessos. Sem dados clínicos reais em fixtures/testes. Não confundir DEV/prod.
6. Expandir após autorização, publicar release e APK, verificar hash de download. Documentar suporte, avisos, procedimento de suspensão e incidentes. Preservar releases anteriores.
7. Falha: desabilitar novas operações e acesso inseguro preservando revogação e dados; preferir correção para frente. Se restauração necessária, reconciliar eventos e escritas após backup, revogações inclusive; nunca restaurar cegamente.

## Critérios de cronograma

Sem estimativa de dias fixada para uma expansão sensível; planejar após auditoria de schema, infraestrutura admin/push, revisão de segurança e custos. Gratuito inicialmente não equivale a hospedagem ilimitada; testar capacidade, filas, armazenamento e disponibilidade sem prometer serviço clínico contínuo.
