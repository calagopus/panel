import getAccessibilityServiceOverride from '@codingame/monaco-vscode-accessibility-service-override';
import {
  getService,
  ICommandService,
  type IEditorOverrideServices,
  initialize,
  type IWorkbenchConstructionOptions,
} from '@codingame/monaco-vscode-api';
import { registerAssets } from '@codingame/monaco-vscode-api/assets';
import { ExtensionHostKind, registerExtension } from '@codingame/monaco-vscode-api/extensions';
import { URI } from '@codingame/monaco-vscode-api/vscode/vs/base/common/uri';
import { IFileService } from '@codingame/monaco-vscode-api/vscode/vs/platform/files/common/files.service';
import { SyncDescriptor } from '@codingame/monaco-vscode-api/vscode/vs/platform/instantiation/common/descriptors';
import { ITerminalProfileService } from '@codingame/monaco-vscode-api/vscode/vs/workbench/contrib/terminal/common/terminal.service';
import { ISearchService } from '@codingame/monaco-vscode-api/vscode/vs/workbench/services/search/common/search.service';
import { StatusbarAlignment } from '@codingame/monaco-vscode-api/vscode/vs/workbench/services/statusbar/browser/statusbar';
import { IStatusbarService } from '@codingame/monaco-vscode-api/vscode/vs/workbench/services/statusbar/browser/statusbar.service';
import { IWorkingCopyService } from '@codingame/monaco-vscode-api/vscode/vs/workbench/services/workingCopy/common/workingCopyService.service';
import getConfigurationServiceOverride from '@codingame/monaco-vscode-configuration-service-override';
import getDialogsServiceOverride from '@codingame/monaco-vscode-dialogs-service-override';
import getEmmetServiceOverride from '@codingame/monaco-vscode-emmet-service-override';
import getEnvironmentServiceOverride from '@codingame/monaco-vscode-environment-service-override';
import getExplorerServiceOverride from '@codingame/monaco-vscode-explorer-service-override';
import getExtensionServiceOverride from '@codingame/monaco-vscode-extensions-service-override';
import { createIndexedDBProviders, initFile } from '@codingame/monaco-vscode-files-service-override';
import getKeybindingsServiceOverride from '@codingame/monaco-vscode-keybindings-service-override';
import getLanguagesServiceOverride from '@codingame/monaco-vscode-languages-service-override';
import getLifecycleServiceOverride from '@codingame/monaco-vscode-lifecycle-service-override';
import getLogServiceOverride from '@codingame/monaco-vscode-log-service-override';
import getMarkersServiceOverride from '@codingame/monaco-vscode-markers-service-override';
import getModelServiceOverride from '@codingame/monaco-vscode-model-service-override';
import getMultiDiffEditorServiceOverride from '@codingame/monaco-vscode-multi-diff-editor-service-override';
import getNotificationServiceOverride from '@codingame/monaco-vscode-notifications-service-override';
import getOutlineServiceOverride from '@codingame/monaco-vscode-outline-service-override';
import getOutputServiceOverride from '@codingame/monaco-vscode-output-service-override';
import getPreferencesServiceOverride from '@codingame/monaco-vscode-preferences-service-override';
import getQuickAccessServiceOverride from '@codingame/monaco-vscode-quickaccess-service-override';
import getSearchServiceOverride from '@codingame/monaco-vscode-search-service-override';
import { SearchService } from '@codingame/monaco-vscode-search-service-override/vscode/vs/workbench/services/search/common/searchService';
import getSecretStorageServiceOverride from '@codingame/monaco-vscode-secret-storage-service-override';
import getSnippetsServiceOverride from '@codingame/monaco-vscode-snippets-service-override';
import getStorageServiceOverride from '@codingame/monaco-vscode-storage-service-override';
import getTerminalServiceOverride from '@codingame/monaco-vscode-terminal-service-override';
import getTextmateServiceOverride from '@codingame/monaco-vscode-textmate-service-override';
import getThemeServiceOverride from '@codingame/monaco-vscode-theme-service-override';
import getUserDataProfileServiceOverride from '@codingame/monaco-vscode-user-data-profile-service-override';
import getWorkbenchServiceOverride from '@codingame/monaco-vscode-workbench-service-override';
import getWorkingCopyServiceOverride from '@codingame/monaco-vscode-working-copy-service-override';
import getWorkspaceTrustServiceOverride from '@codingame/monaco-vscode-workspace-trust-service-override';
import { extensionUrl, hostIframeUrl, iconUrl, manifest } from 'virtual:calagopus-vscode-extension';
import type { VscodeFrameParams, VscodeMessage } from './protocol.ts';
import { ConsoleOnlyTerminalBackend } from './terminalBackend.ts';
import './builtinExtensions.ts';
import './workers.ts';

const CLOSE_COMMAND = 'calagopus.panel.close';
const CONSOLE_PROFILE = 'Calagopus Console';

const terminalBackend = new ConsoleOnlyTerminalBackend();

