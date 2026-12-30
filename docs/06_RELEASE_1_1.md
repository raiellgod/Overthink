# Overthink 1.1.0 — procedimento de release

Estado em 22/12/2026: cutover concluído e homologação de produção aprovada (20/20). Release 1.1.0 publicada no GitHub.

As seções 1 a 4 registram o procedimento executado, não instruções para repetir a migração em produção. O procedimento da versão 1.1.0 está encerrado.

## 1. DEV

- Conferir branch release/1.1, .env ignorado, URL do DEV e flag 1.1 verdadeira.
- Aplicar somente migration 0012 no DEV já ativo. Não reexecutar migrations anteriores.
- Executar as suites transacionais completas, uma por consulta: v11_transfer.sql (24), v11_pin_recovery.sql (27), v11_session_lifecycle.sql (21), v11_favorites.sql (19), v11_search_privacy.sql (12). A auditoria v11_release_security.sql (8) é somente leitura. Total esperado: 111 verificações. Se qualquer suite falhar, interromper e corrigir. Suites de preparação ou de 1.0 não devem ser executadas no DEV ativo.
- Executar lint, typecheck, formatação, Expo Doctor, auditoria de dependências, exportação Android e `node --test scripts/test-v11-vault-client.cjs scripts/test-v11-release-config.cjs` (50 testes previstos).
- Validar no Android: transferência nas duas direções, cópia/movimento, PIN individual, favoritos, prévia oculta, pasta de destino avulsa, cancelamento, rascunho pendente, concorrência, bloqueio, busca, ordenação, recuperação, login/logout e proteção de tela. Não repetir transferência após erro de rede antes de conferir ambas as abas.
- Commit do candidato somente após testes. Não publicar main/tag ainda.

## 2. Preparar APK de produção antes da troca

- Conferir no projeto Supabase original **Overthink** (não Overthink dev) a URL e chave publishable. Não utilizar service_role ou secret key. Manter .env local apontando para DEV.
- No ambiente EAS production, conferir separadamente EXPO_PUBLIC_SUPABASE_URL, EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY e OVERTHINK_PRODUCTION_SUPABASE_URL (mesma URL conferida independentemente no dashboard de produção). Usar variáveis disponíveis na avaliação de configuração, não credenciais administrativas. O perfil define APP_VARIANT=production e EXPO_PUBLIC_V11_VAULT_ENABLED=true.
- Confirmar que versionCode 2 é superior a todos os APKs de produção já distribuídos; ajustar se necessário. Preservar package com.raielgodinho.overthink, scheme overthink e mesma chave de assinatura Android da 1.0.
- `pnpm dlx eas-cli build --platform android --profile production`. Reutilizar a assinatura existente. Não instalar/distribuir para usuários antes de preparar a janela de manutenção. APK 1.1 aponta para novo modelo, ainda indisponível antes do cutover.
- Validar metadados do APK, versionCode, package, assinatura compatível e disponibilidade do APK (sem publicar). Guardar cópia da 1.0 e do APK candidato.

## 3. Preparação e aprovação de produção (bloqueio obrigatório)

- Verificar acesso administrativo ao projeto correto, usuários/dispositivos afetados, janela de manutenção e plano de comunicação. A 1.0 não acessará conteúdo após o cutover; atualização será obrigatória. Não existe sincronização DEV/produção.
- Resolver todos os rascunhos legados de cada conta/dispositivo (salvar no servidor ou preservar explicitamente os textos em local privado). Rascunhos locais legados não migram automaticamente. As duas bases devem permanecer independentes.
- Criar backup restrito e verificável de todos os dados necessários, incluindo auth, schema privado, hashes, políticas e funções; confirmar capacidade de restauração com um ensaio isolado. Um dump parcial não é garantia de recuperação. Não copiar dados pessoais para o DEV de testes. Se o plano do Supabase não disponibilizar backup restaurável, interromper até obter uma estratégia completa e ensaiada. Não enviar backups ou credenciais ao Git/chat.
- Executar `supabase/release/v11_preflight.sql` somente leitura no projeto original e revisar resultados juntamente com histórico das migrations. Marcadores não comprovam instalação integral; não reaplicar scripts que já estejam instalados, nem ignorar estados parciais. Conferir 0001–0006 em relação ao código e esquema reais; determinar quais 0007–0012 faltam.
- Ensaiar migrações e ativação em banco isolado representativo da 1.0, com fixtures fictícias e comparar integridade por conta. A função refresh_v11_snapshot existente compara valores e vínculos sem retornar conteúdo.
- Só prosseguir com aprovação explícita após resultados DEV, backup/ensaio, APK candidato e inventário conhecido.

## 4. Janela de manutenção / cutover (não executar antecipadamente)

