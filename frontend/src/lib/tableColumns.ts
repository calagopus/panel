import { getTranslations } from '@/providers/TranslationProvider.tsx';

export const announcementTableColumns = (): string[] => {
  const { t } = getTranslations();
  return [
    t('common.table.columns.id', {}),
    t('common.table.columns.type', {}),
    t('common.table.columns.title', {}),
    t('common.table.columns.enabled', {}),
    t('common.table.columns.created', {}),
  ];
};

export const assetTableColumns = (): string[] => {
  const { t } = getTranslations();
  return [
    '',
    t('common.table.columns.name', {}),
    t('common.table.columns.size', {}),
    t('common.table.columns.created', {}),
    '',
  ];
};

export const backupConfigurationTableColumns = (): string[] => {
  const { t } = getTranslations();
  return [
    t('common.table.columns.id', {}),
    t('common.table.columns.name', {}),
    t('pages.admin.backupConfigurations.table.columns.disk', {}),
    t('common.table.columns.created', {}),
  ];
};

export const systemBackupPolicyTableColumns = (): string[] => {
  const { t } = getTranslations();
  return [
    t('common.table.columns.id', {}),
    t('common.table.columns.name', {}),
    t('pages.admin.systemBackupPolicies.table.columns.cron', {}),
    t('pages.admin.systemBackupPolicies.table.columns.backups', {}),
    t('pages.admin.systemBackupPolicies.table.columns.lastRun', {}),
    t('common.table.columns.created', {}),
  ];
};

export const systemBackupPolicyLocationTableColumns = (): string[] => {
  const { t } = getTranslations();
  return [
    t('common.table.columns.id', {}),
    t('common.table.columns.name', {}),
    t('common.table.columns.added', {}),
    '',
  ];
};

export const systemBackupPolicyDatabaseAgentHostTableColumns = (): string[] => {
  const { t } = getTranslations();
  return [
    t('common.table.columns.id', {}),
    t('common.table.columns.name', {}),
    t('common.table.columns.added', {}),
    '',
  ];
};

export const systemBackupPolicyServerTableColumns = (): string[] => {
  const { t } = getTranslations();
  return [
    t('common.table.columns.id', {}),
    t('common.table.columns.name', {}),
    t('common.table.columns.node', {}),
    t('common.table.columns.added', {}),
    '',
  ];
};

export const systemBackupPolicyRunTableColumns = (): string[] => {
  const { t } = getTranslations();
  return [
    t('pages.admin.systemBackupPolicies.tabs.runs.page.table.columns.started', {}),
    t('pages.admin.systemBackupPolicies.tabs.runs.page.table.columns.trigger', {}),
    t('common.table.columns.status', {}),
    t('pages.admin.systemBackupPolicies.tabs.runs.page.table.columns.progress', {}),
    t('pages.admin.systemBackupPolicies.tabs.runs.page.table.columns.completed', {}),
    '',
  ];
};

export const databaseHostTableColumns = (): string[] => {
  const { t } = getTranslations();
  return [
    '',
    t('common.table.columns.id', {}),
    t('common.table.columns.name', {}),
    t('common.table.columns.type', {}),
    t('common.table.columns.databases', {}),
    t('common.table.columns.created', {}),
  ];
};

export const databaseHostDatabaseTableColumns = (): string[] => {
  const { t } = getTranslations();
  return [
    t('common.table.columns.name', {}),
    t('common.table.columns.server', {}),
    t('common.table.columns.type', {}),
    t('common.table.columns.address', {}),
    t('common.table.columns.username', {}),
    t('common.table.columns.size', {}),
    t('common.table.columns.created', {}),
    '',
  ];
};

export const serverDatabaseTableColumns = (): string[] => {
  const { t } = getTranslations();
  return [
    t('common.table.columns.name', {}),
    t('common.table.columns.host', {}),
    t('common.table.columns.type', {}),
    t('common.table.columns.address', {}),
    t('common.table.columns.username', {}),
    t('common.table.columns.size', {}),
    t('common.table.columns.created', {}),
    '',
  ];
};

export const serverDatabaseInstanceTableColumns = (): string[] => {
  const { t } = getTranslations();
  return [
    t('common.table.columns.name', {}),
    t('common.table.columns.host', {}),
    t('common.table.columns.type', {}),
    t('common.table.columns.address', {}),
    t('common.table.columns.template', {}),
    t('common.table.columns.created', {}),
    '',
  ];
};

