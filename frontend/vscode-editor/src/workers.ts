import type { IMonacoEnvironment } from '@codingame/monaco-vscode-api/vscode/vs/base/browser/browser';
import editorWorker from '@codingame/monaco-vscode-api/workers/editor.worker?worker&url';
import extensionHostWorker from '@codingame/monaco-vscode-api/workers/extensionHost.worker?worker&url';
import outputLinkWorker from '@codingame/monaco-vscode-output-service-override/worker?worker&url';
import textMateWorker from '@codingame/monaco-vscode-textmate-service-override/worker?worker&url';

const workerUrls: Record<string, string> = {
  editorWorkerService: editorWorker,
  extensionHostWorkerMain: extensionHostWorker,
  OutputLinkDetectionWorker: outputLinkWorker,
  TextMateWorker: textMateWorker,
};

const environment = {
  getWorkerUrl: (_moduleId, label) => new URL(workerUrls[label], window.location.origin).href,
  getWorkerOptions: () => ({ type: import.meta.env.DEV ? 'module' : 'classic' }),
} satisfies IMonacoEnvironment;

window.MonacoEnvironment = environment;
