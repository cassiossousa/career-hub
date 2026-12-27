import './fillEntry';

interface AgentFillScope {
  almostApplyStartFill?: () => Promise<void>;
}

const scope = globalThis as typeof globalThis & AgentFillScope;

describe('fillEntry', () => {
  it('installs the start-fill hook on globalThis', () => {
    expect(typeof scope.almostApplyStartFill).toBe('function');
  });
});
