import { execFile } from 'node:child_process';
import { statSync } from 'node:fs';
import { promisify } from 'node:util';
import * as path from 'node:path';
import * as vscode from 'vscode';
import { BlameLine, GitBranch, GitCommit, GitFileChange } from '../types';
import { buildLogArgs } from './logArgs';
import { parseBlamePorcelain, parseBranches, parseLogEntries, parseStatusPorcelain } from './parsers';
import { detectRemoteProvider } from './remoteProviders';

const execFileAsync = promisify(execFile);
const BRANCH_FIELD_SEPARATOR = '%x1f';

export class GitService {
  async getRepositoryRoot(uri?: vscode.Uri): Promise<string> {
    const cwd = this.getCwd(uri);
    const output = await this.git(['rev-parse', '--show-toplevel'], cwd);
    return output.trim();
  }

  async isRepository(uri?: vscode.Uri): Promise<boolean> {
    try {
      await this.getRepositoryRoot(uri);
      return true;
    } catch {
      return false;
    }
  }

  async status(uri?: vscode.Uri): Promise<GitFileChange[]> {
    const root = await this.getRepositoryRoot(uri);
    return parseStatusPorcelain(await this.git(['status', '--porcelain'], root));
  }

  async log(uri?: vscode.Uri, options: { file?: string; limit?: number; ref?: string } = {}): Promise<GitCommit[]> {
    const root = await this.getRepositoryRoot(uri);
    const args = buildLogArgs({
      limit: options.limit,
      ref: options.ref,
      relativeFile: options.file ? this.relativePath(root, options.file) : undefined
    });
    const raw = await this.git(args, root);
    return parseLogEntries(normalizeLogOutput(raw));
  }

  async blame(file: vscode.Uri): Promise<BlameLine[]> {
    const root = await this.getRepositoryRoot(file);
    const relativePath = path.relative(root, file.fsPath);
    const output = await this.git(['blame', '--line-porcelain', '--', relativePath], root);
    return parseBlamePorcelain(output);
  }

  async branches(uri?: vscode.Uri): Promise<GitBranch[]> {
    const root = await this.getRepositoryRoot(uri);
    const format = `%(HEAD)${BRANCH_FIELD_SEPARATOR}%(refname:short)${BRANCH_FIELD_SEPARATOR}%(upstream:short)`;
    return parseBranches(await this.git(['branch', '--format', format, '--all'], root));
  }

  async showFileAtRevision(uri: vscode.Uri, revision: string): Promise<string> {
    const root = await this.getRepositoryRoot(uri);
    const relativePath = path.relative(root, uri.fsPath).replace(/\\/g, '/');
    return this.showFileAtRevisionFromRoot(root, relativePath, revision);
  }

  async diff(uri: vscode.Uri, revision: string): Promise<void> {
    const root = await this.getRepositoryRoot(uri);
    const relativePath = path.relative(root, uri.fsPath).replace(/\\/g, '/');
    const left = vscode.Uri.from({
      scheme: 'gitview',
      path: `/${relativePath}`,
      query: encodeURIComponent(JSON.stringify({ root, revision }))
    });
    const title = `${path.basename(relativePath)} (${revision.slice(0, 8)} ↔ working tree)`;
    await vscode.commands.executeCommand('vscode.diff', left, uri, title);
  }

  async diffFileCommitChange(uri: vscode.Uri, commitHash: string): Promise<void> {
    const root = await this.getRepositoryRoot(uri);
    const relativePath = path.relative(root, uri.fsPath).replace(/\\/g, '/');
    const before = this.revisionUri(root, relativePath, `${commitHash}^`);
    const after = this.revisionUri(root, relativePath, commitHash);
    const title = `${relativePath} (${commitHash.slice(0, 8)} change)`;
    await vscode.commands.executeCommand('vscode.diff', before, after, title);
  }

  async diffCommitFileChange(commitHash: string, change: GitFileChange, uri?: vscode.Uri): Promise<void> {
    const root = await this.getRepositoryRoot(uri);
    const beforePath = change.oldPath ?? change.path;
    const before = this.revisionUri(root, beforePath, `${commitHash}^`);
    const after = this.revisionUri(root, change.path, commitHash);
    const title = `${change.path} (${commitHash.slice(0, 8)} change)`;
    await vscode.commands.executeCommand('vscode.diff', before, after, title);
  }

  async showCommitDiff(commitHash: string, uri?: vscode.Uri): Promise<string> {
    return this.showCommitContent(commitHash, uri);
  }

