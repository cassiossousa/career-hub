import type { ApplicationsMessages } from '../i18n/messages/applications';
import type { CoreMessages } from '../i18n/messages/core';
import type { JobsMessages } from '../i18n/messages/jobs';
import type { ResumesMessages } from '../i18n/messages/resumes';
import type { ToolsMessages } from '../i18n/messages/tools';

export type Translation = CoreMessages &
  JobsMessages &
  ApplicationsMessages &
  ResumesMessages &
  ToolsMessages;

export function defineMessages(messages: Translation) {
  return messages;
}
