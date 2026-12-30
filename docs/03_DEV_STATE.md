# Overthink — Estado de desenvolvimento

Última atualização: 30/12/2026.

## Estado geral

- Versão validada: 1.1.1.
- Plataforma: Android.
- Repositório: https://github.com/raiellgod/Overthink
- Branch principal: main.
- Base 1.1.1 homologada; planejamento 1.2.0 em revisão técnica.
- Estado: 1.1.1 homologada em produção (10/10 testes Android); APK aprovado para publicação. Connect 1.2.0 em planejamento; não implementado.

## Cronograma de desenvolvimento da 1.0.0 (histórico)

| Fase | Entrega                                       | Estado    |
| ---- | --------------------------------------------- | --------- |
| 00   | Ambiente e repositório                        | Concluída |
| 01   | Supabase, RLS, autenticação e PIN             | Validada  |
| 02   | Navegação, design system, cofre e bloqueio    | Concluída |
| 03   | Pensamentos protegidos                        | Concluída |
| 04   | Pastas, projetos, ideias e transferência      | Concluída |
| 05   | Testes funcionais, privacidade e documentação | Concluída |
| 06   | APK final e release 1.0.0                     | Validada  |

## Diretrizes de desenvolvimento

- IA como professora e parceira de programação.
- Trabalhar em blocos verificáveis.
- Entregar arquivos completos com seus caminhos.
- Utilizar pnpm como gerenciador de dependências.
- Utilizar o terminal do VS Code.
- Utilizar git add . antes dos commits.
- Commits em inglês.
- Documentação em português brasileiro.
- Não publicar credenciais ou dados pessoais.
- Consultar a documentação oficial das tecnologias.
- Não sacrificar segurança ou testes para cumprir prazos.
- Não implementar funcionalidades fora do escopo.
- Planejar novas versões somente após aprovação do escopo.
- Atualizar este documento com evidências reais.

## Fase 00 — Ambiente e repositório

Estado: Concluída.

Commit: `63bdc11`.

### Ambiente validado na fase

- Windows e Git Bash.
- Visual Studio Code.
- GitHub Desktop.
- Node.js 24.15.0.
- pnpm 10.33.4.
- Git 2.54.0.
- Expo SDK 58.
- Expo Router 58.1.0.
- React 19.3.0.
- React Native 0.88.2.
- TypeScript 6.0.3.
- ESLint 9.39.5.
- Prettier 3.10.3.

### Entregas

- Repositório criado e publicado.
- Projeto Expo inicializado.
- TypeScript configurado.
- ESLint e Prettier configurados.
- Dependências instaladas.
- Variáveis de ambiente configuradas.
- Gitignore configurado.
- Documentação inicial adicionada.
- Execução Android e web validada.
- Expo Doctor: 20/20 verificações aprovadas.

## Fase 01 — Autenticação e segurança

Estado: Validação funcional concluída.

Commit principal: `0784ec1`.

Período: 14/12/2026 a 17/12/2026.

### Banco de dados

- Supabase configurado.
- PostgreSQL configurado.
- Schema privado overthink_private.
- Row Level Security habilitado.
- Acesso direto às tabelas privadas negado.
- Funções RPC com identificação do usuário autenticado.
- Isolamento de dados entre usuários.
- Validação server-side do PIN.
- Hash de PIN utilizando bcrypt.
- Controle persistente de tentativas incorretas.
- Bloqueios progressivos por conta e registro.
- Serialização de operações concorrentes de PIN.
- Recuperação do PIN mediante chave de recuperação.
- Armazenamento somente do hash da chave de recuperação.

### Migrations

- 0001_initial_schema.sql
- 0002_pin_security.sql
- 0003_thought_security.sql
- 0004_project_security.sql
- 0005_pin_rate_limit_hardening.sql
- 0006_pin_recovery.sql

As operações de pensamentos e projetos possuem
implementação inicial no banco de dados.

As respectivas interfaces ainda serão desenvolvidas
nas fases 03 e 04.

### Autenticação

- Cadastro por e-mail e senha.
- Login por e-mail e senha.
- Login Google.
- OAuth com PKCE S256.
- Confirmação de e-mail por OTP.
- Recuperação de senha por OTP.
- Persistência da sessão.
- Proteção contra recuperação de senha interrompida.
- Logout funcional.

### Privacidade

- Cadastro do PIN padrão.
- Alteração do PIN padrão.
- Recuperação do PIN padrão.
- Invalidação da chave de recuperação antiga.
- Suporte server-side a PIN individual.
- Bloqueio manual.
- Bloqueio automático por inatividade.
- Bloqueio ao minimizar o aplicativo.
- Proteção contra capturas de tela.
- Proteção contra prévias do aplicativo.
- Listagem de pensamentos sem conteúdo ou hashes.
- Nenhuma implementação de biometria.
- Nenhuma implementação de criptografia ponta a ponta.

### Testes automatizados

| Arquivo                              | Resultado |
| ------------------------------------ | --------- |
| supabase/tests/phase_01_security.sql | 19/19     |
| supabase/tests/pin_rate_limit.sql    | 5/5       |
| supabase/tests/pin_recovery.sql      | 9/9       |
| scripts/test-security-api.mjs        | 9/9       |

Total: 42 testes automatizados aprovados.

### Testes Android

