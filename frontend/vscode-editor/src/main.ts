import { readVscodeFrameParams, type VscodeMessage } from './protocol.ts';

function notifyPanel(message: VscodeMessage) {
  window.parent.postMessage(message, window.location.origin);
}

async function start() {
  const params = readVscodeFrameParams(window.location.search);
  const { startWorkbench } = await import('./workbench.ts');

  await startWorkbench(document.getElementById('workbench')!, params, notifyPanel);
}

start().then(
  () => notifyPanel({ type: 'vscode:ready' }),
  (error) => {
    console.error('Failed to start VS Code:', error);
    notifyPanel({ type: 'vscode:failed', message: error instanceof Error ? error.message : String(error) });
  },
);
