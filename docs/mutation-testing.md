# Mutation testing

How career-hub decides what to mutate, how CI pays for it, and how to keep
the shard matrix balanced. Read this before touching `check-mutation-*`,
`mutation-targets.mjs`, `mutation-shards.mjs`, `mutation-ranges.mjs`,
`mutation-diff-lines.mjs`, `mutation-shard-weights.*`, `mutation-plan.mjs`,
or the `mutation` jobs in
`.github/workflows/ci.yml`.

## Strategy: two tiers, not one sweep

Mutation testing is deliberately **not** a whole-repo sweep on every push.
The industry evidence is unambiguous:

- **Google** ("Practical Mutation Testing at Scale", TSE 2021) runs
  mutation analysis only on _changed, covered lines in the patch_, surfaces
  surviving mutants as code-review findings, and suppresses unproductive
  ("arid") mutants at generation time. Whole-codebase analysis per push is
  not their model either.
- **The Pitest team** documents that infrequent full runs (overnight CI)
  produce results nobody reads - all the cost, none of the benefit. Value
  comes from fast feedback on changed code.

career-hub's two gates map onto that:

| Gate | Script                | Scope                                                                                                                                                                            | Runs              |
| ---- | --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------- |
| Diff | `check-mutation-diff` | Changed _lines_ (merged `git diff -U0` hunks -> `file:l:c-l` mutate targets); the report only contains in-range mutants, so the per-file floor scores exactly the diff's mutants | Every PR, sharded |
| Core | `check-mutation-core` | Each workspace's declared pure-logic core (`coreGlobs` in `scripts/mutation-targets.mjs`)                                                                                        | Every PR, sharded |

The diff gate is the Google model - mutants are generated only inside the
diff's changed-line ranges (`mutation-diff-lines.mjs`), so a one-line fix
in a heavy file costs its own mutants, not the file's whole set. The
accepted blind spot: mutants spanning changed and unchanged lines are not
generated, and pure deletions emit no range. The core gate is the
aggregate floor: without it, pre-existing weak spots would never surface
because the diff gate only looks at what changed. Both share the same
shard matrix, weights, and incremental cache.

**Incremental reuse is what makes this affordable.** `stryker.base.mjs`
sets `incremental: true`; each shard caches
`reports/stryker-incremental.json` in CI and Stryker reuses verdicts for
mutants whose source and covering tests are unchanged. A PR that touches
nothing under a workspace's core re-tests ~0 mutants there. The cost
concentrates exactly where the risk is: changed code and its dependents.

## The pipeline

```
coreGlobs (registry)
  -> expandCoreFiles        glob -> sorted workspace-relative file list
  -> coreMutationUnits      files -> mutation UNITS:
                             whole files, or `file:startLine:startCol-endLine[:endCol]`
                             range targets for files over RANGE_SPLIT_MIN_WEIGHT
                             (committed `ranges` in mutation-shard-weights.json,
                             honored only while the source hash matches)
  -> coreShardPlan          units -> LPT bins by estimated weight
  -> --shard i/n             each CI leg mutates only its bin's targets
  -> reports/*.json          uploaded as mutation-report-* artifacts
  -> mutation-shard-weights  reports -> committed per-file weights + ranges
```

Weight model (`scripts/mutation-shard-weights.mjs`): a mutant's measured
`duration` (ms) when the report carries one - Timeout mutants cost
60-170s each and dominate; duration-less mutants fall back to a
covering-spec-test proxy. Files absent from reports are estimated at
runtime as LOC x workspace density (`meta` in the weights file). Type-only
modules instrument 0 mutants and weigh ~0 regardless of line count.

**Ranges exist because files are indivisible to LPT.** Stryker's
`--mutate file:start-end` only mutates mutants _fully inside_ a range, so
`mutation-ranges.mjs` cuts heavy files only at positions no mutant span
crosses. Each entry carries a source hash: drift degrades balancing to the
whole file, never coverage.

## Shard planning: computed, not hand-tuned

The matrix is **generated**, not maintained. `scripts/mutation-plan.mjs`
expands every workspace's core surface, builds the same units the gates
use, LPT-packs them, and emits the CI matrix as JSON. The `mutation-plan`
CI job feeds it to `strategy.matrix.include` via `fromJSON`.

- **The only knob is `SHARD_COUNTS`** in `mutation-plan.mjs` - one integer
  per workspace dir. Raise it when the summary table shows a heavy tail;
  the repartition is automatic. Counts clamp to the unit count so no runner
  is spent on an empty shard.
- **It cannot drift from the gates.** `coreShardPlan` returns the exact
  bins `check-mutation-core --shard i/n` resolves at run time - same units,
  same deterministic LPT. The previous ~120-line hand-maintained `include`
  list went stale every time a file grew; that drift is why "one shard"
  always ended up holding hours of work.
