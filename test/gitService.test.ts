import { describe, expect, it } from 'vitest';
import { buildLogArgs } from '../src/git/logArgs';

describe('GitService log command', () => {
  it('does not limit history unless a limit is explicitly requested', () => {
    expect(buildLogArgs({})).not.toContain('--max-count=80');
  });

  it('keeps explicit limits for callers that request them', () => {
    expect(buildLogArgs({ limit: 25 })).toContain('--max-count=25');
  });

  it('does not request a name-status format that overrides numstat output', () => {
    const args = buildLogArgs({});

    expect(args).toContain('--numstat');
    expect(args).not.toContain('--name-status');
  });

  it('follows renames only for file history logs', () => {
    expect(buildLogArgs({})).not.toContain('--follow');
    expect(buildLogArgs({ relativeFile: 'src/extension.ts' })).toContain('--follow');
  });

  it('accepts an explicit branch or revision before the file separator', () => {
    const args = buildLogArgs({ ref: 'feature/history', relativeFile: 'src/extension.ts' });

    expect(args).toContain('feature/history');
    expect(args.indexOf('feature/history')).toBeLessThan(args.indexOf('--'));
  });
});
