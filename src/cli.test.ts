import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { runCLI } from './cli.js';

const originalExitCode = process.exitCode;

type Invocation = {
  logs: string[];
  stdout: string;
  stderr: string;
  exitCode: string | number | null | undefined;
};

beforeEach(() => {
  vi.stubEnv('DOCSYNC_API_TOKEN', 'fake-token');
  vi.stubEnv('DOCSYNC_BASE_URL', 'https://docz.invalid');
  Reflect.set(globalThis, '__VERSION__', 'test');
  process.exitCode = undefined;
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  Reflect.deleteProperty(globalThis, '__VERSION__');
  process.exitCode = originalExitCode;
});

async function invoke(argv: string[]): Promise<Invocation> {
  const logs: string[] = [];
  let stdout = '';
  let stderr = '';
  vi.spyOn(console, 'log').mockImplementation((message?: unknown) => {
    logs.push(String(message));
  });
  vi.spyOn(process.stdout, 'write').mockImplementation((chunk) => {
    stdout += String(chunk);
    return true;
  });
  vi.spyOn(process.stderr, 'write').mockImplementation((chunk) => {
    stderr += String(chunk);
    return true;
  });

  await runCLI(argv, 'test');
  return { logs, stdout, stderr, exitCode: process.exitCode };
}

function expectSheetArgumentFailure(result: Invocation): void {
  expect(result.logs).toHaveLength(1);
  expect(JSON.parse(result.logs[0])).toMatchObject({
    outcome: 'FAILED',
    phase: 'validate',
    unit_id: null,
    identity_resolved: false,
    collaboration_status: 'NOT_STARTED',
    failure_code: 'sheet_arguments_invalid',
  });
  expect(result.stderr).toBe('');
  expect(result.exitCode).toBe(1);
}

