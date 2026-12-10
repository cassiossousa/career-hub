import { ErrorState, errorMessage } from '@career-hub/ui/components';
import type { ReactNode } from 'react';
import { useTranslation } from '../../i18n/Provider';
import { isApiError, isUnreachableError } from '../../services/api/client';
import type { Translation } from '../../types/i18n';
import { LoadingState } from './AsyncStatus';

function describeQueryError(
  error: unknown,
  messages: Translation,
): { message: string; detail?: string } {
  const detail = errorMessage(error);
  if (isApiError(error) && error.code.toLowerCase() === 'unauthorized') {
    return { message: messages.common.errors.unauthorized, detail };
  }
  if (isUnreachableError(error)) {
    return { message: messages.common.errors.unreachable, detail };
  }
  return { message: detail };
}

interface QueryErrorAlertProps {
  error: unknown;
  subject?: string | undefined;
  onRetry?: (() => void) | undefined;
}

export function QueryErrorAlert({
  error,
  subject,
  onRetry,
}: QueryErrorAlertProps) {
  const { messages } = useTranslation();
  const { message, detail } = describeQueryError(error, messages);

  return (
    <ErrorState
      subject={subject}
      message={message}
      detail={detail}
      retryLabel={messages.common.retry}
      onRetry={onRetry}
    />
  );
}

export interface QueryLike<T> {
  data: T | undefined;
  isLoading: boolean;
  isError: boolean;
  error: unknown;
  refetch: () => unknown;
}

interface QueryGateProps<T> {
  query: QueryLike<T>;
  subject?: string | undefined;
  isEmpty?: (data: T) => boolean;
  empty: ReactNode;
  loading?: ReactNode;
  children: (data: T) => ReactNode;
}

interface QueryGateDataProps<T> {
  query: QueryLike<T>;
  isEmpty?: ((data: T) => boolean) | undefined;
  empty: ReactNode;
  children: (data: T) => ReactNode;
}

function QueryGateData<T>({
  query,
  isEmpty,
  empty,
  children,
}: QueryGateDataProps<T>) {
  const data = query.data;
  if (data === undefined || isEmpty?.(data)) {
    return <>{empty}</>;
  }
  return <>{children(data)}</>;
}

export function QueryGate<T>({
  query,
  subject,
  isEmpty,
  empty,
  loading,
  children,
}: QueryGateProps<T>) {
  const { messages } = useTranslation();

  if (query.isLoading) {
    return <>{loading ?? <LoadingState label={messages.common.loading} />}</>;
  }

  if (query.isError) {
    return (
      <QueryErrorAlert
        error={query.error}
        subject={subject}
        onRetry={() => void query.refetch()}
      />
    );
  }

  return (
    <QueryGateData query={query} isEmpty={isEmpty} empty={empty}>
      {children}
    </QueryGateData>
  );
}