- APK de desenvolvimento instalado: aprovado.
- Login por e-mail e senha: aprovado.
- Login Google: aprovado.
- Confirmação de cadastro por OTP: aprovado.
- Recuperação de senha por OTP: aprovado.
- Recuperação interrompida: aprovado.
- Restauração de sessão: aprovado.
- Cadastro do PIN padrão: aprovado.
- Alteração do PIN e rejeição de PIN incorreto: aprovado.
- Recuperação do PIN e invalidação da chave antiga: aprovado.
- Bloqueio manual e por inatividade: aprovado.
- Bloqueio ao minimizar: aprovado.
- Proteção contra capturas e prévias: aprovado.
- Logout: aprovado.

Total: 14/14 testes Android aprovados.

Login Google revalidado após a exigência de PKCE S256.

### Testes de concorrência

Validação pela API real com duas contas temporárias.

- 5 rodadas de requisições simultâneas.
- 8 requisições por rodada.
- 40 requisições totais.
- 5 tentativas incorretas registradas.
- 35 tentativas bloqueadas.
- Bloqueio global confirmado.
- Isolamento entre usuários confirmado.
- Acesso direto ao conteúdo privado negado.

### Resultado consolidado

- Testes SQL: 33/33.
- Testes Android: 14/14.
- Testes API: 9/9.
- Total: 56/56 testes aprovados.

### Encerramento

A validação funcional da fase está concluída.

A publicação do commit complementar depende da
aprovação das verificações locais de lint, TypeScript,
formatação e revisão dos arquivos preparados para commit.

## Fase 02 — Navegação, design system e cofre

Estado: Concluída.

### Entregas

- Design tokens centralizados.
- Paleta escura oficial implementada.
- Tipografia Inter.
- Ícones Lucide.
- Navegação inferior com Pensamentos e Projetos.
- Cabeçalho com bloqueio e configurações.
- Rotas protegidas pela autenticação.
- Verificação da configuração obrigatória do PIN.
- Bloqueio manual e por inatividade.
- Bloqueio ao minimizar o aplicativo.
- Proteção contra capturas de tela.
- Componente reutilizável de cartão bloqueado.
- Componente reutilizável de solicitação de PIN.
- Estados reutilizáveis de erro, vazio e carregamento.

### Validação

- Navegação validada no Android.
- Configurações acessíveis.
- Bloqueios e proteção de tela validados.
- ESLint aprovado.
- TypeScript aprovado.
- Prettier aprovado.
- Dependências verificadas.
- APK de desenvolvimento atualizado.

Os componentes de operações protegidas serão
integrados e testados funcionalmente nas fases 03 e 04.

## Fase 03 — Pensamentos protegidos

Estado: Concluída.

### Entregas

- Listagem de pensamentos agrupada por data.
- Cadastro com PIN padrão ou individual.
- Leitura protegida mediante PIN.
- Edição protegida mediante PIN.
- Exclusão protegida mediante PIN.
- Alteração do PIN individual.
- Integração com as RPCs existentes.
- Ausência de prévias de conteúdo.
- Limpeza de conteúdo ao bloquear ou sair da tela.
- Correção de bloqueios indevidos ao abrir o teclado.

### Segurança

- Validação do PIN realizada no servidor.
- PIN padrão não permite contornar PIN individual.
- Bloqueio manual e automático preservados.
- Bloqueio ao minimizar o aplicativo.
- Bloqueio ao apagar a tela.
- Bloqueio após 60 segundos de inatividade.
- Proteção contra capturas de tela e prévias.
- Perdas temporárias de foco do Android não bloqueiam
  automaticamente o cofre enquanto o aplicativo permanece ativo.
- Nenhuma alteração nas regras de segurança do banco.

### Testes Android

- Cadastro com PIN padrão: aprovado.
- Cadastro com PIN individual: aprovado.
- Leitura protegida: aprovado.
- Edição utilizando o teclado: aprovado.
- Abertura e fechamento do teclado: aprovado.
- Bloqueio ao minimizar: aprovado.
- Bloqueio ao apagar a tela: aprovado.
- Bloqueio por inatividade: aprovado.
- Bloqueio manual: aprovado.
- Proteção contra capturas: aprovado.
- Rejeição de PIN incorreto: aprovado.
- Isolamento entre PIN padrão e individual: aprovado.
- Alteração de PIN e invalidação do anterior: aprovado.
- Exclusão protegida: aprovado.
- Nova autenticação ao reabrir pensamento: aprovado.
- Ausência de prévias: aprovado.

Total: 16/16 testes Android aprovados.

Próxima fase: 04 — Pastas, projetos, ideias e transferência.

## Fase 04 — Pastas, projetos, ideias e transferência

Estado: Concluída.

### Entregas

- CRUD de pastas, projetos e ideias.
- Organização hierárquica do conteúdo.
- Serviços integrados às RPCs existentes.
- Formulários reutilizáveis.
- Sessão temporária de Projetos.
- Cópia e movimentação de pensamentos para projetos.
- Cópia e movimentação de ideias para pensamentos.
- Escolha de PIN padrão ou individual no pensamento de destino.
- Confirmação de exclusões e transferências.

### Segurança

- PIN validado no servidor em cada operação protegida.
- PIN temporário de Projetos mantido exclusivamente em memória.
- Nenhuma persistência do PIN em claro.
- Proteção individual dos pensamentos preservada.
- Bloqueio manual e automático preservado.
- Transferências realizadas por RPCs.
- Movimentações atômicas no PostgreSQL.
- Ausência de prévias de conteúdo protegido.

### Validação Android

