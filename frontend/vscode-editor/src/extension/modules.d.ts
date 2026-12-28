declare module 'calagopus-extension/api/client.ts' {
  export class PanelClient {
    constructor(credentials: { origin: string; apiKey: string }, reauth?: () => Promise<boolean>);
  }
}

declare module 'calagopus-extension/extension.ts' {
  export function activate(context: unknown): void;
  export function deactivate(): void;
}
