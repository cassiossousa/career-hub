import type {
  UseMutationOptions,
  UseQueryOptions,
} from '@tanstack/react-query';
import type {
  Skill,
  SkillCreate,
  SkillGroupCreate,
  SkillGroupDefinition,
  SkillGroupLabels,
  SkillGroupLabelsList,
  SkillGroupList,
  SkillGroupRename,
  SkillListPage,
  SkillPatch,
} from '../types/skills';
import {
  ALL_PAGES_SIZE,
  deleteJson,
  fetchAllPages,
  getJson,
  patchJson,
  postJson,
  putJson,
  useApiMutation,
  useApiQuery,
} from './apiFetch';
import {
  skillGroupLabelsListSchema,
  skillGroupLabelsResponseSchema,
  skillGroupListResponseSchema,
  skillGroupResponseSchema,
  skillResponseSchema,
  skillsResponseSchema,
} from './schemas/skillSchemas';

export const SKILLS_QUERY_KEY = ['skills'];
export const SKILL_GROUPS_QUERY_KEY = ['skill-groups'];
export const SKILL_GROUP_LABELS_QUERY_KEY = ['skill-group-labels'];

/** Group writes cascade into skills (group field, counts) and labels. */
const SKILL_GROUP_INVALIDATIONS = [
  SKILL_GROUPS_QUERY_KEY,
  SKILLS_QUERY_KEY,
  SKILL_GROUP_LABELS_QUERY_KEY,
] as const;

/** Fetches the full catalog, paging through the bounded list endpoint. */
export function useSkills(
  options?: Omit<UseQueryOptions<SkillListPage>, 'queryKey' | 'queryFn'>,
) {
  return useApiQuery(
    SKILLS_QUERY_KEY,
    async () => {
      const { items, total } = await fetchAllPages(
        skillsResponseSchema,
        (page) => page.skills,
        (offset) => `/api/skills?limit=${ALL_PAGES_SIZE}&offset=${offset}`,
      );
      return { skills: items, total };
    },
    options,
  );
}

export function useCreateSkill(
  options?: Omit<UseMutationOptions<Skill, Error, SkillCreate>, 'mutationFn'>,
) {
  return useApiMutation(
    (data: SkillCreate) => postJson('/api/skills', skillResponseSchema, data),
    [SKILLS_QUERY_KEY],
    options,
  );
}

export interface UpdateSkillVariables {
  id: number;
  patch: SkillPatch;
}

export function useUpdateSkill(
  options?: Omit<
    UseMutationOptions<Skill, Error, UpdateSkillVariables>,
    'mutationFn'
  >,
) {
  return useApiMutation(
    ({ id, patch }: UpdateSkillVariables) =>
      patchJson(`/api/skills/${id}`, skillResponseSchema, patch),
    [SKILLS_QUERY_KEY],
    options,
  );
}

export function useDeleteSkill(
  options?: Omit<UseMutationOptions<void, Error, number>, 'mutationFn'>,
) {
  return useApiMutation(
    (id: number) => deleteJson(`/api/skills/${id}`),
    [SKILLS_QUERY_KEY],
    options,
  );
}

export function useSkillGroups(
  options?: Omit<UseQueryOptions<SkillGroupList>, 'queryKey' | 'queryFn'>,
) {
  return useApiQuery(
    SKILL_GROUPS_QUERY_KEY,
    () => getJson('/api/skill-groups', skillGroupListResponseSchema),
    options,
  );
}

export function useCreateSkillGroup(
  options?: Omit<
    UseMutationOptions<SkillGroupDefinition, Error, SkillGroupCreate>,
    'mutationFn'
  >,
) {
  return useApiMutation(
    (data: SkillGroupCreate) =>
      postJson('/api/skill-groups', skillGroupResponseSchema, data),
    SKILL_GROUP_INVALIDATIONS,
    options,
  );
}

export interface RenameSkillGroupVariables {
  group: string;
  patch: SkillGroupRename;
}

export function useRenameSkillGroup(
  options?: Omit<
    UseMutationOptions<SkillGroupDefinition, Error, RenameSkillGroupVariables>,
    'mutationFn'
  >,
) {
  return useApiMutation(
    ({ group, patch }: RenameSkillGroupVariables) =>
      patchJson(`/api/skill-groups/${group}`, skillGroupResponseSchema, patch),
    SKILL_GROUP_INVALIDATIONS,
    options,
  );
}

export function useDeleteSkillGroup(
  options?: Omit<UseMutationOptions<void, Error, string>, 'mutationFn'>,
) {
  return useApiMutation(
    (group: string) => deleteJson(`/api/skill-groups/${group}`),
    SKILL_GROUP_INVALIDATIONS,
    options,
  );
}

export function useSkillGroupLabels(
  options?: Omit<UseQueryOptions<SkillGroupLabelsList>, 'queryKey' | 'queryFn'>,
) {
  return useApiQuery(
    SKILL_GROUP_LABELS_QUERY_KEY,
    () => getJson('/api/skill-group-labels', skillGroupLabelsListSchema),
    options,
  );
}

export function useReplaceSkillGroupLabels(
  options?: Omit<
    UseMutationOptions<SkillGroupLabels, Error, SkillGroupLabels>,
    'mutationFn'
  >,
) {
  return useApiMutation(
    ({ group, labels }: SkillGroupLabels) =>
      putJson(
        `/api/skill-group-labels/${group}`,
        skillGroupLabelsResponseSchema,
        { labels },
      ),
    [SKILL_GROUP_LABELS_QUERY_KEY],
    options,
  );
}