- Sessão de Projetos: 8/8 testes aprovados.
- Transferências e testes complementares: 10/10 aprovados.
- Validação de PIN incorreto: aprovada.
- Proteção contra substituição de PIN individual: aprovada.
- Cancelamento de transferência: aprovado.
- Bloqueio ao minimizar durante transferência: aprovado.
- Exclusão em cascata: aprovada.

Total: 18/18 testes Android aprovados.

Próxima fase: 05 — Testes funcionais, privacidade e documentação.

## Fase 05 — Testes funcionais, privacidade e documentação

Estado: Concluída.

Data: 18/12/2026.

### Qualidade de código

- ESLint: aprovado.
- TypeScript: aprovado.
- Prettier: aprovado.
- Compatibilidade de dependências Expo: aprovada.
- Expo Doctor: 20/20 verificações aprovadas.
- Exportação do bundle Android: aprovada.
- Bundle Hermes: aproximadamente 7,1 MB.

### Testes automatizados

| Arquivo                              | Resultado |
| ------------------------------------ | --------- |
| supabase/tests/phase_01_security.sql | 19/19     |
| supabase/tests/pin_rate_limit.sql    | 5/5       |
| supabase/tests/pin_recovery.sql      | 9/9       |
| supabase/tests/phase_05_security.sql | 5/5       |
| scripts/test-security-api.mjs        | 9/9       |

Total: 47/47 testes automatizados aprovados.

### Testes de concorrência

- 40 requisições de teste.
- 5 tentativas incorretas registradas.
- 35 requisições bloqueadas.
- Bloqueio global de PIN confirmado.
- Isolamento entre usuários confirmado.

### Testes integrados Android

- Encerramento e reabertura com proteção: aprovado.
- Tratamento de erro sem internet: aprovado.
- Isolamento de conteúdo ao trocar de conta: aprovado.
- Proteção contra capturas e prévias: aprovado.

Total: 4/4 testes Android aprovados.

### Auditoria de dependências

A auditoria de produção identificou cinco alertas moderados,
sem alertas críticos, altos ou baixos.

- minimatch 10.2.6: dois alertas.
- css-what 6.2.2: três alertas.

O minimatch é uma dependência indireta do Expo Fingerprint.

O css-what é uma dependência indireta do react-native-svg,
por meio do css-select.

A busca no código-fonte não identificou utilização direta
das funcionalidades afetadas.

A atualização do react-native-svg para 15.16.2 não elimina
a cadeia de dependências vulnerável.

Foi mantida a versão recomendada pelo Expo SDK 58,
evitando substituições incompatíveis de dependências.

Os cinco alertas permanecem registrados como risco residual.
A análise não constitui garantia de ausência de vulnerabilidades.

### Resultado consolidado

- Testes SQL: 38/38.
- Testes API: 9/9.
- Testes integrados Android: 4/4.
- Total da validação final: 51/51.
- Expo Doctor: 20/20 verificações adicionais.

### Encerramento

- Escopo funcional da versão 1.0.0 implementado.
- Regras de negócio e privacidade validadas.
- Nenhuma funcionalidade adicional implementada.
- APK definitivo ainda pendente de geração e validação.

Próxima fase: 06 — APK final e release 1.0.0.

## Fase 06 — APK final e release 1.0.0

Estado: APK de produção validado.

Data: 18/12/2026.

### Build de produção

- Versão: 1.0.0.
- Android versionCode: 1.
- Package: com.raielgodinho.overthink.
- Perfil EAS: production.
- Formato de distribuição: APK.
- Variáveis de produção configuradas.
- APK instalado em dispositivo Android físico.
- Funcionamento independente do Metro Bundler confirmado.

### Validação do APK definitivo

- Inicialização independente: aprovada.
- Cadastro de nova conta: aprovado.
- Confirmação de e-mail por OTP: aprovada.
- Configuração do PIN padrão: aprovada.
- Criação e leitura de pensamentos: aprovadas.
- Criação de pastas, projetos e ideias: aprovada.
- Transferência de conteúdo: aprovada.
- Bloqueio automático e proteção de tela: aprovados.
- Logout e novo login: aprovados.

Total: 9/9 testes finais de produção aprovados.

### Preparação do banco de produção

- Contas anteriores excluídas.
- Conteúdos anteriores excluídos.
- Configurações anteriores de PIN excluídas.
- Histórico anterior de tentativas excluído.
- Oito tabelas verificadas sem registros após a limpeza.
- Estrutura do banco preservada.
- Nenhuma migration removida.

### Publicação

- Versão preparada: v1.0.0.
- Distribuição pelo GitHub Releases.
- APK de produção validado.
- Documentação atualizada.
- Escopo funcional da versão 1.0.0 encerrado.

A publicação do artefato no GitHub Releases constitui
a última etapa da entrega.

## Critérios de conclusão da versão 1.0.0

- Todas as fases concluídas.
- CRUD de pensamentos funcional.
- Pastas, projetos e ideias funcionais.
- Transferência de conteúdo funcional.
- Regras de PIN preservadas.
- Testes funcionais e de segurança aprovados.
- APK final instalado em dispositivo Android físico.
- Documentação atualizada.
- Código publicado no GitHub.
- Tag v1.0.0 criada.

Utilizar somente dados fictícios até a aprovação
dos testes finais da versão 1.0.0.

## Overthink 1.1.0

Data de início: 19/12/2026.

Os registros de fase abaixo são históricos e refletem o estado de cada etapa na data de execução. O resultado consolidado de produção consta no encerramento ao final do documento.

### Fase 1.1.00 — Planejamento

Estado: Planejamento aprovado, preparação em andamento.

