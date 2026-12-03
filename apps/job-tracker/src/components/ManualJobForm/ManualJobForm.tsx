import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  FormControlLabel,
  InputLabel,
  MenuItem,
  Select,
  type SelectChangeEvent,
  Stack,
  Switch,
  TextField,
} from '@mui/material';
import { useId, useState } from 'react';
import { useTranslation } from '../../i18n/Provider';
import { isApiError } from '../../services/api/client';
import { useCreateJob, useJobs } from '../../services/api/jobs';
import {
  JOB_AREAS,
  JOB_LEVELS,
  JOB_SOURCES,
  type Job,
  type JobArea,
  type JobCreate,
  type JobLevel,
  type JobSource,
} from '../../services/types/job';
import { useUIStore } from '../../store/uiStore';

const INITIAL_FORM = {
  url: '',
  title: '',
  company: '',
  location: '',
  area: 'frontend' as JobArea,
  level: 'mid' as JobLevel,
  description: '',
  source: 'manual' as JobSource,
  remote: false,
  salaryMin: '',
  salaryMax: '',
};

type ManualJobFormState = typeof INITIAL_FORM;

const FORM_ID = 'manual-job-form';

function jobCreatePayload(form: ManualJobFormState): JobCreate {
  return {
    source: form.source,
    url: form.url,
    title: form.title,
    company: form.company,
    location: form.location,
    area: form.area,
    level: form.level,
    description: form.description,
    remote: form.remote,
    salaryMin: form.salaryMin ? parseInt(form.salaryMin, 10) : undefined,
    salaryMax: form.salaryMax ? parseInt(form.salaryMax, 10) : undefined,
  };
}

function hasDuplicateJob(
  jobs: Job[] | undefined,
  title: string,
  company: string,
): boolean {
  const normalizedTitle = title.trim().toLowerCase();
  const normalizedCompany = company.trim().toLowerCase();
  if (normalizedTitle === '' || normalizedCompany === '') return false;
  return (jobs ?? []).some(
    (job) =>
      job.title.trim().toLowerCase() === normalizedTitle &&
      job.company.trim().toLowerCase() === normalizedCompany,
  );
}

function salaryNumbers(form: ManualJobFormState) {
  const min = form.salaryMin ? Number(form.salaryMin) : null;
  const max = form.salaryMax ? Number(form.salaryMax) : null;
  return { min, max, invalid: min !== null && max !== null && min > max };
}

function useManualJobForm() {
  const { messages } = useTranslation();
  const { isManualJobFormOpen, closeManualJobForm } = useUIStore();
  const { mutate: createJob, isPending } = useCreateJob();
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const jobsQuery = useJobs();

  const update = (patch: Partial<ManualJobFormState>) => {
    setFormData((prev) => ({ ...prev, ...patch }));
  };

  const salary = salaryNumbers(formData);
  const hasDuplicate = hasDuplicateJob(
    jobsQuery.data?.jobs,
    formData.title,
    formData.company,
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (salary.invalid) return;
    setSubmitError(null);
    createJob(jobCreatePayload(formData), {
      onSuccess: () => {
        closeManualJobForm();
        setFormData(INITIAL_FORM);
      },
      onError: (error) => {
        setSubmitError(
          isApiError(error) ? error.message : messages.common.error,
        );
      },
    });
  };

  return {
    isManualJobFormOpen,
    closeManualJobForm,
    isPending,
    formData,
    update,
    submitError,
    hasDuplicate,
    salaryInvalid: salary.invalid,
    handleSubmit,
  };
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
}