- Parar clientes antigos e escritas; verificar projeto original. Aplicar em ordem exclusivamente as migrations faltantes confirmadas (0007, 0008, 0009, 0010, 0011, 0012). Conferir sucesso de cada uma. Até a ativação, o legado continua fonte oficial. Não atualizar DEV com dados de produção.
- Conferir estado de preparação: `activated_at is null`, `refreshed_at is not null` em overthink_private.v11_storage_state. Executar o preflight novamente, confirmar instalação das APIs e integridade. Não reexecutar rotina de snapshot depois de ativar.
- Após aprovação na janela, executar **supabase/release/v11_cutover.sql** integralmente uma vez. A rotina administrativa existente bloqueia escritas legadas, atualiza snapshot, compara dados/vínculos, revoga as APIs antigas e ativa o modelo em uma transação. Se houver erro de rede (resultado incerto), consultar estado antes de repetir. Resultado esperado: modelo_ativo=true, copia_criada=true.
- Executar somente a auditoria sem fixtures `v11_release_security.sql` (8/8) e validar dados reais com autorização do titular, sem exportar conteúdos. Confirmar versões antigas bloqueadas. Não executar suites de fixtures na produção.
- Instalar o APK 1.1 sobre a versão 1.0, sem desinstalar ou limpar dados. Confirmar mesmo package/assinatura, login, PIN, conteúdo migrado, pastas, favoritos, leitura/edição e transferências em conta de teste de produção e validação autorizada dos dados anteriores. Nunca confundir conta DEV com produção.

## 5. Plano de falha e publicação

- Antes do cutover: se houver falha, interromper; o legado permanece a fonte oficial se a ativação não tiver sido confirmada. Investigar sem remover tabelas.
- Após cutover: não reativar legado nem restaurar backup antigo indiscriminadamente. Novas escritas da 1.1 precisam ser preservadas/reconciliadas antes de restaurar. Se falhar, suspender acesso/escritas, preservar cópia atual e consultar plano de restauração validado. Preferir correção para frente quando segura.
- Somente após validação de produção: atualizar documentação de resultados, commit/push release/1.1, merge sem force push em main preservando histórico, tag v1.1.0 e GitHub Release com APK verificado; manter v1.0.0 intacta. Não anunciar 1.1 como publicada antes.

### Encerramento das fases 1.1.06C e 1.1.07

Data: 21/12/2026

- SQL: 111/111 aprovados no DEV.
- Android: 20/20 aprovados.
- Testes automatizados: 50/50 aprovados na cópia de desenvolvimento.
- Transferências entre áreas validadas.
- Migration 0012 validada.
- Regressões funcionais não identificadas nos testes executados.
- Seis vulnerabilidades de dependências corrigidas.
- Auditoria de produção sem vulnerabilidades conhecidas detectadas.
- Expo SDK preservado.
- Bundle Android exportado com sucesso.
- Ambiente de produção preservado.
- Estado: validação funcional concluída no DEV.
- Próxima etapa: preparação e publicação da versão 1.1.0 em produção.

### Homologação de produção e encerramento técnico da 1.1.08

Data: 22/12/2026.

| Verificação                                  | Resultado       |
| -------------------------------------------- | --------------- |
| Build Android de produção                    | Concluído       |
| Package e assinatura compatíveis com a 1.0.0 | Aprovados       |
| versionCode                                  | 2 (anterior: 1) |
| Backup pré-cutover e checksums               | Verificados     |
| Restauração isolada e ensaio de migração     | Aprovados       |
| Migrations 0007–0012 em produção             | 6/6             |
| Marcadores do preflight após preparação      | 9/9             |
| Integridade dos registros legados            | Aprovada        |
| Ativação transacional da 1.1                 | Confirmada      |
| Auditoria SQL de segurança em produção       | 8/8             |
| Homologação funcional Android em produção    | 20/20           |

A versão 1.1.0 está ativa e homologada em produção. A atualização sobre a versão anterior foi validada sem desinstalar o aplicativo. Os dados legados foram preservados e as APIs antigas foram bloqueadas. A atualização para 1.1.0 é obrigatória para acessar o backend migrado.

O histórico de migrations da produção foi controlado manualmente; não executar `supabase db push`, reaplicar migrations ou repetir o cutover sem uma nova análise do ambiente. Não restaurar backups antigos indiscriminadamente após novas escritas.

O APK final está aprovado para distribuição. A publicação no GitHub Releases depende da conclusão do merge, da tag `v1.1.0` e do envio do APK verificado. A tag e a release anteriores devem permanecer preservadas.

## Encerramento do hotfix 1.1.1

Data: 30/12/2026.

- Corrigido o ciclo de bloqueio causado pelo preenchimento automático do Google nos campos de PIN.
- Implementado teclado numérico próprio para entrada de PIN.
- Homologação Android DEV: 10/10.
- Testes automatizados: 50/50.
- ESLint, TypeScript e Prettier aprovados.
- Build Android de produção concluído.
- Package e assinatura compatíveis com a versão anterior.
- Versão: 1.1.1.
- versionCode: 3.
- Homologação Android em produção: 10/10.
- Atualização sem desinstalação ou perda de dados validada.
- Nenhuma migration ou alteração no banco de dados.
- Estado: aprovado para publicação no GitHub Releases.
