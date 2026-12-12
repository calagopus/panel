use indexmap::IndexMap;
use serde::Serialize;
use std::{collections::HashSet, sync::LazyLock};
use utoipa::ToSchema;

#[derive(ToSchema, Serialize, Clone)]
pub struct PermissionGroup {
    pub description: &'static str,
    pub permissions: IndexMap<&'static str, &'static str>,
}

impl PermissionGroup {
    pub fn add_permission(&mut self, key: &'static str, description: &'static str) {
        self.permissions.insert(key, description);
    }
}

pub(crate) fn flatten_permissions(
    map: &IndexMap<&'static str, PermissionGroup>,
) -> HashSet<String> {
    map.iter()
        .flat_map(|(key, group)| {
            group
                .permissions
                .keys()
                .map(move |permission| format!("{key}.{permission}"))
        })
        .collect()
}

#[derive(ToSchema, Serialize)]
pub struct PermissionMap {
    #[serde(skip)]
    list: HashSet<String>,
    #[serde(skip)]
    inert: HashSet<String>,
    #[serde(flatten)]
    map: IndexMap<&'static str, PermissionGroup>,
}

impl PermissionMap {
    pub(crate) fn new() -> Self {
        Self {
            list: HashSet::new(),
            inert: HashSet::new(),
            map: IndexMap::new(),
        }
    }

    pub(crate) fn replace(&mut self, map: IndexMap<&'static str, PermissionGroup>) {
        self.list = flatten_permissions(&map);
        self.map = map;
    }

    /// Marks permissions as valid without listing them, used for permissions belonging to
    /// disabled extensions. They stay grantable so re-enabling the extension restores them,
    /// but they are not offered anywhere since nothing checks them while the extension is off.
    pub(crate) fn set_inert(&mut self, inert: HashSet<String>) {
        self.inert = inert;
    }

    #[inline]
    pub fn list(&self) -> &HashSet<String> {
        &self.list
    }

    pub fn validate_permissions(
        &self,
        permissions: &[compact_str::CompactString],
    ) -> Result<(), garde::Error> {
        for permission in permissions {
            if !self.list().contains(&**permission) && !self.inert.contains(&**permission) {
                return Err(garde::Error::new(compact_str::format_compact!(
                    "invalid permission: {permission}"
                )));
            }
        }

        Ok(())
    }
}

