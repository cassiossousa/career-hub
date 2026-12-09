import {
  LoadingState as UiLoadingState,
  type LoadingStateProps as UiLoadingStateProps,
  SkeletonGrid as UiSkeletonGrid,
  type SkeletonGridProps as UiSkeletonGridProps,
} from '@career-hub/ui/components';
import { useTranslation } from '../../i18n/Provider';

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
