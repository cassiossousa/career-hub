import { ToggleChip } from '@career-hub/ui/components';
import { Box, Chip, Link, Stack } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import { routePaths } from '../../app/routePaths';
import { useTranslation } from '../../i18n/Provider';
import { isJobStale, matchScoreColor } from '../../services/jobMeta';
import type { Job } from '../../services/types/job';
import { useFilterStore } from '../../store/filterStore';
import { ApplicationStatusChip } from '../ApplicationStatusChip/ApplicationStatusChip';
import {
  CHIP_LINK_SX,
  chipEntriesFor,
  hiddenChipKeys,
  isRedundantRemoteLocation,
} from './jobCardChipHelpers';

function JobFilterToggle({
  label,
  active,
  hidden,
  onToggle,
}: {
  label: string;
  active: boolean;
  hidden: boolean;
  onToggle: () => void;
}) {
  if (hidden) return null;
  return <ToggleChip label={label} active={active} onToggle={onToggle} />;
}

function MatchScoreChip({
  hidden,
  score,
  label,
}: {
  hidden: boolean;
  score: number | undefined;
  label: string | null;
}) {
  if (hidden || score === undefined || label === null) return null;
  return (
    <Chip
      label={label}
      size="small"
      color={matchScoreColor(score)}
      variant="outlined"
    />
  );
}

function FilterChips({
  job,
  hiddenChips,
  levelLabel,
  areaLabel,
  matchScore,
  matchLabel,
}: {
  job: Job;
  hiddenChips: ReadonlySet<string>;
  levelLabel: string;
  areaLabel: string;
  matchScore: number | undefined;
  matchLabel: string | null;
}) {
  const { level, area, setLevel, setArea } = useFilterStore();
  const levelActive = level === job.level;
  const areaActive = area === job.area;
  return (
    <>
      <MatchScoreChip
        hidden={hiddenChips.has('match')}
        score={matchScore}
        label={matchLabel}
      />
      <JobFilterToggle
        hidden={hiddenChips.has('level')}
        label={levelLabel}
        active={levelActive}
        onToggle={() => {
          setLevel(levelActive ? undefined : job.level);
        }}
      />
      <JobFilterToggle
        hidden={hiddenChips.has('area')}
        label={areaLabel}
        active={areaActive}
        onToggle={() => {
          setArea(areaActive ? undefined : job.area);
        }}
      />
    </>
  );
}

function MetaChips({
  job,
  hiddenChips,
  sourceLabel,
  remoteLabel,
}: {
  job: Job;
  hiddenChips: ReadonlySet<string>;
  sourceLabel: string;
  remoteLabel: string;
}) {
  const { remoteOnly, setRemoteOnly } = useFilterStore();
  return (
    <>
      {!hiddenChips.has('source') && (
        <Chip label={sourceLabel} size="small" variant="outlined" />
      )}
      {!hiddenChips.has('location') && !isRedundantRemoteLocation(job) && (
        <Chip
          label={job.location}
          size="small"
          variant="outlined"
          sx={{ maxWidth: 220 }}
        />
      )}
      <JobFilterToggle
        hidden={!job.remote || hiddenChips.has('remote')}
        label={remoteLabel}
        active={remoteOnly}
        onToggle={() => {
          setRemoteOnly(!remoteOnly);
        }}
      />
    </>
  );
}

function ApplicationLink({
  job,
  viewApplicationLabel,
}: {
  job: Job;
  viewApplicationLabel: string;
}) {
  if (job.applicationStatus == null || job.applicationId == null) return null;
  return (
    <>
      <ApplicationStatusChip status={job.applicationStatus} />
      <Link
        component={RouterLink}
        to={routePaths.applicationDetail(String(job.applicationId))}
        variant="body2"
        sx={CHIP_LINK_SX}
      >
        {viewApplicationLabel}
      </Link>
    </>
  );
}

function StatusLinks({
  job,
  staleLabel,
  viewPostingLabel,
  viewApplicationLabel,
}: {
  job: Job;
  staleLabel: string;
  viewPostingLabel: string;
  viewApplicationLabel: string;
}) {
  return (
    <>
      {isJobStale(job) && (
        <Chip
          label={staleLabel}
          size="small"
          variant="outlined"
          color="warning"
        />
      )}
      <Link
        href={job.url}
        target="_blank"
        rel="noopener noreferrer"
        variant="body2"
        sx={CHIP_LINK_SX}
      >
        {viewPostingLabel}
      </Link>
      <ApplicationLink job={job} viewApplicationLabel={viewApplicationLabel} />
    </>
  );
}

export function JobChips({
  job,
  matchScore,
}: {
  job: Job;
  matchScore?: number | undefined;
}) {
  const { messages } = useTranslation();
  const j = messages.jobs;
  const hiddenChips = hiddenChipKeys(chipEntriesFor(job, j, matchScore));

  return (
    <Box sx={{ px: 2, pb: 2 }}>
      <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1 }}>
        <FilterChips
          job={job}
          hiddenChips={hiddenChips}
          levelLabel={j.levels[job.level]}
          areaLabel={j.areas[job.area]}
          matchScore={matchScore}
          matchLabel={
            matchScore === undefined
              ? null
              : j.matchScore.replace('{score}', String(matchScore))
          }
        />
        <MetaChips
          job={job}
          hiddenChips={hiddenChips}
          sourceLabel={j.sources[job.source]}
          remoteLabel={j.remote}
        />
        <StatusLinks
          job={job}
          staleLabel={j.possiblyExpired}
          viewPostingLabel={j.viewPosting}
          viewApplicationLabel={j.viewApplication}
        />
      </Stack>
    </Box>
  );
}
