import { sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
  char,
  check,
  customType,
  foreignKey,
  index,
  inet,
  integer,
  json,
  jsonb,
  PgColumn,
  pgEnum,
  pgSequence,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';

export const UTF8_MAX_SCALAR_SIZE = 4;

export const bytea = customType<{
  data: string;
  notNull: false;
  default: false;
}>({
  dataType() {
    return 'bytea';
  },

  toDriver(val: string) {
    let newVal = val;
    if (val.startsWith('0x')) {
      newVal = val.slice(2);
    }

    return Buffer.from(newVal, 'hex');
  },

  fromDriver(val: unknown) {
    return (val as Buffer).toString('hex');
  },
});

export const databaseTypeEnum = pgEnum('database_type', ['MYSQL', 'POSTGRES', 'MONGODB']);
export const databaseAgentTypeEnum = pgEnum('database_agent_type', [
  'POSTGRES',
  'MARIADB',
  'MONGODB',
  'REDIS',
  'CLICKHOUSE',
]);
export const serverStatusEnum = pgEnum('server_status', [
  'INSTALLING',
  'INSTALL_FAILED',
  'RESTORING_BACKUP',
  'BACKUP_RESTORE_FAILED',
]);
export const serverAutoStartBehaviorEnum = pgEnum('server_auto_start_behavior', ['ALWAYS', 'UNLESS_STOPPED', 'NEVER']);
export const backupDiskEnum = pgEnum('backup_disk', [
  'LOCAL',
  'S3',
  'DDUP_BAK',
  'BTRFS',
  'ZFS',
  'RESTIC',
  'PROXMOX_BACKUP_SERVER',
  'KOPIA',
]);
export const serverBackupKindEnum = pgEnum('server_backup_kind', ['SERVER', 'DATABASE_INSTANCE']);
export const systemBackupPolicyRunTargetStatusEnum = pgEnum('system_backup_policy_run_target_status', [
  'PENDING',
  'DISPATCHED',
  'SKIPPED',
  'FAILED',
]);
export const systemBackupPolicyRunTargetReasonEnum = pgEnum('system_backup_policy_run_target_reason', [
  'NODE_MAINTENANCE',
  'BACKUP_CONFIGURATION_MAINTENANCE',
  'DATABASE_AGENT_HOST_MAINTENANCE',
  'DATABASE_INSTANCE_STOPPED',
  'SERVER_BUSY',
  'METADATA_FAILED',
  'NO_BACKUP_CONFIGURATION',
  'UNSUPPORTED_BACKUP_DISK',
  'TARGET_REMOVED',
  'CREATE_FAILED',
  'POLICY_DISABLED',
  'SUPERSEDED',
  'CANCELLED',
]);
export const serverDatabaseInstanceStatusEnum = pgEnum('server_database_instance_status', ['RESTORING_BACKUP']);
export const announcementTypeEnum = pgEnum('announcement_type', ['INFO', 'SUCCESS', 'WARNING', 'ERROR']);
export const tunnelProtocolEnum = pgEnum('tunnel_protocol', ['TCP', 'UDP']);
export const teamMemberManagementEnum = pgEnum('team_member_management', ['MEMBERS', 'PRESETS']);
export const userSessionReauthenticationLevelEnum = pgEnum('user_session_reauthentication_level', ['ANY', 'FULL']);

// Tables
export const settingsTable = pgTable('settings', {
  key: varchar({ length: 512 }).primaryKey().notNull(),
  value: text().notNull(),
});

export const versionHistoryTable = pgTable(
  'version_history',
  {
    extension: varchar({ length: 255 }).notNull(),
    version: varchar({ length: 255 }).notNull(),
    installed: timestamp().defaultNow().notNull(),
  },
  (cols) => [primaryKey({ name: 'version_history_extension_version_pk', columns: [cols.extension, cols.version] })],
);

export const announcementsTable = pgTable(
  'announcements',
  {
    uuid: uuid()
      .default(sql`gen_random_uuid()`)
      .primaryKey()
      .notNull(),
    type: announcementTypeEnum().notNull(),
    enabled: boolean().default(false).notNull(),
    enabled_start: timestamp(),
    enabled_end: timestamp(),
    dismissible: boolean().default(false).notNull(),
    dismissible_end: timestamp(),
    title: varchar({ length: 255 * UTF8_MAX_SCALAR_SIZE }).notNull(),
    title_translations: jsonb().default({}).notNull(),
    content: text().notNull(),
    content_translations: jsonb().default({}).notNull(),
    locations: uuid().array().default([]).notNull(),
    nodes: uuid().array().default([]).notNull(),
    backup_configurations: uuid().array().default([]).notNull(),
    eggs: uuid().array().default([]).notNull(),
    created: timestamp().defaultNow().notNull(),
  },
  (cols) => [
    index('announcements_enabled_idx').on(cols.enabled),
    index('announcements_enabled_start_idx').on(cols.enabled_start),
    index('announcements_enabled_end_idx').on(cols.enabled_end),
    index('announcements_locations_idx').using('gin', cols.locations),
    index('announcements_nodes_idx').using('gin', cols.nodes),
    index('announcements_backup_configurations_idx').using('gin', cols.backup_configurations),
    index('announcements_eggs_idx').using('gin', cols.eggs),
  ],
);

export const emailTemplatesTable = pgTable('email_templates', {
  identifier: varchar({ length: 255 }).primaryKey().notNull(),
  enabled: boolean().default(true).notNull(),
  subject: varchar({ length: 255 }),
  content: text(),
});

export const emailVariablesTable = pgTable(
  'email_variables',
  {
    template_identifier: varchar({ length: 255 }).notNull(),
    name: varchar({ length: 64 }).notNull(),
    value: text(),
    value_translations: jsonb().default({}).notNull(),
  },
  (cols) => [
    primaryKey({
      name: 'email_variables_template_identifier_name_pk',
      columns: [cols.template_identifier, cols.name],
    }),
  ],
);

export const usersTable = pgTable(
  'users',
  {
    uuid: uuid()
      .default(sql`gen_random_uuid()`)
      .primaryKey()
      .notNull(),
    role_uuid: uuid().references(() => rolesTable.uuid, { onDelete: 'set null' }),
    external_id: varchar({ length: 255 }),
    avatar: varchar({ length: 255 }),
    username: varchar({ length: 48 * UTF8_MAX_SCALAR_SIZE }).notNull(),
    email: varchar({ length: 255 }).notNull(),
    name_first: varchar({ length: 255 }),
    name_last: varchar({ length: 255 }),
    password: text(),
    admin: boolean().default(false).notNull(),
    frozen: boolean().default(false).notNull(),
    suspended: boolean().default(false).notNull(),
    totp_enabled: boolean().default(false).notNull(),
    totp_last_used: timestamp(),
    totp_last_step: bigint({ mode: 'number' }),
    totp_secret: bytea(),
    email_two_factor_enabled: boolean().default(false).notNull(),
    email_verified: boolean().default(false).notNull(),
    password_login_disabled: boolean().default(false).notNull(),
    language: varchar({ length: 15 }).default('en').notNull(),
    created: timestamp().defaultNow().notNull(),
  },
  (cols) => [
    index('users_role_uuid_idx').on(cols.role_uuid),
    index('users_created_idx').on(cols.created),
    uniqueIndex('users_external_id_idx').on(cols.external_id),
    uniqueIndex('users_username_idx').on(sql`lower(${cols.username})`),
    uniqueIndex('users_email_idx').on(sql`lower(${cols.email})`),
  ],
);

export const adminActivitiesTable = pgTable(
  'admin_activities',
  {
    user_uuid: uuid().references(() => usersTable.uuid, { onDelete: 'set null' }),
    impersonator_uuid: uuid().references(() => usersTable.uuid, { onDelete: 'set null' }),
    api_key_uuid: uuid().references(() => userApiKeysTable.uuid, { onDelete: 'set null' }),
    admin_api_key_uuid: uuid().references(() => adminApiKeysTable.uuid, { onDelete: 'set null' }),
    event: varchar({ length: 255 }).notNull(),
    ip: inet(),
    data: jsonb().notNull(),
    created: timestamp().defaultNow().notNull(),
  },
  (cols) => [
    index('admin_activities_impersonator_uuid_idx').on(cols.impersonator_uuid),
    index('admin_activities_api_key_uuid_idx').on(cols.api_key_uuid),
    index('admin_activities_admin_api_key_uuid_created_idx').on(cols.admin_api_key_uuid, cols.created),
    index('admin_activities_created_idx').on(cols.created),
    index('admin_activities_user_uuid_created_idx').on(cols.user_uuid, cols.created),
    check('admin_activities_api_key_check', sql`${cols.api_key_uuid} IS NULL OR ${cols.admin_api_key_uuid} IS NULL`),
  ],
);

export const userActivitiesTable = pgTable(
  'user_activities',
  {
    user_uuid: uuid()
      .references(() => usersTable.uuid, { onDelete: 'cascade' })
      .notNull(),
    impersonator_uuid: uuid().references(() => usersTable.uuid, { onDelete: 'set null' }),
    api_key_uuid: uuid().references(() => userApiKeysTable.uuid, { onDelete: 'set null' }),
    event: varchar({ length: 255 }).notNull(),
    ip: inet(),
    data: jsonb().notNull(),
    created: timestamp().defaultNow().notNull(),
  },
  (cols) => [
    index('user_activities_impersonator_uuid_idx').on(cols.impersonator_uuid),
    index('user_activities_api_key_uuid_idx').on(cols.api_key_uuid),
    index('user_activities_created_idx').on(cols.created),
    index('user_activities_user_uuid_created_idx').on(cols.user_uuid, cols.created),
  ],
);

export const userSessionsTable = pgTable(
  'user_sessions',
  {
    uuid: uuid()
      .default(sql`gen_random_uuid()`)
      .primaryKey()
      .notNull(),
    user_uuid: uuid()
      .references(() => usersTable.uuid, { onDelete: 'cascade' })
      .notNull(),
    key_id: char({ length: 16 }).notNull(),
    key: text().notNull(),
    ip: inet().notNull(),
    user_agent: varchar({ length: 255 }).notNull(),
    last_used: timestamp().defaultNow().notNull(),
    reauthenticated: timestamp(),
    reauthentication_level: userSessionReauthenticationLevelEnum(),
    created: timestamp().defaultNow().notNull(),
  },
  (cols) => [
    index('user_sessions_user_uuid_idx').on(cols.user_uuid),
    uniqueIndex('user_sessions_key_idx').on(cols.key),
    index('user_sessions_key_id_idx').on(cols.key_id),
    index('user_sessions_last_used_idx').on(cols.last_used),
  ],
);

export const userRecoveryCodesTable = pgTable(
  'user_recovery_codes',
  {
    user_uuid: uuid()
      .references(() => usersTable.uuid, { onDelete: 'cascade' })
      .notNull(),
    code: char({ length: 10 }).notNull(),
    created: timestamp().defaultNow().notNull(),
  },
  (cols) => [
    primaryKey({ name: 'user_recovery_codes_user_uuid_code_idx', columns: [cols.user_uuid, cols.code] }),
    index('user_recovery_codes_user_uuid_idx').on(cols.user_uuid),
  ],
);

export const userSettingsTable = pgTable('user_settings', {
  user_uuid: uuid()
    .references(() => usersTable.uuid, { onDelete: 'cascade' })
    .primaryKey()
    .notNull(),
  settings: jsonb().notNull(),
});

export const userPasswordResetsTable = pgTable(
  'user_password_resets',
  {
    uuid: uuid()
      .default(sql`gen_random_uuid()`)
      .primaryKey()
      .notNull(),
    user_uuid: uuid()
      .references(() => usersTable.uuid, { onDelete: 'cascade' })
      .notNull(),
    token_start: char({ length: 16 }).notNull(),
    token: text().notNull(),
    account_created: boolean().default(false).notNull(),
    created: timestamp().defaultNow().notNull(),
  },
  (cols) => [
    index('user_password_resets_user_uuid_idx').on(cols.user_uuid),
    uniqueIndex('user_password_resets_token_idx').on(cols.token),
    index('user_password_resets_token_start_idx').on(cols.token_start),
  ],
);

export const userEmailVerificationsTable = pgTable(
  'user_email_verifications',
  {
    uuid: uuid()
      .default(sql`gen_random_uuid()`)
      .primaryKey()
      .notNull(),
    user_uuid: uuid()
      .references(() => usersTable.uuid, { onDelete: 'cascade' })
      .notNull(),
    email: varchar({ length: 255 }).notNull(),
    token_start: char({ length: 16 }).notNull(),
    token: text().notNull(),
    created: timestamp().defaultNow().notNull(),
  },
  (cols) => [
    index('user_email_verifications_user_uuid_idx').on(cols.user_uuid),
    uniqueIndex('user_email_verifications_token_idx').on(cols.token),
    index('user_email_verifications_token_start_idx').on(cols.token_start),
  ],
);

export const userTwoFactorCodesTable = pgTable(
  'user_two_factor_codes',
  {
    uuid: uuid()
      .default(sql`gen_random_uuid()`)
      .primaryKey()
      .notNull(),
    user_uuid: uuid()
      .references(() => usersTable.uuid, { onDelete: 'cascade' })
      .notNull(),
    code: text().notNull(),
    attempts: integer().default(0).notNull(),
    created: timestamp().defaultNow().notNull(),
  },
  (cols) => [index('user_two_factor_codes_user_uuid_idx').on(cols.user_uuid)],
);

export const registrationEmailVerificationsTable = pgTable(
  'registration_email_verifications',
  {
    uuid: uuid()
      .default(sql`gen_random_uuid()`)
      .primaryKey()
      .notNull(),
    email: varchar({ length: 255 }).notNull(),
    code: text().notNull(),
    token_start: char({ length: 16 }),
    token: text(),
    attempts: integer().default(0).notNull(),
    created: timestamp().defaultNow().notNull(),
    verified_at: timestamp(),
  },
  (cols) => [
    uniqueIndex('registration_email_verifications_email_idx').on(sql`lower(${cols.email})`),
    index('registration_email_verifications_created_idx').on(cols.created),
    index('registration_email_verifications_token_start_idx').on(cols.token_start),
  ],
);

export const userSecurityKeysTable = pgTable(
  'user_security_keys',
  {
    uuid: uuid()
      .default(sql`gen_random_uuid()`)
      .primaryKey()
      .notNull(),
    user_uuid: uuid()
      .references(() => usersTable.uuid, { onDelete: 'cascade' })
      .notNull(),
    name: varchar({ length: 31 * UTF8_MAX_SCALAR_SIZE }).notNull(),
    credential_id: bytea().notNull(),
    passkey: jsonb(),
    registration: jsonb(),
    last_used: timestamp(),
    created: timestamp().defaultNow().notNull(),
  },
  (cols) => [
    index('user_security_keys_user_uuid_idx').on(cols.user_uuid),
    uniqueIndex('user_security_keys_user_uuid_name_idx').on(cols.user_uuid, cols.name),
    uniqueIndex('user_security_keys_credential_id_idx').on(cols.credential_id),
    index('user_security_keys_created_idx').on(cols.created),
  ],
);

export const userSshKeysTable = pgTable(
  'user_ssh_keys',
  {
    uuid: uuid()
      .default(sql`gen_random_uuid()`)
      .primaryKey()
      .notNull(),
    user_uuid: uuid()
      .references(() => usersTable.uuid, { onDelete: 'cascade' })
      .notNull(),
    name: varchar({ length: 31 * UTF8_MAX_SCALAR_SIZE }).notNull(),
    fingerprint: char({ length: 50 }).notNull(),
    public_key: bytea().notNull(),
    created: timestamp().defaultNow().notNull(),
  },
  (cols) => [
    index('user_ssh_keys_user_uuid_idx').on(cols.user_uuid),
    uniqueIndex('user_ssh_keys_user_uuid_name_idx').on(cols.user_uuid, cols.name),
    uniqueIndex('user_ssh_keys_user_uuid_fingerprint_idx').on(cols.user_uuid, cols.fingerprint),
  ],
);

export const userApiKeysTable = pgTable(
  'user_api_keys',
  {
    uuid: uuid()
      .default(sql`gen_random_uuid()`)
      .primaryKey()
      .notNull(),
    user_uuid: uuid()
      .references(() => usersTable.uuid, { onDelete: 'cascade' })
      .notNull(),
    name: varchar({ length: 31 * UTF8_MAX_SCALAR_SIZE }).notNull(),
    key_start: char({ length: 16 }).notNull(),
    key: text().notNull(),
    allowed_ips: inet().array().default([]).notNull(),
    enabled: boolean().default(true).notNull(),
    user_permissions: varchar({ length: 64 }).array().notNull(),
    admin_permissions: varchar({ length: 64 }).array().notNull(),
    server_permissions: varchar({ length: 64 }).array().notNull(),
    unrestricted_admin: boolean().default(false).notNull(),
    last_used: timestamp(),
    expires: timestamp(),
    deleted: timestamp(),
    created: timestamp().defaultNow().notNull(),
  },
  (cols) => [
    index('user_api_keys_user_uuid_idx').on(cols.user_uuid),
    uniqueIndex('user_api_keys_user_uuid_name_idx')
      .on(cols.user_uuid, cols.name)
      .where(sql`${cols.deleted} IS NULL`),
    uniqueIndex('user_api_keys_user_uuid_key_start_idx')
      .on(cols.user_uuid, cols.key_start)
      .where(sql`${cols.deleted} IS NULL`),
    index('user_api_keys_key_start_idx').on(cols.key_start),
    uniqueIndex('user_api_keys_key_idx').on(cols.key),
    index('user_api_keys_expires_idx').on(cols.expires),
  ],
);

export const adminApiKeysTable = pgTable(
  'admin_api_keys',
  {
    uuid: uuid()
      .default(sql`gen_random_uuid()`)
      .primaryKey()
      .notNull(),
    creator_uuid: uuid().references(() => usersTable.uuid, { onDelete: 'set null' }),
    name: varchar({ length: 31 * UTF8_MAX_SCALAR_SIZE }).notNull(),
    key_start: char({ length: 16 }).notNull(),
    key: text().notNull(),
    allowed_ips: inet().array().default([]).notNull(),
    enabled: boolean().default(true).notNull(),
    admin_permissions: varchar({ length: 64 }).array().notNull(),
    server_permissions: varchar({ length: 64 }).array().notNull(),
    unrestricted_admin: boolean().default(false).notNull(),
    last_used: timestamp(),
    expires: timestamp(),
    deleted: timestamp(),
    created: timestamp().defaultNow().notNull(),
  },
  (cols) => [
    uniqueIndex('admin_api_keys_name_idx')
      .on(cols.name)
      .where(sql`${cols.deleted} IS NULL`),
    uniqueIndex('admin_api_keys_key_idx').on(cols.key),
    index('admin_api_keys_expires_idx').on(cols.expires),
  ],
);

export const userOauthLinksTable = pgTable(
  'user_oauth_links',
  {
    uuid: uuid()
      .default(sql`gen_random_uuid()`)
      .primaryKey()
      .notNull(),
    user_uuid: uuid()
      .references(() => usersTable.uuid, { onDelete: 'cascade' })
      .notNull(),
    oauth_provider_uuid: uuid()
      .references(() => oauthProvidersTable.uuid, { onDelete: 'cascade' })
      .notNull(),
    identifier: varchar({ length: 255 }).notNull(),
    last_used: timestamp(),
    created: timestamp().defaultNow().notNull(),
  },
  (cols) => [
    index('user_oauth_links_user_uuid_idx').on(cols.user_uuid),
    index('user_oauth_links_oauth_provider_uuid_idx').on(cols.oauth_provider_uuid),
    uniqueIndex('user_oauth_links_user_uuid_oauth_provider_uuid_idx').on(cols.user_uuid, cols.oauth_provider_uuid),
    uniqueIndex('user_oauth_links_oauth_provider_uuid_identifier_idx').on(cols.oauth_provider_uuid, cols.identifier),
  ],
);

export const userCommandSnippetsTable = pgTable(
  'user_command_snippets',
  {
    uuid: uuid()
      .default(sql`gen_random_uuid()`)
      .primaryKey()
      .notNull(),
    user_uuid: uuid()
      .references(() => usersTable.uuid, { onDelete: 'cascade' })
      .notNull(),
    name: varchar({ length: 31 * UTF8_MAX_SCALAR_SIZE }).notNull(),
    matcher: jsonb().notNull(),
    command: text().notNull(),
    created: timestamp().defaultNow().notNull(),
  },
  (cols) => [
    index('command_snippets_user_uuid_idx').on(cols.user_uuid),
    uniqueIndex('command_snippets_user_uuid_name_idx').on(cols.user_uuid, cols.name),
  ],
);

export const userServerGroupsTable = pgTable(
  'user_server_groups',
  {
    uuid: uuid()
      .default(sql`gen_random_uuid()`)
      .primaryKey()
      .notNull(),
    user_uuid: uuid()
      .references(() => usersTable.uuid, { onDelete: 'cascade' })
      .notNull(),
    name: varchar({ length: 31 * UTF8_MAX_SCALAR_SIZE }).notNull(),
    order_: smallint().default(0).notNull(),
    server_order: uuid().array().default([]).notNull(),
    created: timestamp().defaultNow().notNull(),
  },
  (cols) => [index('server_groups_user_uuid_idx').on(cols.user_uuid)],
);

export const rolesTable = pgTable(
  'roles',
  {
    uuid: uuid()
      .default(sql`gen_random_uuid()`)
      .primaryKey()
      .notNull(),
    name: varchar({ length: 255 * UTF8_MAX_SCALAR_SIZE }).notNull(),
    description: text(),
    require_two_factor: boolean().default(false).notNull(),
    admin_permissions: varchar({ length: 64 }).array().notNull(),
    server_permissions: varchar({ length: 64 }).array().notNull(),
    created: timestamp().defaultNow().notNull(),
  },
  (cols) => [uniqueIndex('roles_name_idx').on(cols.name)],
);

export const teamsTable = pgTable(
  'teams',
  {
    uuid: uuid()
      .default(sql`gen_random_uuid()`)
      .primaryKey()
      .notNull(),
    owner_uuid: uuid()
      .references(() => usersTable.uuid, { onDelete: 'cascade' })
      .notNull(),
    name: varchar({ length: 255 * UTF8_MAX_SCALAR_SIZE }).notNull(),
    description: text(),
    created: timestamp().defaultNow().notNull(),
  },
  (cols) => [
    index('teams_owner_uuid_idx').on(cols.owner_uuid),
    uniqueIndex('teams_uuid_owner_uuid_idx').on(cols.uuid, cols.owner_uuid),
  ],
);

export const teamPresetsTable = pgTable(
  'team_presets',
  {
    uuid: uuid()
      .default(sql`gen_random_uuid()`)
      .primaryKey()
      .notNull(),
    team_uuid: uuid()
      .references(() => teamsTable.uuid, { onDelete: 'cascade' })
      .notNull(),
    name: varchar({ length: 255 * UTF8_MAX_SCALAR_SIZE }).notNull(),
    description: text(),
    weight: integer().default(0).notNull(),
    permissions: varchar({ length: 64 }).array().notNull(),
    ignored_files: text().array().notNull(),
    created: timestamp().defaultNow().notNull(),
  },
  (cols) => [
    index('team_presets_team_uuid_idx').on(cols.team_uuid),
    uniqueIndex('team_presets_team_uuid_name_idx').on(cols.team_uuid, cols.name),
  ],
);

export const teamMembersTable = pgTable(
  'team_members',
  {
    team_uuid: uuid()
      .references(() => teamsTable.uuid, { onDelete: 'cascade' })
      .notNull(),
    user_uuid: uuid()
      .references(() => usersTable.uuid, { onDelete: 'cascade' })
      .notNull(),
    preset_uuid: uuid()
      .references(() => teamPresetsTable.uuid)
      .notNull(),
    management: teamMemberManagementEnum().array().default([]).notNull(),
    inviter_uuid: uuid().references(() => usersTable.uuid, { onDelete: 'set null' }),
    accepted: timestamp(),
    created: timestamp().defaultNow().notNull(),
  },
  (cols) => [
    primaryKey({ name: 'team_members_pk', columns: [cols.team_uuid, cols.user_uuid] }),
    index('team_members_team_uuid_idx').on(cols.team_uuid),
    index('team_members_user_uuid_idx').on(cols.user_uuid),
    index('team_members_preset_uuid_idx').on(cols.preset_uuid),
  ],
);

export const teamActivitiesTable = pgTable(
  'team_activities',
  {
    team_uuid: uuid()
      .references(() => teamsTable.uuid, { onDelete: 'cascade' })
      .notNull(),
    user_uuid: uuid().references(() => usersTable.uuid, { onDelete: 'set null' }),
    impersonator_uuid: uuid().references(() => usersTable.uuid, { onDelete: 'set null' }),
    api_key_uuid: uuid().references(() => userApiKeysTable.uuid, { onDelete: 'set null' }),
    event: varchar({ length: 255 }).notNull(),
    ip: inet(),
    data: jsonb().notNull(),
    created: timestamp().defaultNow().notNull(),
  },
  (cols) => [
    index('team_activities_team_uuid_created_idx').on(cols.team_uuid, cols.created),
    index('team_activities_impersonator_uuid_idx').on(cols.impersonator_uuid),
    index('team_activities_api_key_uuid_idx').on(cols.api_key_uuid),
    index('team_activities_created_idx').on(cols.created),
    index('team_activities_user_uuid_created_idx').on(cols.user_uuid, cols.created),
  ],
);

export const oauthProvidersTable = pgTable(
  'oauth_providers',
  {
    uuid: uuid()
      .default(sql`gen_random_uuid()`)
      .primaryKey()
      .notNull(),
    name: varchar({ length: 255 * UTF8_MAX_SCALAR_SIZE }).notNull(),
    description: text(),
    icon: varchar({ length: 128 }),
    client_id: varchar({ length: 255 }).notNull(),
    client_secret: bytea(),
    auth_url: varchar({ length: 255 }).notNull(),
    token_url: varchar({ length: 255 }).notNull(),
    info_url: varchar({ length: 255 }).notNull(),
    info_urls: json().default({}).notNull(),
    scopes: varchar({ length: 64 }).array().notNull(),
    identifier_path: varchar({ length: 255 }).notNull(),
    email_path: varchar({ length: 255 }),
    email_verified_path: varchar({ length: 255 }),
    username_path: varchar({ length: 255 }),
    name_first_path: varchar({ length: 255 }),
    name_last_path: varchar({ length: 255 }),
    avatar_url_template: varchar({ length: 255 }),
    avatar_overwrite: boolean().default(false).notNull(),
    enabled: boolean().default(false).notNull(),
    login_viewable: boolean().default(true).notNull(),
    login_only: boolean().default(false).notNull(),
    registration_require_verified_email: boolean().default(false).notNull(),
    login_bypass_two_factor: boolean().default(true).notNull(),
    link_viewable: boolean().default(false).notNull(),
    api_linkable: boolean().default(false).notNull(),
    user_manageable: boolean().default(false).notNull(),
    basic_auth: boolean().default(false).notNull(),
    pkce: boolean().default(false).notNull(),
    created: timestamp().defaultNow().notNull(),
  },
  (cols) => [uniqueIndex('oauth_providers_name_idx').on(cols.name)],
);

export const oauthProviderMappingsTable = pgTable(
  'oauth_provider_mappings',
  {
    uuid: uuid()
      .default(sql`gen_random_uuid()`)
      .primaryKey()
      .notNull(),
    oauth_provider_uuid: uuid()
      .references(() => oauthProvidersTable.uuid, { onDelete: 'cascade' })
      .notNull(),
    name: varchar({ length: 255 * UTF8_MAX_SCALAR_SIZE }),
    matcher: jsonb().notNull(),
    mapping: jsonb().notNull(),
    created: timestamp().defaultNow().notNull(),
  },
  (cols) => [index('oauth_provider_mappings_oauth_provider_uuid_idx').on(cols.oauth_provider_uuid)],
);

export const mountsTable = pgTable(
  'mounts',
  {
    uuid: uuid()
      .default(sql`gen_random_uuid()`)
      .primaryKey()
      .notNull(),
    name: varchar({ length: 255 * UTF8_MAX_SCALAR_SIZE }).notNull(),
    description: text(),
    source: varchar({ length: 255 }).notNull(),
    target: varchar({ length: 255 }).notNull(),
    read_only: boolean().default(false).notNull(),
    user_mountable: boolean().default(false).notNull(),
    created: timestamp().defaultNow().notNull(),
  },
  (cols) => [
    uniqueIndex('mounts_name_idx').on(cols.name),
    uniqueIndex('mounts_source_target_idx').on(cols.source, cols.target),
  ],
);

export const devicesTable = pgTable(
  'devices',
  {
    uuid: uuid()
      .default(sql`gen_random_uuid()`)
      .primaryKey()
      .notNull(),
    name: varchar({ length: 255 * UTF8_MAX_SCALAR_SIZE }).notNull(),
    description: text(),
    source: varchar({ length: 255 }).notNull(),
    target: varchar({ length: 255 }).notNull(),
    permissions: varchar({ length: 255 }).default('rwm').notNull(),
    user_attachable: boolean().default(false).notNull(),
    created: timestamp().defaultNow().notNull(),
  },
  (cols) => [
    uniqueIndex('devices_name_idx').on(cols.name),
    uniqueIndex('devices_source_target_idx').on(cols.source, cols.target),
  ],
);

export const backupConfigurationsTable = pgTable(
  'backup_configurations',
  {
    uuid: uuid()
      .default(sql`gen_random_uuid()`)
      .primaryKey()
      .notNull(),
    name: varchar({ length: 255 * UTF8_MAX_SCALAR_SIZE }).notNull(),
    maintenance_enabled: boolean().default(false).notNull(),
    shared: boolean().default(false).notNull(),
    description: text(),
    backup_disk: backupDiskEnum().default('LOCAL').notNull(),
    backup_configs: jsonb().default({}).notNull(),
    created: timestamp().defaultNow().notNull(),
  },
  (cols) => [uniqueIndex('backup_configurations_name_idx').on(cols.name)],
);

export const systemBackupPoliciesTable = pgTable(
  'system_backup_policies',
  {
    uuid: uuid()
      .default(sql`gen_random_uuid()`)
      .primaryKey()
      .notNull(),
    backup_configuration_uuid: uuid().references(() => backupConfigurationsTable.uuid, { onDelete: 'set null' }),
    name: varchar({ length: 255 * UTF8_MAX_SCALAR_SIZE }).notNull(),
    description: text(),
    enabled: boolean().default(true).notNull(),
    kind: serverBackupKindEnum().default('SERVER').notNull(),
    cron: varchar({ length: 255 }).notNull(),
    retention: jsonb().default({ count: 0, days: 0, daily: 0, weekly: 0, monthly: 0, yearly: 0 }).notNull(),
    parallelism: integer().default(2).notNull(),
    created: timestamp().defaultNow().notNull(),
  },
  (cols) => [
    index('system_backup_policies_backup_configuration_uuid_idx').on(cols.backup_configuration_uuid),
    uniqueIndex('system_backup_policies_name_idx').on(cols.name),
  ],
);

export const systemBackupPolicyNodesTable = pgTable(
  'system_backup_policy_nodes',
  {
    system_backup_policy_uuid: uuid()
      .references(() => systemBackupPoliciesTable.uuid, { onDelete: 'cascade' })
      .notNull(),
    node_uuid: uuid()
      .references(() => nodesTable.uuid, { onDelete: 'cascade' })
      .notNull(),
    created: timestamp().defaultNow().notNull(),
  },
  (cols) => [
    primaryKey({
      name: 'system_backup_policy_nodes_pk',
      columns: [cols.system_backup_policy_uuid, cols.node_uuid],
    }),
    index('system_backup_policy_nodes_system_backup_policy_uuid_idx').on(cols.system_backup_policy_uuid),
    index('system_backup_policy_nodes_node_uuid_idx').on(cols.node_uuid),
  ],
);

export const systemBackupPolicyDatabaseAgentHostsTable = pgTable(
  'system_backup_policy_database_agent_hosts',
  {
    system_backup_policy_uuid: uuid()
      .references(() => systemBackupPoliciesTable.uuid, { onDelete: 'cascade' })
      .notNull(),
    database_agent_host_uuid: uuid()
      .references(() => databaseAgentHostsTable.uuid, { onDelete: 'cascade' })
      .notNull(),
    created: timestamp().defaultNow().notNull(),
  },
  (cols) => [
    primaryKey({
      name: 'system_backup_policy_database_agent_hosts_pk',
      columns: [cols.system_backup_policy_uuid, cols.database_agent_host_uuid],
    }),
    index('system_backup_policy_database_agent_hosts_system_backup_policy_uuid_idx').on(cols.system_backup_policy_uuid),
    index('system_backup_policy_database_agent_hosts_database_agent_host_uuid_idx').on(cols.database_agent_host_uuid),
  ],
);

export const systemBackupPolicyLocationsTable = pgTable(
  'system_backup_policy_locations',
  {
    system_backup_policy_uuid: uuid()
      .references(() => systemBackupPoliciesTable.uuid, { onDelete: 'cascade' })
      .notNull(),
    location_uuid: uuid()
      .references(() => locationsTable.uuid, { onDelete: 'cascade' })
      .notNull(),
    created: timestamp().defaultNow().notNull(),
  },
  (cols) => [
    primaryKey({
      name: 'system_backup_policy_locations_pk',
      columns: [cols.system_backup_policy_uuid, cols.location_uuid],
    }),
    index('system_backup_policy_locations_system_backup_policy_uuid_idx').on(cols.system_backup_policy_uuid),
    index('system_backup_policy_locations_location_uuid_idx').on(cols.location_uuid),
  ],
);

export const systemBackupPolicyServersTable = pgTable(
  'system_backup_policy_servers',
  {
    system_backup_policy_uuid: uuid()
      .references(() => systemBackupPoliciesTable.uuid, { onDelete: 'cascade' })
      .notNull(),
    server_uuid: uuid()
      .references(() => serversTable.uuid, { onDelete: 'cascade' })
      .notNull(),
    created: timestamp().defaultNow().notNull(),
  },
  (cols) => [
    primaryKey({
      name: 'system_backup_policy_servers_pk',
      columns: [cols.system_backup_policy_uuid, cols.server_uuid],
    }),
    index('system_backup_policy_servers_system_backup_policy_uuid_idx').on(cols.system_backup_policy_uuid),
    index('system_backup_policy_servers_server_uuid_idx').on(cols.server_uuid),
  ],
);

export const systemBackupPolicyRunsTable = pgTable(
  'system_backup_policy_runs',
  {
    uuid: uuid()
      .default(sql`gen_random_uuid()`)
      .primaryKey()
      .notNull(),
    system_backup_policy_uuid: uuid()
      .references(() => systemBackupPoliciesTable.uuid, { onDelete: 'cascade' })
      .notNull(),
    manual: boolean().notNull(),
    occurrence: timestamp().notNull(),
    total_targets: integer().default(0).notNull(),
    successful_targets: integer().default(0).notNull(),
    failed_targets: integer().default(0).notNull(),
    skipped_targets: integer().default(0).notNull(),
    cancelled: timestamp(),
    completed: timestamp(),
    created: timestamp().defaultNow().notNull(),
  },
  (cols) => [
    index('system_backup_policy_runs_policy_uuid_created_idx').on(cols.system_backup_policy_uuid, cols.created),
    uniqueIndex('system_backup_policy_runs_policy_uuid_occurrence_idx')
      .on(cols.system_backup_policy_uuid, cols.occurrence)
      .where(sql`NOT ${cols.manual}`),
    index('system_backup_policy_runs_policy_uuid_open_idx')
      .on(cols.system_backup_policy_uuid)
      .where(sql`${cols.completed} IS NULL`),
  ],
);

export const systemBackupPolicyRunTargetsTable = pgTable(
  'system_backup_policy_run_targets',
  {
    uuid: uuid()
      .default(sql`gen_random_uuid()`)
      .primaryKey()
      .notNull(),
    system_backup_policy_run_uuid: uuid()
      .references(() => systemBackupPolicyRunsTable.uuid, { onDelete: 'cascade' })
      .notNull(),
    server_uuid: uuid().references(() => serversTable.uuid, { onDelete: 'set null' }),
    database_instance_uuid: uuid().references(() => serverDatabaseInstancesTable.uuid, { onDelete: 'set null' }),
    server_backup_uuid: uuid().references(() => serverBackupsTable.uuid, { onDelete: 'set null' }),
    status: systemBackupPolicyRunTargetStatusEnum().default('PENDING').notNull(),
    reason: systemBackupPolicyRunTargetReasonEnum(),
    last_attempt: timestamp(),
    not_before: timestamp(),
    updated: timestamp().defaultNow().notNull(),
  },
  (cols) => [
    index('system_backup_policy_run_targets_run_uuid_idx').on(cols.system_backup_policy_run_uuid),
    index('system_backup_policy_run_targets_run_uuid_pending_idx')
      .on(cols.system_backup_policy_run_uuid)
      .where(sql`${cols.status} = 'PENDING'`),
    index('system_backup_policy_run_targets_server_uuid_idx').on(cols.server_uuid),
    index('system_backup_policy_run_targets_database_instance_uuid_idx').on(cols.database_instance_uuid),
    index('system_backup_policy_run_targets_server_backup_uuid_idx').on(cols.server_backup_uuid),
  ],
);

export const locationsTable = pgTable(
  'locations',
  {
    uuid: uuid()
      .default(sql`gen_random_uuid()`)
      .primaryKey()
      .notNull(),
    backup_configuration_uuid: uuid().references(() => backupConfigurationsTable.uuid, { onDelete: 'set null' }),
    name: varchar({ length: 255 * UTF8_MAX_SCALAR_SIZE }).notNull(),
    description: text(),
    flag: char({ length: 2 }),
    created: timestamp().defaultNow().notNull(),
  },
  (cols) => [
    index('locations_backup_configuration_uuid_idx').on(cols.backup_configuration_uuid),
    uniqueIndex('locations_name_idx').on(cols.name),
  ],
);

export const locationDatabaseHostsTable = pgTable(
  'location_database_hosts',
  {
    location_uuid: uuid()
      .references(() => locationsTable.uuid, { onDelete: 'cascade' })
      .notNull(),
    database_host_uuid: uuid()
      .references(() => databaseHostsTable.uuid, { onDelete: 'cascade' })
      .notNull(),
    created: timestamp().defaultNow().notNull(),
  },
  (cols) => [
    primaryKey({ name: 'location_database_hosts_pk', columns: [cols.location_uuid, cols.database_host_uuid] }),
    index('location_database_hosts_location_uuid_idx').on(cols.location_uuid),
    index('location_database_hosts_database_host_uuid_idx').on(cols.database_host_uuid),
  ],
);

export const nodesTable = pgTable(
  'nodes',
  {
    uuid: uuid()
      .default(sql`gen_random_uuid()`)
      .primaryKey()
      .notNull(),
    location_uuid: uuid()
      .references(() => locationsTable.uuid)
      .notNull(),
    backup_configuration_uuid: uuid().references(() => backupConfigurationsTable.uuid, { onDelete: 'set null' }),
    name: varchar({ length: 255 * UTF8_MAX_SCALAR_SIZE }).notNull(),
    deployment_enabled: boolean().default(false).notNull(),
    maintenance_enabled: boolean().default(false).notNull(),
    description: text(),
    public_url: varchar({ length: 255 * UTF8_MAX_SCALAR_SIZE }),
    url: varchar({ length: 255 * UTF8_MAX_SCALAR_SIZE }).notNull(),
    sftp_host: varchar({ length: 255 * UTF8_MAX_SCALAR_SIZE }),
    sftp_port: integer().notNull(),
    memory: bigint({ mode: 'number' }).notNull(),
    disk: bigint({ mode: 'number' }).notNull(),
    token_id: char({ length: 16 }).notNull(),
    token: bytea().notNull(),
    created: timestamp().defaultNow().notNull(),
  },
  (cols) => [
    index('nodes_location_uuid_idx').on(cols.location_uuid),
    index('nodes_backup_configuration_uuid_idx').on(cols.backup_configuration_uuid),
    uniqueIndex('nodes_name_idx').on(cols.name),
    uniqueIndex('nodes_token_id_idx').on(cols.token_id),
    uniqueIndex('nodes_token_idx').on(cols.token),
  ],
);

export const nodeMountsTable = pgTable(
  'node_mounts',
  {
    node_uuid: uuid()
      .references(() => nodesTable.uuid, { onDelete: 'cascade' })
      .notNull(),
    mount_uuid: uuid()
      .references(() => mountsTable.uuid, { onDelete: 'cascade' })
      .notNull(),
    created: timestamp().defaultNow().notNull(),
  },
  (cols) => [
    primaryKey({ name: 'node_mounts_pk', columns: [cols.node_uuid, cols.mount_uuid] }),
    index('node_mounts_node_uuid_idx').on(cols.node_uuid),
    index('node_mounts_mount_uuid_idx').on(cols.mount_uuid),
  ],
);

export const nodeDevicesTable = pgTable(
  'node_devices',
  {
    node_uuid: uuid()
      .references(() => nodesTable.uuid, { onDelete: 'cascade' })
      .notNull(),
    device_uuid: uuid()
      .references(() => devicesTable.uuid, { onDelete: 'cascade' })
      .notNull(),
    created: timestamp().defaultNow().notNull(),
  },
  (cols) => [
    primaryKey({ name: 'node_devices_pk', columns: [cols.node_uuid, cols.device_uuid] }),
    index('node_devices_node_uuid_idx').on(cols.node_uuid),
    index('node_devices_device_uuid_idx').on(cols.device_uuid),
  ],
);

export const nodeDatabaseHostsTable = pgTable(
  'node_database_hosts',
  {
    node_uuid: uuid()
      .references(() => nodesTable.uuid, { onDelete: 'cascade' })
      .notNull(),
    database_host_uuid: uuid()
      .references(() => databaseHostsTable.uuid, { onDelete: 'cascade' })
      .notNull(),
    created: timestamp().defaultNow().notNull(),
  },
  (cols) => [
    primaryKey({ name: 'node_database_hosts_pk', columns: [cols.node_uuid, cols.database_host_uuid] }),
    index('node_database_hosts_node_uuid_idx').on(cols.node_uuid),
    index('node_database_hosts_database_host_uuid_idx').on(cols.database_host_uuid),
  ],
);

export const nodeAllocationsTable = pgTable(
  'node_allocations',
  {
    uuid: uuid()
      .default(sql`gen_random_uuid()`)
      .primaryKey()
      .notNull(),
    node_uuid: uuid()
      .references(() => nodesTable.uuid, { onDelete: 'cascade' })
      .notNull(),
    ip: inet().notNull(),
    ip_alias: varchar({ length: 255 }),
    port: integer().notNull(),
    created: timestamp().defaultNow().notNull(),
  },
  (cols) => [
    index('allocations_node_uuid_ip_inet_port_idx').on(cols.node_uuid, cols.ip, cols.port),
    uniqueIndex('allocations_node_uuid_ip_port_idx').on(cols.node_uuid, sql`host(${cols.ip})`, cols.port),
    index('allocations_ip_port_idx').on(sql`host(${cols.ip})`, cols.port),
    index('allocations_ip_alias_idx').on(cols.ip_alias),
  ],
);

export const nodePermissionInvalidationsTable = pgTable(
  'node_permission_invalidations',
  {
    uuid: uuid()
      .default(sql`gen_random_uuid()`)
      .primaryKey()
      .notNull(),
    node_uuid: uuid()
      .references(() => nodesTable.uuid, { onDelete: 'cascade' })
      .notNull(),
    as_of: bigint({ mode: 'number' }).notNull(),
    users: uuid().array().default([]).notNull(),
    servers: uuid().array().default([]).notNull(),
    all_servers: boolean().default(false).notNull(),
    revoke_users: uuid().array().default([]).notNull(),
    revoke_credentials: uuid().array().default([]).notNull(),
    attempts: integer().default(0).notNull(),
    next_attempt: timestamp().defaultNow().notNull(),
    created: timestamp().defaultNow().notNull(),
  },
  (cols) => [
    index('node_permission_invalidations_node_uuid_idx').on(cols.node_uuid),
    index('node_permission_invalidations_next_attempt_idx').on(cols.next_attempt),
    uniqueIndex('node_permission_invalidations_node_uuid_pending_idx')
      .on(cols.node_uuid)
      .where(sql`cardinality(${cols.revoke_users}) = 0 AND cardinality(${cols.revoke_credentials}) = 0`),
  ],
);

export const eggRepositoriesTable = pgTable(
  'egg_repositories',
  {
    uuid: uuid()
      .default(sql`gen_random_uuid()`)
      .primaryKey()
      .notNull(),
    name: varchar({ length: 255 * UTF8_MAX_SCALAR_SIZE }).notNull(),
    description: text(),
    git_repository: text().notNull(),
    credentials: jsonb().default({ type: 'none' }).notNull(),
    ssh_host_key: text(),
    default_nest_uuid: uuid().references(() => nestsTable.uuid, { onDelete: 'set null' }),
    auto_sync: boolean().default(true).notNull(),
    last_synced: timestamp(),
    created: timestamp().defaultNow().notNull(),
  },
  (cols) => [
    uniqueIndex('egg_repositories_name_idx').on(cols.name),
    uniqueIndex('egg_repositories_git_repository_idx').on(cols.git_repository),
  ],
);

export const eggRepositoriesEggsTable = pgTable(
  'egg_repository_eggs',
  {
    uuid: uuid()
      .default(sql`gen_random_uuid()`)
      .primaryKey()
      .notNull(),
    egg_repository_uuid: uuid()
      .references(() => eggRepositoriesTable.uuid, { onDelete: 'cascade' })
      .notNull(),
    path: text().notNull(),
    readme: text(),
    banner: text(),
    exported_egg: json().notNull(),
    hash: varchar({ length: 64 }),
    updated: timestamp().defaultNow().notNull(),
  },
  (cols) => [
    index('egg_repository_eggs_egg_repository_uuid_idx').on(cols.egg_repository_uuid),
    uniqueIndex('egg_repository_eggs_egg_repository_uuid_path_idx').on(cols.egg_repository_uuid, cols.path),
  ],
);

export const eggConfigurationsTable = pgTable(
  'egg_configurations',
  {
    uuid: uuid()
      .default(sql`gen_random_uuid()`)
      .primaryKey()
      .notNull(),
    name: varchar({ length: 255 * UTF8_MAX_SCALAR_SIZE }).notNull(),
    description: text(),
    order_: smallint().default(0).notNull(),
    matcher: jsonb().notNull(),
    config_allocations: jsonb(),
    config_startup: jsonb(),
    config_routes: jsonb(),
    config_backups: jsonb(),
    config_features: jsonb(),
    created: timestamp().defaultNow().notNull(),
  },
  (cols) => [uniqueIndex('egg_configurations_name_idx').on(cols.name)],
);

export const nestsTable = pgTable(
  'nests',
  {
    uuid: uuid()
      .default(sql`gen_random_uuid()`)
      .primaryKey()
      .notNull(),
    name: varchar({ length: 255 * UTF8_MAX_SCALAR_SIZE }).notNull(),
    description: text(),
    author: varchar({ length: 255 * UTF8_MAX_SCALAR_SIZE }).notNull(),
    created: timestamp().defaultNow().notNull(),
  },
  (cols) => [uniqueIndex('nests_name_idx').on(cols.name)],
);

export const nestEggsTable = pgTable(
  'nest_eggs',
  {
    uuid: uuid()
      .default(sql`gen_random_uuid()`)
      .primaryKey()
      .notNull(),
    nest_uuid: uuid()
      .references(() => nestsTable.uuid)
      .notNull(),
    egg_repository_egg_uuid: uuid().references(() => eggRepositoriesEggsTable.uuid, { onDelete: 'set null' }),
    egg_repository_egg_hash: varchar({ length: 64 }),
    name: varchar({ length: 255 * UTF8_MAX_SCALAR_SIZE }).notNull(),
    description: text(),
    author: varchar({ length: 255 * UTF8_MAX_SCALAR_SIZE }).notNull(),
    config_files: jsonb().notNull(),
    config_startup: jsonb().notNull(),
    config_stop: jsonb().notNull(),
    config_script: jsonb().notNull(),
    config_crash_detection: jsonb().default({}).notNull(),
    startup_commands: json().notNull(),
    force_outgoing_ip: boolean().default(false).notNull(),
    separate_port: boolean().default(false).notNull(),
    features: text().array().notNull(),
    docker_images: json().notNull(),
    file_denylist: text().array().notNull(),
    created: timestamp().defaultNow().notNull(),
  },
  (cols) => [
    index('eggs_nest_uuid_idx').on(cols.nest_uuid),
    index('eggs_egg_repository_egg_uuid_idx').on(cols.egg_repository_egg_uuid),
    uniqueIndex('eggs_nest_uuid_name_idx').on(cols.nest_uuid, cols.name),
  ],
);

export const nestEggMountsTable = pgTable(
  'nest_egg_mounts',
  {
    egg_uuid: uuid()
      .references(() => nestEggsTable.uuid, { onDelete: 'cascade' })
      .notNull(),
    mount_uuid: uuid()
      .references(() => mountsTable.uuid, { onDelete: 'cascade' })
      .notNull(),
    created: timestamp().defaultNow().notNull(),
  },
  (cols) => [
    primaryKey({ name: 'egg_mounts_pk', columns: [cols.egg_uuid, cols.mount_uuid] }),
    index('egg_mounts_egg_uuid_idx').on(cols.egg_uuid),
    index('egg_mounts_mount_uuid_idx').on(cols.mount_uuid),
  ],
);

export const nestEggDevicesTable = pgTable(
  'nest_egg_devices',
  {
    egg_uuid: uuid()
      .references(() => nestEggsTable.uuid, { onDelete: 'cascade' })
      .notNull(),
    device_uuid: uuid()
      .references(() => devicesTable.uuid, { onDelete: 'cascade' })
      .notNull(),
    created: timestamp().defaultNow().notNull(),
  },
  (cols) => [
    primaryKey({ name: 'egg_devices_pk', columns: [cols.egg_uuid, cols.device_uuid] }),
    index('egg_devices_egg_uuid_idx').on(cols.egg_uuid),
    index('egg_devices_device_uuid_idx').on(cols.device_uuid),
  ],
);

export const nestEggVariablesTable = pgTable(
  'nest_egg_variables',
  {
    uuid: uuid()
      .default(sql`gen_random_uuid()`)
      .primaryKey()
      .notNull(),
    egg_uuid: uuid()
      .references(() => nestEggsTable.uuid, { onDelete: 'cascade' })
      .notNull(),
    name: varchar({ length: 255 * UTF8_MAX_SCALAR_SIZE }).notNull(),
    name_translations: jsonb().default({}).notNull(),
    description: text(),
    description_translations: jsonb().default({}).notNull(),
    order_: smallint().default(0).notNull(),
    env_variable: varchar({ length: 255 * UTF8_MAX_SCALAR_SIZE }).notNull(),
    default_value: text(),
    user_viewable: boolean().default(true).notNull(),
    user_editable: boolean().default(false).notNull(),
    secret: boolean().default(false).notNull(),
    rules: text().array().notNull(),
    created: timestamp().defaultNow().notNull(),
  },
  (cols) => [
    index('egg_variables_egg_uuid_idx').on(cols.egg_uuid),
    uniqueIndex('egg_variables_egg_uuid_env_variable_idx').on(cols.egg_uuid, cols.env_variable),
  ],
);

export const databaseHostsTable = pgTable(
  'database_hosts',
  {
    uuid: uuid()
      .default(sql`gen_random_uuid()`)
      .primaryKey()
      .notNull(),
    name: varchar({ length: 255 * UTF8_MAX_SCALAR_SIZE }).notNull(),
    deployment_enabled: boolean().default(false).notNull(),
    maintenance_enabled: boolean().default(false).notNull(),
    type: databaseTypeEnum().notNull(),
    public_host: varchar({ length: 255 * UTF8_MAX_SCALAR_SIZE }),
    public_port: integer(),
    credentials: jsonb().notNull(),
    created: timestamp().defaultNow().notNull(),
  },
  (cols) => [uniqueIndex('database_hosts_name_idx').on(cols.name)],
);

export const databaseAgentHostsTable = pgTable(
  'database_agent_hosts',
  {
    uuid: uuid()
      .default(sql`gen_random_uuid()`)
      .primaryKey()
      .notNull(),
    backup_configuration_uuid: uuid().references(() => backupConfigurationsTable.uuid, { onDelete: 'set null' }),
    name: varchar({ length: 255 * UTF8_MAX_SCALAR_SIZE }).notNull(),
    description: text(),
    deployment_enabled: boolean().default(false).notNull(),
    maintenance_enabled: boolean().default(false).notNull(),
    url: varchar({ length: 255 * UTF8_MAX_SCALAR_SIZE }).notNull(),
    memory: bigint({ mode: 'number' }).notNull(),
    disk: bigint({ mode: 'number' }).notNull(),
    types: jsonb()
      .default({
        postgres: { enabled: true, public_host: null, public_port: null },
        mariadb: { enabled: true, public_host: null, public_port: null },
        mongodb: { enabled: true, public_host: null, public_port: null },
        redis: { enabled: true, public_host: null, public_port: null },
        clickhouse: { enabled: true, public_host: null, public_port: null },
      })
      .notNull(),
    token: bytea().notNull(),
    created: timestamp().defaultNow().notNull(),
  },
  (cols) => [
    index('database_agent_hosts_backup_configuration_uuid_idx').on(cols.backup_configuration_uuid),
    uniqueIndex('database_agent_hosts_name_idx').on(cols.name),
    uniqueIndex('database_agent_hosts_token_idx').on(cols.token),
  ],
);

export const locationDatabaseAgentHostsTable = pgTable(
  'location_database_agent_hosts',
  {
    location_uuid: uuid()
      .references(() => locationsTable.uuid, { onDelete: 'cascade' })
      .notNull(),
    database_agent_host_uuid: uuid()
      .references(() => databaseAgentHostsTable.uuid, { onDelete: 'cascade' })
      .notNull(),
    created: timestamp().defaultNow().notNull(),
  },
  (cols) => [
    primaryKey({
      name: 'location_database_agent_hosts_pk',
      columns: [cols.location_uuid, cols.database_agent_host_uuid],
    }),
    index('location_database_agent_hosts_location_uuid_idx').on(cols.location_uuid),
    index('location_database_agent_hosts_database_agent_host_uuid_idx').on(cols.database_agent_host_uuid),
  ],
);

export const nodeDatabaseAgentHostsTable = pgTable(
  'node_database_agent_hosts',
  {
    node_uuid: uuid()
      .references(() => nodesTable.uuid, { onDelete: 'cascade' })
      .notNull(),
    database_agent_host_uuid: uuid()
      .references(() => databaseAgentHostsTable.uuid, { onDelete: 'cascade' })
      .notNull(),
    created: timestamp().defaultNow().notNull(),
  },
  (cols) => [
    primaryKey({
      name: 'node_database_agent_hosts_pk',
      columns: [cols.node_uuid, cols.database_agent_host_uuid],
    }),
    index('node_database_agent_hosts_node_uuid_idx').on(cols.node_uuid),
    index('node_database_agent_hosts_database_agent_host_uuid_idx').on(cols.database_agent_host_uuid),
  ],
);

export const databaseAgentTemplatesTable = pgTable(
  'database_agent_templates',
  {
    uuid: uuid()
      .default(sql`gen_random_uuid()`)
      .primaryKey()
      .notNull(),
    name: varchar({ length: 255 * UTF8_MAX_SCALAR_SIZE }).notNull(),
    description: text(),
    type: databaseAgentTypeEnum().notNull(),
    deployment_enabled: boolean().default(false).notNull(),
    docker_images: json().notNull(),
    env: json().notNull(),
    image_uid: integer().notNull(),
    image_gid: integer().notNull(),
    cmd: text().array(),
    volumes: json().notNull(),
    socket_path: varchar({ length: 255 * UTF8_MAX_SCALAR_SIZE }).notNull(),
    control_socket_path: varchar({ length: 255 * UTF8_MAX_SCALAR_SIZE }),
    memory: bigint({ mode: 'number' }).notNull(),
    swap: bigint({ mode: 'number' }).notNull(),
    disk: bigint({ mode: 'number' }).notNull(),
    io_weight: smallint(),
    cpu: integer().notNull(),
    version: integer().default(1).notNull(),
    created: timestamp().defaultNow().notNull(),
  },
  (cols) => [uniqueIndex('database_agent_templates_name_idx').on(cols.name)],
);

export const serversTable = pgTable(
  'servers',
  {
    uuid: uuid().primaryKey().notNull(),
    uuid_short: integer().notNull(),
    external_id: varchar({ length: 255 * UTF8_MAX_SCALAR_SIZE }),
    allocation_uuid: uuid().references((): PgColumn => serverAllocationsTable.uuid, { onDelete: 'set null' }),
    destination_allocation_uuid: uuid().references((): PgColumn => serverAllocationsTable.uuid, {
      onDelete: 'set null',
    }),
    node_uuid: uuid()
      .references(() => nodesTable.uuid)
      .notNull(),
    destination_node_uuid: uuid().references(() => nodesTable.uuid),
    destination_variables: jsonb(),
    owner_uuid: uuid()
      .references(() => usersTable.uuid)
      .notNull(),
    team_uuid: uuid().references(() => teamsTable.uuid, { onDelete: 'set null' }),
    egg_uuid: uuid()
      .references(() => nestEggsTable.uuid)
      .notNull(),
    backup_configuration_uuid: uuid().references(() => backupConfigurationsTable.uuid, { onDelete: 'set null' }),
    name: varchar({ length: 255 * UTF8_MAX_SCALAR_SIZE }).notNull(),
    description: text(),
    status: serverStatusEnum(),
    suspended: boolean().default(false).notNull(),
    memory: bigint({ mode: 'number' }).notNull(),
    memory_overhead: bigint({ mode: 'number' }).default(0).notNull(),
    swap: bigint({ mode: 'number' }).notNull(),
    disk: bigint({ mode: 'number' }).notNull(),
    bandwidth_upload: bigint({ mode: 'number' }).default(0).notNull(),
    bandwidth_download: bigint({ mode: 'number' }).default(0).notNull(),
    io_weight: smallint(),
    cpu: integer().notNull(),
    pinned_cpus: smallint().array().notNull(),
    startup: text().notNull(),
    image: varchar({ length: 255 }).notNull(),
    labels: json().default({}).notNull(),
    auto_kill: jsonb().default({ enabled: false, seconds: 30 }).notNull(),
    auto_start_behavior: serverAutoStartBehaviorEnum().default('UNLESS_STOPPED').notNull(),
    timezone: varchar({ length: 255 }),
    trash: jsonb(),
    hugepages_passthrough_enabled: boolean().default(false).notNull(),
    kvm_passthrough_enabled: boolean().default(false).notNull(),
    allocation_limit: integer().default(0).notNull(),
    database_limit: integer().default(0).notNull(),
    backup_limit: integer().default(0).notNull(),
    schedule_limit: integer().default(0).notNull(),
    created: timestamp().defaultNow().notNull(),
  },
  (cols) => [
    foreignKey({
      columns: [cols.team_uuid, cols.owner_uuid],
      foreignColumns: [teamsTable.uuid, teamsTable.owner_uuid],
    }),
    index('servers_external_id_idx').on(cols.external_id),
    index('servers_allocation_uuid_idx').on(cols.allocation_uuid),
    index('servers_node_uuid_idx').on(cols.node_uuid),
    index('servers_destination_node_uuid_idx').on(cols.destination_node_uuid),
    index('servers_owner_uuid_idx').on(cols.owner_uuid),
    index('servers_team_uuid_idx').on(cols.team_uuid),
    index('servers_egg_uuid_idx').on(cols.egg_uuid),
    index('servers_backup_configuration_uuid_idx').on(cols.backup_configuration_uuid),
    uniqueIndex('servers_uuid_short_idx').on(cols.uuid_short),
    index('servers_created_idx').on(cols.created),
  ],
);

export const serverAllocationsTable = pgTable(
  'server_allocations',
  {
    uuid: uuid()
      .default(sql`gen_random_uuid()`)
      .primaryKey()
      .notNull(),
    server_uuid: uuid()
      .references(() => serversTable.uuid, { onDelete: 'cascade' })
      .notNull(),
    allocation_uuid: uuid()
      .references(() => nodeAllocationsTable.uuid, { onDelete: 'cascade' })
      .notNull(),
    notes: text(),
    created: timestamp().defaultNow().notNull(),
  },
  (cols) => [
    index('server_allocations_server_uuid_idx').on(cols.server_uuid),
    uniqueIndex('server_allocations_allocation_uuid_idx').on(cols.allocation_uuid),
  ],
);

export const tunnelEpochSequence = pgSequence('tunnel_epoch');

export const nodeTunnelsTable = pgTable('node_tunnels', {
  node_uuid: uuid()
    .references(() => nodesTable.uuid, { onDelete: 'cascade' })
    .primaryKey()
    .notNull(),
  host: varchar({ length: 255 * UTF8_MAX_SCALAR_SIZE }).notNull(),
  port: integer().default(7100).notNull(),
  cert_sha256: bytea(),
  created: timestamp().defaultNow().notNull(),
});

export const serverTunnelsTable = pgTable(
  'server_tunnels',
  {
    server_uuid: uuid()
      .references(() => serversTable.uuid, { onDelete: 'cascade' })
      .primaryKey()
      .notNull(),
    idx: integer().notNull(),
    name: varchar({ length: 63 }).notNull(),
    created: timestamp().defaultNow().notNull(),
  },
  (cols) => [
    uniqueIndex('server_tunnels_idx_idx').on(cols.idx),
    uniqueIndex('server_tunnels_server_uuid_name_idx').on(cols.server_uuid, cols.name),
  ],
);

export const serverTunnelPortsTable = pgTable(
  'server_tunnel_ports',
  {
    server_uuid: uuid()
      .references(() => serverTunnelsTable.server_uuid, { onDelete: 'cascade' })
      .notNull(),
    port: integer().notNull(),
    protocols: tunnelProtocolEnum().array().notNull(),
    created: timestamp().defaultNow().notNull(),
  },
  (cols) => [
    primaryKey({ name: 'server_tunnel_ports_pk', columns: [cols.server_uuid, cols.port] }),
    index('server_tunnel_ports_server_uuid_idx').on(cols.server_uuid),
  ],
);

export const serverTunnelConnectionsTable = pgTable(
  'server_tunnel_connections',
  {
    src_server_uuid: uuid()
      .references(() => serverTunnelsTable.server_uuid, { onDelete: 'cascade' })
      .notNull(),
    dst_server_uuid: uuid().notNull(),
    dst_name: varchar({ length: 63 }).notNull(),
    created: timestamp().defaultNow().notNull(),
  },
  (cols) => [
    primaryKey({ name: 'server_tunnel_connections_pk', columns: [cols.src_server_uuid, cols.dst_server_uuid] }),
    foreignKey({
      columns: [cols.dst_server_uuid, cols.dst_name],
      foreignColumns: [serverTunnelsTable.server_uuid, serverTunnelsTable.name],
    })
      .onUpdate('cascade')
      .onDelete('cascade'),
    uniqueIndex('server_tunnel_connections_src_server_uuid_dst_name_idx').on(cols.src_server_uuid, cols.dst_name),
    index('server_tunnel_connections_src_server_uuid_idx').on(cols.src_server_uuid),
    index('server_tunnel_connections_dst_server_uuid_idx').on(cols.dst_server_uuid),
  ],
);

export const serverFirewallsTable = pgTable('server_firewalls', {
  server_uuid: uuid()
    .references(() => serversTable.uuid, { onDelete: 'cascade' })
    .primaryKey()
    .notNull(),
  rules: jsonb().notNull(),
});

export const serverSubusersTable = pgTable(
  'server_subusers',
  {
    server_uuid: uuid()
      .references(() => serversTable.uuid, { onDelete: 'cascade' })
      .notNull(),
    user_uuid: uuid()
      .references(() => usersTable.uuid, { onDelete: 'cascade' })
      .notNull(),
    permissions: varchar({ length: 64 }).array().notNull(),
    ignored_files: text().array().notNull(),
    created: timestamp().defaultNow().notNull(),
  },
  (cols) => [
    primaryKey({ name: 'server_subusers_pk', columns: [cols.server_uuid, cols.user_uuid] }),
    index('server_subusers_server_uuid_idx').on(cols.server_uuid),
    index('server_subusers_user_uuid_idx').on(cols.user_uuid),
  ],
);

export const serverActivitiesTable = pgTable(
  'server_activities',
  {
    server_uuid: uuid()
      .references(() => serversTable.uuid, { onDelete: 'cascade' })
      .notNull(),
    user_uuid: uuid().references(() => usersTable.uuid, { onDelete: 'set null' }),
    impersonator_uuid: uuid().references(() => usersTable.uuid, { onDelete: 'set null' }),
    api_key_uuid: uuid().references(() => userApiKeysTable.uuid, { onDelete: 'set null' }),
    schedule_uuid: uuid().references(() => serverSchedulesTable.uuid, { onDelete: 'set null' }),
    event: varchar({ length: 255 }).notNull(),
    ip: inet(),
    data: jsonb().notNull(),
    created: timestamp().defaultNow().notNull(),
  },
  (cols) => [
    index('server_activities_server_uuid_created_idx').on(cols.server_uuid, cols.created),
    index('server_activities_impersonator_uuid_idx').on(cols.impersonator_uuid),
    index('server_activities_api_key_uuid_idx').on(cols.api_key_uuid),
    index('server_activities_schedule_uuid_idx').on(cols.schedule_uuid),
    index('server_activities_created_idx').on(cols.created),
    index('server_activities_user_uuid_created_idx').on(cols.user_uuid, cols.created),
  ],
);

export const serverVariablesTable = pgTable(
  'server_variables',
  {
    server_uuid: uuid()
      .references(() => serversTable.uuid, { onDelete: 'cascade' })
      .notNull(),
    variable_uuid: uuid()
      .references(() => nestEggVariablesTable.uuid, { onDelete: 'cascade' })
      .notNull(),
    value: text().notNull(),
    created: timestamp().defaultNow().notNull(),
  },
  (cols) => [
    primaryKey({ name: 'server_variables_pk', columns: [cols.server_uuid, cols.variable_uuid] }),
    index('server_variables_server_uuid_idx').on(cols.server_uuid),
    index('server_variables_variable_uuid_idx').on(cols.variable_uuid),
  ],
);

export const serverMountsTable = pgTable(
  'server_mounts',
  {
    server_uuid: uuid()
      .references(() => serversTable.uuid, { onDelete: 'cascade' })
      .notNull(),
    mount_uuid: uuid()
      .references(() => mountsTable.uuid, { onDelete: 'cascade' })
      .notNull(),
    created: timestamp().defaultNow().notNull(),
  },
  (cols) => [
    primaryKey({ name: 'server_mounts_pk', columns: [cols.server_uuid, cols.mount_uuid] }),
    index('server_mounts_server_uuid_idx').on(cols.server_uuid),
    index('server_mounts_mount_uuid_idx').on(cols.mount_uuid),
  ],
);

export const serverDevicesTable = pgTable(
  'server_devices',
  {
    server_uuid: uuid()
      .references(() => serversTable.uuid, { onDelete: 'cascade' })
      .notNull(),
    device_uuid: uuid()
      .references(() => devicesTable.uuid, { onDelete: 'cascade' })
      .notNull(),
    created: timestamp().defaultNow().notNull(),
  },
  (cols) => [
    primaryKey({ name: 'server_devices_pk', columns: [cols.server_uuid, cols.device_uuid] }),
    index('server_devices_server_uuid_idx').on(cols.server_uuid),
    index('server_devices_device_uuid_idx').on(cols.device_uuid),
  ],
);

export const serverBackupGroupsTable = pgTable(
  'server_backup_groups',
  {
    uuid: uuid()
      .default(sql`gen_random_uuid()`)
      .primaryKey()
      .notNull(),
    server_uuid: uuid()
      .references(() => serversTable.uuid, { onDelete: 'cascade' })
      .notNull(),
    name: varchar({ length: 255 * UTF8_MAX_SCALAR_SIZE }).notNull(),
    order_: smallint().default(0).notNull(),
    retention: jsonb().default({ count: 0, days: 0, daily: 0, weekly: 0, monthly: 0, yearly: 0 }).notNull(),
    created: timestamp().defaultNow().notNull(),
  },
  (cols) => [
    index('server_backup_groups_server_uuid_idx').on(cols.server_uuid),
    uniqueIndex('server_backup_groups_server_uuid_name_idx').on(cols.server_uuid, cols.name),
  ],
);

export const serverBackupsTable = pgTable(
  'server_backups',
  {
    uuid: uuid()
      .default(sql`gen_random_uuid()`)
      .primaryKey()
      .notNull(),
    server_uuid: uuid().references(() => serversTable.uuid, { onDelete: 'set null' }),
    node_uuid: uuid()
      .references(() => nodesTable.uuid, { onDelete: 'cascade' })
      .notNull(),
    backup_configuration_uuid: uuid().references(() => backupConfigurationsTable.uuid, { onDelete: 'set null' }),
    backup_group_uuid: uuid().references(() => serverBackupGroupsTable.uuid, { onDelete: 'set null' }),
    system_backup_policy_uuid: uuid().references(() => systemBackupPoliciesTable.uuid, { onDelete: 'set null' }),
    database_instance_uuid: uuid().references(() => serverDatabaseInstancesTable.uuid, { onDelete: 'set null' }),
    database_type: databaseAgentTypeEnum(),
    kind: serverBackupKindEnum().default('SERVER').notNull(),
    name: varchar({ length: 255 * UTF8_MAX_SCALAR_SIZE }).notNull(),
    successful: boolean().default(false).notNull(),
    browsable: boolean().default(false).notNull(),
    streaming: boolean().default(false).notNull(),
    shared: boolean().default(false).notNull(),
    locked: boolean().default(false).notNull(),
    ignored_files: text().array().notNull(),
    checksum: varchar({ length: 255 }),
    bytes: bigint({ mode: 'number' }).default(0).notNull(),
    files: bigint({ mode: 'number' }).default(0).notNull(),
    disk: backupDiskEnum().notNull(),
    metadata: jsonb().default({}).notNull(),
    upload_id: text(),
    upload_path: text(),
    completed: timestamp(),
    deleting: timestamp(),
    deletion_retries: integer().default(0).notNull(),
    deleted: timestamp(),
    created: timestamp().defaultNow().notNull(),
  },
  (cols) => [
    index('server_backups_server_uuid_idx').on(cols.server_uuid),
    index('server_backups_node_uuid_idx').on(cols.node_uuid),
    index('server_backups_node_uuid_created_idx')
      .on(cols.node_uuid, cols.created)
      .where(sql`${cols.deleted} IS NULL`),
    index('server_backups_backup_configuration_uuid_idx').on(cols.backup_configuration_uuid),
    index('server_backups_backup_group_uuid_idx').on(cols.backup_group_uuid),
    index('server_backups_system_backup_policy_uuid_idx').on(cols.system_backup_policy_uuid),
    index('server_backups_policy_uuid_server_uuid_created_idx')
      .on(cols.system_backup_policy_uuid, cols.server_uuid, cols.created)
      .where(sql`${cols.system_backup_policy_uuid} IS NOT NULL`),
    index('server_backups_policy_uuid_database_instance_uuid_created_idx')
      .on(cols.system_backup_policy_uuid, cols.database_instance_uuid, cols.created)
      .where(sql`${cols.system_backup_policy_uuid} IS NOT NULL AND ${cols.database_instance_uuid} IS NOT NULL`),
    index('server_backups_database_instance_uuid_idx').on(cols.database_instance_uuid),
    index('server_backups_successful_idx').on(cols.successful),
    index('server_backups_deleting_idx').on(cols.deleting),
    check('server_backups_kind_database_type_check', sql`(${cols.kind} = 'SERVER') = (${cols.database_type} IS NULL)`),
  ],
);

export const serverDatabasesTable = pgTable(
  'server_databases',
  {
    uuid: uuid()
      .default(sql`gen_random_uuid()`)
      .primaryKey()
      .notNull(),
    server_uuid: uuid()
      .references(() => serversTable.uuid)
      .notNull(),
    database_host_uuid: uuid()
      .references(() => databaseHostsTable.uuid)
      .notNull(),
    name: varchar({ length: 31 * UTF8_MAX_SCALAR_SIZE }).notNull(),
    locked: boolean().default(false).notNull(),
    username: varchar({ length: 20 }).notNull(),
    password: bytea().notNull(),
    created: timestamp().defaultNow().notNull(),
  },
  (cols) => [
    index('server_databases_server_uuid_idx').on(cols.server_uuid),
    index('server_databases_database_host_uuid_idx').on(cols.database_host_uuid),
    uniqueIndex('server_databases_server_uuid_database_idx').on(cols.server_uuid, cols.name),
  ],
);

export const serverDatabaseInstancesTable = pgTable(
  'server_database_instances',
  {
    uuid: uuid().primaryKey().notNull(),
    server_uuid: uuid()
      .references(() => serversTable.uuid)
      .notNull(),
    database_agent_host_uuid: uuid()
      .references(() => databaseAgentHostsTable.uuid)
      .notNull(),
    database_agent_template_uuid: uuid().references(() => databaseAgentTemplatesTable.uuid, {
      onDelete: 'set null',
    }),
    type: databaseAgentTypeEnum().notNull(),
    name: varchar({ length: 31 * UTF8_MAX_SCALAR_SIZE }).notNull(),
    status: serverDatabaseInstanceStatusEnum(),
    locked: boolean().default(false).notNull(),
    template_version: integer(),
    image: text(),
    env: json(),
    memory: bigint({ mode: 'number' }),
    swap: bigint({ mode: 'number' }),
    disk: bigint({ mode: 'number' }),
    io_weight: smallint(),
    cpu: integer(),
    created: timestamp().defaultNow().notNull(),
  },
  (cols) => [
    index('server_database_instances_server_uuid_idx').on(cols.server_uuid),
    index('server_database_instances_database_agent_host_uuid_idx').on(cols.database_agent_host_uuid),
    uniqueIndex('server_database_instances_server_uuid_name_idx').on(cols.server_uuid, cols.name),
  ],
);

export const serverSchedulesTable = pgTable(
  'server_schedules',
  {
    uuid: uuid()
      .default(sql`gen_random_uuid()`)
      .primaryKey()
      .notNull(),
    server_uuid: uuid()
      .references(() => serversTable.uuid, { onDelete: 'cascade' })
      .notNull(),
    name: varchar({ length: 255 * UTF8_MAX_SCALAR_SIZE }).notNull(),
    enabled: boolean().notNull(),
    triggers: jsonb().notNull(),
    condition: jsonb().notNull(),
    last_run: timestamp(),
    last_failure: timestamp(),
    created: timestamp().defaultNow().notNull(),
  },
  (cols) => [
    index('server_schedules_server_uuid_idx').on(cols.server_uuid),
    index('server_schedules_enabled_idx').on(cols.enabled),
    uniqueIndex('server_schedules_server_uuid_name_idx').on(cols.server_uuid, cols.name),
  ],
);

export const serverScheduleStepsTable = pgTable(
  'server_schedule_steps',
  {
    uuid: uuid()
      .default(sql`gen_random_uuid()`)
      .primaryKey()
      .notNull(),
    schedule_uuid: uuid()
      .references(() => serverSchedulesTable.uuid, { onDelete: 'cascade' })
      .notNull(),
    action: jsonb().notNull(),
    order_: smallint().default(0).notNull(),
    error: text(),
    created: timestamp().defaultNow().notNull(),
  },
  (cols) => [index('server_schedule_steps_schedule_uuid_idx').on(cols.schedule_uuid)],
);
