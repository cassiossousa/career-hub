import type { ThemeMode } from '@career-hub/ui/theme';
import type { KeyboardEvent } from 'react';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getNavItems } from '../../app/routes';
import { useTranslation } from '../../i18n/Provider';
import { useApplicationTracker } from '../../services/api/applications';
import { useJobs } from '../../services/api/jobs';
import type { Application } from '../../services/types/application';
import type { Job } from '../../services/types/job';
import { useUIStore } from '../../store/uiStore';
import type { Translation } from '../../types/i18n';
import {
  buildPaletteEntries,
  filterPaletteEntries,
  moveActiveIndex,
  type PaletteActionSource,
  type PaletteApplicationSource,
  type PaletteEntry,
  type PaletteGroup,
  type PaletteJobSource,
  type PaletteSources,
} from './paletteModel';

function paletteActions(
  nav: Translation['navigation'],
  themeMode: ThemeMode,
): PaletteActionSource[] {
  return [
    { id: 'addJob', label: nav.addJob },
    {
      id: 'toggleTheme',
      label:
        themeMode === 'dark' ? nav.switchToLightMode : nav.switchToDarkMode,
    },
  ];
}

function jobSource(job: Job): PaletteJobSource {
  return {
    id: job.id,
    title: job.title,
    company: job.company,
    location: job.location,
    area: job.area,
  };
}

interface JobTitleResolver {
  titleForJob: (jobId: number) => string;
  companyForJob: (jobId: number) => string | null;
}

function applicationSource(
  application: Application,
  resolver: JobTitleResolver,
  statuses: Translation['applications']['status'],
): PaletteApplicationSource {
  return {
    id: application.id,
    title: resolver.titleForJob(application.jobId),
    company: resolver.companyForJob(application.jobId),
    statusLabel: statuses[application.status],
  };
}

function usePaletteSources(): PaletteSources {
  const { messages } = useTranslation();
  const themeMode = useUIStore((state) => state.themeMode);
  const jobsQuery = useJobs();
  const { applicationsQuery, titleForJob, companyForJob } =
    useApplicationTracker(messages.applications.jobFallback);

  return useMemo(() => {
    const resolver = { titleForJob, companyForJob };
    return {
      pages: getNavItems(messages.navigation),
      actions: paletteActions(messages.navigation, themeMode),
      jobs: (jobsQuery.data?.jobs ?? []).map(jobSource),
      applications: (applicationsQuery.data?.applications ?? []).map(
        (application) =>
          applicationSource(
            application,
            resolver,
            messages.applications.status,
          ),
      ),
    };
  }, [
    messages,
    themeMode,
    jobsQuery.data,
    applicationsQuery.data,
    titleForJob,
    companyForJob,
  ]);
}

function usePaletteRunner(): (entry: PaletteEntry) => void {
  const navigate = useNavigate();
  const closePalette = useUIStore((state) => state.closeCommandPalette);
  const openManualJobForm = useUIStore((state) => state.openManualJobForm);
  const toggleThemeMode = useUIStore((state) => state.toggleThemeMode);

  return (entry) => {
    const { target } = entry;
    if (target.type === 'navigate') {
      void navigate(target.path);
    } else if (target.action === 'addJob') {
      openManualJobForm();
    } else {
      toggleThemeMode();
    }
    closePalette();
  };
}

export interface PaletteSelection {
  query: string;
  onQueryChange: (value: string) => void;
  groups: PaletteGroup[];
  activeEntry: PaletteEntry | undefined;
  onSelectEntry: (entry: PaletteEntry) => void;
  onKeyDown: (event: KeyboardEvent<HTMLInputElement>) => void;
}

function usePaletteSelection(entries: PaletteEntry[]): PaletteSelection {
  const runEntry = usePaletteRunner();
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const groups = useMemo(
    () => filterPaletteEntries(entries, query),
    [entries, query],
  );
  const flatEntries = useMemo(
    () => groups.flatMap((group) => group.entries),
    [groups],
  );
  const activeEntry =
    flatEntries.length === 0
      ? undefined
      : flatEntries[activeIndex % flatEntries.length];

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const delta = event.key === 'ArrowDown' ? 1 : -1;
      setActiveIndex((index) =>
        moveActiveIndex(index, flatEntries.length, delta),
      );
      return;
    }
    if (event.key === 'Enter' && activeEntry !== undefined) {
      event.preventDefault();
      runEntry(activeEntry);
    }
  };

  return {
    query,
    onQueryChange: (value: string) => {
      setQuery(value);
      setActiveIndex(0);
    },
    groups,
    activeEntry,
    onSelectEntry: runEntry,
    onKeyDown,
  };
}

export function useCommandPalette(): PaletteSelection {
  const sources = usePaletteSources();
  const entries = useMemo(() => buildPaletteEntries(sources), [sources]);
  return usePaletteSelection(entries);
}
