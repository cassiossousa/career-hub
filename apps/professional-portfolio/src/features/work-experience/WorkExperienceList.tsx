import {
  Card,
  CardContent,
  Container,
  Grid,
  Stack,
  Typography,
} from '@mui/material';
import { BulletList } from '../../components/BulletList';
import type { WorkRole } from '../../services/portfolio/siteMappers';
import type { Translation } from '../../types/i18n';

export function WorkExperienceList({
  roles,
  t,
}: {
  roles: WorkRole[];
  t: Translation;
}) {
  return (
    <Container component="section" maxWidth="md" sx={{ py: 3 }}>
      <Stack spacing={5}>
        <Typography variant="h1" component="h1">
          {t.workExperience.title}
        </Typography>
        <Grid container spacing={3}>
          {roles.map((role) => (
            <RoleCard
              key={`${role.company}-${role.title}-${role.start ?? role.period}`}
              role={role}
            />
          ))}
        </Grid>
      </Stack>
    </Container>
  );
}

function RoleCard({ role }: { role: WorkRole }) {
  return (
    <Grid size={{ xs: 12, md: 6 }} sx={{ display: 'flex' }}>
      <Card variant="outlined" component="article" sx={{ width: '100%' }}>
        <CardContent>
          <Stack spacing={2} sx={{ height: '100%' }}>
            <Stack spacing={0.5}>
              <Typography
                variant="h3"
                component="h2"
                sx={{ color: 'primary.dark' }}
              >
                {role.company}
              </Typography>
              <Typography
                variant="h6"
                component="h3"
                sx={{ color: 'primary.main' }}
              >
                {role.title}
              </Typography>
              <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                {role.location && `${role.location} | `}
                {role.period}
              </Typography>
            </Stack>
            {role.bullets.length > 0 && (
              <BulletList paddingInlineStart={2}>
                {role.bullets.map((bullet) => (
                  <li key={bullet.line}>
                    <Typography variant="body2">{bullet.line}</Typography>
                  </li>
                ))}
              </BulletList>
            )}
          </Stack>
        </CardContent>
      </Card>
    </Grid>
  );
}
