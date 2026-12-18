import { IconButton, Menu, MenuItem, SvgIcon } from '@mui/material';
import { useState } from 'react';
import type { ResumePdfMarginLabels } from './types';

function MoreVertGlyph() {
  return (
    <SvgIcon>
      <path d="M12 8c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm0 2c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0 6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z" />
    </SvgIcon>
  );
}

/**
 * Overflow menu for infrequent viewer actions. Currently holds only the
 * margin reset; rendered only when the consumer passes margin labels.
 */
export function ViewerOverflowMenu({
  labels,
  disabled,
  onReset,
}: {
  labels: ResumePdfMarginLabels;
  disabled: boolean;
  onReset: () => void;
}) {
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
  const open = anchorEl !== null;
  const close = () => {
    setAnchorEl(null);
  };
  return (
    <>
      <IconButton
        size="small"
        aria-label={labels.menu}
        aria-haspopup="menu"
        aria-expanded={open}
        data-agent-id="viewer-overflow-menu"
        onClick={(event) => {
          setAnchorEl(event.currentTarget);
        }}
      >
        <MoreVertGlyph />
      </IconButton>
      <Menu
        anchorEl={anchorEl}
        open={open}
        onClose={close}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
      >
        <MenuItem
          disabled={disabled}
          data-agent-id="margins-reset"
          onClick={() => {
            onReset();
            close();
          }}
        >
          {labels.reset}
        </MenuItem>
      </Menu>
    </>
  );
}
