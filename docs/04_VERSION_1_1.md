# Overthink 1.1.0 — Privacidade sem atrito

Data de aprovação: 19/12/2026.
Estado: implementação concluída e homologada em produção em 22/12/2026; APK aprovado para publicação.
Base: 1.0.0 (tag preservada); desenvolvimento em branch `release/1.1`.

Este documento prevalece sobre as regras da 1.0 exclusivamente para a versão 1.1. Os documentos anteriores preservam o histórico do produto. A interface continua em português brasileiro, exclusivamente escura, com a identidade visual atualizada no ícone e na tela de abertura.

## 1. Decisões aprovadas

- Tempo de bloqueio configurável: 1, 3, 5, 10 ou 15 minutos, ou somente ao sair/bloquear manualmente. Padrão: 5 minutos.
- Pastas simples, sem subpastas e sem hierarquia obrigatória entre pastas, projetos e ideias.
- Prévia de até 20 caracteres do texto, após o desbloqueio da aba; permitir ocultar a prévia por item.
- Recuperação de PIN individual mediante PIN universal atual, sem confirmação por e-mail adicional.
- Sessões independentes de Pensamentos e Projetos. Ao trocar de aba, encerrar a autorização da aba anterior; ao retornar, solicitar o PIN universal novamente.

- Assinatura visual escondida em homenagem à Pombagira Menina, sem interferência na funcionalidade do aplicativo.

Universais e individuais são PINs de seis dígitos. O PIN universal é obrigatório; o individual é opcional. A recuperação do PIN individual é uma ação explícita, não um atalho silencioso na leitura normal.

## 2. Atividade, bloqueio e rascunhos

A implementação 1.0 renova o temporizador por eventos de toque na interface, mas a digitação atualiza apenas o estado do formulário. Quando o cofre bloqueia, a desmontagem da tela elimina o texto ainda não salvo.

Na 1.1, centralizar a detecção de atividade. Renovar o prazo com toques, rolagem, navegação e alterações de texto, incluindo digitação contínua, exclusão ou colagem quando permitida. O teclado aberto, por si só, não mantém a sessão ativa. Medir a inatividade pelo último evento efetivo, não pelo tempo total de permanência no editor. Não renovar sessões por tarefas de fundo.

Ao minimizar, apagar a tela, bloquear manualmente, sair da conta ou trocar de aba, impedir acesso imediato ao conteúdo da sessão correspondente. Preservar a proteção contra capturas de tela e a ausência de conteúdo visível na tela de aplicativos recentes. A opção sem temporizador não desativa esses bloqueios.

Salvar rascunhos automaticamente, tanto de novos textos quanto de edições; armazenar localmente com criptografia autenticada, utilizando chave protegida pelo armazenamento seguro da plataforma. Validar a implementação e os limites de armazenamento antes de escolher dependências. Nunca persistir PIN em claro, conteúdo em logs ou rascunhos em cache não protegido.

- Vincular cada rascunho à conta, aba e identificador de registro, quando existir.
- Persistir durante a escrita e tentar concluir a gravação pendente antes do bloqueio, sem atrasar a ocultação da tela.
- Exibir estado de salvamento real; em falha, indicar que o rascunho ainda não foi salvo.
- Restaurar após autenticar a aba e, para edição de item individual, verificar sua autorização individual ou executar a recuperação explícita.
- Rascunho de novo item com PIN individual escolhido não guarda o PIN; solicitar sua definição novamente antes da gravação definitiva.
- Não sobrescrever silenciosamente uma versão do servidor alterada por outro dispositivo.
- Apagar o rascunho somente após confirmação de gravação definitiva ou descarte explícito.
- Não expor rascunhos de outra conta; no logout, manter apenas cópia criptografada isolada se necessário para retomada pela mesma conta, nunca conteúdo aberto.

Rascunho local não é backup garantido. Desinstalação, dano ao aparelho ou falha de gravação podem causar perda. A confirmação de salvamento no servidor continua sendo a referência para registros definitivos.

## 3. Organização e interface

Pensamentos e Projetos terão o mesmo padrão de navegação e CRUD, mas serão áreas independentes.

