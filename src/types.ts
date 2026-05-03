/**
 * Type definitions matching the Competitive Companion JSON schema.
 * @see https://github.com/jmerle/competitive-companion
 */

export interface Test {
  input: string;
  output: string;
}

export interface InputConfig {
  type: 'stdin' | 'file' | 'regex';
  fileName?: string;
  pattern?: string;
}

export interface OutputConfig {
  type: 'stdout' | 'file';
  fileName?: string;
}

export interface LanguageConfig {
  java: {
    mainClass: string;
    taskClass: string;
  };
}

export interface Batch {
  id: string;
  size: number;
}

export interface CompetitiveCompanionProblem {
  name: string;
  group: string;
  url: string;
  interactive: boolean;
  memoryLimit: number;
  timeLimit: number;
  tests: Test[];
  testType: 'single' | 'multiNumber';
  input: InputConfig;
  output: OutputConfig;
  languages: LanguageConfig;
  batch: Batch;
}

/**
 * Type guard: validates that an unknown value conforms to the
 * CompetitiveCompanionProblem interface.
 */
export function isValidProblem(data: unknown): data is CompetitiveCompanionProblem {
  if (typeof data !== 'object' || data === null) {
    return false;
  }

  const obj = data as Record<string, unknown>;

  // Required string fields
  if (typeof obj.name !== 'string') return false;
  if (typeof obj.group !== 'string') return false;
  if (typeof obj.url !== 'string') return false;

  // Required boolean
  if (typeof obj.interactive !== 'boolean') return false;

  // Required number fields
  if (typeof obj.memoryLimit !== 'number') return false;
  if (typeof obj.timeLimit !== 'number') return false;

  // Required string enum
  if (obj.testType !== 'single' && obj.testType !== 'multiNumber') return false;

  // Required tests array
  if (!Array.isArray(obj.tests)) return false;
  for (const test of obj.tests) {
    if (typeof test !== 'object' || test === null) return false;
    if (typeof (test as Test).input !== 'string') return false;
    if (typeof (test as Test).output !== 'string') return false;
  }

  // Required input object
  if (typeof obj.input !== 'object' || obj.input === null) return false;
  const input = obj.input as Record<string, unknown>;
  if (input.type !== 'stdin' && input.type !== 'file' && input.type !== 'regex') return false;
  // fileName and pattern are optional — no validation needed

  // Required output object
  if (typeof obj.output !== 'object' || obj.output === null) return false;
  const output = obj.output as Record<string, unknown>;
  if (output.type !== 'stdout' && output.type !== 'file') return false;
  // fileName is optional — no validation needed

  // Required batch object
  if (typeof obj.batch !== 'object' || obj.batch === null) return false;
  const batch = obj.batch as Record<string, unknown>;
  if (typeof batch.id !== 'string') return false;
  if (typeof batch.size !== 'number') return false;

  // languages is optional (can be missing/null) — skip validation if absent
  if (obj.languages !== undefined && obj.languages !== null) {
    if (typeof obj.languages !== 'object') return false;
    const langs = obj.languages as Record<string, unknown>;
    if (langs.java !== undefined && langs.java !== null) {
      if (typeof langs.java !== 'object') return false;
      const java = langs.java as Record<string, unknown>;
      if (typeof java.mainClass !== 'string') return false;
      if (typeof java.taskClass !== 'string') return false;
    }
  }

  return true;
}