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

type Section = 'professionals' | 'invites' | 'shares';
const tabs: readonly { value: Section; label: string }[] = [
  { value: 'professionals', label: 'Profissionais' },
  { value: 'invites', label: 'Convites' },
  { value: 'shares', label: 'Compartilhados' },
];

function ConnectContent() {
  const [section, setSection] = useState<Section>('professionals');
  const [showExamples, setShowExamples] = useState(true);

  return (
    <PreviewPage
      title="Connect"
      description="Gerencie seus vínculos e o que você deseja compartilhar."
    >
      <PreviewTabs options={tabs} value={section} onChange={setSection} />
      {section === 'professionals' && (
        <>
          <SectionTitle>Meus profissionais</SectionTitle>
          {showExamples ? (
            <>
              <PreviewCard>
                <Status>Vínculo ativo · exemplo</Status>
                <CardTitle>Profissional de Psicologia (exemplo)</CardTitle>
                <Body>Psicologia · 2 pensamentos autorizados no exemplo.</Body>
              </PreviewCard>
              <PreviewCard>
                <Status>Vínculo ativo · exemplo</Status>
                <CardTitle>Profissional de Psiquiatria (exemplo)</CardTitle>
                <Body>Psiquiatria · Nenhum pensamento autorizado no exemplo.</Body>
              </PreviewCard>
            </>
          ) : (
            <PreviewCard>
              <CardTitle>Nenhum profissional vinculado</CardTitle>
              <Body>Quando houver um vínculo aceito, ele poderá ser consultado aqui.</Body>
            </PreviewCard>
          )}
          <PreviewAction label="Vincular profissional (em breve)" />
        </>
      )}
      {section === 'invites' && (
        <>
          <SectionTitle>Convites</SectionTitle>
          <PreviewCard>
            <CardTitle>Convites recebidos e enviados</CardTitle>
            <Body>Aceitar um convite não dará acesso automático aos seus pensamentos.</Body>
            {showExamples && <Status>Pendente · convite de exemplo</Status>}
          </PreviewCard>
          <PreviewAction label="Gerar convite (em breve)" />
        </>
      )}
      {section === 'shares' && (
        <>
          <SectionTitle>Compartilhamentos</SectionTitle>
          {showExamples ? (
            <>
              <PreviewCard>
                <Status>Cópia · exemplo</Status>
                <CardTitle>Pensamento de exemplo A</CardTitle>
                <Body>Autorização temporária. Edições futuras não serão copiadas.</Body>
              </PreviewCard>
              <PreviewCard>
                <Status>Atualizado · exemplo</Status>
                <CardTitle>Pensamento de exemplo B</CardTitle>
                <Body>Autorização indeterminada enquanto o acesso estiver ativo.</Body>
              </PreviewCard>
            </>
          ) : (
            <PreviewCard>
              <CardTitle>Nenhum compartilhamento</CardTitle>
              <Body>Seus pensamentos continuam privados até autorização explícita.</Body>
            </PreviewCard>
          )}
        </>
      )}
      <PreviewAction
        label={showExamples ? 'Ver estado vazio' : 'Ver exemplos'}
        secondary
        onPress={() => setShowExamples((value) => !value)}
      />
    </PreviewPage>
  );
}

export default function ConnectPreviewRoute() {
  const permitted = useConnectPreviewAccess();
  if (!permitted) return null;
  return <ConnectContent />;
}
