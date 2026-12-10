import { StatusChip } from '@career-hub/ui/components';
import { Grid } from '@mui/material';
import type { GithubProject } from '../types/portfolioSite';

export function ProjectTechnologies({ project }: { project: GithubProject }) {
  if (project.technologies.length === 0) return null;

  return (
    <Grid container spacing={1}>
      {project.technologies.map((tech) => (
        <Grid key={tech} size="auto">
          <StatusChip label={tech} />
        </Grid>
      ))}
    </Grid>
  );
}
