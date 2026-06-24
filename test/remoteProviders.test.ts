import { describe, expect, it } from 'vitest';
import { detectRemoteProvider } from '../src/git/remoteProviders';

describe('remote providers', () => {
  it('detects GitHub HTTPS remotes and builds commit/file/branch URLs', () => {
    const provider = detectRemoteProvider('https://github.com/acme/widgets.git');

    expect(provider?.name).toBe('GitHub');
    expect(provider?.buildCommitUrl('abc123')).toBe('https://github.com/acme/widgets/commit/abc123');
    expect(provider?.buildFileUrl('main', 'src/index.ts', 42)).toBe('https://github.com/acme/widgets/blob/main/src/index.ts#L42');
    expect(provider?.buildBranchUrl('feature/a')).toBe('https://github.com/acme/widgets/tree/feature%2Fa');
    expect(provider?.buildPullRequestUrl('17')).toBe('https://github.com/acme/widgets/pull/17');
  });

  it('detects GitLab SSH remotes', () => {
    const provider = detectRemoteProvider('git@gitlab.com:team/backend.git');

    expect(provider?.name).toBe('GitLab');
    expect(provider?.buildCommitUrl('abc123')).toBe('https://gitlab.com/team/backend/-/commit/abc123');
    expect(provider?.buildFileUrl('main', 'src/App.java')).toBe('https://gitlab.com/team/backend/-/blob/main/src/App.java');
    expect(provider?.buildPullRequestUrl('17')).toBe('https://gitlab.com/team/backend/-/merge_requests/17');
  });

  it('detects Gitee remotes', () => {
    const provider = detectRemoteProvider('git@gitee.com:team/project.git');

    expect(provider?.name).toBe('Gitee');
    expect(provider?.buildCommitUrl('abc123')).toBe('https://gitee.com/team/project/commit/abc123');
    expect(provider?.buildFileUrl('dev', 'pom.xml', 8)).toBe('https://gitee.com/team/project/blob/dev/pom.xml#L8');
    expect(provider?.buildPullRequestUrl('17')).toBe('https://gitee.com/team/project/pulls/17');
  });

  it('returns undefined for unsupported remotes', () => {
    expect(detectRemoteProvider('ssh://git@example.com/team/project.git')).toBeUndefined();
  });
});
