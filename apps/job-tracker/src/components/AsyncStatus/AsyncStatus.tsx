import {
  type EmptyStateProps,
  type ErrorStateProps,
  EmptyState as UiEmptyState,
  ErrorState as UiErrorState,
  LoadingState as UiLoadingState,
  type LoadingStateProps as UiLoadingStateProps,
  SkeletonGrid as UiSkeletonGrid,
  type SkeletonGridProps as UiSkeletonGridProps,
  errorMessage as uiErrorMessage,
} from '@career-hub/ui/components';
import { useTranslation } from '../../i18n/Provider';

export function EmptyState(props: EmptyStateProps) {
  return <UiEmptyState {...props} />;
}

export function ErrorState(props: ErrorStateProps) {
  return <UiErrorState {...props} />;
}

export function errorMessage(error: unknown): string {
  return uiErrorMessage(error);
}

export function LoadingState({
  label,
}: {
  label?: UiLoadingStateProps['label'];
}) {
  const { messages } = useTranslation();
  return <UiLoadingState label={label} ariaLabel={messages.common.loading} />;
}

export function SkeletonGrid({
  count,
  variant,
}: {
  count?: UiSkeletonGridProps['count'];
  variant?: UiSkeletonGridProps['variant'];
}) {
  const { messages } = useTranslation();
  return (
    <UiSkeletonGrid
      count={count}
      variant={variant}
      ariaLabel={messages.common.loading}
    />
  );
}
