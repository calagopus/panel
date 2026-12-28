import { PanelClient } from 'calagopus-extension/api/client.ts';
import * as vscode from 'vscode';

export class Session {
  private readonly origin = self.location.origin;
  private readonly didChangeEmitter = new vscode.EventEmitter<void>();
  private readonly panel = new PanelClient({ origin: this.origin, apiKey: '' }, () => this.onUnauthorized());
  private expiredNotice: Promise<boolean> | null = null;

  readonly onDidChange = this.didChangeEmitter.event;

  async origins(): Promise<string[]> {
    return [this.origin];
  }

  async client(origin?: string): Promise<PanelClient> {
    const client = await this.clientIfSignedIn(origin);
    if (!client) throw new Error(`Only servers of ${this.origin} can be opened here.`);

    return client;
  }

  async clientIfSignedIn(origin?: string): Promise<PanelClient | null> {
    return !origin || new URL(origin).origin === this.origin ? this.panel : null;
  }

  async promptSignIn(): Promise<PanelClient | null> {
    return this.panel;
  }

  async provisionSignIn(origin: string): Promise<PanelClient | null> {
    return this.clientIfSignedIn(origin);
  }

  async ephemeralClient(origin: string): Promise<PanelClient | null> {
    return this.clientIfSignedIn(origin);
  }

  async updateApiKeyPermissions(): Promise<boolean> {
    return false;
  }

  async signOut(): Promise<void> {}

  /** Resolves to whether the request is worth retrying. */
  private onUnauthorized(): Promise<boolean> {
    this.expiredNotice ??= this.showExpiredNotice().finally(() => (this.expiredNotice = null));

    return this.expiredNotice;
  }

  private async showExpiredNotice(): Promise<boolean> {
    const signIn = 'Sign In';
    const retry = 'Retry';

    let picked = await vscode.window.showErrorMessage('Your panel session has expired.', signIn, retry);
    if (picked === signIn) {
      await vscode.env.openExternal(vscode.Uri.parse(this.origin));
      picked = await vscode.window.showInformationMessage('Retry once you are signed in again.', retry);
    }

    return picked === retry;
  }
}
