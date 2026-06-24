import * as vscode from 'vscode';
import { GitService } from '../git/gitService';
import { GitFileChange } from '../types';
import { ChangeTreeItem, InfoTreeItem } from './treeItems';

export class LocalChangesProvider implements vscode.TreeDataProvider<GitFileChange | InfoTreeItem> {
  private readonly emitter = new vscode.EventEmitter<GitFileChange | InfoTreeItem | undefined | null | void>();
  readonly onDidChangeTreeData = this.emitter.event;

  constructor(private readonly git: GitService) {}

  refresh(): void {
    this.emitter.fire();
  }

  getTreeItem(element: GitFileChange | InfoTreeItem): vscode.TreeItem {
    if (element instanceof InfoTreeItem) {
      return element;
    }
    return new ChangeTreeItem(element);
  }

  async getChildren(): Promise<Array<GitFileChange | InfoTreeItem>> {
    try {
      const changes = await this.git.status();
      return changes.length ? changes : [new InfoTreeItem('No local changes', undefined, 'check')];
    } catch (error) {
      return [new InfoTreeItem('No Git repository', error instanceof Error ? error.message : String(error), 'warning')];
    }
  }
}
