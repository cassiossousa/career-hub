import type { Translation } from '../../types/i18n';
import { applications } from './en/applications';
import { core } from './en/core';
import { jobs } from './en/jobs';
import { resumes } from './en/resumes';
import { tools } from './en/tools';

const en: Translation = {
  ...core,
  ...jobs,
  ...applications,
  ...resumes,
  ...tools,
};

export default en;
