import { Stack } from '@mui/material';
import type { ReactNode } from 'react';

interface PageContainerProps {
  children: ReactNode;
  maxWidth?: number;
}

export function PageContainer({ children, maxWidth }: PageContainerProps) {
  return (
    <Stack spacing={2} sx={maxWidth === undefined ? undefined : { maxWidth }}>
      {children}
    </Stack>
  );
}
