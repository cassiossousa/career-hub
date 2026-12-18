import type {
  ResumeOutputModeLabels,
  ResumePdfMarginLabels,
  ResumePdfZoomLabels,
  ResumeProjectLayoutLabels,
} from './types';

/** Localized label set for the resume viewer chrome (zoom, layout, margins, output mode). */
export interface ResumeViewerChromeLabels {
  zoom: ResumePdfZoomLabels;
  projectLayout: ResumeProjectLayoutLabels;
  margins: ResumePdfMarginLabels;
  outputMode: ResumeOutputModeLabels;
}

/**
 * Default chrome labels shared by both apps so the same viewer controls
 * read identically everywhere. Apps may still override per-dictionary.
 */
export const resumeViewerChromeLabels: Record<
  'en' | 'pt-BR',
  ResumeViewerChromeLabels
> = {
  en: {
    zoom: {
      group: 'Zoom',
      zoomIn: 'Zoom in',
      zoomOut: 'Zoom out',
      fit: 'Fit',
    },
    projectLayout: {
      group: 'Projects section layout',
      single: 'Single column',
      columns: 'Two columns',
    },
    margins: {
      group: 'Page margins',
      leftMargin: 'Left margin',
      rightMargin: 'Right margin',
      topMargin: 'Top margin',
      bottomMargin: 'Bottom margin',
      verticalGroup: 'Vertical page margins',
      reset: 'Reset margins',
      menu: 'More options',
    },
    outputMode: {
      group: 'Output',
      pdf: 'PDF',
      print: 'Print',
    },
  },
  'pt-BR': {
    zoom: {
      group: 'Zoom',
      zoomIn: 'Ampliar',
      zoomOut: 'Reduzir',
      fit: 'Ajustar',
    },
    projectLayout: {
      group: 'Layout da seção de projetos',
      single: 'Coluna única',
      columns: 'Duas colunas',
    },
    margins: {
      group: 'Margens da página',
      leftMargin: 'Margem esquerda',
      rightMargin: 'Margem direita',
      topMargin: 'Margem superior',
      bottomMargin: 'Margem inferior',
      verticalGroup: 'Margens verticais da página',
      reset: 'Redefinir margens',
      menu: 'Mais opções',
    },
    outputMode: {
      group: 'Saída',
      pdf: 'PDF',
      print: 'Imprimir',
    },
  },
};
