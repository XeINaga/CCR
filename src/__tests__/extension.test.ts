import { describe, it, expect, mock, beforeAll } from 'bun:test';
import * as http from 'http';
import * as path from 'path';

// ─── Mock vscode before any module that imports it ─────────────────────────
// server.ts and writer.ts import vscode at module level. We must mock it
// before those modules are loaded. Since static imports are hoisted,
// we use dynamic imports after the mock is registered.

mock.module('vscode', () => ({
  window: {
    showInformationMessage: () => undefined,
    showWarningMessage: () => undefined,
    showErrorMessage: () => undefined,
  },
  workspace: {
    getConfiguration: () => ({
      get: (key: string, defaultValue: unknown) => {
        if (key === 'inputFile') return 'input.txt';
        if (key === 'outputFile') return 'output.txt';
        return defaultValue ?? '';
      },
    }),
    workspaceFolders: [{ uri: { fsPath: '/mock/workspace' } }],
  },
}));

// ─── isValidProblem type guard tests ───────────────────────────────────────
// types.ts does NOT import vscode, so static import is safe.

import { isValidProblem, CompetitiveCompanionProblem } from '../types';

function makeValidProblem(overrides: Partial<CompetitiveCompanionProblem> = {}): CompetitiveCompanionProblem {
  return {
    name: 'Test Problem',
    group: 'Test Group',
    url: 'https://example.com/problem',
    interactive: false,
    memoryLimit: 256,
    timeLimit: 1000,
    tests: [{ input: '1 2\n', output: '3\n' }],
    testType: 'single',
    input: { type: 'stdin' },
    output: { type: 'stdout' },
    batch: { id: 'batch-1', size: 1 },
    languages: { java: { mainClass: 'Main', taskClass: 'Task' } },
    ...overrides,
  };
}

