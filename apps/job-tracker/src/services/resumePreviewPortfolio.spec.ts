import { resumePdfDocumentSchema } from '@career-hub/ui/pdf';
import { toPortfolioPdfDocument } from './resumePreview';
import { copy, FULL_NAME } from './resumePreviewFixture';
import type { PortfolioContent } from './types/portfolio';

describe('toPortfolioPdfDocument', () => {
  const PORTFOLIO_CONTENT: PortfolioContent = {
    basics: {
      fullName: FULL_NAME,
      headline: 'Engineer',
      subtitle: '',
      location: 'Remote',
      links: [{ kind: 'github', url: 'https://github.com/cassio' }],
    },
    experience: [{ company: 'Acme', role: 'Dev', start: '2021-03', end: null }],
    skillGroups: [{ category: 'frontend', items: ['React'] }],
    projects: [{ slug: 'a', title: 'Project A', summary: 'Did a thing' }],
  };

  it('maps portfolio sections and leaves resume-only sections empty', () => {
    const result = toPortfolioPdfDocument(PORTFOLIO_CONTENT, 'en', copy);

    expect(result.basics.fullName).toBe(FULL_NAME);
    expect(result.basics.links).toEqual([
      { label: 'GitHub', url: 'https://github.com/cassio' },
    ]);
    expect(result.experience?.[0]?.period).toBe('Mar 2021 - Present');
    expect(result.skillGroups).toEqual([
      { category: 'Frontend', items: ['React'] },
    ]);
    expect(result.projects?.[0]?.highlights).toEqual(['Did a thing']);
    expect(result.summary).toBeUndefined();
    expect(result.education).toEqual([]);
    expect(result.certifications).toEqual([]);
    expect(result.languages).toEqual([]);
  });

  it('resolves portfolio language labels per locale', () => {
    const content: PortfolioContent = {
      basics: {
        fullName: FULL_NAME,
        headline: 'Engineer',
        subtitle: '',
        location: 'Remote',
        links: [],
      },
      languages: [
        {
          language: 'portuguese',
          proficiency: 'native',
          labels: {
            'pt-BR': { name: 'Português', proficiency: 'Nativo' },
          },
        },
        { language: 'english', proficiency: 'c1' },
      ],
    };

    const pt = toPortfolioPdfDocument(content, 'pt-BR', copy);
    expect(pt.languages).toEqual([
      { name: 'Português', proficiency: 'Nativo' },
      { name: 'English', proficiency: 'C1' },
    ]);

    const en = toPortfolioPdfDocument(content, 'en', copy);
    expect(en.languages?.[0]).toEqual({
      name: 'Portuguese',
      proficiency: 'Native',
    });
  });

  it('humanizes enum language fields when labels are blank', () => {
    const content: PortfolioContent = {
      basics: {
        fullName: FULL_NAME,
        headline: 'Engineer',
        subtitle: '',
        location: 'Remote',
        links: [],
      },
      languages: [
        {
          language: 'portuguese',
          proficiency: 'native_speaker',
          labels: { en: { name: '', proficiency: '' } },
        },
      ],
    };

    const result = toPortfolioPdfDocument(content, 'en', copy);

    expect(result.languages).toEqual([
      { name: 'Portuguese', proficiency: 'Native speaker' },
    ]);
  });

  it('ignores labels for locales outside the requested fallback chain', () => {
    const content: PortfolioContent = {
      basics: {
        fullName: FULL_NAME,
        headline: 'Engineer',
        subtitle: '',
        location: 'Remote',
        links: [],
      },
      languages: [
        {
          language: 'portuguese',
          proficiency: 'native',
          labels: { 'pt-BR': { name: 'Português', proficiency: 'Nativo' } },
        },
      ],
    };

    const result = toPortfolioPdfDocument(content, 'fr', copy);

    expect(result.languages).toEqual([
      { name: 'Portuguese', proficiency: 'Native' },
    ]);
  });

  it('returns a pure schema object and is deterministic', () => {
    const first = toPortfolioPdfDocument(PORTFOLIO_CONTENT, 'en', copy);
    const second = toPortfolioPdfDocument(PORTFOLIO_CONTENT, 'en', copy);

    expect(resumePdfDocumentSchema.safeParse(first).success).toBe(true);
    expect(resumePdfDocumentSchema.parse(first)).toEqual(first);
    expect(JSON.stringify(second)).toBe(JSON.stringify(first));
  });
});
