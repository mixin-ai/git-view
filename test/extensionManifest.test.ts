import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

describe('extension manifest', () => {
  it('contributes the primary GitView commands and views', async () => {
    const manifest = JSON.parse(await readFile(join(process.cwd(), 'package.json'), 'utf8')) as {
      contributes: {
        commands: Array<{ command: string }>;
        views: Record<string, Array<{ id: string }>>;
      };
    };

    expect(manifest.contributes.commands.map((item) => item.command)).toEqual([
      'gitView.toggleAnnotate',
      'gitView.showFileHistory',
      'gitView.showFileCommitChange',
      'gitView.compareFileWithCommit',
      'gitView.showCommitDiff',
      'gitView.showCommitContent',
      'gitView.showCommitFileChange',
      'gitView.refreshFileHistory',
      'gitView.refreshCurrentBranchHistory',
      'gitView.selectBranchHistoryBranch',
      'gitView.showCommitDetails',
      'gitView.compareWithRevision',
      'gitView.openOnRemote'
    ]);
    expect(manifest.contributes.views.gitView.map((item) => item.id)).toEqual([
      'gitView.fileHistory',
      'gitView.currentBranchHistory',
      'gitView.commitDetails'
    ]);
  });
});