function JobTextInput({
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
    <FormControl size="small" sx={{ minWidth: 160 }}>
      <InputLabel id={id}>{label}</InputLabel>
      <Select
        labelId={id}
        value={value}
        label={label}
        onChange={(e: SelectChangeEvent<T>) => {
          onChange(e.target.value as T);
        }}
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

interface JobFieldsProps {
  form: ManualJobFormState;
  update: (patch: Partial<ManualJobFormState>) => void;
}

function JobUrlTitleFields({ form, update }: JobFieldsProps) {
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
      />
      <JobTextInput
        label={f.jobTitle}
        autoComplete="organization-title"
        value={form.title}
        onChange={(v) => {
          update({ title: v });
        }}
        required
      />
    </>
  );
}

function JobCompanyLocationFields({ form, update }: JobFieldsProps) {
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
      />
      <JobTextInput
        label={f.location}
        autoComplete="address-level2"
        value={form.location}
        onChange={(v) => {
          update({ location: v });
        }}
        required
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

function JobClassFields({ form, update }: JobFieldsProps) {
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

function SalaryFields({
  form,
  update,
  salaryInvalid,
}: JobFieldsProps & { salaryInvalid: boolean }) {
  const { messages } = useTranslation();
  const f = messages.manualJobForm;
  return (
    <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 2 }}>
      <TextField
        label={f.salaryMin}
        type="number"
        value={form.salaryMin}
        onChange={(e) => {
          update({ salaryMin: e.target.value });
        }}
        slotProps={{ htmlInput: { min: 0, inputMode: 'numeric' } }}
        sx={{ minWidth: 150 }}
      />
      <TextField
        label={f.salaryMax}
        type="number"
        value={form.salaryMax}
        onChange={(e) => {
          update({ salaryMax: e.target.value });
        }}
        error={salaryInvalid}
        helperText={salaryInvalid ? f.salaryOrder : undefined}
        slotProps={{ htmlInput: { min: 0, inputMode: 'numeric' } }}
        sx={{ minWidth: 150 }}
      />
    </Stack>
  );
}

function RemoteToggleField({ form, update }: JobFieldsProps) {
  const { messages } = useTranslation();
  return (
    <FormControlLabel
      control={
        <Switch
          checked={form.remote}
          onChange={(e) => {
            update({ remote: e.target.checked });
          }}
        />
      }
      label={messages.manualJobForm.remote}
    />
  );
}

type ManualJobFormHandle = ReturnType<typeof useManualJobForm>;

function ManualJobFormFields({ form }: { form: ManualJobFormHandle }) {
  const { messages } = useTranslation();
  return (
    <form id={FORM_ID} onSubmit={form.handleSubmit}>
      <Stack spacing={2} sx={{ mt: 2 }}>
        {form.submitError && <Alert severity="error">{form.submitError}</Alert>}
        {form.hasDuplicate && (
          <Alert severity="warning">
            {messages.manualJobForm.duplicateWarning}
          </Alert>
        )}
        <JobUrlTitleFields form={form.formData} update={form.update} />
        <JobCompanyLocationFields form={form.formData} update={form.update} />
        <JobClassFields form={form.formData} update={form.update} />
        <JobTextInput
          label={messages.manualJobForm.description}
          value={form.formData.description}
          onChange={(v) => {
            form.update({ description: v });
          }}
          required
          multiline
          rows={4}
        />
        <SalaryFields
          form={form.formData}
          update={form.update}
          salaryInvalid={form.salaryInvalid}
        />
        <RemoteToggleField form={form.formData} update={form.update} />
      </Stack>
    </form>
  );
}

function ManualJobFormActions({ form }: { form: ManualJobFormHandle }) {
  const { messages } = useTranslation();
  return (
    <DialogActions>
      <Button onClick={form.closeManualJobForm}>
        {messages.common.cancel}
      </Button>
      <Button
        type="submit"
        form={FORM_ID}
        variant="contained"
        disabled={form.isPending || form.salaryInvalid}
      >
        {form.isPending
          ? messages.manualJobForm.submitting
          : messages.manualJobForm.submit}
      </Button>
    </DialogActions>
  );
}

export function ManualJobForm() {
  const { messages } = useTranslation();
  const form = useManualJobForm();

  return (
    <Dialog
      open={form.isManualJobFormOpen}
      onClose={form.closeManualJobForm}
      maxWidth="md"
      fullWidth
    >
      <DialogTitle>{messages.manualJobForm.title}</DialogTitle>
      <DialogContent>
        <ManualJobFormFields form={form} />
      </DialogContent>
      <ManualJobFormActions form={form} />
    </Dialog>
  );
}
