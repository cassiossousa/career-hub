import { Container, Typography } from '@mui/material';

interface ContentUnavailableProps {
  message: string;
}

export function ContentUnavailable({ message }: ContentUnavailableProps) {
  return (
    <Container component="section" maxWidth="md" sx={{ py: 6 }}>
      <Typography>{message}</Typography>
    </Container>
  );
}
