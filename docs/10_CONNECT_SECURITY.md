# Connect — Segurança, privacidade e governança

Estado: requisitos de projeto e gates; não certificado de conformidade. A 1.1.1 foi desenhada inicialmente para proteção de tela e acesso casual. A 1.2 envolve conteúdo potencialmente de saúde, identidades, relações terapêuticas, comentários e agenda: ampliar formalmente o modelo de ameaças antes de usar dados reais.

## 1. Ameaças e controles

| Ameaça                                          | Controle mínimo e teste                                                                                                                                                                                        |
| ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Conta profissional falsa                        | Verificação de registro e titularidade, antifraude, revisão manual, MFA de conta profissional como proposta de gate; suspensão/revalidação e revogação imediata.                                               |
| IDOR/acesso entre pacientes                     | ACL por vínculo, item, origem e role em cada RPC; FK composta e RLS; testes com quatro contas e IDs de terceiros.                                                                                              |
| Roubo de token ou PIN                           | Hash PIN resistente e rate limit server-side, PIN profissional segregado, token aleatório com hash persistido, ligado à auth session e revisão; recuperação forte e auditada.                                  |
| Confusão de perfil, deep link e resposta tardia | Invalidar sessão anterior antes de troca; limpezas síncronas, geração/epoch local, validação servidor e descarte de respostas após bloqueio.                                                                   |
| Concessão acidental                             | Preview e confirmação explícita, destinatário individual, prazo, modo e cobertura futura; PIN individual sempre separado.                                                                                      |
| Reinscrição automática após revogar             | Exclusões persistentes e precedência clara, revogar por origem e global, testes com pasta e item sobrepostos.                                                                                                  |
| Permissão expirada ou revogada concorrente      | Validar relógio e ACL no servidor; serializar operações pertinentes, revalidar antes de retornar; bloquear cache/estado no cliente; documentar leituras já efetuadas.                                          |
| Vazamento pelo dispositivo                      | Sem conteúdo profissional em cache persistente ou offline; proteção de tela, recents, acessibilidade bloqueada e observabilidade redigida.                                                                     |
| Vazamento por push/deep link                    | Texto neutro, IDs opacos, reautorização no clique; não transmitir nomes, sessão, conteúdo, link da consulta ou segredos.                                                                                       |
| Abuso do administrador                          | Role separada, menor privilégio, MFA obrigatório para admin, sessões curtas, trilha e revisão; painel não fornece query genérica ou acesso à clínica.                                                          |
| Comprometimento do backend/backups              | Privilégios mínimos, criptografia em trânsito/repouso verificada, gestão de chaves e backups restritos, ensaio de restauração, avaliação de E2EE ou criptografia de aplicação; não prometer proteção absoluta. |
| Brute force e abuso de volume                   | Limites de tentativas e envios, paginação e quotas técnicas, backoff, filas e monitoramento sem conteúdo; sem pacotes pagos.                                                                                   |
| Manipulação de discussão/agenda                 | Histórico imutável pela API de revisões e eventos, idempotência, versão esperada, autor derivado do token; consentimento explícito para proposta alterada.                                                     |
| Invites maliciosos                              | Código opaco de alta entropia, expirável, uso único, rate limit e verificação de destinatário e finalidade; não usar URL como token de sessão.                                                                 |

Proteção contra screenshots não impede fotografia externa ou aparelho comprometido. A 1.1.1 não usa E2EE; acrescentar Connect sem uma decisão expressa de arquitetura criptográfica seria assumir risco não avaliado. Na fase 1.2.02 documentar sensibilidade, chaves, acesso operacional, backups, recuperação e trade-offs de criptografia de conteúdo (incluindo compartilhamento/revogação e leitura sincronizada). Gate de produção: revisão de segurança e risco residual aprovada; não declarar E2EE se não implementada e testada.

## 2. Autorização e consentimento

Distinguir consentimento/aviso de privacidade do produto, autorização granular de acesso e eventual base legal do tratamento; uma caixa marcada não resolve todas as finalidades. Registrar versão do aviso, ator, destinatário, tipo de conteúdo, modo, prazo, futuros itens e data de revogação. Não registrar PIN nem texto nesse recibo. Compartilhamento desligado por padrão; não aceitar por inação. Permitir consultar e revogar autorizações sem precisar da anuência do profissional. Dar meios de acesso aos direitos do titular, sem usar ausência de função de exportação profissional como negativa de direitos.

Consentimento de futuras entradas é explícito por pasta e destinatário; PIN individual exige evento próprio. Nenhum consentimento vale para outro profissional, outra pasta/área, material selecionado para sessão, discussão fora do item ou reflexão. Não inferir saúde mental, vender dados, veicular publicidade baseada em conteúdo, usar para treinar IA ou inserir conteúdo em suporte/telemetria.

Connect apenas adulto. Definir verificação de maioridade proporcional ao risco, minimizando dados; impedir ativação quando elegibilidade não confirmada. Não bloquear acesso pessoal existente indiscriminadamente.

