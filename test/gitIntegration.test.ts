import { execFile } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { describe, expect, it } from 'vitest';
import { parseBlamePorcelain, parseStatusPorcelain } from '../src/git/parsers';

const execFileAsync = promisify(execFile);

describe('git fixture integration', () => {
  it('parses real status and blame output from a temporary repository', async () => {
    const repo = await mkdtemp(join(tmpdir(), 'gitview-'));

    try {
      await git(repo, ['init']);
      await git(repo, ['config', 'user.name', 'GitView Test']);
      await git(repo, ['config', 'user.email', 'gitview@example.com']);
      await writeFile(join(repo, 'App.java'), 'class App {\n}\n');
      await git(repo, ['add', 'App.java']);
      await git(repo, ['commit', '-m', 'Add Java app']);
      await writeFile(join(repo, 'App.java'), 'class App {\n  void run() {}\n}\n');
      await writeFile(join(repo, 'notes.md'), '# notes\n');

      const status = parseStatusPorcelain(await git(repo, ['status', '--porcelain']));
      const blame = parseBlamePorcelain(await git(repo, ['blame', '--line-porcelain', '--', 'App.java']));

      expect(status).toEqual([
        { path: 'App.java', status: 'modified', indexStatus: ' ', worktreeStatus: 'M', staged: false },
        { path: 'notes.md', status: 'untracked', indexStatus: '?', worktreeStatus: '?', staged: false }
      ]);
      expect(blame[0]).toMatchObject({
        line: 1,
        author: 'GitView Test',
        email: 'gitview@example.com',
        summary: 'Add Java app',
        content: 'class App {'
      });
    } finally {
      await rm(repo, { recursive: true, force: true });
    }
  });
});

async function git(cwd: string, args: string[]): Promise<string> {
  const result = await execFileAsync('git', args, { cwd });
  return result.stdout;
}