  async showCommitContent(commitHash: string, uri?: vscode.Uri): Promise<string> {
    const root = await this.getRepositoryRoot(uri);
    return this.git(
      ['show', '--decorate=short', '--stat', '--patch', '--find-renames', '--find-copies', '--date=iso-strict', commitHash],
      root,
      { maxBuffer: 1024 * 1024 * 32 }
    );
  }

  async stage(file: vscode.Uri): Promise<void> {
    const root = await this.getRepositoryRoot(file);
    await this.git(['add', '--', path.relative(root, file.fsPath)], root);
  }

  async commit(message: string, uri?: vscode.Uri): Promise<void> {
    const root = await this.getRepositoryRoot(uri);
    await this.git(['commit', '-m', message], root);
  }

  async push(uri?: vscode.Uri): Promise<void> {
    const root = await this.getRepositoryRoot(uri);
    await this.git(['push'], root);
  }

  async remoteUrl(uri?: vscode.Uri): Promise<string | undefined> {
    const root = await this.getRepositoryRoot(uri);
    const output = await this.git(['remote', 'get-url', 'origin'], root);
    return output.trim() || undefined;
  }

  async openRemoteForFile(uri: vscode.Uri, line?: number): Promise<vscode.Uri | undefined> {
    const root = await this.getRepositoryRoot(uri);
    const remote = await this.remoteUrl(uri);
    const provider = remote ? detectRemoteProvider(remote) : undefined;
    if (!provider) {
      return undefined;
    }

    const branch = (await this.git(['branch', '--show-current'], root)).trim() || 'HEAD';
    const relativePath = path.relative(root, uri.fsPath).replace(/\\/g, '/');
    return vscode.Uri.parse(provider.buildFileUrl(branch, relativePath, line));
  }

  async openRemoteForCommit(uri: vscode.Uri | undefined, hash: string): Promise<vscode.Uri | undefined> {
    const remote = await this.remoteUrl(uri);
    const provider = remote ? detectRemoteProvider(remote) : undefined;
    return provider ? vscode.Uri.parse(provider.buildCommitUrl(hash)) : undefined;
  }

  async showFileAtRevisionFromRoot(root: string, relativePath: string, revision: string): Promise<string> {
    return this.git(['show', `${revision}:${relativePath}`], root, { maxBuffer: 1024 * 1024 * 32 });
  }

  private getCwd(uri?: vscode.Uri): string {
    if (uri?.fsPath) {
      try {
        return statSync(uri.fsPath).isDirectory() ? uri.fsPath : path.dirname(uri.fsPath);
      } catch {
        return path.dirname(uri.fsPath);
      }
    }

    const folder = vscode.workspace.workspaceFolders?.[0];
    if (!folder) {
      throw new Error('Open a folder with a Git repository before using GitView.');
    }
    return folder.uri.fsPath;
  }

  private async git(args: string[], cwd: string, options: { maxBuffer?: number } = {}): Promise<string> {
    try {
      const result = await execFileAsync('git', args, {
        cwd,
        maxBuffer: options.maxBuffer ?? 1024 * 1024 * 16
      });
      return result.stdout;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      throw new Error(`git ${args.join(' ')} failed: ${message}`);
    }
  }

  private revisionUri(root: string, relativePath: string, revision: string): vscode.Uri {
    return vscode.Uri.from({
      scheme: 'gitview',
      path: `/${relativePath}`,
      query: encodeURIComponent(JSON.stringify({ root, revision }))
    });
  }

  private relativePath(root: string, file: string): string {
    return path.relative(root, file).replace(/\\/g, '/');
  }
}

function normalizeLogOutput(raw: string): string {
  const lines = raw.split(/\r?\n/);
  const normalized: string[] = [];
  let currentMeta = '';
  let currentHasFiles = false;

  const flushEmptyCommit = () => {
    if (currentMeta && !currentHasFiles) {
      normalized.push(`${currentMeta}\u001e`);
    }
  };

  for (const line of lines) {
    if (line.includes('\u001e')) {
      flushEmptyCommit();
      currentMeta = line.slice(0, line.indexOf('\u001e'));
      currentHasFiles = false;
      continue;
    }

    if (!line) {
      continue;
    }

    const numstat = /^(\d+|-)\t(\d+|-)\t(.+)$/.exec(line);
    if (numstat && currentMeta) {
      normalized.push(`${currentMeta}\u001e${numstat[1]}\u001f${numstat[2]}\u001f${numstat[3]}`);
      currentHasFiles = true;
    }
  }

  flushEmptyCommit();

  return normalized.join('\n');
}
