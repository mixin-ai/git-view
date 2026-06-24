import * as vscode from 'vscode';
import { GitCommit, GitFileChange } from '../types';
import { CommitFileTreeItem, InfoTreeItem } from './treeItems';

interface DetailFileNode {
  commit: GitCommit;
  change: GitFileChange;
}

type DetailNode = DetailFileNode | InfoTreeItem;

export class CommitDetailsProvider implements vscode.TreeDataProvider<DetailNode> {
  private readonly emitter = new vscode.EventEmitter<DetailNode | undefined | null | void>();
  readonly onDidChangeTreeData = this.emitter.event;
  private selectedCommit: GitCommit | undefined;

  setCommit(commit: GitCommit): void {
    this.selectedCommit = commit;
    this.emitter.fire();
  }

  getSelectedCommit(): GitCommit | undefined {
    return this.selectedCommit;
  }

  getTreeItem(element: DetailNode): vscode.TreeItem {
    if (element instanceof InfoTreeItem) {
      return element;
    }
    return new CommitFileTreeItem(element.commit, element.change);
  }

  getChildren(): DetailNode[] {
    if (!this.selectedCommit) {
      return [new InfoTreeItem('Select a commit from Log', undefined, 'git-commit')];
    }

    const commit = this.selectedCommit;
    return [
      new InfoTreeItem(commit.message, commit.hash.slice(0, 12), 'git-commit'),
      new InfoTreeItem(commit.author, commit.date, 'account'),
      ...commit.files.map((change) => ({ commit, change }))
    ];
  }
}
