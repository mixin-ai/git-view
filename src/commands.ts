import * as vscode from 'vscode';
import { GitService } from './git/gitService';
import { AnnotateController } from './ui/annotateController';
import { CommitDetailsProvider } from './ui/commitDetailsProvider';
import { FileHistoryProvider } from './ui/fileHistoryProvider';
import { LogProvider } from './ui/logProvider';
import { GitCommit, GitFileChange } from './types';

export function registerCommands(
  context: vscode.ExtensionContext,
  git: GitService,
  annotate: AnnotateController,
  views: {
    fileHistory: FileHistoryProvider;
    currentBranchHistory: LogProvider;
    commitDetails: CommitDetailsProvider;
  }
): void {
  context.subscriptions.push(
    vscode.commands.registerCommand('gitView.toggleAnnotate', () => annotate.toggle()),
    vscode.commands.registerCommand('gitView.showFileHistory', (uri?: vscode.Uri) => showFileHistory(git, views.fileHistory, uri)),
    vscode.commands.registerCommand('gitView.showFileCommitChange', (uri: vscode.Uri, hash: string) => git.diffFileCommitChange(uri, hash)),
    vscode.commands.registerCommand('gitView.compareFileWithCommit', (uri: vscode.Uri, hash: string) => git.diffFileCommitChange(uri, hash)),
    vscode.commands.registerCommand('gitView.showCommitDiff', (commit?: GitCommit) => showCommitDiff(git, views.commitDetails, commit)),
    vscode.commands.registerCommand('gitView.showCommitContent', (commit?: GitCommit) => showCommitDiff(git, views.commitDetails, commit)),
    vscode.commands.registerCommand('gitView.showCommitFileChange', (commit: GitCommit, change: GitFileChange) =>
      showCommitFileChange(git, views.commitDetails, commit, change)
    ),
    vscode.commands.registerCommand('gitView.refreshFileHistory', () => views.fileHistory.refresh()),
    vscode.commands.registerCommand('gitView.refreshCurrentBranchHistory', () => views.currentBranchHistory.refresh()),
    vscode.commands.registerCommand('gitView.selectBranchHistoryBranch', () => selectBranchHistoryBranch(git, views.currentBranchHistory)),
    vscode.commands.registerCommand('gitView.showCommitDetails', async (commit?: GitCommit) => {
      if (!commit) {
        const hash = await vscode.window.showInputBox({ prompt: 'Commit hash' });
        if (!hash) {
          return;
        }
        const commits = await git.log();
        commit = commits.find((item) => item.hash.startsWith(hash));
      }
      if (commit) {
        views.commitDetails.setCommit(commit);
        await vscode.commands.executeCommand('gitView.commitDetails.focus');
      }
    }),
    vscode.commands.registerCommand('gitView.compareWithRevision', (uri?: vscode.Uri) => compareWithRevision(git, uri)),
    vscode.commands.registerCommand('gitView.openOnRemote', (target?: vscode.Uri | GitCommit) => openOnRemote(git, views.commitDetails, target))
  );
}

async function showFileHistory(git: GitService, fileHistory: FileHistoryProvider, uri?: vscode.Uri): Promise<void> {
  const target = uri ?? vscode.window.activeTextEditor?.document.uri;
  if (!target || target.scheme !== 'file') {
    vscode.window.showWarningMessage('Open a file before showing GitView file history.');
    return;
  }

  fileHistory.setCurrentFile(target);
  viewsFocus('gitView.fileHistory');
  const commits = await git.log(target, { file: target.fsPath });
  const selected = await vscode.window.showQuickPick(
    commits.map((commit) => ({
      label: commit.message || commit.hash.slice(0, 8),
      description: `${commit.author} · ${commit.date.slice(0, 10)}`,
      detail: commit.hash,
      commit
    })),
    { placeHolder: 'Select a commit to show the change introduced by that commit' }
  );

  if (selected) {
    await git.diffFileCommitChange(target, selected.commit.hash);
  }
}

async function showCommitDiff(git: GitService, commitDetails: CommitDetailsProvider, commit?: GitCommit): Promise<void> {
  if (!commit) {
    const hash = await vscode.window.showInputBox({ prompt: 'Commit hash' });
    if (!hash) {
      return;
    }
    const commits = await git.log();
    commit = commits.find((item) => item.hash.startsWith(hash));
    if (!commit) {
      vscode.window.showWarningMessage(`GitView could not find commit ${hash}.`);
      return;
    }
  }

  commitDetails.setCommit(commit);
  const content = await git.showCommitDiff(commit.hash);
  const doc = await vscode.workspace.openTextDocument({
    content,
    language: 'diff'
  });
  await vscode.window.showTextDocument(doc, {
    preview: true,
    viewColumn: vscode.ViewColumn.Active
  });
}

async function showCommitFileChange(
  git: GitService,
  commitDetails: CommitDetailsProvider,
  commit: GitCommit,
  change: GitFileChange
): Promise<void> {
  commitDetails.setCommit(commit);
  await git.diffCommitFileChange(commit.hash, change);
}

async function selectBranchHistoryBranch(git: GitService, currentBranchHistory: LogProvider): Promise<void> {
  const branches = await git.branches();
  if (!branches.length) {
    vscode.window.showWarningMessage('GitView could not find any branches.');
    return;
  }

  const selected = await vscode.window.showQuickPick(
    [
      {
        label: 'Current checkout',
        description: 'follow the checked-out branch',
        branch: undefined
      },
      ...branches.map((branch) => ({
        label: branch.name,
        description: branch.current ? 'current' : branch.upstream,
        branch: branch.name
      }))
    ],
    { placeHolder: 'Select branch for project commit history' }
  );

  if (!selected) {
    return;
  }

  currentBranchHistory.setBranch(selected.branch);
  viewsFocus('gitView.currentBranchHistory');
}

async function compareWithRevision(git: GitService, uri?: vscode.Uri): Promise<void> {
  const target = uri ?? vscode.window.activeTextEditor?.document.uri;
  if (!target) {
    vscode.window.showWarningMessage('Open a file before comparing with a revision.');
    return;
  }

  const revision = await vscode.window.showInputBox({ prompt: 'Revision, branch, or commit hash', value: 'HEAD' });
  if (revision) {
    await git.diff(target, revision);
  }
}

async function openOnRemote(git: GitService, commitDetails: CommitDetailsProvider, target?: vscode.Uri | GitCommit): Promise<void> {
  let uri: vscode.Uri | undefined;

  if (isCommit(target)) {
    uri = await git.openRemoteForCommit(undefined, target.hash);
  } else if (target instanceof vscode.Uri) {
    const line = vscode.window.activeTextEditor?.selection.active.line;
    uri = await git.openRemoteForFile(target, line !== undefined ? line + 1 : undefined);
  } else {
    const selectedCommit = commitDetails.getSelectedCommit();
    if (selectedCommit) {
      uri = await git.openRemoteForCommit(undefined, selectedCommit.hash);
    } else if (vscode.window.activeTextEditor?.document.uri) {
      uri = await git.openRemoteForFile(vscode.window.activeTextEditor.document.uri, vscode.window.activeTextEditor.selection.active.line + 1);
    }
  }

  if (!uri) {
    vscode.window.showWarningMessage('GitView could not detect a supported GitHub, GitLab, or Gitee remote.');
    return;
  }

  await vscode.env.openExternal(uri);
}

function isCommit(value: unknown): value is GitCommit {
  return Boolean(value && typeof value === 'object' && 'hash' in value);
}

function viewsFocus(viewId: string): void {
  vscode.commands.executeCommand(`${viewId}.focus`);
}
