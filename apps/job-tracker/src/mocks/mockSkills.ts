import { HttpResponse, http } from 'msw/http';
import { skillNameKey } from '../services/skillRows';
import type { Skill, SkillCreate, SkillPatch } from '../services/types/skills';
import {
  conflictJson,
  pageOf,
  skillNotFoundJson,
  unknownSkillGroupJson,
} from './mockShared';
import { applySkillGroupChange } from './mockSkillGroups';
import { mockDb } from './mockState';

const SKILL_PATH = '/api/skills/:id';

function findSkillById(id: unknown): Skill | undefined {
  return mockDb.skills.find((s) => s.id === Number(id));
}

function skillNameClash(name: string, excludeId?: number): boolean {
  return mockDb.skills.some(
    (s) => s.id !== excludeId && skillNameKey(s.name) === skillNameKey(name),
  );
}

function applySkillRename(skill: Skill, body: SkillPatch): Response | null {
  if (body.name == null) return null;
  const name = body.name.trim().replace(/\s+/g, ' ');
  if (skillNameClash(name, skill.id)) {
    return conflictJson('conflict', `skill '${name}' already exists`);
  }
  skill.name = name;
  return null;
}

export const skillHandlers = [
  http.get('/api/skills', ({ request }) => {
    const params = new URL(request.url).searchParams;
    const group = params.get('group');
    let result = [...mockDb.skills];
    if (group !== null) result = result.filter((s) => s.group === group);
    result.sort(
      (a, b) =>
        skillNameKey(a.name).localeCompare(skillNameKey(b.name)) || a.id - b.id,
    );
    const { items, total } = pageOf(result, params);
    return HttpResponse.json({ skills: items, total });
  }),

  http.post('/api/skills', async ({ request }) => {
    const body = (await request.json()) as SkillCreate;
    const name = body.name.trim().replace(/\s+/g, ' ');
    if (!mockDb.skillGroups.some((g) => g.name === body.group)) {
      return unknownSkillGroupJson(body.group);
    }
    if (skillNameClash(name)) {
      return conflictJson('conflict', `skill '${name}' already exists`);
    }
    const now = new Date().toISOString();
    const skill: Skill = {
      id: mockDb.nextSkillId++,
      name,
      group: body.group,
      labels: body.labels ?? {},
      createdAt: now,
      updatedAt: now,
    };
    mockDb.skills.push(skill);
    return HttpResponse.json(skill, { status: 201 });
  }),

  http.get(SKILL_PATH, ({ params }) => {
    const skill = findSkillById(params.id);
    if (!skill) {
      return skillNotFoundJson();
    }
    return HttpResponse.json(skill);
  }),

  http.patch(SKILL_PATH, async ({ params, request }) => {
    const skill = findSkillById(params.id);
    if (!skill) {
      return skillNotFoundJson();
    }
    const body = (await request.json()) as SkillPatch;
    const renameError = applySkillRename(skill, body);
    if (renameError) return renameError;
    const groupError = applySkillGroupChange(skill, body.group);
    if (groupError) return groupError;
    if (body.labels != null) skill.labels = { ...body.labels };
    skill.updatedAt = new Date().toISOString();
    return HttpResponse.json(skill);
  }),

  http.delete(SKILL_PATH, ({ params }) => {
    const index = mockDb.skills.findIndex((s) => s.id === Number(params.id));
    if (index === -1) {
      return skillNotFoundJson();
    }
    mockDb.skills.splice(index, 1);
    return new HttpResponse(null, { status: 204 });
  }),
];
