import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getBaseUrl, getConfigPath, getToken, saveConfig } from './config.js';
import { DOCSYNC_CLIENT_DATA_DIR_ENV } from './local.js';

const tempDirs: string[] = [];
let tempHome = '';

function makeTempDir(prefix = 'docz-config-'): string {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

function writeJson(filePath: string, value: unknown): void {
  mkdirSync(join(filePath, '..'), { recursive: true });
  writeFileSync(filePath, JSON.stringify(value, null, 2));
}

beforeEach(() => {
  tempHome = makeTempDir('docz-home-');
  vi.stubEnv('HOME', tempHome);
  vi.stubEnv('USERPROFILE', tempHome);
  vi.stubEnv('DOCSYNC_API_TOKEN', undefined);
  vi.stubEnv('DOCSYNC_BASE_URL', undefined);
  vi.stubEnv(DOCSYNC_CLIENT_DATA_DIR_ENV, undefined);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  for (const dir of tempDirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

describe('config token resolution', () => {
  it('prefers DOCSYNC_API_TOKEN over CLI and desktop client configs', () => {
    writeJson(join(tempHome, '.docz', 'config.json'), {
      token: 'cli-token',
    });
    writeJson(join(tempHome, '.docsync', 'config.json'), {
      token: 'client-token',
    });
    vi.stubEnv('DOCSYNC_API_TOKEN', 'env-token');

    expect(getToken()).toBe('env-token');
  });

  it('preserves explicit empty DOCSYNC_API_TOKEN without falling back to files', () => {
    writeJson(join(tempHome, '.docz', 'config.json'), {
      token: 'cli-token',
    });
    writeJson(join(tempHome, '.docsync', 'config.json'), {
      token: 'client-token',
    });
    vi.stubEnv('DOCSYNC_API_TOKEN', '');

    expect(getToken()).toBe('');
  });

  it('prefers ~/.docz/config.json over desktop client ~/.docsync/config.json', () => {
    writeJson(join(tempHome, '.docz', 'config.json'), {
      token: 'cli-token',
    });
    writeJson(join(tempHome, '.docsync', 'config.json'), {
      token: 'client-token',
    });

    expect(getToken()).toBe('cli-token');
  });

  it('falls back to desktop client ~/.docsync/config.json when ~/.docz/config.json has no token', () => {
    writeJson(join(tempHome, '.docsync', 'config.json'), {
      server_url: 'https://client.example.com',
      token: 'client-jwt-token',
      refresh_token: 'client-refresh-token',
    });

    expect(getToken()).toBe('client-jwt-token');
  });

  it('falls back to desktop client config when ~/.docz/config.json has blank token', () => {
    writeJson(join(tempHome, '.docz', 'config.json'), {
      base_url: 'https://cli.example.com',
      token: '   ',
    });
    writeJson(join(tempHome, '.docsync', 'config.json'), {
      token: 'client-jwt-token',
    });

    expect(getToken()).toBe('client-jwt-token');
  });

  it('reads desktop client token from DOCSYNC_CLIENT_DATA_DIR when set', () => {
    const customClientDir = makeTempDir('docsync-client-');
    writeJson(join(tempHome, '.docsync', 'config.json'), {
      token: 'default-client-token',
    });
    writeJson(join(customClientDir, 'config.json'), {
      token: 'custom-client-token',
    });
    vi.stubEnv(DOCSYNC_CLIENT_DATA_DIR_ENV, customClientDir);

    expect(getToken()).toBe('custom-client-token');
  });

  it('reuses desktop client token even when DOCSYNC_BASE_URL differs from server_url', () => {
    writeJson(join(tempHome, '.docsync', 'config.json'), {
      server_url: 'https://prod.example.com',
      token: 'client-jwt-token',
    });
    vi.stubEnv('DOCSYNC_BASE_URL', 'https://staging.example.com');

    expect(getBaseUrl()).toBe('https://staging.example.com');
    expect(getToken()).toBe('client-jwt-token');
  });

  it('returns undefined cleanly when config files are missing, malformed, or non-object', () => {
    expect(getToken()).toBeUndefined();

    const doczPath = join(tempHome, '.docz', 'config.json');
    const clientPath = join(tempHome, '.docsync', 'config.json');
    mkdirSync(join(tempHome, '.docz'), { recursive: true });
    mkdirSync(join(tempHome, '.docsync'), { recursive: true });
    writeFileSync(doczPath, '{invalid json');
    writeFileSync(clientPath, 'null');

    expect(getToken()).toBeUndefined();
  });
});

describe('config base URL resolution and saving', () => {
  it('resolves base URL in priority: env > ~/.docz/config.json > desktop client server_url > default', () => {
    expect(getBaseUrl()).toBe('https://docz.zhenguanyu.com');

    writeJson(join(tempHome, '.docsync', 'config.json'), {
      server_url: 'https://client.example.com',
    });
    expect(getBaseUrl()).toBe('https://client.example.com');

    writeJson(join(tempHome, '.docz', 'config.json'), {
      base_url: 'https://cli.example.com',
    });
    expect(getBaseUrl()).toBe('https://cli.example.com');

    vi.stubEnv('DOCSYNC_BASE_URL', 'https://env.example.com');
    expect(getBaseUrl()).toBe('https://env.example.com');
  });

  it('writes only ~/.docz/config.json and leaves desktop client config untouched', () => {
    const clientPath = join(tempHome, '.docsync', 'config.json');
    const clientPayload = {
      server_url: 'https://client.example.com',
      token: 'client-jwt-token',
      refresh_token: 'client-refresh-token',
    };
    writeJson(clientPath, clientPayload);
    const before = readFileSync(clientPath, 'utf-8');

    saveConfig('https://cli.example.com', 'cli-api-token');

    expect(getConfigPath()).toBe(join(tempHome, '.docz', 'config.json'));
    expect(JSON.parse(readFileSync(getConfigPath(), 'utf-8'))).toEqual({
      base_url: 'https://cli.example.com',
      token: 'cli-api-token',
    });
    expect(readFileSync(clientPath, 'utf-8')).toBe(before);
  });
});
