# no-long-or-chain

Disallow `||` fallback chains longer than 5 operands.

Port of the retired `scripts/check-logical-or-chains.mjs` gate. Long
truthy/falsy cascades hide precedence and invite copy-paste drift; split
the fallback chain into named steps instead.

## Examples

```ts
// Fails: 6 operands
const label = a || b || c || d || e || f;

// Passes: exactly 5
const label = a || b || c || d || e;

// `&&`/`??` bound the chain - each pure `||` group counts separately
const ok = (a || b || c) && (d || e || f);
```

Parentheses are flattened, matching the old script's `unwrapParens`.
