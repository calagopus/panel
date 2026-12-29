type QueryKeyPart = string | number | boolean | null | undefined | Record<string, unknown>;

export type QueryKey = readonly QueryKeyPart[];

const admin = {
  users: {
    all: () => ['admin', 'users'] as const,
    detail: (uuid: string) => ['admin', 'users', { uuid }] as const,
    servers: (userUuid: string) => ['admin', 'users', userUuid, 'servers'] as const,
    activity: (userUuid: string) => ['admin', 'users', userUuid, 'activity'] as const,
    oauthLinks: (userUuid: string) => ['admin', 'users', userUuid, 'oauth-links'] as const,
  },

  roles: {
    all: () => ['admin', 'roles'] as const,
    detail: (uuid: string) => ['admin', 'roles', { uuid }] as const,
    users: (roleUuid: string) => ['admin', 'roles', roleUuid, 'users'] as const,
    counts: () => ['admin', 'roles', 'counts'] as const,
  },

  teams: {
    all: () => ['admin', 'teams'] as const,
    detail: (uuid: string) => ['admin', 'teams', { uuid }] as const,
    byUser: (userUuid: string) => ['admin', 'teams', 'user', userUuid] as const,
    activity: (teamUuid: string) => ['admin', 'teams', teamUuid, 'activity'] as const,
    members: (teamUuid: string) => ['admin', 'teams', teamUuid, 'members'] as const,
    presets: (teamUuid: string) => ['admin', 'teams', teamUuid, 'presets'] as const,
    servers: (teamUuid: string) => ['admin', 'teams', teamUuid, 'servers'] as const,
    availableServers: (teamUuid: string) => ['admin', 'teams', teamUuid, 'servers', 'available'] as const,
    counts: () => ['admin', 'teams', 'counts'] as const,
  },

  nodes: {
    all: () => ['admin', 'nodes'] as const,
    detail: (uuid: string) => ['admin', 'nodes', { uuid }] as const,
    token: (uuid: string) => ['admin', 'nodes', uuid, 'token'] as const,
    capacity: (nodeUuid: string) => ['admin', 'nodes', nodeUuid, 'capacity'] as const,
    bandwidth: (nodeUuid: string) => ['admin', 'nodes', nodeUuid, 'bandwidth'] as const,
    capacities: () => ['admin', 'nodes', 'capacities'] as const,
    systemOverview: (nodeUuid: string) => ['admin', 'nodes', nodeUuid, 'system', 'overview'] as const,
    systemStats: (nodeUuid: string) => ['admin', 'nodes', nodeUuid, 'system', 'stats'] as const,
    systemDirect: (nodeUuid: string) => ['admin', 'nodes', nodeUuid, 'system', 'direct'] as const,
    systemIps: (nodeUuid: string) => ['admin', 'nodes', nodeUuid, 'system', 'ips'] as const,
    upgradeStatus: (nodeUuid: string) => ['admin', 'nodes', nodeUuid, 'upgrade'] as const,
    config: (nodeUuid: string) => ['admin', 'nodes', nodeUuid, 'config'] as const,
    mountAllowed: (nodeUuid: string, mountUuid: string) =>
      ['admin', 'nodes', nodeUuid, 'mounts', mountUuid, 'allowed'] as const,
    deviceAllowed: (nodeUuid: string, deviceUuid: string) =>
      ['admin', 'nodes', nodeUuid, 'devices', deviceUuid, 'allowed'] as const,
    logs: (nodeUuid: string) => ['admin', 'nodes', nodeUuid, 'system', 'logs'] as const,
    allocations: (nodeUuid: string) => ['admin', 'nodes', nodeUuid, 'allocations'] as const,
    availableAllocations: (nodeUuid: string) => ['admin', 'nodes', nodeUuid, 'allocations', 'available'] as const,
    allocationIps: (nodeUuid: string) => ['admin', 'nodes', nodeUuid, 'allocations', 'ips'] as const,
    databaseHosts: (nodeUuid: string) => ['admin', 'nodes', nodeUuid, 'database-hosts'] as const,
    databaseAgentHosts: (nodeUuid: string) => ['admin', 'nodes', nodeUuid, 'database-agent-hosts'] as const,
    servers: (nodeUuid: string) => ['admin', 'nodes', nodeUuid, 'servers'] as const,
    transfers: (nodeUuid: string) => ['admin', 'nodes', nodeUuid, 'transfers'] as const,
    tunnel: (nodeUuid: string) => ['admin', 'nodes', nodeUuid, 'tunnel'] as const,
    tunnelMetrics: (nodeUuid: string) => ['admin', 'nodes', nodeUuid, 'tunnel', 'metrics'] as const,
  },

  servers: {
    all: () => ['admin', 'servers'] as const,
    detail: (uuid: string) => ['admin', 'servers', { uuid }] as const,
    activity: (serverUuid: string) => ['admin', 'servers', serverUuid, 'activity'] as const,
    allocations: (serverUuid: string) => ['admin', 'servers', serverUuid, 'allocations'] as const,
    databases: (serverUuid: string) => ['admin', 'servers', serverUuid, 'databases'] as const,
    variables: (serverUuid: string) => ['admin', 'servers', serverUuid, 'variables'] as const,
    crashes: (serverUuid: string) => ['admin', 'servers', serverUuid, 'crashes'] as const,
  },

  extensions: {
    all: () => ['admin', 'extensions'] as const,
    status: () => ['admin', 'extensions', 'status'] as const,
  },

  nests: {
    all: () => ['admin', 'nests'] as const,
    detail: (uuid: string) => ['admin', 'nests', { uuid }] as const,
    eggs: (nestUuid: string) => ['admin', 'nests', nestUuid, 'eggs'] as const,
    counts: () => ['admin', 'nests', 'counts'] as const,
  },

  eggs: {
    all: () => ['admin', 'eggs'] as const,
    list: (nestUuid?: string | null) =>
      nestUuid ? (['admin', 'eggs', 'list', nestUuid] as const) : (['admin', 'eggs', 'list'] as const),
    grouped: () => ['admin', 'eggs', 'grouped'] as const,
    counts: () => ['admin', 'eggs', 'counts'] as const,
    detail: (uuid: string) => ['admin', 'eggs', { uuid }] as const,
    servers: (eggUuid: string) => ['admin', 'eggs', eggUuid, 'servers'] as const,
  },

  ruleValidator: {
    module: () => ['admin', 'rule-validator'] as const,
  },

  locations: {
    all: () => ['admin', 'locations'] as const,
    detail: (uuid: string) => ['admin', 'locations', { uuid }] as const,
    databaseHosts: (locationUuid: string) => ['admin', 'locations', locationUuid, 'database-hosts'] as const,
    databaseAgentHosts: (locationUuid: string) => ['admin', 'locations', locationUuid, 'database-agent-hosts'] as const,
    nodes: (locationUuid: string) => ['admin', 'locations', locationUuid, 'nodes'] as const,
    counts: () => ['admin', 'locations', 'counts'] as const,
  },

  mounts: {
    all: () => ['admin', 'mounts'] as const,
    detail: (uuid: string) => ['admin', 'mounts', { uuid }] as const,
  },
  devices: {
    all: () => ['admin', 'devices'] as const,
    detail: (uuid: string) => ['admin', 'devices', { uuid }] as const,
  },

  mountAssignments: {
    all: () => ['admin', 'mount-assignments'] as const,
    mountsByNode: (nodeUuid: string) => ['admin', 'mount-assignments', 'node', nodeUuid] as const,
    mountsByEgg: (eggUuid: string) => ['admin', 'mount-assignments', 'egg', eggUuid] as const,
    mountsByServer: (serverUuid: string) => ['admin', 'mount-assignments', 'server', serverUuid] as const,
    availableMountsByServer: (serverUuid: string) =>
      ['admin', 'mount-assignments', 'server', serverUuid, 'available'] as const,
    nodesByMount: (mountUuid: string) => ['admin', 'mount-assignments', 'mount', mountUuid, 'nodes'] as const,
    eggsByMount: (mountUuid: string) => ['admin', 'mount-assignments', 'mount', mountUuid, 'eggs'] as const,
    serversByMount: (mountUuid: string) => ['admin', 'mount-assignments', 'mount', mountUuid, 'servers'] as const,
  },
  deviceAssignments: {
    all: () => ['admin', 'device-assignments'] as const,
    devicesByNode: (nodeUuid: string) => ['admin', 'device-assignments', 'node', nodeUuid] as const,
    devicesByEgg: (eggUuid: string) => ['admin', 'device-assignments', 'egg', eggUuid] as const,
    devicesByServer: (serverUuid: string) => ['admin', 'device-assignments', 'server', serverUuid] as const,
    availableDevicesByServer: (serverUuid: string) =>
      ['admin', 'device-assignments', 'server', serverUuid, 'available'] as const,
    nodesByDevice: (deviceUuid: string) => ['admin', 'device-assignments', 'device', deviceUuid, 'nodes'] as const,
    eggsByDevice: (deviceUuid: string) => ['admin', 'device-assignments', 'device', deviceUuid, 'eggs'] as const,
    serversByDevice: (deviceUuid: string) => ['admin', 'device-assignments', 'device', deviceUuid, 'servers'] as const,
  },

  databaseHosts: {
    all: () => ['admin', 'database-hosts'] as const,
    detail: (uuid: string) => ['admin', 'database-hosts', { uuid }] as const,
    counts: () => ['admin', 'database-hosts', 'counts'] as const,
    databases: (hostUuid: string) => ['admin', 'database-hosts', hostUuid, 'databases'] as const,
    databaseSizes: (hostUuid: string) => ['admin', 'database-hosts', hostUuid, 'databases', 'sizes'] as const,
    version: (hostUuid: string) => ['admin', 'database-hosts', hostUuid, 'version'] as const,
  },

  databaseAgentHosts: {
    all: () => ['admin', 'database-agent-hosts'] as const,
    detail: (uuid: string) => ['admin', 'database-agent-hosts', { uuid }] as const,
    token: (uuid: string) => ['admin', 'database-agent-hosts', uuid, 'token'] as const,
    capacity: (uuid: string) => ['admin', 'database-agent-hosts', uuid, 'capacity'] as const,
    capacities: () => ['admin', 'database-agent-hosts', 'capacities'] as const,
    systemOverview: (uuid: string) => ['admin', 'database-agent-hosts', uuid, 'system', 'overview'] as const,
    systemStats: (uuid: string) => ['admin', 'database-agent-hosts', uuid, 'system', 'stats'] as const,
    upgradeStatus: (uuid: string) => ['admin', 'database-agent-hosts', uuid, 'upgrade'] as const,
  },

  databaseAgentTemplates: {
    all: () => ['admin', 'database-agent-templates'] as const,
    detail: (uuid: string) => ['admin', 'database-agent-templates', { uuid }] as const,
  },

  databaseInstances: {
    all: () => ['admin', 'database-instances'] as const,
    byHost: (hostUuid: string) => ['admin', 'database-instances', 'host', hostUuid] as const,
    byTemplate: (templateUuid: string) => ['admin', 'database-instances', 'template', templateUuid] as const,
    byServer: (serverUuid: string) => ['admin', 'database-instances', 'server', serverUuid] as const,
  },

  backups: {
    all: () => ['admin', 'backups'] as const,
    byNode: (nodeUuid: string) => ['admin', 'backups', 'node', nodeUuid] as const,
    byServer: (serverUuid: string) => ['admin', 'backups', 'server', serverUuid] as const,
    byBackupConfiguration: (uuid: string) => ['admin', 'backups', 'backup-configuration', uuid] as const,
    byDatabaseAgentHost: (uuid: string) => ['admin', 'backups', 'database-agent-host', uuid] as const,
    bySystemBackupPolicy: (uuid: string) => ['admin', 'backups', 'system-backup-policy', uuid] as const,
  },

  backupConfigurations: {
    all: () => ['admin', 'backup-configurations'] as const,
    detail: (uuid: string) => ['admin', 'backup-configurations', { uuid }] as const,
    locations: (uuid: string) => ['admin', 'backup-configurations', uuid, 'locations'] as const,
    nodes: (uuid: string) => ['admin', 'backup-configurations', uuid, 'nodes'] as const,
    databaseAgentHosts: (uuid: string) => ['admin', 'backup-configurations', uuid, 'database-agent-hosts'] as const,
    servers: (uuid: string) => ['admin', 'backup-configurations', uuid, 'servers'] as const,
    stats: (uuid: string) => ['admin', 'backup-configurations', uuid, 'stats'] as const,
  },

  systemBackupPolicies: {
    all: () => ['admin', 'system-backup-policies'] as const,
    detail: (uuid: string) => ['admin', 'system-backup-policies', { uuid }] as const,
    nodes: (uuid: string) => ['admin', 'system-backup-policies', uuid, 'nodes'] as const,
    databaseAgentHosts: (uuid: string) => ['admin', 'system-backup-policies', uuid, 'database-agent-hosts'] as const,
    locations: (uuid: string) => ['admin', 'system-backup-policies', uuid, 'locations'] as const,
    servers: (uuid: string) => ['admin', 'system-backup-policies', uuid, 'servers'] as const,
    runs: (uuid: string) => ['admin', 'system-backup-policies', uuid, 'runs'] as const,
    runTargets: (uuid: string, runUuid: string) =>
      ['admin', 'system-backup-policies', uuid, 'runs', runUuid, 'targets'] as const,
    latestRuns: () => ['admin', 'system-backup-policies', 'latest-runs'] as const,
  },

  adminApiKeys: {
    all: () => ['admin', 'admin-api-keys'] as const,
  },

  oAuthProviders: {
    all: () => ['admin', 'oauth-providers'] as const,
    detail: (uuid: string) => ['admin', 'oauth-providers', { uuid }] as const,
    users: (providerUuid: string) => ['admin', 'oauth-providers', providerUuid, 'users'] as const,
    mappings: (providerUuid: string) => ['admin', 'oauth-providers', providerUuid, 'mappings'] as const,
  },

  eggRepositories: {
    all: () => ['admin', 'egg-repositories'] as const,
    detail: (uuid: string) => ['admin', 'egg-repositories', { uuid }] as const,
    eggs: (repoUuid: string) => ['admin', 'egg-repositories', repoUuid, 'eggs'] as const,
    eggsUnscoped: () => ['admin', 'egg-repositories', 'eggs'] as const,
    counts: () => ['admin', 'egg-repositories', 'counts'] as const,
  },

  eggConfigurations: {
    all: () => ['admin', 'egg-configurations'] as const,
    detail: (uuid: string) => ['admin', 'egg-configurations', { uuid }] as const,
  },

  announcements: {
    all: () => ['admin', 'announcements'] as const,
    detail: (uuid: string) => ['admin', 'announcements', { uuid }] as const,
  },

  activity: {
    all: (userUuid: string | null, adminApiKeyUuid: string | null) =>
      ['admin', 'activity', { uuid: userUuid, adminApiKeyUuid }] as const,
  },

  assets: {
    all: () => ['admin', 'assets'] as const,
  },

  system: {
    overview: () => ['admin', 'system', 'overview'] as const,
    debug: () => ['admin', 'system', 'debug'] as const,
  },

  stats: {
    general: () => ['admin', 'stats', 'general'] as const,
    backups: () => ['admin', 'stats', 'backups'] as const,
  },

  updates: {
    nodes: () => ['admin', 'updates', 'nodes'] as const,
    databaseAgentHosts: () => ['admin', 'updates', 'database-agent-hosts'] as const,
    history: () => ['admin', 'updates', 'history'] as const,
  },

  health: {
    nodes: () => ['admin', 'health', 'nodes'] as const,
    general: () => ['admin', 'health', 'general'] as const,
    proxies: () => ['admin', 'health', 'proxies'] as const,
  },

  settings: () => ['admin', 'settings'] as const,

  emailTemplates: {
    all: () => ['admin', 'emailTemplates'] as const,
    detail: (identifier: string) => ['admin', 'emailTemplates', { identifier }] as const,
    preview: (identifier: string, options: Record<string, unknown>) =>
      ['admin', 'emailTemplates', { identifier }, 'preview', options] as const,
    variables: (identifier: string | null) => ['admin', 'emailTemplates', 'variables', { identifier }] as const,
  },
};

