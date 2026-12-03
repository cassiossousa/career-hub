import {
  Card,
  CardContent,
  Chip,
  Container,
  Grid,
  Link as MuiLink,
  Stack,
  Typography,
} from '@mui/material';
import { generatePath, Link } from 'react-router-dom';
import { routePaths } from '../../app/routePaths';
import BulletList from '../../components/BulletList';
import { useTranslation } from '../../i18n/Provider';
import { usePortfolioSiteData } from '../../services/portfolio/siteData';
import type { GithubProject } from '../../types/portfolioSite';

export default function Projects() {
  const { locale, messages: t } = useTranslation();
  const { projects } = usePortfolioSiteData(locale);

  const featuredProjects = projects.filter(
    (project) => project.featured || project.topics.includes('resume'),
  );

  return (
    <Container component="section" maxWidth="md" sx={{ py: 6 }}>
      <Stack spacing={4}>
        <Typography variant="h1" component="h1">
          {t.projects.title}
        </Typography>

        <Grid container spacing={3}>
          {featuredProjects.map((project) => (
            <ProjectCard key={project.slug} project={project} />
          ))}
        </Grid>
      </Stack>
    </Container>
  );
}

function ProjectSummary({ project }: { project: GithubProject }) {
  if (project.summary.length === 0) return null;

  return (
    <BulletList>
      {project.summary.slice(0, 3).map((bullet) => (
        <li key={bullet}>
          <Typography variant="body2">{bullet}</Typography>
        </li>
      ))}
    </BulletList>
  );
}

function ProjectTechnologies({ project }: { project: GithubProject }) {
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

function ProjectLinks({ project }: { project: GithubProject }) {
  const { messages: t } = useTranslation();

  return (
    <Stack direction="row" spacing={2}>
      {project.stars !== undefined && project.stars > 0 && (
        <Typography
          variant="body2"
          aria-label={`${project.stars} ${t.projects.stars}`}
        >
          ⭐ {project.stars}
        </Typography>
      )}
      {project.repoUrl && (
        <MuiLink
          href={project.repoUrl}
          target="_blank"
          rel="noreferrer"
          variant="body2"
        >
          {t.links.github}
        </MuiLink>
      )}
      {project.demoUrl && (
        <MuiLink
          href={project.demoUrl}
          target="_blank"
          rel="noreferrer"
          variant="body2"
        >
          {t.links.demo}
        </MuiLink>
      )}
    </Stack>
  );
}

function ProjectCard({ project }: { project: GithubProject }) {
  return (
    <Grid size={{ xs: 12, md: 6 }}>
      <Card component="article" variant="outlined">
        <CardContent>
          <Stack spacing={2}>
            <MuiLink
              component={Link}
              to={generatePath(routePaths.projectDetails, {
                slug: project.slug,
              })}
              variant="h3"
              underline="hover"
              sx={{ color: 'text.primary' }}
            >
              {project.title}
            </MuiLink>

            <ProjectSummary project={project} />
            <ProjectTechnologies project={project} />
            <ProjectLinks project={project} />
          </Stack>
        </CardContent>
      </Card>
    </Grid>
  );
}
