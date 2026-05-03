import * as vscode from 'vscode';

export interface ProblemInfo {
    name: string;
    group: string;
    timeLimit: number;
    memoryLimit: number;
    testCount: number;
}

export const PROBLEM_STATE_KEY = 'ccr.lastProblem';

export class CcrTreeItem extends vscode.TreeItem {
    constructor(
        public readonly id: string,
        label: string | vscode.TreeItemLabel,
        collapsibleState: vscode.TreeItemCollapsibleState,
        public readonly itemType: 'status' | 'statusText' | 'action' | 'config' | 'problem' | 'problemDetail',
        command?: vscode.Command,
    ) {
        super(label, collapsibleState);
        if (command) {
            this.command = command;
        }
    }
}

export class CcrSidebarProvider implements vscode.TreeDataProvider<CcrTreeItem> {
    private _onDidChangeTreeData = new vscode.EventEmitter<CcrTreeItem | undefined | void>();
    readonly onDidChangeTreeData = this._onDidChangeTreeData.event;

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
            this.refresh();
        }
    }

    updateServerStatus(running: boolean, port: number): void {
        this.serverRunning = running;
        this.port = port;
        this.refresh();
    }

    updateProblemInfo(problem: ProblemInfo): void {
        this.problemInfo = problem;
        // Persist to globalState
        if (this.context) {
            this.context.globalState.update(PROBLEM_STATE_KEY, problem);
        }
        this.refresh();
    }

    refresh(): void {
        this._onDidChangeTreeData.fire();
    }

    getTreeItem(element: CcrTreeItem): vscode.TreeItem {
        return element;
    }

    getChildren(element?: CcrTreeItem): CcrTreeItem[] {
        if (!element) {
            // Root level
            const items: CcrTreeItem[] = [];

            // Server Status (collapsible) — bold section header via TreeItemLabel.highlights
            const statusLabel: vscode.TreeItemLabel = this.serverRunning
                ? {
                    label: `Server Status: Running on Port ${this.port}`,
                    highlights: [[0, 13]],
                }
                : {
                    label: 'Server Status: Stopped',
                    highlights: [[0, 13]],
                };
            const statusItem = new CcrTreeItem(
                'status',
                statusLabel,
                vscode.TreeItemCollapsibleState.Expanded,
                'status',
            );
            statusItem.iconPath = new vscode.ThemeIcon(
                'circle-filled',
                this.serverRunning
                    ? new vscode.ThemeColor('charts.green')
                    : new vscode.ThemeColor('charts.red'),
            );
            items.push(statusItem);

            // Port config — short label, full value in description
            const portItem = new CcrTreeItem(
                'port',
                'Port',
                vscode.TreeItemCollapsibleState.None,
                'config',
                {
                    command: 'ccr.sidebarSetPort',
                    title: 'Set Port',
                    arguments: [],
                },
            );
            portItem.description = this.port ? String(this.port) : '(not set)';
            portItem.iconPath = new vscode.ThemeIcon('plug');
            portItem.tooltip = `Port: ${this.port || 'not set'}\nClick to change the server port`;
            items.push(portItem);

            // Config
            const config = vscode.workspace.getConfiguration('ccr');

            // Input file config — short label, full path in description
            const inputFile = config.get<string>('inputFile', 'input.txt');
            const inputItem = new CcrTreeItem(
                'inputFile',
                'Input File',
                vscode.TreeItemCollapsibleState.None,
                'config',
                {
                    command: 'ccr.sidebarSetInputFile',
                    title: 'Set Input File',
                    arguments: [],
                },
            );
            inputItem.description = inputFile;
            inputItem.iconPath = new vscode.ThemeIcon('file-code');
            inputItem.tooltip = `Input File: ${inputFile}\nClick to change the input file path`;
            items.push(inputItem);

            // Output file config — short label, full path in description
            const outputFile = config.get<string>('outputFile', 'output.txt');
            const outputItem = new CcrTreeItem(
                'outputFile',
                'Output File',
                vscode.TreeItemCollapsibleState.None,
                'config',
                {
                    command: 'ccr.sidebarSetOutputFile',
                    title: 'Set Output File',
                    arguments: [],
                },
            );
            outputItem.description = outputFile;
            outputItem.iconPath = new vscode.ThemeIcon('file');
            outputItem.tooltip = `Output File: ${outputFile}\nClick to change the output file path`;
            items.push(outputItem);

            // Last Problem — bold section header
            if (this.problemInfo) {
                const problemItem = new CcrTreeItem(
                    'problem',
                    {
                        label: 'Last Problem',
                        highlights: [[0, 12]],
                    },
                    vscode.TreeItemCollapsibleState.Expanded,
                    'problem',
                );
                problemItem.iconPath = new vscode.ThemeIcon('symbol-numeric');
                items.push(problemItem);
            }

            return items;
        }

        // Children
        if (element.itemType === 'status') {
            const statusTextItem = new CcrTreeItem(
                'statusText',
                this.serverRunning ? 'Running' : 'Stopped',
                vscode.TreeItemCollapsibleState.None,
                'statusText',
            );
            statusTextItem.iconPath = new vscode.ThemeIcon(
                'circle-filled',
                this.serverRunning
                    ? new vscode.ThemeColor('charts.green')
                    : new vscode.ThemeColor('charts.red'),
            );
            statusTextItem.description = this.serverRunning
                ? `Port ${this.port} — Listening for problems`
                : 'Server is offline';

            const actionLabel = this.serverRunning ? 'Stop Server' : 'Start Server';
            const actionCommand = this.serverRunning ? 'ccr.sidebarStop' : 'ccr.sidebarStart';
            const actionItem = new CcrTreeItem(
                'action',
                actionLabel,
                vscode.TreeItemCollapsibleState.None,
                'action',
                {
                    command: actionCommand,
                    title: this.serverRunning ? 'Stop Server' : 'Start Server',
                    arguments: [],
                },
            );
            actionItem.iconPath = new vscode.ThemeIcon(
                this.serverRunning ? 'stop' : 'play',
            );

            return [statusTextItem, actionItem];
        }

        if (element.itemType === 'problem' && this.problemInfo) {
            const p = this.problemInfo;
            const details: CcrTreeItem[] = [];

            // Name — blue icon
            const nameItem = new CcrTreeItem(
                'problemDetail-name',
                'Name',
                vscode.TreeItemCollapsibleState.None,
                'problemDetail',
            );
            nameItem.description = p.name;
            nameItem.iconPath = new vscode.ThemeIcon(
                'symbol-field',
                new vscode.ThemeColor('charts.blue'),
            );
            nameItem.tooltip = `Problem Name: ${p.name}`;
            details.push(nameItem);

            // Group — default icon
            const groupItem = new CcrTreeItem(
                'problemDetail-group',
                'Group',
                vscode.TreeItemCollapsibleState.None,
                'problemDetail',
            );
            groupItem.description = p.group;
            groupItem.iconPath = new vscode.ThemeIcon('folder-library');
            groupItem.tooltip = `Group: ${p.group}`;
            details.push(groupItem);

            // Time Limit — yellow icon
            const timeItem = new CcrTreeItem(
                'problemDetail-time',
                'Time Limit',
                vscode.TreeItemCollapsibleState.None,
                'problemDetail',
            );
            timeItem.description = `${p.timeLimit} ms`;
            timeItem.iconPath = new vscode.ThemeIcon(
                'watch',
                new vscode.ThemeColor('charts.yellow'),
            );
            timeItem.tooltip = `Time Limit: ${p.timeLimit} ms`;
            details.push(timeItem);

            // Memory Limit — purple icon
            const memItem = new CcrTreeItem(
                'problemDetail-memory',
                'Memory Limit',
                vscode.TreeItemCollapsibleState.None,
                'problemDetail',
            );
            memItem.description = `${p.memoryLimit} MB`;
            memItem.iconPath = new vscode.ThemeIcon(
                'circuit-board',
                new vscode.ThemeColor('charts.purple'),
            );
            memItem.tooltip = `Memory Limit: ${p.memoryLimit} MB`;
            details.push(memItem);

            // Test Cases — cyan icon
            const testItem = new CcrTreeItem(
                'problemDetail-tests',
                'Test Cases',
                vscode.TreeItemCollapsibleState.None,
                'problemDetail',
            );
            testItem.description = String(p.testCount);
            testItem.iconPath = new vscode.ThemeIcon(
                'beaker',
                new vscode.ThemeColor('charts.cyan'),
            );
            testItem.tooltip = `Test Cases: ${p.testCount}`;
            details.push(testItem);

            return details;
        }

        return [];
    }
}