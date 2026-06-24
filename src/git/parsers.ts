import { BlameLine, GitBranch, GitCommit, GitFileChange, GitFileStatus } from '../types';

const FIELD_SEPARATOR = '\u001f';
const RECORD_SEPARATOR = '\u001e';

const statusMap: Record<string, GitFileStatus> = {
  A: 'added',
  M: 'modified',
  D: 'deleted',
  R: 'renamed',
  C: 'copied',
  '?': 'untracked',
  U: 'conflicted'
};

export function parseStatusPorcelain(output: string): GitFileChange[] {
  return output
    .split(/\r?\n/)
    .filter(Boolean)
    .map((line) => {
      const indexStatus = line[0] ?? ' ';
      const worktreeStatus = line[1] ?? ' ';
      const rawPath = line.slice(3);
      const renamedParts = rawPath.split(' -> ');
      const statusCode = indexStatus !== ' ' ? indexStatus : worktreeStatus;
      const oldPath = renamedParts.length === 2 ? renamedParts[0] : undefined;
      const path = renamedParts.length === 2 ? renamedParts[1] : rawPath;

      return {
        path,
        ...(oldPath ? { oldPath } : {}),
        status: statusMap[statusCode] ?? 'unknown',
        indexStatus,
        worktreeStatus,
        staged: indexStatus !== ' ' && indexStatus !== '?'
      };
    });
}

export function parseLogEntries(output: string): GitCommit[] {
  const commits = new Map<string, GitCommit>();

  for (const line of output.split(/\r?\n/).filter(Boolean)) {
    const [metaRaw, fileRaw] = line.split(RECORD_SEPARATOR);
    const meta = metaRaw.split(FIELD_SEPARATOR);

    if (!commits.has(meta[0])) {
      commits.set(meta[0], {
        hash: meta[0],
        author: meta[1] ?? '',
        email: meta[2] ?? '',
        date: meta[3] ?? '',
        message: meta[4] ?? '',
        refs: splitList(meta[5]),
        parents: splitList(meta[6], ' '),
        files: []
      });
    }

    if (fileRaw) {
      const [additionsRaw, deletionsRaw, path, oldPath, statusRaw] = fileRaw.split(FIELD_SEPARATOR);
      const status = statusMap[statusRaw || 'M'] ?? 'modified';
      commits.get(meta[0])?.files.push({
        path,
        ...(oldPath ? { oldPath } : {}),
        status,
        additions: additionsRaw === '-' ? 0 : Number(additionsRaw || 0),
        deletions: deletionsRaw === '-' ? 0 : Number(deletionsRaw || 0)
      });
    }
  }

  return [...commits.values()];
}

export function parseBlamePorcelain(output: string): BlameLine[] {
  const commitMeta = new Map<string, Omit<BlameLine, 'line' | 'content'>>();
  const result: BlameLine[] = [];
  let currentHash = '';
  let currentFinalLine = 0;

  for (const line of output.split(/\r?\n/)) {
    const headerMatch = /^([0-9a-f]{4,40}) \d+ (\d+)(?: \d+)?$/.exec(line);
    if (headerMatch) {
      currentHash = headerMatch[1];
      currentFinalLine = Number(headerMatch[2]);
      if (!commitMeta.has(currentHash)) {
        commitMeta.set(currentHash, {
          commitHash: currentHash,
          author: '',
          email: '',
          date: '',
          summary: ''
        });
      }
      continue;
    }

    const meta = commitMeta.get(currentHash);
    if (!meta) {
      continue;
    }

    if (line.startsWith('author ')) {
      meta.author = line.slice('author '.length);
    } else if (line.startsWith('author-mail ')) {
      meta.email = line.slice('author-mail '.length).replace(/^<|>$/g, '');
    } else if (line.startsWith('author-time ')) {
      meta.date = new Date(Number(line.slice('author-time '.length)) * 1000).toISOString();
    } else if (line.startsWith('summary ')) {
      meta.summary = line.slice('summary '.length);
    } else if (line.startsWith('\t')) {
      result.push({
        ...meta,
        line: currentFinalLine,
        content: line.slice(1)
      });
    }
  }

  return result;
}

export function parseBranches(output: string): GitBranch[] {
  return output
    .split(/\r?\n/)
    .filter(Boolean)
    .map((line) => {
      const [currentRaw, name, upstream] = line.split(FIELD_SEPARATOR);
      return {
        name,
        current: currentRaw === '*',
        ...(upstream ? { upstream } : {})
      };
    });
}

function splitList(value: string | undefined, separator = ','): string[] {
  return (value ?? '')
    .split(separator)
    .map((item) => item.trim())
    .filter(Boolean);
}
