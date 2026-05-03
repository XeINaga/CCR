import * as vscode from 'vscode';
import { CompanionServer } from './server';
import { CcrPanelProvider } from './panel';

let server: CompanionServer | null = null;
let statusBarItem: vscode.StatusBarItem;
let sidebarProvider: CcrPanelProvider;

function updateStatusBar(running: boolean, port?: number): void {
    if (running && port !== undefined) {
        statusBarItem.text = `$(circle-filled) CC: Port ${port}`;
    } else {
        statusBarItem.text = `$(circle-slash) CC: Stopped`;
    }
}

export function activate(context: vscode.ExtensionContext): void {
    // Create sidebar provider
    sidebarProvider = new CcrPanelProvider();
    sidebarProvider.setContext(context);
    sidebarProvider.loadProblemState(context);

    // Register WebviewView
    const webviewView = vscode.window.registerWebviewViewProvider('ccr.sidebar', sidebarProvider);
    context.subscriptions.push(webviewView);

    // Create status bar item
    statusBarItem = vscode.window.createStatusBarItem(
        vscode.StatusBarAlignment.Right,
        100
    );
    statusBarItem.command = 'ccr.toggleServer';
    statusBarItem.tooltip = 'Click to start/stop Competitive Companion server';
    updateStatusBar(false);
    statusBarItem.show();
    context.subscriptions.push(statusBarItem);

    // Register startServer command
    const startServerCmd = vscode.commands.registerCommand('ccr.startServer', async () => {
        // Check workspace
        const folders = vscode.workspace.workspaceFolders;
        if (!folders || folders.length === 0) {
            vscode.window.showErrorMessage('No workspace folder open');
            return;
        }

        const config = vscode.workspace.getConfiguration('ccr');
        const port = config.get<number>('port', 27121);

        server = new CompanionServer(port);

        // Wire problem callback to sidebar (persists via globalState)
        server.onProblem = (problem) => {
            sidebarProvider.updateProblemInfo(problem);
            context.globalState.update('ccr.lastProblem', problem);
        };

        try {
            await server.start();
            updateStatusBar(true, port);
            sidebarProvider.updateServerStatus(true, port);
            vscode.window.showInformationMessage(
                `CC Receiver listening on port ${port}. Make sure to add port ${port} as a custom port in Competitive Companion extension settings.`
            );
        } catch (err) {
            server = null;
            const message = err instanceof Error ? err.message : 'Failed to start server';
            if (message.includes('already in use')) {
                vscode.window.showErrorMessage(`Port ${port} is already in use`);
            } else {
                vscode.window.showErrorMessage(message);
            }
        }
    });
    context.subscriptions.push(startServerCmd);

    // Register stopServer command
    const stopServerCmd = vscode.commands.registerCommand('ccr.stopServer', () => {
        if (server) {
            server.dispose();
            server = null;
        }
        updateStatusBar(false);
        sidebarProvider.updateServerStatus(false, 0);
    });
    context.subscriptions.push(stopServerCmd);

    // Register toggleServer command
    const toggleServerCmd = vscode.commands.registerCommand('ccr.toggleServer', () => {
        if (server && server.isRunning) {
            vscode.commands.executeCommand('ccr.stopServer');
        } else {
            vscode.commands.executeCommand('ccr.startServer');
        }
    });
    context.subscriptions.push(toggleServerCmd);

    // Register sidebar start command
    const sidebarStartCmd = vscode.commands.registerCommand('ccr.sidebarStart', () => {
        vscode.commands.executeCommand('ccr.startServer');
    });
    context.subscriptions.push(sidebarStartCmd);

    // Register sidebar stop command
    const sidebarStopCmd = vscode.commands.registerCommand('ccr.sidebarStop', () => {
        vscode.commands.executeCommand('ccr.stopServer');
    });
    context.subscriptions.push(sidebarStopCmd);

    // Register sidebar set port command
    const sidebarSetPortCmd = vscode.commands.registerCommand('ccr.sidebarSetPort', async () => {
        const config = vscode.workspace.getConfiguration('ccr');
        const currentPort = config.get<number>('port', 27121);

        const input = await vscode.window.showInputBox({
            prompt: 'Enter port number',
            value: String(currentPort),
            validateInput: (value) => {
                const num = parseInt(value, 10);
                if (isNaN(num) || num < 1 || num > 65535) {
                    return 'Please enter a valid port number (1-65535)';
                }
                return null;
            },
        });

        if (input === undefined) {
            return; // User cancelled
        }

        const newPort = parseInt(input, 10);

        // Stop server if running
        if (server && server.isRunning) {
            server.dispose();
            server = null;
            updateStatusBar(false);
            sidebarProvider.updateServerStatus(false, 0);
        }

        // Update config
        await config.update('port', newPort, vscode.ConfigurationTarget.Global);

        // Restart on new port
        vscode.commands.executeCommand('ccr.startServer');
    });
    context.subscriptions.push(sidebarSetPortCmd);

    // Register sidebar set input file command
    const sidebarSetInputFileCmd = vscode.commands.registerCommand('ccr.sidebarSetInputFile', async () => {
        const config = vscode.workspace.getConfiguration('ccr');
        const currentFile = config.get<string>('inputFile', 'input.txt');

        const input = await vscode.window.showInputBox({
            prompt: 'Enter input file path (relative to workspace root, or absolute)',
            value: currentFile,
            placeHolder: 'input.txt',
        });

        if (input === undefined) {
            return; // User cancelled
        }

        await config.update('inputFile', input, vscode.ConfigurationTarget.Global);
        sidebarProvider.refresh();
        vscode.window.showInformationMessage(`Input file set to: ${input}`);
    });
    context.subscriptions.push(sidebarSetInputFileCmd);

    // Register sidebar set output file command
    const sidebarSetOutputFileCmd = vscode.commands.registerCommand('ccr.sidebarSetOutputFile', async () => {
        const config = vscode.workspace.getConfiguration('ccr');
        const currentFile = config.get<string>('outputFile', 'output.txt');

        const input = await vscode.window.showInputBox({
            prompt: 'Enter output file path (relative to workspace root, or absolute)',
            value: currentFile,
            placeHolder: 'output.txt',
        });

        if (input === undefined) {
            return; // User cancelled
        }

        await config.update('outputFile', input, vscode.ConfigurationTarget.Global);
        sidebarProvider.refresh();
        vscode.window.showInformationMessage(`Output file set to: ${input}`);
    });
    context.subscriptions.push(sidebarSetOutputFileCmd);

    // Auto-start if configured
    const config = vscode.workspace.getConfiguration('ccr');
    const autoStart = config.get<boolean>('autoStart', true);
    if (autoStart) {
        vscode.commands.executeCommand('ccr.startServer');
    }
}

export function deactivate(): void {
    if (server) {
        server.dispose();
        server = null;
    }
    if (statusBarItem) {
        statusBarItem.hide();
    }
}