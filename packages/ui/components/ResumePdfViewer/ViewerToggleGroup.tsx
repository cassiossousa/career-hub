import { Button, Stack, Typography } from '@mui/material';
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
  /** Prefix for per-option button ids: `${idPrefix}-${option}`. */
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
      {options.map((option) => (
        <Button
          key={option}
          size="small"
          variant={value === option ? 'contained' : 'outlined'}
          aria-pressed={value === option}
          data-agent-id={`${idPrefix}-${option}`}
          onClick={() => {
            onChange(option);
          }}
        >
          {labels[option]}
        </Button>
      ))}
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