- Pensamentos: reflexões, sentimentos, desabafos e experiências.
- Projetos: ideias de trabalho, sonhos, objetivos e criatividade.
- Cada área aceita textos avulsos ou textos agrupados em uma pasta temática opcional.
- Uma pasta pertence a uma única área. Não há subpastas.
- A tela inicial de cada área mostra pastas, somente textos avulsos e botão de criação contextual. Textos agrupados e suas prévias aparecem exclusivamente dentro da pasta correspondente; movimentar um texto atualiza sua lista de destino.
- Criar, editar, renomear, mover, copiar e excluir; não exigir passagem por uma entidade Projeto para escrever uma ideia.
- Ao excluir uma pasta, oferecer manter os registros como avulsos (opção padrão) ou excluir o conteúdo mediante confirmação explícita e autorização individual quando aplicável.
- Reutilizar componentes e serviços comuns, sem duplicar telas desnecessariamente.
- Acessibilidade: rótulos, contraste, escala de fonte, navegação por teclado e leitores de tela; jamais anunciar conteúdo bloqueado.

### Assinatura visual — homenagem à Pombagira Menina

Incluir um símbolo autoral discreto combinando uma rosa e um tridente, como homenagem pessoal do criador, sem apresentá-lo como ponto riscado tradicional ou símbolo exclusivo de uma entidade.

