# Connect — Interface de cadastro profissional (1.2.01C-B)

Base: commit c95cedd, branch release/1.2. Complemento de [14_CONNECT_DEV_ENROLLMENT.md](14_CONNECT_DEV_ENROLLMENT.md). Não encerra as fases canônicas de schema e perfis; permanece prévia DEV.

## Fluxo

- Perfil pessoal conserva acesso às configurações e prévia visual do perfil profissional.
- Botão de cadastro somente habilitado quando as condições da prévia DEV forem verdadeiras e EXPO_PUBLIC_CONNECT_ENROLLMENT_DEV=true.
- Consulta explícita das duas condições do backend (flag experimental e conta permitida), via status com identidade Auth. Não consultar tabelas privadas diretamente. Sem status autorizado não há formulário.
- Seleção Psicologia ou Psiquiatria, nome fictício, registro alfanumérico sem separadores, UF e CRP regional/RQE. RQE pode ficar em branco na candidatura de psiquiatria; nenhum destes campos comprova o registro. Trocar profissão limpa os campos de registro da profissão anterior.
- Declaração explícita de maioridade (simulação) e PIN profissional de seis dígitos repetido no teclado próprio. Não usar PIN pessoal real.
- Validação local de entrada e contrato fechado das respostas; servidor mantém última palavra. Submissão não concede função profissional. Após resposta, inclusive sucesso, nova consulta explícita de status. Não há retry automático.
- O envio é vinculado ao token Auth capturado no início da ação; retorno tardio não é aceito depois de perder foco, bloquear, sair da tela ou trocar conta. Operação já recebida pelo servidor pode concluir; consultar status antes de reenviar.
- PINs limpos após cada tentativa, formulário apagado ao enviar e ao abandonar. Sem cache de perfil ou PIN, sem logs novos. A proteção de captura, bloqueio e invalidação de sessões do cofre continuam herdadas do layout atual.
- Não implementa aprovação, acesso a pacientes, recuperação ou sessão profissional. A flag global continua falsa.

## Homologação não executada no dispositivo

### Etapa inicial, sem alteração SQL

1. Iniciar Android DEV sem flag adicional: botão de cadastro continua indisponível e prévia funciona.
2. Iniciar com flag adicional: botão de cadastro experimental abre.
3. Consultar cadastro com flags servidor desligadas e allowlist vazia: resposta indisponível, sem formulário.
4. Sair/voltar, trocar aba e minimizar: cofre continua protegido; nenhum cadastro inicia sozinho.

### Depois de autorização específica

Aguardar instruções do operador para conta exclusivamente fictícia, tempo máximo de autorização 24 h (preferir 30 minutos), com Connect global desativado. Não reutilizar contas de pacientes. Não editar produção.

5. Conta sintética autorizada: consulta mostra formulário.
6. Alternar categorias: campos corretos, sem transportar registro anterior.
7. Enviar sem maioridade: recusa local; nenhuma solicitação.
8. Registro/UF inválidos: recusa local; corrigir.
9. PIN curto ou confirmação divergente: recusa local, ambos limpos; Google Autofill não aparece.
10. Minimizar com formulário aberto, voltar após bloqueio: nenhum valor antigo visível.
11. Envio válido e nova consulta: status pendente, PIN cadastrado, sem acesso profissional.
12. Voltar, consultar novamente: status pendente, sem segundo formulário.
13. Conta não autorizada: não consulta cadastro alheio nem vê formulário.
14. Testar a outra profissão com uma segunda conta sintética temporariamente autorizada, incluindo RQE opcional/CRP obrigatório; confirmar status pendente.
15. Em falha de rede, nenhuma confirmação falsa; voltar a consultar status antes de considerar um novo envio.
16. Desligar cadastro experimental, revogar autorizações e limpar somente os dados sintéticos autorizados; confirmar postflight, 8/8 segurança V11 e regressão pessoal Android. Operação de limpeza requer confirmação dos IDs.

Não registrar dados de teste identificáveis, tokens ou PINs em capturas, código, logs ou chat. Não executar `supabase db push` nem repetir 0013/0014. A execução Android e a validação real de rede continuam pendentes.
