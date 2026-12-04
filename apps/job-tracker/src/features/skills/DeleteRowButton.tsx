import DeleteIcon from '@mui/icons-material/Delete';
import { IconButton } from '@mui/material';
import { interpolate } from '../../i18n/interpolate';
import { useTranslation } from '../../i18n/Provider';

interface DeleteRowButtonProps {
  item: string;
  index: number;
  disabled?: boolean | undefined;
  title?: string | undefined;
  onClick: () => void;
  'data-agent-id'?: string | undefined;
}

export function DeleteRowButton({
  item,
  index,
  disabled,
  title,
  onClick,
  'data-agent-id': agentId,
}: DeleteRowButtonProps) {
  const { messages } = useTranslation();
  const trimmed = item.trim();
  return (
    <IconButton
      aria-label={interpolate(messages.common.deleteItem, {
        item: trimmed === '' ? `${index + 1}` : trimmed,
      })}
      disabled={disabled}
      title={title}
      onClick={onClick}
      size="small"
      data-agent-id={agentId ?? 'delete-row-button'}
    >
      <DeleteIcon fontSize="small" />
    </IconButton>
  );
}