pub(crate) static BASE_USER_PERMISSIONS: LazyLock<IndexMap<&'static str, PermissionGroup>> =
    LazyLock::new(|| {
        IndexMap::from([
            (
                "account",
                PermissionGroup {
                    description: "Permissions that control the ability to change account settings.",
                    permissions: IndexMap::from([
                        (
                            "infos",
                            "Allows changing the account's basic account information.",
                        ),
                        ("email", "Allows changing the account's email address."),
                        ("password", "Allows changing the account's password."),
                        (
                            "password-login",
                            "Allows enabling and disabling password login for the account.",
                        ),
                        (
                            "two-factor",
                            "Allows adding and removing two-factor authentication.",
                        ),
                        (
                            "avatar",
                            "Allows updating and removing the account's avatar.",
                        ),
                    ]),
                },
            ),
            (
                "servers",
                PermissionGroup {
                    description: "Permissions that control the ability to list servers and manage server groups.",
                    permissions: IndexMap::from([
                        ("create", "Allows creating new server groups."),
                        ("read", "Allows viewing servers and server groups."),
                        ("update", "Allows modifying server groups."),
                        ("delete", "Allows deleting server groups."),
                    ]),
                },
            ),
            (
                "teams",
                PermissionGroup {
                    description: "Permissions that control the ability to manage teams the account owns or is a member of. What can be changed inside a team still depends on the preset and management held in it.",
                    permissions: IndexMap::from([
                        ("create", "Allows creating new teams."),
                        (
                            "read",
                            "Allows viewing teams, their presets, members, servers and activity.",
                        ),
                        (
                            "update",
                            "Allows modifying teams, their presets, members and servers.",
                        ),
                        ("delete", "Allows deleting teams."),
                        (
                            "membership",
                            "Allows accepting or declining team invites and leaving teams.",
                        ),
                    ]),
                },
            ),
            (
                "api-keys",
                PermissionGroup {
                    description: "Permissions that control the ability to manage API keys on an account. API keys can never edit themselves or assign permissions they do not have.",
                    permissions: IndexMap::from([
                        ("create", "Allows creating new API keys."),
                        ("read", "Allows viewing API keys and their permissions."),
                        ("update", "Allows modifying other API keys."),
                        ("delete", "Allows deleting API keys."),
                        ("recreate", "Allows recreating API keys."),
                    ]),
                },
            ),
            (
                "security-keys",
                PermissionGroup {
                    description: "Permissions that control the ability to manage security keys on an account.",
                    permissions: IndexMap::from([
                        ("create", "Allows creating new security keys."),
                        ("read", "Allows viewing security keys."),
                        ("update", "Allows modifying security keys."),
                        ("delete", "Allows deleting security keys."),
                    ]),
                },
            ),
            (
                "ssh-keys",
                PermissionGroup {
                    description: "Permissions that control the ability to manage SSH keys on an account.",
                    permissions: IndexMap::from([
                        ("create", "Allows creating or importing new SSH keys."),
                        ("read", "Allows viewing SSH keys."),
                        ("update", "Allows modifying other SSH keys."),
                        ("delete", "Allows deleting SSH keys."),
                    ]),
                },
            ),
            (
                "oauth-links",
                PermissionGroup {
                    description: "Permissions that control the ability to manage OAuth links on an account.",
                    permissions: IndexMap::from([
                        ("create", "Allows creating new OAuth links."),
                        ("read", "Allows viewing OAuth links."),
                        ("delete", "Allows deleting OAuth links."),
                    ]),
                },
            ),
            (
                "command-snippets",
                PermissionGroup {
                    description: "Permissions that control the ability to manage command snippets on an account.",
                    permissions: IndexMap::from([
                        ("create", "Allows creating new command snippets."),
                        ("read", "Allows viewing command snippets."),
                        ("update", "Allows modifying command snippets."),
                        ("delete", "Allows deleting command snippets."),
                    ]),
                },
            ),
            (
                "sessions",
                PermissionGroup {
                    description: "Permissions that control the ability to manage sessions on an account.",
                    permissions: IndexMap::from([
                        ("read", "Allows viewing sessions and their IP addresses."),
                        ("delete", "Allows deleting sessions."),
                    ]),
                },
            ),
            (
                "settings",
                PermissionGroup {
                    description: "Permissions that control the ability to manage synced user settings on an account.",
                    permissions: IndexMap::from([
                        ("read", "Allows viewing the account's synced user settings."),
                        (
                            "update",
                            "Allows modifying the account's synced user settings.",
                        ),
                    ]),
                },
            ),
            (
                "activity",
                PermissionGroup {
                    description: "Permissions that control the ability to view the activity log on an account.",
                    permissions: IndexMap::from([(
                        "read",
                        "Allows viewing the account's activity logs.",
                    )]),
                },
            ),
        ])
    });

pub(crate) static USER_PERMISSIONS: LazyLock<parking_lot::RwLock<PermissionMap>> =
    LazyLock::new(|| parking_lot::RwLock::new(PermissionMap::new()));

#[inline]
pub fn get_user_permissions() -> parking_lot::RwLockReadGuard<'static, PermissionMap> {
    USER_PERMISSIONS.read()
}

#[inline]
pub fn validate_user_permissions(
    permissions: &[compact_str::CompactString],
    _context: &(),
) -> Result<(), garde::Error> {
    get_user_permissions().validate_permissions(permissions)
}

