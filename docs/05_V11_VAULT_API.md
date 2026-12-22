# Overthink 1.1 — Fase 1.1.04A: APIs do cofre

Estado: concluída e validada no Supabase DEV.
Base: migration 0008 e aprovação informada da fase 1.1.03B (SQL 27/27, Android 4/4).
A migration 0009 instala a API sem ativar o modelo 1.1. Não executar em produção.

## Contrato da API

- `v11_unlock(p_area, p_pin)`: PIN universal validado no servidor com
  rate limiting existente. Retorna token aleatório de 256 bits uma vez.
- `v11_vault(p_area, p_token, p_action, ...)`: valida usuário, sessão
  Supabase, área, hash do token, validade e revisão do PIN universal.
  Nenhum token em claro é persistido no banco.
- Uma autorização ativa por sessão de autenticação, em uma única área.
  Desbloquear outra área invalida a anterior inclusive se o PIN falhar.
- Limites server-side iniciais: 15 minutos sem atividade informada e
  máximo absoluto de 8 horas, independentemente da configuração local.
  O cliente deverá bloquear no prazo configurado e ao sair da área,
  minimizar, desligar a tela ou sair da conta. A fase 1.1.05 deverá
  validar o contrato final de timeout, revogação e tratamento offline.
- `activity` renova apenas dentro da validade; chamar exclusivamente
  por atividade real em primeiro plano. Não é prova de atividade humana.
- `close` revoga a sessão; `close_item` descarta a autorização individual.
- `list`: máscaras de primeira letra e oito marcadores, datas, IDs,
  proteção, favoritos e prévias permitidas. Limite de 20 caracteres
  PostgreSQL (pontos de código), mais reticências se truncado. Refinar
  segmentação visual de Unicode antes de publicar. Prévia oculta é nula.
- `show_folder`: revelação explícita do nome completo.
- `create_folder`, `rename_folder`, `delete_folder`: exclusão conserva
  registros avulsos, nunca elimina seu conteúdo.
- `create_entry`: pasta opcional, texto, PIN individual opcional,
  prévia oculta por padrão quando há PIN individual.
- `open_entry`: exige PIN individual quando configurado e autoriza
  somente aquele registro e versão. Listar, abrir outro registro ou
  revelar pasta revoga a autorização individual anterior.
- `update_entry`, `move_entry`, `delete_entry`: versão esperada
  obrigatória e autorização individual quando aplicável. Mover dentro
  da área aceita pasta nula para tornar o registro avulso.
- `p_id`: registro/pasta; `p_folder`: destino; `p_text`: nome/texto;
  `p_expected`: updated_at retornado pelo servidor; `p_pin`: PIN da
  abertura/criação; `p_hidden`: preferência de prévia.
- Erros de PIN são retornos JSON, não exceções, para persistir tentativas.
  Não registrar PIN, token, conteúdo nem respostas sensíveis em logs.

## Ativação e compatibilidade

A função administrativa `overthink_private.activate_v11_storage()`
é inacessível a anon/authenticated. Ela bloqueia as tabelas legadas
com NOWAIT, refaz e valida a cópia, revoga RPCs legadas de conteúdo
e marca a nova fonte ativa na mesma transação. Guards nas tabelas
legadas recusam escritas após ativação, sem remover os dados originais.
A revogação não substitui uma janela de manutenção: drenar operações
legadas em andamento antes do cutover real.

Nesta entrega **não chamar a função de ativação isoladamente**:
o APK atual usa RPCs da versão anterior. O teste transacional ensaia
o cutover e desfaz a ativação e as revogações ao final. Antes do cutover
real, implementar a interface, reconciliar rascunhos pendentes,
validar o APK e planejar restauração e atualização obrigatória.

## Testes

Executar integralmente `supabase/tests/v11_vault_api.sql`, somente
no DEV, com o modelo ainda em preparação. Esperar 27/27 verificações.
Reexecutar os 15 testes de armazenamento e os 12 de concorrência.
Após o rollback, verificar `activated_at is null` na tabela de estado.

A execução em PostgreSQL local simulado não substitui Supabase real,
JWTs reais, testes concorrentes multi-dispositivo e Android.

## Pendências

- Interface e integração dos serviços React Native na fase 1.1.04B.
- Rascunhos legados e ativação real no DEV somente após a integração.
- Recuperação/alteração explícita de PIN individual e ajustes finais de
  sessão na fase 1.1.05.
- Exclusão de pasta com conteúdo, mediante autorização individual de
  todos os itens, ainda não implementada. O comportamento seguro atual
  é conservar os textos avulsos.
- Favoritos editáveis, busca, cópia e transferência entre áreas na fase
  1.1.06; paginação e limites de listagem a revisar antes da publicação.
- A assinatura visual será implementada na fase 1.1.04C.

## 1.1.05A — Gestão e recuperação de PIN individual

A migration 0010 acrescenta
`v11_manage_entry_pin(p_area, p_token, p_id, p_action, p_expected, p_universal_pin, p_new_pin)`.

- `set_pin`: adicionar ou redefinir o PIN individual de seis dígitos. Retorna `PIN_SET` e `updated_at`; oculta a prévia.
- `remove_pin`: retornar à proteção universal de um registro individual. Retorna `PIN_REMOVED` e `updated_at`; mantém a preferência de prévia.
- `delete`: excluir um registro protegido individualmente. Retorna `ENTRY_DELETED`. A interface deverá exigir confirmação explícita, separada da recuperação.
- A sessão da mesma conta, dispositivo e área precisa estar válida. O PIN universal atual é exigido em cada operação, com o mesmo limite de tentativas do desbloqueio.
- A RPC não fornece conteúdo, hash, token ou autorização de leitura individual. Não renova a sessão; invalida autorizações individuais antigas após mudança de proteção.
- Uma versão ausente ou desatualizada retorna `VERSION_CONFLICT`. A interface deve recarregar a lista e não repetir automaticamente a exclusão.
- A interface deve apagar PINs transitórios e fechar qualquer conteúdo aberto após uma tentativa de recuperação; nunca ler automaticamente como efeito da RPC.