describe('CLI entrypoint contract', () => {
  it.each([
    [
      'create option without value',
      ['sheet', 'create', 'target', '--json', '--timeout'],
    ],
    [
      'create --json consumed as option value',
      ['sheet', 'create', 'target', '--timeout', '--json'],
    ],
    [
      'create unknown sensitive option',
      ['sheet', 'create', 'target', '--json', '--secret-token', 'never-print'],
    ],
    [
      'create extra argument',
      ['sheet', 'create', 'target', 'extra-never-print', '--json'],
    ],
    [
      'get option without value',
      ['sheet', 'get', 'target', '--json', '--range'],
    ],
    [
      '--json consumed as a value',
      ['sheet', 'get', 'target', '--range', '--json'],
    ],
    [
      'set option without value',
      [
        'sheet',
        'set',
        'target',
        '--range',
        'Sheet1!A1',
        '--values-json',
        '--json',
      ],
    ],
    [
      'unknown sensitive option',
      [
        'sheet',
        'get',
        'target',
        '--range',
        'Sheet1!A1',
        '--json',
        '--secret-token',
        'never-print',
      ],
    ],
    [
      'extra argument',
      [
        'sheet',
        'get',
        'target',
        'extra-never-print',
        '--range',
        'Sheet1!A1',
        '--json',
      ],
    ],
  ])('returns bounded JSON for %s', async (_name, argv) => {
    const result = await invoke(argv);
    expectSheetArgumentFailure(result);
    expect(JSON.stringify(result)).not.toContain('never-print');
  });

  it('preserves Sheet help without appending a failure envelope', async () => {
    const result = await invoke(['sheet', 'get', '--json', '--help']);
    expect(result.logs).toEqual([]);
    expect(result.stdout).toContain('Usage: docz sheet get');
    expect(result.stderr).toBe('');
    expect(result.exitCode).toBeUndefined();

    const createHelp = await invoke(['sheet', 'create', '--json', '--help']);
    expect(createHelp.logs).toEqual([]);
    expect(createHelp.stdout).toContain('Usage: docz sheet create');
    expect(createHelp.stderr).toBe('');
    expect(createHelp.exitCode).toBeUndefined();
  });

  it('preserves the standard version path', async () => {
    const result = await invoke(['--version']);
    expect(result.logs).toEqual([]);
    expect(result.stdout.trim()).toBe('test');
    expect(result.stderr).toBe('');
    expect(result.exitCode).toBeUndefined();
  });

  it('preserves human-readable errors outside Sheet JSON mode', async () => {
    const result = await invoke(['sheet', 'get', 'target', '--unknown']);
    expect(result.logs).toEqual([]);
    expect(result.stderr).toContain("error: unknown option '--unknown'");
    expect(result.exitCode).toBe(1);
  });

  it('runs sheet create through CLI with exit codes 0, 1, and 2', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch');

    // 1. Success (exit 0, JSON mode)
    fetchMock.mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith('/api/spaces')) {
        return new Response(
          JSON.stringify([
            {
              id: 'space-1',
              name: 'G160-研发',
              slug: 'yanfa',
              owner_id: 'u1',
              is_private: false,
              created_at: '2026-01-01T00:00:00Z',
              member_count: 2,
            },
          ]),
          { headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.endsWith('/api/spaces/space-1/sheets/create')) {
        return new Response(
          JSON.stringify({
            unit_id: 'unit-1',
            file_path: 'reports/Budget.sheet.json',
            file_id: 'ref-1',
            id: 'meta-1',
          }),
          { headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response('not found', { status: 404 });
    });

    const okRes = await invoke([
      'sheet',
      'create',
      'G160-研发:reports/Budget',
      '--json',
    ]);
    expect(okRes.exitCode).toBe(0);
    expect(JSON.parse(okRes.logs[0])).toEqual({
      outcome: 'SYNCED',
      phase: 'create',
      space_id: 'space-1',
      path: 'reports/Budget.sheet.json',
      file_ref_id: 'ref-1',
      unit_id: 'unit-1',
      identity_resolved: true,
      collaboration_status: 'NOT_STARTED',
      range: null,
    });

    // 2. Human-readable mode (exit 0)
    const humanRes = await invoke([
      'sheet',
      'create',
      'G160-研发:reports/Budget',
    ]);
    expect(humanRes.exitCode).toBe(0);
    expect(humanRes.logs[0]).toBe(
      'Created: reports/Budget.sheet.json (unit_id: unit-1, file_id: ref-1)'
    );

    // 3. Definite conflict (exit 1)
    fetchMock.mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith('/api/spaces')) {
        return new Response(
          JSON.stringify([
            {
              id: 'space-1',
              name: 'G160-研发',
              slug: 'yanfa',
              owner_id: 'u1',
              is_private: false,
              created_at: '2026-01-01T00:00:00Z',
              member_count: 2,
            },
          ]),
          { headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response(JSON.stringify({ error: 'sheet already exists' }), {
        status: 409,
        headers: { 'Content-Type': 'application/json' },
      });
    });

    const conflictRes = await invoke([
      'sheet',
      'create',
      'G160-研发:reports/Budget',
      '--json',
    ]);
    expect(conflictRes.exitCode).toBe(1);
    expect(JSON.parse(conflictRes.logs[0])).toMatchObject({
      outcome: 'FAILED',
      phase: 'create',
      failure_code: 'sheet_already_exists',
    });

    // 4. Server 503 -> UNKNOWN (exit 2)
    fetchMock.mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith('/api/spaces')) {
        return new Response(
          JSON.stringify([
            {
              id: 'space-1',
              name: 'G160-研发',
              slug: 'yanfa',
              owner_id: 'u1',
              is_private: false,
              created_at: '2026-01-01T00:00:00Z',
              member_count: 2,
            },
          ]),
          { headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response(
        JSON.stringify({ error: 'target status temporarily unavailable' }),
        { status: 503, headers: { 'Content-Type': 'application/json' } }
      );
    });

    const unknownRes = await invoke([
      'sheet',
      'create',
      'G160-研发:reports/Budget',
      '--json',
    ]);
    expect(unknownRes.exitCode).toBe(2);
    expect(JSON.parse(unknownRes.logs[0])).toMatchObject({
      outcome: 'UNKNOWN',
      phase: 'create',
      unit_id: null,
      identity_resolved: false,
      failure_code: 'collaboration_unavailable',
    });
  });
});