const server = (serverUuid: string) => ({
  detail: () => ['server', serverUuid, 'detail'] as const,
  activity: {
    all: (userUuid: string | null) => ['server', serverUuid, 'activity', { uuid: userUuid }] as const,
    byEvent: (userUuid: string | null, event: string) =>
      ['server', serverUuid, 'activity', { uuid: userUuid }, { event }] as const,
  },
  announcements: {
    all: () => ['server', serverUuid, 'announcements'] as const,
  },
  crashes: {
    all: () => ['server', serverUuid, 'crashes'] as const,
    log: (crashId: number) => ['server', serverUuid, 'crashes', crashId, 'log'] as const,
  },
  backups: {
    all: () => ['server', serverUuid, 'backups'] as const,
    detail: (backupUuid: string) => ['server', serverUuid, 'backups', { uuid: backupUuid }] as const,
    groups: {
      all: () => ['server', serverUuid, 'backups', 'groups'] as const,
      detail: (groupUuid: string) => ['server', serverUuid, 'backups', 'groups', { uuid: groupUuid }] as const,
    },
    system: () => ['server', serverUuid, 'backups', 'system'] as const,
    usage: () => ['server', serverUuid, 'backups', 'usage'] as const,
  },
  databases: {
    all: () => ['server', serverUuid, 'databases'] as const,
    hosts: () => ['server', serverUuid, 'databases', 'hosts'] as const,
    detail: (databaseUuid: string) => ['server', serverUuid, 'databases', { uuid: databaseUuid }] as const,
    hostSizes: (hostUuid: string) => ['server', serverUuid, 'databases', 'hosts', hostUuid, 'sizes'] as const,
    schema: (databaseUuid: string) => ['server', serverUuid, 'databases', databaseUuid, 'schema'] as const,
    rows: (databaseUuid: string) => ['server', serverUuid, 'databases', databaseUuid, 'rows'] as const,
    columnTypes: (databaseUuid: string) => ['server', serverUuid, 'databases', databaseUuid, 'column-types'] as const,
    instances: {
      all: () => ['server', serverUuid, 'databases', 'instances'] as const,
      templates: () => ['server', serverUuid, 'databases', 'instances', 'templates'] as const,
      detail: (instanceUuid: string) =>
        ['server', serverUuid, 'databases', 'instances', { uuid: instanceUuid }] as const,
      databases: (instanceUuid: string) =>
        ['server', serverUuid, 'databases', 'instances', instanceUuid, 'databases'] as const,
      databaseSize: (instanceUuid: string, databaseUuid: string) =>
        ['server', serverUuid, 'databases', 'instances', instanceUuid, 'databases', databaseUuid, 'size'] as const,
      databaseSchema: (instanceUuid: string, databaseUuid: string) =>
        ['server', serverUuid, 'databases', 'instances', instanceUuid, 'databases', databaseUuid, 'schema'] as const,
      databaseRows: (instanceUuid: string, databaseUuid: string) =>
        ['server', serverUuid, 'databases', 'instances', instanceUuid, 'databases', databaseUuid, 'rows'] as const,
      databaseColumnTypes: (instanceUuid: string, databaseUuid: string) =>
        [
          'server',
          serverUuid,
          'databases',
          'instances',
          instanceUuid,
          'databases',
          databaseUuid,
          'column-types',
        ] as const,
      users: (instanceUuid: string) => ['server', serverUuid, 'databases', 'instances', instanceUuid, 'users'] as const,
      databaseUsers: (instanceUuid: string, databaseUuid: string) =>
        ['server', serverUuid, 'databases', 'instances', instanceUuid, 'users', databaseUuid] as const,
      resources: (instanceUuid: string) =>
        ['server', serverUuid, 'databases', 'instances', instanceUuid, 'resources'] as const,
    },
  },
  files: {
    all: () => ['server', serverUuid, 'files'] as const,
    directory: (browsingDirectory: string, sortMode: string) =>
      ['server', serverUuid, 'files', { browsingDirectory, sortMode }] as const,
    fileLines: (path: string, startLine: number, endLine: number, modified: string, size: number) =>
      ['server', serverUuid, 'files', 'lines', path, { startLine, endLine, modified, size }] as const,
    fileRevisions: (path: string) => ['server', serverUuid, 'files', 'revisions', path] as const,
    ignoreMatches: (patterns: string[]) => ['server', serverUuid, 'files', 'ignore-matches', patterns] as const,
    pathSuggestions: (directory: string) => ['server', serverUuid, 'files', 'path-suggestions', directory] as const,
    pathStat: (directory: string, names: string[]) =>
      ['server', serverUuid, 'files', 'path-stat', directory, names] as const,
    trash: () => ['server', serverUuid, 'files', 'trash'] as const,
    trashEntry: (uuid: string) => ['server', serverUuid, 'files', 'trash', { uuid }] as const,
  },
  firewall: {
    all: () => ['server', serverUuid, 'firewall'] as const,
  },
  settings: {
    timezone: () => ['server', serverUuid, 'settings', 'timezone'] as const,
  },
  mounts: {
    all: () => ['server', serverUuid, 'mounts'] as const,
  },
  devices: {
    all: () => ['server', serverUuid, 'devices'] as const,
  },
  network: {
    all: () => ['server', serverUuid, 'network'] as const,
  },
  resources: {
    history: (start: number, end: number, points: number) =>
      ['server', serverUuid, 'resources', 'history', { start, end, points }] as const,
  },
  schedules: {
    all: () => ['server', serverUuid, 'schedules'] as const,
    detail: (scheduleUuid: string) => ['server', serverUuid, 'schedules', { uuid: scheduleUuid }] as const,
  },
  subusers: {
    all: () => ['server', serverUuid, 'subusers'] as const,
    team: () => ['server', serverUuid, 'subusers', 'team'] as const,
  },
  tunnel: {
    all: () => ['server', serverUuid, 'tunnel'] as const,
    available: () => ['server', serverUuid, 'tunnel', 'available'] as const,
  },
});

