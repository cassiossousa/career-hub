import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Box,
  Typography,
} from '@mui/material';
import type { ReactNode } from 'react';

interface AccordionSectionProps {
  title: string;
  count?: number | undefined;
  defaultExpanded?: boolean | undefined;
  children: ReactNode;
}

export function AccordionSection({
  title,
  count,
  defaultExpanded,
  children,
}: AccordionSectionProps) {
  return (
    <Accordion
      defaultExpanded={defaultExpanded}
      slotProps={{ transition: { unmountOnExit: true } }}
    >
      <AccordionSummary expandIcon={<ExpandMoreIcon />}>
        <Typography>
          {title}
          {count !== undefined && (
            <Box component="span" sx={{ color: 'text.secondary', ml: 0.5 }}>
              ({count})
            </Box>
          )}
        </Typography>
      </AccordionSummary>
      <AccordionDetails>{children}</AccordionDetails>
    </Accordion>
  );
}
