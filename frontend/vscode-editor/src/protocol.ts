export type VscodeMessage =
  | { type: 'vscode:ready' }
  | { type: 'vscode:failed'; message: string }
  | { type: 'vscode:dirty'; dirty: boolean }
  | { type: 'vscode:close' };

export interface VscodeFrameParams {
  server: string;
  name: string;
  file?: string;
  colorScheme: 'light' | 'dark';
  backLabel: string;
}

export function vscodeFrameUrl({ file, ...params }: VscodeFrameParams): string {
  return `/vscode.html?${new URLSearchParams({ ...params, ...(file ? { file } : {}) })}`;
}

export function readVscodeFrameParams(search: string): VscodeFrameParams {
  const params = new URLSearchParams(search);
  const server = params.get('server');
  if (!server) throw new Error('No server was given to open.');

  return {
    server,
    name: params.get('name') ?? server,
    file: params.get('file') ?? undefined,
    colorScheme: params.get('colorScheme') === 'light' ? 'light' : 'dark',
    backLabel: params.get('backLabel') ?? 'Back',
  };
}
