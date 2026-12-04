import { useState } from 'react';
import { ApplicationStatusSelect } from '../../components/ApplicationStatusSelect/ApplicationStatusSelect';
import {
  type Application,
  type ApplicationStatus,
  type ApplicationUpdate,
  TERMINAL_APPLICATION_STATUSES,
} from '../../services/types/application';
import { AdvanceApplicationDialog } from './AdvanceApplicationDialog';
import { buildAdvanceUpdate } from './applicationActions';

interface AdvanceTargetDialogProps {
  pendingTarget: ApplicationStatus | null;
  title: string;
  application: Application;
  applyUpdate: (data: ApplicationUpdate) => void;
  onClose: () => void;
}

function AdvanceTargetDialog({
  pendingTarget,
  title,
  application,
  applyUpdate,
  onClose,
}: AdvanceTargetDialogProps) {
  return (
    <AdvanceApplicationDialog
      open={pendingTarget !== null}
      title={title}
      target={pendingTarget ?? 'rejected'}
      onConfirm={(reason) => {
        onClose();
        if (pendingTarget === null) return;
        const data = buildAdvanceUpdate(application, pendingTarget, { reason });
        if (data !== null) applyUpdate(data);
      }}
      onCancel={onClose}
    />
  );
}

export function StatusAdvanceControl({
  application,
  title,
  applyUpdate,
}: {
  application: Application;
  title: string;
  applyUpdate: (data: ApplicationUpdate) => void;
}) {
  const [pendingTarget, setPendingTarget] = useState<ApplicationStatus | null>(
    null,
  );

  const requestStatus = (target: ApplicationStatus) => {
    if (target === application.status) return;
    if (TERMINAL_APPLICATION_STATUSES.has(target)) {
      setPendingTarget(target);
      return;
    }
    const data = buildAdvanceUpdate(application, target);
    if (data !== null) applyUpdate(data);
  };

  return (
    <>
      <ApplicationStatusSelect
        value={application.status}
        sx={{ maxWidth: 240 }}
        onChange={requestStatus}
        data-agent-id="application-status-select"
      />
      <AdvanceTargetDialog
        pendingTarget={pendingTarget}
        title={title}
        application={application}
        applyUpdate={applyUpdate}
        onClose={() => {
          setPendingTarget(null);
        }}
      />
    </>
  );
}
