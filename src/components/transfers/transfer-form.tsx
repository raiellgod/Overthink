import { useEffect, useRef, useState } from 'react';

import { AppState, Keyboard, StyleSheet, Text } from 'react-native';

import { AuthButton, AuthMessage, AuthScreen } from '@/components/auth/auth-ui';

import { PinFields } from '@/components/thoughts/thought-form';

import { PinPrompt, StatePanel } from '@/components/ui/protected-ui';

import { colors } from '@/constants/colors';
import { theme } from '@/constants/theme';

import { PrivacyError } from '@/services/privacy.service';

import { projectService, type Folder, type ProjectSummary } from '@/services/project.service';

type TransferStep = 'unlock' | 'folders' | 'projects' | 'confirm' | 'source-pin';

type ThoughtTransferProps = {
  thoughtId: string;
  onSuccess: () => void;
  onCancel: () => void;
};

export function ThoughtTransferForm({ thoughtId, onSuccess, onCancel }: ThoughtTransferProps) {
  const [step, setStep] = useState<TransferStep>('unlock');

  const [folders, setFolders] = useState<Folder[]>([]);
  const [projects, setProjects] = useState<ProjectSummary[]>([]);

  const [destination, setDestination] = useState<ProjectSummary | null>(null);

  const [move, setMove] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const defaultPin = useRef<string | null>(null);
  const active = useRef(false);
  const running = useRef(false);
  const generation = useRef(0);

  useEffect(() => {
    active.current = true;

    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') {
        active.current = false;
        generation.current += 1;
        defaultPin.current = null;
        running.current = false;

        setFolders([]);
        setProjects([]);
        setDestination(null);
        setStep('unlock');
        setBusy(false);
        setError('');

        Keyboard.dismiss();
      } else {
        active.current = true;
      }
    });

    return () => {
      subscription.remove();

      active.current = false;
      generation.current += 1;
      defaultPin.current = null;
      running.current = false;
    };
  }, []);

  function cancel() {
    defaultPin.current = null;
    generation.current += 1;
    running.current = false;

    Keyboard.dismiss();

    onCancel();
  }

  async function openFolder(folderId: string) {
    const pin = defaultPin.current;

    if (!pin || !active.current || running.current || AppState.currentState !== 'active') {
      return;
    }

    const request = ++generation.current;

    const isCurrent = () =>
      active.current && generation.current === request && AppState.currentState === 'active';

    running.current = true;
    setBusy(true);
    setError('');

    try {
      const result = await projectService.listProjects(folderId, pin);

      if (!isCurrent()) return;

      setProjects(result);
      setStep('projects');
    } catch (err) {
      if (!isCurrent()) return;

      setError(
        err instanceof PrivacyError ? err.message : 'Não foi possível carregar os projetos.',
      );
    } finally {
      if (isCurrent()) {
        running.current = false;
        setBusy(false);
      }
    }
  }

  if (step === 'unlock') {
    return (
      <PinPrompt
        key="destination-pin"
        title="Desbloquear destino"
        description="Informe o PIN padrão para escolher um projeto."
        onVerify={async (pin) => ({
          pin,
          folders: await projectService.listFolders(pin),
        })}
        onSuccess={(result) => {
          if (!active.current || AppState.currentState !== 'active') {
            return;
          }

          defaultPin.current = result.pin;

          setFolders(result.folders);
          setStep('folders');
        }}
        onCancel={cancel}
      />
    );
  }

  if (step === 'source-pin' && destination) {
    return (
      <PinPrompt
        key="source-pin"
        title={move ? 'Autorizar movimentação' : 'Autorizar cópia'}
        description="Informe o PIN correspondente ao pensamento original."
        onVerify={async (thoughtPin) => {
          const pin = defaultPin.current;

          if (!pin || !active.current) {
            throw new PrivacyError('Autorização expirada. Cancele e tente novamente.');
          }

          await projectService.transferThoughtToProject(
            thoughtId,
            destination.id,
            thoughtPin,
            pin,
            move,
          );
        }}
        onSuccess={() => {
          defaultPin.current = null;

          if (active.current && AppState.currentState === 'active') {
            onSuccess();
          }
        }}
        onCancel={cancel}
      />
    );
  }

  if (busy) {
    return (
      <AuthScreen>
        <StatePanel type="loading" title="Carregando projetos" />
      </AuthScreen>
    );
  }

  if (step === 'folders') {
    return (
      <AuthScreen>
        <Text style={styles.title}>Escolher pasta</Text>

        {folders.length === 0 && (
          <Text style={styles.description}>Crie uma pasta e um projeto antes de transferir.</Text>
        )}

        {folders.map((folder) => (
          <AuthButton
            key={folder.id}
            label={folder.name}
            secondary
            onPress={() => void openFolder(folder.id)}
          />
        ))}

        <AuthMessage message={error} error />

        <AuthButton label="Cancelar" secondary onPress={cancel} />
      </AuthScreen>
    );
  }

  if (step === 'projects') {
    return (
      <AuthScreen>
        <Text style={styles.title}>Escolher projeto</Text>

        {projects.length === 0 && (
          <Text style={styles.description}>Nenhum projeto disponível nesta pasta.</Text>
        )}

        {projects.map((project) => (
          <AuthButton
            key={project.id}
            label={project.name}
            secondary
            onPress={() => {
              setDestination(project);
              setStep('confirm');
            }}
          />
        ))}

        <AuthButton
          label="Voltar às pastas"
          secondary
          onPress={() => {
            setProjects([]);
            setStep('folders');
          }}
        />

        <AuthButton label="Cancelar" secondary onPress={cancel} />
      </AuthScreen>
    );
  }

  return (
    <AuthScreen>
      <Text style={styles.title}>Transferir pensamento</Text>

      <Text style={styles.description}>Destino: {destination?.name}</Text>

      <Text style={styles.warning}>
        A nova ideia utilizará a proteção padrão de Projetos. O PIN individual do pensamento não
        será transferido.
      </Text>

      <Text style={styles.description}>
        Copiar mantém o pensamento original. Mover remove o original após a gravação bem-sucedida.
      </Text>

      <AuthButton
        label="Confirmar cópia"
        disabled={!destination}
        onPress={() => {
          setMove(false);
          setStep('source-pin');
        }}
      />

      <AuthButton
        label="Confirmar movimentação"
        secondary
        disabled={!destination}
        onPress={() => {
          setMove(true);
          setStep('source-pin');
        }}
      />

      <AuthButton label="Cancelar" secondary onPress={cancel} />
    </AuthScreen>
  );
}

