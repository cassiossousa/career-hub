import { StatusChip } from '@career-hub/ui/components';
import { Grid } from '@mui/material';
import type { GithubProject } from '../types/portfolioSite';

export function ProjectTechnologies({ project }: { project: GithubProject }) {
  // Prefer the API-derived skill list; technologies remain the fallback for
  // payloads that predate per-project skill derivation.
  const chips =
    project.skills.length > 0 ? project.skills : project.technologies;
  if (chips.length === 0) return null;

  return (
    <Grid container spacing={1}>
      {chips.map((tech) => (
        <Grid key={tech} size="auto">
          <StatusChip label={tech} />
        </Grid>
      ))}
    </Grid>
  );
}
