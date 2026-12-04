import { Card, CardContent, Stack } from '@mui/material';
import type { FormEvent, ReactNode } from 'react';

interface FormCardProps {
  onSubmit: (event: FormEvent) => void;
  label: string;
  children: ReactNode;
  'data-agent-id'?: string | undefined;
}

export function FormCard({
  onSubmit,
  label,
  children,
  'data-agent-id': agentId,
}: FormCardProps) {
  return (
    <Card>
      <CardContent>
        <form
          aria-label={label}
          onSubmit={onSubmit}
          data-agent-id={agentId ?? 'form'}
        >
          <Stack spacing={2}>{children}</Stack>
        </form>
      </CardContent>
    </Card>
  );
}
