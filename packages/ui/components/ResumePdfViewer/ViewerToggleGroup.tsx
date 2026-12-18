import {
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import { type ReactNode, useState } from 'react';

export type ViewerToggleLabels<T extends string> = { group: string } & Record<
  T,
  string
>;

interface ViewerToggleGroupProps<T extends string> {
  options: readonly T[];
  labels: ViewerToggleLabels<T>;
  value: T;
  onChange: (value: T) => void;
  'data-agent-id'?: string | undefined;
  /** Prefix for per-option ids: `${idPrefix}-${option}` on each button and
      `${idPrefix}-toggle` on the inner ToggleButtonGroup. */
  idPrefix: string;
}

function ViewerToggleGroup<T extends string>({
  options,
  labels,
  value,
  onChange,
  'data-agent-id': agentId,
  idPrefix,
}: ViewerToggleGroupProps<T>) {
  return (
    <Stack
      direction="row"
      spacing={0.5}
      role="group"
      aria-label={labels.group}
      data-agent-id={agentId}
      sx={{ alignItems: 'center' }}
    >
      {/* Visible caption keeps the group's scope obvious next to other
          toolbar controls. */}
      <Typography variant="caption" sx={{ color: 'text.secondary' }}>
        {labels.group}
      </Typography>
      <ToggleButtonGroup
        exclusive
        size="small"
        value={value}
        data-agent-id={`${idPrefix}-toggle`}
        onChange={(_event, next: T | null) => {
          if (next !== null) onChange(next);
        }}
      >
        {options.map((option) => (
          <ToggleButton
            key={option}
            value={option}
            data-agent-id={`${idPrefix}-${option}`}
          >
            {labels[option]}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>
    </Stack>
  );
}

/**
 * Shared state + controls for the viewer's opt-in toggle groups (projects
 * layout, output mode). Returns null controls when no labels are provided,
 * so consumers opt in by passing labels.
 */
export function useViewerToggleGroup<T extends string>(
  defaultValue: T,
  options: readonly T[],
  labels: ViewerToggleLabels<T> | undefined,
  idPrefix: string,
): { value: T; controls: ReactNode } {
  const [value, setValue] = useState<T>(defaultValue);
  const controls = labels ? (
    <ViewerToggleGroup
      options={options}
      labels={labels}
      value={value}
      onChange={setValue}
      data-agent-id={`${idPrefix}-controls`}
      idPrefix={idPrefix}
    />
  ) : null;
  return { value, controls };
}
