import * as vscode from 'vscode';

export interface ProblemInfo {
    name: string;
    group: string;
    timeLimit: number;
    memoryLimit: number;
    testCount: number;
}

export const PROBLEM_STATE_KEY = 'ccr.lastProblem';

export class CcrPanelProvider implements vscode.WebviewViewProvider {
    private _view?: vscode.WebviewView;
    private serverRunning = false;
    private port = 0;
    private problemInfo: ProblemInfo | null = null;
    private context: vscode.ExtensionContext | null = null;

    setContext(context: vscode.ExtensionContext): void {
        this.context = context;
    }

    loadProblemState(context: vscode.ExtensionContext): void {
        const saved = context.globalState.get<ProblemInfo>(PROBLEM_STATE_KEY);
        if (saved) {
            this.problemInfo = saved;
            this.render();
        }
    }

    updateServerStatus(running: boolean, port: number): void {
        this.serverRunning = running;
        this.port = port;
        this.render();
    }

    updateProblemInfo(problem: ProblemInfo): void {
        this.problemInfo = problem;
        if (this.context) {
            this.context.globalState.update(PROBLEM_STATE_KEY, problem);
        }
        this.render();
    }

    /** Stub for backward compatibility — re-renders the webview. */
    refresh(): void {
        this.render();
    }

    resolveWebviewView(webviewView: vscode.WebviewView): void {
        this._view = webviewView;
        webviewView.webview.options = { enableScripts: true };
        this.render();

        webviewView.webview.onDidReceiveMessage((message) => {
            switch (message.command) {
                case 'start':
                    vscode.commands.executeCommand('ccr.sidebarStart');
                    break;
                case 'stop':
                    vscode.commands.executeCommand('ccr.sidebarStop');
                    break;
                case 'setPort':
                    vscode.commands.executeCommand('ccr.sidebarSetPort');
                    break;
                case 'setInputFile':
                    vscode.commands.executeCommand('ccr.sidebarSetInputFile');
                    break;
                case 'setOutputFile':
                    vscode.commands.executeCommand('ccr.sidebarSetOutputFile');
                    break;
            }
        });
    }

    private render(): void {
        if (!this._view) {
            return;
        }
        this._view.webview.html = this.buildHtml();
    }

    private buildHtml(): string {
        const running = this.serverRunning;
        const port = this.port;
        const config = vscode.workspace.getConfiguration('ccr');
        const inputFile = config.get<string>('inputFile', 'input.txt');
        const outputFile = config.get<string>('outputFile', 'output.txt');
        const problemInfo = this.problemInfo;

        const problemSection = problemInfo
            ? `
  <div class="section">
    <div class="section-title">📋 Last Problem</div>
    <div class="problem-detail">
      <div class="problem-label">Name</div>
      <div class="problem-value" style="color: var(--vscode-charts-blue)">${this.escapeHtml(problemInfo.name)}</div>
    </div>
    <div class="problem-detail">
      <div class="problem-label">Group</div>
      <div class="problem-value">${this.escapeHtml(problemInfo.group)}</div>
    </div>
    <div class="problem-detail">
      <div class="problem-label">Time Limit</div>
      <div class="problem-value" style="color: var(--vscode-charts-yellow)">${problemInfo.timeLimit} ms</div>
    </div>
    <div class="problem-detail">
      <div class="problem-label">Memory Limit</div>
      <div class="problem-value" style="color: var(--vscode-charts-purple)">${problemInfo.memoryLimit} MB</div>
    </div>
    <div class="problem-detail">
      <div class="problem-label">Test Cases</div>
      <div class="problem-value" style="color: var(--vscode-charts-cyan)">${problemInfo.testCount}</div>
    </div>
  </div>`
            : '';

        return `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      padding: 8px;
      font-family: var(--vscode-font-family);
      font-size: var(--vscode-font-size);
      color: var(--vscode-foreground);
      background: var(--vscode-sideBar-background);
    }
    .section { margin-bottom: 16px; }
    .section-title {
      font-weight: 600;
      font-size: 13px;
      margin-bottom: 6px;
      display: flex;
      align-items: center;
      gap: 6px;
    }
    .status-dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      display: inline-block;
      flex-shrink: 0;
    }
    .status-dot.running { background: var(--vscode-charts-green); }
    .status-dot.stopped { background: var(--vscode-charts-red); }
    .row {
      display: flex;
      align-items: center;
      padding: 4px 0;
      gap: 8px;
      word-break: break-all;
    }
    .label {
      color: var(--vscode-descriptionForeground);
      min-width: 80px;
      font-size: 12px;
      flex-shrink: 0;
    }
    .value { word-break: break-all; flex: 1; }
    .btn {
      background: var(--vscode-button-background);
      color: var(--vscode-button-foreground);
      border: none;
      padding: 4px 12px;
      cursor: pointer;
      font-size: 12px;
      font-family: var(--vscode-font-family);
      border-radius: 2px;
    }
    .btn:hover { background: var(--vscode-button-hoverBackground); }
    .problem-detail { padding: 2px 0; }
    .problem-label {
      color: var(--vscode-descriptionForeground);
      font-size: 11px;
    }
    .problem-value { word-break: break-all; }
    .config-row {
      cursor: pointer;
      padding: 4px 6px;
      border-radius: 3px;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .config-row:hover { background: var(--vscode-list-hoverBackground); }
    .divider {
      border: none;
      border-top: 1px solid var(--vscode-sideBarSectionHeader-border);
      margin: 12px 0;
    }
  </style>
</head>
<body>
  <div class="section">
    <div class="section-title">
      <span class="status-dot ${running ? 'running' : 'stopped'}"></span>
      <span>Server Status</span>
    </div>
    <div class="row">
      <span class="label">Status:</span>
      <span class="value">${running ? 'Running on port ' + port : 'Stopped'}</span>
    </div>
    <button class="btn" onclick="send('${running ? 'stop' : 'start'}')">
      ${running ? '■ Stop Server' : '▶ Start Server'}
    </button>
  </div>

  <hr class="divider">

  <div class="section">
    <div class="section-title">⚙ Configuration</div>
    <div class="config-row" onclick="send('setPort')">
      <span class="label">Port:</span>
      <span class="value">${port || '(not set)'}</span>
    </div>
    <div class="config-row" onclick="send('setInputFile')">
      <span class="label">Input File:</span>
      <span class="value">${this.escapeHtml(inputFile)}</span>
    </div>
    <div class="config-row" onclick="send('setOutputFile')">
      <span class="label">Output File:</span>
      <span class="value">${this.escapeHtml(outputFile)}</span>
    </div>
  </div>

  <hr class="divider">

${problemSection}

  <script>
    const vscode = acquireVsCodeApi();
    function send(command) { vscode.postMessage({ command }); }
  </script>
</body>
</html>`;
    }

    private escapeHtml(text: string): string {
        return text
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }
}