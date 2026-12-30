# Connect — Fundação de identidade (1.2.01B)

Base: commit `e53a2a0` da branch `release/1.2`. Este bloco prepara parte do schema previsto na fase 1.2.02 do roadmap canônico; não renumera suas fases.

## Escopo da migration 0013

A migration é aditiva e transacional. Não altera linhas, funções, sessões ou tabelas do cofre v11. O perfil pessoal continua sendo a conta existente em Auth; não se cria um cadastro de paciente duplicado.

| Estrutura                                                         | Finalidade                                                                   |
| ----------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| `overthink_private.connect_state`                                 | Flag servidor desligada por padrão, sem acesso de cliente.                   |
| `overthink_private.connect_eligibility`                           | Estado de elegibilidade Connect, sem data de nascimento completa.            |
| `overthink_private.connect_professional_profiles`                 | Um perfil profissional por conta, pendente por padrão.                       |
| `overthink_private.connect_professional_registration_ready(uuid)` | Verificação privada das pré-condições de identidade, não autorização de uso. |

A função privada exige flag ativa, maioridade verificada e perfil verificado. Nunca valida token de sessão, PIN, papel ativo, vínculo ou compartilhamento: portanto não pode servir isoladamente para autorizar qualquer operação. Nenhum RPC público, endpoint ou cliente novo nesta fase. O perfil profissional visual de 1.2.01A continua fictício.

Tabelas com RLS sem policies, revogação de grants de tabela e função a PUBLIC, anon, authenticated e service_role; migration aborta se os papéis de API tiverem privilégios efetivos inesperados. Operações futuras só por contratos revisados. Operadores privilegiados de infraestrutura permanecem capazes de acessar o banco; isso não é E2EE.

## Decisões técnicas candidatas

- Elegibilidade: `unconfirmed`, `declared_adult`, `verified_adult`, `ineligible`. Autodeclaração não constitui prova suficiente. Não há mecanismo de verificação automática nem coleta de nascimento/documento nesta fase. Método proporcional e política de revisão ainda precisam ser aprovados.
- Especialidade e tipo: `psychologist` (CRP, região e UF; RQE não aplicável), `psychiatrist` (CRM/UF e RQE exigido no estado verificado). Estados: `pending`, `verified`, `rejected`, `suspended`, `withdrawn`. A forma dos registros é uma candidata para DEV, não norma do conselho. Confirmar formatos reais, normalização, variantes e titularidade antes de aceitar dados reais. Números em texto preservam zeros iniciais; não validar existência por regex.
- Duplicatas pendentes permitidas para não bloquear automaticamente o titular legítimo; unicidade parcial só de registros verificados (CRP por região, CRM por UF). A revisão futura resolve conflitos. RQE e registro não são comprovação automática.
- Um perfil por conta, separado do cofre. Exclusão de Auth remove somente as novas linhas cadastrais dependentes nesta fundação, sem alterar o comportamento de exclusão legado. Antes de receber dados reais definir retenção, revisão, direitos e efeitos de término, evitando perda cega de histórico.
- Não há API de aprovação, administrador, PIN profissional, documentos de verificação, vínculos, agenda ou acesso a pensamentos. Não preencher dados de titulares reais nem ativar flag nesta fase. O teste temporário da flag ocorre dentro de transação revertida.

## Roteiro de homologação

1. Confirmar projeto Overthink DEV no painel (referência `fdpeyeqyueecpzdyauxm`), nunca o projeto Overthink de produção. Conferir a branch e o estado do banco.
2. Executar apenas `supabase/release/connect_0013_preflight.sql` (leitura) no SQL Editor DEV. Esperado: todos os oito marcadores true. Se falhar, parar e investigar. Marcadores não são auditoria completa.
3. Depois da autorização explícita do mantenedor e da conferência do preflight, aplicar apenas a migration 0013 no DEV, em transação. Não usar db push, não repetir migrations 0001–0012, nem cutover.
4. Executar `supabase/tests/connect_identity_foundation.sql` no mesmo DEV, como operador autorizado. A suite usa quatro contas sintéticas, testa 30 verificações e encerra com rollback. Se houver erro, não considerar aprovada; confirmar rollback antes de prosseguir.
5. Executar `supabase/tests/v11_release_security.sql` (8 verificações existentes, leitura). Repetir a regressão Android da versão 1.1.1 contra o schema expandido, sem dados reais.
6. Registrar resultados reais e verificar a flag desligada antes de commit. Não aplicar em produção nem publicar.

A migration e a suite SQL foram preparadas e revisadas, mas ainda não foram executadas em PostgreSQL nesta entrega. O ambiente de execução não dispõe de um servidor PostgreSQL. Não confundir regressões JavaScript com validação SQL.
