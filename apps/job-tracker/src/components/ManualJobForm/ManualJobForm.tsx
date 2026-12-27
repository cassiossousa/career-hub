import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Stack,
  Switch,
  TextField,
} from '@mui/material';
import { useTranslation } from '../../i18n/Provider';
import {
  JobClassFields,
  JobCompanyLocationFields,
  type JobFieldsProps,
  JobTextInput,
  JobUrlTitleFields,
} from './ManualJobFormFields';
import { useManualJobForm } from './manualJobFormDraft';

const FORM_ID = 'manual-job-form';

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
        sx={{ minWidth: 150, flexBasis: { xs: '100%', sm: 'auto' } }}
        data-agent-id="text-field-salary-min"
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
        sx={{ minWidth: 150, flexBasis: { xs: '100%', sm: 'auto' } }}
        data-agent-id="text-field-salary-max"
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
          data-agent-id="switch"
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
    <form
      id={FORM_ID}
      aria-label={messages.manualJobForm.title}
      onSubmit={form.handleSubmit}
    >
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
          data-agent-id="job-text-input-description"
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
      <Button onClick={form.closeManualJobForm} data-agent-id="button-cancel">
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