## 3. Verificação e administração

Registro ativo não basta para comprovar titularidade do solicitante. Conferir fontes oficiais CFP/CFM e identidade segundo procedimento restrito, evitando reter documentos excessivos; não coletar CPF/documento completo até estabelecer finalidade, base e retenção. Definir revisão periódica, contestação, suspensão, alteração de registro e dupla revisão para situações excepcionais. A área admin não terá acesso a pensamentos/discussões, e seus endpoints não devem aceitar IDs arbitrários de pacientes. Acesso administrativo à infraestrutura/banco é um risco distinto: restringir, auditar e limitar; não prometer que administradores técnicos jamais podem ler dados quando arquitetura não garante.

## 4. Retenção, exclusão e término — pendências de release

Antes da implementação final dos fluxos destrutivos e da produção, aprovar tabela de retenção por categoria: originais, cópias, grants e exclusões, discussões/revisões, histórico de acesso, convites, agenda, verificação de identidade, notificações, token de dispositivo, logs técnicos e backups. Para cada: finalidade, base legal, controlador/operador, acesso autorizado, prazo, gatilho, exceção obrigatória, descarte verificável e comportamento após restauração.

Nenhum prazo de retenção arbitrário definido neste kit. Preservar histórico de discussão para paciente após revogação conforme decisão aprovada; definir seu conteúdo exato (discussão/revisões e referência, eventual cópia de contexto estritamente autorizada) sem ampliar permissão profissional. Excluir conta e fonte requer coordenação com histórico, direitos do titular e eventuais obrigações profissionais; não remover/retomar dados cegamente. Retenção de registros próprios do profissional fora do Overthink é questão distinta; o aplicativo não deve prometer apagar cópias externas ou substituir obrigações de prontuário.

Backups restritos, prazo definido, acesso mínimo, teste de restauração; reprocessar revogações/exclusões após recuperação antes de habilitar acesso. Não guardar conteúdo de paciente no Git, chat, logs, DEV, suporte ou exemplos.

## 5. Revisão jurídica/regulatória obrigatória antes de dados reais

Referências oficiais consultadas em 30/12/2026:

- LGPD, Lei 13.709/2018, texto compilado: https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709compilado.htm — revisar arts. 5, 6, 8, 11, 18, 37, 38, 46, 48; dados de saúde são sensíveis, consentimento quando aplicável precisa ser específico e destacado; há outras hipóteses legais. Não assumir a mesma base para toda operação.
- ANPD, Comunicação de Incidente de Segurança: https://www.gov.br/anpd/pt-br/anpd/canais_atendimento/agente-de-tratamento/comunicado-de-incidente-de-seguranca-cis — preparar fluxo para avaliação, contenção, documentação e comunicação aos titulares e ANPD quando aplicável. A página informa prazo geral de três dias úteis para comunicações exigíveis conforme Res. 15/2024, ressalvada regra específica.
- CFP, consulta pública: https://cadastro.cfp.org.br/pesquisa-cn.html
- CFP/CRP, referência à Resolução CFP 009/2024 e TDICs: https://transparencia.cfp.org.br/crp16/pergunta-frequente/atendimento-online/ — validar com profissional qualificado se comentários, acompanhamento e discussões caracterizam atividade profissional mediada por TDICs e quais deveres incidem.
- CFM, consulta pública: https://portal.cfm.org.br/busca-medicos
- CFM, consulta de normas, Resolução 2314/2022: https://portal.cfm.org.br/buscar-normas-cfm-e-crm/?ano=2022&numero=2314&tipo=R&uf=BR — revisar enquadramento de interação médica assíncrona e eventuais requisitos aplicáveis.

Não concluir que chamar o produto de "complementar" elimina deveres clínicos ou regulatórios. Revisão especializada deve determinar papéis de tratamento, bases legais, termos com profissionais, eventual registro/obrigações, transferência internacional e região/processadores (Supabase/EAS/push), política de privacidade, canal de direitos, incidentes, retenção e relatório de impacto. Confirmar normas vigentes na data de lançamento.

## 6. Gate de segurança e privacidade para produção

- Modelo de ameaças e decisões criptográficas revisados.
- Verificação profissional, MFA e privilégios administrativos validados.
- Matriz de autorização com testes negativos e concorrência; nenhum acesso cruzado ou automático.
- Aprovação de termos, política de privacidade e retenção, direitos, incidentes e enquadramento profissional.
- Notificações e observabilidade sem dados sensíveis; suporte e logs minimizados.
- Teste de restauração e plano de suspensão do Connect que mantém cofre pessoal e revogação.
- Revisão de capacidade/abuso e custos; sem prometer disponibilidade clínica ou ilimitada.
- Homologação DEV com dados fictícios e produção controlada com contas de teste autorizadas.
- Autorização explícita de Raiel para qualquer alteração em produção.

Se qualquer gate estiver pendente, manter ambiente isolado com dados sintéticos e função Connect desabilitada para usuários reais.
