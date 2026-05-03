import * as http from 'http';
import * as vscode from 'vscode';
import { CompetitiveCompanionProblem, isValidProblem } from './types';
import { writeTestCases } from './writer';

const MAX_BODY_SIZE = 50 * 1024 * 1024; // 50 MB
const REQUEST_TIMEOUT_MS = 30_000; // 30 seconds

const CORS_HEADERS: Record<string, string> = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
};

function setCorsHeaders(res: http.ServerResponse): void {
    for (const [key, value] of Object.entries(CORS_HEADERS)) {
        res.setHeader(key, value);
    }
}

function sendJson(res: http.ServerResponse, statusCode: number, body: Record<string, unknown>): void {
    setCorsHeaders(res);
    res.writeHead(statusCode, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(body));
}

function readRequestBody(req: http.IncomingMessage): Promise<string> {
    return new Promise((resolve, reject) => {
        const contentLength = req.headers['content-length'];
        if (contentLength) {
            const length = parseInt(contentLength, 10);
            if (isNaN(length) || length > MAX_BODY_SIZE) {
                reject(new Error('Payload too large'));
                return;
            }
        }

        const chunks: Buffer[] = [];
        let totalSize = 0;

        const timeout = setTimeout(() => {
            req.destroy();
            reject(new Error('Request timeout'));
        }, REQUEST_TIMEOUT_MS);

        req.on('data', (chunk: Buffer) => {
            totalSize += chunk.length;
            if (totalSize > MAX_BODY_SIZE) {
                req.destroy();
                clearTimeout(timeout);
                reject(new Error('Payload too large'));
                return;
            }
            chunks.push(chunk);
        });

        req.on('end', () => {
            clearTimeout(timeout);
            resolve(Buffer.concat(chunks).toString('utf-8'));
        });

        req.on('error', (err) => {
            clearTimeout(timeout);
            reject(err);
        });
    });
}

async function handlePost(
    req: http.IncomingMessage,
    res: http.ServerResponse,
    onProblem?: (problem: ProblemCallbackInfo) => void,
): Promise<void> {
    let body: string;
    try {
        body = await readRequestBody(req);
    } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to read request body';
        sendJson(res, 400, { status: 'error', message });
        return;
    }

    let data: unknown;
    try {
        data = JSON.parse(body);
    } catch {
        sendJson(res, 400, { status: 'error', message: 'Invalid JSON' });
        return;
    }

    if (!isValidProblem(data)) {
        sendJson(res, 400, { status: 'error', message: 'Invalid problem format' });
        return;
    }

    const problem: CompetitiveCompanionProblem = data;

    // Interactive problems — silently ignored
    if (problem.interactive) {
        sendJson(res, 200, { status: 'ignored', reason: 'interactive' });
        return;
    }

    // Non-stdin input — warning, don't write
    if (problem.input.type !== 'stdin') {
        vscode.window.showWarningMessage(
            `Problem "${problem.name}" uses non-stdin input (${problem.input.type}). Only stdin problems are supported.`
        );
        sendJson(res, 200, { status: 'ignored', reason: 'non-stdin' });
        return;
    }

    // Empty tests — warning, don't write
    if (problem.tests.length === 0) {
        vscode.window.showWarningMessage(
            `Problem "${problem.name}" has no test cases. Nothing to write.`
        );
        sendJson(res, 200, { status: 'ignored', reason: 'empty' });
        return;
    }

    // Batch > 1 — contest detected, info notification
    if (problem.batch.size > 1) {
        vscode.window.showInformationMessage(
            `Contest detected: "${problem.group}" (${problem.batch.size} problems). Processing "${problem.name}".`
        );
    }

    // Valid stdin problem with tests — write files
    try {
        await writeTestCases(problem);
    } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to write test cases';
        vscode.window.showErrorMessage(`Failed to save problem "${problem.name}": ${message}`);
        sendJson(res, 500, { status: 'error', message });
        return;
    }

    vscode.window.showInformationMessage(
        `Saved "${problem.name}" — ${problem.tests.length} test(s), ${problem.timeLimit}ms, ${problem.memoryLimit}MB`
    );

    // Notify sidebar callback if registered
    if (onProblem) {
        onProblem({
            name: problem.name,
            group: problem.group,
            timeLimit: problem.timeLimit,
            memoryLimit: problem.memoryLimit,
            testCount: problem.tests.length,
        });
    }

    sendJson(res, 200, { status: 'ok', name: problem.name, testCount: problem.tests.length });
}

export interface ProblemCallbackInfo {
    name: string;
    group: string;
    timeLimit: number;
    memoryLimit: number;
    testCount: number;
}

export class CompanionServer {
    private server: http.Server | null = null;
    private _isRunning = false;
    public onProblem?: (problem: ProblemCallbackInfo) => void;

    constructor(private readonly port: number) {}

    get isRunning(): boolean {
        return this._isRunning;
    }

    async start(): Promise<void> {
        if (this._isRunning) {
            return;
        }

        return new Promise<void>((resolve, reject) => {
            this.server = http.createServer((req, res) => {
                // CORS on every response
                setCorsHeaders(res);

                // OPTIONS preflight
                if (req.method === 'OPTIONS') {
                    res.writeHead(204);
                    res.end();
                    return;
                }

                // Only POST allowed
                if (req.method !== 'POST') {
                    sendJson(res, 405, { status: 'error', message: 'Method Not Allowed' });
                    return;
                }

                // Only / path
                if (req.url !== '/') {
                    sendJson(res, 404, { status: 'error', message: 'Not Found' });
                    return;
                }

                handlePost(req, res, this.onProblem);
            });

            this.server.on('error', (err: NodeJS.ErrnoException) => {
                if (err.code === 'EADDRINUSE') {
                    reject(new Error(`Port ${this.port} is already in use`));
                } else {
                    reject(err);
                }
            });

            this.server.listen(this.port, () => {
                this._isRunning = true;
                resolve();
            });
        });
    }

    dispose(): void {
        if (this.server) {
            this.server.close();
            this.server = null;
        }
        this._isRunning = false;
    }
}