function serverFolderUri(server: string): URI {
  const origin = Array.from(new TextEncoder().encode(window.location.origin), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');

  return URI.from({ scheme: 'calagopus', authority: `${origin}.${server.toLowerCase()}`, path: '/' });
}

function services(): IEditorOverrideServices {
  return {
    ...getLogServiceOverride(),
    ...getExtensionServiceOverride({ enableWorkerExtensionHost: true }),
    ...getModelServiceOverride(),
    ...getNotificationServiceOverride(),
    ...getDialogsServiceOverride(),
    ...getConfigurationServiceOverride(),
    ...getKeybindingsServiceOverride(),
    ...getTextmateServiceOverride(),
    ...getThemeServiceOverride(),
    ...getLanguagesServiceOverride(),
    ...getPreferencesServiceOverride(),
    ...getOutlineServiceOverride(),
    ...getOutputServiceOverride(),
    ...getTerminalServiceOverride(terminalBackend),
    ...getSearchServiceOverride(),
    [ISearchService.toString()]: new SyncDescriptor(SearchService, [], true),
    ...getMarkersServiceOverride(),
    ...getAccessibilityServiceOverride(),
    ...getStorageServiceOverride(),
    ...getLifecycleServiceOverride(),
    ...getEnvironmentServiceOverride(),
    ...getWorkspaceTrustServiceOverride(),
    ...getWorkingCopyServiceOverride(),
    ...getUserDataProfileServiceOverride(),
    ...getSecretStorageServiceOverride(),
    ...getSnippetsServiceOverride(),
    ...getEmmetServiceOverride(),
    ...getMultiDiffEditorServiceOverride(),
    ...getExplorerServiceOverride(),
    ...getWorkbenchServiceOverride(),
    ...getQuickAccessServiceOverride({
      isKeybindingConfigurationVisible: () => true,
      shouldUseGlobalPicker: () => true,
    }),
  };
}

export async function startWorkbench(
  container: HTMLElement,
  { server, name, file, colorScheme, backLabel }: VscodeFrameParams,
  notifyPanel: (message: VscodeMessage) => void,
): Promise<void> {
  const folderUri = serverFolderUri(server);

  registerAssets({
    'vs/workbench/services/extensions/worker/webWorkerExtensionHostIframe.html': () =>
      new URL(hostIframeUrl, window.location.origin).href,
  });

  await createIndexedDBProviders();

  const workspaceUri = URI.from({ scheme: 'tmp', path: `/${server}.code-workspace` });
  await initFile(workspaceUri, JSON.stringify({ folders: [{ uri: folderUri.toString(), name }] }));

  const extension = registerExtension(manifest, ExtensionHostKind.LocalWebWorker, { system: true });
  extension.registerFileUrl('./extension.js', new URL(extensionUrl, window.location.origin).href);
  extension.registerFileUrl('./icon.png', new URL(iconUrl, window.location.origin).href);

  const options: IWorkbenchConstructionOptions = {
    enableWorkspaceTrust: false,
    workspaceProvider: {
      trusted: true,
      workspace: { workspaceUri },
      open: async () => false,
    },
    commands: [{ id: CLOSE_COMMAND, label: backLabel, handler: () => notifyPanel({ type: 'vscode:close' }) }],
    configurationDefaults: {
      'workbench.colorTheme': colorScheme === 'light' ? 'Default Light Modern' : 'Default Dark Modern',
      'workbench.iconTheme': 'vs-seti',
      'workbench.startupEditor': 'none',
      'window.confirmBeforeClose': 'never',
      'window.title': `\${dirty}\${activeEditorShort}\${separator}${name}`,
      'files.autoSave': 'off',
      'chat.disableAIFeatures': true,
      'telemetry.telemetryLevel': 'off',
      'terminal.integrated.defaultProfile.linux': CONSOLE_PROFILE,
      'terminal.integrated.defaultProfile.osx': CONSOLE_PROFILE,
      'terminal.integrated.defaultProfile.windows': CONSOLE_PROFILE,
    },
    productConfiguration: {
      nameShort: 'VS Code',
      nameLong: 'VS Code for Calagopus',
    },
  };

  await initialize(services(), container, options, { userHome: URI.file('/') });

  const profiles = await getService(ITerminalProfileService);
  const readyWithConsole = () => {
    if (profiles.contributedProfiles.some((profile) => profile.title === CONSOLE_PROFILE)) {
      terminalBackend.setReady();
    }
  };
  profiles.onDidChangeAvailableProfiles(readyWithConsole);
  readyWithConsole();

  const statusbar = await getService(IStatusbarService);
  statusbar.addEntry(
    {
      name: backLabel,
      text: `$(arrow-left) ${backLabel}`,
      ariaLabel: backLabel,
      command: CLOSE_COMMAND,
      kind: 'prominent',
    },
    CLOSE_COMMAND,
    StatusbarAlignment.LEFT,
    Number.MAX_SAFE_INTEGER,
  );

  const workingCopies = await getService(IWorkingCopyService);
  const reportDirty = () => notifyPanel({ type: 'vscode:dirty', dirty: workingCopies.hasDirty });
  workingCopies.onDidChangeDirty(reportDirty);
  reportDirty();

  if (file) {
    const files = await getService(IFileService);
    await files.activateProvider(folderUri.scheme);

    const commands = await getService(ICommandService);
    void commands
      .executeCommand('vscode.open', folderUri.with({ path: file.startsWith('/') ? file : `/${file}` }))
      .catch((error) => console.error(`Failed to open ${file}:`, error));
  }
}
