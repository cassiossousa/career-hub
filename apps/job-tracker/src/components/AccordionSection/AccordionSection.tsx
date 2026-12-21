import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Box,
  Button,
  Typography,
} from '@mui/material';
import { type ReactNode, useState } from 'react';
import { useTranslation } from '../../i18n/Provider';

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
  const { messages } = useTranslation();
  const [expanded, setExpanded] = useState(defaultExpanded ?? false);

  return (
    <Accordion
      expanded={expanded}
      onChange={(_event, isExpanded) => {
        setExpanded(isExpanded);
      }}
      slotProps={{ transition: { unmountOnExit: true } }}
      data-agent-id="accordion"
    >
      <AccordionSummary expandIcon={<ExpandMoreIcon />}>
        <Typography>
          {title}
          {count !== undefined && (
            <Box
              component="span"
              sx={{ color: 'text.secondary', marginInlineStart: 0.5 }}
            >
              ({count})
            </Box>
          )}
        </Typography>
      </AccordionSummary>
      <AccordionDetails>
        {children}
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: 1 }}>
          <Button
            size="small"
            onClick={() => {
              setExpanded(false);
            }}
            data-agent-id="button-collapse"
          >
            {messages.common.collapse}
          </Button>
        </Box>
      </AccordionDetails>
    </Accordion>
  );
}
