import { Chip, Grid } from '@mui/material';
import type { GithubProject } from '../types/portfolioSite';

export default function ProjectTechnologies({
  project,
}: {
  project: GithubProject;
}) {
  if (project.technologies.length === 0) return null;

  return (
    <Grid container spacing={1}>
      {project.technologies.map((tech) => (
        <Grid key={tech} size="auto">
          <Chip label={tech} size="small" />
        </Grid>
      ))}
    </Grid>
  );
}
