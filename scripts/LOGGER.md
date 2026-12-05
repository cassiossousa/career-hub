# Script Logger

All scripts in `scripts/` use a Docker-style structured logger for consistent, machine-parsable output.

## Format

```
[TIMESTAMP] [LEVEL] [COMPONENT] message
```

- **TIMESTAMP**: ISO 8601 (YYYY-MM-DDTHH:mm:ss.sssZ)
- **LEVEL**: DEBUG, INFO, WARN, ERROR
- **COMPONENT**: Script name or custom component identifier

## Usage

```javascript
import { createLogger } from './logger.mjs';

const log = createLogger('my-script');

log.info('Processing files...');
log.warn('Using fallback value');
log.error('Failed to process', { file: 'foo.ts' });
log.debug('Detailed state', { count: 42 });
```

## Convenience Methods

```javascript
// Step progress
log.step(1, 5, 'Processing file'); // [1/5] Processing file

// Job tracking
log.jobStart('lint', 'repo-wide'); // Starting: repo-wide | lint
log.jobEnd('lint', 'repo-wide', { code: 0, ms: 1234 }); // ok repo-wide | lint (1234ms)
log.jobEnd('lint', 'repo-wide', { code: 1, ms: 1234 }); // FAIL repo-wide | lint (1234ms)
log.jobEnd('lint', 'repo-wide', {
  code: 0,
  ms: 0,
  tail: 'not run because prerequisite(s) failed: build',
}); // NOT RUN repo-wide | lint (0ms)
```

## Log Levels

Default level is `INFO`. Can be changed:

```javascript
const log = createLogger('my-script', 'DEBUG'); // Show debug messages
log.setLevel('WARN'); // Change at runtime
```

Levels (in order of verbosity):

- DEBUG (0) - Detailed debugging information
- INFO (1) - General informational messages
- WARN (2) - Warning messages
- ERROR (3) - Error messages

## Color Coding

When output is to a TTY (not redirected):

- INFO: blue
- WARN: yellow
- ERROR: red
- DEBUG: gray

Redirected output (CI logs, files) uses plain text for better machine parsing.

## Integration with Scripts

The following scripts have been updated to use the logger:

- `verify-all.mjs`
- `run-script-plan.mjs`
- `script-runner.mjs`
- `check-diff-coverage.mjs`
- `check-ascii.mjs`
- `check-tree.mjs`
- `check-environment-variables.mjs`
- `check-new-code-tests.mjs`
- `pre-push-check.mjs`
- `check-gate-lib.mjs` (accepts optional logger parameter)

When adding new scripts, import and use the logger:

```javascript
#!/usr/bin/env node
import { createLogger } from './logger.mjs';

const log = createLogger('script-name');

// Use log.info() for success messages
// Use log.error() for failures
// Use log.warn() for warnings
// Use log.debug() for detailed diagnostics
```

## Benefits

1. **Consistent format**: All scripts output the same structured format
2. **Machine-parsable**: Easy to parse logs with tools
3. **Timestamps**: Every message includes a precise timestamp
4. **Component tracking**: Clear which script emitted each message
5. **Color coding**: Human-readable in terminals, plain text in logs
6. **Level filtering**: Can control verbosity without code changes
