import * as vscode from 'vscode';
import { registerCommands } from './commands';
import { GitService } from './git/gitService';
import { GitViewFileSystemProvider } from './gitViewFileSystemProvider';
import { AnnotateController } from './ui/annotateController';
import { CommitDetailsProvider } from './ui/commitDetailsProvider';
import { FileHistoryProvider } from './ui/fileHistoryProvider';
import { LogProvider } from './ui/logProvider';

export function activate(context: vscode.ExtensionContext): void {
  const git = new GitService();
  const annotate = new AnnotateController(git);
  const fileHistory = new FileHistoryProvider(git);
  const currentBranchHistory = new LogProvider(git);
  const commitDetails = new CommitDetailsProvider();

  context.subscriptions.push(
    annotate,
    fileHistory,
    vscode.workspace.registerFileSystemProvider('gitview', new GitViewFileSystemProvider(git), { isReadonly: true }),
    vscode.window.registerTreeDataProvider('gitView.fileHistory', fileHistory),
    vscode.window.registerTreeDataProvider('gitView.currentBranchHistory', currentBranchHistory),
    vscode.window.registerTreeDataProvider('gitView.commitDetails', commitDetails),
    vscode.workspace.onDidSaveTextDocument(() => {
      fileHistory.refresh();
      currentBranchHistory.refresh();
    })
  );

  registerCommands(context, git, annotate, { fileHistory, currentBranchHistory, commitDetails });
}

export function deactivate(): void {
  // VS Code disposes subscriptions registered on the extension context.
}
