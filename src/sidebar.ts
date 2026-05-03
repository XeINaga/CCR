import * as vscode from 'vscode';

export interface ProblemInfo {
    name: string;
    group: string;
    timeLimit: number;
    memoryLimit: number;
    testCount: number;
}

export class CcrTreeItem extends vscode.TreeItem {
    constructor(
        public readonly id: string,
        label: string,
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

    updateServerStatus(running: boolean, port: number): void {
        this.serverRunning = running;
        this.port = port;
        this.refresh();
    }

    updateProblemInfo(problem: ProblemInfo): void {
        this.problemInfo = problem;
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

            // Server Status (collapsible)
            const statusLabel = this.serverRunning
                ? `Server Status: Running on Port ${this.port}`
                : 'Server Status: Stopped';
            const statusItem = new CcrTreeItem(
                'status',
                statusLabel,
                vscode.TreeItemCollapsibleState.Expanded,
                'status',
            );
            statusItem.iconPath = new vscode.ThemeIcon(
                this.serverRunning ? 'circle-filled' : 'circle-slash'
            );
            items.push(statusItem);

            // Port config
            const portLabel = `Port: ${this.port || '(not set)'}`;
            const portItem = new CcrTreeItem(
                'port',
                portLabel,
                vscode.TreeItemCollapsibleState.None,
                'config',
                {
                    command: 'ccr.sidebarSetPort',
                    title: 'Set Port',
                    arguments: [],
                },
            );
            portItem.iconPath = new vscode.ThemeIcon('plug');
            portItem.tooltip = 'Click to change the server port';
            items.push(portItem);

            // Config
            const config = vscode.workspace.getConfiguration('ccr');

            // Input file config
            const inputFile = config.get<string>('inputFile', 'input.txt');
            const inputLabel = `Input File: ${inputFile}`;
            const inputItem = new CcrTreeItem(
                'inputFile',
                inputLabel,
                vscode.TreeItemCollapsibleState.None,
                'config',
                {
                    command: 'ccr.sidebarSetInputFile',
                    title: 'Set Input File',
                    arguments: [],
                },
            );
            inputItem.iconPath = new vscode.ThemeIcon('file-code');
            inputItem.tooltip = 'Click to change the input file path';
            items.push(inputItem);

            // Output file config
            const outputFile = config.get<string>('outputFile', 'output.txt');
            const outputLabel = `Output File: ${outputFile}`;
            const outputItem = new CcrTreeItem(
                'outputFile',
                outputLabel,
                vscode.TreeItemCollapsibleState.None,
                'config',
                {
                    command: 'ccr.sidebarSetOutputFile',
                    title: 'Set Output File',
                    arguments: [],
                },
            );
            outputItem.iconPath = new vscode.ThemeIcon('file');
            outputItem.tooltip = 'Click to change the output file path';
            items.push(outputItem);

            // Last Problem
            if (this.problemInfo) {
                const problemItem = new CcrTreeItem(
                    'problem',
                    'Last Problem',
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
            const statusText = this.serverRunning
                ? `Running: Port ${this.port}`
                : 'Stopped';

            const statusTextItem = new CcrTreeItem(
                'statusText',
                statusText,
                vscode.TreeItemCollapsibleState.None,
                'statusText',
            );
            statusTextItem.iconPath = new vscode.ThemeIcon(
                this.serverRunning ? 'circle-filled' : 'circle-slash'
            );
            statusTextItem.description = this.serverRunning ? 'Listening for problems' : 'Server is offline';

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
                this.serverRunning ? 'stop' : 'play'
            );

            return [statusTextItem, actionItem];
        }

        if (element.itemType === 'problem' && this.problemInfo) {
            const p = this.problemInfo;
            const details: CcrTreeItem[] = [];

            const nameItem = new CcrTreeItem(
                'problemDetail-name',
                `Name: ${p.name}`,
                vscode.TreeItemCollapsibleState.None,
                'problemDetail',
            );
            nameItem.iconPath = new vscode.ThemeIcon('symbol-field');
            details.push(nameItem);

            const groupItem = new CcrTreeItem(
                'problemDetail-group',
                `Group: ${p.group}`,
                vscode.TreeItemCollapsibleState.None,
                'problemDetail',
            );
            groupItem.iconPath = new vscode.ThemeIcon('folder-library');
            details.push(groupItem);

            const timeItem = new CcrTreeItem(
                'problemDetail-time',
                `Time Limit: ${p.timeLimit} ms`,
                vscode.TreeItemCollapsibleState.None,
                'problemDetail',
            );
            timeItem.iconPath = new vscode.ThemeIcon('watch');
            details.push(timeItem);

            const memItem = new CcrTreeItem(
                'problemDetail-memory',
                `Memory Limit: ${p.memoryLimit} MB`,
                vscode.TreeItemCollapsibleState.None,
                'problemDetail',
            );
            memItem.iconPath = new vscode.ThemeIcon('circuit-board');
            details.push(memItem);

            const testItem = new CcrTreeItem(
                'problemDetail-tests',
                `Test Cases: ${p.testCount}`,
                vscode.TreeItemCollapsibleState.None,
                'problemDetail',
            );
            testItem.iconPath = new vscode.ThemeIcon('beaker');
            details.push(testItem);

            return details;
        }

        return [];
    }
}