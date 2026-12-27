import DeleteIcon from '@mui/icons-material/Delete';
import { IconButton, type SxProps, type Theme } from '@mui/material';
import { interpolate } from '../../i18n/interpolate';
import { useTranslation } from '../../i18n/Provider';

interface DeleteRowButtonProps {
  item?: string | undefined;
  index?: number | undefined;
  disabled?: boolean | undefined;
  title?: string | undefined;
  onClick: () => void;
  sx?: SxProps<Theme> | undefined;
  'data-agent-id'?: string | undefined;
}

export function DeleteRowButton({
  item,
  index = 0,
  disabled,
  title,
  onClick,
  sx,
  'data-agent-id': agentId,
}: DeleteRowButtonProps) {
  const { messages } = useTranslation();
  const trimmed = item?.trim() ?? '';
  const ariaLabel =
    item === undefined
      ? messages.common.delete
      : interpolate(messages.common.deleteItem, {
          item: trimmed === '' ? `${index + 1}` : trimmed,
        });
  return (
    <IconButton
      aria-label={ariaLabel}
      disabled={disabled}
      title={title}
      onClick={onClick}
      size="small"
      sx={sx}
      data-agent-id={agentId}
    >
      <DeleteIcon fontSize="small" />
    </IconButton>
  );
}
