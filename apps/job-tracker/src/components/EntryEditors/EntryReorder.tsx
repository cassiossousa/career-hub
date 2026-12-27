import DragIndicatorIcon from '@mui/icons-material/DragIndicator';
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown';
import KeyboardArrowUpIcon from '@mui/icons-material/KeyboardArrowUp';
import { IconButton, Stack, useMediaQuery } from '@mui/material';
import {
  type Dispatch,
  type DragEvent,
  Fragment,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  type SetStateAction,
  useState,
} from 'react';
import { useTranslation } from '../../i18n/Provider';
import { DeleteRowButton } from '../DeleteRowButton/DeleteRowButton';

interface ReorderRowDragProps {
  onDragOver: (e: DragEvent) => void;
  onDragLeave: () => void;
  onDrop: (e: DragEvent) => void;
}

interface ReorderHandleProps {
  'aria-label': string;
  disabled: boolean | undefined;
  draggable: boolean;
  onDragStart: () => void;
  onDragEnd: () => void;
  onKeyDown: (e: ReactKeyboardEvent) => void;
}

export interface ReorderControls {
  isDropTarget: (index: number) => boolean;
  rowDragProps: (index: number) => ReorderRowDragProps;
  handleProps: (index: number) => ReorderHandleProps;
  moveBy: (index: number, delta: -1 | 1) => void;
  canMoveBy: (index: number, delta: -1 | 1) => boolean;
  moveUpLabel: string;
  moveDownLabel: string;
}

interface ReorderState {
  dragIndex: number | null;
  dropIndex: number | null;
  setDragIndex: Dispatch<SetStateAction<number | null>>;
  setDropIndex: Dispatch<SetStateAction<number | null>>;
  reset: () => void;
}

function rowDragPropsFor(
  index: number,
  state: ReorderState,
  move: (from: number, to: number) => void,
): ReorderRowDragProps {
  return {
    onDragOver: (e) => {
      e.preventDefault();
      if (state.dragIndex !== null) state.setDropIndex(index);
    },
    onDragLeave: () => {
      state.setDropIndex((current) => (current === index ? null : current));
    },
    onDrop: (e) => {
      e.preventDefault();
      if (state.dragIndex !== null) move(state.dragIndex, index);
      state.reset();
    },
  };
}

interface HandlePropsArgs {
  index: number;
  count: number;
  move: (from: number, to: number) => void;
  dragLabel: string;
  disabled: boolean | undefined;
  state: ReorderState;
}

function handleKeyMove(e: ReactKeyboardEvent, args: HandlePropsArgs) {
  const { index, count, move } = args;
  if (e.key === 'ArrowUp' && index > 0) {
    e.preventDefault();
    move(index, index - 1);
  } else if (e.key === 'ArrowDown' && index < count - 1) {
    e.preventDefault();
    move(index, index + 1);
  }
}

function handlePropsFor(args: HandlePropsArgs): ReorderHandleProps {
  const { index, dragLabel, disabled, state } = args;
  return {
    'aria-label': dragLabel,
    disabled,
    draggable: !disabled,
    onDragStart: () => {
      state.setDragIndex(index);
    },
    onDragEnd: state.reset,
    onKeyDown: (e) => {
      handleKeyMove(e, args);
    },
  };
}

export function useReorderControls(
  count: number,
  move: (from: number, to: number) => void,
  dragLabel: string,
  disabled?: boolean,
): ReorderControls {
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dropIndex, setDropIndex] = useState<number | null>(null);
  const reset = () => {
    setDragIndex(null);
    setDropIndex(null);
  };
  const state: ReorderState = {
    dragIndex,
    dropIndex,
    setDragIndex,
    setDropIndex,
    reset,
  };
  const { messages } = useTranslation();
  const canMoveBy = (index: number, delta: -1 | 1) =>
    delta === -1 ? index > 0 : index < count - 1;
  return {
    isDropTarget: (index) =>
      dropIndex === index && dragIndex !== null && dragIndex !== index,
    rowDragProps: (index) => rowDragPropsFor(index, state, move),
    handleProps: (index) =>
      handlePropsFor({ index, count, move, dragLabel, disabled, state }),
    moveBy: (index, delta) => {
      move(index, index + delta);
    },
    canMoveBy,
    moveUpLabel: messages.common.moveUp,
    moveDownLabel: messages.common.moveDown,
  };
}

interface ReorderableRowsProps<T> {
  items: readonly T[];
  keys: readonly string[];
  renderItem: (item: T, index: number) => ReactNode;
}

export function ReorderableRows<T>({
  items,
  keys,
  renderItem,
}: ReorderableRowsProps<T>) {
  return (
    <Stack component="ul" spacing={1} sx={{ listStyle: 'none', m: 0, p: 0 }}>
      {items.map((item, index) => (
        <Fragment key={keys[index]}>{renderItem(item, index)}</Fragment>
      ))}
    </Stack>
  );
}

interface ReorderableRowProps {
  index: number;
  controls: ReorderControls;
  disabled?: boolean | undefined;
  wrap?: boolean | undefined;
  onRemove: () => void;
  children: ReactNode;
}

interface MoveButtonsProps {
  index: number;
  controls: ReorderControls;
  disabled: boolean | undefined;
}

// Touchscreens can't HTML5-drag; these buttons give coarse pointers the
// same reorder affordance the drag handle and arrow keys provide elsewhere.
function MoveButtons({ index, controls, disabled }: MoveButtonsProps) {
  return (
    <Stack direction="column" sx={{ alignSelf: 'center' }}>
      <IconButton
        size="small"
        aria-label={controls.moveUpLabel}
        data-agent-id={`move-up-button-${index}`}
        disabled={disabled === true || !controls.canMoveBy(index, -1)}
        onClick={() => {
          controls.moveBy(index, -1);
        }}
      >
        <KeyboardArrowUpIcon fontSize="small" />
      </IconButton>
      <IconButton
        size="small"
        aria-label={controls.moveDownLabel}
        data-agent-id={`move-down-button-${index}`}
        disabled={disabled === true || !controls.canMoveBy(index, 1)}
        onClick={() => {
          controls.moveBy(index, 1);
        }}
      >
        <KeyboardArrowDownIcon fontSize="small" />
      </IconButton>
    </Stack>
  );
}

export function ReorderableRow({
  index,
  controls,
  disabled,
  wrap,
  onRemove,
  children,
}: ReorderableRowProps) {
  const coarsePointer = useMediaQuery('(pointer: coarse)');
  return (
    <Stack
      component="li"
      direction="row"
      spacing={1}
      sx={{
        flexWrap: wrap ? 'wrap' : 'nowrap',
        alignItems: 'center',
        borderRadius: 1,
        bgcolor: controls.isDropTarget(index) ? 'action.hover' : 'transparent',
      }}
      {...controls.rowDragProps(index)}
    >
      <IconButton
        {...controls.handleProps(index)}
        size="small"
        sx={{ cursor: 'grab' }}
      >
        <DragIndicatorIcon fontSize="small" />
      </IconButton>
      {coarsePointer && (
        <MoveButtons index={index} controls={controls} disabled={disabled} />
      )}
      {children}
      <DeleteRowButton
        disabled={disabled}
        onClick={onRemove}
        // Pins the button to the row's end when wrapped fields leave it
        // alone on the last line.
        sx={{ marginInlineStart: 'auto' }}
        data-agent-id={`remove-button-${index}`}
      />
    </Stack>
  );
}
