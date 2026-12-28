import { join } from 'pathe';
import { createSearchParams } from 'react-router';
import { virtualRootOf } from '@/lib/files/virtualRoot.ts';

export type EditorEngine = 'monaco' | 'pierre' | 'vscode';

export function inPageEditorEngine(engine: EditorEngine): 'monaco' | 'pierre' {
  return engine === 'pierre' ? 'pierre' : 'monaco';
}

export function canOpenInVscode(directory: string, compressed: boolean): boolean {
  return !compressed && virtualRootOf(directory) === null;
}

export function vscodeEditorUrl(serverId: string, directory: string, file?: string): string {
  return `/server/${serverId}/files/vscode?${createSearchParams({ directory: join('/', directory), ...(file ? { file } : {}) })}`;
}
