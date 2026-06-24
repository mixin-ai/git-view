import * as vscode from 'vscode';
import { GitService } from '../git/gitService';

export class AnnotateController implements vscode.Disposable {
  private enabled = false;
  private readonly decorationType = vscode.window.createTextEditorDecorationType({
    after: {
      margin: '0 0 0 2rem',
      color: new vscode.ThemeColor('descriptionForeground'),
      fontStyle: 'italic'
    },
    rangeBehavior: vscode.DecorationRangeBehavior.ClosedClosed
  });
  private readonly disposables: vscode.Disposable[] = [];

  constructor(private readonly git: GitService) {
    this.disposables.push(
      vscode.window.onDidChangeActiveTextEditor(() => this.refresh()),
      vscode.workspace.onDidSaveTextDocument(() => this.refresh())
    );
  }

  async toggle(): Promise<void> {
    this.enabled = !this.enabled;
    await this.refresh();
    vscode.window.setStatusBarMessage(`GitView Annotate ${this.enabled ? 'enabled' : 'disabled'}`, 1800);
  }

  async refresh(): Promise<void> {
    const editor = vscode.window.activeTextEditor;
    if (!editor) {
      return;
    }

    if (!this.enabled || editor.document.uri.scheme !== 'file') {
      editor.setDecorations(this.decorationType, []);
      return;
    }

    try {
      const blame = await this.git.blame(editor.document.uri);
      const decorations = blame.map((line) => {
        const range = editor.document.lineAt(Math.max(line.line - 1, 0)).range;
        const shortHash = line.commitHash.slice(0, 8);
        const date = line.date.slice(0, 10);
        return {
          range,
          hoverMessage: new vscode.MarkdownString([
            `**${line.summary}**`,
            '',
            `Commit: \`${line.commitHash}\``,
            `Author: ${line.author}${line.email ? ` <${line.email}>` : ''}`,
            `Date: ${line.date}`
          ].join('\n')),
          renderOptions: {
            after: {
              contentText: `${line.author}, ${date}  ${shortHash}  ${line.summary}`
            }
          }
        };
      });
      editor.setDecorations(this.decorationType, decorations);
    } catch (error) {
      editor.setDecorations(this.decorationType, []);
      vscode.window.showWarningMessage(error instanceof Error ? error.message : String(error));
    }
  }

  dispose(): void {
    this.decorationType.dispose();
    this.disposables.forEach((item) => item.dispose());
  }
}
