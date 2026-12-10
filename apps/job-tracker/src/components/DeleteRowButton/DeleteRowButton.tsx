import DeleteIcon from '@mui/icons-material/Delete';
import { IconButton } from '@mui/material';
import { interpolate } from '../../i18n/interpolate';
import { useTranslation } from '../../i18n/Provider';

interface DeleteRowButtonProps {
  item?: string | undefined;
  index?: number | undefined;
  disabled?: boolean | undefined;
  title?: string | undefined;
  onClick: () => void;
  'data-agent-id'?: string | undefined;
}

export function DeleteRowButton({
  item,
  index = 0,
  disabled,
  title,
  onClick,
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
      data-agent-id={agentId}
    >
      <DeleteIcon fontSize="small" />
    </IconButton>
  );
}