Documentação oficial: docs/04_VERSION_1_1.md.

Branch de desenvolvimento: release/1.1.

Objetivo: melhorar a usabilidade, preservar rascunhos,
simplificar a organização e permitir recuperação de PIN individual.

Próxima fase: 1.1.01 — Correção da inatividade e digitação.

Nenhuma alteração funcional ou migration de produção
foi realizada nesta fase.

### Fase 1.1.01 — Atividade e ambiente de desenvolvimento

- Commit 82fb169 enviado à branch release/1.1.
- Formatação, lint, TypeScript e Expo Doctor (20/20) aprovados antes do commit.
- Tempo de inatividade configurável e atividade de digitação implementados.
- Ambiente DEV separado do APK de produção; porta de desenvolvimento padronizada em 8082.
- Digitação contínua e bloqueio real após inatividade confirmados novamente na fase 1.1.02A.

### Fase 1.1.02 — Rascunhos protegidos

#### 1.1.02A — Novos pensamentos

Estado: 14/14 testes Android aprovados em 21/12/2026.

- Rascunho criptografado localmente no SecureStore, isolado por conta.
- Retomada mediante PIN padrão; PIN individual nunca persistido no rascunho.
- Bloqueio, descarte, sucesso da gravação definitiva e isolamento validados.

#### 1.1.02B — Edições e Projetos

Estado: 18/18 testes Android aprovados em 21/12/2026.

- Rascunhos por conta, área, registro ou contexto de criação.
- Edição de pensamentos e criação/edição de pastas, projetos e ideias.
- Autorização individual preservada; sessão de Projetos sem repetição desnecessária de PIN.
- Comparação explícita de versões quando o registro muda desde o início da edição.
- Nova leitura antes da gravação de uma edição; a verificação ainda não é atômica no servidor.
- Proteger definitivamente contra concorrência entre dispositivos na fase 1.1.03, com
  comparação de versão dentro da própria operação de escrita.
- Limite local provisório mantido; falhas não são tratadas como salvamento confirmado.
- Nenhuma migration ou nova dependência nesta entrega.
- Testes simulados do armazenamento: 12/12 aprovados; não substituem os testes no Android.

### Encerramento da fase 1.1.02

- Testes Android da etapa A: 14/14 aprovados.
- Testes Android da etapa B: 18/18 aprovados.
- Total: 32/32 testes funcionais aprovados.
- Testes simulados do armazenamento: 12/12 aprovados.
- Rascunhos protegidos na criação e edição.
- Recuperação após bloqueio validada.
- Isolamento entre contas validado.
- Comparação de versões validada.
- Nenhuma alteração no banco de produção.
- Nenhuma dependência adicional.

Estado: fase funcionalmente concluída.

Pendência para a fase 1.1.03:
implementar a proteção atômica contra gravações
simultâneas no servidor.

Próxima fase: 1.1.03 — Banco de dados, migração
e simplificação da estrutura.

### Fase 1.1.03A — Comparação atômica de versões

Estado: concluída em 21/12/2026.

- Migration 0007 aditiva com RPCs de edição condicionadas ao updated_at original.
- Autorização por PIN e isolamento por usuário preservados.
- Conflitos retornam erro explícito sem substituir o conteúdo no servidor.
- O aplicativo mantém o rascunho até a confirmação da gravação.
- Testes SQL no Supabase DEV: 12/12 aprovados.
- Testes Android: 10/10 aprovados.
- Ambiente Supabase DEV separado da produção.
- RLS habilitado nas sete tabelas privadas.
- Validar exclusivamente em banco de desenvolvimento separado da produção.
- As RPCs antigas continuam disponíveis para a versão 1.0; ainda permitem
  gravação sem versão. A proteção nessa entrega vale para os novos fluxos.
- Nenhuma alteração na estrutura de organização ou nos dados existentes.

Próxima etapa: 1.1.03B — modelo de pastas simples,
migração dos registros legados e estratégia de compatibilidade.

### Fase 1.1.03B — Modelo de pastas simples e preparação da migração

Estado: concluída no DEV em 21/12/2026.

- Migration 0008: estrutura privada de pastas e entradas com área obrigatória,
  pasta opcional, PIN individual opcional, data, prévia e favorito.
- Migração transacional de preparação com verificação de contagem, conteúdo,
  hashes, datas, propriedade e vínculos; sem alteração dos registros legados.
- Projetos viram pastas com nome composto; pastas antigas vazias permanecem;
  descrições não vazias tornam-se entradas próprias. Identificadores de
  pensamentos, ideias e projetos são preservados; entradas de descrição
  e pastas vazias recebem IDs novos rastreáveis pela origem.
- Prévia de pensamentos com PIN individual e descrições antigas inicia oculta;
  demais entradas mantêm a configuração padrão de prévia habilitada.
- Isolamento por conta e área no banco, RLS e nenhuma RPC de cliente nova.
- Enquanto a nova interface não estiver pronta, o legado continua como única
  fonte oficial editável; a cópia privada pode ficar desatualizada.
- Ativação futura exigirá uma nova cópia consistente, bloqueio das escritas
  legadas e mudança de fonte em uma única transação; a rotina de reconstrução
  não é permitida depois da ativação.
- SQL: 27/27 aprovados (15 de armazenamento e 12 de regressão).
- Android: 4/4 aprovados.
- Não executar a migration em produção nesta etapa.

### Fase 1.1.04A — APIs protegidas

Estado: concluída e validada no DEV.

