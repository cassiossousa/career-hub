import { useState } from 'react';
import { useTranslation } from '../../i18n/Provider';
import { isApiError } from '../../services/api/client';
import { useCreateJob, useJobs } from '../../services/api/jobs';
import type {
  Job,
  JobArea,
  JobCreate,
  JobLevel,
  JobSource,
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

export type ManualJobFormState = typeof INITIAL_FORM;

export const FORM_ID = 'manual-job-form';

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

export function useManualJobForm() {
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
