import { SimpleTerminalBackend } from '@codingame/monaco-vscode-terminal-service-override';

export class ConsoleOnlyTerminalBackend extends SimpleTerminalBackend {
  getDefaultSystemShell = async (): Promise<string> => '';

  getTerminalLayoutInfo = async (): Promise<undefined> => {
    await this.whenReady;
  };

  createProcess = async (): Promise<never> => {
    throw new Error('Only the server console can be opened here.');
  };
}
