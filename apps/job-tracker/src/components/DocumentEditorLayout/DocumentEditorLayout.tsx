import type {
  ResumePdfDocument,
  ResumePdfViewerLabels,
  ResumePdfViewerMode,
} from '@career-hub/ui/components';
import {
  PagedResumePdfViewer,
  ResumePdfViewer,
} from '@career-hub/ui/components';
import { Alert, Box, Typography } from '@mui/material';
import type { ReactNode } from 'react';
import type { FormFeedback } from '../../app/useDocumentDraft';
import { FormCard } from '../FormCard/FormCard';

interface DocumentEditorLayoutProps {
  onSubmit: (event: React.FormEvent) => void;
  label: string;
  feedback: FormFeedback | null;
  previewTitle: string;
  previewDocument: ResumePdfDocument;
  previewLabels: ResumePdfViewerLabels;
  printLabel?: string | undefined;
  previewMode: ResumePdfViewerMode;
  children: ReactNode;
  'data-agent-id'?: string | undefined;
}

interface PreviewPaneProps {
  previewTitle: string;
  previewDocument: ResumePdfDocument;
  previewLabels: ResumePdfViewerLabels;
  printLabel?: string | undefined;
  previewMode: ResumePdfViewerMode;
}

function PreviewPane({
  previewTitle,
  previewDocument,
  previewLabels,
  printLabel,
  previewMode,
}: PreviewPaneProps) {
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
      {previewMode === 'multi-page' ? (
        <PagedResumePdfViewer
          document={previewDocument}
          labels={previewLabels}
          printLabel={printLabel}
        />
      ) : (
        <ResumePdfViewer
          document={previewDocument}
          labels={previewLabels}
          printLabel={printLabel}
        />
      )}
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
        <FormCard
          onSubmit={onSubmit}
          label={label}
          data-agent-id={agentId ?? 'form-card'}
        >
          {children}
          {feedback && <Alert severity={feedback.type}>{feedback.text}</Alert>}
        </FormCard>
      </Box>
      <PreviewPane
        previewTitle={previewTitle}
        previewDocument={previewDocument}
        previewLabels={previewLabels}
        printLabel={printLabel}
        previewMode={previewMode}
      />
    </Box>
  );
}
