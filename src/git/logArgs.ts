const FIELD_SEPARATOR = '%x1f';
const RECORD_SEPARATOR = '%x1e';

export interface BuildLogArgsOptions {
  limit?: number;
  ref?: string;
  relativeFile?: string;
}

export function buildLogArgs(options: BuildLogArgsOptions): string[] {
  const pretty = `%H${FIELD_SEPARATOR}%an${FIELD_SEPARATOR}%ae${FIELD_SEPARATOR}%aI${FIELD_SEPARATOR}%s${FIELD_SEPARATOR}%D${FIELD_SEPARATOR}%P${RECORD_SEPARATOR}`;
  const args = [
    'log',
    `--pretty=format:${pretty}%n`,
    '--numstat',
    '--find-renames',
    '--find-copies'
  ];

  if (options.limit !== undefined) {
    args.push(`--max-count=${options.limit}`);
  }

  if (options.ref) {
    args.push(options.ref);
  }

  if (options.relativeFile) {
    args.push('--follow');
    args.push('--', options.relativeFile);
  }

  return args;
}
