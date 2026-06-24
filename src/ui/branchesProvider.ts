import * as vscode from 'vscode';
import { GitService } from '../git/gitService';
import { GitBranch } from '../types';
import { BranchTreeItem, InfoTreeItem } from './treeItems';

export class BranchesProvider implements vscode.TreeDataProvider<GitBranch | InfoTreeItem> {
  private readonly emitter = new vscode.EventEmitter<GitBranch | InfoTreeItem | undefined | null | void>();
  readonly onDidChangeTreeData = this.emitter.event;

  constructor(private readonly git: GitService) {}

  refresh(): void {
    this.emitter.fire();
  }

  getTreeItem(element: GitBranch | InfoTreeItem): vscode.TreeItem {
    if (element instanceof InfoTreeItem) {
      return element;
    }
    return new BranchTreeItem(element);
  }

  async getChildren(): Promise<Array<GitBranch | InfoTreeItem>> {
    try {
      const branches = await this.git.branches();
      return branches.length ? branches : [new InfoTreeItem('No branches found', undefined, 'git-branch')];
    } catch (error) {
      return [new InfoTreeItem('No Git repository', error instanceof Error ? error.message : String(error), 'warning')];
    }
  }
}
