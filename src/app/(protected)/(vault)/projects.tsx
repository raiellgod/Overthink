import { useFocusEffect, useIsFocused } from 'expo-router';

import {
  ArrowLeft,
  FileText,
  Folder,
  FolderOpen,
  LockKeyhole,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react-native';

import { useCallback, useEffect, useRef, useState } from 'react';

import {
  AppState,
  BackHandler,
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { useVaultActivity } from '@/contexts/vault-activity';

import { AuthButton, AuthScreen } from '@/components/auth/auth-ui';

import { RecordDraftGate } from '@/components/drafts/record-draft-gate';
import { ProjectForm, type FormType, type FormValues } from '@/components/projects/project-form';

import { PinPrompt, StatePanel } from '@/components/ui/protected-ui';

import { IdeaTransferForm } from '@/components/transfers/transfer-form';

import { colors } from '@/constants/colors';
import { theme } from '@/constants/theme';

import { useAuth } from '@/providers/auth-provider';
import { recordDraftStorage } from '@/services/draft-storage.service';

import { PrivacyError } from '@/services/privacy.service';

import {
  projectService,
  type Folder as FolderItem,
  type ProjectSummary,
  type Project,
  type IdeaSummary,
  type Idea,
} from '@/services/project.service';

type FolderLocation = {
  kind: 'folders';
};

type ProjectLocation = {
  kind: 'projects';
  folderId: string;
};

type IdeaLocation = {
  kind: 'ideas';
  folderId: string;
  projectId: string;
};

type Location = FolderLocation | ProjectLocation | IdeaLocation;

type Screen =
  | {
      kind: 'transfer-idea';
      id: string;
      location: IdeaLocation;
    }
  | { kind: 'busy' }
  | { kind: 'locked'; message?: string }
  | {
      kind: 'folders';
      items: FolderItem[];
    }
  | {
      kind: 'projects';
      location: ProjectLocation;
      items: ProjectSummary[];
    }
  | {
      kind: 'ideas';
      location: IdeaLocation;
      items: IdeaSummary[];
    }
  | {
      kind: 'project';
      item: Project;
    }
  | {
      kind: 'idea';
      location: IdeaLocation;
      item: Idea;
    }
  | {
      kind: 'prompt';
      title: string;
      verify: (pin: string) => Promise<Screen>;
    }
  | {
      kind: 'form';
      title: string;
      type: FormType;
      location: Location;
      initialValues?: Partial<FormValues>;
      draftSlot: string;
      baseVersion: string | null;
      save: (values: FormValues, pin: string, isCurrent: () => boolean) => Promise<void>;
    }
  | {
      kind: 'confirm';
      title: string;
      description: string;
      location: Location;
      execute: (pin: string) => Promise<void>;
    };

const foldersLocation: FolderLocation = {
  kind: 'folders',
};

function listPrompt(location: Location): Screen {
  switch (location.kind) {
    case 'folders':
      return {
        kind: 'prompt',
        title: 'Desbloquear pastas',
        verify: async (pin) => ({
          kind: 'folders',
          items: await projectService.listFolders(pin),
        }),
      };

    case 'projects':
      return {
        kind: 'prompt',
        title: 'Desbloquear projetos',
        verify: async (pin) => ({
          kind: 'projects',
          location,
          items: await projectService.listProjects(location.folderId, pin),
        }),
      };

    case 'ideas':
      return {
        kind: 'prompt',
        title: 'Desbloquear ideias',
        verify: async (pin) => ({
          kind: 'ideas',
          location,
          items: await projectService.listIdeas(location.projectId, pin),
        }),
      };
  }
}

function ensureUnchanged(
  latestVersion: string | undefined,
  baseVersion: string,
  isCurrent: () => boolean,
) {
  if (!isCurrent()) throw new PrivacyError('Sessão encerrada.');
  if (latestVersion !== baseVersion) {
    throw new PrivacyError('O registro mudou. Abra a edição novamente para comparar o rascunho.');
  }
}

function formatDate(value: string) {
  return new Date(value).toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function ProjectsPage() {
  const focused = useIsFocused();

  const { user } = useAuth();

  return focused && user ? <ProjectsContent key={user.id} accountId={user.id} /> : null;
}

function ProjectsContent({ accountId }: { accountId: string }) {
  const registerActivity = useVaultActivity();
  const [screen, setRawScreen] = useState<Screen>({
    kind: 'locked',
  });

  const pinRef = useRef<string | null>(null);
  const generation = useRef(0);
  const running = useRef(false);

  const lock = useCallback((message?: string) => {
    generation.current += 1;
    pinRef.current = null;
    running.current = false;

    Keyboard.dismiss();

    setRawScreen({
      kind: 'locked',
      message,
    });
  }, []);

  const setScreen = useCallback(
    (next: Screen) => {
      if (AppState.currentState !== 'active') {
        lock();
        return;
      }

      if (next.kind === 'locked') {
        lock(next.message);
        return;
      }

      if (running.current) return;

      if (next.kind !== 'prompt' || pinRef.current === null) {
        setRawScreen(next);
        return;
      }

      const pin = pinRef.current;
      const request = ++generation.current;

      running.current = true;

      const isCurrent = () => generation.current === request && AppState.currentState === 'active';

      setRawScreen({ kind: 'busy' });

      async function execute() {
        try {
          let result: Screen = next;

          while (result.kind === 'prompt') {
            if (!isCurrent()) return;

            result = await result.verify(pin);
          }

          if (!isCurrent()) return;

          if (result.kind === 'locked') {
            lock(result.message);
            return;
          }

          setRawScreen(result);
        } catch (error) {
          if (!isCurrent()) return;

          lock(
            error instanceof PrivacyError ? error.message : 'Não foi possível concluir a operação.',
          );
        } finally {
          if (isCurrent()) {
            running.current = false;
          }
        }
      }

      void execute();
    },
    [lock],
  );

  useFocusEffect(
    useCallback(() => {
      const subscription = AppState.addEventListener('change', (state) => {
        if (state !== 'active') {
          lock();
        }
      });

      return () => {
        subscription.remove();
        lock();
      };
    }, [lock]),
  );

  const openList = useCallback(
    (location: Location) => {
      Keyboard.dismiss();
      setScreen(listPrompt(location));
    },
    [setScreen],
  );

  const back = useCallback(() => {
    Keyboard.dismiss();

    switch (screen.kind) {
      case 'locked':
        return false;

      case 'projects':
        openList(foldersLocation);
        break;

      case 'project':
        openList({
          kind: 'projects',
          folderId: screen.item.folder_id,
        });
        break;

      case 'ideas':
        openList({
          kind: 'projects',
          folderId: screen.location.folderId,
        });
        break;

      case 'transfer-idea':
      case 'idea':
      case 'form':
      case 'confirm':
        openList(screen.location);
        break;

      default:
        lock();
    }

    return true;
  }, [screen, lock, openList]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', back);

    return () => subscription.remove();
  }, [back]);

  function createFolder() {
    setScreen({
      kind: 'form',
      title: 'Nova pasta',
      type: 'folder',
      location: foldersLocation,
      draftSlot: 'projects.folder.new',
      baseVersion: null,
      save: (values, pin) => projectService.createFolder(values.name, pin),
    });
  }

  function editFolder(item: FolderItem) {
    const id = item.id;

    setScreen({
      kind: 'prompt',
      title: 'Autorizar edição da pasta',
      verify: async (pin) => {
        const folders = await projectService.listFolders(pin);

        const current = folders.find((folder) => folder.id === id);

        if (!current) {
          throw new PrivacyError('Pasta indisponível.');
        }

        return {
          kind: 'form',
          title: 'Editar pasta',
          type: 'folder',
          location: foldersLocation,
          draftSlot: `projects.folder.edit.${id}`,
          baseVersion: current.updated_at,
          initialValues: {
            name: current.name,
          },
          save: async (values, newPin, isCurrent) => {
            const latest = (await projectService.listFolders(newPin)).find(
              (folder) => folder.id === id,
            );
            ensureUnchanged(latest?.updated_at, current.updated_at, isCurrent);
            await projectService.updateFolder(id, values.name, newPin);
          },
        };
      },
    });
  }

  function deleteFolder(id: string) {
    setScreen({
      kind: 'confirm',
      title: 'Excluir pasta?',
      description: 'Todos os projetos e ideias desta pasta serão excluídos permanentemente.',
      location: foldersLocation,
      execute: (pin) => projectService.deleteFolder(id, pin),
    });
  }

  function createProject(location: ProjectLocation) {
    setScreen({
      kind: 'form',
      title: 'Novo projeto',
      type: 'project',
      location,
      draftSlot: `projects.project.new.${location.folderId}`,
      baseVersion: null,
      save: (values, pin) =>
        projectService.createProject(location.folderId, values.name, values.description, pin),
    });
  }

  function readProject(id: string, location: ProjectLocation) {
    setScreen({
      kind: 'prompt',
      title: 'Desbloquear projeto',
      verify: async (pin) => {
        const item = await projectService.readProject(id, pin);

        if (item.folder_id !== location.folderId) {
          throw new PrivacyError('Projeto indisponível.');
        }

        return {
          kind: 'project',
          item,
        };
      },
    });
  }

  function editProject(id: string, location: ProjectLocation) {
    setScreen({
      kind: 'prompt',
      title: 'Autorizar edição do projeto',
      verify: async (pin) => {
        const item = await projectService.readProject(id, pin);

        if (item.folder_id !== location.folderId) {
          throw new PrivacyError('Projeto indisponível.');
        }

        return {
          kind: 'form',
          title: 'Editar projeto',
          type: 'project',
          location,
          draftSlot: `projects.project.edit.${id}`,
          baseVersion: item.updated_at,
          initialValues: {
            name: item.name,
            description: item.description,
          },
          save: async (values, newPin, isCurrent) => {
            const latest = await projectService.readProject(id, newPin);
            ensureUnchanged(latest.updated_at, item.updated_at, isCurrent);
            await projectService.updateProject(id, values.name, values.description, newPin);
          },
        };
      },
    });
  }

  function deleteProject(id: string, location: ProjectLocation) {
    setScreen({
      kind: 'confirm',
      title: 'Excluir projeto?',
      description: 'O projeto e todas as suas ideias serão excluídos permanentemente.',
      location,
      execute: (pin) => projectService.deleteProject(id, pin),
    });
  }

  function createIdea(location: IdeaLocation) {
    setScreen({
      kind: 'form',
      title: 'Nova ideia',
      type: 'idea',
      location,
      draftSlot: `projects.idea.new.${location.projectId}`,
      baseVersion: null,
      save: (values, pin) => projectService.createIdea(location.projectId, values.content, pin),
    });
  }

  function readIdea(id: string, location: IdeaLocation) {
    setScreen({
      kind: 'prompt',
      title: 'Desbloquear ideia',
      verify: async (pin) => {
        const item = await projectService.readIdea(id, pin);

        if (item.project_id !== location.projectId) {
          throw new PrivacyError('Ideia indisponível.');
        }

        return {
          kind: 'idea',
          location,
          item,
        };
      },
    });
  }

  function editIdea(id: string, location: IdeaLocation) {
    setScreen({
      kind: 'prompt',
      title: 'Autorizar edição da ideia',
      verify: async (pin) => {
        const item = await projectService.readIdea(id, pin);

        if (item.project_id !== location.projectId) {
          throw new PrivacyError('Ideia indisponível.');
        }

        return {
          kind: 'form',
          title: 'Editar ideia',
          type: 'idea',
          location,
          draftSlot: `projects.idea.edit.${id}`,
          baseVersion: item.updated_at,
          initialValues: {
            content: item.content,
          },
          save: async (values, newPin, isCurrent) => {
            const latest = await projectService.readIdea(id, newPin);
            ensureUnchanged(latest.updated_at, item.updated_at, isCurrent);
            await projectService.updateIdea(id, values.content, newPin);
          },
        };
      },
    });
  }

  function deleteIdea(id: string, location: IdeaLocation) {
    setScreen({
      kind: 'confirm',
      title: 'Excluir ideia?',
      description: 'Esta ideia será excluída permanentemente.',
      location,
      execute: (pin) => projectService.deleteIdea(id, pin),
    });
  }

  if (screen.kind === 'busy') {
    return (
      <AuthScreen>
        <StatePanel
          type="loading"
          title="Carregando"
          description="Aguarde a conclusão da operação."
        />
      </AuthScreen>
    );
  }

  if (screen.kind === 'locked') {
    return (
      <AuthScreen>
        <View style={styles.lockIcon}>
          <LockKeyhole size={36} color={colors.accent} strokeWidth={1.5} />
        </View>

        <Text style={styles.centerTitle}>Projetos bloqueados</Text>

        <Text style={styles.centerDescription}>
          {screen.message ?? 'Informe seu PIN padrão para acessar suas pastas.'}
        </Text>

        <AuthButton label="Desbloquear projetos" onPress={() => openList(foldersLocation)} />
      </AuthScreen>
    );
  }

  if (screen.kind === 'prompt') {
    return (
      <PinPrompt
        key={screen.title}
        title={screen.title}
        description="Informe seu PIN padrão para continuar."
        onVerify={async (pin) => ({
          result: await screen.verify(pin),
          pin,
        })}
        onSuccess={({ result, pin }) => {
          if (AppState.currentState === 'active') {
            pinRef.current = pin;
            setScreen(result);
          }
        }}
        onCancel={lock}
      />
    );
  }

  if (screen.kind === 'form') {
    const { title, type, location, initialValues, save, draftSlot, baseVersion } = screen;

    return (
      <RecordDraftGate
        key={draftSlot}
        accountId={accountId}
        slot={draftSlot}
        baseVersion={baseVersion}
        serverValues={{
          name: initialValues?.name ?? '',
          description: initialValues?.description ?? '',
          content: initialValues?.content ?? '',
        }}
        onCancel={() => openList(location)}
      >
        {(draft) => (
          <ProjectForm
            title={title}
            type={type}
            initialValues={draft.initialValues}
            draftStatus={draft.status}
            busy={draft.busy}
            error={draft.error}
            onDraftChange={draft.onChange}
            onDiscard={draft.onDiscard}
            onCancel={() => openList(location)}
            onSubmit={(values) => {
              Keyboard.dismiss();

              setScreen({
                kind: 'prompt',
                title: 'Confirmar salvamento',
                verify: async (pin) => {
                  const request = generation.current;
                  const isCurrent = () =>
                    generation.current === request &&
                    pinRef.current === pin &&
                    AppState.currentState === 'active';

                  if (!isCurrent()) throw new PrivacyError('Sessão encerrada.');

                  const cleaned = await recordDraftStorage.saveConfirmed(accountId, draftSlot, () =>
                    save(values, pin, isCurrent),
                  );

                  if (!cleaned) {
                    return {
                      kind: 'locked',
                      message:
                        'Registro salvo, mas o rascunho não foi removido. Não salve a mesma cópia novamente.',
                    };
                  }

                  return listPrompt(location);
                },
              });
            }}
          />
        )}
      </RecordDraftGate>
    );
  }

  if (screen.kind === 'confirm') {
    const { title, description, location, execute } = screen;

    return (
      <AuthScreen>
        <Text style={styles.dangerTitle}>{title}</Text>

        <Text style={styles.description}>{description}</Text>

        <AuthButton
          label="Confirmar exclusão"
          onPress={() =>
            setScreen({
              kind: 'prompt',
              title: 'Autorizar exclusão',
              verify: async (pin) => {
                await execute(pin);

                return listPrompt(location);
              },
            })
          }
        />

        <AuthButton label="Cancelar" secondary onPress={() => openList(location)} />
      </AuthScreen>
    );
  }

  if (screen.kind === 'project') {
    const { item } = screen;

    const location: ProjectLocation = {
      kind: 'projects',
      folderId: item.folder_id,
    };

    return (
      <ScrollView contentContainerStyle={styles.container} onScrollBeginDrag={registerActivity}>
        <PageHeader title={item.name} onBack={() => openList(location)} />

        <Text style={styles.date}>Criado em {formatDate(item.created_at)}</Text>

        <Text selectable={false} style={styles.content}>
          {item.description || 'Sem descrição.'}
        </Text>

        <AuthButton
          label="Acessar ideias"
          onPress={() =>
            openList({
              kind: 'ideas',
              folderId: item.folder_id,
              projectId: item.id,
            })
          }
        />

        <AuthButton
          label="Editar projeto"
          secondary
          onPress={() => editProject(item.id, location)}
        />

        <AuthButton
          label="Excluir projeto"
          secondary
          onPress={() => deleteProject(item.id, location)}
        />
      </ScrollView>
    );
  }

  if (screen.kind === 'transfer-idea') {
    const { id, location } = screen;

    return (
      <IdeaTransferForm
        onCancel={() => openList(location)}
        onConfirm={(move, individualPin) => {
          setScreen({
            kind: 'prompt',
            title: 'Autorizar transferência',
            verify: async (pin) => {
              await projectService.transferIdeaToThought(id, pin, individualPin, move);

              return listPrompt(location);
            },
          });
        }}
      />
    );
  }

  if (screen.kind === 'idea') {
    const { item, location } = screen;

    return (
      <ScrollView contentContainerStyle={styles.container} onScrollBeginDrag={registerActivity}>
        <PageHeader title="Ideia" onBack={() => openList(location)} />

        <Text style={styles.date}>{formatDate(item.created_at)}</Text>

        <Text selectable={false} style={styles.content}>
          {item.content}
        </Text>

        <AuthButton
          label="Transferir para Pensamentos"
          onPress={() =>
            setScreen({
              kind: 'transfer-idea',
              id: item.id,
              location,
            })
          }
        />

        <AuthButton label="Editar ideia" secondary onPress={() => editIdea(item.id, location)} />

        <AuthButton label="Excluir ideia" secondary onPress={() => deleteIdea(item.id, location)} />
      </ScrollView>
    );
  }

  if (screen.kind === 'folders') {
    return (
      <ScrollView contentContainerStyle={styles.container} onScrollBeginDrag={registerActivity}>
        <PageHeader title="Pastas" onBack={lock} onAdd={createFolder} addLabel="Criar pasta" />

        {screen.items.length === 0 && (
          <StatePanel
            type="empty"
            title="Nenhuma pasta"
            description="Crie uma pasta para organizar seus projetos."
          />
        )}

        {screen.items.map((item) => (
          <ItemCard
            key={item.id}
            title={item.name}
            type="folder"
            onPress={() =>
              openList({
                kind: 'projects',
                folderId: item.id,
              })
            }
            onEdit={() => editFolder(item)}
            onDelete={() => deleteFolder(item.id)}
          />
        ))}
      </ScrollView>
    );
  }

  if (screen.kind === 'projects') {
    const { location, items } = screen;

    return (
      <ScrollView contentContainerStyle={styles.container} onScrollBeginDrag={registerActivity}>
        <PageHeader
          title="Projetos"
          onBack={() => openList(foldersLocation)}
          onAdd={() => createProject(location)}
          addLabel="Criar projeto"
        />

        {items.length === 0 && (
          <StatePanel
            type="empty"
            title="Nenhum projeto"
            description="Adicione um projeto nesta pasta."
          />
        )}

        {items.map((item) => (
          <ItemCard
            key={item.id}
            title={item.name}
            type="project"
            onPress={() => readProject(item.id, location)}
            onEdit={() => editProject(item.id, location)}
            onDelete={() => deleteProject(item.id, location)}
          />
        ))}
      </ScrollView>
    );
  }

  const { location, items } = screen;

  return (
    <ScrollView contentContainerStyle={styles.container} onScrollBeginDrag={registerActivity}>
      <PageHeader
        title="Ideias"
        onBack={() =>
          openList({
            kind: 'projects',
            folderId: location.folderId,
          })
        }
        onAdd={() => createIdea(location)}
        addLabel="Criar ideia"
      />

      {items.length === 0 && (
        <StatePanel type="empty" title="Nenhuma ideia" description="Adicione sua primeira ideia." />
      )}

      {items.map((item) => (
        <ItemCard
          key={item.id}
          title={formatDate(item.created_at)}
          type="idea"
          onPress={() => readIdea(item.id, location)}
          onEdit={() => editIdea(item.id, location)}
          onDelete={() => deleteIdea(item.id, location)}
        />
      ))}
    </ScrollView>
  );
}

type PageHeaderProps = {
  title: string;
  onBack: () => void;
  onAdd?: () => void;
  addLabel?: string;
};

function PageHeader({ title, onBack, onAdd, addLabel }: PageHeaderProps) {
  return (
    <View style={styles.header}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Voltar"
        style={styles.action}
        onPress={onBack}
      >
        <ArrowLeft size={22} color={colors.text} />
      </Pressable>

      <Text accessibilityRole="header" style={styles.title}>
        {title}
      </Text>

      {onAdd && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={addLabel}
          style={styles.addButton}
          onPress={onAdd}
        >
          <Plus size={24} color={colors.background} />
        </Pressable>
      )}
    </View>
  );
}

type ItemCardProps = {
  title: string;
  type: FormType;
  onPress: () => void;
  onEdit: () => void;
  onDelete: () => void;
};

function ItemCard({ title, type, onPress, onEdit, onDelete }: ItemCardProps) {
  const Icon = type === 'folder' ? Folder : type === 'project' ? FolderOpen : FileText;

  return (
    <View style={styles.card}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Abrir ${title}`}
        onPress={onPress}
        style={styles.cardMain}
      >
        <Icon size={24} color={colors.accent} />

        <Text style={styles.cardTitle}>{title}</Text>

        <LockKeyhole size={16} color={colors.muted} />
      </Pressable>

      <View style={styles.cardActions}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Editar ${title}`}
          style={styles.action}
          onPress={onEdit}
        >
          <Pencil size={19} color={colors.accent} />
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Excluir ${title}`}
          style={styles.action}
          onPress={onDelete}
        >
          <Trash2 size={19} color={colors.danger} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    padding: theme.spacing.lg,
    gap: theme.spacing.md,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  title: {
    flex: 1,
    color: colors.text,
    fontFamily: theme.fonts.semibold,
    fontSize: theme.typography.title,
  },
  action: {
    minWidth: theme.touchTarget,
    minHeight: theme.touchTarget,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: theme.radius.md,
    backgroundColor: colors.background,
  },
  addButton: {
    width: theme.touchTarget,
    height: theme.touchTarget,
    backgroundColor: colors.accent,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: theme.radius.md,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: theme.radius.lg,
    padding: theme.spacing.sm,
    gap: theme.spacing.sm,
  },
  cardMain: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: theme.touchTarget,
    paddingHorizontal: theme.spacing.sm,
    gap: theme.spacing.md,
  },
  cardTitle: {
    flex: 1,
    color: colors.text,
    fontFamily: theme.fonts.semibold,
    fontSize: theme.typography.label,
  },
  cardActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: theme.spacing.sm,
  },
  lockIcon: {
    alignSelf: 'center',
    width: 88,
    height: 88,
    borderRadius: theme.radius.xl,
    backgroundColor: colors.surface,
    justifyContent: 'center',
    alignItems: 'center',
  },
  centerTitle: {
    fontFamily: theme.fonts.bold,
    fontSize: 24,
    color: colors.text,
    textAlign: 'center',
  },
  centerDescription: {
    color: colors.muted,
    fontFamily: theme.fonts.regular,
    lineHeight: 24,
    fontSize: 14,
    textAlign: 'center',
  },
  description: {
    color: colors.muted,
    fontFamily: theme.fonts.regular,
    lineHeight: 24,
    fontSize: 16,
  },
  dangerTitle: {
    color: colors.danger,
    fontFamily: theme.fonts.semibold,
    fontSize: 24,
  },
  date: {
    color: colors.muted,
    fontFamily: theme.fonts.regular,
    fontSize: 12,
  },
  content: {
    color: colors.text,
    backgroundColor: colors.surface,
    padding: theme.spacing.md,
    borderRadius: theme.radius.md,
    fontFamily: theme.fonts.regular,
    fontSize: 16,
    lineHeight: 26,
  },
});
