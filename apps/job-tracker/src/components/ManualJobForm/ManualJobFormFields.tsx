import {
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  type SelectChangeEvent,
  Stack,
  TextField,
} from '@mui/material';
import { useId } from 'react';
import { useTranslation } from '../../i18n/Provider';
import {
  JOB_AREAS,
  JOB_LEVELS,
  JOB_SOURCES,
  type JobArea,
  type JobLevel,
  type JobSource,
} from '../../services/types/job';

export interface ManualJobFormState {
  url: string;
  title: string;
  company: string;
  location: string;
  area: JobArea;
  level: JobLevel;
  description: string;
  source: JobSource;
  remote: boolean;
  salaryMin: string;
  salaryMax: string;
}

interface JobTextInputProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  helperText?: string;
  multiline?: boolean;
  rows?: number;
  type?: string;
  autoComplete?: string;
  error?: boolean;
  'data-agent-id'?: string | undefined;
}

export function JobTextInput({
  label,
  value,
  onChange,
  required,
  helperText,
  multiline,
  rows,
  type,
  autoComplete,
  error,
  'data-agent-id': agentId,
}: JobTextInputProps) {
  return (
    <TextField
      label={label}
      type={type}
      autoComplete={autoComplete}
      value={value}
      onChange={(e) => {
        onChange(e.target.value);
      }}
      required={required}
      fullWidth
      helperText={helperText}
      multiline={multiline}
      rows={rows}
      error={error}
      data-agent-id={agentId}
    />
  );
}

function JobSelectField<T extends string>({
  id,
  label,
  value,
  onChange,
  options,
  optionLabel,
}: {
  id: string;
  label: string;
  value: T;
  onChange: (value: T) => void;
  options: readonly T[];
  optionLabel: (option: T) => string;
}) {
  return (
    <FormControl
      size="small"
      sx={{ minWidth: 160, flexBasis: { xs: '100%', sm: 'auto' } }}
    >
      <InputLabel id={id}>{label}</InputLabel>
      <Select
        labelId={id}
        value={value}
        label={label}
        onChange={(e: SelectChangeEvent<T>) => {
          onChange(e.target.value as T);
        }}
        data-agent-id={`select-${id}`}
      >
        {options.map((o) => (
          <MenuItem key={o} value={o}>
            {optionLabel(o)}
          </MenuItem>
        ))}
      </Select>
    </FormControl>
  );
}

export interface JobFieldsProps {
  form: ManualJobFormState;
  update: (patch: Partial<ManualJobFormState>) => void;
}

export function JobUrlTitleFields({ form, update }: JobFieldsProps) {
  const { messages } = useTranslation();
  const f = messages.manualJobForm;
  return (
    <>
      <JobTextInput
        label={f.url}
        type="url"
        autoComplete="url"
        value={form.url}
        onChange={(v) => {
          update({ url: v });
        }}
        required
        helperText={f.urlHint}
        data-agent-id="job-text-input-url"
      />
      <JobTextInput
        label={f.jobTitle}
        autoComplete="organization-title"
        value={form.title}
        onChange={(v) => {
          update({ title: v });
        }}
        required
        data-agent-id="job-text-input-job-title"
      />
    </>
  );
}

export function JobCompanyLocationFields({ form, update }: JobFieldsProps) {
  const { messages } = useTranslation();
  const f = messages.manualJobForm;
  return (
    <>
      <JobTextInput
        label={f.company}
        autoComplete="organization"
        value={form.company}
        onChange={(v) => {
          update({ company: v });
        }}
        required
        data-agent-id="job-text-input-company"
      />
      <JobTextInput
        label={f.location}
        autoComplete="address-level2"
        value={form.location}
        onChange={(v) => {
          update({ location: v });
        }}
        required
        data-agent-id="job-text-input-location"
      />
    </>
  );
}

function JobSourceField({ form, update }: JobFieldsProps) {
  const { messages } = useTranslation();
  const sourceLabelId = useId();
  return (
    <JobSelectField
      id={sourceLabelId}
      label={messages.manualJobForm.source}
      value={form.source}
      onChange={(v) => {
        update({ source: v });
      }}
      options={JOB_SOURCES}
      optionLabel={(s) => messages.jobs.sources[s]}
    />
  );
}

export function JobClassFields({ form, update }: JobFieldsProps) {
  const { messages } = useTranslation();
  const areaLabelId = useId();
  const levelLabelId = useId();
  return (
    <>
      <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 2 }}>
        <JobSelectField
          id={areaLabelId}
          label={messages.dashboard.filterBar.area}
          value={form.area}
          onChange={(v) => {
            update({ area: v });
          }}
          options={JOB_AREAS}
          optionLabel={(a) => messages.jobs.areas[a]}
        />
        <JobSelectField
          id={levelLabelId}
          label={messages.dashboard.filterBar.level}
          value={form.level}
          onChange={(v) => {
            update({ level: v });
          }}
          options={JOB_LEVELS}
          optionLabel={(l) => messages.jobs.levels[l]}
        />
      </Stack>
      <JobSourceField form={form} update={update} />
    </>
  );
}
