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
        public readonly itemType: 'status' | 'statusText' | 'action' | 'config' | 'configValue' | 'problem' | 'problemSub' | 'problemDetail',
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

            // Port — collapsible parent, clickable to change
            const portItem = new CcrTreeItem(
                'port',
                'Port',
                vscode.TreeItemCollapsibleState.Collapsed,
                'config',
                {
                    command: 'ccr.sidebarSetPort',
                    title: 'Set Port',
                    arguments: [],
                },
            );
            portItem.iconPath = new vscode.ThemeIcon('plug');
            portItem.tooltip = `Port: ${this.port || 'not set'}\nClick to change the server port`;
            items.push(portItem);

            // Config
            const config = vscode.workspace.getConfiguration('ccr');

            // Input file — collapsible parent, clickable to change
            const inputFile = config.get<string>('inputFile', 'input.txt');
            const inputItem = new CcrTreeItem(
                'inputFile',
                'Input File',
                vscode.TreeItemCollapsibleState.Collapsed,
                'config',
                {
                    command: 'ccr.sidebarSetInputFile',
                    title: 'Set Input File',
                    arguments: [],
                },
            );
            inputItem.iconPath = new vscode.ThemeIcon('file-code');
            inputItem.tooltip = `Input File: ${inputFile}\nClick to change the input file path`;
            items.push(inputItem);

            // Output file — collapsible parent, clickable to change
            const outputFile = config.get<string>('outputFile', 'output.txt');
            const outputItem = new CcrTreeItem(
                'outputFile',
                'Output File',
                vscode.TreeItemCollapsibleState.Collapsed,
                'config',
                {
                    command: 'ccr.sidebarSetOutputFile',
                    title: 'Set Output File',
                    arguments: [],
                },
            );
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

        // Config value children — full text, no truncation
        if (element.itemType === 'config') {
            const config = vscode.workspace.getConfiguration('ccr');

            if (element.id === 'port') {
                const valueItem = new CcrTreeItem(
                    'port-value',
                    this.port ? String(this.port) : '(not set)',
                    vscode.TreeItemCollapsibleState.None,
                    'configValue',
                );
                valueItem.iconPath = new vscode.ThemeIcon(
                    'circle-filled',
                    this.port ? new vscode.ThemeColor('charts.green') : new vscode.ThemeColor('charts.red'),
                );
                return [valueItem];
            }

            if (element.id === 'inputFile') {
                const inputFile = config.get<string>('inputFile', 'input.txt');
                const valueItem = new CcrTreeItem(
                    'inputFile-value',
                    inputFile,
                    vscode.TreeItemCollapsibleState.None,
                    'configValue',
                );
                valueItem.iconPath = new vscode.ThemeIcon('file-code');
                valueItem.tooltip = inputFile;
                return [valueItem];
            }

            if (element.id === 'outputFile') {
                const outputFile = config.get<string>('outputFile', 'output.txt');
                const valueItem = new CcrTreeItem(
                    'outputFile-value',
                    outputFile,
                    vscode.TreeItemCollapsibleState.None,
                    'configValue',
                );
                valueItem.iconPath = new vscode.ThemeIcon('file');
                valueItem.tooltip = outputFile;
                return [valueItem];
            }

            return [];
        }

        if (element.itemType === 'problem' && this.problemInfo) {
            const p = this.problemInfo;

            // Name — collapsible parent
            const nameItem = new CcrTreeItem(
                'problemSub-name',
                'Name',
                vscode.TreeItemCollapsibleState.Collapsed,
                'problemSub',
            );
            nameItem.iconPath = new vscode.ThemeIcon(
                'symbol-field',
                new vscode.ThemeColor('charts.blue'),
            );
            nameItem.tooltip = `Problem Name: ${p.name}`;

            // Group — collapsible parent
            const groupItem = new CcrTreeItem(
                'problemSub-group',
                'Group',
                vscode.TreeItemCollapsibleState.Collapsed,
                'problemSub',
            );
            groupItem.iconPath = new vscode.ThemeIcon('folder-library');
            groupItem.tooltip = `Group: ${p.group}`;

            // Time Limit — collapsible parent
            const timeItem = new CcrTreeItem(
                'problemSub-time',
                'Time Limit',
                vscode.TreeItemCollapsibleState.Collapsed,
                'problemSub',
            );
            timeItem.iconPath = new vscode.ThemeIcon(
                'watch',
                new vscode.ThemeColor('charts.yellow'),
            );
            timeItem.tooltip = `Time Limit: ${p.timeLimit} ms`;

            // Memory Limit — collapsible parent
            const memItem = new CcrTreeItem(
                'problemSub-memory',
                'Memory Limit',
                vscode.TreeItemCollapsibleState.Collapsed,
                'problemSub',
            );
            memItem.iconPath = new vscode.ThemeIcon(
                'circuit-board',
                new vscode.ThemeColor('charts.purple'),
            );
            memItem.tooltip = `Memory Limit: ${p.memoryLimit} MB`;

            // Test Cases — collapsible parent
            const testItem = new CcrTreeItem(
                'problemSub-tests',
                'Test Cases',
                vscode.TreeItemCollapsibleState.Collapsed,
                'problemSub',
            );
            testItem.iconPath = new vscode.ThemeIcon(
                'beaker',
                new vscode.ThemeColor('charts.cyan'),
            );
            testItem.tooltip = `Test Cases: ${p.testCount}`;

            return [nameItem, groupItem, timeItem, memItem, testItem];
        }

        // Problem sub-category children — full text, no truncation
        if (element.itemType === 'problemSub' && this.problemInfo) {
            const p = this.problemInfo;

            if (element.id === 'problemSub-name') {
                const valueItem = new CcrTreeItem(
                    'problemDetail-name',
                    p.name,
                    vscode.TreeItemCollapsibleState.None,
                    'problemDetail',
                );
                valueItem.iconPath = new vscode.ThemeIcon(
                    'symbol-field',
                    new vscode.ThemeColor('charts.blue'),
                );
                valueItem.tooltip = p.name;
                return [valueItem];
            }

            if (element.id === 'problemSub-group') {
                const valueItem = new CcrTreeItem(
                    'problemDetail-group',
                    p.group,
                    vscode.TreeItemCollapsibleState.None,
                    'problemDetail',
                );
                valueItem.iconPath = new vscode.ThemeIcon('folder-library');
                valueItem.tooltip = p.group;
                return [valueItem];
            }

            if (element.id === 'problemSub-time') {
                const valueItem = new CcrTreeItem(
                    'problemDetail-time',
                    `${p.timeLimit} ms`,
                    vscode.TreeItemCollapsibleState.None,
                    'problemDetail',
                );
                valueItem.iconPath = new vscode.ThemeIcon(
                    'watch',
                    new vscode.ThemeColor('charts.yellow'),
                );
                valueItem.tooltip = `${p.timeLimit} ms`;
                return [valueItem];
            }

            if (element.id === 'problemSub-memory') {
                const valueItem = new CcrTreeItem(
                    'problemDetail-memory',
                    `${p.memoryLimit} MB`,
                    vscode.TreeItemCollapsibleState.None,
                    'problemDetail',
                );
                valueItem.iconPath = new vscode.ThemeIcon(
                    'circuit-board',
                    new vscode.ThemeColor('charts.purple'),
                );
                valueItem.tooltip = `${p.memoryLimit} MB`;
                return [valueItem];
            }

            if (element.id === 'problemSub-tests') {
                const valueItem = new CcrTreeItem(
                    'problemDetail-tests',
                    String(p.testCount),
                    vscode.TreeItemCollapsibleState.None,
                    'problemDetail',
                );
                valueItem.iconPath = new vscode.ThemeIcon(
                    'beaker',
                    new vscode.ThemeColor('charts.cyan'),
                );
                valueItem.tooltip = String(p.testCount);
                return [valueItem];
            }

            return [];
        }

        return [];
    }
}