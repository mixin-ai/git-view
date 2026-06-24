import { RemoteProvider } from '../types';

type ProviderName = RemoteProvider['name'];

interface ParsedRemote {
  host: string;
  owner: string;
  repo: string;
}

const knownProviders: Record<string, ProviderName> = {
  'github.com': 'GitHub',
  'gitlab.com': 'GitLab',
  'gitee.com': 'Gitee'
};

export function detectRemoteProvider(remoteUrl: string): RemoteProvider | undefined {
  const parsed = parseRemote(remoteUrl);
  if (!parsed) {
    return undefined;
  }

  const name = knownProviders[parsed.host];
  if (!name) {
    return undefined;
  }

  return createProvider(name, parsed);
}

function parseRemote(remoteUrl: string): ParsedRemote | undefined {
  const normalized = remoteUrl.trim().replace(/\.git$/, '');
  const httpsMatch = /^https?:\/\/([^/]+)\/(.+?)\/([^/]+)$/.exec(normalized);
  const sshMatch = /^git@([^:]+):(.+?)\/([^/]+)$/.exec(normalized);

  const match = httpsMatch ?? sshMatch;
  if (!match) {
    return undefined;
  }

  return {
    host: match[1],
    owner: match[2],
    repo: match[3]
  };
}

function createProvider(name: ProviderName, remote: ParsedRemote): RemoteProvider {
  const base = `https://${remote.host}/${remote.owner}/${remote.repo}`;
  const encoded = {
    branch: (branch: string) => encodeURIComponent(branch),
    path: (path: string) => path.split('/').map(encodeURIComponent).join('/')
  };

  if (name === 'GitLab') {
    return {
      name,
      ...remote,
      buildCommitUrl: (hash) => `${base}/-/commit/${hash}`,
      buildFileUrl: (ref, path, line) => `${base}/-/blob/${encoded.branch(ref)}/${encoded.path(path)}${line ? `#L${line}` : ''}`,
      buildBranchUrl: (branch) => `${base}/-/tree/${encoded.branch(branch)}`,
      buildPullRequestUrl: (id) => `${base}/-/merge_requests/${id}`
    };
  }

  if (name === 'Gitee') {
    return {
      name,
      ...remote,
      buildCommitUrl: (hash) => `${base}/commit/${hash}`,
      buildFileUrl: (ref, path, line) => `${base}/blob/${encoded.branch(ref)}/${encoded.path(path)}${line ? `#L${line}` : ''}`,
      buildBranchUrl: (branch) => `${base}/tree/${encoded.branch(branch)}`,
      buildPullRequestUrl: (id) => `${base}/pulls/${id}`
    };
  }

  return {
    name,
    ...remote,
    buildCommitUrl: (hash) => `${base}/commit/${hash}`,
    buildFileUrl: (ref, path, line) => `${base}/blob/${encoded.branch(ref)}/${encoded.path(path)}${line ? `#L${line}` : ''}`,
    buildBranchUrl: (branch) => `${base}/tree/${encoded.branch(branch)}`,
    buildPullRequestUrl: (id) => `${base}/pull/${id}`
  };
}
