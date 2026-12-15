import { renderHook, waitFor } from '@testing-library/react';
import { resetMockData } from '../../mocks/mockState';
import {
  ApiTestWrapper,
  fetchProbeCount,
  mockFetchProbe,
  useFetchProbe,
  waitForQuerySuccess,
} from '../../test/TestUtils';
import {
  useCreateSkill,
  useDeleteSkill,
  useReplaceSkillGroupLabels,
  useSkillGroupLabels,
  useSkills,
  useUpdateSkill,
} from './skills';

describe('skills api', () => {
  beforeEach(() => {
    resetMockData();
    mockFetchProbe();
  });

  it('skill writes refresh the catalog without touching unrelated queries', async () => {
    const { result } = renderHook(
      () => ({
        skills: useSkills(),
        create: useCreateSkill(),
        update: useUpdateSkill(),
        remove: useDeleteSkill(),
        probe: useFetchProbe(),
      }),
      { wrapper: ApiTestWrapper },
    );
    await waitForQuerySuccess(
      () => result.current.skills.isSuccess && result.current.probe.isSuccess,
    );
    const seeded = result.current.skills.data?.skills.length ?? 0;

    result.current.create.mutate({ name: 'SpecSkill', group: 'frontend' });
    await waitForQuerySuccess(() => result.current.create.isSuccess);
    expect(result.current.create.data?.name).toBe('SpecSkill');
    await waitForQuerySuccess(
      () => (result.current.skills.data?.skills.length ?? 0) === seeded + 1,
    );

    const createdId = result.current.create.data?.id;
    if (createdId === undefined) {
      throw new Error('expected the created skill id');
    }
    result.current.update.mutate({
      id: createdId,
      patch: { name: 'SpecSkillRenamed' },
    });
    await waitForQuerySuccess(() => result.current.update.isSuccess);
    await waitForQuerySuccess(
      () =>
        result.current.skills.data?.skills.some(
          (skill) => skill.name === 'SpecSkillRenamed',
        ) === true,
    );

    result.current.remove.mutate(createdId);
    await waitForQuerySuccess(() => result.current.remove.isSuccess);
    await waitForQuerySuccess(
      () => (result.current.skills.data?.skills.length ?? 0) === seeded,
    );
    expect(fetchProbeCount()).toBe(1);
  });

  it('replaces group labels and returns the saved document', async () => {
    const { result } = renderHook(
      () => ({
        labels: useSkillGroupLabels(),
        save: useReplaceSkillGroupLabels(),
        probe: useFetchProbe(),
      }),
      { wrapper: ApiTestWrapper },
    );
    await waitForQuerySuccess(
      () => result.current.labels.isSuccess && result.current.probe.isSuccess,
    );
    const group = result.current.labels.data?.groups[0]?.group;
    if (group === undefined) {
      throw new Error('expected seeded skill group labels');
    }

    result.current.save.mutate({ group, labels: { spec: 'label' } });
    await waitForQuerySuccess(() => result.current.save.isSuccess);
    expect(result.current.save.data?.group).toBe(group);
    expect(result.current.save.data?.labels['spec']).toBe('label');

    await waitFor(() => {
      expect(
        result.current.labels.data?.groups.find((g) => g.group === group)
          ?.labels['spec'],
      ).toBe('label');
    });
    expect(fetchProbeCount()).toBe(1);
  });
});
