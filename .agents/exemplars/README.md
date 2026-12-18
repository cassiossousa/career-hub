# Exemplars - curated good-example registry

Agents imitate what's in the tree. This registry names the files worth
imitating - what good looks like for each area - so "match the
neighborhood" has a curated neighborhood. Registered as the
`neighbors-as-good-examples` hill (`.agents/hills/`).

## Files

- `index.json` - the registry (schema v1).
- `verify.mjs` - fitness command: `node .agents/exemplars/verify.mjs`.
  Fails on schema violations, broken paths, or orphan exemplars.
- `verify.spec.mjs` - falsification specs (`node --test`).

## Entry schema

```json
{
  "id": "area/kebab-name",
  "area": "apps/job-tracker",
  "repo": "career-hub",
  "path": "apps/job-tracker/src/app/saveFlow.ts",
  "why": "what makes this file exemplary - the property to imitate",
  "ref": "optional-commit-sha"
}
```

- `id` - `^[a-z0-9][a-z0-9-]*(\/[a-z0-9][a-z0-9-]*)*$`, unique. This is
  the citation key: agents find the exemplar by this string.
- `area` - one of the 9 canonical areas (see hill file). For sibling
  exemplars, the career-hub area where the pattern is most useful.
- `repo` - `"career-hub"` = this repo (any checkout/worktree);
  anything else = sibling checkout at `../<repo>`.
- `path` - forward-slash repo-relative path, no `..`.
- `kind: "link"` (optional) - external exemplar: needs `url` (https) +
  `commit`. Links are informational and NEVER counted by the metric.
- `why` - >= 20 chars naming the concrete exemplary property. Required
  judgment: "it exists" is not a reason.

## Rules

1. **Every exemplar must be cited.** Its `id` must appear verbatim in
   `AGENTS.md`, `.agents/context/**`, or `.agents/skills/**` - surfaces
   agents actually read. Citing inside this directory or the hill file
   does not count (verify.mjs fails on orphans).
2. **Exemplars must pass current gates.** Never register generated,
   vendored (`.standards/`), snapshot, or locale-dictionary files.
3. **Re-review on drift.** If an exemplar file changes materially,
   re-check it still exemplifies; re-point `path`/`ref` or prune it.
   Broken paths fail verify - that's the drift alarm working.
4. **Sibling repos are read-only sources.** Never write to them from
   here; `repo-missing` (checkout absent) is tolerated, `broken` is not.

## Adding an exemplar

1. Pick a file that passes gates and embodies a property worth copying.
2. Add the entry to `index.json` (keep `why` concrete).
3. Cite the `id` where agents will see it - usually the area's
   `.agents/context/<area>.md` "Exemplars" section, or a SKILL.md when
   the exemplar is skill-specific.
4. Run `node .agents/exemplars/verify.mjs` - must print OK.
