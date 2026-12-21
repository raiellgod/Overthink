import { supabase } from '@/lib/supabase';
import { PrivacyError } from '@/services/privacy.service';

export type Folder = {
  id: string;
  name: string;
  created_at: string;
  updated_at: string;
};

export type ProjectSummary = Folder & {
  folder_id: string;
};

export type Project = ProjectSummary & {
  description: string;
};

export type IdeaSummary = {
  id: string;
  project_id: string;
  created_at: string;
  updated_at: string;
};

export type Idea = IdeaSummary & {
  content: string;
};

const messages: Record<string, string> = {
  AUTH_REQUIRED: 'Entre novamente na sua conta.',
  INVALID_PIN: 'PIN incorreto.',
  INVALID_PIN_FORMAT: 'Informe um PIN de seis dígitos.',
  PIN_BLOCKED: 'Bloqueio temporário. Aguarde antes de tentar novamente.',
  PIN_NOT_CONFIGURED: 'Configure seu PIN padrão.',
  FOLDER_NOT_FOUND: 'Pasta indisponível.',
  PROJECT_NOT_FOUND: 'Projeto indisponível.',
  IDEA_NOT_FOUND: 'Ideia indisponível.',
  THOUGHT_NOT_FOUND: 'Pensamento indisponível.',
  EMPTY_NAME: 'Informe um nome.',
  VERSION_CONFLICT: 'O registro mudou. Abra a edição novamente para comparar o rascunho.',
  INVALID_VERSION: 'Versão indisponível. Abra a edição novamente.',
  EMPTY_CONTENT: 'Escreva algo antes de salvar.',
};

function object(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new PrivacyError('Resposta inválida do servidor.');
  }

  return value as Record<string, unknown>;
}

function string(value: unknown): string {
  if (typeof value !== 'string') {
    throw new PrivacyError('Resposta inválida do servidor.');
  }

  return value;
}

function date(value: unknown): string {
  const result = string(value);

  if (!Number.isFinite(Date.parse(result))) {
    throw new PrivacyError('Data inválida recebida do servidor.');
  }

  return result;
}

function parseFolder(value: unknown): Folder {
  const item = object(value);

  return {
    id: string(item.id),
    name: string(item.name),
    created_at: date(item.created_at),
    updated_at: date(item.updated_at),
  };
}

function parseProjectSummary(value: unknown): ProjectSummary {
  const item = object(value);

  return {
    ...parseFolder(item),
    folder_id: string(item.folder_id),
  };
}

function parseProject(value: unknown): Project {
  const item = object(value);

  return {
    ...parseProjectSummary(item),
    description: string(item.description),
  };
}

function parseIdeaSummary(value: unknown): IdeaSummary {
  const item = object(value);

  return {
    id: string(item.id),
    project_id: string(item.project_id),
    created_at: date(item.created_at),
    updated_at: date(item.updated_at),
  };
}

function parseIdea(value: unknown): Idea {
  const item = object(value);

  return {
    ...parseIdeaSummary(item),
    content: string(item.content),
  };
}

async function execute(name: string, args: Record<string, unknown>) {
  const { data, error } = await supabase.rpc(name, args);

  if (error) {
    throw new PrivacyError('Não foi possível concluir a operação.');
  }

  const result = object(data);

  if (result.ok !== true) {
    throw new PrivacyError(messages[String(result.code)] ?? 'Operação não autorizada.');
  }

  return result;
}

function parseList<T>(value: unknown, parser: (item: unknown) => T): T[] {
  if (!Array.isArray(value)) {
    throw new PrivacyError('Listagem indisponível.');
  }

  return value.map(parser);
}

