/**
 * Second-chance option matching for selects/comboboxes: exact and
 * substring matching misses answers like "Homem cis" against
 * "Cisgenero"/"Man"/"Woman" option sets. Token overlap with a small
 * pt/en gender alias table gives the leeway, and the pick only lands
 * when a single option scores strictly highest.
 */

const MIN_TOKEN_LENGTH = 3;

// Inside the lookup, not module scope: Stryker marks module-level mutants
// static, so per-test coverage would only ever run them against whichever
// spec imports the module first and real alias tests could never kill them.
function aliasesFor(token: string): readonly string[] {
  const aliases: Record<string, readonly string[]> = {
    homem: ['man', 'male', 'masculino'],
    masculino: ['man', 'male', 'homem'],
    man: ['homem', 'masculino'],
    male: ['homem', 'masculino'],
    mulher: ['woman', 'female', 'feminino'],
    feminino: ['woman', 'female', 'mulher'],
    woman: ['mulher', 'feminino'],
    female: ['mulher', 'feminino'],
  };
  return aliases[token] ?? [];
}

function tokens(value: string): string[] {
  return value
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length >= MIN_TOKEN_LENGTH);
}

function tokenMatches(wanted: string, option: string): boolean {
  if (option.startsWith(wanted)) return true;
  return wanted.startsWith(option);
}

function tokenHit(
  wantedToken: string,
  optionTokens: readonly string[],
): boolean {
  const candidates = [wantedToken, ...aliasesFor(wantedToken)];
  return candidates.some((candidate) =>
    optionTokens.some((optionToken) => tokenMatches(candidate, optionToken)),
  );
}

function scoreOption(option: string, wantedTokens: readonly string[]): number {
  const optionTokens = tokens(option);
  return wantedTokens.filter((wanted) => tokenHit(wanted, optionTokens)).length;
}

/**
 * Index of the option with the strictly highest token-overlap score,
 * or -1 when nothing scores or the top score is tied.
 */
export function bestOptionIndex(
  options: readonly string[],
  wanted: string,
): number {
  const wantedTokens = tokens(wanted);
  const scores = options.map((option) => scoreOption(option, wantedTokens));
  const top = Math.max(...scores);
  if (top === 0) return -1;
  return scores.filter((score) => score === top).length === 1
    ? scores.indexOf(top)
    : -1;
}
