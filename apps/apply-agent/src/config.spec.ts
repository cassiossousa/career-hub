import { loadConfig } from './config';

const saved = {
  API_KEY: process.env.API_KEY ?? '',
  API_BASE_URL: process.env.API_BASE_URL ?? '',
  AGENT_PORT: process.env.AGENT_PORT ?? '',
  AGENT_HEADLESS: process.env.AGENT_HEADLESS ?? '',
  AGENT_FILL_TIMEOUT_MIN: process.env.AGENT_FILL_TIMEOUT_MIN ?? '',
  AGENT_PROFILE_DIR: process.env.AGENT_PROFILE_DIR ?? '',
};

beforeEach(() => {
  process.env.API_KEY = 'test-key';
  process.env.API_BASE_URL = '';
  process.env.AGENT_PORT = '';
  process.env.AGENT_HEADLESS = '';
  process.env.AGENT_FILL_TIMEOUT_MIN = '';
  process.env.AGENT_PROFILE_DIR = '';
});

afterEach(() => {
  process.env.API_KEY = saved.API_KEY;
  process.env.API_BASE_URL = saved.API_BASE_URL;
  process.env.AGENT_PORT = saved.AGENT_PORT;
  process.env.AGENT_HEADLESS = saved.AGENT_HEADLESS;
  process.env.AGENT_FILL_TIMEOUT_MIN = saved.AGENT_FILL_TIMEOUT_MIN;
  process.env.AGENT_PROFILE_DIR = saved.AGENT_PROFILE_DIR;
});

describe('loadConfig', () => {
  it('applies defaults', () => {
    const config = loadConfig();

    expect(config.apiBaseUrl).toBe('https://career-hub-api-401o.onrender.com');
    expect(config.apiKey).toBe('test-key');
    expect(config.port).toBe(4783);
    expect(config.headless).toBe(false);
    expect(config.fillTimeoutMs).toBe(20 * 60_000);
    expect(config.profileDir).toContain('.almost-apply-agent');
    expect(config.bundlePath).toContain('agent-fill.iife.js');
  });

  it('reads overrides from env', () => {
    process.env.API_BASE_URL = 'http://localhost:8000/';
    process.env.AGENT_PORT = '9999';
    process.env.AGENT_HEADLESS = 'true';
    process.env.AGENT_FILL_TIMEOUT_MIN = '5';
    process.env.AGENT_PROFILE_DIR = '/tmp/aa-profile';

    const config = loadConfig();

    expect(config.apiBaseUrl).toBe('http://localhost:8000');
    expect(config.port).toBe(9999);
    expect(config.headless).toBe(true);
    expect(config.fillTimeoutMs).toBe(5 * 60_000);
    expect(config.profileDir).toBe('/tmp/aa-profile');
  });

  it('throws when API_KEY is missing', () => {
    delete process.env.API_KEY;
    expect(() => loadConfig()).toThrow(/API_KEY/);

    process.env.API_KEY = '   ';
    expect(() => loadConfig()).toThrow(/API_KEY/);
  });

  it('rejects invalid port and timeout', () => {
    process.env.AGENT_PORT = 'abc';
    expect(() => loadConfig()).toThrow(/AGENT_PORT/);

    process.env.AGENT_PORT = '70000';
    expect(() => loadConfig()).toThrow(/AGENT_PORT/);

    process.env.AGENT_PORT = '4783';
    process.env.AGENT_FILL_TIMEOUT_MIN = '0';
    expect(() => loadConfig()).toThrow(/AGENT_FILL_TIMEOUT_MIN/);
  });
});