pub(crate) static BASE_ADMIN_PERMISSIONS: LazyLock<IndexMap<&'static str, PermissionGroup>> =
    LazyLock::new(|| {
        IndexMap::from([
            (
                "stats",
                PermissionGroup {
                    description: "Permissions that control the ability to view stats for the panel.",
                    permissions: IndexMap::from([("read", "Allows viewing panel statistics.")]),
                },
            ),
            (
                "settings",
                PermissionGroup {
                    description: "Permissions that control the ability to manage settings for the panel.",
                    permissions: IndexMap::from([
                        ("read", "Allows viewing panel settings and secrets."),
                        ("update", "Allows modifying panel settings and secrets."),
                    ]),
                },
            ),
            (
                "email-templates",
                PermissionGroup {
                    description: "Permissions that control the ability to manage email templates and variables for the panel.",
                    permissions: IndexMap::from([
                        ("read", "Allows viewing email templates and variables."),
                        ("update", "Allows modifying email templates and variables."),
                    ]),
                },
            ),
            (
                "extensions",
                PermissionGroup {
                    description: "Permissions that control the ability to manage extensions for the panel.",
                    permissions: IndexMap::from([
                        ("read", "Allows viewing panel extensions."),
                        (
                            "manage",
                            "Allows managing extension settings. Installing, updating, rebuilding, and removing panel extensions additionally requires an unrestricted administrator.",
                        ),
                    ]),
                },
            ),
            (
                "announcements",
                PermissionGroup {
                    description: "Permissions that control the ability to manage announcements for the panel.",
                    permissions: IndexMap::from([
                        ("create", "Allows creating new announcements."),
                        ("read", "Allows viewing announcements."),
                        ("update", "Allows modifying announcements."),
                        ("delete", "Allows deleting announcements."),
                    ]),
                },
            ),
            (
                "assets",
                PermissionGroup {
                    description: "Permissions that control the ability to manage assets for the panel.",
                    permissions: IndexMap::from([
                        ("read", "Allows viewing panel assets."),
                        ("upload", "Allows creating and modifying assets."),
                        ("delete", "Allows deleting panel assets."),
                    ]),
                },
            ),
            (
                "users",
                PermissionGroup {
                    description: "Permissions that control the ability to manage users for the panel.",
                    permissions: IndexMap::from([
                        ("create", "Allows creating new users."),
                        ("read", "Allows viewing users."),
                        ("update", "Allows modifying users."),
                        (
                            "disable-two-factor",
                            "Allows removing two-factor authentication from users.",
                        ),
                        ("delete", "Allows deleting users."),
                        (
                            "email",
                            "Allows sending email actions to users, such as password resets, and marking a user's email as verified.",
                        ),
                        ("activity", "Allows viewing a user's activity log."),
                        (
                            "oauth-links",
                            "Allows viewing and managing a user's OAuth links.",
                        ),
                        ("impersonate", "Allows impersonating other users."),
                    ]),
                },
            ),
            (
                "roles",
                PermissionGroup {
                    description: "Permissions that control the ability to manage roles for the panel.",
                    permissions: IndexMap::from([
                        ("create", "Allows creating new roles."),
                        ("read", "Allows viewing roles."),
                        ("update", "Allows modifying roles."),
                        ("delete", "Allows deleting roles."),
                    ]),
                },
            ),
            (
                "teams",
                PermissionGroup {
                    description: "Permissions that control the ability to manage the teams of users for the panel.",
                    permissions: IndexMap::from([
                        ("create", "Allows creating new teams."),
                        ("read", "Allows viewing teams and their presets."),
                        (
                            "update",
                            "Allows modifying teams, adding and removing their members and attaching and detaching their servers.",
                        ),
                        ("delete", "Allows deleting teams."),
                        ("activity", "Allows viewing a team's activity log."),
                    ]),
                },
            ),
            (
                "locations",
                PermissionGroup {
                    description: "Permissions that control the ability to manage locations for the panel.",
                    permissions: IndexMap::from([
                        ("create", "Allows creating new locations."),
                        ("read", "Allows viewing locations."),
                        ("update", "Allows modifying locations."),
                        ("delete", "Allows deleting locations."),
                        (
                            "database-hosts",
                            "Allows viewing and managing a location's database hosts.",
                        ),
                        (
                            "database-agent-hosts",
                            "Allows viewing and managing a location's database agent hosts.",
                        ),
                    ]),
                },
            ),
            (
                "backup-configurations",
                PermissionGroup {
                    description: "Permissions that control the ability to manage backup configurations for the panel.",
                    permissions: IndexMap::from([
                        ("create", "Allows creating new backup configurations."),
                        (
                            "read",
                            "Allows viewing backup configurations and their passwords.",
                        ),
                        (
                            "update",
                            "Allows modifying backup configurations and their passwords.",
                        ),
                        ("delete", "Allows deleting backup configurations."),
                        (
                            "backups",
                            "Allows viewing backups associated with a backup configuration.",
                        ),
                    ]),
                },
            ),
            (
                "system-backup-policies",
                PermissionGroup {
                    description: "Permissions that control the ability to manage system backup policies for the panel.",
                    permissions: IndexMap::from([
                        ("create", "Allows creating new system backup policies."),
                        ("read", "Allows viewing system backup policies."),
                        (
                            "update",
                            "Allows modifying system backup policies and their attached nodes, database agent hosts, locations and servers.",
                        ),
                        ("delete", "Allows deleting system backup policies."),
                        (
                            "backups",
                            "Allows viewing backups associated with a system backup policy.",
                        ),
                    ]),
                },
            ),
            (
                "nodes",
                PermissionGroup {
                    description: "Permissions that control the ability to manage nodes for the panel.",
                    permissions: IndexMap::from([
                        ("create", "Allows creating new nodes."),
                        ("read", "Allows viewing nodes."),
                        ("update", "Allows modifying nodes."),
                        ("delete", "Allows deleting nodes."),
                        ("read-token", "Allows viewing a node's token."),
                        ("reset-token", "Allows resetting a node's token."),
                        (
                            "upgrade",
                            "Allows upgrading a node's wings to a newer release.",
                        ),
                        (
                            "allocations",
                            "Allows viewing and managing a node's allocations.",
                        ),
                        ("mounts", "Allows viewing and managing a node's mounts."),
                        ("devices", "Allows viewing and managing a node's devices."),
                        (
                            "database-hosts",
                            "Allows viewing and managing a node's database hosts.",
                        ),
                        (
                            "database-agent-hosts",
                            "Allows viewing and managing a node's database agent hosts.",
                        ),
                        ("backups", "Allows viewing and managing a node's backups."),
                        (
                            "tunnel",
                            "Allows viewing and managing a node's private network membership.",
                        ),
                        ("power", "Allows executing mass-power actions on nodes."),
                        (
                            "transfers",
                            "Allows viewing and managing mass-server transfers between nodes.",
                        ),
                    ]),
                },
            ),
            (
                "servers",
                PermissionGroup {
                    description: "Permissions that control the ability to manage servers for the panel.",
                    permissions: IndexMap::from([
                        ("create", "Allows creating new servers."),
                        ("read", "Allows viewing servers."),
                        ("update", "Allows modifying servers."),
                        ("delete", "Allows deleting servers."),
                        (
                            "transfer",
                            "Allows transferring servers to other nodes or canceling ongoing transfers.",
                        ),
                        (
                            "allocations",
                            "Allows viewing and managing a server's allocations.",
                        ),
                        (
                            "variables",
                            "Allows viewing and managing a server's variables.",
                        ),
                        ("mounts", "Allows viewing and managing a server's mounts."),
                        ("devices", "Allows viewing and managing a server's devices."),
                    ]),
                },
            ),
            (
                "nests",
                PermissionGroup {
                    description: "Permissions that control the ability to manage nests for the panel.",
                    permissions: IndexMap::from([
                        ("create", "Allows creating new nests."),
                        ("read", "Allows viewing nests."),
                        ("update", "Allows modifying nests."),
                        ("delete", "Allows deleting nests."),
                    ]),
                },
            ),
            (
                "eggs",
                PermissionGroup {
                    description: "Permissions that control the ability to manage eggs for the panel.",
                    permissions: IndexMap::from([
                        ("create", "Allows creating and importing new eggs."),
                        ("read", "Allows viewing eggs."),
                        ("update", "Allows modifying eggs."),
                        ("delete", "Allows deleting eggs."),
                        ("mounts", "Allows viewing and managing an egg's mounts."),
                        ("devices", "Allows viewing and managing an egg's devices."),
                    ]),
                },
            ),
            (
                "egg-configurations",
                PermissionGroup {
                    description: "Permissions that control the ability to manage egg configurations for the panel.",
                    permissions: IndexMap::from([
                        ("create", "Allows creating new egg configurations."),
                        ("read", "Allows viewing egg configurations."),
                        ("update", "Allows modifying egg configurations."),
                        ("delete", "Allows deleting egg configurations."),
                    ]),
                },
            ),
            (
                "egg-repositories",
                PermissionGroup {
                    description: "Permissions that control the ability to manage egg repositories for the panel.",
                    permissions: IndexMap::from([
                        ("create", "Allows creating new egg repositories."),
                        ("read", "Allows viewing egg repositories."),
                        ("update", "Allows modifying egg repositories."),
                        ("delete", "Allows deleting egg repositories."),
                        (
                            "sync",
                            "Allows synchronizing egg repositories with their remote sources.",
                        ),
                    ]),
                },
            ),
            (
                "database-hosts",
                PermissionGroup {
                    description: "Permissions that control the ability to manage database hosts for the panel.",
                    permissions: IndexMap::from([
                        ("create", "Allows creating new database hosts."),
                        ("read", "Allows viewing database hosts."),
                        ("update", "Allows modifying database hosts."),
                        ("delete", "Allows deleting database hosts."),
                        ("test", "Allows testing database host connections."),
                    ]),
                },
            ),
            (
                "database-agent-hosts",
                PermissionGroup {
                    description: "Permissions that control the ability to manage database agent hosts for the panel.",
                    permissions: IndexMap::from([
                        ("create", "Allows creating new database agent hosts."),
                        ("read", "Allows viewing database agent hosts."),
                        ("update", "Allows modifying database agent hosts."),
                        ("delete", "Allows deleting database agent hosts."),
                        (
                            "read-token",
                            "Allows viewing a database agent host's token.",
                        ),
                        (
                            "reset-token",
                            "Allows resetting database agent host tokens.",
                        ),
                        (
                            "upgrade",
                            "Allows upgrading a database agent host to a newer release.",
                        ),
                        ("test", "Allows testing database agent host connections."),
                        (
                            "backups",
                            "Allows viewing backups associated with a database agent host.",
                        ),
                    ]),
                },
            ),
            (
                "database-agent-templates",
                PermissionGroup {
                    description: "Permissions that control the ability to manage database agent templates for the panel.",
                    permissions: IndexMap::from([
                        ("create", "Allows creating new database agent templates."),
                        ("read", "Allows viewing database agent templates."),
                        ("update", "Allows modifying database agent templates."),
                        ("delete", "Allows deleting database agent templates."),
                    ]),
                },
            ),
            (
                "oauth-providers",
                PermissionGroup {
                    description: "Permissions that control the ability to manage OAuth providers for the panel.",
                    permissions: IndexMap::from([
                        ("create", "Allows creating new OAuth providers."),
                        ("read", "Allows viewing OAuth providers."),
                        ("update", "Allows modifying OAuth providers."),
                        ("delete", "Allows deleting OAuth providers."),
                    ]),
                },
            ),
            (
                "admin-api-keys",
                PermissionGroup {
                    description: "Permissions that control the ability to manage admin API keys, which are not bound to a user.",
                    permissions: IndexMap::from([
                        ("create", "Allows creating new admin API keys."),
                        ("read", "Allows viewing admin API keys."),
                        ("update", "Allows modifying admin API keys."),
                        ("delete", "Allows deleting admin API keys."),
                        ("recreate", "Allows recreating the key of admin API keys."),
                    ]),
                },
            ),
            (
                "mounts",
                PermissionGroup {
                    description: "Permissions that control the ability to manage mounts for the panel.",
                    permissions: IndexMap::from([
                        ("create", "Allows creating new mounts."),
                        ("read", "Allows viewing mounts."),
                        ("update", "Allows modifying mounts."),
                        ("delete", "Allows deleting mounts."),
                    ]),
                },
            ),
            (
                "devices",
                PermissionGroup {
                    description: "Permissions that control the ability to manage devices for the panel.",
                    permissions: IndexMap::from([
                        ("create", "Allows creating new devices."),
                        ("read", "Allows viewing devices."),
                        ("update", "Allows modifying devices."),
                        ("delete", "Allows deleting devices."),
                    ]),
                },
            ),
            (
                "activity",
                PermissionGroup {
                    description: "Permissions that control the ability to view the activity log for all admin operations.",
                    permissions: IndexMap::from([(
                        "read",
                        "Allows viewing the activity logs for all admin operations.",
                    )]),
                },
            ),
        ])
    });

