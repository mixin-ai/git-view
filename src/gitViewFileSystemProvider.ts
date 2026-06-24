import * as vscode from 'vscode';
import { GitService } from './git/gitService';

export class GitViewFileSystemProvider implements vscode.FileSystemProvider {
  private readonly emitter = new vscode.EventEmitter<vscode.FileChangeEvent[]>();
  readonly onDidChangeFile = this.emitter.event;

  constructor(private readonly git: GitService) {}

  watch(): vscode.Disposable {
    return new vscode.Disposable(() => undefined);
  }

  stat(): vscode.FileStat {
    return {
      type: vscode.FileType.File,
      ctime: Date.now(),
      mtime: Date.now(),
      size: 0
    };
  }

  readDirectory(): [string, vscode.FileType][] {
    return [];
  }

  createDirectory(): void {
    throw vscode.FileSystemError.NoPermissions('GitView revisions are read-only.');
  }

  async readFile(uri: vscode.Uri): Promise<Uint8Array> {
    const query = JSON.parse(decodeURIComponent(uri.query)) as { root: string; revision: string };
    const relativePath = uri.path.replace(/^\//, '');
    try {
      const content = await this.git.showFileAtRevisionFromRoot(query.root, relativePath, query.revision);
      return Buffer.from(content, 'utf8');
    } catch {
      return Buffer.from('', 'utf8');
    }
  }

  writeFile(): void {
    throw vscode.FileSystemError.NoPermissions('GitView revisions are read-only.');
  }

  delete(): void {
    throw vscode.FileSystemError.NoPermissions('GitView revisions are read-only.');
  }

  rename(): void {
    throw vscode.FileSystemError.NoPermissions('GitView revisions are read-only.');
  }
}
