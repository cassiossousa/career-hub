import AssignmentIcon from '@mui/icons-material/Assignment';
import DashboardIcon from '@mui/icons-material/Dashboard';
import SendIcon from '@mui/icons-material/Send';
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  type SvgIconProps,
  Typography,
} from '@mui/material';
import { type ComponentType, useState } from 'react';
import { interpolate } from '../../i18n/interpolate';
import { useTranslation } from '../../i18n/Provider';
import { useUIStore } from '../../store/uiStore';

type StepIcon = ComponentType<SvgIconProps>;

const STEPS = [
  { id: 'welcome', icon: DashboardIcon },
  { id: 'pipeline', icon: AssignmentIcon },
  { id: 'apply', icon: SendIcon },
] as const;
const LAST_STEP = STEPS.length - 1;

function OnboardingStep({
  icon: Icon,
  title,
  body,
}: {
  icon: StepIcon;
  title: string;
  body: string;
}) {
  return (
    <Box sx={{ textAlign: 'center', py: 2 }}>
      <Icon sx={{ fontSize: 48, color: 'primary.main', mb: 2 }} />
      <Typography variant="h6" gutterBottom>
        {title}
      </Typography>
      <Typography variant="body2" color="text.secondary">
        {body}
      </Typography>
    </Box>
  );
}

interface DialogActionsProps {
  step: number;
  isLast: boolean;
  onBack: () => void;
  onNext: () => void;
  onFinish: () => void;
}

function OnboardingActions({
  step,
  isLast,
  onBack,
  onNext,
  onFinish,
}: DialogActionsProps) {
  const { messages } = useTranslation();
  const onboarding = messages.onboarding;
  return (
    <DialogActions>
      <Button onClick={onFinish} data-agent-id="onboarding-skip">
        {onboarding.skip}
      </Button>
      {step > 0 && (
        <Button onClick={onBack} data-agent-id="onboarding-back">
          {messages.common.back}
        </Button>
      )}
      {isLast ? (
        <Button
          variant="contained"
          onClick={onFinish}
          data-agent-id="onboarding-finish"
        >
          {onboarding.getStarted}
        </Button>
      ) : (
        <Button
          variant="contained"
          onClick={onNext}
          data-agent-id="onboarding-next"
        >
          {onboarding.next}
        </Button>
      )}
    </DialogActions>
  );
}

function OnboardingContent({ step }: { step: number }) {
  const { messages } = useTranslation();
  const onboarding = messages.onboarding;
  const stepDef = STEPS[step] ?? STEPS[0];
  const current = onboarding.steps[stepDef.id];
  const Icon = stepDef.icon;
  return (
    <DialogContent>
      <OnboardingStep icon={Icon} title={current.title} body={current.body} />
      <Typography variant="caption" color="text.secondary">
        {interpolate(onboarding.stepLabel, {
          current: String(step + 1),
          total: String(STEPS.length),
        })}
      </Typography>
    </DialogContent>
  );
}

export function OnboardingDialog() {
  const { messages } = useTranslation();
  const onboarding = messages.onboarding;
  const completed = useUIStore((state) => state.onboardingCompleted);
  const completeOnboarding = useUIStore((state) => state.completeOnboarding);
  const [step, setStep] = useState(0);

  if (completed) return null;

  const isLast = step >= LAST_STEP;

  return (
    <Dialog
      open
      onClose={() => {
        completeOnboarding();
      }}
      aria-label={onboarding.dialogLabel}
      maxWidth="xs"
      fullWidth
    >
      <DialogTitle>{onboarding.dialogLabel}</DialogTitle>
      <OnboardingContent step={step} />
      <OnboardingActions
        step={step}
        isLast={isLast}
        onBack={() => {
          setStep((s) => s - 1);
        }}
        onNext={() => {
          setStep((s) => s + 1);
        }}
        onFinish={() => {
          completeOnboarding();
        }}
      />
    </Dialog>
  );
}