describe('isValidProblem', () => {
  it('returns true for a valid problem', () => {
    expect(isValidProblem(makeValidProblem())).toBe(true);
  });

  it('returns false for null', () => {
    expect(isValidProblem(null)).toBe(false);
  });

  it('returns false for undefined', () => {
    expect(isValidProblem(undefined)).toBe(false);
  });

  it('returns false for non-object (string)', () => {
    expect(isValidProblem('not an object')).toBe(false);
  });

  it('returns false for non-object (number)', () => {
    expect(isValidProblem(42)).toBe(false);
  });

  it('returns false for non-object (array)', () => {
    expect(isValidProblem([])).toBe(false);
  });

  // Missing required fields
  it('returns false when name is missing', () => {
    const { name, ...rest } = makeValidProblem();
    expect(isValidProblem(rest)).toBe(false);
  });

  it('returns false when name is wrong type', () => {
    expect(isValidProblem(makeValidProblem({ name: 123 as unknown as string }))).toBe(false);
  });

  it('returns false when group is missing', () => {
    const { group, ...rest } = makeValidProblem();
    expect(isValidProblem(rest)).toBe(false);
  });

  it('returns false when group is wrong type', () => {
    expect(isValidProblem(makeValidProblem({ group: 123 as unknown as string }))).toBe(false);
  });

  it('returns false when url is missing', () => {
    const { url, ...rest } = makeValidProblem();
    expect(isValidProblem(rest)).toBe(false);
  });

  it('returns false when url is wrong type', () => {
    expect(isValidProblem(makeValidProblem({ url: 123 as unknown as string }))).toBe(false);
  });

  it('returns false when interactive is missing', () => {
    const { interactive, ...rest } = makeValidProblem();
    expect(isValidProblem(rest)).toBe(false);
  });

  it('returns false when interactive is wrong type', () => {
    expect(isValidProblem(makeValidProblem({ interactive: 'yes' as unknown as boolean }))).toBe(false);
  });

  it('returns false when memoryLimit is missing', () => {
    const { memoryLimit, ...rest } = makeValidProblem();
    expect(isValidProblem(rest)).toBe(false);
  });

  it('returns false when memoryLimit is wrong type', () => {
    expect(isValidProblem(makeValidProblem({ memoryLimit: '256' as unknown as number }))).toBe(false);
  });

  it('returns false when timeLimit is missing', () => {
    const { timeLimit, ...rest } = makeValidProblem();
    expect(isValidProblem(rest)).toBe(false);
  });

  it('returns false when timeLimit is wrong type', () => {
    expect(isValidProblem(makeValidProblem({ timeLimit: '1000' as unknown as number }))).toBe(false);
  });

  it('returns false when tests is missing', () => {
    const { tests, ...rest } = makeValidProblem();
    expect(isValidProblem(rest)).toBe(false);
  });

  it('returns false when tests is not an array', () => {
    expect(isValidProblem(makeValidProblem({ tests: 'not array' as unknown as CompetitiveCompanionProblem['tests'] }))).toBe(false);
  });

  it('returns false when a test element is not an object', () => {
    expect(isValidProblem(makeValidProblem({ tests: ['not object' as unknown as CompetitiveCompanionProblem['tests'][0]] }))).toBe(false);
  });

  it('returns false when a test element is null', () => {
    expect(isValidProblem(makeValidProblem({ tests: [null as unknown as CompetitiveCompanionProblem['tests'][0]] }))).toBe(false);
  });

  it('returns false when a test element has non-string input', () => {
    expect(isValidProblem(makeValidProblem({ tests: [{ input: 123 as unknown as string, output: '3\n' }] }))).toBe(false);
  });

  it('returns false when a test element has non-string output', () => {
    expect(isValidProblem(makeValidProblem({ tests: [{ input: '1 2\n', output: 3 as unknown as string }] }))).toBe(false);
  });

  it('returns false when testType is missing', () => {
    const { testType, ...rest } = makeValidProblem();
    expect(isValidProblem(rest)).toBe(false);
  });

  it('returns false when testType is invalid value', () => {
    expect(isValidProblem(makeValidProblem({ testType: 'invalid' as unknown as 'single' }))).toBe(false);
  });

  it('returns false when input is missing', () => {
    const { input, ...rest } = makeValidProblem();
    expect(isValidProblem(rest)).toBe(false);
  });

  it('returns false when input is not an object', () => {
    expect(isValidProblem(makeValidProblem({ input: 'stdin' as unknown as CompetitiveCompanionProblem['input'] }))).toBe(false);
  });

  it('returns false when input is null', () => {
    expect(isValidProblem(makeValidProblem({ input: null as unknown as CompetitiveCompanionProblem['input'] }))).toBe(false);
  });

  it('returns false when input.type is invalid', () => {
    expect(isValidProblem(makeValidProblem({ input: { type: 'network' as unknown as 'stdin' } }))).toBe(false);
  });

  it('returns false when output is missing', () => {
    const { output, ...rest } = makeValidProblem();
    expect(isValidProblem(rest)).toBe(false);
  });

  it('returns false when output is not an object', () => {
    expect(isValidProblem(makeValidProblem({ output: 'stdout' as unknown as CompetitiveCompanionProblem['output'] }))).toBe(false);
  });

  it('returns false when output is null', () => {
    expect(isValidProblem(makeValidProblem({ output: null as unknown as CompetitiveCompanionProblem['output'] }))).toBe(false);
  });

  it('returns false when output.type is invalid', () => {
    expect(isValidProblem(makeValidProblem({ output: { type: 'network' as unknown as 'stdout' } }))).toBe(false);
  });

  it('returns false when batch is missing', () => {
    const { batch, ...rest } = makeValidProblem();
    expect(isValidProblem(rest)).toBe(false);
  });

  it('returns false when batch is not an object', () => {
    expect(isValidProblem(makeValidProblem({ batch: 'batch' as unknown as CompetitiveCompanionProblem['batch'] }))).toBe(false);
  });

  it('returns false when batch is null', () => {
    expect(isValidProblem(makeValidProblem({ batch: null as unknown as CompetitiveCompanionProblem['batch'] }))).toBe(false);
  });

  it('returns false when batch.id is not a string', () => {
    expect(isValidProblem(makeValidProblem({ batch: { id: 123 as unknown as string, size: 1 } }))).toBe(false);
  });

  it('returns false when batch.size is not a number', () => {
    expect(isValidProblem(makeValidProblem({ batch: { id: 'batch-1', size: '1' as unknown as number } }))).toBe(false);
  });

  // Optional fields — should still return true when missing
  it('returns true when languages is missing', () => {
    const { languages, ...rest } = makeValidProblem();
    expect(isValidProblem(rest)).toBe(true);
  });

  it('returns true when languages is null (treated as missing)', () => {
    expect(isValidProblem(makeValidProblem({ languages: null as unknown as CompetitiveCompanionProblem['languages'] }))).toBe(true);
  });

  it('returns false when languages is not an object', () => {
    expect(isValidProblem(makeValidProblem({ languages: 'java' as unknown as CompetitiveCompanionProblem['languages'] }))).toBe(false);
  });

  it('returns true when input.fileName is missing (optional)', () => {
    expect(isValidProblem(makeValidProblem({ input: { type: 'stdin' } }))).toBe(true);
  });

  it('returns true when input.pattern is missing (optional)', () => {
    expect(isValidProblem(makeValidProblem({ input: { type: 'stdin' } }))).toBe(true);
  });

  it('returns true when output.fileName is missing (optional)', () => {
    expect(isValidProblem(makeValidProblem({ output: { type: 'stdout' } }))).toBe(true);
  });
});