export const databaseAgentHostInstanceTableColumns = (): string[] => {
  const { t } = getTranslations();
  return [
    t('common.table.columns.name', {}),
    t('common.table.columns.server', {}),
    t('common.table.columns.type', {}),
    t('common.table.columns.address', {}),
    t('common.table.columns.template', {}),
    t('common.table.columns.created', {}),
    '',
  ];
};

export const databaseAgentTemplateInstanceTableColumns = (): string[] => {
  const { t } = getTranslations();
  return [
    t('common.table.columns.name', {}),
    t('common.table.columns.server', {}),
    t('common.table.columns.type', {}),
    t('common.table.columns.address', {}),
    t('common.table.columns.version', {}),
    t('common.table.columns.created', {}),
  ];
};

export const locationDatabaseHostTableColumns = (): string[] => {
  const { t } = getTranslations();
  return [
    '',
    t('common.table.columns.id', {}),
    t('common.table.columns.name', {}),
    t('common.table.columns.type', {}),
    t('common.table.columns.added', {}),
    '',
  ];
};

export const databaseAgentHostTableColumns = (): string[] => {
  const { t } = getTranslations();
  return [
    '',
    t('common.table.columns.id', {}),
    t('common.table.columns.name', {}),
    t('common.table.columns.databases', {}),
    t('common.table.columns.created', {}),
  ];
};

export const databaseAgentTemplateTableColumns = (): string[] => {
  const { t } = getTranslations();
  return [
    t('common.table.columns.id', {}),
    t('common.table.columns.name', {}),
    t('common.table.columns.type', {}),
    t('common.table.columns.created', {}),
  ];
};

export const locationDatabaseAgentHostTableColumns = (): string[] => {
  const { t } = getTranslations();
  return [
    '',
    t('common.table.columns.id', {}),
    t('common.table.columns.name', {}),
    t('common.table.columns.added', {}),
    '',
  ];
};

export const locationTableColumns = (): string[] => {
  const { t } = getTranslations();
  return [
    t('common.table.columns.id', {}),
    t('common.table.columns.name', {}),
    t('common.table.columns.backupConfiguration', {}),
    t('common.table.columns.nodes', {}),
    t('common.table.columns.servers', {}),
    t('common.table.columns.created', {}),
  ];
};

export const eggRepositoryTableColumns = (): string[] => {
  const { t } = getTranslations();
  return [
    t('common.table.columns.id', {}),
    t('common.table.columns.name', {}),
    t('common.table.columns.description', {}),
    t('pages.admin.eggRepositories.table.columns.gitRepository', {}),
    t('common.table.columns.eggs', {}),
    t('common.table.columns.created', {}),
  ];
};

export const mountTableColumns = (): string[] => {
  const { t } = getTranslations();
  return [
    t('common.table.columns.id', {}),
    t('common.table.columns.name', {}),
    t('common.table.columns.source', {}),
    t('common.table.columns.target', {}),
    t('common.table.columns.created', {}),
  ];
};

export const deviceTableColumns = (): string[] => {
  const { t } = getTranslations();
  return [
    t('common.table.columns.id', {}),
    t('common.table.columns.name', {}),
    t('common.table.columns.source', {}),
    t('common.table.columns.target', {}),
    t('common.table.columns.created', {}),
  ];
};

export const nestTableColumns = (): string[] => {
  const { t } = getTranslations();
  return [
    t('common.table.columns.id', {}),
    t('common.table.columns.name', {}),
    t('common.table.columns.author', {}),
    t('common.table.columns.description', {}),
    t('common.table.columns.eggs', {}),
    t('common.table.columns.servers', {}),
    t('common.table.columns.created', {}),
  ];
};

export const eggTableColumns = (): string[] => {
  const { t } = getTranslations();
  return [
    t('common.table.columns.id', {}),
    t('common.table.columns.name', {}),
    t('common.table.columns.author', {}),
    t('common.table.columns.description', {}),
    t('common.table.columns.servers', {}),
    t('common.table.columns.created', {}),
  ];
};

export const eggConfigurationTableColumns = (): string[] => {
  const { t } = getTranslations();
  return [
    t('common.table.columns.id', {}),
    t('pages.admin.eggConfigurations.table.columns.order', {}),
    t('common.table.columns.name', {}),
    t('pages.admin.eggConfigurations.table.columns.appliesTo', {}),
    t('common.table.columns.created', {}),
  ];
};

