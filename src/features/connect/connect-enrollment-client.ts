// No persistent state. The server, not this parser, authorizes enrollment.
export type ProfessionalCategory = 'psychologist' | 'psychiatrist';
export type EnrollmentForm = {
  category: ProfessionalCategory;
  name: string;
  registration: string;
  uf: string;
  crp: string;
  rqe: string;
  adult: boolean;
  pin: string;
  confirmation: string;
};

const eligibilityStates = [
  'unconfirmed',
  'declared_adult',
  'verified_adult',
  'ineligible',
] as const;
const professionalStates = [
  'not_submitted',
  'pending',
  'verified',
  'rejected',
  'suspended',
  'withdrawn',
] as const;
export type Eligibility = (typeof eligibilityStates)[number];
export type ProfessionalStatus = (typeof professionalStates)[number];
export type EnrollmentStatus = {
  eligibility: Eligibility;
  professionalStatus: ProfessionalStatus;
  pinConfigured: boolean;
};

const failureCodes = [
  'AUTH_REQUIRED',
  'ENROLLMENT_UNAVAILABLE',
  'ALREADY_SUBMITTED',
  'ADULT_DECLARATION_REQUIRED',
  'NOT_ELIGIBLE',
  'INVALID_PROFILE',
  'INVALID_PIN_FORMAT',
  'PIN_CONFIRMATION_MISMATCH',
] as const;
export type FailureCode = (typeof failureCodes)[number];
type Failure = { kind: 'denied'; code: FailureCode } | { kind: 'uncertain' };
export type StatusResult = { kind: 'status'; status: EnrollmentStatus } | Failure;
export type SubmitResult = { kind: 'submitted' } | Failure;

function record(data: unknown): Record<string, unknown> | null {
  return data !== null && typeof data === 'object' && !Array.isArray(data)
    ? (data as Record<string, unknown>)
    : null;
}
function exact(data: Record<string, unknown>, keys: readonly string[]): boolean {
  return Object.keys(data).length === keys.length && keys.every((key) => Object.hasOwn(data, key));
}
function member<T extends string>(values: readonly T[], value: unknown): value is T {
  return typeof value === 'string' && values.some((item) => item === value);
}
function denied(data: Record<string, unknown> | null, codes: readonly FailureCode[]): Failure {
  return data && exact(data, ['ok', 'code']) && data.ok === false && member(codes, data.code)
    ? { kind: 'denied', code: data.code }
    : { kind: 'uncertain' };
}

export function parseEnrollmentStatus(data: unknown): StatusResult {
  const value = record(data);
  if (
    value &&
    exact(value, ['ok', 'code', 'eligibility', 'professional_status', 'pin_configured']) &&
    value.ok === true &&
    value.code === 'ENROLLMENT_STATUS' &&
    member(eligibilityStates, value.eligibility) &&
    member(professionalStates, value.professional_status) &&
    typeof value.pin_configured === 'boolean' &&
    (value.professional_status !== 'not_submitted' || !value.pin_configured)
  ) {
    return {
      kind: 'status',
      status: {
        eligibility: value.eligibility,
        professionalStatus: value.professional_status,
        pinConfigured: value.pin_configured,
      },
    };
  }
  return denied(value, ['AUTH_REQUIRED', 'ENROLLMENT_UNAVAILABLE']);
}
export function parseEnrollmentSubmission(data: unknown): SubmitResult {
  const value = record(data);
  return value &&
    exact(value, ['ok', 'code']) &&
    value.ok === true &&
    value.code === 'PENDING_REVIEW'
    ? { kind: 'submitted' }
    : denied(value, failureCodes);
}

export const states = [
  'AC',
  'AL',
  'AP',
  'AM',
  'BA',
  'CE',
  'DF',
  'ES',
  'GO',
  'MA',
  'MT',
  'MS',
  'MG',
  'PA',
  'PB',
  'PR',
  'PE',
  'PI',
  'RJ',
  'RN',
  'RS',
  'RO',
  'RR',
  'SC',
  'SP',
  'SE',
  'TO',
] as const;
export type EnrollmentArgs = {
  p_category: ProfessionalCategory;
  p_professional_name: string;
  p_registration_number: string;
  p_registration_uf: string;
  p_crp_region: string | null;
  p_rqe: string | null;
  p_adult_attested: true;
  p_pin: string;
  p_pin_confirmation: string;
};
export function prepareEnrollment(
  form: EnrollmentForm,
): { args: EnrollmentArgs } | { code: FailureCode } {
  const name = form.name.trim();
  const registration = form.registration.trim().toUpperCase();
  const uf = form.uf.trim().toUpperCase();
  const crp = form.crp.trim(),
    rqe = form.rqe.trim();
  if (!form.adult) return { code: 'ADULT_DECLARATION_REQUIRED' };
  if (
    !member(['psychologist', 'psychiatrist'], form.category) ||
    !name ||
    name.length > 160 ||
    Array.from(name).some((character) => {
      const code = character.charCodeAt(0);
      return code < 32 || (code >= 127 && code <= 159);
    }) ||
    !/^[A-Z0-9]{1,30}$/.test(registration) ||
    !member(states, uf) ||
    (form.category === 'psychologist' && !/^[0-9]{2}$/.test(crp)) ||
    (form.category === 'psychiatrist' && rqe !== '' && !/^[0-9]{1,20}$/.test(rqe))
  ) {
    return { code: 'INVALID_PROFILE' };
  }
  if (
    form.pin.length !== 6 ||
    form.confirmation.length !== 6 ||
    !/^[0-9]{6}$/.test(form.pin) ||
    !/^[0-9]{6}$/.test(form.confirmation)
  )
    return { code: 'INVALID_PIN_FORMAT' };
  if (form.pin !== form.confirmation) return { code: 'PIN_CONFIRMATION_MISMATCH' };
  return {
    args: {
      p_category: form.category,
      p_professional_name: name,
      p_registration_number: registration,
      p_registration_uf: uf,
      p_crp_region: form.category === 'psychologist' ? crp : null,
      p_rqe: form.category === 'psychiatrist' && rqe ? rqe : null,
      p_adult_attested: true,
      p_pin: form.pin,
      p_pin_confirmation: form.confirmation,
    },
  };
}

export type EnrollmentTransport = (
  name: 'connect_enrollment_status' | 'connect_submit_professional',
  args: EnrollmentArgs | undefined,
) => PromiseLike<{ data: unknown; error: unknown }>;
export async function readEnrollment(transport: EnrollmentTransport): Promise<StatusResult> {
  try {
    const { data, error } = await transport('connect_enrollment_status', undefined);
    return error ? { kind: 'uncertain' } : parseEnrollmentStatus(data);
  } catch {
    return { kind: 'uncertain' };
  }
}
export async function submitEnrollment(
  transport: EnrollmentTransport,
  args: EnrollmentArgs,
): Promise<SubmitResult> {
  try {
    const { data, error } = await transport('connect_submit_professional', args);
    return error ? { kind: 'uncertain' } : parseEnrollmentSubmission(data);
  } catch {
    return { kind: 'uncertain' };
  }
}