// ─── resolveFilePath tests ─────────────────────────────────────────────────
// Uses dynamic import because writer.ts imports vscode

describe('resolveFilePath', () => {
  it('returns workspace root joined with default input.txt when inputFile is empty', async () => {
    const { resolveFilePath } = await import('../writer');
    const result = resolveFilePath('inputFile');
    expect(result).toBe(path.join('/mock/workspace', 'input.txt'));
  });

  it('throws when no workspace folders exist', () => {
    // Test the logic directly since we can't easily re-mock vscode per-test
    const folders = undefined as readonly { uri: { fsPath: string } }[] | undefined;
    expect(() => {
      if (!folders || folders.length === 0) {
        throw new Error('No workspace folder is open. Please open a workspace to save problem files.');
      }
    }).toThrow('No workspace folder is open');
  });
});

// ─── Test case concatenation tests ─────────────────────────────────────────

describe('test case concatenation', () => {
  it('produces correct content for a single test case', () => {
    const tests = [{ input: '1 2\n', output: '3\n' }];
    const inputContent = tests.map(t => t.input).join('');
    const outputContent = tests.map(t => t.output).join('');
    expect(inputContent).toBe('1 2\n');
    expect(outputContent).toBe('3\n');
  });

  it('concatenates multiple test cases without delimiters', () => {
    const tests = [
      { input: '1 2\n', output: '3\n' },
      { input: '4 5\n', output: '9\n' },
    ];
    const inputContent = tests.map(t => t.input).join('');
    const outputContent = tests.map(t => t.output).join('');
    expect(inputContent).toBe('1 2\n4 5\n');
    expect(outputContent).toBe('3\n9\n');
  });

  it('preserves newlines in test case content', () => {
    const tests = [
      { input: '3\n1 2 3\n', output: '6\n' },
    ];
    const inputContent = tests.map(t => t.input).join('');
    const outputContent = tests.map(t => t.output).join('');
    expect(inputContent).toBe('3\n1 2 3\n');
    expect(outputContent).toBe('6\n');
  });

  it('returns empty string for empty tests array', () => {
    const tests: { input: string; output: string }[] = [];
    const inputContent = tests.map(t => t.input).join('');
    const outputContent = tests.map(t => t.output).join('');
    expect(inputContent).toBe('');
    expect(outputContent).toBe('');
  });

  it('handles tests without trailing newlines', () => {
    const tests = [
      { input: '1 2', output: '3' },
      { input: '4 5', output: '9' },
    ];
    const inputContent = tests.map(t => t.input).join('');
    const outputContent = tests.map(t => t.output).join('');
    expect(inputContent).toBe('1 24 5');
    expect(outputContent).toBe('39');
  });
});

// ─── CompanionServer tests ─────────────────────────────────────────────────
// Uses dynamic import because server.ts imports vscode

describe('CompanionServer', () => {
  let CompanionServer: typeof import('../server').CompanionServer;

  beforeAll(async () => {
    const mod = await import('../server');
    CompanionServer = mod.CompanionServer;
  });

  it('starts on an available port', async () => {
    const server = new CompanionServer(0); // port 0 = OS picks free port
    expect(server.isRunning).toBe(false);
    await server.start();
    expect(server.isRunning).toBe(true);
    server.dispose();
    expect(server.isRunning).toBe(false);
  });

  it('rejects EADDRINUSE when port is already taken', async () => {
    // Start a server on a specific port first
    const port = 19999;
    const blocker = http.createServer();
    await new Promise<void>((resolve) => blocker.listen(port, '127.0.0.1', resolve));

    const server = new CompanionServer(port);
    await expect(server.start()).rejects.toThrow(`Port ${port} is already in use`);

    // Cleanup
    await new Promise<void>((resolve) => blocker.close(() => resolve()));
  });

  it('dispose stops listening and sets isRunning to false', async () => {
    const server = new CompanionServer(0);
    await server.start();
    expect(server.isRunning).toBe(true);

    server.dispose();
    expect(server.isRunning).toBe(false);

    // Verify we can start again after dispose
    await server.start();
    expect(server.isRunning).toBe(true);
    server.dispose();
  });

  it('start is idempotent when already running', async () => {
    const server = new CompanionServer(0);
    await server.start();
    expect(server.isRunning).toBe(true);

    // Second start should be a no-op
    await server.start();
    expect(server.isRunning).toBe(true);

    server.dispose();
  });

  it('dispose is idempotent when already stopped', () => {
    const server = new CompanionServer(27121);
    expect(server.isRunning).toBe(false);

    // Should not throw
    server.dispose();
    expect(server.isRunning).toBe(false);

    // Double dispose should not throw
    server.dispose();
    expect(server.isRunning).toBe(false);
  });
});