type IdeaTransferProps = {
  onConfirm: (move: boolean, individualPin: string | null) => void;
  onCancel: () => void;
};

export function IdeaTransferForm({ onConfirm, onCancel }: IdeaTransferProps) {
  const [individual, setIndividual] = useState(false);
  const [pin, setPin] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState('');

  function submit(move: boolean) {
    if (individual && (!/^\d{6}$/.test(pin) || pin !== confirmation)) {
      setError('Informe seis dígitos e confirme o PIN corretamente.');

      return;
    }

    Keyboard.dismiss();

    onConfirm(move, individual ? pin : null);

    setPin('');
    setConfirmation('');
    setError('');
  }

  return (
    <AuthScreen>
      <Text style={styles.title}>Transferir para Pensamentos</Text>

      <Text style={styles.description}>Escolha a proteção do novo pensamento.</Text>

      <Text style={styles.warning}>Proteção: {individual ? 'PIN individual' : 'PIN padrão'}</Text>

      <AuthButton
        label={individual ? 'Utilizar PIN padrão' : 'Configurar PIN individual'}
        secondary
        onPress={() => {
          setIndividual(!individual);
          setPin('');
          setConfirmation('');
          setError('');
        }}
      />

      {individual && (
        <>
          <Text style={styles.warning}>O PIN individual não poderá ser recuperado.</Text>

          <PinFields
            pin={pin}
            confirmation={confirmation}
            onPinChange={setPin}
            onConfirmationChange={setConfirmation}
          />
        </>
      )}

      <Text style={styles.description}>
        Copiar preserva a ideia original. Mover exclui a ideia após criar o pensamento.
      </Text>

      <AuthMessage message={error} error />

      <AuthButton label="Confirmar cópia" onPress={() => submit(false)} />

      <AuthButton label="Confirmar movimentação" secondary onPress={() => submit(true)} />

      <AuthButton
        label="Cancelar"
        secondary
        onPress={() => {
          setPin('');
          setConfirmation('');
          onCancel();
        }}
      />
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  title: {
    color: colors.text,
    fontFamily: theme.fonts.bold,
    fontSize: theme.typography.title,
  },
  description: {
    color: colors.muted,
    fontFamily: theme.fonts.regular,
    fontSize: 15,
    lineHeight: 24,
  },
  warning: {
    color: colors.accent,
    fontFamily: theme.fonts.medium,
    fontSize: 14,
    lineHeight: 22,
  },
});
