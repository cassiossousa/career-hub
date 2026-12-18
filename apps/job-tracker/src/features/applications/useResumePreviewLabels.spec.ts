import { renderHook } from '@testing-library/react';
import { getDictionary } from '../../i18n/dictionaries';
import { useSkillGroupLabels } from '../../services/api/skills';
import { ApiTestWrapper, waitForQuerySuccess } from '../../test/TestUtils';
import { useResumePreviewLabels } from './useResumePreviewLabels';

describe('useResumePreviewLabels', () => {
  it('exposes localized project layout labels', async () => {
    const { result } = renderHook(
      () => ({
        labels: useResumePreviewLabels(getDictionary('pt-BR')),
        // Same query key as the hook's internal fetch - awaiting it keeps
        // the request from outliving this spec file's MSW server.
        groups: useSkillGroupLabels(),
      }),
      { wrapper: ApiTestWrapper },
    );
    await waitForQuerySuccess(() => result.current.groups.isSuccess);

    expect(result.current.labels.projectLayoutLabels).toEqual({
      group: 'Layout da seção de projetos',
      single: 'Coluna única',
      columns: 'Duas colunas',
    });
    expect(result.current.labels.zoomLabels).toEqual({
      group: 'Zoom',
      zoomIn: 'Ampliar',
      zoomOut: 'Reduzir',
      fit: 'Ajustar',
    });
    expect(result.current.labels.marginLabels).toEqual({
      group: 'Margens da página',
      leftMargin: 'Margem esquerda',
      rightMargin: 'Margem direita',
      topMargin: 'Margem superior',
      bottomMargin: 'Margem inferior',
      reset: 'Redefinir margens',
      menu: 'Mais opções',
      verticalGroup: 'Margens verticais da página',
    });
    expect(result.current.labels.outputModeLabels).toEqual({
      group: 'Saída',
      pdf: 'PDF',
      print: 'Imprimir',
    });
  });
});
