import type { Translation } from '../../types/i18n';
import { applications } from './pt-BR/applications';
import { core } from './pt-BR/core';
import { jobs } from './pt-BR/jobs';
import { resumes } from './pt-BR/resumes';
import { tools } from './pt-BR/tools';

const ptBR: Translation = {
  ...core,
  ...jobs,
  ...applications,
  ...resumes,
  ...tools,
};

export default ptBR;
