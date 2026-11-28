import * as host from 'editor-host';

export class AutoInsert {
  private readonly subscription: host.Disposable;
  constructor(
    private readonly client: { send(kind: string, at: number): Promise<void> },
    private readonly triggerCharacters: ReadonlySet<string>,
  ) {
    this.subscription = host.workspace.onDidChangeTextDocument(this.onDidChangeTextDocument, this);
  }
  private async onDidChangeTextDocument({ document, contentChanges, reason }: host.TextDocumentChangeEvent) {
    if (
      contentChanges.length === 0
      || reason === host.TextDocumentChangeReason.Undo
      || reason === host.TextDocumentChangeReason.Redo
    ) {
      return;
    }
    const activeEditor = host.window.activeTextEditor;
    if (activeEditor?.document !== document) {
      return;
    }
    const lastChange = contentChanges[contentChanges.length - 1];
    const lastCharacter = lastChange.text.charAt(lastChange.text.length - 1);
    if (lastChange.rangeLength > 0 || !this.triggerCharacters.has(lastCharacter)) {
      return;
    }
    await this.client.send(lastCharacter, lastChange.rangeLength);
  }
}
