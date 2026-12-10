import { seedSkills } from '../../mocks/seeds/seedSkills';
import {
  deleteJson,
  fetchAllPages,
  getJson,
  getJsonOrNull,
  patchJson,
  postJson,
} from './apiFetch';
import { coverLetterResponseSchema } from './schemas/coverLetterSchemas';
import {
  skillResponseSchema,
  skillsResponseSchema,
} from './schemas/skillSchemas';

describe('apiFetch helpers', () => {
  it('fetchAllPages collects every page until total is reached', async () => {
    const { items, total } = await fetchAllPages(
      skillsResponseSchema,
      (page) => page.skills,
      (offset) => `/api/skills?limit=2&offset=${offset}`,
    );
    expect(total).toBe(seedSkills.length);
    expect(items).toHaveLength(total);
    expect(new Set(items.map((skill) => skill.id)).size).toBe(items.length);
  });

  it('getJson returns schema-parsed data', async () => {
    const page = await getJson(
      '/api/skills?limit=1&offset=0',
      skillsResponseSchema,
    );
    expect(page.total).toBe(seedSkills.length);
    expect(page.skills).toHaveLength(1);
  });

  it('getJsonOrNull resolves null on 404 and data on success', async () => {
    // Seed application 2 has no cover letter; the mock answers 404.
    await expect(
      getJsonOrNull(
        '/api/applications/2/cover-letter',
        coverLetterResponseSchema,
      ),
    ).resolves.toBeNull();
    await expect(
      getJsonOrNull(
        '/api/applications/1/cover-letter',
        coverLetterResponseSchema,
      ),
    ).resolves.toMatchObject({ applicationId: 1 });
  });

  it('postJson sends the body and parses the response', async () => {
    const created = await postJson('/api/skills', skillResponseSchema, {
      name: 'SpecSkill',
      group: 'backend',
    });
    expect(created.name).toBe('SpecSkill');
  });

  it('patchJson updates and deleteJson removes a resource', async () => {
    const created = await postJson('/api/skills', skillResponseSchema, {
      name: 'PatchMe',
      group: 'backend',
    });
    const updated = await patchJson(
      `/api/skills/${created.id}`,
      skillResponseSchema,
      { name: 'Patched' },
    );
    expect(updated.name).toBe('Patched');
    await expect(deleteJson(`/api/skills/${created.id}`)).resolves.toBe(
      undefined,
    );
  });
});
