// Shared MSW handler helpers: JSON error envelopes, not-found factories,
// path constants, and pagination - used by every domain handler module.
import { HttpResponse } from 'msw/http';

export function ageInDays(postedAt: string | null): number {
  if (!postedAt) return Number.POSITIVE_INFINITY;
  return (Date.now() - new Date(postedAt).getTime()) / 86400000;
}

export const notFoundJson = (message: string): Response =>
  HttpResponse.json({ error: { code: 'not_found', message } }, { status: 404 });

export const or = <T>(value: T | null | undefined, fallback: T): T =>
  value ?? fallback;

const notFoundFor = (message: string) => () => notFoundJson(message);
const conflictFor = (code: string, message: string) => () =>
  conflictJson(code, message);

export const jobNotFoundJson = notFoundFor('Job not found');
export const applicationNotFoundJson = notFoundFor('Application not found');
export const resumeNotFoundJson = notFoundFor('Resume not found');
export const resumeLockedJson = conflictFor(
  'resume_locked',
  'Resume is locked',
);
export const skillNotFoundJson = notFoundFor('Skill not found');
export const skillGroupNotFoundJson = notFoundFor('Skill group not found');

export const conflictJson = (code: string, message: string): Response =>
  HttpResponse.json({ error: { code, message } }, { status: 409 });

export const validationErrorJson = (message: string): Response =>
  HttpResponse.json(
    { error: { code: 'validation_error', message } },
    { status: 422 },
  );

export const unknownSkillGroupJson = (group: string): Response =>
  validationErrorJson(`unknown skill group '${group}'`);

export function pageLimit(params: URLSearchParams): number {
  const limitParam = Number(params.get('limit'));
  return Math.min(Math.max(limitParam ? limitParam : 50, 1), 200);
}

function pageOffset(params: URLSearchParams): number {
  const offsetParam = Number(params.get('offset'));
  return Math.max(offsetParam ? offsetParam : 0, 0);
}

export function pageOf<T>(
  items: T[],
  params: URLSearchParams,
): { items: T[]; total: number } {
  const limit = pageLimit(params);
  const offset = pageOffset(params);
  return { items: items.slice(offset, offset + limit), total: items.length };
}

export const orEmpty = <T>(value: T[] | null | undefined): T[] => value ?? [];
