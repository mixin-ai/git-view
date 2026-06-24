import { describe, expect, it } from 'vitest';
import { parseBlamePorcelain, parseLogEntries, parseStatusPorcelain } from '../src/git/parsers';

describe('git parsers', () => {
  it('parses porcelain status with staged, unstaged, untracked, and renamed files', () => {
    const result = parseStatusPorcelain([
      'M  src/extension.ts',
      ' M README.md',
      '?? notes.md',
      'R  old-name.ts -> new-name.ts'
    ].join('\n'));

    expect(result).toEqual([
      { path: 'src/extension.ts', status: 'modified', indexStatus: 'M', worktreeStatus: ' ', staged: true },
      { path: 'README.md', status: 'modified', indexStatus: ' ', worktreeStatus: 'M', staged: false },
      { path: 'notes.md', status: 'untracked', indexStatus: '?', worktreeStatus: '?', staged: false },
      { path: 'new-name.ts', oldPath: 'old-name.ts', status: 'renamed', indexStatus: 'R', worktreeStatus: ' ', staged: true }
    ]);
  });

  it('parses log entries with stats, refs, and parent hashes', () => {
    const output = [
      'a1b2c3\u001fAda Lovelace\u001fada@example.com\u001f2026-05-20T09:00:00+08:00\u001fInitial commit\u001fmain, origin/main\u001f111 222\u001e2\u001f1\u001fsrc/extension.ts',
      'a1b2c3\u001e0\u001f3\u001fREADME.md',
      ''
    ].join('\n');

    expect(parseLogEntries(output)).toEqual([
      {
        hash: 'a1b2c3',
        author: 'Ada Lovelace',
        email: 'ada@example.com',
        date: '2026-05-20T09:00:00+08:00',
        message: 'Initial commit',
        refs: ['main', 'origin/main'],
        parents: ['111', '222'],
        files: [
          { path: 'src/extension.ts', status: 'modified', additions: 2, deletions: 1 },
          { path: 'README.md', status: 'modified', additions: 0, deletions: 3 }
        ]
      }
    ]);
  });

  it('parses porcelain blame lines into editor line metadata', () => {
    const blame = [
      'abc123 1 1 2',
      'author Grace Hopper',
      'author-mail <grace@example.com>',
      'author-time 1779248400',
      'summary Add parser',
      '\tfirst line',
      'abc123 2 2',
      '\tsecond line'
    ].join('\n');

    expect(parseBlamePorcelain(blame)).toEqual([
      {
        line: 1,
        commitHash: 'abc123',
        author: 'Grace Hopper',
        email: 'grace@example.com',
        date: '2026-05-20T03:40:00.000Z',
        summary: 'Add parser',
        content: 'first line'
      },
      {
        line: 2,
        commitHash: 'abc123',
        author: 'Grace Hopper',
        email: 'grace@example.com',
        date: '2026-05-20T03:40:00.000Z',
        summary: 'Add parser',
        content: 'second line'
      }
    ]);
  });
});
