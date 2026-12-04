import { Box, Stack, Tab, Tabs, Typography } from '@mui/material';
import { useState } from 'react';
import { LoadingState } from '../../components/AsyncStatus/AsyncStatus';
import { QueryErrorAlert } from '../../components/AsyncStatus/QueryStatus';
import { useTranslation } from '../../i18n/Provider';
import {
  useSkillGroupLabels,
  useSkillGroups,
  useSkills,
} from '../../services/api/skills';
import type {
  Skill,
  SkillGroupDefinition,
  SkillGroupLabels,
} from '../../services/types/skills';
import { GroupsForm } from './GroupsForm';
import { LabelsForm } from './LabelsForm';
import { SkillsForm } from './SkillsForm';

interface SkillsEditorData {
  skills: Skill[];
  groups: SkillGroupDefinition[];
  groupLabels: SkillGroupLabels[];
}

function toSkillsData(
  skillsPage: { skills: Skill[] } | undefined,
  groupsPage: { groups: SkillGroupDefinition[] } | undefined,
  labelsPage: { groups: SkillGroupLabels[] } | undefined,
): SkillsEditorData | undefined {
  if (
    skillsPage === undefined ||
    groupsPage === undefined ||
    labelsPage === undefined
  ) {
    return undefined;
  }
  return {
    skills: skillsPage.skills,
    groups: groupsPage.groups,
    groupLabels: labelsPage.groups,
  };
}

function useSkillsEditorData() {
  const skillsQuery = useSkills();
  const groupsQuery = useSkillGroups();
  const groupLabelsQuery = useSkillGroupLabels();
  const queries = [skillsQuery, groupsQuery, groupLabelsQuery];
  const pending = queries.some((query) => query.isLoading);
  const failed = queries.find((query) => query.isError);
  const data = toSkillsData(
    skillsQuery.data,
    groupsQuery.data,
    groupLabelsQuery.data,
  );
  const retry = () => {
    void skillsQuery.refetch();
    void groupsQuery.refetch();
    void groupLabelsQuery.refetch();
  };
  return { pending, failed, data, retry };
}

function TabPanel({
  id,
  tab,
  index,
  children,
}: {
  id: string;
  tab: number;
  index: number;
  children: React.ReactNode;
}) {
  return (
    <Box role="tabpanel" aria-labelledby={id} hidden={tab !== index}>
      {tab === index ? children : null}
    </Box>
  );
}

function SkillsTabs({
  tab,
  onTabChange,
}: {
  tab: number;
  onTabChange: (tab: number) => void;
}) {
  const { messages } = useTranslation();
  return (
    <Tabs
      value={tab}
      onChange={(_event, value: number) => {
        onTabChange(value);
      }}
      aria-label={messages.skills.title}
      data-agent-id="tabs-title"
    >
      <Tab id="skills-tab-skills" label={messages.skills.title} />
      <Tab id="skills-tab-groups" label={messages.skills.tabGroups} />
      <Tab id="skills-tab-labels" label={messages.skills.labelsTitle} />
    </Tabs>
  );
}

function SkillsEditorTabs({
  tab,
  onTabChange,
  data,
}: {
  tab: number;
  onTabChange: (tab: number) => void;
  data: SkillsEditorData;
}) {
  const { messages } = useTranslation();
  return (
    <Stack spacing={2}>
      <Typography component="h1" variant="h5">
        {messages.skills.title}
      </Typography>
      <SkillsTabs tab={tab} onTabChange={onTabChange} />
      <TabPanel id="skills-tab-skills" tab={tab} index={0}>
        <SkillsForm
          skills={data.skills}
          groups={data.groups}
          groupLabels={data.groupLabels}
        />
      </TabPanel>
      <TabPanel id="skills-tab-groups" tab={tab} index={1}>
        <GroupsForm groups={data.groups} />
      </TabPanel>
      <TabPanel id="skills-tab-labels" tab={tab} index={2}>
        <LabelsForm
          skills={data.skills}
          groups={data.groups}
          groupLabels={data.groupLabels}
        />
      </TabPanel>
    </Stack>
  );
}

export function SkillsEditor() {
  const { messages } = useTranslation();
  const [tab, setTab] = useState(0);
  const { pending, failed, data, retry } = useSkillsEditorData();

  if (pending) {
    return <LoadingState label={messages.common.loading} />;
  }
  if (data === undefined) {
    if (failed !== undefined) {
      return (
        <QueryErrorAlert
          error={failed.error}
          subject={messages.skills.title}
          onRetry={retry}
        />
      );
    }
    return <LoadingState label={messages.common.loading} />;
  }
  return <SkillsEditorTabs tab={tab} onTabChange={setTab} data={data} />;
}
