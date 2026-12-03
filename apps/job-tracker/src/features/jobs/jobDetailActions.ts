import { useNavigate } from 'react-router-dom';
import { routePaths } from '../../app/routePaths';
import {
  useCreateApplication,
  useUpdateApplication,
} from '../../services/api/applications';
import { useEnqueueApplyRun } from '../../services/api/applyRuns';
import type { Application } from '../../services/types/application';
import type { Job } from '../../services/types/job';

export interface JobActions {
  isCreating: boolean;
  isUpdating: boolean;
  isEnqueuePending: boolean;
  saveForLater: () => void;
  almostApply: () => void;
  markAsApplied: () => void;
}

interface JobActionDeps {
  job: Job;
  existingApplication: Application | undefined;
  onCreateError: () => void;
  setConfirmApplied: (open: boolean) => void;
  createApplication: ReturnType<typeof useCreateApplication>['mutate'];
  updateApplication: ReturnType<typeof useUpdateApplication>['mutate'];
  enqueueApply: ReturnType<typeof useEnqueueApplyRun>['mutate'];
  navigate: ReturnType<typeof useNavigate>;
}

function enqueueRunOrOpenApplication(
  applicationId: number,
  enqueueApply: JobActionDeps['enqueueApply'],
  navigate: JobActionDeps['navigate'],
) {
  enqueueApply(applicationId, {
    onSuccess: (run) => {
      void navigate(routePaths.applyRun(String(run.id)));
    },
    onError: () => {
      void navigate(routePaths.applicationDetail(String(applicationId)));
    },
  });
}

function saveJobForLater(deps: JobActionDeps) {
  deps.createApplication(
    { jobId: deps.job.id, status: 'saved' },
    { onError: deps.onCreateError },
  );
}

function almostApplyJob(deps: JobActionDeps) {
  deps.createApplication(
    { jobId: deps.job.id, status: 'saved' },
    {
      onError: deps.onCreateError,
      onSuccess: (application) => {
        enqueueRunOrOpenApplication(
          application.id,
          deps.enqueueApply,
          deps.navigate,
        );
      },
    },
  );
}

function markApplicationApplied(deps: JobActionDeps) {
  deps.setConfirmApplied(false);
  if (deps.existingApplication === undefined) {
    deps.createApplication(
      {
        jobId: deps.job.id,
        status: 'applied',
        appliedAt: new Date().toISOString().slice(0, 10),
      },
      { onError: deps.onCreateError },
    );
    return;
  }
  deps.updateApplication({
    id: deps.existingApplication.id,
    data: {
      status: 'applied',
      appliedAt:
        deps.existingApplication.appliedAt ??
        new Date().toISOString().slice(0, 10),
    },
  });
}

export function useJobActions(
  job: Job,
  existingApplication: Application | undefined,
  onCreateError: () => void,
  setConfirmApplied: (open: boolean) => void,
): JobActions {
  const navigate = useNavigate();
  const { mutate: createApplication, isPending: isCreating } =
    useCreateApplication();
  const { mutate: updateApplication, isPending: isUpdating } =
    useUpdateApplication();
  const { mutate: enqueueApply, isPending: isEnqueuePending } =
    useEnqueueApplyRun();

  const deps: JobActionDeps = {
    job,
    existingApplication,
    onCreateError,
    setConfirmApplied,
    createApplication,
    updateApplication,
    enqueueApply,
    navigate,
  };

  return {
    isCreating,
    isUpdating,
    isEnqueuePending,
    saveForLater: () => {
      saveJobForLater(deps);
    },
    almostApply: () => {
      almostApplyJob(deps);
    },
    markAsApplied: () => {
      markApplicationApplied(deps);
    },
  };
}
