import * as path from 'path';
import * as fs from 'fs/promises';
import * as vscode from 'vscode';
import { CompetitiveCompanionProblem } from './types';

/**
 * Resolves a file path from VS Code configuration.
 *
 * - Absolute path → used directly
 * - Relative path → joined with workspace root
 *
 * @param configKey - The configuration key (e.g. 'inputFile', 'outputFile')
 * @returns The resolved absolute file path
 * @throws Error if no workspace folder is open
 */
export function resolveFilePath(configKey: string): string {
    const config = vscode.workspace.getConfiguration('ccr');
    const configuredPath: string = config.get<string>(configKey, '');

    const workspaceFolders = vscode.workspace.workspaceFolders;
    if (!workspaceFolders || workspaceFolders.length === 0) {
        throw new Error('No workspace folder is open. Please open a workspace to save problem files.');
    }

    const workspaceRoot = workspaceFolders[0].uri.fsPath;

    if (path.isAbsolute(configuredPath)) {
        return configuredPath;
    }

    return path.join(workspaceRoot, configuredPath);
}

/**
 * Writes concatenated test inputs and outputs to the configured input and output files.
 *
 * All test inputs are concatenated directly (no delimiters, no trimming).
 * All test outputs are concatenated directly (no delimiters, no trimming).
 *
 * @param problem - The parsed competitive companion problem
 * @throws Error if writing fails
 */
export async function writeTestCases(problem: CompetitiveCompanionProblem): Promise<void> {
    const inputPath = resolveFilePath('inputFile');
    const outputPath = resolveFilePath('outputFile');

    // Ensure parent directories exist
    try {
        await fs.mkdir(path.dirname(inputPath), { recursive: true });
    } catch (err) {
        throw new Error(
            `Failed to create directory for input file "${inputPath}": ${err instanceof Error ? err.message : String(err)}`
        );
    }

    try {
        await fs.mkdir(path.dirname(outputPath), { recursive: true });
    } catch (err) {
        throw new Error(
            `Failed to create directory for output file "${outputPath}": ${err instanceof Error ? err.message : String(err)}`
        );
    }

    const inputContent = problem.tests.map(t => t.input).join('');
    const outputContent = problem.tests.map(t => t.output).join('');

    try {
        await fs.writeFile(inputPath, inputContent);
    } catch (err) {
        throw new Error(
            `Failed to write input file "${inputPath}": ${err instanceof Error ? err.message : String(err)}`
        );
    }

    try {
        await fs.writeFile(outputPath, outputContent);
    } catch (err) {
        throw new Error(
            `Failed to write output file "${outputPath}": ${err instanceof Error ? err.message : String(err)}`
        );
    }
}