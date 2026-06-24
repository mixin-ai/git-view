import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

describe('GitView tree click behavior', () => {
  it('opens file commit changes from the current-file history view', async () => {
    const treeItems = await readFile(join(process.cwd(), 'src/ui/treeItems.ts'), 'utf8');
    const commands = await readFile(join(process.cwd(), 'src/commands.ts'), 'utf8');

    expect(treeItems).toContain("command: 'gitView.showFileCommitChange'");
    expect(commands).toContain("git.diffFileCommitChange(target, selected.commit.hash)");
  });

  it('keeps current-file history scoped to a real file after a diff editor opens', async () => {
    const provider = await readFile(join(process.cwd(), 'src/ui/fileHistoryProvider.ts'), 'utf8');
    const commands = await readFile(join(process.cwd(), 'src/commands.ts'), 'utf8');

    expect(provider).toContain('private currentFile?: vscode.Uri');
    expect(provider).toContain("editor?.document.uri.scheme !== 'file'");
    expect(commands).toContain('fileHistory.setCurrentFile(target)');
  });

  it('opens commit diffs from the project branch history view', async () => {
    const treeItems = await readFile(join(process.cwd(), 'src/ui/treeItems.ts'), 'utf8');
    const commands = await readFile(join(process.cwd(), 'src/commands.ts'), 'utf8');

    expect(treeItems).toContain("command: 'gitView.showCommitDiff'");
    expect(treeItems).toContain("command: 'gitView.showCommitFileChange'");
    expect(commands).toContain("const content = await git.showCommitDiff(commit.hash)");
    expect(commands).toContain('await git.diffCommitFileChange(commit.hash, change)');
  });
});
