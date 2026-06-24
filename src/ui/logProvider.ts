import * as vscode from 'vscode';
import { GitService } from '../git/gitService';
import { GitCommit, GitFileChange } from '../types';
import { CommitFileTreeItem, CommitTreeItem, InfoTreeItem } from './treeItems';

interface CommitFileNode {
  commit: GitCommit;
  change: GitFileChange;
}

type LogNode = GitCommit | CommitFileNode | InfoTreeItem;

export class LogProvider implements vscode.TreeDataProvider<LogNode> {
  private readonly emitter = new vscode.EventEmitter<LogNode | undefined | null | void>();
  private branch?: string;
  readonly onDidChangeTreeData = this.emitter.event;

  constructor(private readonly git: GitService) {}

  setBranch(branch: string | undefined): void {
    this.branch = branch;
    this.refresh();
  }

  getBranch(): string | undefined {
    return this.branch;
  }

  refresh(): void {
    this.emitter.fire();
  }

  getTreeItem(element: LogNode): vscode.TreeItem {
    if (element instanceof InfoTreeItem) {
      return element;
    }
    return isCommit(element) ? new CommitTreeItem(element) : new CommitFileTreeItem(element.commit, element.change);
  }

  async getChildren(element?: LogNode): Promise<LogNode[]> {
    if (element && isCommit(element)) {
      return element.files.map((change) => ({ commit: element, change }));
    }

    if (element) {
      return [];
    }

    try {
      const commits = await this.git.log(undefined, { ref: this.branch });
      return commits.length ? commits : [new InfoTreeItem('No commits yet', undefined, 'git-commit')];
    } catch (error) {
      return [new InfoTreeItem('No Git log available', error instanceof Error ? error.message : String(error), 'warning')];
    }
  }
}

function isCommit(node: LogNode): node is GitCommit {
  return 'hash' in node;
}
