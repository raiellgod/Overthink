import { router } from 'expo-router';
import { useState } from 'react';
import {
  Body,
  CardTitle,
  PreviewAction,
  PreviewCard,
  PreviewPage,
  PreviewTabs,
  SectionTitle,
  Status,
} from '@/components/connect/connect-preview-ui';
import { ConnectEnrollment } from '@/components/connect/connect-enrollment';
import { connectEnrollmentEnabled } from '@/features/connect/connect-enrollment-access';
import { useAuth } from '@/providers/auth-provider';
import { useConnectPreviewAccess } from '@/features/connect/connect-preview-access';

type ProfessionalSection = 'home' | 'patients' | 'threads' | 'agenda' | 'profile';
const professionalTabs: readonly { value: ProfessionalSection; label: string }[] = [
  { value: 'home', label: 'Início' },
  { value: 'patients', label: 'Pacientes' },
  { value: 'threads', label: 'Discussões' },
  { value: 'agenda', label: 'Agenda' },
  { value: 'profile', label: 'Perfil' },
];

const professionalExamples = {
  home: {
    title: 'Acompanhamento profissional',
    detail: 'Nesta área serão exibidos apenas vínculos ativos, discussões autorizadas e sessões.',
  },
  patients: {
    title: 'Paciente de exemplo',
    detail: 'O vínculo, por si só, não concede acesso aos pensamentos do paciente.',
  },
  threads: {
    title: 'Pensamento compartilhado de exemplo',
    detail: 'Os comentários terão histórico de alterações e ficarão vinculados ao pensamento.',
  },
  agenda: {
    title: 'Proposta de sessão de exemplo',
    detail: '06/01/2027 · 14:00 · Aguardando confirmação do paciente.',
  },
  profile: {
    title: 'Perfil profissional de exemplo',
    detail: 'O registro e a identidade deverão ser verificados antes de habilitar o perfil.',
  },
} as const;

function ProfileContent({ accessToken }: { accessToken: string }) {
  const [enrollment, setEnrollment] = useState(false);
  const [professionalPreview, setProfessionalPreview] = useState(false);
  const [section, setSection] = useState<ProfessionalSection>('home');
  const [showExamples, setShowExamples] = useState(true);

  if (enrollment && connectEnrollmentEnabled) {
    return <ConnectEnrollment accessToken={accessToken} onBack={() => setEnrollment(false)} />;
  }

  if (professionalPreview) {
    const example = professionalExamples[section];
    return (
      <PreviewPage
        title="Prévia profissional"
        description="Demonstração visual. Seu perfil e suas permissões reais não foram alterados."
      >
        <PreviewTabs options={professionalTabs} value={section} onChange={setSection} />
        <PreviewCard>
          <Status>Ambiente ilustrativo</Status>
          <CardTitle>{showExamples ? example.title : 'Nenhum registro no exemplo'}</CardTitle>
          <Body>{showExamples ? example.detail : 'Estado vazio da futura área profissional.'}</Body>
          {showExamples && section === 'agenda' && (
            <PreviewAction label="Propor sessão (em breve)" />
          )}
        </PreviewCard>
        <PreviewAction
          label={showExamples ? 'Ver estado vazio' : 'Ver exemplos'}
          secondary
          onPress={() => setShowExamples((value) => !value)}
        />
        <PreviewAction
          label="Voltar à prévia pessoal"
          onPress={() => {
            setProfessionalPreview(false);
            setSection('home');
            setShowExamples(true);
          }}
        />
      </PreviewPage>
    );
  }

  return (
    <PreviewPage title="Perfil" description="Gerencie sua conta e conheça as duas experiências.">
      <SectionTitle>Conta</SectionTitle>
      <PreviewCard>
        <Status>Perfil pessoal</Status>
        <CardTitle>Meu espaço privado</CardTitle>
        <Body>As configurações atuais de PIN e segurança continuam disponíveis.</Body>
        <PreviewAction
          label="Conta e segurança"
          onPress={() => router.replace('/home')}
          secondary
        />
      </PreviewCard>
      <SectionTitle>Perfil profissional</SectionTitle>
      <PreviewCard>
        <CardTitle>Psicologia e Psiquiatria</CardTitle>
        <Body>O cadastro profissional exigirá verificação manual e PIN independente.</Body>
        <PreviewAction
          label="Visualizar prévia profissional"
          onPress={() => setProfessionalPreview(true)}
        />
        <PreviewAction
          label={
            connectEnrollmentEnabled
              ? 'Solicitar perfil profissional (DEV)'
              : 'Solicitar perfil profissional (em breve)'
          }
          onPress={connectEnrollmentEnabled ? () => setEnrollment(true) : undefined}
          secondary
        />
      </PreviewCard>
    </PreviewPage>
  );
}

export default function ProfilePreviewRoute() {
  const permitted = useConnectPreviewAccess();
  const { session, user, loading, error, recoveryPending } = useAuth();
  if (!permitted || !session || !user || loading || error || recoveryPending) return null;
  return <ProfileContent key={user.id} accessToken={session.access_token} />;
}
