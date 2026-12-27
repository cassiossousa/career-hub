import { applyAgentRunUrl } from './applyAgent';

describe('applyAgentRunUrl', () => {
  it('builds the agent run page URL', () => {
    expect(applyAgentRunUrl(42)).toBe('http://127.0.0.1:4783/runs/42');
  });
});