pub(crate) static ADMIN_PERMISSIONS: LazyLock<parking_lot::RwLock<PermissionMap>> =
    LazyLock::new(|| parking_lot::RwLock::new(PermissionMap::new()));

#[inline]
pub fn get_admin_permissions() -> parking_lot::RwLockReadGuard<'static, PermissionMap> {
    ADMIN_PERMISSIONS.read()
}

#[inline]
pub fn validate_admin_permissions(
    permissions: &[compact_str::CompactString],
    _context: &(),
) -> Result<(), garde::Error> {
    get_admin_permissions().validate_permissions(permissions)
}

pub(crate) static BASE_SERVER_PERMISSIONS: LazyLock<IndexMap<&'static str, PermissionGroup>> =
    LazyLock::new(|| {
        IndexMap::from([
            (
                "control",
                PermissionGroup {
                    description: "Permissions that control the ability to control the power state of a server, read the console, or send commands.",
                    permissions: IndexMap::from([
                        ("read-console", "Allows reading the server console logs."),
                        (
                            "delete-crashes",
                            "Allows deleting stored crash records and their console output.",
                        ),
                        (
                            "console",
                            "Allows sending commands to the server instance via the console.",
                        ),
                        ("start", "Allows starting the server if it is stopped."),
                        ("stop", "Allows stopping the server if it is running."),
                        (
                            "restart",
                            "Allows restarting the server. This permits starting the server if it is offline, but not placing it in a completely stopped state.",
                        ),
                    ]),
                },
            ),
            (
                "subusers",
                PermissionGroup {
                    description: "Permissions that control the ability to manage subusers of a server. Users can never edit their own account or assign permissions they do not have.",
                    permissions: IndexMap::from([
                        ("create", "Allows creating new subusers for the server."),
                        ("read", "Allows viewing subusers and their permissions."),
                        ("update", "Allows modifying other subusers."),
                        ("delete", "Allows deleting subusers from the server."),
                    ]),
                },
            ),
            (
                "files",
                PermissionGroup {
                    description: "Permissions that control the ability to modify the filesystem for this server.",
                    permissions: IndexMap::from([
                        (
                            "create",
                            "Allows creating additional files and folders via the panel or direct upload.",
                        ),
                        (
                            "read",
                            "Allows viewing the contents of a directory, but not reading or downloading individual files.",
                        ),
                        (
                            "read-content",
                            "Allows viewing the contents of a specific file. This also permits downloading files.",
                        ),
                        (
                            "update",
                            "Allows updating the contents of an existing file or directory.",
                        ),
                        (
                            "delete",
                            "Allows deleting files or directories, restoring them from the trash and emptying the trash.",
                        ),
                        (
                            "archive",
                            "Allows archiving the contents of a directory and decompressing files.",
                        ),
                        ("sftp", "Allows connecting via SFTP to manage files."),
                        (
                            "query-raw",
                            "Allows running arbitrary SQL against a SQLite database file on this server. This grants full read and write access to that file's contents, equivalent to reading and updating it directly.",
                        ),
                    ]),
                },
            ),
            (
                "backups",
                PermissionGroup {
                    description: "Permissions that control the ability to manage server backups.",
                    permissions: IndexMap::from([
                        ("create", "Allows creating new backups for the server."),
                        ("read", "Allows viewing existing backups."),
                        ("download", "Allows downloading backups."),
                        ("restore", "Allows restoring backups."),
                        ("update", "Allows updating existing backups."),
                        ("delete", "Allows deleting backups."),
                    ]),
                },
            ),
            (
                "backup-groups",
                PermissionGroup {
                    description: "Permissions that control the ability to manage server backup groups (retention policies).",
                    permissions: IndexMap::from([
                        ("create", "Allows creating new backup groups."),
                        ("read", "Allows viewing existing backup groups."),
                        ("update", "Allows updating existing backup groups."),
                        ("delete", "Allows deleting backup groups."),
                    ]),
                },
            ),
            (
                "schedules",
                PermissionGroup {
                    description: "Permissions that control the ability to manage server schedules.",
                    permissions: IndexMap::from([
                        ("create", "Allows creating new schedules."),
                        ("read", "Allows viewing existing schedules."),
                        ("update", "Allows updating existing schedules."),
                        ("delete", "Allows deleting schedules."),
                    ]),
                },
            ),
            (
                "allocations",
                PermissionGroup {
                    description: "Permissions that control the ability to modify the port allocations for this server.",
                    permissions: IndexMap::from([
                        (
                            "read",
                            "Allows viewing all allocations currently assigned to this server. Users with any level of access can always view the primary allocation.",
                        ),
                        (
                            "create",
                            "Allows assigning additional allocations to the server.",
                        ),
                        (
                            "update",
                            "Allows changing the primary server allocation and attaching notes to allocations.",
                        ),
                        ("delete", "Allows deleting allocations from the server."),
                    ]),
                },
            ),
            (
                "firewall",
                PermissionGroup {
                    description: "Permissions that control the ability to restrict which sources may reach this server's allocations.",
                    permissions: IndexMap::from([
                        ("read", "Allows viewing the firewall rules of the server."),
                        (
                            "update",
                            "Allows adding, reordering, modifying and removing firewall rules.",
                        ),
                    ]),
                },
            ),
            (
                "connections",
                PermissionGroup {
                    description: "Permissions that control the ability to connect this server privately to other servers, bypassing the public network.",
                    permissions: IndexMap::from([
                        (
                            "create",
                            "Allows putting the server on the private network and connecting it to another server.",
                        ),
                        (
                            "read",
                            "Allows viewing the server's private network membership, its connections and the ports it offers them.",
                        ),
                        (
                            "update",
                            "Allows changing the server's hostname and which ports it offers to the servers connected to it.",
                        ),
                        (
                            "delete",
                            "Allows removing one of the server's connections, and taking the server off the private network.",
                        ),
                    ]),
                },
            ),
            (
                "startup",
                PermissionGroup {
                    description: "Permissions that control the ability to view and modify this server's startup parameters.",
                    permissions: IndexMap::from([
                        (
                            "read",
                            "Allows viewing the startup variables for the server.",
                        ),
                        ("update", "Allows modifying the startup variables."),
                        (
                            "command",
                            "Allows modifying the command used to start the server.",
                        ),
                        (
                            "docker-image",
                            "Allows modifying the Docker image used when running the server.",
                        ),
                    ]),
                },
            ),
            (
                "databases",
                PermissionGroup {
                    description: "Permissions that control the ability to manage databases on this server.",
                    permissions: IndexMap::from([
                        ("create", "Allows creating new databases."),
                        (
                            "read",
                            "Allows viewing databases associated with this server.",
                        ),
                        (
                            "read-password",
                            "Allows viewing the password associated with a database instance.",
                        ),
                        (
                            "update",
                            "Allows rotating the password on a database instance. Users without the read-password permission will not see the updated password.",
                        ),
                        (
                            "recreate",
                            "Allows deleting and recreating a database, in the process wiping all data.",
                        ),
                        (
                            "delete",
                            "Allows removing database instances from this server.",
                        ),
                        (
                            "query",
                            "Allows browsing a database's tables and reading their rows through the panel.",
                        ),
                        (
                            "query-raw",
                            "Allows running arbitrary SQL against a database. This grants full read and write access to its contents and structure, equivalent to the database's own credentials.",
                        ),
                        (
                            "edit-rows",
                            "Allows inserting, updating and deleting individual table rows through the panel. Statements are built by the panel, so this cannot alter a database's structure.",
                        ),
                        (
                            "edit-structure",
                            "Allows creating and renaming tables and columns through the panel. Statements are built by the panel from validated names and types, so this cannot read or destroy stored data.",
                        ),
                        (
                            "delete-structure",
                            "Allows deleting tables and columns through the panel, permanently destroying any data they contain.",
                        ),
                    ]),
                },
            ),
            (
                "database-instances",
                PermissionGroup {
                    description: "Permissions that control the ability to manage agent-managed database instances on this server.",
                    permissions: IndexMap::from([
                        ("create", "Allows creating new database instances."),
                        (
                            "read",
                            "Allows viewing database instances associated with this server.",
                        ),
                        (
                            "update",
                            "Allows updating database instances, such as locking them.",
                        ),
                        (
                            "apply-update",
                            "Allows applying database agent template updates to database instances.",
                        ),
                        (
                            "delete",
                            "Allows removing database instances from this server.",
                        ),
                        (
                            "power",
                            "Allows starting, stopping and restarting database instances.",
                        ),
                        ("logs", "Allows viewing the logs of database instances."),
                        (
                            "databases",
                            "Allows managing the databases inside database instances.",
                        ),
                        (
                            "recreate",
                            "Allows deleting and recreating databases inside database instances, in the process wiping all data.",
                        ),
                        (
                            "users",
                            "Allows managing the users inside database instances, including viewing their credentials.",
                        ),
                        ("import", "Allows importing data into database instances."),
                        ("export", "Allows exporting data from database instances."),
                        (
                            "query",
                            "Allows browsing an instance database's tables and reading their rows through the panel.",
                        ),
                        (
                            "query-raw",
                            "Allows running arbitrary SQL against an instance database. The agent connects as the instance administrator, so this grants full access to every database of the instance.",
                        ),
                        (
                            "edit-rows",
                            "Allows inserting, updating and deleting individual table rows through the panel. Statements are built by the panel, so this cannot alter a database's structure.",
                        ),
                        (
                            "edit-structure",
                            "Allows creating and renaming tables and columns through the panel. Statements are built by the panel from validated names and types, so this cannot read or destroy stored data.",
                        ),
                        (
                            "delete-structure",
                            "Allows deleting tables and columns through the panel, permanently destroying any data they contain.",
                        ),
                    ]),
                },
            ),
            (
                "mounts",
                PermissionGroup {
                    description: "Permissions that control the ability to manage server mounts.",
                    permissions: IndexMap::from([
                        ("attach", "Allows attaching new mounts to the server."),
                        ("read", "Allows viewing existing mounts."),
                        ("detach", "Allows detaching mounts from the server."),
                    ]),
                },
            ),
            (
                "devices",
                PermissionGroup {
                    description: "Permissions that control the ability to manage server devices.",
                    permissions: IndexMap::from([
                        ("attach", "Allows attaching new devices to the server."),
                        ("read", "Allows viewing existing devices."),
                        ("detach", "Allows detaching devices from the server."),
                    ]),
                },
            ),
            (
                "settings",
                PermissionGroup {
                    description: "Permissions that control the ability to manage settings on this server.",
                    permissions: IndexMap::from([
                        (
                            "rename",
                            "Allows renaming the server and changing its description.",
                        ),
                        ("timezone", "Allows changing the server's timezone."),
                        (
                            "auto-kill",
                            "Allows changing the server's auto-kill settings.",
                        ),
                        (
                            "auto-start",
                            "Allows changing the server's auto-start settings.",
                        ),
                        ("trash", "Allows changing the server's trash settings."),
                        ("install", "Allows triggering a reinstall of the server."),
                        (
                            "cancel-install",
                            "Allows canceling the server's installation process.",
                        ),
                    ]),
                },
            ),
            (
                "activity",
                PermissionGroup {
                    description: "Permissions that control the ability to view the activity log on this server.",
                    permissions: IndexMap::from([
                        ("read", "Allows viewing the server's activity logs."),
                        (
                            "read-ip",
                            "Allows viewing IP addresses associated with activity logs.",
                        ),
                    ]),
                },
            ),
        ])
    });

pub(crate) static SERVER_PERMISSIONS: LazyLock<parking_lot::RwLock<PermissionMap>> =
    LazyLock::new(|| parking_lot::RwLock::new(PermissionMap::new()));

pub fn base_server_permission_keys() -> HashSet<String> {
    BASE_SERVER_PERMISSIONS
        .iter()
        .flat_map(|(group, permissions)| {
            permissions
                .permissions
                .keys()
                .map(move |permission| format!("{group}.{permission}"))
        })
        .collect()
}

#[inline]
pub fn get_server_permissions() -> parking_lot::RwLockReadGuard<'static, PermissionMap> {
    SERVER_PERMISSIONS.read()
}

#[inline]
pub fn validate_server_permissions(
    permissions: &[compact_str::CompactString],
    _context: &(),
) -> Result<(), garde::Error> {
    get_server_permissions().validate_permissions(permissions)
}