Aplicação aprovada: opção A (rosa e tridente integrados), com maior discrição e presença em todas as telas navegáveis. Marca estática de 14 × 16 unidades de layout, violeta profundo (#403047), em uma camada global no canto superior direito da área segura; validar a execução no Android. Não utilizar texto religioso, animações, ações secretas, identificadores de usuários ou dados privados. Não comprometer a leitura, a acessibilidade, a proteção de tela ou o fluxo de autenticação. A marca deve ser apenas decorativa, sem foco ou anúncio por leitor de tela.

Implementar na fase 1.1.04, usando um recurso visual original e sem novas dependências se possível. Não alterar o ícone principal do aplicativo.

### Privacidade da listagem

Antes do desbloqueio da aba: nenhum nome, trecho, contagem vinculada a conteúdo ou resultado de busca privado.

Após desbloqueio: nomes das pastas aparecem com a primeira letra e oito marcadores fixos (por exemplo, R••••••••). O nome completo só deve ser revelado ao usuário em ação explícita de visualização/edição dentro da sessão autorizada.

Mostrar até 20 caracteres visuais iniciais dos textos, seguidos de reticências quando truncados, além da data e do estado de proteção. Calcular a prévia no servidor; não enviar o texto completo de um item individual bloqueado apenas para truncá-lo no cliente. Respeitar a opção de ocultar prévia, inclusive em buscas. Para itens individuais, a prévia habilitada é divulgação intencional sob o PIN universal da aba, não autorização para ler o conteúdo integral.

Busca deve considerar somente metadados e prévias permitidos, nunca revelar conteúdo oculto por resultados, contagens ou sugestões. Incluir favoritos, ordenação por criação/modificação e transferências entre áreas; o conteúdo integral exige sua autorização correspondente.

## 4. Sessões e recuperação

Após login, a aba ativa começa bloqueada. O PIN universal abre apenas essa aba. A troca para a outra descarta a autorização anterior. Navegar em pastas ou criar e editar textos comuns não exige redigitar o PIN enquanto a mesma sessão permanece válida.

Conteúdo com PIN individual exige desbloqueio próprio ao abrir; a autorização vale para aquele item enquanto estiver aberto, incluindo edição. Ao sair do item, bloquear, trocar de aba ou alterar a proteção, invalidar essa autorização. A exclusão exige confirmação; não usar a exclusão de pasta como atalho para contornar PIN individual.

Recuperação: opção explícita Esqueci meu PIN individual > informar PIN universal atual > validar no servidor > definir novo PIN individual, voltar à proteção universal ou excluir após confirmação. O PIN antigo nunca é revelado. Aplicar bloqueio e limitação de tentativas existentes; não tentar automaticamente dois hashes após um PIN incorreto.

O PIN universal torna-se uma chave mestra de recuperação. Quem o conhece e possui uma sessão de conta válida poderá assumir o acesso a um item individual. Isso é uma decisão de produto aprovada, não uma proteção independente contra quem conhece o PIN universal.

Autorizar operações no servidor, não somente por estado visual. Projetar autorização temporária vinculada a usuário, aba, sessão e, quando aplicável, item, com validade e revogação. Não persistir autorizações abertas em armazenamento local nem expor PIN, hashes ou chaves de administração. A sessão deve respeitar as regras de inatividade e encerramento; a duração máxima e estratégia de revogação no servidor serão validadas na implementação. Manter RLS, tabelas privadas, RPCs com escopo mínimo, isolamento entre contas e rate limiting. Sem publicidade de dados nem promessa de criptografia ponta a ponta.

## 5. Migração de dados e compatibilidade

Não alterar migrations históricas 0001–0006. Criar migrations aditivas a partir da próxima numeração disponível. Desenvolver e testar com Supabase de desenvolvimento ou banco de teste, jamais com dados pessoais como fixtures.

Modelo conceitual proposto: pastas e entradas associadas à área (thoughts/projects), com folder_id opcional, propriedade por usuário, conteúdo, datas, PIN individual opcional e configurações de prévia/favorito. Implementação física será definida após revisão das RPCs atuais.

Mapeamento a validar:

- Pensamentos atuais passam a entradas de Pensamentos, mantendo conteúdo, datas e hashes individuais.
- Ideias existentes passam a entradas de Projetos, mantendo conteúdo e datas.
- Projetos existentes viram pastas simples; preservar nome e descrição (descrição como entrada própria se necessário).
- Pastas antigas com projetos serão representadas sem nível adicional, por exemplo, usando nome combinado para cada pasta de projeto; preservar também pastas sem projetos.
- Preservar identificadores quando viável; manter correspondência rastreável quando houver transformação.
- Contas, configuração de PIN universal, recuperação e histórico de limitação de tentativas permanecem.

Antes de qualquer mudança em produção: backup restrito, ensaio de restauração, migração transacional testada, comparação de contagens e conteúdo por conta, verificação de integridade e plano de rollback. Não excluir tabelas ou dados antigos antes da validação.

Definir compatibilidade da 1.0: testar APIs existentes durante a transição e evitar dois conjuntos de dados editáveis sem sincronização. Se não for possível oferecer compatibilidade segura, planejar janela de manutenção e atualização obrigatória, com proteção server-side contra escritas antigas. Não executar a migração em produção sem aprovação e verificação explícitas.

## 6. Roadmap e critérios de conclusão

| Fase   | Entrega                                                 | Estimativa | Estado                          |
| ------ | ------------------------------------------------------- | ---------- | ------------------------------- |
| 1.1.00 | Documentação e preparação                               | 30 min     | Concluída                       |
| 1.1.01 | Temporizador e atividade de digitação                   | 1 h        | Concluída                       |
| 1.1.02 | Rascunhos protegidos e retomada                         | 1h30–2h30  | Concluída                       |
| 1.1.03 | Banco, migração e compatibilidade                       | 2 h        | Concluída                       |
| 1.1.04 | Interface unificada, pastas simples e assinatura visual | 2–3 h      | Concluída                       |
| 1.1.05 | Sessões e recuperação individual                        | 1h30–2h30  | Concluída                       |
| 1.1.06 | Busca, favoritos, ordenação e organização               | 1–2 h      | Concluída                       |
| 1.1.07 | Testes de regressão e segurança                         | 1h30–2h    | Concluída                       |
| 1.1.08 | Documentação, APK e release                             | 1 h        | Homologada; publicação pendente |

Estimativa total inicial: 12–16h30 de trabalho ativo, sem contar espera de builds e eventuais ajustes de migração. Reestimar ao concluir a fase 1.1.03.

### Checklist de aceitação

- Digitar continuamente por mais de 60 segundos e mais que o timeout configurado sem bloqueio indevido.
- Verificar bloqueio real após cessar a atividade, inclusive com teclado aberto; testar cada opção de tempo.
- Testar minimizar, bloquear manualmente, apagar a tela, trocar de aba e retornar.
- Restaurar rascunho salvo de criação e edição após bloqueio, encerramento/reabertura do app e falha de rede; não expor conteúdo antes do PIN.
- Confirmar isolamento de rascunhos, pastas, entradas e sessões entre duas contas.
- Criar texto avulso e em pasta nas duas áreas; editar, mover, copiar, pesquisar e excluir conforme as regras.
- Validar assinatura visual discreta, sem competição com os controles, sem interação oculta e sem impacto no desempenho ou na acessibilidade.
- Conferir máscara fixa da pasta, prévia limitada a 20 caracteres, opção de ocultar e ausência de vazamento por busca, acessibilidade ou aplicativos recentes.
- Confirmar que a troca de aba exige PIN e a navegação dentro da aba não exige repetição desnecessária.
- Validar PIN individual incorreto, recuperação explícita com PIN universal correto/incorreto, substituição e invalidação do antigo, remoção da proteção e exclusão confirmada.
- Confirmar que o PIN universal não abre silenciosamente um item individual pelo fluxo normal.
- Testar rate limiting, RPCs, RLS, ausência de acesso direto e isolamento entre usuários.
- Testar migração com dados representativos da 1.0 e preservar descrições, datas, itens, hashes e vínculos.
- Testar atualização Android 1.0 → 1.1 sem desinstalar, usando o mesmo package e assinatura; planejar versionCode 2 e versão 1.1.0 após validações.
- Aprovar lint, TypeScript, Prettier, Expo Doctor, auditoria e build APK; documentar riscos residuais.
- Publicar tag v1.1.0 e APK somente depois da aprovação final; não alterar tag v1.0.0.

## 7. Fluxo de desenvolvimento

Os registros de fase são históricos; a homologação final de produção consta ao final deste documento.

Usar pnpm, VS Code, Git Bash, commits em inglês e documentação PT-BR. Trabalhar em release/1.1; não modificar main ou publicar produção sem aprovação. Antes de cada commit, executar as verificações aplicáveis, verificar .env ignorado, executar git add . e revisar git status/diff staged. Atualizar docs/03_DEV_STATE.md ao final das fases; não declarar implementação aprovada sem testes reais.

Fase concluída: 1.1.03A — comparação atômica de versões (SQL 12/12 e Android 10/10 aprovados).

Registro histórico da fase: 1.1.03B — estrutura privada e preparação da migração (validação pendente).

Próxima etapa: 1.1.04 — APIs, interface unificada e ativação controlada no DEV.

### Estratégia de transição do modelo de armazenamento

A migration 0008 cria as tabelas privadas de preparação v11_folders,
v11_entries e v11_storage_state. A primeira cópia dos registros é
transacional, somente com dados do próprio ambiente. As tabelas históricas e
as RPCs da 1.0 permanecem como fonte oficial até a ativação do novo modelo.
A cópia não tem API de cliente e não deve receber gravações do aplicativo.

A fase 1.1.04 deverá criar as APIs protegidas e executar a ativação no DEV
somente quando os fluxos antigos puderem ser bloqueados no servidor.
A ativação exige uma nova cópia sob bloqueio de escritas legadas, verificação
de integridade, revogação das operações legadas de conteúdo e mudança do
estado de armazenamento na mesma transação. A rotina de reconstrução é
administrativa e recusa execução após ativação. Não reativar a versão 1.0
após gravações no novo modelo sem reconciliar os dados; backup e plano de
restauração são requisitos de publicação, não tarefas já concluídas.

O mapeamento de origem não depende da área atual, permitindo futuras
transferências. Cópias novas devem ter nova identidade sem origem legada
duplicada; em transferência, conflitos de identificadores entre áreas exigem
remapeamento explícito. Durante a preparação, identificadores gerados para
pastas antigas vazias e entradas de descrição podem mudar a cada reconstrução;
não devem ser utilizados por clientes antes do cutover.

Rascunhos pendentes da 1.0/1.1.02 precisam de tratamento explícito antes
da ativação, em especial descrições de projetos e ideias. Não descartar
rascunhos automaticamente nem permitir sobrescrita por versões desatualizadas.

Fase concluída: 1.1.04A — APIs protegidas (SQL 54/54 e Android 5/5 aprovados).

Fase concluída: 1.1.03B — SQL 27/27 e Android 4/4 aprovados.

Registro histórico da fase: 1.1.04B — interface compartilhada ativada no DEV; Android 20/20 aprovados. Ajuste final de listagem por pasta aprovado: 4/4 testes complementares. Próxima etapa: 1.1.04C — assinatura visual.

Antes da ativação, resolver os rascunhos legados de todas as contas e dispositivos DEV, encerrar clientes antigos e preservar backup dos dados importantes. Os novos slots não retomam automaticamente rascunhos legados. Ativar somente no DEV com a rotina administrativa da migration 0009. Após a ativação, iniciar o cliente com EXPO_PUBLIC_V11_VAULT_ENABLED=true e a URL DEV. Não retornar ao modelo legado após escritas novas sem reconciliação. Produção permanece inalterada.

### Encerramento da fase 1.1.04B

- Android: 24/24 testes aprovados.
- Testes simulados: 6/6 aprovados.
- Expo Doctor: 20/20 aprovados.
- Interface unificada validada no DEV.
- Organização por pastas aprovada.
- Produção preservada.
- Estado: concluída funcionalmente.
- Próxima etapa: 1.1.04C — assinatura visual.

Fase 1.1.04C concluída: Android 6/6 aprovado. Próxima fase: 1.1.05.

### Encerramento da fase 1.1.04C

- Android: 6/6 aprovados.
- Assinatura global de rosa e tridente validada.
- Privacidade e navegação preservadas.
- Fase 1.1.04 concluída funcionalmente.
- Próxima fase: 1.1.05 — sessões e recuperação individual.

Fase 1.1.05A: RPC de gestão e recuperação individual preparada; validação SQL no DEV aprovada. A interface, os ajustes finais de sessão e a produção ainda não foram alterados.

### Encerramento da fase 1.1.05A

- SQL: 27/27 aprovados.
- Android: 4/4 aprovados.
- Expo Doctor: 20/20 aprovados.
- Migration 0010 validada no DEV.
- Produção preservada.
- Estado: concluída funcionalmente.
- Próxima etapa: 1.1.05B — interface de recuperação individual.

Fase 1.1.05B: interface de recuperação e gerenciamento individual preparada. A confirmação do PIN universal e da ação ocorre em uma única RPC atômica, com retorno à listagem. Validação Android aprovada (16/16); sem nova migration e sem mudanças em produção.

### Encerramento da fase 1.1.05B

- Android: 16/16 aprovados.
- Testes simulados: 13/13 aprovados.
- Recuperação e gerenciamento individual validados.
- Produção preservada.
- Estado: concluída funcionalmente.
- Próxima etapa: 1.1.05C — sessões, expiração e bloqueio.

Fase 1.1.05C: revisão do ciclo de autorização preparada. A configuração zero significa sem temporizador local configurável, não autorização ilimitada. Mantêm-se os tetos independentes do servidor (15 minutos sem atividade informada e 8 horas absolutas) e a margem preventiva do cliente (14 minutos e 7h59). Validações SQL e Android no DEV aprovadas.

### Encerramento da fase 1.1.05C

- SQL: 21/21 aprovados.
- Android: 14/14 aprovados.
- Testes simulados: 23/23 aprovados.
- Sessões, expiração e bloqueios validados.
- Produção preservada.
- Fase 1.1.05 concluída funcionalmente.
- Próxima etapa: 1.1.06.

### Encerramento da fase 1.1.06A

- SQL: 19/19 aprovados.
- Android: 14/14 aprovados.
- Testes simulados: 31/31 aprovados.
- Favoritos persistentes validados.
- Ordenação por criação e modificação validada.
- Isolamento das listagens por pasta validado.
- Proteção por PIN individual preservada.
- Migration 0011 validada no DEV.
- Produção preservada.
- Estado: concluída funcionalmente.
- Próxima etapa: 1.1.06B — busca protegida.

### Encerramento da fase 1.1.06B

- SQL: 12/12 aprovados.
- Android: 16/16 aprovados.
- Testes simulados: 40/40 aprovados.
- Busca protegida validada.
- Pesquisa insensível a acentos e maiúsculas validada.
- Integração com favoritos e ordenação validada.
- Isolamento dos textos por pasta preservado.
- Proteção das prévias ocultas preservada.
- Descarte da pesquisa após bloqueio validado.
- Sem novas migrations ou dependências.
- Produção preservada.
- Estado: concluída funcionalmente.
- Próxima etapa: 1.1.06C — transferências entre áreas.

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
