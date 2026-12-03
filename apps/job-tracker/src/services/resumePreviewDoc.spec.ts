import { toResumePdfDocument } from './resumePreview';
import { copy, FULL_NAME, makeDoc } from './resumePreviewFixture';

describe('toResumePdfDocument', () => {
  it('maps basics and filters out empty links', () => {
    const doc = makeDoc({
      basics: {
        fullName: FULL_NAME,
        headline: 'Engineer',
        subtitle: 'Subtitle',
        location: 'Remote',
        links: [
          { kind: 'github', url: 'https://github.com/cassio', label: null },
          { kind: 'website', url: '   ', label: 'Site' },
          { kind: 'email', url: 'mailto:a@b.c', label: 'Mail' },
        ],
      },
    });

    const result = toResumePdfDocument(doc, 'en', copy);

    expect(result.basics.fullName).toBe(FULL_NAME);
    expect(result.basics.headline).toBe('Engineer');
    expect(result.basics.subtitle).toBe('Subtitle');
    expect(result.basics.links).toEqual([
      { label: 'GitHub', url: 'https://github.com/cassio' },
      { label: 'Mail', url: 'mailto:a@b.c' },
    ]);
  });

  it('formats experience periods and uses the present label', () => {
    const doc = makeDoc({
      experience: [
        {
          company: 'Acme',
          role: 'Dev',
          location: 'Remote',
          start: '2021-03',
          end: null,
          bullets: [{ text: 'Did things', skills: ['React'] }],
        },
        {
          company: 'Old Co',
          role: 'Junior',
          start: '2019-01',
          end: '2021-02',
        },
      ],
    });

    const result = toResumePdfDocument(doc, 'en', copy);
    const [current, past] = result.experience ?? [];

    expect(current?.period).toBe('Mar 2021 - Present');
    expect(current?.bullets).toEqual(['Did things']);
    expect(past?.period).toBe('Jan 2019 - Feb 2021');
  });

  it('honors the explicit present flag and keeps legacy end-null entries ongoing', () => {
    const doc = makeDoc({
      experience: [
        // New documents carry an explicit flag.
        {
          company: 'Current',
          role: 'Dev',
          start: '2021-03',
          end: null,
          present: true,
        },
        {
          company: 'Undated end',
          role: 'Dev',
          start: '2020-01',
          end: null,
          present: false,
        },
        // Pre-flag documents omit ``present``; end=null stays "Present".
        { company: 'Legacy', role: 'Dev', start: '2018-05', end: null },
      ],
    });

    const result = toResumePdfDocument(doc, 'en', copy);
    const [current, undated, legacy] = result.experience ?? [];

    expect(current?.period).toBe('Mar 2021 - Present');
    expect(undated?.period).toBe('Jan 2020');
    expect(legacy?.period).toBe('May 2018 - Present');
  });

  it('drops experience entries left completely empty by the editor', () => {
    const doc = makeDoc({
      experience: [
        {
          company: '',
          role: '',
          location: null,
          start: '',
          end: null,
          bullets: [],
        },
        { company: 'Acme', role: 'Dev', start: '2021-03', end: null },
      ],
    });

    const result = toResumePdfDocument(doc, 'en', copy);

    expect(result.experience).toHaveLength(1);
    expect(result.experience?.[0]?.company).toBe('Acme');
  });
});
