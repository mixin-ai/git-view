import { execFile } from 'node:child_process';
import { mkdtemp, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { describe, expect, it, vi } from 'vitest';
import { GitService } from '../src/git/gitService';

vi.mock('vscode', () => ({
  workspace: {
    workspaceFolders: []
  }
}));

const execFileAsync = promisify(execFile);

describe('GitService log behavior', () => {
  it('returns every commit reachable from the current branch', async () => {
    const repo = await realpath(await mkdtemp(join(tmpdir(), 'gitview-log-')));

    try {
      await initRepo(repo);
      await writeFile(join(repo, 'App.java'), 'class App {}\n');
      await git(repo, ['add', 'App.java']);
      await git(repo, ['commit', '-m', 'Add app']);
      await git(repo, ['commit', '--allow-empty', '-m', 'Empty marker']);
      await writeFile(join(repo, 'App.java'), 'class App {\n  void run() {}\n}\n');
      await git(repo, ['add', 'App.java']);
      await git(repo, ['commit', '-m', 'Modify app']);

      const commits = await new GitService().log({ fsPath: repo } as never);

      expect(commits.map((commit) => commit.message)).toEqual(['Modify app', 'Empty marker', 'Add app']);
      expect(commits.find((commit) => commit.message === 'Empty marker')?.files).toEqual([]);
    } finally {
      await rm(repo, { recursive: true, force: true });
    }
  });

  it('follows renames when returning current-file history', async () => {
    const repo = await realpath(await mkdtemp(join(tmpdir(), 'gitview-file-log-')));
    const currentFile = join(repo, 'current.txt');

    try {
      await initRepo(repo);
      await writeFile(join(repo, 'original.txt'), 'one\n');
      await git(repo, ['add', 'original.txt']);
      await git(repo, ['commit', '-m', 'Add original']);
      await git(repo, ['mv', 'original.txt', 'current.txt']);
      await git(repo, ['commit', '-m', 'Rename file']);
      await writeFile(currentFile, 'one\ntwo\n');
      await git(repo, ['add', 'current.txt']);
      await git(repo, ['commit', '-m', 'Modify current']);

      const commits = await new GitService().log({ fsPath: currentFile } as never, { file: currentFile });

      expect(commits.map((commit) => commit.message)).toEqual(['Modify current', 'Rename file', 'Add original']);
    } finally {
      await rm(repo, { recursive: true, force: true });
    }
  });

  it('returns commits from an explicitly selected branch', async () => {
    const repo = await realpath(await mkdtemp(join(tmpdir(), 'gitview-branch-log-')));

    try {
      await initRepo(repo);
      await writeFile(join(repo, 'App.java'), 'class App {}\n');
      await git(repo, ['add', 'App.java']);
      await git(repo, ['commit', '-m', 'Base app']);
      await git(repo, ['checkout', '-b', 'feature/history']);
      await writeFile(join(repo, 'App.java'), 'class App {\n  void history() {}\n}\n');
      await git(repo, ['add', 'App.java']);
      await git(repo, ['commit', '-m', 'Feature history']);
      await git(repo, ['checkout', '-']);

      const currentCommits = await new GitService().log({ fsPath: repo } as never);
      const featureCommits = await new GitService().log({ fsPath: repo } as never, { ref: 'feature/history' });

      expect(currentCommits.map((commit) => commit.message)).toEqual(['Base app']);
      expect(featureCommits.map((commit) => commit.message)).toEqual(['Feature history', 'Base app']);
    } finally {
      await rm(repo, { recursive: true, force: true });
    }
  });
});

async function initRepo(repo: string): Promise<void> {
  await git(repo, ['init', '-q']);
  await git(repo, ['config', 'user.name', 'GitView Test']);
  await git(repo, ['config', 'user.email', 'gitview@example.com']);
}

async function git(cwd: string, args: string[]): Promise<string> {
  const result = await execFileAsync('git', args, { cwd });
  return result.stdout;
}