const user = {
  activity: {
    all: () => ['user', 'activity'] as const,
  },
  apiKeys: {
    all: () => ['user', 'api-keys'] as const,
    detail: (identifier: string) => ['user', 'api-keys', { identifier }] as const,
  },
  commandSnippets: {
    all: () => ['user', 'command-snippets'] as const,
    egg: (eggUuid: string) => ['user', 'command-snippets', 'egg', eggUuid] as const,
  },
  eggs: {
    all: () => ['user', 'eggs'] as const,
  },
  oauthLinks: {
    all: () => ['user', 'oauth-links'] as const,
    providers: () => ['user', 'oauth-links', 'providers'] as const,
  },
  reauthentication: {
    all: () => ['user', 'reauthentication'] as const,
  },
  securityKeys: {
    all: () => ['user', 'security-keys'] as const,
  },
  servers: {
    all: () => ['user', 'servers'] as const,
  },
  serverGroups: {
    all: () => ['user', 'server-groups'] as const,
  },
  sessions: {
    all: () => ['user', 'sessions'] as const,
  },
  sshKeys: {
    all: () => ['user', 'ssh-keys'] as const,
  },
  teams: {
    all: () => ['user', 'teams'] as const,
    detail: (uuid: string) => ['user', 'teams', { uuid }] as const,
    activity: (teamUuid: string) => ['user', 'teams', teamUuid, 'activity'] as const,
    members: (teamUuid: string) => ['user', 'teams', teamUuid, 'members'] as const,
    presets: (teamUuid: string) => ['user', 'teams', teamUuid, 'presets'] as const,
    servers: (teamUuid: string) => ['user', 'teams', teamUuid, 'servers'] as const,
    availableServers: (teamUuid: string) => ['user', 'teams', teamUuid, 'servers', 'available'] as const,
    counts: () => ['user', 'teams', 'counts'] as const,
  },
};

const global = {
  iconManifest: {
    all: () => ['global', 'iconManifest'] as const,
  },
  permissions: {
    all: () => ['global', 'permissions'] as const,
  },
  timezones: {
    all: () => ['global', 'timezones'] as const,
  },
};

export const queryKeys = { admin, global, server, user };
