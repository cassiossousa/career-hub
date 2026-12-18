import type {
  ResumeOutputModeLabels,
  ResumePdfDocument,
  ResumePdfMarginLabels,
  ResumePdfViewerLabels,
  ResumePdfViewerMode,
  ResumePdfZoomLabels,
  ResumeProjectLayoutLabels,
} from '@career-hub/ui/components';
import { ResumePdfViewer } from '@career-hub/ui/components';
import { Alert, Box, Typography } from '@mui/material';
import type { ReactNode } from 'react';
import type { FormFeedback } from '../../app/useDocumentDraft';
import { FormCard } from '../FormCard/FormCard';

interface ResumePreviewProps {
  previewTitle: string;
  previewDocument: ResumePdfDocument;
  previewLabels: ResumePdfViewerLabels;
  projectLayoutLabels?: ResumeProjectLayoutLabels | undefined;
  outputModeLabels?: ResumeOutputModeLabels | undefined;
  zoomLabels?: ResumePdfZoomLabels | undefined;
  marginLabels?: ResumePdfMarginLabels | undefined;
  printLabel?: string | undefined;
  previewMode: ResumePdfViewerMode;
}

interface DocumentEditorLayoutProps extends ResumePreviewProps {
  onSubmit: (event: React.FormEvent) => void;
  label: string;
  feedback: FormFeedback | null;
  children: ReactNode;
  'data-agent-id'?: string | undefined;
}

type PreviewPaneProps = ResumePreviewProps;

function PreviewPane({
  previewTitle,
  previewDocument,
  previewLabels,
  projectLayoutLabels,
  outputModeLabels,
  zoomLabels,
  marginLabels,
  printLabel,
  previewMode,
}: PreviewPaneProps) {
  const viewerProps = {
    document: previewDocument,
    labels: previewLabels,
    printLabel,
    projectLayoutLabels,
    outputModeLabels,
    zoomLabels,
    marginLabels,
  };
  return (
    <Box
      component="aside"
      aria-label={previewTitle}
      sx={{
        flex: '1 1 45%',
        minWidth: 0,
        width: '100%',
        position: { lg: 'sticky' },
        top: { lg: '16px' },
        maxHeight: { lg: 'calc(100vh - 32px)' },
        overflowY: 'auto',
      }}
    >
      <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 1 }}>
        {previewTitle}
      </Typography>
      <ResumePdfViewer mode={previewMode} {...viewerProps} />
    </Box>
  );
}

export function DocumentEditorLayout({
  onSubmit,
  label,
  feedback,
  previewTitle,
  previewDocument,
  previewLabels,
  projectLayoutLabels,
  outputModeLabels,
  zoomLabels,
  marginLabels,
  printLabel,
  previewMode,
  children,
  'data-agent-id': agentId,
}: DocumentEditorLayoutProps) {
  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: { xs: 'column', lg: 'row' },
        gap: 3,
        alignItems: 'flex-start',
      }}
    >
      <Box sx={{ flex: '1 1 55%', minWidth: 0 }}>
        <FormCard onSubmit={onSubmit} label={label} data-agent-id={agentId}>
          {children}
          {feedback && <Alert severity={feedback.type}>{feedback.text}</Alert>}
        </FormCard>
      </Box>
      <PreviewPane
        previewTitle={previewTitle}
        previewDocument={previewDocument}
        previewLabels={previewLabels}
        projectLayoutLabels={projectLayoutLabels}
        outputModeLabels={outputModeLabels}
        zoomLabels={zoomLabels}
        marginLabels={marginLabels}
        printLabel={printLabel}
        previewMode={previewMode}
      />
    </Box>
  );
}
