/**
 * Link target for the local apply-agent (apps/apply-agent). Unlike the
 * extension bridge there is no handshake - the agent is a localhost server
 * the user starts with `npm run agent`, so the button is a plain link and
 * a dead agent surfaces as a browser connection error.
 */

// Must match APPLY_AGENT_PORT in apps/apply-agent/.env.example.
export const APPLY_AGENT_BASE_URL = 'http://127.0.0.1:4783';

export function applyAgentRunUrl(runId: number): string {
  return `${APPLY_AGENT_BASE_URL}/runs/${runId}`;
}
