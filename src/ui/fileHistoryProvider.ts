import * as vscode from 'vscode';
import { GitService } from '../git/gitService';
import { GitCommit } from '../types';
import { FileHistoryCommitTreeItem, InfoTreeItem } from './treeItems';

type FileHistoryNode = GitCommit | InfoTreeItem;

export class FileHistoryProvider implements vscode.TreeDataProvider<FileHistoryNode>, vscode.Disposable {
  private readonly emitter = new vscode.EventEmitter<FileHistoryNode | undefined | null | void>();
  private readonly disposables: vscode.Disposable[] = [];
  private currentFile?: vscode.Uri;
  readonly onDidChangeTreeData = this.emitter.event;

  constructor(private readonly git: GitService) {
    this.currentFile = this.getActiveFile();
    this.disposables.push(
      vscode.window.onDidChangeActiveTextEditor((editor) => this.trackActiveFile(editor)),
      vscode.workspace.onDidSaveTextDocument((document) => {
        if (document.uri.scheme === 'file' && document.uri.fsPath === this.currentFile?.fsPath) {
          this.refresh();
        }
      })
    );
  }

  setCurrentFile(uri: vscode.Uri): void {
    if (uri.scheme !== 'file') {
      return;
    }

    this.currentFile = uri;
    this.refresh();
  }

  refresh(): void {
    this.emitter.fire();
  }

  getTreeItem(element: FileHistoryNode): vscode.TreeItem {
    if (element instanceof InfoTreeItem) {
      return element;
    }

    const uri = this.getCurrentFile();
    if (!uri) {
      return new InfoTreeItem('Open a file to view history', undefined, 'file');
    }

    return new FileHistoryCommitTreeItem(element, uri);
  }

  async getChildren(): Promise<FileHistoryNode[]> {
    const uri = this.getCurrentFile();
    if (!uri) {
      return [new InfoTreeItem('Open a file to view history', undefined, 'file')];
    }

    try {
      const commits = await this.git.log(uri, { file: uri.fsPath });
      return commits.length ? commits : [new InfoTreeItem('No history for current file', undefined, 'history')];
    } catch (error) {
      return [new InfoTreeItem('No file history available', error instanceof Error ? error.message : String(error), 'warning')];
    }
  }

  dispose(): void {
    this.disposables.forEach((item) => item.dispose());
  }

  private getActiveFile(): vscode.Uri | undefined {
    const editor = vscode.window.activeTextEditor;
    return editor?.document.uri.scheme === 'file' ? editor.document.uri : undefined;
  }

  private getCurrentFile(): vscode.Uri | undefined {
    this.currentFile ??= this.getActiveFile();
    return this.currentFile;
  }

  private trackActiveFile(editor: vscode.TextEditor | undefined): void {
    if (editor?.document.uri.scheme !== 'file') {
      return;
    }

    if (editor.document.uri.fsPath === this.currentFile?.fsPath) {
      return;
    }

    this.currentFile = editor.document.uri;
    this.refresh();
  }
}