export const eggMountTableColumns = (): string[] => {
  const { t } = getTranslations();
  return [
    t('common.table.columns.id', {}),
    t('common.table.columns.name', {}),
    t('common.table.columns.source', {}),
    t('common.table.columns.target', {}),
    t('common.table.columns.added', {}),
    '',
  ];
};

export const eggDeviceTableColumns = (): string[] => {
  const { t } = getTranslations();
  return [
    t('common.table.columns.id', {}),
    t('common.table.columns.name', {}),
    t('common.table.columns.source', {}),
    t('common.table.columns.target', {}),
    t('common.table.columns.added', {}),
    '',
  ];
};

export const nodeTableColumns = (): string[] => {
  const { t } = getTranslations();
  return [
    '',
    t('common.table.columns.id', {}),
    t('common.table.columns.name', {}),
    t('common.table.columns.location', {}),
    t('common.table.columns.servers', {}),
    t('common.table.columns.created', {}),
  ];
};

export const desyncNodeTableColumns = (): string[] => {
  const { t } = getTranslations();
  return [
    '',
    t('common.table.columns.id', {}),
    t('pages.admin.home.tabs.health.page.table.desync', {}),
    t('common.table.columns.name', {}),
    t('common.table.columns.location', {}),
    t('common.table.columns.servers', {}),
    t('common.table.columns.created', {}),
  ];
};

export const nodeMountTableColumns = (): string[] => {
  const { t } = getTranslations();
  return [
    t('common.table.columns.id', {}),
    t('common.table.columns.name', {}),
    t('common.table.columns.source', {}),
    t('common.table.columns.target', {}),
    t('common.table.columns.added', {}),
    '',
  ];
};

export const nodeDeviceTableColumns = (): string[] => {
  const { t } = getTranslations();
  return [
    t('common.table.columns.id', {}),
    t('common.table.columns.name', {}),
    t('common.table.columns.source', {}),
    t('common.table.columns.target', {}),
    t('common.table.columns.added', {}),
    '',
  ];
};

export const nodeDatabaseHostTableColumns = (): string[] => {
  const { t } = getTranslations();
  return [
    '',
    t('common.table.columns.id', {}),
    t('common.table.columns.name', {}),
    t('common.table.columns.type', {}),
    t('common.table.columns.added', {}),
    '',
  ];
};

export const nodeDatabaseAgentHostTableColumns = (): string[] => {
  const { t } = getTranslations();
  return [
    '',
    t('common.table.columns.id', {}),
    t('common.table.columns.name', {}),
    t('common.table.columns.added', {}),
    '',
  ];
};

export const nodeAllocationTableColumns = (): string[] => {
  const { t } = getTranslations();
  return [
    '',
    t('common.table.columns.id', {}),
    t('common.table.columns.server', {}),
    t('common.table.columns.ip', {}),
    t('pages.admin.nodes.tabs.allocations.page.table.columns.ipAlias', {}),
    t('common.form.port', {}),
    t('common.table.columns.created', {}),
  ];
};

export const oauthProviderTableColumns = (): string[] => {
  const { t } = getTranslations();
  return [
    t('common.table.columns.id', {}),
    t('common.table.columns.name', {}),
    t('common.table.columns.enabled', {}),
    t('pages.admin.oAuthProviders.table.columns.loginOnly', {}),
    t('pages.admin.oAuthProviders.table.columns.linkViewable', {}),
    t('pages.admin.oAuthProviders.table.columns.userManageable', {}),
    t('common.table.columns.created', {}),
  ];
};

export const adminApiKeyTableColumns = (): string[] => {
  const { t } = getTranslations();
  return [
    t('common.table.columns.name', {}),
    t('pages.account.apiKeys.table.columns.key', {}),
    t('pages.admin.adminApiKeys.table.columns.permissions', {}),
    t('common.table.columns.status', {}),
    t('pages.admin.adminApiKeys.table.columns.creator', {}),
    t('common.table.columns.lastUsed', {}),
    t('pages.account.apiKeys.table.columns.expires', {}),
    t('common.table.columns.created', {}),
    '',
  ];
};

export const roleTableColumns = (): string[] => {
  const { t } = getTranslations();
  return [
    t('common.table.columns.id', {}),
    t('common.table.columns.name', {}),
    t('pages.admin.roles.table.columns.serverPermissions', {}),
    t('pages.admin.roles.table.columns.adminPermissions', {}),
    t('common.table.columns.users', {}),
    t('common.table.columns.created', {}),
  ];
};

