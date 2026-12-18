# Arquitetura 1.0

App único React Native + Expo + TypeScript + Expo Router, StyleSheet, Lucide, Inter, pnpm, ESLint/Prettier. Supabase Auth (Google + e-mail/senha), PostgreSQL e RLS. EAS Build Android APK. Sem servidor próprio, Docker, Prisma, monorepo. Sessão de conta em armazenamento seguro (Expo SecureStore; verificar limites e integração). Nenhuma chave administrativa no cliente.

## Modelo conceitual

- auth.users: identidade gerenciada.
- privacy_settings: user_id, hash do PIN padrão e parâmetros de verificação.
- thoughts: id, user_id, content, hash individual opcional, created_at, updated_at.
- folders: id, user_id, name, timestamps.
- projects: id, user_id, folder_id, name, description, timestamps.
- ideas: id, user_id, project_id, content, timestamps.
- RLS, relações compostas por user_id e isolamento entre contas. Hashes e conteúdo não acessíveis diretamente ao cliente autenticado; expor somente operações autorizadas via RPC ou Edge Functions. Revogar privilégios diretos de leitura e escrita nas tabelas protegidas; verificar identidade e PIN no servidor em cada operação sensível. Listagem de pensamentos retorna somente metadados permitidos.

## Segurança 1.0

- Modelo de ameaça: acesso casual ao celular desbloqueado. HTTPS e proteção convencional da infraestrutura; sem criptografia ponta a ponta. Administradores autorizados do banco podem acessar conteúdo. Não protege aparelho comprometido ou tela já desbloqueada.
- PIN numérico de seis dígitos, padrão obrigatório e individual opcional por pensamento. Hash com salt e algoritmo resistente a força bruta (Argon2id ou bcrypt, conforme suporte validado); nunca persistir PIN em claro. Limitar tentativas no servidor por conta e registro, com atraso progressivo e bloqueio temporário. PIN curto tem entropia limitada.
- Validar PIN correspondente a cada leitura, edição, exclusão, transferência e troca de PIN; PIN padrão não substitui individual. Não persistir PIN nem autorização global. Projetos e ideias usam PIN padrão, com autorização temporária restrita à aba. Criar pensamento exige conta autenticada e PIN padrão previamente configurado, mas não exige digitá-lo novamente.
- Copiar ou mover exige PIN de origem e autorização do destino; mover é atômico. Avisar que cópia passa a usar a proteção padrão do projeto. Exclusões não podem contornar PINs individuais. Alterar PIN exige PIN atual. Sem recuperação de PIN individual na 1.0; recuperação de login não redefine PIN. Definir fluxo de recuperação do PIN padrão antes da implementação, sem desbloqueio casual pela sessão aberta.
- Bloquear ao sair da tela, minimizar, apagar a tela ou após 60 segundos de inatividade (proposta a validar). Limpar conteúdo do estado da interface e evitar cache persistente, logs, notificações e analytics com conteúdo. Ocultar recentes e impedir captura quando suportado. Sem biometria.
- Testar isolamento entre contas, acesso direto à API, tentativas incorretas, troca de PIN, transferência, bloqueio e ausência de prévias. Validar antes de usar dados reais.

Referências oficiais: https://supabase.com/docs/guides/database/postgres/row-level-security ; https://supabase.com/docs/guides/functions ; https://docs.expo.dev/versions/latest/sdk/securestore/ ; https://docs.expo.dev/build-reference/apk/ .

## Sessão temporária de Projetos

- O PIN padrão é solicitado ao entrar na aba Projetos.
- O PIN permanece transitoriamente na memória do componente, sem persistência.
- Cada RPC continua validando o PIN no servidor.
- Navegação, criação, leitura e edição não solicitam novo PIN durante a sessão.
- Exclusões exigem confirmação.
- A sessão é descartada ao sair da aba, minimizar, apagar a tela ou bloquear o cofre.
- O bloqueio por inatividade permanece em 60 segundos.
- Pensamentos continuam exigindo autorização individual por operação protegida.
- A sessão de Projetos não substitui o PIN individual dos pensamentos.

## Diretrizes de implementação intensiva

Preferir um único caminho de autorização server-side para as operações protegidas; escolher RPC ou Edge Functions conforme suporte comprovado a hash seguro e rate limiting. Não confiar apenas em RLS por proprietário para proteger conteúdo do titular com sessão aberta. Nunca disponibilizar conteúdo, hashes ou operações de alteração diretamente ao cliente por outra rota. Contadores de tentativas devem persistir mesmo quando o PIN falhar e resistir a concorrência. Validar acesso por ID, propriedade e relação pai/filho em todas as operações. Configurar OAuth e deep links e testar Google no APK final. A recuperação do PIN padrão permanece decisão técnica pendente: não permitir reset apenas com sessão aberta; exigir reautenticação efetiva ou prova independente. Não implementar recuperação de PIN individual. A proteção de tela não garante privacidade se alguém pegar o aparelho enquanto o conteúdo estiver visível; testar bloqueios no Android real. Não usar conteúdo real enquanto os controles não estiverem validados.

### Recuperação do PIN padrão

A recuperação exige uma conta autenticada e uma chave
aleatória de 128 bits gerada pelo servidor.

A chave é armazenada exclusivamente como hash SHA-256
e exibida ao usuário no momento da geração.

Cada recuperação bem-sucedida invalida a chave anterior
e gera uma nova.

A recuperação não modifica PINs individuais.
O usuário deve guardar a chave fora do aplicativo.

Sem o PIN atual ou a chave de recuperação, não existe
redefinição automática do PIN de privacidade.
