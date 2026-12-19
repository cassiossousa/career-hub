import { DEV_YEARS_TOKEN, yearsOfExperience } from '@career-hub/ui/pdf';
import {
  copy,
  FULL_NAME,
  makeDoc,
  resumeExperience,
} from '../test/resumePreviewFixture';
import { toResumePdfDocument } from './resumePreview';

describe('toResumePdfDocument', () => {
  it('maps basics and filters out empty links', () => {
    const doc = makeDoc({
      basics: {
        fullName: FULL_NAME,
        headline: 'Engineer',
        subtitle: 'Subtitle',
        location: 'Remote',
        links: [
          {
            kind: 'github',
            url: 'https://github.com/ada-lovelace',
            label: null,
          },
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
      { label: 'GitHub', url: 'https://github.com/ada-lovelace' },
      { label: 'Mail', url: 'mailto:a@b.c' },
    ]);
  });

  it('drops empty-string basics fields instead of passing them through', () => {
    const doc = makeDoc({
      basics: {
        fullName: FULL_NAME,
        headline: '',
        subtitle: '',
        location: '',
        links: [],
      },
    });

    const result = toResumePdfDocument(doc, 'en', copy);

    expect(result.basics.headline).toBeUndefined();
    expect(result.basics.subtitle).toBeUndefined();
    expect(result.basics.location).toBeUndefined();
  });

  it('keeps an empty-string experience location verbatim', () => {
    const doc = makeDoc({
      experience: [resumeExperience({ location: '' })],
    });

    const result = toResumePdfDocument(doc, 'en', copy);

    expect(result.experience?.[0]?.location).toBe('');
  });

  it('filters experience entries whose fields and bullets are all blank', () => {
    const doc = makeDoc({
      experience: [
        resumeExperience({
          company: '   ',
          role: '',
          location: '',
          start: '',
          end: null,
          bullets: [{ text: '   ' }],
        }),
        resumeExperience({
          company: '',
          role: ' ',
          location: '',
          start: '',
          end: null,
        }),
        resumeExperience({}),
      ],
    });

    const filtered = toResumePdfDocument(doc, 'en', copy);

    expect(filtered.experience?.map((entry) => entry.company)).toEqual([
      'Acme',
    ]);
  });

  it('resolves the dev-years token in preview text only', () => {
    const doc = makeDoc({
      summary: `Engineer with ${DEV_YEARS_TOKEN}+ years`,
      experience: [
        resumeExperience({
          bullets: [{ text: `${DEV_YEARS_TOKEN} years of shipping` }],
        }),
      ],
    });

    const result = toResumePdfDocument(doc, 'en', copy);
    const years = String(yearsOfExperience());

    expect(result.summary).toBe(`Engineer with ${years}+ years`);
    expect(result.experience?.[0]?.bullets).toEqual([
      `${years} years of shipping`,
    ]);
    // The editable document keeps the raw token for round-trips.
    expect(doc.summary).toContain(DEV_YEARS_TOKEN);
  });

  it('keeps an experience entry when any bullet has real text', () => {
    const doc = makeDoc({
      experience: [
        resumeExperience({
          end: null,
          bullets: [{ text: '   ' }, { text: 'Shipped it' }],
        }),
      ],
    });

    const result = toResumePdfDocument(doc, 'pt-BR', copy);

    expect(result.experience?.map((entry) => entry.bullets)).toEqual([
      ['Shipped it'],
    ]);
  });
});

describe('toResumePdfDocument experience periods', () => {
  it('formats experience periods and uses the present label', () => {
    const doc = makeDoc({
      experience: [
        {
          company: 'Acme',
          role: 'Dev',
          location: 'Remote',
          start: '2021-03',
          end: null,
          bullets: [{ text: 'Did things' }],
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
