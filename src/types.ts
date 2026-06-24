export type GitFileStatus =
  | 'added'
  | 'modified'
  | 'deleted'
  | 'renamed'
  | 'copied'
  | 'untracked'
  | 'conflicted'
  | 'unknown';

export interface GitFileChange {
  path: string;
  oldPath?: string;
  status: GitFileStatus;
  additions?: number;
  deletions?: number;
  indexStatus?: string;
  worktreeStatus?: string;
  staged?: boolean;
}

export interface GitCommit {
  hash: string;
  author: string;
  email: string;
  date: string;
  message: string;
  parents: string[];
  refs: string[];
  files: GitFileChange[];
}

export interface BlameLine {
  line: number;
  commitHash: string;
  author: string;
  email?: string;
  date: string;
  summary: string;
  content: string;
}

export interface GitBranch {
  name: string;
  current: boolean;
  upstream?: string;
}

export interface RemoteProvider {
  name: 'GitHub' | 'GitLab' | 'Gitee';
  host: string;
  owner: string;
  repo: string;
  buildCommitUrl(hash: string): string;
  buildFileUrl(ref: string, path: string, line?: number): string;
  buildBranchUrl(branch: string): string;
  buildPullRequestUrl(id: string): string;
}
