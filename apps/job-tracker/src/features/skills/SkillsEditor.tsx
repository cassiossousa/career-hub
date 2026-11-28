import { Box, Stack, Tab, Tabs, Typography } from '@mui/material';
import { useState } from 'react';
import {
  LoadingState,
  QueryErrorAlert,
} from '../../components/AsyncStatus/AsyncStatus';
import { useTranslation } from '../../i18n/Provider';
import {
  useSkillGroupLabels,
  useSkillGroups,
  useSkills,
} from '../../services/api/skills';
import { GroupsForm } from './GroupsForm';
import { LabelsForm } from './LabelsForm';
import { SkillsForm } from './SkillsForm';

export function SkillsEditor() {
  const { messages } = useTranslation();
  const [tab, setTab] = useState(0);
  const skillsQuery = useSkills();
  const groupsQuery = useSkillGroups();
  const groupLabelsQuery = useSkillGroupLabels();

  const pending =
    skillsQuery.isLoading ||
    groupsQuery.isLoading ||
    groupLabelsQuery.isLoading;
  if (pending) {
    return <LoadingState label={messages.common.loading} />;
  }

  const skills = skillsQuery.data?.skills;
  const groups = groupsQuery.data?.groups;
  const groupLabels = groupLabelsQuery.data?.groups;
  const failed = [skillsQuery, groupsQuery, groupLabelsQuery].find(
    (query) => query.isError,
  );
  if (
    skills === undefined ||
    groups === undefined ||
    groupLabels === undefined
  ) {
    if (failed !== undefined) {
      return (
        <QueryErrorAlert
          error={failed.error}
          subject={messages.skills.title}
          onRetry={() => {
            void skillsQuery.refetch();
            void groupsQuery.refetch();
            void groupLabelsQuery.refetch();
          }}
        />
      );
    }
    return <LoadingState label={messages.common.loading} />;
  }

  return (
    <Stack spacing={2}>
      <Typography component="h1" variant="h5">
        {messages.skills.title}
      </Typography>
      <Tabs
        value={tab}
        onChange={(_event, value: number) => {
          setTab(value);
        }}
        aria-label={messages.skills.title}
      >
        <Tab id="skills-tab-skills" label={messages.skills.title} />
        <Tab id="skills-tab-groups" label={messages.skills.tabGroups} />
        <Tab id="skills-tab-labels" label={messages.skills.labelsTitle} />
      </Tabs>
      <Box
        role="tabpanel"
        aria-labelledby="skills-tab-skills"
        hidden={tab !== 0}
      >
        {tab === 0 && (
          <SkillsForm
            skills={skills}
            groups={groups}
            groupLabels={groupLabels}
          />
        )}
      </Box>
      <Box
        role="tabpanel"
        aria-labelledby="skills-tab-groups"
        hidden={tab !== 1}
      >
        {tab === 1 && <GroupsForm groups={groups} />}
      </Box>
      <Box
        role="tabpanel"
        aria-labelledby="skills-tab-labels"
        hidden={tab !== 2}
      >
        {tab === 2 && (
          <LabelsForm
            skills={skills}
            groups={groups}
            groupLabels={groupLabels}
          />
        )}
      </Box>
    </Stack>
  );
}
