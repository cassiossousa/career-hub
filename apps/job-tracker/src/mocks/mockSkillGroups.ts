import { HttpResponse, http } from 'msw';
import {
  isValidSkillGroupName,
  normalizeSkillGroupName,
} from '../services/skillGroups';
import type {
  Skill,
  SkillGroupCreate,
  SkillGroupDefinition,
  SkillGroupRename,
} from '../services/types/skills';
import {
  conflictJson,
  skillGroupNotFoundJson,
  unknownSkillGroupJson,
} from './mockShared';
import { mockDb } from './mockState';

const resolveSkillGroupName = (raw: string): string | Response => {
  const name = normalizeSkillGroupName(raw);
  if (!isValidSkillGroupName(name)) {
    return HttpResponse.json(
      {
        error: {
          code: 'validation_error',
          message: 'group name must be a lowercase slug',
        },
      },
      { status: 422 },
    );
  }
  if (mockDb.skillGroups.some((g) => g.name === name)) {
    return conflictJson('conflict', `skill group '${name}' already exists`);
  }
  return name;
};

export function applySkillGroupChange(
  skill: Skill,
  group: string | null | undefined,
): Response | null {
  if (group == null) return null;
  if (!mockDb.skillGroups.some((g) => g.name === group)) {
    return unknownSkillGroupJson(group);
  }
  skill.group = group;
  return null;
}

export const skillGroupHandlers = [
  http.get('/api/skill-groups', () => {
    return HttpResponse.json({
      groups: mockDb.skillGroups.map((group) => ({
        ...group,
        skillCount: mockDb.skills.filter((s) => s.group === group.name).length,
      })),
    });
  }),

  http.post('/api/skill-groups', async ({ request }) => {
    const body = (await request.json()) as SkillGroupCreate;
    const resolved = resolveSkillGroupName(body.name);
    if (resolved instanceof Response) return resolved;
    const now = new Date().toISOString();
    const group: SkillGroupDefinition = {
      name: resolved,
      position: mockDb.skillGroups.length,
      skillCount: 0,
      createdAt: now,
      updatedAt: now,
    };
    mockDb.skillGroups = [...mockDb.skillGroups, group];
    return HttpResponse.json(group, { status: 201 });
  }),

  http.patch('/api/skill-groups/:group', async ({ params, request }) => {
    const group = mockDb.skillGroups.find(
      (g) => g.name === String(params.group),
    );
    if (!group) {
      return skillGroupNotFoundJson();
    }
    const body = (await request.json()) as SkillGroupRename;
    const resolved = resolveSkillGroupName(body.name);
    if (resolved instanceof Response) return resolved;
    const name = resolved;
    const previous = group.name;
    group.name = name;
    group.updatedAt = new Date().toISOString();
    for (const skill of mockDb.skills) {
      if (skill.group === previous) skill.group = name;
    }
    const labelEntry = mockDb.skillGroupLabels.find(
      (e) => e.group === previous,
    );
    if (labelEntry) labelEntry.group = name;
    return HttpResponse.json({
      ...group,
      skillCount: mockDb.skills.filter((s) => s.group === name).length,
    });
  }),

  http.delete('/api/skill-groups/:group', ({ params }) => {
    const name = String(params.group);
    const index = mockDb.skillGroups.findIndex((g) => g.name === name);
    if (index === -1) {
      return skillGroupNotFoundJson();
    }
    if (mockDb.skills.some((s) => s.group === name)) {
      return conflictJson('conflict', `skill group '${name}' still has skills`);
    }
    mockDb.skillGroups.splice(index, 1);
    mockDb.skillGroupLabels = mockDb.skillGroupLabels.filter(
      (e) => e.group !== name,
    );
    return new HttpResponse(null, { status: 204 });
  }),

  http.get('/api/skill-group-labels', () => {
    return HttpResponse.json({
      groups: mockDb.skillGroups.map((group) => {
        const entry = mockDb.skillGroupLabels.find(
          (e) => e.group === group.name,
        );
        return {
          group: group.name,
          labels: { ...entry?.labels },
        };
      }),
    });
  }),

  http.put('/api/skill-group-labels/:group', async ({ params, request }) => {
    const group = String(params.group);
    const entry = mockDb.skillGroupLabels.find((e) => e.group === group);
    if (!entry) {
      return skillGroupNotFoundJson();
    }
    const body = (await request.json()) as { labels: Record<string, string> };
    entry.labels = { ...body.labels };
    return HttpResponse.json({
      group: entry.group,
      labels: { ...entry.labels },
    });
  }),
];
