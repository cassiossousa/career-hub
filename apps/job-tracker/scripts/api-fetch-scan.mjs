// apiFetch-wrapper call scanning for check-api-mocks.mjs: endpoint modules
// call the apiFetch wrappers with literal first-arg URLs; each wrapper maps
// to exactly one HTTP method. fetchAllPages takes the URL from a `urlFor`
// callback; its first /api literal inside the call is the endpoint (GET).

// apiFetch.ts is the single transport module: its apiClient calls take the
// URL as a parameter, so literal coverage is enforced at the wrapper call
// sites instead.
const TRANSPORT_FILE = 'src/services/api/apiFetch.ts';
const CLIENT_FILE = 'src/services/api/client.ts';

const WRAPPERS = {
  getJson: 'get',
  getJsonOrNull: 'get',
  postJson: 'post',
  putJson: 'put',
  patchJson: 'patch',
  deleteJson: 'delete',
};
const WRAPPER_RE = new RegExp(
  `\\b(${Object.keys(WRAPPERS).join('|')})\\s*(?:<[^>]*>)?\\s*\\(\\s*` +
    '(`([^`]*)`|\'([^\']*)\'|"([^"]*)")',
  'g',
);
const FETCH_ALL_RE = /\bfetchAllPages\s*\(/g;
const FETCH_ALL_URL_RE = /[`'"]([^`'"]*\/api\/[^`'"]*)[`'"]/;
const WRAPPER_OPENER_RE = new RegExp(
  `\\b(${Object.keys(WRAPPERS).join('|')})\\s*(?:<[^>]*>)?\\s*\\(`,
  'g',
);

export function isApiLayerFile(rel, text) {
  const underApiDir = rel.startsWith('src/services/api/');
  const supportFile = rel.includes('generated/') || rel.includes('schemas/');
  const exemptModule = rel === TRANSPORT_FILE || rel === CLIENT_FILE;
  return (
    underApiDir && !supportFile && !exemptModule && text.includes('apiFetch')
  );
}

// Finds wrapper-call openers whose first argument is not a string literal
// and not itself inside a literal match - i.e. dynamic URLs the gate must
// reject. `key` is the matched wrapper name for the caller to map.
export function findDynamicOpeners(text, openerRe, literalRe) {
  const literalSpans = [...text.matchAll(literalRe)].map((m) => [
    m.index,
    m.index + m[0].length,
  ]);
  const dynamic = [];
  for (const opener of text.matchAll(openerRe)) {
    const after = text.slice(
      opener.index + opener[0].length,
      opener.index + opener[0].length + 40,
    );
    const isLiteral = /^[`'"]/.test(after.trimStart());
    const insideLiteral = literalSpans.some(
      ([s, e]) => opener.index >= s && opener.index < e,
    );
    if (!isLiteral && !insideLiteral) {
      dynamic.push({ key: opener[1], index: opener.index });
    }
  }
  return dynamic;
}

function dynamicWrapperOpeners(text) {
  return findDynamicOpeners(text, WRAPPER_OPENER_RE, WRAPPER_RE).map((d) => ({
    method: WRAPPERS[d.key],
    index: d.index,
  }));
}

// Returns { literal: [{method, raw, index}], dynamic: [{method, index}] }.
export function collectApiFetchCalls(text) {
  const literal = [];
  for (const match of text.matchAll(WRAPPER_RE)) {
    literal.push({
      method: WRAPPERS[match[1]],
      raw: match[3] ?? match[4] ?? match[5] ?? '',
      index: match.index,
    });
  }
  for (const match of text.matchAll(FETCH_ALL_RE)) {
    const window = text.slice(match.index, match.index + 600);
    const urlMatch = FETCH_ALL_URL_RE.exec(window);
    if (urlMatch === null) {
      literal.push({ method: 'get', raw: null, index: match.index });
      continue;
    }
    literal.push({
      method: 'get',
      raw: urlMatch[1],
      index: match.index,
    });
  }
  return { literal, dynamic: dynamicWrapperOpeners(text) };
}
