import { applications } from './en/applications';
import { core } from './en/core';
import { jobs } from './en/jobs';
import { resumes } from './en/resumes';
import { tools } from './en/tools';

export const dictionary = {
  ...core,
  ...jobs,
  ...applications,
  ...resumes,
  ...tools,
};
