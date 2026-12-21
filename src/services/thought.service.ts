import { supabase } from '@/lib/supabase';
import { PrivacyError } from '@/services/privacy.service';

export type ThoughtSummary = {
  id: string;
  created_at: string;
  has_individual_pin: boolean;
};

export type Thought = ThoughtSummary & {
  content: string;
  updated_at: string;
};

const messages: Record<string, string> = {
  AUTH_REQUIRED: 'Entre novamente na sua conta.',
  INVALID_PIN: 'PIN incorreto.',
  INVALID_PIN_FORMAT: 'Informe um PIN de seis dígitos.',
  PIN_BLOCKED: 'Bloqueio temporário. Aguarde antes de tentar novamente.',
  PIN_NOT_CONFIGURED: 'Configure seu PIN padrão.',
  THOUGHT_NOT_FOUND: 'Pensamento indisponível.',
  VERSION_CONFLICT: 'O registro mudou. Abra a edição novamente para comparar o rascunho.',
  INVALID_VERSION: 'Versão indisponível. Abra a edição novamente.',
  EMPTY_CONTENT: 'Escreva algo antes de salvar.',
};

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseSummary(value: unknown): ThoughtSummary {
  if (
    !isObject(value) ||
    typeof value.id !== 'string' ||
    typeof value.created_at !== 'string' ||
    !Number.isFinite(Date.parse(value.created_at)) ||
    typeof value.has_individual_pin !== 'boolean'
  ) {
    throw new PrivacyError('Resposta inválida do servidor.');
  }

  return {
    id: value.id,
    created_at: value.created_at,
    has_individual_pin: value.has_individual_pin,
  };
}

async function execute(name: string, args: Record<string, unknown> = {}) {
  const { data, error } = await supabase.rpc(name, args);

  if (error || !isObject(data)) {
    throw new PrivacyError('Não foi possível concluir a operação.');
  }

  if (data.ok !== true) {
    throw new PrivacyError(messages[String(data.code)] ?? 'Operação não autorizada.');
  }

  return data;
}

export const thoughtService = {
  async list(): Promise<ThoughtSummary[]> {
    const result = await execute('list_thoughts');

    if (!Array.isArray(result.items)) {
      throw new PrivacyError('Listagem indisponível.');
    }

    return result.items.map(parseSummary);
  },

  async create(content: string, individualPin: string | null = null) {
    await execute('create_thought', {
      p_content: content,
      p_individual_pin: individualPin,
    });
  },

  async read(id: string, pin: string): Promise<Thought> {
    const result = await execute('read_thought', {
      p_thought_id: id,
      p_pin: pin,
    });

    const item = result.item;
    const summary = parseSummary(item);

    if (
      !isObject(item) ||
      typeof item.content !== 'string' ||
      typeof item.updated_at !== 'string' ||
      summary.id !== id
    ) {
      throw new PrivacyError('Pensamento indisponível.');
    }

    return {
      ...summary,
      content: item.content,
      updated_at: item.updated_at,
    };
  },

  async update(id: string, pin: string, content: string, expectedUpdatedAt: string) {
    await execute('update_thought_checked', {
      p_expected_updated_at: expectedUpdatedAt,
      p_thought_id: id,
      p_pin: pin,
      p_content: content,
    });
  },

  async remove(id: string, pin: string) {
    await execute('delete_thought', {
      p_thought_id: id,
      p_pin: pin,
    });
  },

  async changePin(id: string, currentPin: string, newPin: string | null) {
    await execute('change_thought_pin', {
      p_thought_id: id,
      p_current_pin: currentPin,
      p_new_pin: newPin,
    });
  },
};
