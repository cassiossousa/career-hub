import type { Job } from '../../services/types/job';
import type { Translation } from '../../types/i18n';

// Locations that merely restate the remote flag - showing them as a second
// chip would duplicate the "Remote" tag.
const REMOTE_LOCATION_VALUES = new Set([
  'remote',
  'remoto',
  'worldwide',
  'global',
  'anywhere',
]);

export function isRedundantRemoteLocation(job: Job): boolean {
  return (
    job.remote && REMOTE_LOCATION_VALUES.has(job.location.trim().toLowerCase())
  );
}

export type ChipEntries = [string, string | null][];

// No tag may render twice: on a label collision the later entry wins, so
// informational chips yield to the remote toggle (always last).
export function hiddenChipKeys(entries: ChipEntries): Set<string> {
  const normalized = entries.map(([, label]) =>
    (label ?? '').trim().toLowerCase(),
  );
  return new Set(
    entries
      .filter(
        (_, index) =>
          normalized[index] !== '' &&
          normalized.lastIndexOf(normalized[index] ?? '') !== index,
      )
      .map(([key]) => key),
  );
}

export const CHIP_LINK_SX = {
  alignSelf: 'center',
  display: 'inline-flex',
  alignItems: 'center',
  minHeight: 24,
} as const;

export function chipEntriesFor(
  job: Job,
  j: Translation['jobs'],
  matchScore: number | undefined,
): ChipEntries {
  return [
    [
      'match',
      matchScore === undefined
        ? null
        : j.matchScore.replace('{score}', String(matchScore)),
    ],
    ['level', j.levels[job.level]],
    ['area', j.areas[job.area]],
    ['source', j.sources[job.source]],
    ['location', job.location],
    ['remote', job.remote ? j.remote : null],
  ];
}
