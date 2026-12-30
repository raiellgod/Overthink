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
import { useConnectPreviewAccess } from '@/features/connect/connect-preview-access';

type Section = 'pending' | 'upcoming' | 'history';
const tabs: readonly { value: Section; label: string }[] = [
  { value: 'pending', label: 'Pendentes' },
  { value: 'upcoming', label: 'Próximas' },
  { value: 'history', label: 'Histórico' },
];

const examples = {
  pending: {
    status: 'Aguardando confirmação',
    title: 'Sessão de exemplo · Psicologia',
    schedule: '06/01/2027 · 14:00–14:50 · Presencial',
    detail: 'Somente o profissional poderá propor a sessão.',
  },
  upcoming: {
    status: 'Confirmada',
    title: 'Sessão de exemplo · Psiquiatria',
    schedule: '12/01/2027 · 10:30–11:00 · Online',
    detail: 'Selecionar pensamentos para discussão não os compartilha.',
  },
  history: {
    status: 'Realizada',
    title: 'Sessão anterior de exemplo',
    schedule: '22/12/2026 · 14:00–14:50 · Presencial',
    detail: 'A reflexão posterior será privada por padrão.',
  },
} as const;

function AgendaContent() {
  const [section, setSection] = useState<Section>('upcoming');
  const [showExamples, setShowExamples] = useState(true);
  const example = examples[section];

  return (
    <PreviewPage
      title="Agenda"
      description="Acompanhe suas sessões e prepare assuntos para conversar."
    >
      <PreviewTabs options={tabs} value={section} onChange={setSection} />
      <SectionTitle>Minhas sessões</SectionTitle>
      {showExamples ? (
        <PreviewCard>
          <Status>{example.status} · exemplo</Status>
          <CardTitle>{example.title}</CardTitle>
          <Body>{example.schedule}</Body>
          <Body>{example.detail}</Body>
          {section === 'pending' && <PreviewAction label="Confirmar sessão (em breve)" />}
          {section === 'upcoming' && <PreviewAction label="Preparar sessão (em breve)" secondary />}
          {section === 'history' && <PreviewAction label="Criar reflexão privada (em breve)" />}
        </PreviewCard>
      ) : (
        <PreviewCard>
          <CardTitle>Nenhuma sessão nesta lista</CardTitle>
          <Body>As sessões autorizadas aparecerão aqui quando a agenda estiver disponível.</Body>
        </PreviewCard>
      )}
      <PreviewAction
        label={showExamples ? 'Ver estado vazio' : 'Ver exemplos'}
        secondary
        onPress={() => setShowExamples((value) => !value)}
      />
    </PreviewPage>
  );
}

export default function AgendaPreviewRoute() {
  const permitted = useConnectPreviewAccess();
  if (!permitted) return null;
  return <AgendaContent />;
}
