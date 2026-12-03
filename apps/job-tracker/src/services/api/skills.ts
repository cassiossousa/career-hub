import {
  type UseMutationOptions,
  type UseQueryOptions,
  useMutation,
  useQuery,
  useQueryClient,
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
import { apiClient } from './client';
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

const SKILLS_PAGE_SIZE = 200;

/** Fetches the full catalog, paging through the bounded list endpoint. */
export function useSkills(
  options?: Omit<UseQueryOptions<SkillListPage>, 'queryKey' | 'queryFn'>,
) {
  return useQuery({
    queryKey: SKILLS_QUERY_KEY,
    queryFn: async () => {
      const skills: Skill[] = [];
      let total = Number.POSITIVE_INFINITY;
      while (skills.length < total) {
        const offset = skills.length;
        const response = await apiClient.get(
          `/api/skills?limit=${SKILLS_PAGE_SIZE}&offset=${offset}`,
        );
        const page = skillsResponseSchema.parse(response.data);
        skills.push(...page.skills);
        total = page.total;
        if (page.skills.length === 0) break;
      }
      return { skills, total };
    },
    ...options,
  });
}

function useInvalidateSkills() {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: SKILLS_QUERY_KEY });
  };
}

export function useCreateSkill(
  options?: Omit<UseMutationOptions<Skill, Error, SkillCreate>, 'mutationFn'>,
) {
  const invalidate = useInvalidateSkills();
  return useMutation({
    mutationFn: async (data: SkillCreate) => {
      const response = await apiClient.post('/api/skills', data);
      return skillResponseSchema.parse(response.data);
    },
    onSuccess: invalidate,
    ...options,
  });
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
  const invalidate = useInvalidateSkills();
  return useMutation({
    mutationFn: async ({ id, patch }: UpdateSkillVariables) => {
      const response = await apiClient.patch(`/api/skills/${id}`, patch);
      return skillResponseSchema.parse(response.data);
    },
    onSuccess: invalidate,
    ...options,
  });
}

export function useDeleteSkill(
  options?: Omit<UseMutationOptions<void, Error, number>, 'mutationFn'>,
) {
  const invalidate = useInvalidateSkills();
  return useMutation({
    mutationFn: async (id: number) => {
      await apiClient.delete(`/api/skills/${id}`);
    },
    onSuccess: invalidate,
    ...options,
  });
}

export function useSkillGroups(
  options?: Omit<UseQueryOptions<SkillGroupList>, 'queryKey' | 'queryFn'>,
) {
  return useQuery({
    queryKey: SKILL_GROUPS_QUERY_KEY,
    queryFn: async () => {
      const response = await apiClient.get('/api/skill-groups');
      return skillGroupListResponseSchema.parse(response.data);
    },
    ...options,
  });
}

/** Group writes cascade into skills (group field, counts) and labels. */
function useInvalidateSkillGroups() {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: SKILL_GROUPS_QUERY_KEY });
    void queryClient.invalidateQueries({ queryKey: SKILLS_QUERY_KEY });
    void queryClient.invalidateQueries({
      queryKey: SKILL_GROUP_LABELS_QUERY_KEY,
    });
  };
}

export function useCreateSkillGroup(
  options?: Omit<
    UseMutationOptions<SkillGroupDefinition, Error, SkillGroupCreate>,
    'mutationFn'
  >,
) {
  const invalidate = useInvalidateSkillGroups();
  return useMutation({
    mutationFn: async (data: SkillGroupCreate) => {
      const response = await apiClient.post('/api/skill-groups', data);
      return skillGroupResponseSchema.parse(response.data);
    },
    onSuccess: invalidate,
    ...options,
  });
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
  const invalidate = useInvalidateSkillGroups();
  return useMutation({
    mutationFn: async ({ group, patch }: RenameSkillGroupVariables) => {
      const response = await apiClient.patch(
        `/api/skill-groups/${group}`,
        patch,
      );
      return skillGroupResponseSchema.parse(response.data);
    },
    onSuccess: invalidate,
    ...options,
  });
}

export function useDeleteSkillGroup(
  options?: Omit<UseMutationOptions<void, Error, string>, 'mutationFn'>,
) {
  const invalidate = useInvalidateSkillGroups();
  return useMutation({
    mutationFn: async (group: string) => {
      await apiClient.delete(`/api/skill-groups/${group}`);
    },
    onSuccess: invalidate,
    ...options,
  });
}

export function useSkillGroupLabels(
  options?: Omit<UseQueryOptions<SkillGroupLabelsList>, 'queryKey' | 'queryFn'>,
) {
  return useQuery({
    queryKey: SKILL_GROUP_LABELS_QUERY_KEY,
    queryFn: async () => {
      const response = await apiClient.get('/api/skill-group-labels');
      return skillGroupLabelsListSchema.parse(response.data);
    },
    ...options,
  });
}

export function useReplaceSkillGroupLabels(
  options?: Omit<
    UseMutationOptions<SkillGroupLabels, Error, SkillGroupLabels>,
    'mutationFn'
  >,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ group, labels }: SkillGroupLabels) => {
      const response = await apiClient.put(`/api/skill-group-labels/${group}`, {
        labels,
      });
      return skillGroupLabelsResponseSchema.parse(response.data);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: SKILL_GROUP_LABELS_QUERY_KEY,
      });
    },
    ...options,
  });
}