Aplicar 0010 somente no DEV. Executar integralmente
`supabase/tests/v11_pin_recovery.sql` no DEV já ativo (27 testes, com rollback).
Não repetir os ensaios anteriores que pressupõem o modelo inativo.
A integração Android fica para a próxima entrega.

### Encerramento da fase 1.1.05A

- SQL: 27/27 aprovados.
- Android: 4/4 aprovados.
- Expo Doctor: 20/20 aprovados.
- Migration 0010 validada no DEV.
- Produção preservada.
- Estado: concluída funcionalmente.
- Próxima etapa: 1.1.05B — interface de recuperação individual.

## 1.1.05B — Integração no cliente

A interface usa exclusivamente `v11_manage_entry_pin`, em fila com as demais RPCs da sessão. A ação escolhida, o PIN universal e a versão esperada são enviados juntos; não há autorização intermediária reutilizável. O cliente valida código de sucesso e versão, ignora o restante da resposta e recarrega a lista sem abrir o texto.

A exclusão por recuperação exige uma confirmação adicional explícita que inclui o eventual rascunho local. Redefinir ou remover PIN não descarta rascunhos; o conflito de versão é tratado pela retomada existente. O cliente não tenta novamente automaticamente nenhuma mutação de proteção.

Execução local: `node --test scripts/test-v11-vault-client.cjs` (13 testes simulados). Validar no Android conectado ao DEV com migration 0010 já instalada. Não ativar, reconstruir ou modificar o banco nesta etapa.

### Encerramento da fase 1.1.05B

- Android: 16/16 aprovados.
- Testes simulados: 13/13 aprovados.
- Recuperação e gerenciamento individual validados.
- Produção preservada.
- Estado: concluída funcionalmente.
- Próxima etapa: 1.1.05C — sessões, expiração e bloqueio.

## 1.1.05C — Ciclo de vida de sessões

A migration 0009 já implementa 15 minutos de inatividade informada e 8 horas absolutos. A migration 0010 usa os mesmos limites. Esta entrega não altera as RPCs: confirma o contrato com `supabase/tests/v11_session_lifecycle.sql` (21 testes transacionais no DEV ativo).

O cliente mantém margens preventivas de 14 minutos e 7h59, medidos com relógio monotônico. Eventos de entrada são limitados a uma renovação a cada 30 segundos: uma renovação antiga na fila não será enviada, e uma resposta após a expiração não reabre a sessão. A opção zero de inatividade desativa apenas o temporizador local configurável.

O layout encerra sincronamente a autorização local e invalida desbloqueios pendentes quando bloqueado. A perda de foco da aba, o background e a perda de foco Android encerram o acesso; não há renovação periódica sem atividade. Se a rede falhar em uma RPC, bloquear sem repetir a mutação automaticamente. Um texto já apresentado pode permanecer visível offline até o bloqueio local; não há monitoramento de conectividade em segundo plano. O fechamento remoto é best effort, sujeito aos limites do servidor. Uma escrita iniciada antes do bloqueio pode ser confirmada depois dele; não confundir revogação com cancelamento de transação.

Testes simulados: `node --test scripts/test-v11-vault-client.cjs` (23/23). Validação SQL e Android reais aprovada.

### Encerramento da fase 1.1.05C

- SQL: 21/21 aprovados.
- Android: 14/14 aprovados.
- Testes simulados: 23/23 aprovados.
- Sessões, expiração e bloqueios validados.
- Produção preservada.
- Fase 1.1.05 concluída funcionalmente.
- Próxima etapa: 1.1.06.

### Favoritos (migration 0011, fase 1.1.06A)

- `v11_set_favorite(p_area, p_token, p_id, p_expected_favorite, p_favorite)`: exige autorização vigente da aba vinculada à conta, sessão Supabase, área e revisão do PIN universal. Retorna apenas `ok`, `code=FAVORITE_SET` e `favorite`.
- O estado esperado impede escrita com base em um favorito divergente (`FAVORITE_CONFLICT`); o cliente atualiza a lista sem repetir a operação. Não altera `created_at`, `updated_at`, conteúdo, PIN ou pasta, nem prolonga a sessão. O conteúdo individual continua exigindo sua autorização.
- O contrato existente de `list` fornece `favorite`, `created_at` e `updated_at`. O cliente filtra primeiro pela pasta atual e aplica favoritos/ordenação exclusivamente aos metadados autorizados, sem chamadas de leitura de conteúdo.
- Aplicar e testar somente no DEV ativo; não executar em produção nesta etapa.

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

### Transferências entre áreas (0012)

`v11_transfer_entry(p_area, p_token, p_id, p_expected, p_action)` aceita `copy` ou `move`. Exige sessão vigente da origem, mesma conta, versão atual e autorização do próprio texto aberto (inclusive PIN individual quando existente). O servidor deriva a outra área, sem receber identificadores de pastas de destino. A operação é atômica e retorna somente `ok` e `ENTRY_COPIED` ou `ENTRY_MOVED`.

Conteúdo, favorito, hash individual e prévia são preservados. O movimento mantém criação e vínculo legado; a cópia tem novas datas e não duplica origem legada. Ambos geram novo identificador e ficam avulsos no destino. O movimento atualiza a versão e remove a origem. A autorização do item é consumida; nenhuma autorização de destino é criada. O cliente não repete operação automaticamente quando a resposta é incerta.
