# no-lint-suppressions

Forbid lint/type suppression comments.

Port of the retired `scripts/check-lint-suppressions.mjs` gate. Banned
patterns: `eslint-disable`, `oxlint-disable`, `biome-ignore`,
`prettier-ignore`, `@ts-ignore`, `@ts-expect-error`, `@ts-nocheck`.

The rule scans AST comments only - string literals containing these
patterns (fixtures, docs-in-code) are not flagged, which is strictly
tighter than the old line-regex script.

Fix the underlying problem instead of silencing the rule.
