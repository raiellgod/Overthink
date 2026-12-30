# Overthink

Aplicativo Android de anotações pessoais e organização de ideias,
desenvolvido com foco em simplicidade, privacidade e segurança.

O Overthink foi criado para proporcionar um espaço reservado onde
o usuário possa registrar pensamentos, organizar projetos e desenvolver
ideias sem expor seus conteúdos na interface do aplicativo.

## Informações do projeto

| Informação    | Detalhe                      |
| ------------- | ---------------------------- |
| Versão        | 1.1.1                        |
| Plataforma    | Android                      |
| Idioma        | Português brasileiro         |
| Desenvolvedor | Raiel Godinho                |
| Estado        | 1.1.1 homologada em produção |

## Download

A distribuição oficial é realizada pelo GitHub Releases.

- [Baixar versão mais recente](https://github.com/raiellgod/Overthink/releases/latest)
- [Overthink 1.1.0 — histórico](https://github.com/raiellgod/Overthink/releases/tag/v1.1.0)
- [Overthink 1.0.0 — histórico](https://github.com/raiellgod/Overthink/releases/tag/v1.0.0)

A versão 1.0.0 foi substituída: ela não acessa o conteúdo no backend migrado. Utilize a versão 1.1.1.

### Instalação

1. Acesse a página da release.
2. Baixe o arquivo APK disponível.
3. Autorize a instalação, se solicitado pelo Android.
4. Se já utiliza uma versão anterior do Overthink, instale o novo APK sobre o anterior, sem desinstalar ou limpar os dados.
5. Abra o Overthink e entre na sua conta ou realize seu cadastro.

O aplicativo necessita de conexão com a internet
para acessar os serviços do Supabase.

## Funcionalidades

### Autenticação

- Cadastro por e-mail e senha.
- Login por e-mail e senha.
- Login com Google.
- Confirmação de e-mail por código OTP.
- Recuperação de senha por código OTP.
- Persistência segura da sessão.
- Logout.

### Pensamentos e Projetos

- Interface unificada e pastas simples em ambas as áreas.
- Cadastro, leitura, edição e exclusão de textos.
- PIN universal para desbloqueio da aba; PIN individual opcional por texto.
- Prévia de até 20 caracteres, opcionalmente oculta, e nomes de pastas mascarados.
- Favoritos persistentes, ordenação por criação/modificação e busca limitada às prévias permitidas.
- Rascunhos locais protegidos, controle de versão e recuperação individual.
- Transferências atômicas entre abas: cópia ou movimentação para a raiz, mantendo proteção, prévia e favorito.
- Temporizador configurável, bloqueio por perda de foco e limites independentes de sessão no servidor.

## Privacidade e segurança

A privacidade é um dos principais pilares do Overthink.

O aplicativo utiliza autenticação de usuários, isolamento de dados
e validação de PIN no servidor.

### Mecanismos implementados

- Autenticação pelo Supabase Auth.
- OAuth com PKCE S256.
- Schema privado no PostgreSQL.
- Row Level Security (RLS).
- Bloqueio de acesso direto às tabelas privadas.
- Operações protegidas por funções RPC.
- Validação de PIN no servidor.
- Hash de PIN utilizando bcrypt.
- Limitação de tentativas incorretas de PIN.
- Controle de requisições concorrentes.
- Bloqueio progressivo de tentativas.
- Isolamento entre usuários.
- PIN padrão obrigatório.
- PIN individual opcional por texto.
- Recuperação do PIN padrão mediante chave de recuperação.
- Invalidação de chaves de recuperação anteriores.
- Bloqueio manual.
- Bloqueio configurável por inatividade, sujeito aos limites de sessão do servidor.
- Bloqueio ao minimizar o aplicativo.
- Bloqueio ao apagar a tela do dispositivo.
- Proteção contra capturas de tela no Android.
- Proteção contra prévias nos aplicativos recentes.
- Prévias autorizadas limitadas no servidor; prévias ocultas não são pesquisáveis.
- Ausência de autenticação biométrica.

### Limitações do modelo de segurança

O Overthink utiliza armazenamento convencional em nuvem,
com controles de acesso implementados no servidor.

O aplicativo não utiliza criptografia ponta a ponta (E2EE).

As proteções implementadas têm como objetivo impedir o acesso
não autorizado pela interface e pela API, mas não oferecem garantia
absoluta contra comprometimento do dispositivo, do servidor
ou de credenciais administrativas.

## Tecnologias utilizadas

| Tecnologia                | Finalidade                          |
| ------------------------- | ----------------------------------- |
| React Native              | Desenvolvimento mobile              |
| Expo SDK 58               | Ambiente e ferramentas mobile       |
| Expo Router               | Navegação e rotas                   |
| TypeScript                | Tipagem estática                    |
| Supabase                  | Backend e autenticação              |
| PostgreSQL                | Banco de dados                      |
| Row Level Security        | Controle de acesso aos dados        |
| PostgreSQL RPC            | Operações e validações no servidor  |
| Expo Secure Store         | Armazenamento seguro da sessão      |
| Expo Screen Capture       | Proteção da tela                    |
| React Native Quick Crypto | Operações criptográficas auxiliares |
| Lucide React Native       | Iconografia                         |
| React Native SVG          | Renderização de ícones              |
| Inter                     | Tipografia                          |
| pnpm                      | Gerenciamento de dependências       |
| ESLint                    | Qualidade de código                 |
| Prettier                  | Padronização de código              |
| EAS Build                 | Geração de builds Android           |
| Git e GitHub              | Controle de versão                  |

## Arquitetura

O projeto utiliza uma arquitetura organizada por responsabilidades,
separando interface, navegação, serviços, autenticação e
comunicação com o banco de dados.

```text
Overthink/
├── assets/
├── docs/
│   ├── 00_PROJECT_OVERVIEW.md
│   ├── 01_DESIGN_SYSTEM.md
│   ├── 02_ARCHITECTURE.md
│   ├── 03_DEV_STATE.md
│   ├── 04_VERSION_1_1.md
│   ├── 05_V11_VAULT_API.md
│   └── 06_RELEASE_1_1.md
├── licenses/
├── scripts/
├── src/
│   ├── app/
│   ├── components/
│   ├── constants/
│   ├── hooks/
│   ├── lib/
│   ├── providers/
│   ├── services/
│   └── types/
├── supabase/
│   ├── migrations/
│   ├── release/
│   └── tests/
├── .env.example
├── app.json
├── eas.json
├── package.json
├── pnpm-lock.yaml
└── README.md
```

### Comunicação com o backend

```mermaid
flowchart TD
    A[Aplicativo Android] --> B[Supabase Auth]
    A --> C[Funções RPC]
    C --> D[Validação de identidade e PIN]
    D --> E[Controle de tentativas]
    D --> F[PostgreSQL - Schema privado]
    F --> G[Pensamentos]
    F --> H[Pastas, projetos e ideias]
```

As operações sobre conteúdos protegidos são realizadas por
funções RPC, sem acesso direto do cliente às tabelas privadas.

## Executando o projeto

### Pré-requisitos

- Node.js 24.
- pnpm 10.
- Git.
- Visual Studio Code.
- Projeto Supabase configurado.
- Conta Expo para geração de builds.
- Dispositivo Android ou emulador.

### Clonar o repositório

```bash
git clone https://github.com/raiellgod/Overthink.git
cd Overthink
```

### Instalar dependências

```bash
pnpm install --frozen-lockfile
```

### Configurar variáveis de ambiente

Crie um arquivo `.env` na raiz do projeto utilizando
o arquivo `.env.example` como referência.

```env
EXPO_PUBLIC_SUPABASE_URL=
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
EXPO_PUBLIC_V11_VAULT_ENABLED=true
```

Preencha as variáveis com os dados do projeto Supabase.

Nunca publique credenciais administrativas, senhas,
chaves de serviço ou arquivos de assinatura.

As variáveis com prefixo `EXPO_PUBLIC_` são incorporadas
ao código do aplicativo e não devem conter segredos.

Para configurar uma nova instância do banco de dados,
utilize as migrations existentes em `supabase/migrations/`,
seguindo sua ordem numérica e o procedimento documentado. Não reaplique migrations ou scripts de cutover em uma produção já ativa.

### Iniciar o ambiente de desenvolvimento

```bash
APP_VARIANT=development pnpm exec expo start --dev-client --clear --port 8082
```

É necessário possuir um APK de desenvolvimento compatível
instalado no dispositivo Android.

### Gerar APK de desenvolvimento

```bash
pnpm dlx eas-cli build --platform android --profile development
```

### Gerar APK de produção

```bash
pnpm dlx eas-cli build --platform android --profile production
```

O ambiente de produção do EAS deve possuir a URL e chave pública do projeto de produção e a URL independente de conferência. Consulte [o procedimento de release](docs/06_RELEASE_1_1.md) antes do build ou da ativação.

## Qualidade de código

```bash
pnpm format
pnpm lint
pnpm typecheck
pnpm format:check
pnpm exec expo install --check
pnpm dlx expo-doctor
```

### Exportação do bundle Android

```bash
pnpm exec expo export --platform android
```

### Auditoria de dependências

```bash
pnpm audit --prod
```

## Testes e validação

### Encerramento do hotfix 1.1.1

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

### Validação da versão 1.1.0

Homologação concluída em 22/12/2026.

| Verificação                            | Resultado |
| -------------------------------------- | --------- |
| SQL no DEV                             | 111/111   |
| Testes automatizados no DEV            | 50/50     |
| Android no DEV                         | 20/20     |
| Migrations de produção                 | 6/6       |
| Auditoria SQL de segurança em produção | 8/8       |
| Android em produção                    | 20/20     |

Backup verificado, restauração ensaiada, integridade dos dados legados confirmada e atualização do APK validada. Novo ícone e identidade visual do aplicativo aprovados.

Em 21/12/2026, seis vulnerabilidades de dependências foram corrigidas; a auditoria das dependências de produção não detectou vulnerabilidades conhecidas naquele momento. Isso não constitui garantia de ausência de vulnerabilidades futuras.

### Histórico de validação da versão 1.0.0

A versão 1.0.0 passou por testes automatizados de segurança,
testes de integração com a API e validações funcionais
em dispositivo Android físico.

### Testes realizados ao longo do desenvolvimento

| Categoria                             | Resultado |
| ------------------------------------- | --------- |
| Autenticação e privacidade no Android | 14/14     |
| Pensamentos protegidos no Android     | 16/16     |
| Projetos e transferências no Android  | 18/18     |

### Validação final da Fase 05

| Categoria                        | Resultado |
| -------------------------------- | --------- |
| Testes SQL de segurança          | 19/19     |
| Testes SQL de limitação de PIN   | 5/5       |
| Testes SQL de recuperação de PIN | 9/9       |
| Auditoria SQL de permissões      | 5/5       |
| Testes de segurança pela API     | 9/9       |
| Testes integrados Android        | 4/4       |
| Total da validação final         | 51/51     |

### Verificações complementares

| Verificação                     | Resultado |
| ------------------------------- | --------- |
| ESLint                          | Aprovado  |
| TypeScript                      | Aprovado  |
| Prettier                        | Aprovado  |
| Expo Doctor                     | 20/20     |
| Compatibilidade de dependências | Aprovada  |
| Exportação do bundle Android    | Aprovada  |

### Testes de concorrência

Os testes de segurança da API foram realizados utilizando
duas contas independentes e requisições simultâneas.

Resultados:

- 40 requisições de teste.
- 5 tentativas incorretas de PIN registradas.
- 35 requisições bloqueadas.
- Bloqueio global confirmado.
- Isolamento entre usuários confirmado.

### Validação do APK de produção

- Instalação em dispositivo Android físico: aprovada.
- Funcionamento independente do Metro: aprovado.
- Testes finais de produção: 9/9 aprovados.

### Histórico de risco residual de dependências da 1.0.0

A auditoria realizada em 18/12/2026 identificou cinco alertas
moderados em dependências indiretas:

- minimatch 10.2.6: dois alertas.
- css-what 6.2.2: três alertas.

Não foram identificados alertas críticos, altos ou baixos
nessa execução da auditoria.

A análise do código não identificou utilização direta
das funcionalidades afetadas.

Foi mantida a compatibilidade com as versões recomendadas
pelo Expo, considerando que a atualização disponível do
React Native SVG não elimina a cadeia vulnerável.

Esses alertas constituem o registro histórico da auditoria da 1.0.0, anterior às correções e à nova auditoria da 1.1.0.

## Estado do desenvolvimento

| Fase | Entrega                      | Estado    |
| ---- | ---------------------------- | --------- |
| 00   | Ambiente e repositório       | Concluída |
| 01   | Autenticação e segurança     | Concluída |
| 02   | Design system e navegação    | Concluída |
| 03   | Pensamentos protegidos       | Concluída |
| 04   | Projetos e transferências    | Concluída |
| 05   | Testes finais e documentação | Concluída |
| 06   | APK definitivo e publicação  | Validada  |

O escopo funcional da versão 1.0.0 está implementado
e validado. A versão 1.1.0 está ativa e homologada em produção, com 20/20 testes funcionais aprovados. A versão 1.1.1 foi homologada em produção em 30/12/2026, com 10/10 testes aprovados.

O APK de produção da 1.0.0 foi instalado e validado em dispositivo Android físico, sem dependência do Metro Bundler.

## Documentação

A documentação oficial do projeto está disponível
no diretório `docs/`.

- [Visão geral do projeto](docs/00_PROJECT_OVERVIEW.md)
- [Design system](docs/01_DESIGN_SYSTEM.md)
- [Arquitetura e segurança](docs/02_ARCHITECTURE.md)
- [Estado de desenvolvimento](docs/03_DEV_STATE.md)
- [Especificação 1.1](docs/04_VERSION_1_1.md)
- [Contrato da API 1.1](docs/05_V11_VAULT_API.md)
- [Procedimento de release 1.1](docs/06_RELEASE_1_1.md)

## Desenvolvedor

**Raiel Godinho**

Projeto desenvolvido como parte do portfólio pessoal,
com foco na aplicação prática de desenvolvimento mobile,
arquitetura de software, banco de dados, autenticação,
privacidade e segurança.

GitHub: [raiellgod](https://github.com/raiellgod)

## Licença

O código-fonte original do Overthink é disponibilizado
para consulta, sem licença concedida para redistribuição
ou utilização por terceiros neste momento.

O template inicial do Expo é distribuído sob a licença MIT.
Sua licença original está preservada em
[licenses/EXPO_TEMPLATE_LICENSE](licenses/EXPO_TEMPLATE_LICENSE).

As dependências utilizadas possuem suas próprias licenças.

---

**Overthink — Um espaço reservado para pensar, registrar e organizar.**