- Migration 0009 aplicada com sucesso.
- Novas APIs: 27/27 testes aprovados.
- Regressão de armazenamento: 15/15 aprovados.
- Regressão de concorrência: 12/12 aprovados.
- Android: 5/5 testes de compatibilidade aprovados.
- Total: 59/59 testes aprovados.
- Expo Doctor: 20/20 aprovados.
- Modelo legado permanece ativo durante a preparação.
- Produção preservada.

Próxima etapa: 1.1.04B — interface unificada.

### Fase 1.1.04B — Interface unificada

Estado: ativada no DEV; Android 20/20 aprovados em 21/12/2026, antes do ajuste de listagem. Validação complementar: 4/4 aprovados.

- Interface compartilhada de Pensamentos e Projetos, pastas simples e textos avulsos.
- Tela principal exibe somente pastas e textos avulsos; textos vinculados e suas prévias aparecem somente dentro da pasta correspondente.
- Ajuste de listagem exclusivamente visual; sem alteração das permissões ou das APIs.
- Expo Doctor: 20/20 aprovados; testes simulados da API: 6/6 aprovados.
- Ativação no DEV confirmada: modelo ativo e cópia criada.
- Listagem com nomes mascarados e prévias fornecidas pela API.
- PIN universal por aba; PIN individual na abertura de registros protegidos.
- Criação, edição, exclusão e movimentação dentro da mesma área.
- Rascunhos protegidos em novos slots por conta, área e registro; não persistir PIN.
- Ativação exclusivamente no Supabase DEV, após resolver rascunhos legados.
- Variável EXPO_PUBLIC_V11_VAULT_ENABLED=true habilita a interface apenas com a URL DEV.
- Sem nova migration ou dependência; reutiliza as migrations 0008 e 0009.
- A interface antiga permanece no código, mas não deve ser usada no DEV após a ativação.
- Assinatura visual, recuperação individual, busca, favoritos e transferências entre áreas permanecem pendentes.

Não ativar o modelo 1.1 em produção nesta etapa.

### Encerramento da fase 1.1.04B

- Android: 24/24 testes aprovados.
- Testes simulados: 6/6 aprovados.
- Expo Doctor: 20/20 aprovados.
- Interface unificada validada no DEV.
- Organização por pastas aprovada.
- Produção preservada.
- Estado: concluída funcionalmente.
- Próxima etapa: 1.1.04C — assinatura visual.

### Fase 1.1.04C — Assinatura visual

Estado: opção A aprovada pelo criador; implementação concluída, Android 6/6 aprovado.

