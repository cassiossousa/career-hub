import { Chip, Container, Grid, Link, Stack, Typography } from '@mui/material';
import { Link as RouterLink, useParams } from 'react-router-dom';
import { routePaths } from '../../app/routePaths';
import { useTranslation } from '../../i18n/Provider';
import { usePortfolioSiteData } from '../../services/portfolio/siteData';
import type { GithubProject } from '../../types/portfolioSite';

function Section({ title, items }: { title: string; items: string[] }) {
  if (items.length === 0) return null;

  return (
    <Stack component="section" spacing={1.5}>
      <Typography variant="h3" component="h2">
        {title}
      </Typography>
      <ul>
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </Stack>
  );
}

function ProjectSummary({ project }: { project: GithubProject }) {
  if (project.summary.length === 0) return null;

  return (
    <ul>
      {project.summary.map((bullet) => (
        <li key={bullet}>{bullet}</li>
      ))}
    </ul>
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
    <Stack direction="row" spacing={3}>
      <Link
        href={project.repoUrl}
        target="_blank"
        rel="noopener noreferrer"
        variant="body2"
      >
        {t.links.github}
      </Link>
      {project.demoUrl && (
        <Link
          href={project.demoUrl}
          target="_blank"
          rel="noopener noreferrer"
          variant="body2"
        >
          {t.links.liveDemo}
        </Link>
      )}
    </Stack>
  );
}

function ProjectHeader({ project }: { project: GithubProject }) {
  return (
    <Stack component="header" spacing={2}>
      <Typography variant="h1" component="h1">
        {project.title}
      </Typography>
      {project.description && (
        <Typography variant="h6" component="p">
          {project.description}
        </Typography>
      )}
      <ProjectSummary project={project} />
      <ProjectTechnologies project={project} />
      <ProjectLinks project={project} />
    </Stack>
  );
}

function ProjectArticle({ project }: { project: GithubProject }) {
  const { messages: t } = useTranslation();

  return (
    <Container component="article" maxWidth="md" sx={{ py: 6 }}>
      <Stack spacing={5}>
        <ProjectHeader project={project} />
        <Section title={t.projects.highlights} items={project.highlights} />
      </Stack>
    </Container>
  );
}

export default function ProjectDetails() {
  const { slug } = useParams();
  const { locale, messages: t } = useTranslation();
  const { projects } = usePortfolioSiteData(locale);
  const project = projects.find((entry) => entry.slug === slug) ?? null;

  if (!project) {
    return (
      <Container component="section" maxWidth="md" sx={{ py: 6 }}>
        <Stack spacing={2}>
          <Typography variant="h1" component="h1">
            {t.projects.notFound}
          </Typography>
          <Link
            component={RouterLink}
            to={routePaths.projects}
            underline="always"
          >
            {t.projects.backToProjects}
          </Link>
        </Stack>
      </Container>
    );
  }

  return <ProjectArticle project={project} />;
}
