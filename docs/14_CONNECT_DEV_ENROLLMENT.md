# Connect — Cadastro e PIN independente (1.2.01C-A)

Base: commit `fd90309` de `release/1.2`. Bloco A da etapa de cadastro, antecipando parte do backend previsto nas fases 1.2.02 e 1.2.03 do roadmap canônico. Não renumera o roadmap.

## Migration candidata 0014

Somente DEV isolado e autorizado. Não habilita Connect real. Adiciona à tabela connect_state uma flag `dev_enrollment_enabled` falsa, uma tabela privada de permissões temporárias para contas sintéticas (`connect_dev_enrollment_accounts`, vazia inicialmente, prazo máximo de 24 horas) e a tabela `connect_professional_pin_settings` com hash bcrypt e revisão inicial. O modelo existente de PIN pessoal e as sessões v11 não são alterados.

RPCs candidatas:

- `connect_enrollment_status()`: status mínimo da própria conta, sem dados cadastrais, hash, token ou ID.
- `connect_submit_professional(p_category, p_professional_name, p_registration_number, p_registration_uf, p_crp_region, p_rqe, p_adult_attested, p_pin, p_pin_confirmation)`: submissão única, atômica, com validação do servidor. Não aceita user_id, status, revisão ou papel do cliente.

Ambas derivam identidade do Auth e conferem sessão pela função v11 existente. Exigem flag de cadastro DEV ligada, Connect real desligado e conta previamente autorizada em lista privada com validade no relógio do banco. A decisão de elegibilidade é checada após serialização da operação por conta; a transação bloqueia as linhas de controle até concluir. Revogação concorrente aplica-se a chamadas posteriores ao commit; não é mecanismo de autorização de sessão de cofre.

As duas RPCs têm EXECUTE somente para authenticated entre papéis de API. Funções internas não são chamadas pelo cliente. Tabelas com RLS sem policies e privilégios diretos revogados. Uma conta autenticada não pode se autorizar, se aprovar nem trocar o PIN diretamente. Uma candidatura já existente não pode sobrescrever o perfil ou PIN; após resultado de rede incerto, consultar status em vez de reenviar automaticamente. Tratamento de alteração/retirada e revisão ficará em fluxo próprio.

O formulário futuro deve exigir declaração explícita de maioridade. A declaração permanece `declared_adult`, não comprova maioridade. Preservar elegibilidade verificada existente; bloquear ineligível. O método real de verificação e a política de privacidade ainda não foram aprovados. Registro profissional segue o formato candidato da 0013; RQE ausente é aceitável para pedido pendente de psiquiatra, nunca para estado verificado. Nenhuma identificação ou registro real deve ser inserido no DEV.

PIN: seis dígitos, confirmação, hash bcrypt com salt pelo helper já existente e armazenamento separado. Independência significa credencial, armazenamento e ciclo de vida distintos, não comparar com o PIN pessoal. Recomendar números diferentes na UI. PIN é de baixa entropia, não constitui segurança suficiente isoladamente. Nenhum endpoint de verificação de PIN, recuperação, desbloqueio ou troca de perfil existe neste bloco; não há tentativas de adivinhação via novo endpoint de login. Rate limits, recuperação forte, segmentação e revogação de sessões profissionais serão implementados e testados antes do desbloqueio. Nunca armazenar PIN em logs/telemetria. Revisar redaction de RPC e configuração de logs de banco antes de dados reais; a suite usa apenas PINs fictícios.

## Contrato de resposta

- `AUTH_REQUIRED`: Auth ou sessão inválida.
- `ENROLLMENT_UNAVAILABLE`: flag/allowlist ausente, expirada ou Connect real ligado.
- `ENROLLMENT_STATUS`: ok, eligibility, professional_status, pin_configured.
- `ADULT_DECLARATION_REQUIRED`, `NOT_ELIGIBLE`, `INVALID_PROFILE`, `INVALID_PIN_FORMAT`, `PIN_CONFIRMATION_MISMATCH`, `ALREADY_SUBMITTED`: recusas sem retorno de segredo.
- `PENDING_REVIEW`: candidatura criada, não verificada nem desbloqueada.

## Homologação

1. Conferir projeto Overthink DEV com ref fdpeyeqyueecpzdyauxm, branch local release/1.2 e base fd90309.
2. Executar `supabase/release/connect_0014_preflight.sql` no SQL Editor DEV. Esperados 13 marcadores true. Essa consulta é somente leitura; qualquer divergência exige interromper.
3. Com aprovação explícita posterior ao preflight, aplicar apenas a 0014. Não reexecutar 0013, não usar db push nem modificar produção.
4. Executar `supabase/tests/connect_dev_enrollment.sql` integralmente no SQL Editor DEV (30 casos, cinco contas sintéticas, rollback obrigatório). Se falhar, não marcar como aprovado.
5. Executar `supabase/release/connect_0014_postflight.sql` separadamente: sete marcadores true (flags desligadas, tabelas sem fixtures, contas sintéticas removidas).
6. Repetir suite `v11_release_security.sql` e regressão automatizada e Android do cofre.
7. A suite histórica 0013 contém a exigência de zero RPC Connect pública. Essa expectativa é específica do schema 0013. Não modificar a suite histórica nem esperar que ela passe na 0014; a nova suite valida a lista exata das duas RPCs e grants, além das proteções privadas. Antes de release testar as duas versões do schema em ambiente descartável.
8. Não autorizar contas reais, inserir dados reais, ligar a flag permanentemente ou publicar. Bloco B adicionará o formulário Android e integração para uma conta exclusivamente fictícia, com autorização específica do operador. O bloco posterior de sessões permanece pendente.

Estado: SQL preparado e revisado; não executado em PostgreSQL nesta entrega. Não existe servidor PostgreSQL disponível na cópia de validação. API real, concorrência, execução e autorização de DEV precisam de evidência. UI Android permanece a prévia 01A e a versão do APK permanece inalterada.