export const serverTableColumns = (): string[] => {
  const { t } = getTranslations();
  return [
    t('common.table.columns.id', {}),
    t('common.table.columns.status', {}),
    t('common.table.columns.name', {}),
    t('common.table.columns.node', {}),
    t('common.table.columns.owner', {}),
    t('common.table.columns.allocation', {}),
    t('common.table.columns.created', {}),
  ];
};

export const serverBackupTableColumns = (): string[] => {
  const { t } = getTranslations();
  return [
    t('common.table.columns.name', {}),
    t('pages.server.backups.table.columns.kind', {}),
    t('common.table.columns.source', {}),
    t('common.table.columns.node', {}),
    t('common.table.columns.checksum', {}),
    t('common.table.columns.size', {}),
    t('common.table.columns.files', {}),
    t('pages.server.backups.table.columns.retention', {}),
    t('common.table.columns.created', {}),
    '',
  ];
};

export const serverMountTableColumns = (): string[] => {
  const { t } = getTranslations();
  return [
    t('common.table.columns.id', {}),
    t('common.table.columns.name', {}),
    t('common.table.columns.source', {}),
    t('common.table.columns.target', {}),
    t('common.table.columns.added', {}),
    '',
  ];
};

export const serverDeviceTableColumns = (): string[] => {
  const { t } = getTranslations();
  return [
    t('common.table.columns.id', {}),
    t('common.table.columns.name', {}),
    t('common.table.columns.source', {}),
    t('common.table.columns.target', {}),
    t('common.table.columns.added', {}),
    '',
  ];
};

export const serverAllocationTableColumns = (): string[] => {
  const { t } = getTranslations();
  return [
    '',
    t('common.table.columns.ip', {}),
    t('pages.admin.servers.tabs.allocations.page.table.columns.ipAlias', {}),
    t('common.form.port', {}),
    t('common.table.columns.notes', {}),
    t('common.table.columns.created', {}),
    '',
  ];
};

export const userTableColumns = (): string[] => {
  const { t } = getTranslations();
  return [
    '',
    t('common.table.columns.id', {}),
    t('common.table.columns.username', {}),
    t('pages.admin.users.table.columns.role', {}),
    t('common.table.columns.created', {}),
  ];
};

export const teamTableColumns = (): string[] => {
  const { t } = getTranslations();
  return [
    t('common.table.columns.id', {}),
    t('common.table.columns.name', {}),
    t('common.table.columns.owner', {}),
    t('common.table.columns.servers', {}),
    t('pages.account.teams.table.columns.members', {}),
    t('common.table.columns.created', {}),
  ];
};

export const dashboardTeamTableColumns = (): string[] => {
  const { t } = getTranslations();
  return [
    t('common.table.columns.name', {}),
    t('common.table.columns.owner', {}),
    t('pages.account.teams.table.columns.role', {}),
    t('common.table.columns.servers', {}),
    t('pages.account.teams.table.columns.members', {}),
    t('common.table.columns.created', {}),
    '',
    '',
  ];
};

export const dashboardSshKeyTableColumns = (): string[] => {
  const { t } = getTranslations();
  return [
    t('common.table.columns.name', {}),
    t('pages.account.sshKeys.table.columns.fingerprint', {}),
    t('common.table.columns.created', {}),
    '',
  ];
};

export const dashboardSecurityKeyTableColumns = (): string[] => {
  const { t } = getTranslations();
  return [
    t('common.table.columns.name', {}),
    t('pages.account.securityKeys.table.columns.credentialId', {}),
    t('common.table.columns.lastUsed', {}),
    t('common.table.columns.created', {}),
    '',
  ];
};

export const dashboardApiKeyTableColumns = (): string[] => {
  const { t } = getTranslations();
  return [
    t('common.table.columns.name', {}),
    t('pages.account.apiKeys.table.columns.key', {}),
    t('pages.account.apiKeys.table.columns.permissions', {}),
    t('common.table.columns.status', {}),
    t('common.table.columns.lastUsed', {}),
    t('pages.account.apiKeys.table.columns.expires', {}),
    t('common.table.columns.created', {}),
    '',
  ];
};

