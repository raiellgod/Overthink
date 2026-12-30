import { useEffect, useRef, useState } from 'react';
import { AppState, Keyboard, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { PinInput } from '@/components/ui/pin-input';
import { colors } from '@/constants/colors';
import { theme } from '@/constants/theme';
import { enrollmentTransport } from '@/features/connect/connect-enrollment-access';
import {
  prepareEnrollment,
  readEnrollment,
  submitEnrollment,
  type EnrollmentForm,
  type EnrollmentStatus,
  type FailureCode,
  type ProfessionalStatus,
} from '@/features/connect/connect-enrollment-client';
import {
  Body,
  CardTitle,
  PreviewAction,
  PreviewCard,
  PreviewPage,
  SectionTitle,
  Status,
} from './connect-preview-ui';

const emptyForm = (): EnrollmentForm => ({
  category: 'psychologist',
  name: '',
  registration: '',
  uf: '',
  crp: '',
  rqe: '',
  adult: false,
  pin: '',
  confirmation: '',
});
const messages: Record<FailureCode, string> = {
  AUTH_REQUIRED: 'Sua sessão não está disponível. Volte e entre novamente.',
  ENROLLMENT_UNAVAILABLE: 'Cadastro DEV indisponível para esta conta.',
  ALREADY_SUBMITTED: 'Já existe uma solicitação. Consulte o status antes de continuar.',
  ADULT_DECLARATION_REQUIRED: 'Confirme a declaração de maioridade.',
  NOT_ELIGIBLE: 'Esta conta não está elegível para o cadastro.',
  INVALID_PROFILE: 'Confira nome, número do registro, UF e os campos da profissão.',
  INVALID_PIN_FORMAT: 'Preencha os dois PINs com seis dígitos.',
  PIN_CONFIRMATION_MISMATCH: 'Os PINs não coincidem.',
};
const labels: Record<ProfessionalStatus, string> = {
  not_submitted: 'Sem solicitação',
  pending: 'Aguardando verificação',
  verified: 'Registro verificado',
  rejected: 'Solicitação recusada',
  suspended: 'Cadastro suspenso',
  withdrawn: 'Cadastro retirado',
};
type ViewState =
  | { kind: 'check'; message?: string }
  | { kind: 'busy'; message: string }
  | { kind: 'status'; status: EnrollmentStatus; message?: string };

function Field({
  label,
  value,
  onChange,
  maxLength,
  numeric = false,
  upper = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  maxLength: number;
  numeric?: boolean;
  upper?: boolean;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        style={styles.input}
        value={value}
        onChangeText={onChange}
        maxLength={maxLength}
        keyboardType={numeric ? 'number-pad' : 'default'}
        autoCapitalize={upper ? 'characters' : 'none'}
        autoCorrect={false}
        autoComplete="off"
        importantForAutofill="no"
        placeholderTextColor={colors.muted}
      />
    </View>
  );
}

export function ConnectEnrollment({
  accessToken,
  onBack,
}: {
  accessToken: string;
  onBack: () => void;
}) {
  const [form, setForm] = useState(emptyForm);
  const [screen, setScreen] = useState<ViewState>({ kind: 'check' });
  const [message, setMessage] = useState('');
  const [pinKey, setPinKey] = useState(0);
  const generation = useRef(0);
  const busy = useRef(false);
  const active = useRef(false);

  useEffect(() => {
    active.current = AppState.currentState === 'active';
    function invalidate() {
      active.current = false;
      generation.current += 1;
      busy.current = false;
      setForm(emptyForm());
      setMessage('');
      setScreen({ kind: 'check', message: 'Consulte o status novamente para continuar.' });
    }
    const change = AppState.addEventListener('change', (value) => {
      if (value !== 'active') invalidate();
      else active.current = true;
    });
    const blur = AppState.addEventListener('blur', invalidate);
    const focus = AppState.addEventListener('focus', () => {
      active.current = AppState.currentState === 'active';
    });
    return () => {
      active.current = false;
      generation.current += 1;
      change.remove();
      blur.remove();
      focus.remove();
    };
  }, []);

  function canAct() {
    return active.current && AppState.currentState === 'active' && !busy.current;
  }
  function current(request: number) {
    return active.current && AppState.currentState === 'active' && generation.current === request;
  }
  function edit<K extends keyof EnrollmentForm>(key: K, value: EnrollmentForm[K]) {
    if (!canAct()) return;
    setMessage('');
    setForm((previous) => ({ ...previous, [key]: value }));
  }
  function selectCategory(category: EnrollmentForm['category']) {
    if (!canAct()) return;
    setMessage('');
    setForm((previous) => ({ ...previous, category, registration: '', crp: '', rqe: '', uf: '' }));
  }
  async function check() {
    if (!canAct()) return;
    busy.current = true;
    const request = ++generation.current;
    setForm(emptyForm());
    setMessage('');
    setScreen({ kind: 'busy', message: 'Consultando cadastro…' });
    const result = await readEnrollment(enrollmentTransport(accessToken));
    if (!current(request)) return;
    busy.current = false;
    if (result.kind === 'status') setScreen({ kind: 'status', status: result.status });
    else
      setScreen({
        kind: 'check',
        message:
          result.kind === 'denied'
            ? messages[result.code]
            : 'Não foi possível consultar o cadastro. Tente consultar novamente.',
      });
  }
  async function submit() {
    if (
      !canAct() ||
      screen.kind !== 'status' ||
      screen.status.professionalStatus !== 'not_submitted' ||
      screen.status.eligibility === 'ineligible' ||
      screen.status.pinConfigured
    )
      return;
    const prepared = prepareEnrollment(form);
    // Clear both PINs even for a local refusal. Never keep them after an attempt.
    setForm((previous) => ({ ...previous, pin: '', confirmation: '' }));
    setPinKey((value) => value + 1);
    if ('code' in prepared) {
      setMessage(messages[prepared.code]);
      return;
    }
    busy.current = true;
    const request = ++generation.current;
    Keyboard.dismiss();
    setMessage('');
    setForm(emptyForm());
    setScreen({ kind: 'busy', message: 'Enviando solicitação…' });
    const result = await submitEnrollment(enrollmentTransport(accessToken), prepared.args);
    if (!current(request)) return;
    busy.current = false;
    // Even success must be reconciled with a new server status, not a fabricated role.
    setScreen({
      kind: 'check',
      message:
        result.kind === 'submitted'
          ? 'Solicitação recebida. Consulte o status para acompanhar.'
          : result.kind === 'denied'
            ? messages[result.code]
            : 'Não foi possível confirmar o envio. Consulte o status antes de tentar novamente.',
    });
  }

  const showForm =
    screen.kind === 'status' &&
    screen.status.professionalStatus === 'not_submitted' &&
    screen.status.eligibility !== 'ineligible' &&
    !screen.status.pinConfigured;
  return (
    <PreviewPage
      title="Cadastro profissional"
      description="Teste restrito do Connect. Utilize somente dados fictícios."
      enrollment
    >
      <PreviewAction label="Voltar ao perfil" secondary onPress={onBack} />
      {screen.kind === 'busy' ? (
        <PreviewCard>
          <Body>{screen.message}</Body>
        </PreviewCard>
      ) : null}
      {screen.kind === 'check' ? (
        <PreviewCard>
          <CardTitle>Consultar solicitação</CardTitle>
          <Body>{screen.message ?? 'Verifique se esta conta de teste está autorizada.'}</Body>
          <PreviewAction label="Consultar cadastro" onPress={() => void check()} />
        </PreviewCard>
      ) : null}
      {screen.kind === 'status' && !showForm ? (
        <PreviewCard>
          <Status>
            {screen.status.eligibility === 'ineligible'
              ? 'Não elegível'
              : labels[screen.status.professionalStatus]}
          </Status>
          <Body>
            {screen.status.pinConfigured
              ? 'PIN profissional cadastrado.'
              : 'PIN profissional não cadastrado.'}
          </Body>
          <Body>
            Este teste não habilita o acesso profissional. A verificação e a sessão profissional
            serão implementadas separadamente.
          </Body>
          <PreviewAction label="Atualizar status" secondary onPress={() => void check()} />
        </PreviewCard>
      ) : null}
      {showForm ? (
        <>
          <SectionTitle>Dados profissionais</SectionTitle>
          <PreviewCard>
            <View style={styles.choices}>
              {(['psychologist', 'psychiatrist'] as const).map((category) => (
                <Pressable
                  key={category}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: form.category === category }}
                  onPress={() => selectCategory(category)}
                  style={[styles.choice, form.category === category && styles.selected]}
                >
                  <Text style={styles.label}>
                    {category === 'psychologist' ? 'Psicologia' : 'Psiquiatria'}
                  </Text>
                </Pressable>
              ))}
            </View>
            <Field
              label="Nome profissional fictício"
              value={form.name}
              onChange={(v) => edit('name', v)}
              maxLength={160}
            />
            <Field
              label={
                form.category === 'psychologist'
                  ? 'Número do CRP (sem separadores)'
                  : 'Número do CRM (sem separadores)'
              }
              value={form.registration}
              onChange={(v) => edit('registration', v)}
              maxLength={30}
              upper
            />
            <Field
              label="UF do registro (2 letras)"
              value={form.uf}
              onChange={(v) => edit('uf', v)}
              maxLength={2}
              upper
            />
            {form.category === 'psychologist' ? (
              <Field
                key="crp"
                label="Região do CRP (2 dígitos)"
                value={form.crp}
                onChange={(v) => edit('crp', v)}
                maxLength={2}
                numeric
              />
            ) : (
              <Field
                key="rqe"
                label="RQE (opcional para solicitação)"
                value={form.rqe}
                onChange={(v) => edit('rqe', v)}
                maxLength={20}
                numeric
              />
            )}
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: form.adult }}
              onPress={() => edit('adult', !form.adult)}
              style={styles.check}
            >
              <Text style={[styles.checkBox, form.adult && styles.selected]}>
                {form.adult ? '✓' : ''}
              </Text>
              <Text style={[styles.label, styles.flex]}>
                Declaro ter 18 anos ou mais (simulação DEV).
              </Text>
            </Pressable>
          </PreviewCard>
          <SectionTitle>PIN profissional</SectionTitle>
          <PreviewCard>
            <Body>
              Escolha um PIN fictício de seis dígitos, diferente do pessoal. A solicitação não
              libera acesso a pacientes.
            </Body>
            <PinInput
              key={'pin' + pinKey}
              label="Criar PIN profissional"
              value={form.pin}
              onChangeText={(v) => edit('pin', v)}
            />
            <PinInput
              key={'confirm' + pinKey}
              label="Confirmar PIN profissional"
              value={form.confirmation}
              onChangeText={(v) => edit('confirmation', v)}
            />
          </PreviewCard>
          {message ? (
            <Text accessibilityLiveRegion="polite" style={styles.error}>
              {message}
            </Text>
          ) : null}
          <PreviewAction label="Enviar solicitação de teste" onPress={() => void submit()} />
          <PreviewAction label="Cancelar cadastro" secondary onPress={onBack} />
        </>
      ) : null}
    </PreviewPage>
  );
}

const styles = StyleSheet.create({
  field: { gap: 6 },
  label: { fontFamily: theme.fonts.medium, fontSize: 14, color: colors.text },
  input: {
    minHeight: 50,
    borderWidth: 1,
    borderColor: colors.muted,
    backgroundColor: colors.background,
    borderRadius: theme.radius.md,
    paddingHorizontal: 12,
    color: colors.text,
    fontFamily: theme.fonts.regular,
    fontSize: 16,
  },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choice: {
    flexGrow: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.muted,
    borderRadius: theme.radius.md,
    padding: 10,
  },
  selected: { borderColor: colors.accent, backgroundColor: '#393249' },
  check: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 },
  checkBox: {
    width: 26,
    height: 26,
    borderWidth: 1,
    borderColor: colors.muted,
    color: colors.accent,
    textAlign: 'center',
    borderRadius: 6,
    fontSize: 18,
  },
  flex: { flex: 1 },
  error: { color: colors.danger, fontFamily: theme.fonts.medium, fontSize: 14 },
});
