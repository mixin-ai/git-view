import * as path from 'node:path';
import * as vscode from 'vscode';
import { GitBranch, GitCommit, GitFileChange } from '../types';

export class ChangeTreeItem extends vscode.TreeItem {
  constructor(readonly change: GitFileChange, readonly root?: string) {
    super(change.path, vscode.TreeItemCollapsibleState.None);
    this.description = labelForStatus(change);
    this.tooltip = change.oldPath ? `${change.oldPath} -> ${change.path}` : change.path;
    this.contextValue = 'gitView.change';
    this.iconPath = new vscode.ThemeIcon(iconForStatus(change));
    this.command = root
      ? {
          command: 'vscode.diff',
          title: 'Open Change',
          arguments: [
            vscode.Uri.file(path.join(root, change.path)),
            vscode.Uri.file(path.join(root, change.path)),
            `${change.path} (working tree)`
          ]
        }
      : undefined;
  }
}

export class CommitTreeItem extends vscode.TreeItem {
  constructor(readonly commit: GitCommit) {
    super(
      commit.message || commit.hash.slice(0, 8),
      commit.files.length ? vscode.TreeItemCollapsibleState.Collapsed : vscode.TreeItemCollapsibleState.None
    );
    this.description = `${commit.author} · ${commit.date.slice(0, 10)}`;
    this.tooltip = `${commit.hash}\n${commit.author} <${commit.email}>\n${commit.date}\n\n${commit.message}`;
    this.contextValue = 'gitView.commit';
    this.iconPath = new vscode.ThemeIcon('git-commit');
    this.command = {
      command: 'gitView.showCommitDiff',
      title: 'Show Commit Diff',
      arguments: [commit]
    };
  }
}

export class FileHistoryCommitTreeItem extends vscode.TreeItem {
  constructor(readonly commit: GitCommit, readonly file: vscode.Uri) {
    super(commit.message || commit.hash.slice(0, 8), vscode.TreeItemCollapsibleState.None);
    this.description = `${commit.author} · ${commit.date.slice(0, 10)}`;
    this.tooltip = `${commit.hash}\n${commit.author} <${commit.email}>\n${commit.date}\n\nClick to show this commit's change for the current file.`;
    this.contextValue = 'gitView.fileHistoryCommit';
    this.iconPath = new vscode.ThemeIcon('git-commit');
    this.command = {
      command: 'gitView.showFileCommitChange',
      title: 'Show File Commit Change',
      arguments: [file, commit.hash]
    };
  }
}

export class CommitFileTreeItem extends vscode.TreeItem {
  constructor(readonly commit: GitCommit, readonly change: GitFileChange) {
    super(change.path, vscode.TreeItemCollapsibleState.None);
    this.description = [
      labelForStatus(change),
      change.additions !== undefined ? `+${change.additions}` : undefined,
      change.deletions !== undefined ? `-${change.deletions}` : undefined
    ]
      .filter(Boolean)
      .join(' ');
    this.contextValue = 'gitView.commitFile';
    this.iconPath = new vscode.ThemeIcon(iconForStatus(change));
    this.command = {
      command: 'gitView.showCommitFileChange',
      title: 'Show Commit File Change',
      arguments: [commit, change]
    };
  }
}

export class BranchTreeItem extends vscode.TreeItem {
  constructor(readonly branch: GitBranch) {
    super(branch.name, vscode.TreeItemCollapsibleState.None);
    this.description = branch.current ? 'current' : branch.upstream;
    this.contextValue = 'gitView.branch';
    this.iconPath = new vscode.ThemeIcon(branch.current ? 'git-branch' : 'repo-forked');
  }
}

export class InfoTreeItem extends vscode.TreeItem {
  constructor(label: string, description?: string, icon = 'info') {
    super(label, vscode.TreeItemCollapsibleState.None);
    this.description = description;
    this.iconPath = new vscode.ThemeIcon(icon);
  }
}

function labelForStatus(change: GitFileChange): string {
  return change.status;
}

function iconForStatus(change: GitFileChange): string {
  switch (change.status) {
    case 'added':
    case 'untracked':
      return 'diff-added';
    case 'deleted':
      return 'diff-removed';
    case 'renamed':
    case 'copied':
      return 'diff-renamed';
    case 'conflicted':
      return 'warning';
    default:
      return 'diff-modified';
  }
}
