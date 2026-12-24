import { routePaths } from '../../app/routePaths';
import {
  buildPaletteEntries,
  filterPaletteEntries,
  moveActiveIndex,
  type PaletteEntry,
  type PaletteSources,
} from './paletteModel';

const SOURCES: PaletteSources = {
  pages: [
    { path: '/', label: 'Dashboard' },
    { path: '/jobs', label: 'Job openings' },
    { path: '/settings', label: 'Settings' },
  ],
  actions: [
    { id: 'addJob', label: 'Add Job' },
    { id: 'toggleTheme', label: 'Switch to dark mode' },
  ],
  jobs: [
    {
      id: 7,
      title: 'Frontend Engineer',
      company: 'Acme',
      location: 'Remote',
      area: 'frontend',
    },
    {
      id: 8,
      title: 'Backend Engineer',
      company: 'Globex',
      location: 'Berlin',
      area: 'backend',
    },
  ],
  applications: [
    {
      id: 11,
      title: 'Frontend Engineer',
      company: 'Acme',
      statusLabel: 'Interview',
    },
  ],
};

function entriesFor(sources: PaletteSources = SOURCES): PaletteEntry[] {
  return buildPaletteEntries(sources);
}

describe('buildPaletteEntries', () => {
  it('orders groups as pages, actions, jobs, applications', () => {
    const groups = filterPaletteEntries(entriesFor(), 'e');
    expect(groups.map((group) => group.id)).toEqual([
      'pages',
      'actions',
      'jobs',
      'applications',
    ]);
  });

  it('builds navigate targets for pages, jobs, and applications', () => {
    const entries = entriesFor();
    const byId = new Map(entries.map((entry) => [entry.id, entry]));

    expect(byId.get('page:/jobs')?.target).toEqual({
      type: 'navigate',
      path: '/jobs',
    });
    expect(byId.get('job:7')?.target).toEqual({
      type: 'navigate',
      path: routePaths.jobDetail('7'),
    });
    expect(byId.get('application:11')?.target).toEqual({
      type: 'navigate',
      path: routePaths.applicationDetail('11'),
    });
    expect(byId.get('action:addJob')?.target).toEqual({
      type: 'action',
      action: 'addJob',
    });
  });

  it('joins detail parts and drops empty ones', () => {
    const entries = entriesFor({
      ...SOURCES,
      jobs: [{ id: 9, title: 'T', company: 'C', location: '', area: 'x' }],
      applications: [
        { id: 3, title: 'T', company: null, statusLabel: 'Saved' },
      ],
    });
    const byId = new Map(entries.map((entry) => [entry.id, entry]));

    expect(byId.get('job:9')?.detail).toBe('C');
    expect(byId.get('application:3')?.detail).toBe('Saved');
  });
});

describe('filterPaletteEntries', () => {
  it('shows only pages and actions when the query is empty', () => {
    const groups = filterPaletteEntries(entriesFor(), '   ');

    expect(groups.map((group) => group.id)).toEqual(['pages', 'actions']);
    expect(groups.flatMap((group) => group.entries)).toHaveLength(5);
  });

  it('matches labels, details, and keywords case-insensitively', () => {
    const groups = filterPaletteEntries(entriesFor(), 'ACME');
    const ids = groups.flatMap((group) =>
      group.entries.map((entry) => entry.id),
    );

    expect(ids).toEqual(expect.arrayContaining(['job:7', 'application:11']));
    expect(ids).not.toContain('job:8');
  });

  it('matches on area and status label too', () => {
    expect(
      filterPaletteEntries(entriesFor(), 'backend').flatMap((group) =>
        group.entries.map((entry) => entry.id),
      ),
    ).toContain('job:8');
    expect(
      filterPaletteEntries(entriesFor(), 'interview').flatMap((group) =>
        group.entries.map((entry) => entry.id),
      ),
    ).toContain('application:11');
  });

  it('caps each entity group at the limit', () => {
    const manyJobs = Array.from({ length: 10 }, (_, index) => ({
      id: index,
      title: `Job ${index}`,
      company: 'Same Co',
      location: '',
      area: 'x',
    }));
    const groups = filterPaletteEntries(
      entriesFor({ ...SOURCES, jobs: manyJobs }),
      'job',
      4,
    );
    const jobs = groups.find((group) => group.id === 'jobs');

    expect(jobs?.entries).toHaveLength(4);
  });

  it('does not cap command entries on an empty query', () => {
    const pages = Array.from({ length: 20 }, (_, index) => ({
      path: `/p${index}`,
      label: `Page ${index}`,
    }));
    const groups = filterPaletteEntries(entriesFor({ ...SOURCES, pages }), '');

    expect(groups.find((group) => group.id === 'pages')?.entries).toHaveLength(
      20,
    );
  });
});

describe('moveActiveIndex', () => {
  it('wraps around both directions', () => {
    expect(moveActiveIndex(0, 3, -1)).toBe(2);
    expect(moveActiveIndex(2, 3, 1)).toBe(0);
  });

  it('returns 0 for an empty list', () => {
    expect(moveActiveIndex(4, 0, 1)).toBe(0);
  });
});
