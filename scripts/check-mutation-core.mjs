#!/usr/bin/env node
/**
 * Mutation-tests each workspace's core on every run - the diff-based gate
 * only covers changed files, so pre-existing weak spots would never
 * surface. Core globs live in scripts/mutation-targets.mjs.
 */
import { createLogger } from './logger.mjs';
import {
  expandCoreFiles,
  logShardSummary,
  resolveMutationWorkspace,
  shardFiles,
} from './mutation-targets.mjs';
import { runStryker } from './run-stryker.mjs';

const log = createLogger('check-mutation-core');
const { workspaceDir, workspace, workspaceRoot, dryRun, extraArgs, shard } =
  resolveMutationWorkspace('check-mutation-core.mjs');

// Sharded runs expand the core globs to an explicit file subset - the glob
// string itself cannot express "every nth file". Files are assigned by
// estimated cost (mutation-shard-weights.json + LOC fallback), not count.
const coreFiles = shard ? expandCoreFiles(workspaceDir, workspace) : null;
const targets = coreFiles ? shardFiles(coreFiles, shard, workspaceDir) : null;

if (shard && targets.length === 0) {
  log.info(`Shard ${shard.index}/${shard.total} has no core files - skipping.`);
  process.exit(0);
}

if (dryRun) {
  log.info(
    `Mutation targets (${workspaceDir}${shard ? `, shard ${shard.index}/${shard.total}` : ''}): ` +
      (targets ? `${targets.length} files` : workspace.coreGlobs),
  );
  if (coreFiles) {
    logShardSummary(log, coreFiles, shard.total, workspaceDir);
  }
  process.exit(0);
}

runStryker(workspaceRoot, targets ? targets.join(',') : workspace.coreGlobs, {
  ignoreStatic: true,
  configFile: 'stryker.core.config.mjs',
  extraArgs,
});
