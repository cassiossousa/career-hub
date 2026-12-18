import { resumeViewerChromeLabels } from './viewerChromeLabels';

const labelGroups = ['zoom', 'projectLayout', 'margins', 'outputMode'] as const;

describe('resumeViewerChromeLabels', () => {
  it('provides every chrome label group in both locales', () => {
    for (const locale of ['en', 'pt-BR'] as const) {
      const labels = resumeViewerChromeLabels[locale];
      for (const group of labelGroups) {
        expect(labels[group]).toBeDefined();
      }
    }
  });

  it('keeps en and pt-BR key sets identical', () => {
    for (const group of labelGroups) {
      expect(
        Object.keys(resumeViewerChromeLabels['pt-BR'][group]).toSorted(),
      ).toEqual(Object.keys(resumeViewerChromeLabels.en[group]).toSorted());
    }
  });

  it('has no empty label strings', () => {
    for (const locale of ['en', 'pt-BR'] as const) {
      for (const group of labelGroups) {
        const groupLabels: Record<string, string> = {
          ...resumeViewerChromeLabels[locale][group],
        };
        for (const value of Object.values(groupLabels)) {
          expect(value.trim().length).toBeGreaterThan(0);
        }
      }
    }
  });
});