export const projectService = {
  // Pastas

  async listFolders(pin: string): Promise<Folder[]> {
    const result = await execute('list_folders', {
      p_pin: pin,
    });

    return parseList(result.items, parseFolder);
  },

  async createFolder(name: string, pin: string) {
    await execute('create_folder', {
      p_name: name,
      p_pin: pin,
    });
  },

  async updateFolder(id: string, name: string, pin: string, expectedUpdatedAt: string) {
    await execute('update_folder_checked', {
      p_expected_updated_at: expectedUpdatedAt,
      p_folder_id: id,
      p_name: name,
      p_pin: pin,
    });
  },

  async deleteFolder(id: string, pin: string) {
    await execute('delete_folder', {
      p_folder_id: id,
      p_pin: pin,
    });
  },

  // Projetos

  async listProjects(folderId: string, pin: string): Promise<ProjectSummary[]> {
    const result = await execute('list_projects', {
      p_folder_id: folderId,
      p_pin: pin,
    });

    const items = parseList(result.items, parseProjectSummary);

    if (items.some((item) => item.folder_id !== folderId)) {
      throw new PrivacyError('Listagem inválida.');
    }

    return items;
  },

  async createProject(folderId: string, name: string, description: string, pin: string) {
    await execute('create_project', {
      p_folder_id: folderId,
      p_name: name,
      p_description: description,
      p_pin: pin,
    });
  },

  async readProject(id: string, pin: string): Promise<Project> {
    const result = await execute('read_project', {
      p_project_id: id,
      p_pin: pin,
    });

    const item = parseProject(result.item);

    if (item.id !== id) {
      throw new PrivacyError('Projeto indisponível.');
    }

    return item;
  },

  async updateProject(
    id: string,
    name: string,
    description: string,
    pin: string,
    expectedUpdatedAt: string,
  ) {
    await execute('update_project_checked', {
      p_expected_updated_at: expectedUpdatedAt,
      p_project_id: id,
      p_name: name,
      p_description: description,
      p_pin: pin,
    });
  },

  async deleteProject(id: string, pin: string) {
    await execute('delete_project', {
      p_project_id: id,
      p_pin: pin,
    });
  },

  // Ideias

  async listIdeas(projectId: string, pin: string): Promise<IdeaSummary[]> {
    const result = await execute('list_ideas', {
      p_project_id: projectId,
      p_pin: pin,
    });

    const items = parseList(result.items, parseIdeaSummary);

    if (items.some((item) => item.project_id !== projectId)) {
      throw new PrivacyError('Listagem inválida.');
    }

    return items;
  },

  async createIdea(projectId: string, content: string, pin: string) {
    await execute('create_idea', {
      p_project_id: projectId,
      p_content: content,
      p_pin: pin,
    });
  },

  async readIdea(id: string, pin: string): Promise<Idea> {
    const result = await execute('read_idea', {
      p_idea_id: id,
      p_pin: pin,
    });

    const item = parseIdea(result.item);

    if (item.id !== id) {
      throw new PrivacyError('Ideia indisponível.');
    }

    return item;
  },

  async updateIdea(id: string, content: string, pin: string, expectedUpdatedAt: string) {
    await execute('update_idea_checked', {
      p_expected_updated_at: expectedUpdatedAt,
      p_idea_id: id,
      p_content: content,
      p_pin: pin,
    });
  },

  async deleteIdea(id: string, pin: string) {
    await execute('delete_idea', {
      p_idea_id: id,
      p_pin: pin,
    });
  },

  // Transferências

  async transferThoughtToProject(
    thoughtId: string,
    projectId: string,
    thoughtPin: string,
    defaultPin: string,
    move: boolean,
  ) {
    await execute('transfer_thought_to_project', {
      p_thought_id: thoughtId,
      p_project_id: projectId,
      p_thought_pin: thoughtPin,
      p_default_pin: defaultPin,
      p_move: move,
    });
  },

  async transferIdeaToThought(
    ideaId: string,
    defaultPin: string,
    individualPin: string | null,
    move: boolean,
  ) {
    await execute('transfer_idea_to_thought', {
      p_idea_id: ideaId,
      p_default_pin: defaultPin,
      p_individual_pin: individualPin,
      p_move: move,
    });
  },
};
