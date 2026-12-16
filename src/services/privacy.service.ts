import { supabase } from '@/lib/supabase';

const messages: Record<string, string> = {
  INVALID_PIN: 'PIN incorreto.',
  PIN_BLOCKED: 'Muitas tentativas ou bloqueio temporário. Aguarde antes de tentar novamente.',
  PIN_NOT_CONFIGURED: 'Configure seu PIN padrão.',
  INVALID_PIN_FORMAT: 'O PIN deve conter seis dígitos.',
  PIN_ALREADY_CONFIGURED: 'O PIN padrão já está configurado.',
  INVALID_RECOVERY_CODE: 'Chave de recuperação inválida.',
  RECOVERY_NOT_CONFIGURED: 'Nenhuma chave de recuperação configurada.',
};

export class PrivacyError extends Error {}

async function call(
  name: string,
  args: Record<string, unknown> = {},
): Promise<Record<string, unknown>> {
  const { data, error } = await supabase.rpc(name, args);

  if (error || !data || typeof data !== 'object' || Array.isArray(data)) {
    throw new PrivacyError('Não foi possível concluir a operação.');
  }

  return data as Record<string, unknown>;
}

async function execute(name: string, args: Record<string, unknown>) {
  const result = await call(name, args);

  if (result.ok !== true) {
    const code = String(result.code ?? '');

    throw new PrivacyError(messages[code] ?? 'Operação não autorizada.');
  }

  return result;
}

function extractRecoveryCode(result: Record<string, unknown>): string {
  const code = result.recovery_code;

  if (typeof code !== 'string' || !/^[0-9a-f]{32}$/.test(code)) {
    throw new PrivacyError('Chave de recuperação indisponível.');
  }

  return code;
}

export const privacyService = {
  async getStatus() {
    const result = await call('get_privacy_status');

    if (typeof result.configured !== 'boolean') {
      throw new PrivacyError('Não foi possível consultar a configuração.');
    }

    return result.configured;
  },

  async setupPin(pin: string) {
    const result = await execute('setup_default_pin', {
      p_pin: pin,
    });

    return extractRecoveryCode(result);
  },

  async verifyPin(pin: string) {
    await execute('verify_default_pin', {
      p_pin: pin,
    });
  },

  async changePin(currentPin: string, newPin: string) {
    await execute('change_default_pin', {
      p_current_pin: currentPin,
      p_new_pin: newPin,
    });
  },

  async recoverPin(recoveryCode: string, newPin: string) {
    const result = await execute('recover_default_pin', {
      p_recovery_code: recoveryCode,
      p_new_pin: newPin,
    });

    return extractRecoveryCode(result);
  },

  async rotateRecoveryCode(currentPin: string) {
    const result = await execute('rotate_pin_recovery_code', {
      p_current_pin: currentPin,
    });

    return extractRecoveryCode(result);
  },
};