- **Read the balance before tuning.** `node scripts/mutation-plan.mjs`
  prints per-workspace `files / units -> shards (loads: ...)` on stderr;
  `--summary` lists every leg. Loads are in the weights file's units
  (measured ms where reports carry durations, proxy units elsewhere -
  compare within a workspace, not across).

## Weights lifecycle

`mutation-shard-weights.json` is committed, deterministic (no timestamps),
and regenerated from **real CI reports**, not local runs:

```bash
# Download every shard's report from a green run
gh run download <run-id> -n mutation-report-job-tracker-1   # ... per shard

# Merge them into the weights file
node scripts/mutation-shard-weights.mjs apps/job-tracker \
  --report <shard1>/reports/mutation/mutation.json \
  --report <shard2>/reports/mutation/mutation.json \
  ... --write
```

- Repeatable `--report` flags exist precisely for merging shard artifacts;
  test ids are only unique within one report, so each is reduced
  independently and file weights merge first-wins.
- Regenerate after any change to the mutation surface (new core files,
  big refactors) or when the summary table shows systematic imbalance.
  Stale weights degrade balance, never correctness - missing files fall
  back to LOC x density estimates.
- A structural refactor invalidates a file's `ranges` hash before fresh
  reports exist. In that window the entry may be hand-tiled at function
  boundaries (weights estimated from mutant counts) so the file still
  splits; the next report-backed `--write` replaces it with measured
  parts.
- `npm run mutation:weights` wraps the script; see its `--help` usage for
  single-workspace runs against local `reports/` (faster iteration, but
  local timings, not CI's).

## Mutant policy

- **`--ignoreStatic` everywhere.** Static mutants run the full suite per
  mutant and dominated wall-clock for near-zero signal; both gates pass it.
- **A workspace joins `MUTATION_WORKSPACES` only with specs.** Mutating
  untested code produces permanently red gates - the registry comment says
  this; extend `coreGlobs` only when coverage exists.
- **Test harnesses stay out.** `src/test`, `src/testkit`, spec files,
  `.d.ts`, and generated contracts are excluded by glob or by the
  `emitsRuntimeCode`/`emitsMutableCode` probes (re-export barrels and
  pure-type modules instrument 0 mutants and would fail Stryker's dry run).
- **Arid-mutant discipline (Google's term).** Don't mutate what no test
  could meaningfully assert - logging, trivial re-exports, type-only
  surface. If a mutant class is consistently unkillable, the fix is
  narrowing the mutation surface or improving the tests, not raising
  thresholds.

## Case study: the `client.ts` pole (2026-12)

`apps/job-tracker/src/services/api/client.ts` weighed **7.54M ms** - about
100x the next file - with no `ranges` entry, so one shard absorbed ~2h of
mutant time every run while 13 others idled. Two compounding causes:

1. **Coverage fan-out.** The XHR transport sits under every `api/*.ts`
   module, so each of its 109 mutants was covered by ~12 of 19 spec files
   (~131s per mutant). Inherent to a transport layer - not fixable by
   faster tests.
2. **An indivisible mutant span.** `BlockStatement` mutants covered nearly
   all of `request()` (lines 111-141), so even range-cutting produced one
   5.5M ms part. Files can only be split where no mutant spans the cut.

Fix: split the client into `client/{types,errors,response,request,index}`
with the transport decomposed into ~15-line functions, so both the
range-cutting (core gate) and file-level sharding (diff gate) can divide
the weight. `index.ts` re-exports the full surface - zero import changes,
existing specs pass unmodified.

**Residual known pole:** a PR touching `client/request.ts` still
diff-mutates that whole file on one shard (~its share of the weight).
The follow-up, if it ever bites, is range-aware diff targets plus
range-scoped floor scoring in `check-mutation-floor` - deliberately not
built yet.

## Runbook

| Task                                   | Command                                                                                                                           |
| -------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| See the current shard plan + balance   | `node scripts/mutation-plan.mjs --summary`                                                                                        |
| Dry-run one gate's targets for a shard | `node scripts/check-mutation-core.mjs <ws> -- --shard i/n --dry-run` (same for `check-mutation-diff`, run from the workspace dir) |
| Regenerate weights from CI reports     | `gh run download` + `node scripts/mutation-shard-weights.mjs <ws> --report ... --write`                                           |
| Add a workspace to mutation            | registry entry in `scripts/mutation-targets.mjs` + `SHARD_COUNTS` in `mutation-plan.mjs` + stryker configs                        |
| CI matrix shape                        | `mutation-plan` job -> `fromJSON` -> `mutation` legs -> `mutation-gate` (the only required context)                               |
