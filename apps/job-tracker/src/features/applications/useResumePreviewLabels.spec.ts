import { renderHook } from '@testing-library/react';
import { getDictionary } from '../../i18n/dictionaries';
import { ApiTestWrapper } from '../../test/TestUtils';
import { useResumePreviewLabels } from './useResumePreviewLabels';

describe('useResumePreviewLabels', () => {
  it('exposes localized project layout labels', () => {
    const { result } = renderHook(
      () => useResumePreviewLabels(getDictionary('pt-BR')),
      { wrapper: ApiTestWrapper },
    );

    expect(result.current.projectLayoutLabels).toEqual({
      group: 'Layout dos projetos',
      single: 'Coluna única',
      columns: 'Duas colunas',
    });
  });
});
