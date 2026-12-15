import { resumePdfDocumentSchema } from '@career-hub/ui/pdf';
import {
  copy,
  type EduEntry,
  highlightsAt,
  makeDoc,
  periodAt,
} from '../test/resumePreviewFixture';
import { toResumePdfDocument } from './resumePreview';

function expectEducationPeriods(education: EduEntry[] | undefined): void {
  const [noDates, withDates] = education ?? [];
  expect(noDates?.period).toBeUndefined();
  expect(noDates?.fieldOfStudy).toBe('CS');
  expect(noDates?.details).toBeUndefined();
  expect(withDates?.period).toBe('Feb 2018 - Dec 2020');
}

describe('toResumePdfDocument sections', () => {
  it('passes through unparseable dates instead of dropping them', () => {
    const doc = makeDoc({
      experience: [
        { company: 'Acme', role: 'Dev', start: 'unknown', end: null },
      ],
    });

    const result = toResumePdfDocument(doc, 'en', copy);

    expect(result.experience?.[0]?.period).toBe('unknown - Present');
  });

  it('localizes month names through Intl', () => {
    const doc = makeDoc({
      experience: [
        { company: 'Acme', role: 'Dev', start: '2021-03', end: null },
      ],
    });

    const en = toResumePdfDocument(doc, 'en', copy);
    const pt = toResumePdfDocument(doc, 'pt-BR', copy);

    expect(periodAt(en.experience, 0)).toContain('Mar 2021');
    expect(periodAt(pt.experience, 0)).toContain('2021');
    expect(periodAt(pt.experience, 0)).not.toBe(periodAt(en.experience, 0));
  });

  it('omits education period when no dates are set', () => {
    const doc = makeDoc({
      education: [
        {
          institution: 'MIT',
          degree: 'BSc',
          fieldOfStudy: 'CS',
          start: null,
          end: null,
          details: null,
        },
        {
          institution: 'USP',
          degree: 'MSc',
          start: '2018-02',
          end: '2020-12',
        },
      ],
    });

    const result = toResumePdfDocument(doc, 'en', copy);

    expect(result.education).toBeDefined();
    expectEducationPeriods(result.education);
  });

  it('prefers project highlights and falls back to summary', () => {
    const doc = makeDoc({
      projects: [
        {
          slug: 'a',
          title: 'With highlights',
          summary: 'ignored',
          highlights: ['h1', 'h2'],
        },
        { slug: 'b', title: 'Summary only', summary: 'Just a summary' },
        { slug: 'c', title: 'Empty', summary: '' },
      ],
    });

    const result = toResumePdfDocument(doc, 'en', copy);

    expect(highlightsAt(result.projects, 0)).toEqual(['h1', 'h2']);
    expect(highlightsAt(result.projects, 1)).toEqual(['Just a summary']);
    expect(highlightsAt(result.projects, 2)).toEqual([]);
  });

  it('falls back to summary when highlights is an empty array', () => {
    const doc = makeDoc({
      projects: [
        {
          slug: 'a',
          title: 'Empty highlights',
          summary: 'Fallback summary',
          highlights: [],
        },
      ],
    });

    const result = toResumePdfDocument(doc, 'en', copy);

    expect(highlightsAt(result.projects, 0)).toEqual(['Fallback summary']);
  });

  it('resolves skill group labels and defaults missing items', () => {
    const doc = makeDoc({
      skillGroups: [
        { category: 'frontend', items: ['React'] },
        { category: 'cloud' },
        { category: 'data-engineering', items: ['dbt'] },
      ],
    });

    const result = toResumePdfDocument(doc, 'en', copy);

    expect(result.skillGroups).toEqual([
      { category: 'Frontend', items: ['React'] },
      { category: 'Cloud', items: [] },
      // Groups without stored labels fall back to a humanized slug.
      { category: 'Data engineering', items: ['dbt'] },
    ]);
  });
});

describe('toResumePdfDocument certifications and contract', () => {
  it('stringifies certification years and drops nullish values', () => {
    const doc = makeDoc({
      certifications: [
        { name: 'AWS SA', issuer: 'Amazon', year: 2023 },
        { name: 'Scrum', issuer: null, year: null },
      ],
      languages: [
        { name: 'English', proficiency: 'Native' },
        { name: 'Spanish', proficiency: null },
      ],
    });

    const result = toResumePdfDocument(doc, 'en', copy);

    expect(result.certifications).toEqual([
      { name: 'AWS SA', issuer: 'Amazon', year: '2023' },
      { name: 'Scrum', issuer: undefined, year: undefined },
    ]);
    expect(result.languages).toEqual([
      { name: 'English', proficiency: 'Native' },
      { name: 'Spanish', proficiency: undefined },
    ]);
  });

  it('treats a whitespace-only summary as absent', () => {
    const result = toResumePdfDocument(makeDoc({ summary: '   ' }), 'en', copy);
    expect(result.summary).toBeUndefined();
  });

  it('returns a pure schema object: the viewer receives nothing else', () => {
    const result = toResumePdfDocument(
      makeDoc({
        experience: [
          { company: 'Acme', role: 'Dev', start: '2021-03', end: null },
        ],
        projects: [{ slug: 'a', title: 'Project A', summary: 'A project.' }],
        skillGroups: [{ category: 'frontend', items: ['React'] }],
      }),
      'en',
      copy,
    );

    // The output must already satisfy the viewer contract - re-parsing is
    // a no-op, so no undeclared keys or unnormalized values can leak through.
    expect(resumePdfDocumentSchema.safeParse(result).success).toBe(true);
    expect(resumePdfDocumentSchema.parse(result)).toEqual(result);
  });

  it('is deterministic: identical input produces identical output', () => {
    const doc = makeDoc({
      experience: [
        {
          company: 'Acme',
          role: 'Dev',
          location: 'Remote',
          start: '2021-03',
          end: null,
          present: true,
          bullets: [{ text: 'Did things', skills: ['React'] }],
        },
      ],
      projects: [{ slug: 'a', title: 'Project A', summary: 'Did a thing' }],
      skillGroups: [{ category: 'frontend', items: ['React'] }],
      education: [
        {
          institution: 'MIT',
          degree: 'BSc',
          start: '2018-02',
          end: '2020-12',
        },
      ],
      certifications: [{ name: 'AWS SA', year: 2023 }],
      languages: [{ name: 'English', proficiency: 'Native' }],
    });

    const before = JSON.stringify(doc);
    const first = toResumePdfDocument(doc, 'en', copy);
    const second = toResumePdfDocument(doc, 'en', copy);

    expect(JSON.stringify(second)).toBe(JSON.stringify(first));
    // The mapper must not mutate the document it reads.
    expect(JSON.stringify(doc)).toBe(before);
  });
});
