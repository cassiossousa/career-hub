import { renderHook, waitFor } from '@testing-library/react';
import { expectApiErrorCode } from '../../test/apiError';
import { ApiTestWrapper, waitForQuerySuccess } from '../../test/TestUtils';
import { apiClient } from './client';
import {
  useCreateSkillGroup,
  useDeleteSkillGroup,
  useRenameSkillGroup,
  useSkillGroups,
  useSkills,
} from './skills';

describe('skill groups api', () => {
  it('fetches the seeded group catalog', async () => {
    const { result } = renderHook(() => useSkillGroups(), {
      wrapper: ApiTestWrapper,
    });
    await waitForQuerySuccess(() => result.current.isSuccess);
    const names = result.current.data?.groups.map((g) => g.name);
    expect(names).toContain('frontend');
    expect(names).toContain('testing');
    const frontend = result.current.data?.groups.find(
      (g) => g.name === 'frontend',
    );
    expect(frontend?.skillCount).toBeGreaterThan(0);
  });

  it('creates a group and refreshes the catalog', async () => {
    const { result } = renderHook(
      () => ({ groups: useSkillGroups(), create: useCreateSkillGroup() }),
      { wrapper: ApiTestWrapper },
    );
    await waitForQuerySuccess(() => result.current.groups.isSuccess);
    const before = result.current.groups.data?.groups.length ?? 0;

    result.current.create.mutate({ name: 'Data-Engineering' });
    await waitForQuerySuccess(() => result.current.create.isSuccess);
    expect(result.current.create.data?.name).toBe('data-engineering');

    await waitForQuerySuccess(
      () => (result.current.groups.data?.groups.length ?? 0) > before,
    );
    expect(
      result.current.groups.data?.groups.some(
        (g) => g.name === 'data-engineering',
      ),
    ).toBe(true);
  });

  it('renames a group and cascades the change to skills', async () => {
    const { result } = renderHook(
      () => ({
        groups: useSkillGroups(),
        skills: useSkills(),
        rename: useRenameSkillGroup(),
      }),
      { wrapper: ApiTestWrapper },
    );
    await waitForQuerySuccess(() => result.current.groups.isSuccess);
    await waitForQuerySuccess(() => result.current.skills.isSuccess);

    result.current.rename.mutate({
      group: 'frontend',
      patch: { name: 'client' },
    });
    await waitForQuerySuccess(() => result.current.rename.isSuccess);
    expect(result.current.rename.data?.name).toBe('client');

    await waitFor(() => {
      expect(
        result.current.groups.data?.groups.some((g) => g.name === 'client'),
      ).toBe(true);
      expect(
        result.current.skills.data?.skills.every((s) => s.group !== 'frontend'),
      ).toBe(true);
    });
  });

  it('deletes an empty group', async () => {
    const { result } = renderHook(
      () => ({
        groups: useSkillGroups(),
        create: useCreateSkillGroup(),
        remove: useDeleteSkillGroup(),
      }),
      { wrapper: ApiTestWrapper },
    );
    await waitForQuerySuccess(() => result.current.groups.isSuccess);

    result.current.create.mutate({ name: 'temp-group' });
    await waitForQuerySuccess(() => result.current.create.isSuccess);
    const before = result.current.groups.data?.groups.length ?? 0;

    result.current.remove.mutate('temp-group');
    await waitForQuerySuccess(() => result.current.remove.isSuccess);

    await waitFor(() => {
      expect(result.current.groups.data?.groups).toHaveLength(before - 1);
      expect(
        result.current.groups.data?.groups.some((g) => g.name === 'temp-group'),
      ).toBe(false);
    });
  });

  it('surfaces conflict and not_found on group writes', async () => {
    await expectApiErrorCode(
      apiClient.post('/api/skill-groups', { name: 'frontend' }),
      'conflict',
    );
    await expectApiErrorCode(
      apiClient.post('/api/skill-groups', { name: 'Not A Slug' }),
      'validation_error',
    );
    await expectApiErrorCode(
      apiClient.patch('/api/skill-groups/bogus', { name: 'other' }),
      'not_found',
    );
    await expectApiErrorCode(
      apiClient.delete('/api/skill-groups/bogus'),
      'not_found',
    );
    // Groups that still have skills cannot be deleted.
    await expectApiErrorCode(
      apiClient.delete('/api/skill-groups/frontend'),
      'conflict',
    );
  });
});