export const dashboardCommandSnippetTableColumns = (): string[] => {
  const { t } = getTranslations();
  return [
    t('common.table.columns.name', {}),
    t('pages.account.commandSnippets.table.columns.appliesTo', {}),
    t('common.table.columns.created', {}),
    '',
  ];
};

export const dashboardOAuthLinkTableColumns = (): string[] => {
  const { t } = getTranslations();
  return [
    t('pages.account.oauthLinks.table.columns.providerName', {}),
    t('common.form.identifier', {}),
    t('common.table.columns.lastUsed', {}),
    t('common.table.columns.created', {}),
    '',
  ];
};

export const dashboardSessionTableColumns = (): string[] => {
  const { t } = getTranslations();
  return [
    t('common.table.columns.ip', {}),
    t('pages.account.sessions.table.columns.thisDevice', {}),
    t('pages.account.sessions.table.columns.userAgent', {}),
    t('common.table.columns.lastUsed', {}),
    '',
  ];
};

export const dashboardTeamMemberTableColumns = (): string[] => {
  const { t } = getTranslations();
  return [
    '',
    t('common.table.columns.username', {}),
    t('pages.account.teams.table.columns.preset', {}),
    t('pages.account.teams.table.columns.management', {}),
    t('pages.server.subusers.table.columns.twoFactorEnabled', {}),
    t('pages.account.teams.table.columns.joined', {}),
    '',
  ];
};

export const dashboardTeamPresetTableColumns = (): string[] => {
  const { t } = getTranslations();
  return [
    t('common.table.columns.name', {}),
    t('pages.account.teams.table.columns.weight', {}),
    t('pages.server.subusers.table.columns.permissions', {}),
    t('pages.server.subusers.table.columns.ignoredFiles', {}),
    '',
  ];
};

export const dashboardTeamServerTableColumns = (): string[] => {
  const { t } = getTranslations();
  return [
    t('common.table.columns.name', {}),
    t('common.table.columns.egg', {}),
    t('common.table.columns.location', {}),
    '',
  ];
};

export const eggRepositoryEggTableColumns = (): string[] => {
  const { t } = getTranslations();
  return [
    '',
    t('pages.admin.eggRepositories.tabs.eggs.page.table.columns.path', {}),
    t('common.table.columns.name', {}),
    t('common.table.columns.author', {}),
    t('common.table.columns.description', {}),
    t('common.table.columns.updated', {}),
    '',
  ];
};

export const adminOAuthProviderUsersTableColumns = (): string[] => {
  const { t } = getTranslations();
  return [
    t('common.table.columns.id', {}),
    t('pages.admin.oAuthProviders.tabs.users.page.table.columns.user', {}),
    t('common.form.identifier', {}),
    t('common.table.columns.lastUsed', {}),
    t('common.table.columns.created', {}),
  ];
};

export const adminOAuthProviderMappingsTableColumns = (): string[] => {
  const { t } = getTranslations();
  return [
    t('common.table.columns.id', {}),
    t('common.table.columns.name', {}),
    t('common.table.columns.type', {}),
    t('common.table.columns.target', {}),
    t('pages.admin.oAuthProviders.tabs.mappings.page.table.columns.matcher', {}),
    t('common.table.columns.created', {}),
    '',
  ];
};

export const adminUserOAuthLinkTableColumns = (): string[] => {
  const { t } = getTranslations();
  return [
    t('common.table.columns.id', {}),
    t('pages.admin.users.tabs.oauthLinks.page.modal.add.form.oauthProvider', {}),
    t('common.form.identifier', {}),
    t('common.table.columns.lastUsed', {}),
    t('common.table.columns.created', {}),
    '',
  ];
};

export const adminUserTeamTableColumns = (): string[] => {
  const { t } = getTranslations();
  return [
    t('common.table.columns.id', {}),
    t('common.table.columns.name', {}),
    t('common.table.columns.owner', {}),
    t('pages.account.teams.table.columns.role', {}),
    t('common.table.columns.servers', {}),
    t('pages.account.teams.table.columns.members', {}),
    t('common.table.columns.created', {}),
  ];
};

export const activityColumns = ({ avatar = true }: { avatar?: boolean } = {}): string[] => {
  const { t } = getTranslations();
  return [
    ...(avatar ? [''] : []),
    t('common.table.columns.actor', {}),
    t('common.table.columns.event', {}),
    t('common.table.columns.ip', {}),
    t('common.table.columns.when', {}),
    '',
  ];
};