- Rosa e tridente integrados, símbolo autoral sem pretensão de representar ponto riscado tradicional.
- Marca decorativa estática, 14 × 16 unidades de layout, em violeta profundo (#403047), no canto superior direito da área segura de todas as telas navegáveis.
- Por solicitação posterior do criador, inclui login, bloqueio, formulários, configurações e áreas de conteúdo; uma única camada global, sem dados privados. O carregamento inicial de fontes e os diálogos nativos não são telas navegáveis.
- Sem foco, anúncio por leitor de tela, ação oculta ou captura de eventos de toque pela marca.
- Sem nova dependência, configuração nativa, mudança do ícone, migration ou acesso a dados.
- Produção preservada. Próxima fase após aprovação: 1.1.05 — sessões e recuperação individual.

### Encerramento da fase 1.1.04C

- Android: 6/6 aprovados.
- Assinatura global de rosa e tridente validada.
- Privacidade e navegação preservadas.
- Fase 1.1.04 concluída funcionalmente.
- Próxima fase: 1.1.05 — sessões e recuperação individual.

### Fase 1.1.05A — Recuperação individual no servidor

Estado: implementação concluída e validada no DEV.

- Migration 0010 adiciona a RPC de gestão do PIN individual, sem ativar novamente o armazenamento ou alterar a interface.
- Permite adicionar/redefinir PIN individual, retornar ao PIN universal ou excluir explicitamente um registro com proteção individual.
- Exige sessão válida da área, PIN universal atual a cada operação e versão esperada do registro. Aproveita o rate limiting existente.
- Redefinir/definir PIN oculta a prévia. Remover PIN conserva a preferência de prévia.
- A operação não devolve conteúdo nem autoriza a sua leitura; revoga autorizações individuais antigas após a alteração.
- Executar 27 testes transacionais de recuperação exclusivamente no DEV já ativo. Não executar novamente o ensaio de ativação da migration 0009.
- Próxima entrega planejada: 1.1.05B — interface de recuperação e gestão do PIN; depois, revisão do ciclo de vida das sessões.

Não aplicar em produção nesta etapa.

### Encerramento da fase 1.1.05A

- SQL: 27/27 aprovados.
- Android: 4/4 aprovados.
- Expo Doctor: 20/20 aprovados.
- Migration 0010 validada no DEV.
- Produção preservada.
- Estado: concluída funcionalmente.
- Próxima etapa: 1.1.05B — interface de recuperação individual.

### Fase 1.1.05B — Interface de recuperação individual

Estado: implementação concluída e validada no DEV.

- Opção discreta "Esqueci meu PIN individual" na tela de desbloqueio individual e "Gerenciar proteção" na leitura, em ambas as áreas.
- O usuário escolhe a ação e informa o PIN universal atual na mesma operação atômica da migration 0010. Não existe autorização intermediária reutilizável.
- Adicionar/redefinir exige confirmação de seis dígitos; remover conserva a preferência de prévia; exclusão exige confirmação específica do texto e do eventual rascunho local.
- Após a alteração, voltar à lista sem abrir o conteúdo. Fechar a autorização individual antes de entrar no gerenciamento. Nenhum PIN persistido em rascunho; redefinição/remoção conservam rascunhos existentes e suas versões.
- Conflitos retornam à lista atualizada sem tentar novamente; falhas de sessão/rede fecham o cofre. A exclusão confirmada pelo servidor tenta limpar o rascunho, sem reenviar a exclusão se a limpeza falhar.
- Sem nova migration, dependência, alteração do modelo de sessões ou mudança em produção.

Próxima etapa planejada: 1.1.05C — revisão das sessões, expiração e bloqueio.

### Encerramento da fase 1.1.05B

- Android: 16/16 aprovados.
- Testes simulados: 13/13 aprovados.
- Recuperação e gerenciamento individual validados.
- Produção preservada.
- Estado: concluída funcionalmente.
- Próxima etapa: 1.1.05C — sessões, expiração e bloqueio.

### Fase 1.1.05C — Sessões, expiração e bloqueio

Estado: implementação concluída e validada no DEV.

- O limite local de segurança do cofre 1.1 permanece em 14 minutos sem atividade e 7h59 de duração absoluta, abaixo dos limites do servidor de 15 minutos e 8 horas. O temporizador configurável pode bloquear antes; zero desativa apenas este temporizador local.
- Configurações explicitam os limites, sem alterar o comportamento da interface legada.
- Relógio monotônico para expiração no cliente; atividade real é limitada a um envio a cada 30 segundos. Eventos antigos na fila ou respostas posteriores à expiração não renovam a autorização.
- Bloqueio do layout invalida sincronamente a sessão e desbloqueios pendentes; perda de foco da aba encerra a autorização; abertura de outra aba revoga a sessão local anterior inclusive se falhar. No Android, perder foco do aplicativo também bloqueia (por exemplo, painel de notificações).
- Falhas de RPC bloqueiam o cofre; uma operação enviada antes do bloqueio pode já ter sido confirmada pelo servidor. Encerramento remoto é best effort sem rede, com expiração server-side como limite. Sem heartbeat artificial ou detecção contínua de conectividade.
- Sem alteração nas migrations, dados, dependências ou produção. Suite nova de validação transacional do ciclo de sessão no DEV ativo: 21 verificações. Testes simulados do cliente: 23/23 aprovados.

Próxima etapa após aprovação: 1.1.06 — busca, favoritos, ordenação e organização.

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

### Fase 1.1.06B — Busca protegida

Estado: implementação preparada; validação real no DEV pendente.

- Busca local, sem RPC de pesquisa, sobre as prévias autorizadas já retornadas por `v11_vault('list')`. Ignora maiúsculas e acentos; corresponde literalmente ao texto da prévia. Prévia oculta não participa de buscas não vazias, nem pelo rótulo de ocultação.
- O filtro respeita a pasta atual, favoritos e ordenação. Pastas permanecem visíveis para navegação e seus nomes não são pesquisados; não há busca global nem pesquisa do conteúdo integral ou de dados não exibidos.
- Consulta mantida apenas em memória, apagada ao bloquear, trocar de aba ou navegar entre pastas. Sem histórico, logs, sugestões da aplicação ou preenchimento automático solicitado. Teclados de terceiros continuam fora do controle do aplicativo.
- A validação do cliente rejeita prévias visíveis maiores que o contrato de 20 caracteres do PostgreSQL mais o marcador de truncamento. A listagem continua submetida aos controles da sessão existentes; uma atualização de outra sessão só é refletida após recarregar a lista ou desbloquear novamente.
- Sem migration ou dependência nova. Suite de regressão `supabase/tests/v11_search_privacy.sql`: 12 verificações do contrato server-side no DEV ativo. Testes simulados: 40/40 aprovados. Android e SQL reais pendentes; produção preservada.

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

## Hotfix 1.1.1 — entrada de PIN no Android

- Incidente reportado após a publicação de 1.1.0: sugestões de credenciais salvas do Google podem aparecer ao digitar qualquer PIN e provocar um ciclo de bloqueio por perda de foco.
- Hipótese: janelas de preenchimento automático podem causar perda de foco ou mudança de estado do aplicativo. A causa deve ser confirmada em dispositivo real.
- Correção candidata: substituir os campos nativos de PIN por um teclado numérico próprio, com entrada mascarada, seis dígitos, exclusão e limpeza. Os campos de autenticação de conta e a chave de recuperação não foram alterados.
- Preservados: validações no servidor, proteção de captura, bloqueio por perda real de foco, inatividade, sessões e dados de produção. Nenhuma migration, dependência ou alteração de configuração de produção.
- Verificação local da candidata: TypeScript e ESLint aprovados; regressão automatizada existente 50/50 aprovada.
- Pendente: homologação no Android DEV com preenchimento automático Google habilitado, validação de PIN universal e individual, criação e alteração de PIN, recuperação, exclusão, bloqueio e expiração. Não publicar antes da aprovação real.
- A versão e o versionCode permanecem inalterados nesta etapa de desenvolvimento; incrementar para 1.1.1 e 3 antes de gerar o APK de produção, após homologação e conferência dos builds existentes.

### Homologação do hotfix 1.1.1

Data: 30/12/2026.

- Homologação Android DEV: 10/10 testes aprovados.
- Teclado numérico próprio aprovado.
- Conflito com preenchimento automático do Google corrigido nos testes.
- Proteções de segurança preservadas.
- Nenhuma alteração no banco de dados.
- Estado: aprovado para geração do APK de produção.
- Versão 1.1.1, versionCode 3.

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

## Overthink 1.2.0 — Connect

Data: 30/12/2026.

Estado: fase 1.2.00, escopo funcional consolidado (29 decisões aprovadas); documentação técnica inicial preparada para revisão. Nenhuma fase de implementação, migration, build ou teste da versão 1.2 executada.

- Baseline: 1.1.1 homologada em DEV (10/10), regressão automatizada (50/50) e produção (10/10). Tag v1.1.1 criada e enviada. A publicação/download do APK no GitHub não foi reconfirmada nesta etapa.
- Branch proposta: `release/1.2`; conferir criação e sincronização antes da implementação.
- Preservar app.json/package.json em 1.1.1 e versionCode 3 até a etapa de versionamento planejada; não alterar banco de produção nem repetir cutover 1.1.
- Escopo: contas com dois perfis no mesmo Android, profissionais verificados manualmente, vínculo e compartilhamento explícitos, discussões, agenda, preparação/reflexão privadas, push neutro e painel administrativo web restrito.
- Modelo técnico e controles são propostas a validar, incluindo classificação regulatória, retenção, arquitetura criptográfica, risco residual, cancelamento e recorrência. O gate de segurança impede dados reais até aprovação.

### Documentação Connect

- [07_CONNECT_1_2.md](07_CONNECT_1_2.md) — registro canônico dos requisitos.
- [08_CONNECT_DESIGN.md](08_CONNECT_DESIGN.md) — navegação e fluxos.
- [09_CONNECT_ARCHITECTURE.md](09_CONNECT_ARCHITECTURE.md) — arquitetura incremental e contratos conceituais.
- [10_CONNECT_SECURITY.md](10_CONNECT_SECURITY.md) — segurança, privacidade e bloqueios de release.
- [11_CONNECT_ROADMAP.md](11_CONNECT_ROADMAP.md) — fases, gates e implantação.
- [12_CONNECT_ACCEPTANCE.md](12_CONNECT_ACCEPTANCE.md) — matriz de aceitação planejada.

Próximo passo: revisar e incorporar a documentação em release/1.2, confirmar baseline e evidências reais; fechar fase 1.2.00 somente após aprovação. Nenhuma alteração de código ou infraestrutura nesta entrega.

### Fase 1.2.01A — Prévia visual Android DEV

Data: 30/12/2026.

- Escopo e documentação registrados na branch `release/1.2`, commit `d69f737` enviado ao origin, conforme evidência do terminal.
- Implementação candidata: abas Connect, Agenda e Perfil, com dados fictícios, estados vazios e demonstração do perfil profissional. Nenhuma permissão profissional real, vínculo, compartilhamento, discussão ou agendamento é criado.
- A prévia exige Android, bundle de desenvolvimento, usuário autenticado, URL DEV esperada, flag v11 ativa e `EXPO_PUBLIC_CONNECT_PREVIEW=true`. As rotas são protegidas pelo guard de navegação; esta proteção visual não substitui autorização server-side.
- Sessões de cofre são invalidadas ao entrar nas novas abas; o bloqueio existente permanece. O perfil profissional é uma demonstração local e não altera papéis de conta.
- Validação em cópia de código: ESLint, TypeScript e testes automatizados 60/60 (50 regressões existentes e 10 verificações da política de prévia).
- Android DEV real, incluindo regressão de PIN, bloqueio e retirada da flag, ainda pendente.
- Nenhuma migration, nova dependência, alteração do Supabase de produção, mudança de versionamento ou build EAS.
- Próximo passo: aplicar o pacote na branch de desenvolvimento, homologar em dispositivo real, registrar os resultados e somente então fechar este bloco. O uso de dados reais do Connect continua proibido até a validação dos gates de segurança.

### Encerramento da fase 1.2.01A

Data: 30/12/2026.

- Testes automatizados: 60/60 aprovados.
- Homologação Android DEV: 12/12 aprovada.
- Navegação com cinco abas validada.
- Prévia pessoal e profissional aprovada.
- Proteções de PIN e bloqueio preservadas.
- Isolamento da prévia DEV validado.
- Nenhuma alteração no banco de produção.
- Estado: concluída.
- Próxima etapa: 1.2.01B — estrutura de perfis.

### Fase 1.2.01B — Fundação privada de identidade

Data: 30/12/2026.

- Base: commit `e53a2a0`, homologação Android DEV 12/12 da prévia, branch `release/1.2` sincronizada.
- Candidata 0013: controle de ativação desligado, elegibilidade e perfil profissional privados, estados de revisão e pré-condição interna; sem RPC pública, sem PIN profissional ainda, sem acesso a pensamentos, sem alterações no cofre.
- Modelo e decisões candidatas em [13_CONNECT_IDENTITY_FOUNDATION.md](13_CONNECT_IDENTITY_FOUNDATION.md). Preparação parcial do schema da fase 1.2.02 do roadmap canônico.
- Regressão em cópia de validação: ESLint, TypeScript e testes automatizados 60/60 aprovados, sem mudanças no cliente.
- SQL: preflight de leitura e suite com 30 verificações preparados; execução PostgreSQL DEV ainda pendente. Não instalar a migration até aprovação explícita e conferência de ambiente; não ativar Connect ou aceitar dados reais.
- Próximo passo: conferir preflight no Overthink DEV, aprovar a aplicação pontual, homologar SQL e regressão do cofre, registrar resultados reais. Produção não alterada.

### Encerramento da fase 1.2.01B

Data: 30/12/2026.

- Preflight DEV: 8/8 aprovado.
- Migration 0013 aplicada manualmente no DEV.
- Testes SQL Connect: 30/30 aprovados.
- Auditoria SQL do cofre v11: 8/8 aprovada.
- Regressão Android DEV: 10/10 aprovada.
- Regressão automatizada em cópia de validação: 60/60.
- Estrutura privada de identidade profissional validada.
- Flag Connect desativada.
- Ambiente de produção preservado.
- Estado: concluída.
- Próxima etapa: 1.2.01C — cadastro profissional e PIN independente.

### Fase 1.2.01C-A — Cadastro e PIN profissional, backend DEV

Data: 30/12/2026.

- Base: commit `fd90309`, fundação 0013 homologada no DEV e branch sincronizada.
- Candidata 0014: duas RPCs de cadastro DEV, com conta e sessão Auth verificadas, flag de cadastro desativada inicialmente, lista privada vazia e temporária. Cadastro atômico, estado pendente e declaração de maioridade sem promover para verificada.
- PIN profissional com hash separado e revisão inicial, sem acesso direto, sem substituição por reenvio. Não há desbloqueio, troca de perfil real, recuperação ou verificação administrativa; não há sessão profissional nem permissão de ler pensamentos.
- Contratos, decisões candidatas, limites e roteiro em [14_CONNECT_DEV_ENROLLMENT.md](14_CONNECT_DEV_ENROLLMENT.md). UI do cadastro fica no bloco B; sessão e rate limit de PIN profissional em bloco posterior, antes de qualquer acesso real.
- Preparados preflight de 13 marcadores, suite de 30 casos SQL sintéticos e postflight de 7 marcadores; execução PostgreSQL DEV ainda pendente, aprovação separada exigida. Não reexecutar a suite histórica de ausência de RPCs da 0013 contra o schema 0014.
- Regressão da cópia de validação: ESLint, TypeScript, 60/60 testes automatizados anteriores. Sem alterações no cliente, dependências, versão, APK ou produção.
- Próximo passo: preflight no DEV, autorização explícita da migration, execução SQL e regressão. Não ligar flags fora da transação de testes nesta etapa.

### Homologação da fase 1.2.01C-A

Data: 30/12/2026.

- Migration 0014 aplicada exclusivamente no DEV.
- Preflight executado após a aplicação da migration.
- Cadastro profissional SQL: 30/30.
- Verificação pós-rollback: 7/7.
- Auditoria de segurança V11: 8/8.
- Regressão Android: 4/4.
- Connect e cadastro experimental desativados.
- Dados sintéticos removidos.
- Nenhuma alteração em produção realizada nesta etapa.
- Estado: fase 1.2.01C-A concluída.
- Próxima etapa: 1.2.01C-B — interface de cadastro profissional.

### Fase 1.2.01C-B — Interface de cadastro profissional DEV

Data: 30/12/2026.

- Base: commit `c95cedd` da branch `release/1.2`, backend 0014 homologado (30/30 SQL, 7/7 postflight, 8/8 segurança V11, 4/4 Android).
- Perfil passa a oferecer cadastro experimental apenas com a guarda da prévia e a flag adicional `EXPO_PUBLIC_CONNECT_ENROLLMENT_DEV=true`. A consulta de status do servidor exige conta sintética temporariamente autorizada. Connect global continua desligado.
- Formulário de Psicologia/Psiquiatria, declaração de maioridade, PIN independente e confirmação pelo teclado próprio; validação local sem substituir regras servidor; consulta de situação pendente. Nenhuma alternância para perfil real.
- Ações vinculadas ao token Auth vigente na origem, sem retry da RPC; resposta incerta exige nova consulta explícita. Dados e PIN em memória durante formulário, sem persistência adicional; descarte ao sair, bloquear ou perder foco. PINs são limpos após tentativa. Nenhuma alteração de migrations, dependências ou versão do aplicativo.
- Lint, TypeScript e testes automatizados em cópia de validação: 84/84 (60 regressão + 24 novos). Android DEV, teste real de RPC com conta sintética, isolamento e limpeza final pendentes.
- Roteiro, decisões candidatas e limites em [15_CONNECT_ENROLLMENT_UI.md](15_CONNECT_ENROLLMENT_UI.md). Não autorizar contas reais, não ligar Connect global, não aplicar migration nem alterar produção. A autorização temporária no DEV exige aprovação separada.

### Encerramento da fase 1.2.01C-B

Data: 30/12/2026.

- Interface de cadastro profissional homologada no DEV.
- Testes automatizados em copia de validacao: 84/84.
- Homologacao de psicologo: 12/12.
- Homologacao de psiquiatra: 8/8.
- Isolamento e regressao Android: 4/4.
- Auditoria de integridade SQL: 7/7.
- Postflight apos limpeza: 7/7.
- Auditoria de seguranca V11: 8/8.
- Total: 130/130 testes e verificacoes aprovados.
- Cadastro experimental e Connect global desativados.
- Registros sinteticos de cadastro removidos.
- Contas Auth existentes e dados pessoais preservados pela limpeza seletiva.
- Falhas de transporte cobertas por testes automatizados; teste real de interrupcao do envio permanece pendente antes da release.
- Nenhuma alteracao em producao.
- Estado: fase concluida no DEV.
- Proxima etapa: 1.2.01C-C - autenticacao e sessao profissional independente.
