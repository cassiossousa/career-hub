import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Skeleton,
  Stack,
  Typography,
} from '@mui/material';
import type { ReactNode } from 'react';

export interface LoadingStateProps {
  /** Optional visible text beside the spinner. */
  label?: string | undefined;
  /** Accessible name for the status region when no visible label is shown. */
  ariaLabel: string;
}

export function LoadingState({ label, ariaLabel }: LoadingStateProps) {
  return (
    <Box
      role="status"
      aria-live="polite"
      sx={{ display: 'flex', justifyContent: 'center', p: 3 }}
    >
      <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
        <CircularProgress size={20} aria-label={label || ariaLabel} />
        {label !== undefined && label !== '' && (
          <Typography variant="body2" color="text.secondary">
            {label}
          </Typography>
        )}
      </Stack>
    </Box>
  );
}

export interface ErrorStateProps {
  message: string;
  subject?: string | undefined;
  detail?: string | undefined;
  onRetry?: (() => void) | undefined;
  retryLabel?: string | undefined;
}

export function ErrorState({
  message,
  subject,
  detail,
  onRetry,
  retryLabel,
}: ErrorStateProps) {
  return (
    <Alert
      severity="error"
      action={
        onRetry ? (
          <Button
            color="inherit"
            size="small"
            onClick={onRetry}
            data-agent-id="button-retry-label"
          >
            {retryLabel}
          </Button>
        ) : undefined
      }
    >
      <Stack spacing={0.5}>
        {subject !== undefined && (
          <Typography variant="subtitle2" component="div">
            {subject}
          </Typography>
        )}
        <Typography variant="body2" component="div">
          {message}
        </Typography>
        {detail !== undefined && detail !== message && (
          <Typography
            variant="caption"
            component="div"
            sx={{ opacity: 0.8, overflowWrap: 'anywhere' }}
          >
            {detail}
          </Typography>
        )}
      </Stack>
    </Alert>
  );
}

export interface SkeletonGridProps {
  count?: number | undefined;
  variant?: 'card' | 'row' | undefined;
  ariaLabel: string;
}

export function SkeletonGrid({
  count = 4,
  variant = 'card',
  ariaLabel,
}: SkeletonGridProps) {
  const items = Array.from({ length: count }, (_, i) => i);

  return (
    <Box
      role="status"
      aria-label={ariaLabel}
      sx={{
        display: 'grid',
        gap: 2,
        gridTemplateColumns:
          variant === 'card'
            ? { xs: '1fr', sm: 'repeat(2, 1fr)', md: 'repeat(3, 1fr)' }
            : '1fr',
      }}
    >
      {items.map((i) =>
        variant === 'card' ? (
          <Box key={i} sx={{ p: 2 }}>
            <Skeleton variant="text" width="60%" />
            <Skeleton variant="text" width="40%" />
            <Skeleton variant="text" width="80%" />
          </Box>
        ) : (
          <Stack
            key={i}
            direction="row"
            spacing={2}
            sx={{ alignItems: 'center', p: 1 }}
          >
            <Skeleton variant="circular" width={40} height={40} />
            <Box sx={{ flex: 1 }}>
              <Skeleton variant="text" width="50%" />
              <Skeleton variant="text" width="30%" />
            </Box>
          </Stack>
        ),
      )}
    </Box>
  );
}

export interface EmptyStateProps {
  title: string;
  description?: string | undefined;
  action?: ReactNode;
  icon?: ReactNode;
}

export function EmptyState({
  title,
  description,
  action,
  icon,
}: EmptyStateProps) {
  return (
    <Box sx={{ textAlign: 'center', py: 4, px: 2 }}>
      {icon != null && (
        <Box sx={{ color: 'text.secondary', mb: 1 }}>{icon}</Box>
      )}
      <Typography variant="subtitle1" gutterBottom>
        {title}
      </Typography>
      {description ? (
        <Typography variant="body2" color="text.secondary">
          {description}
        </Typography>
      ) : null}
      {action != null && <Box sx={{ mt: 2 }}>{action}</Box>}
    </Box>
  );
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
