// MSW's tough-cookie dependency pulls in the full tldts public-suffix trie
// (~700 kB raw) just for CookieJar domain matching. The demo mocks never set
// cookies, so a last-two-labels approximation is sufficient and keeps
// CookieJar functional.
export function getDomain(hostname) {
  const labels = String(hostname).split('.').filter(Boolean);
  if (labels.length <= 2) return labels.join('.') || null;
  return labels.slice(-2).join('.');
}
