import { EmptyState } from '@career-hub/ui/components';
import { Tab, Tabs } from '@mui/material';
import type { ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import { LoadingState } from '../../components/AsyncStatus/AsyncStatus';
import { useTranslation } from '../../i18n/Provider';
import { useApplication } from '../../services/api/applications';
import type { Application } from '../../services/types/application';
import { HubActivity } from './HubActivity';
import { HubContacts } from './HubContacts';
import { HubCoverLetter } from './HubCoverLetter';
import { HubInterviews } from './HubInterviews';
import { HubOffers } from './HubOffers';
import { HubOverview } from './HubOverview';
import { HubResume } from './HubResume';
import { QueryErrorState } from './HubUi';
import { useApplicationIdParam } from './useApplicationIdParam';

const HUB_TABS = [
  'overview',
  'resume',
  'coverLetter',
  'interviews',
  'contacts',
  'offers',
  'activity',
] as const;

type HubTab = (typeof HUB_TABS)[number];

function isHubTab(value: string | null): value is HubTab {
  return value !== null && (HUB_TABS as readonly string[]).includes(value);
}

function HubTabsBar({
  activeTab,
  onTabChange,
  tabLabels,
  ariaLabel,
}: {
  activeTab: HubTab;
  onTabChange: (next: HubTab) => void;
  tabLabels: Record<HubTab, string>;
  ariaLabel: string;
}) {
  return (
    <Tabs
      value={activeTab}
      onChange={(_, next: HubTab) => {
        onTabChange(next);
      }}
      variant="scrollable"
      scrollButtons="auto"
      allowScrollButtonsMobile
      aria-label={ariaLabel}
      sx={{ mb: 2 }}
      data-agent-id="tabs-aria-label"
    >
      {HUB_TABS.map((tab) => (
        <Tab
          key={tab}
          value={tab}
          id={`hub-tab-${tab}`}
          aria-controls={`hub-panel-${tab}`}
          label={tabLabels[tab]}
        />
      ))}
    </Tabs>
  );
}

function HubTabContent({
  activeTab,
  application,
}: {
  activeTab: HubTab;
  application: Application;
}) {
  const panels: Record<HubTab, () => ReactNode> = {
    overview: () => <HubOverview application={application} />,
    resume: () => <HubResume />,
    coverLetter: () => <HubCoverLetter application={application} />,
    interviews: () => <HubInterviews application={application} />,
    contacts: () => <HubContacts application={application} />,
    offers: () => <HubOffers application={application} />,
    activity: () => <HubActivity application={application} />,
  };
  return <>{panels[activeTab]()}</>;
}

function ApplicationHubGate({
  children,
}: {
  children: (application: Application) => ReactNode;
}) {
  const { messages } = useTranslation();
  const applicationId = useApplicationIdParam();
  const applicationQuery = useApplication(applicationId ?? 0, {
    enabled: applicationId !== null,
  });

  if (applicationId === null) {
    return <EmptyState title={messages.common.notFound} />;
  }
  if (applicationQuery.isLoading) {
    return <LoadingState label={messages.common.loading} />;
  }
  if (applicationQuery.error !== null) {
    return (
      <QueryErrorState
        query={applicationQuery}
        subject={messages.applications.title}
      />
    );
  }

  const application = applicationQuery.data;
  if (application === undefined) {
    return <EmptyState title={messages.common.notFound} />;
  }
  return <>{children(application)}</>;
}

export function ApplicationHub() {
  const { messages } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get('tab');
  const activeTab: HubTab = isHubTab(tabParam) ? tabParam : 'overview';

  return (
    <ApplicationHubGate>
      {(application) => (
        <>
          <HubTabsBar
            activeTab={activeTab}
            onTabChange={(next) => {
              setSearchParams({ tab: next });
            }}
            tabLabels={messages.applicationHub.tabs}
            ariaLabel={messages.applications.title}
          />
          <HubTabContent activeTab={activeTab} application={application} />
        </>
      )}
    </ApplicationHubGate>
  );
}
