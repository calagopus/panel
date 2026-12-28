import { DefinedTranslations, defineEnglishItem, defineTranslations } from 'shared';

let extensionTranslations: Record<string, unknown> = {};
try {
  extensionTranslations = import.meta.glob('../extensions/*/src/translations.ts', { eager: true });
} catch {
  // Ignore
}

const baseTranslations = defineTranslations({
  items: {
    byte: defineEnglishItem('Byte', 'Bytes'),
    user: defineEnglishItem('User', 'Users'),
    file: defineEnglishItem('File', 'Files'),
    directory: defineEnglishItem('Directory', 'Directories'),
    server: defineEnglishItem('Server', 'Servers'),
    sshKey: defineEnglishItem('SSH Key', 'SSH Keys'),
    asset: defineEnglishItem('Asset', 'Assets'),
    node: defineEnglishItem('Node', 'Nodes'),
    databaseAgentHost: defineEnglishItem('Database Agent Host', 'Database Agent Hosts'),
    allocation: defineEnglishItem('Node Allocation', 'Node Allocations'),
    egg: defineEnglishItem('Egg', 'Eggs'),
    instance: defineEnglishItem('Instance', 'Instances'),
    shortcut: defineEnglishItem('Shortcut', 'Shortcuts'),
    line: defineEnglishItem('Line', 'Lines'),
    header: defineEnglishItem('Header', 'Headers'),
    backup: defineEnglishItem('Backup', 'Backups'),
    row: defineEnglishItem('Row', 'Rows'),
    change: defineEnglishItem('Change', 'Changes'),
    session: defineEnglishItem('Session', 'Sessions'),
    serverAllocation: defineEnglishItem('Allocation', 'Allocations'),
    database: defineEnglishItem('Database', 'Databases'),
    databaseInstance: defineEnglishItem('Managed Database', 'Managed Databases'),
    schedule: defineEnglishItem('Schedule', 'Schedules'),
    subuser: defineEnglishItem('Subuser', 'Subusers'),
    teamMember: defineEnglishItem('Member', 'Members'),
    teamPreset: defineEnglishItem('Preset', 'Presets'),
    mount: defineEnglishItem('Mount', 'Mounts'),
    device: defineEnglishItem('Device', 'Devices'),
    apiKey: defineEnglishItem('API Key', 'API Keys'),
    oauthLink: defineEnglishItem('Linked Account', 'Linked Accounts'),
    commandSnippet: defineEnglishItem('Command Snippet', 'Command Snippets'),
    serverGroup: defineEnglishItem('Server Group', 'Server Groups'),
    instanceGroup: defineEnglishItem('Instance Group', 'Instance Groups'),
    securityKey: defineEnglishItem('Security Key', 'Security Keys'),
    scheduleStep: defineEnglishItem('Step', 'Steps'),
    backupGroup: defineEnglishItem('Backup Group', 'Backup Groups'),
    firewallRule: defineEnglishItem('Firewall Rule', 'Firewall Rules'),
    outgoingConnection: defineEnglishItem('Outgoing Connection', 'Outgoing Connections'),
    repository: defineEnglishItem('Repository', 'Repositories'),
    core: defineEnglishItem('CPU Core', 'CPU Cores'),
    thread: defineEnglishItem('Thread', 'Threads'),
    flow: defineEnglishItem('Flow', 'Flows'),
  },
  translations: {
    common: {
      button: {
        create: 'Create',
        add: 'Add',
        retry: 'Retry',
        addDefaultPort: 'Add :{port}',
        save: 'Save',
        saveAndStay: 'Save & Stay',
        edit: 'Edit',
        duplicate: 'Duplicate',
        delete: 'Delete',
        remove: 'Remove',
        enable: 'Enable',
        disable: 'Disable',
        disableTwoFactor: 'Disable Two-Factor',
        verify: 'Verify',
        update: 'Update',
        upgrade: 'Upgrade',
        close: 'Close',
        copy: 'Copy',
        cancel: 'Cancel',
        continue: 'Continue',
        skip: 'Skip',
        okay: 'Okay',
        back: 'Back',
        next: 'Next',
        previous: 'Previous',
        install: 'Install',
        selectAll: 'Select All',
        deselectAll: 'Deselect All',
        restore: 'Restore',
        discard: 'Discard',
        download: 'Download',
        downloadAs: 'Download as {format}',
        export: 'Export',
        exportAs: 'Export as {format}',
        recreate: 'Recreate',
        move: 'Move',
        transfer: 'Transfer',
        reattach: 'Reattach',
        reassign: 'Reassign',
        detach: 'Detach',
        send: 'Send',
        reset: 'Reset',
        view: 'View',
        import: 'Import',
        details: 'Details',
        loadLogs: 'Load Logs',
        sendTestEmail: 'Send Test Email',
        test: 'Test',
        setPrimary: 'Set Primary',
        unsetPrimary: 'Unset Primary',
        leavePage: 'Leave Page',
        viewDocumentation: 'View Documentation',
        undo: 'Undo',
        clearUserFilter: 'Clear User Filter',
        deleteFailedBackups: 'Delete {count} Failed',
        retryFailedDeletions: 'Retry Failed Deletions ({count})',
        verifyConnection: 'Verify Connection',
        usePassword: 'Use Password',
        useRecoveryCode: 'Use Recovery Code',
        useEmail: 'Email Me a Code',
        useTotp: 'Use Authenticator App',
        sendCode: 'Send Code',
        resendCode: 'Resend Code',
        resendCodeIn: 'Resend Code ({seconds}s)',
      },
      alert: {
        error: 'Error',
        warning: 'Warning',
        success: 'Success',
        dismissError: 'Dismiss error',
        clockOffset:
          'Your system clock is out of sync with the server by more than 5 seconds. This may cause issues with passkey authentication and two-factor authentication. Please sync your clock if issues arise. Current offset: {offset} seconds.',
        passwordAuthUnavailable:
          'Your password will not work for this connection. Use an SSH key instead, you can add one on the SSH Keys page of your account.',
      },
      divider: {
        or: 'OR',
      },
      twoFactor: {
        enterTotpCode: 'Enter the 6-digit code from your authenticator app.',
        enterEmailCode: 'Enter the 6-digit code we sent to your email address.',
      },
      input: {
        search: 'Search...',
      },
      elements: {
        jsonInput: {
          enum: {
            type: {
              string: 'String',
              number: 'Number',
              boolean: 'Boolean',
              object: 'Object',
              array: 'Array',
              null: 'Null',
            },
          },
          textMode: 'Text',
          jsonMode: 'JSON',
          invalidJson: 'Invalid JSON',
        },
        tagsInput: {
          placeholder: 'Add tag...',
          clipboard: 'Clipboard actions',
          copyAll: 'Copy All',
          pasteReplace: 'Paste (Replace)',
        },
        colorInput: {
          eyeDropper: 'Pick color from screen',
        },
        multiKeyValueInput: {
          key: 'Key',
          value: 'Value',
        },
        multiSelectGroup: {
          selectAll: 'Select all of {group}',
        },
        spinner: {
          loading: 'Loading',
        },
        eggVariableRulesInput: {
          editorMode: 'Editor',
          textMode: 'Text',
          addRule: 'Add a rule...',
          value: 'Value',
          minimum: 'Minimum',
          maximum: 'Maximum',
          version: 'Version',
          variable: 'Variable',
          variables: 'Variables',
          values: 'Values',
          formats: 'Formats',
          pattern: 'Pattern',
          flag: 'Only {flag}',
          commaSeparated: 'Separate multiple entries with commas.',
          textDescription: 'Separate rules with | or new lines.',
          unknownVariable: 'References unknown variable {variable}.',
        },
        serverFileInput: {
          notFound: 'No file with this name exists yet.',
          isDirectory: 'This is a directory, not a file.',
          isFile: 'This is a file, not a directory.',
        },
        nodeAllocationIpInput: {
          anyAddress: 'All Addresses',
          nodeInterfaces: 'Node Interfaces',
          inUse: 'In Use',
        },
        ignoredFilesInput: {
          onePatternPerLine: 'One pattern per line.',
          countMatches: 'Count Matches',
          matches: '{count} matched',
          noMatches: 'No matches',
          exception: 'Exception',
          invalid: 'Invalid pattern',
          unavailable: 'Count unavailable',
          tooManyPatterns: 'One pattern per line. Matching is not counted automatically for more than {max} patterns.',
          unanchoredException:
            '`{pattern}` matches at any depth, use `{anchored}` to only match it in the root directory.',
        },
        secretInput: {
          storedPlaceholder: 'Stored, type to replace',
          keepDescription: 'Leave empty to keep the stored value.',
          remove: 'Remove stored value',
          removed: 'Removed on save',
          undoRemove: 'Keep stored value',
        },
        cronInput: {
          segments: {
            second: 'Second',
            minute: 'Minute',
            hour: 'Hour',
            day: 'Day',
            month: 'Month',
            weekday: 'Weekday',
          },
          nextRun: 'Next run is {timestamp}.',
        },
        passwordInput: {
          toggleVisibility: 'Toggle password visibility',
        },
        passwordGenerator: {
          tooltip: 'Generate password',
          length: 'Length',
          lowercase: 'Lowercase (a-z)',
          uppercase: 'Uppercase (A-Z)',
          digits: 'Digits (0-9)',
          symbols: 'Symbols (!#$%&*)',
          excludeAmbiguous: 'Exclude ambiguous characters (I, l, 1, O, 0, o)',
          noCharsets: 'Select at least one character set.',
          button: {
            regenerate: 'Regenerate',
            use: 'Use Password',
          },
        },
        iconInput: {
          defaultIcon: 'Default icon',
          searchPlaceholder: 'Search icons...',
          noResults: 'No icons match your search.',
          moreResults: 'Showing the first {count} matches, refine your search to see more.',
          button: {
            reset: 'Use Default Icon',
          },
        },
        trashRetention: {
          days: 'days',
        },
        trashSettings: {
          custom: 'Use custom trash settings for this server',
          default: 'Panel default: {summary}',
          summary: {
            disabled: 'Disabled',
            withThreshold: '{retention}, cleared at {threshold}% disk usage',
          },
          retention: 'Retention',
          retentionDescription: 'How long deleted files stay in the trash. Set to 0 to disable the trash.',
          usageThreshold: 'Clear at Disk Usage',
          usageThresholdDescription:
            'Clear the oldest trash entries once disk usage reaches this percentage of the limit. Set to 0 to only clear the trash when a write would exceed the limit.',
        },
        backupRetention: {
          title: 'Retention',
          disabled: 'No retention rules',
          description:
            'Keep a successful backup when any rule selects it: the latest count, all backups within the recent number of days, or the newest backup in each daily, weekly, monthly or yearly period containing backups. Periods use UTC; weeks start on Monday. Missed periods do not consume the count. Leave a rule empty or set it to 0 to disable it. With all rules disabled, successful backups are kept.',
          sourcesDescription:
            'Retention is evaluated separately for server files and each database. Locked backups are protected. Retention does not schedule backups.',
          capacityDescription:
            'At the server backup limit, backups your rules no longer keep are removed to make room. Scheduled backups additionally evict the oldest unlocked backup; manual backups are refused instead.',
          failedDescription: 'Unlocked failed backups are cleaned up after 24 hours, grouped or not.',
          count: 'Keep latest',
          days: 'Keep all within days',
          daily: 'Keep daily',
          weekly: 'Keep weekly',
          monthly: 'Keep monthly',
          yearly: 'Keep yearly',
          ruleSummary: '{rule}: {count}',
          status: {
            locked: 'Locked',
            indefinite: 'Kept indefinitely',
            expired: 'Pending removal',
            failed: 'Cleanup',
            keptBy: 'Kept by: {rules}.',
            forecastDescription: 'Deletion time is an estimate based on the backup schedule.',
            lockedDescription: 'Locked backups are never removed by retention.',
            indefiniteDescription: 'No retention rules apply.',
            expiredDescription: 'No rule keeps this backup any more. It goes on the next retention run.',
            failedDescription: 'Failed backups are removed after 24 hours.',
            expires: 'Deleted {timestamp}',
            expiresUnknown: 'No deletion forecast',
          },
        },
      },
      modal: {
        duplicate: {
          title: 'Duplicate {resource}',
        },
        unsavedChanges: {
          title: 'Unsaved Changes',
          content:
            'You have unsaved changes. Are you sure you want to leave this page? If you leave, your changes will be lost.',
        },
        delete: {
          content: 'Are you sure you want to delete **{name}**?',
        },
        deleteFromAccount: {
          content: 'Are you sure you want to delete **{name}** from your account?',
        },
        deleteFromServer: {
          content: 'Are you sure you want to delete **{name}** from this server?',
        },
        removeFromServer: {
          content: 'Are you sure you want to remove **{name}** from this server?',
        },
        removeFrom: {
          content: 'Are you sure you want to remove **{name}** from **{parent}**?',
        },
        removeMount: {
          content: 'Are you sure you want to remove the mount **{name}** from **{parent}**?',
        },
        removeDevice: {
          content: 'Are you sure you want to remove the device **{name}** from **{parent}**?',
        },
        deleteCrash: {
          title: 'Delete Crash',
          content: 'Are you sure you want to delete the crash from **{timestamp}** and its console output?',
        },
        deleteFailedBackups: {
          title: 'Confirm Failed Backup Deletion',
          content:
            'Are you sure you want to delete **{items}** that failed? Locked backups and backups whose configuration is in maintenance are kept. Deletion runs in the background and may take a while to finish.',
          alert: {
            forceWarning:
              'Force deletion removes these backups even if their configuration is missing or the remote storage cannot be reached. The backup files themselves may not be fully cleaned up, leaving orphaned data behind.',
          },
        },
        retryFailedDeletions: {
          title: 'Confirm Failed Deletion Retry',
          content:
            'Are you sure you want to retry deleting **{items}** whose deletion failed? Backups whose configuration is in maintenance are skipped. Deletion runs in the background and may take a while to finish.',
        },
      },
      toast: {
        duplicated: '{resource} duplicated.',
        preparingDownload: 'Preparing download...',
        downloadFailed: 'The download could not be started.',
        importing: 'Importing {file}...',
        failedBackupDeletionStarted: 'Deleting {items} that failed in the background.',
        failedDeletionRetryStarted: 'Retrying the deletion of {items} in the background.',
        requestBlockedByExtension: 'This request was blocked by an extension.',
        requestPathInvalid: 'This request was blocked because its path is invalid.',
        reauthenticationCancelled: 'The identity confirmation was cancelled.',
        downloadStarted: 'Download started.',
        invalidYaml: 'Invalid YAML: {error}',
      },
      settingScope: {
        account: 'Sync With Account',
        device: 'Only This Device',
        useAccountValue: 'Use the Account Value',
        saveToAccount: 'Save This Value to My Account',
        stateAccount: 'Account',
        stateDevice: 'This Device',
        tooltip: {
          account: 'This setting is synced with your account.',
          device: 'This setting is overridden on this device only.',
        },
        toast: {
          saved: 'Setting saved to your account.',
          saveFailed: 'Failed to save this setting to your account.',
        },
      },
      tooltip: {
        resetToDefault: 'Reset to default',
        edit: 'Edit',
        delete: 'Delete',
        remove: 'Remove',
        primary: 'Primary',
        backupOnDifferentNode:
          'This backup is on a different node than the server. It is not viewable from the Client API.',
        limitReached: {
          account: 'You are limited to {items}.',
          team: 'This team is limited to {items}.',
          server: 'This server is limited to {items}.',
          databaseInstance: 'This instance is limited to {items}.',
          schedule: 'This schedule is limited to {items}.',
        },
      },
      form: {
        force: 'Do you want to execute this deletion forcefully?',
        name: 'Name',
        icon: 'Icon',
        newName: 'New Name',
        description: 'Description',
        author: 'Author',
        type: 'Type',
        password: 'Password',
        showPassword: 'Show password',
        hidePassword: 'Hide password',
        passwordStrength: 'Password strength',
        passwordStrengthLabels: {
          weak: 'Weak',
          fair: 'Fair',
          good: 'Good',
          strong: 'Strong',
        },
        passwordStrengthHints: {
          weak: '8+ characters, mix character types',
          weakLong: 'Try a longer passphrase',
          fair: 'Add a number or symbol',
          good: 'Nearly there, make it longer',
          strong: 'Strong',
        },
        host: 'Host',
        username: 'Username',
        usernameOrEmail: 'Username/Email',
        server: 'Server',
        servers: 'Servers',
        instances: 'Instances',
        url: 'URL',
        email: 'Email',
        path: 'Path',
        port: 'Port',
        provider: 'Provider',
        command: 'Command',
        fromAddress: 'From Address',
        fromName: 'From Name',
        siteKey: 'Site Key',
        secretKey: 'Secret Key',
        apiKey: 'API Key',
        accessKey: 'Access Key',
        bucket: 'Bucket',
        region: 'Region',
        endpoint: 'Endpoint',
        publicUrl: 'Public URL',
        firstName: 'First Name',
        lastName: 'Last Name',
        language: 'Language',
        identifier: 'Identifier',
        enabled: 'Enabled',
        disabled: 'Disabled',
        title: 'Title',
        content: 'Content',
        backupConfiguration: 'Backup Configuration',
        fileName: 'File Name',
        sftpPort: 'SFTP Port',
        sftpHost: 'SFTP Host',
        dockerImage: 'Docker Image',
        memory: 'Memory',
        disk: 'Disk',
        serverName: 'Server Name',
        startupCommand: 'Startup Command',
        archiveName: 'Archive Name',
        archiveFormat: 'Archive Format',
        compressionLevel: 'Compression Level',
        multiplexChannels: 'Multiplex Channels',
        multiplexChannelsDescription:
          'Add additional HTTP connections (and therefore also threads) for transferring split archives, total streams is 1 + multiplex channels.',
        deleteSourceBackups: 'Delete source backups',
        deleteSourceBackupsDescription: 'Deletes the transferred backups on the source node once transfer finishes.',
        node: 'Node',
        location: 'Location',
        primaryAllocation: 'Primary Allocation',
        additionalAllocations: 'Additional Allocations',
        externalId: 'External ID',
        mount: 'Mount',
        device: 'Device',
        nest: 'Nest',
        nestCreateHint: "Can't find one? Create a new nest",
        egg: 'Egg',
        locationCreateHint: "Can't find one? Create a new location",
        lines: 'Lines',
        databaseHost: 'Database Host',
        databaseAgentHost: 'Database Agent Host',
        databaseInstance: 'Database Instance',
        timezone: 'Timezone',
        timezoneSystem: 'System',
        protocol: 'Protocol',
        powerAction: 'Power Action',
        destination: 'Destination',
        destinationDirectory: 'Destination Directory',
        directoryName: 'Directory Name',
        symlinkName: 'Symlink Name',
        symlinkTarget: 'Symlink Target',
        locked: 'Locked',
        portRanges: 'Port Ranges',
        portRangesPlaceholder: 'Port Ranges (eg. 3000-4000)',
        confirmPassword: 'Confirm Password',
        authenticationCode: 'Authentication Code',
        restoreStartup: 'Restore the startup command, image, and variables from this backup.',
        lineContains: 'Line Contains',
        filePath: 'File Path',
        envVariable: 'Environment Variable',
        value: 'Value',
        eggs: 'Eggs',
        ignoredFiles: 'Ignored Files',
        previewIgnoredFiles: 'Preview ignored files',
        yourControlPanelPassword: 'Your Control Panel Password',
        deploymentEnabled: 'Deployment Enabled',
        maintenanceEnabled: 'Maintenance Enabled',
        unlimitedHint: '0 will not set a limit.',
        source: 'Source',
        target: 'Target',
        replaceWith: 'Replace With',
        caseInsensitive: 'Case Insensitive',
        truncateDirectory:
          'Do you want to delete all files of this server before performing this action? This cannot be undone.',
        rule: {
          invalidCharacters: 'Contains characters that are not allowed here.',
          nameMismatch: 'Name does not match',
          username:
            '3 to 48 characters, letters, digits, underscores, dots and dashes only, not starting or ending with a dot or dash.',
          databaseName: '3 to 31 characters, letters, digits and underscores only.',
          portRangeOrder: 'The end port has to come after the start port.',
          databaseInstanceIdentifier: '2 to 23 characters, letters and digits only.',
          captchaSiteKey: 'Letters, digits, dashes and underscores only.',
          variableName: 'Starts with a lowercase letter, then up to 63 lowercase letters, digits or underscores.',
          hexColor: 'A hex color such as #1c7ed6.',
          devicePermissions: 'Any combination of r (read), w (write) and m (mknod).',
          percentage: 'A percentage between 0 and 100.',
          imageSizes: 'Sizes such as 512x512, several separated by spaces, or any.',
          appPath: 'A path in the panel starting with a single slash, such as /admin.',
        },
      },
      table: {
        selectRow: 'Select row',
        rowActions: 'Row actions',
        pagination: {
          results: 'Showing {start} to {end} of {total} results.',
          perPage: '{count} / page',
          perPageLabel: 'Results per page',
        },
        empty: {
          title: 'No items found',
          description: 'Try a different search, or check back once something has been added.',
        },
        columns: {
          id: 'ID',
          name: 'Name',
          author: 'Author',
          type: 'Type',
          title: 'Title',
          enabled: 'Enabled',
          description: 'Description',
          username: 'Username',
          size: 'Size',
          lastUsed: 'Last Used',
          created: 'Created',
          updated: 'Updated',
          actor: 'Actor',
          event: 'Event',
          ip: 'IP',
          when: 'When',
          command: 'Command',
          location: 'Location',
          node: 'Node',
          egg: 'Egg',
          owner: 'Owner',
          added: 'Added',
          backupConfiguration: 'Backup Configuration',
          status: 'Status',
          allocation: 'Allocation',
          notes: 'Notes',
          source: 'Source',
          target: 'Target',
          checksum: 'Checksum',
          files: 'Files',
          server: 'Server',
          address: 'Address',
          eggs: 'Eggs',
          nodes: 'Nodes',
          servers: 'Servers',
          users: 'Users',
          databases: 'Databases',
          template: 'Template',
          version: 'Version',
          host: 'Host',
        },
      },
      bulkActions: {
        success: 'Successfully {action} {items}.',
        partial: 'Successfully {action} {successfulItems}. {failedItems} failed.',
        successWithSkipped: 'Successfully {action} {items}. {skippedItems} skipped.',
        nothingToDo: 'Nothing in the selection can be changed by that action.',
        verb: {
          deleted: 'deleted',
          removed: 'removed',
          triggered: 'triggered',
          locked: 'locked',
          unlocked: 'unlocked',
          moved: 'moved',
          enabled: 'enabled',
          disabled: 'disabled',
          attached: 'attached',
          detached: 'detached',
          started: 'started',
          stopped: 'stopped',
          restarted: 'restarted',
          killed: 'killed',
          suspended: 'suspended',
          unsuspended: 'unsuspended',
          stateCleared: 'cleared the state of',
          exported: 'exported',
        },
      },
      tabs: {
        general: 'General',
      },
      stat: {
        cpu: 'CPU',
        cpuLoad: 'CPU Load',
        memoryUsage: 'Memory Usage',
        memoryLoad: 'Memory Load',
        diskUsage: 'Disk Usage',
        network: 'Network',
        inbound: 'Inbound',
        outbound: 'Outbound',
        diskIo: 'Disk I/O',
        read: 'Read',
        write: 'Write',
        uptime: 'Uptime',
        resources: 'Resources',
        limit: 'Limit {limit}',
      },
      badge: {
        active: 'Active',
        inactive: 'Inactive',
        enabled: 'Enabled',
        disabled: 'Disabled',
        successful: 'Successful',
        failed: 'Failed',
        installed: 'Installed',
        updateAvailable: 'Update Available',
        systemBackup: 'System',
        restarting: 'Restarting',
        deploymentEnabled: 'Deployment Enabled',
        deploymentDisabled: 'Deployment Disabled',
        maintenanceEnabled: 'Maintenance Enabled',
        maintenanceDisabled: 'Maintenance Disabled',
      },
      label: {
        noSubdirectories: 'No subdirectories',
        page: 'Page {page}',
        emptyDirectory: 'This directory is empty',
        ignored: 'Ignored',
        partiallyIgnored: 'Partially ignored',
        showingFirstEntries: 'Showing the first {count} entries',
        limitUsage: {
          created: '{current} of {max} created.',
          invited: '{current} of {max} invited.',
          assigned: '{current} of {max} assigned.',
        },
      },
      databaseAgentHost: {
        deployment: {
          available: 'Deployment Enabled',
          nearlyFull: 'Nearly Full',
          full: 'No Capacity',
          disabled: 'Deployment Disabled',
          maintenance: 'Under Maintenance',
          typesDisabled: 'No Types Enabled',
          memoryUsage: 'Memory: {used} / {limit}',
          memoryUsageUnlimited: 'Memory: {used} used, no host limit',
          diskUsage: 'Disk: {used} / {limit}',
          diskUsageUnlimited: 'Disk: {used} used, no host limit',
        },
      },
      node: {
        deployment: {
          available: 'Deployment Enabled',
          nearlyFull: 'Nearly Full',
          full: 'No Capacity',
          disabled: 'Deployment Disabled',
          maintenance: 'Under Maintenance',
          memoryUsage: 'Memory: {used} / {limit}',
          memoryUsageUnlimited: 'Memory: {used} used, no node limit',
          diskUsage: 'Disk: {used} / {limit}',
          diskUsageUnlimited: 'Disk: {used} used, no node limit',
        },
        allowedSources: {
          checking: 'Checking Node',
          notAllowed: 'Not Allowed on Node',
          mountNotAllowed:
            "The node's `allowed_mounts` does not cover this mount's source, so wings skips it when starting the server.",
          deviceNotAllowed:
            "The node's `allowed_devices` does not cover this device's source (or its permissions are invalid), so wings skips it when starting the server.",
        },
      },
      server: {
        noAllocation: 'No Allocation',
        state: {
          suspended: 'Suspended',
          transferring: 'Server is being transferred',
          nodeMaintenance: 'Node is under Maintenance',
          restoringBackup: 'Restoring Backup',
          installing: 'Installing',
          installFailed: 'Install Failed',
          backupRestoreFailed: 'Backup Restore Failed',
          resourcesUnavailable: 'Resource Usage Unavailable',
        },
      },
      systemBackupPolicyRun: {
        state: {
          running: 'Running',
          cancelling: 'Cancelling',
          cancelled: 'Cancelled',
          succeeded: 'Succeeded',
          partiallySucceeded: 'Partially Succeeded',
          failed: 'Failed',
          nothingToBackUp: 'Nothing to Back Up',
        },
      },
      systemBackupPolicyRunTarget: {
        state: {
          pending: 'Pending',
          running: 'Running',
          successful: 'Successful',
          failed: 'Failed',
          skipped: 'Skipped',
        },
      },
      enum: {
        userToastPosition: {
          topLeft: 'Top Left',
          topCenter: 'Top Center',
          topRight: 'Top Right',
          bottomLeft: 'Bottom Left',
          bottomCenter: 'Bottom Center',
          bottomRight: 'Bottom Right',
        },
        serverState: {
          unknown: 'Unknown',
          offline: 'Offline',
          running: 'Running',
          starting: 'Starting',
          stopping: 'Stopping',
        },
        serverPowerAction: {
          start: 'Start',
          stop: 'Stop',
          restart: 'Restart',
          kill: 'Kill',
        },
        serverBackupStatus: {
          starting: 'Starting',
          finished: 'Finished',
          failed: 'Failed',
        },
        backupRetentionRule: {
          count: 'Latest',
          days: 'Recent',
          daily: 'Daily',
          weekly: 'Weekly',
          monthly: 'Monthly',
          yearly: 'Yearly',
        },
        serverBackupKind: {
          server: 'Server',
          databaseInstance: 'Database',
        },
        systemBackupPolicyRunTargetStatus: {
          pending: 'Pending',
          dispatched: 'Dispatched',
          skipped: 'Skipped',
          failed: 'Failed',
        },
        systemBackupPolicyRunTargetReason: {
          nodeMaintenance: 'Node in maintenance',
          backupConfigurationMaintenance: 'Backup configuration in maintenance',
          databaseAgentHostMaintenance: 'Database agent host in maintenance',
          databaseInstanceStopped: 'Database instance not running',
          serverBusy: 'Server busy (installing, restoring or transferring)',
          metadataFailed: 'Could not collect backup metadata',
          noBackupConfiguration: 'No backup configuration',
          unsupportedBackupDisk: 'Backup configuration does not support database backups',
          targetRemoved: 'Removed before it was backed up',
          createFailed: 'Backup could not be created',
          policyDisabled: 'Policy disabled',
          superseded: 'Next scheduled run started first',
          cancelled: 'Run cancelled',
        },
        serverFirewallRuleAction: {
          allow: 'Allow',
          deny: 'Deny',
        },
        connectionStatus: {
          connected: 'Connected',
          connecting: 'Connecting...',
          offline: 'Offline',
        },
        serverAutoStartBehavior: {
          always: 'Always',
          unlessStopped: 'Unless Stopped',
          never: 'Never',
        },
        compressionLevel: {
          bestSpeed: 'Best Speed',
          goodSpeed: 'Good Speed',
          goodCompression: 'Good Compression',
          bestCompression: 'Best Compression',
        },
        matcherType: {
          and: 'AND (All must match)',
          or: 'OR (Any must match)',
          not: 'NOT (Must not match)',
        },
      },
      unit: {
        bytes: {
          bytes: 'B',
          kibibytes: 'KiB',
          mebibytes: 'MiB',
          gibibytes: 'GiB',
          tebibytes: 'TiB',
          pebibytes: 'PiB',
        },
        rate: {
          kilobits: 'Kbps',
          megabits: 'Mbps',
          gigabits: 'Gbps',
        },
      },
      unlimited: 'Unlimited',
      readOnly: 'Read Only',
      na: 'N/A',
      never: 'Never',
      none: 'None',
      unknown: 'Unknown',
      moreItems: '+{count} more',
      yes: 'Yes',
      no: 'No',
      web: 'Web',
      api: 'API',
      apiWithKey: 'API: {name}',
      adminApiKey: 'Admin API Key',
      default: 'Default',
      custom: 'Custom',
      system: 'System',
      schedule: 'Schedule',
      impersonatedBy: 'Impersonated by {username}',
    },
    elements: {
      lockedConfigPaths: {
        notice:
          'These settings can only be changed in the configuration file on the machine itself. The panel ignores edits to them:',
        toast: {
          ignored:
            'Configuration applied, except for these settings, which can only be changed in the configuration file on the machine itself: {paths}',
        },
      },
      secretConfigPaths: {
        notice: 'These secrets are set but not shown. Leave them out to keep them, or add one to replace it:',
      },
      chartLegend: {
        hide: 'Hide {series}',
        show: 'Show {series}',
      },
      dragAndDrop: {
        item: {
          labelled: '{label} (position {position})',
          unlabelled: 'item at position {position}',
        },
        announcement: {
          pickedUp: 'Picked up {item}.',
          movedOver: '{item} was moved over {target}.',
          leftTarget: '{item} is no longer over a drop target.',
          droppedOn: '{item} was dropped on {target}.',
          dropped: '{item} was dropped.',
          cancelled: 'Dragging {item} was cancelled.',
        },
      },
      routeOrderEditor: {
        title: 'Route Configuration',
        label: {
          route: 'Route',
          divider: 'Divider',
          redirect: 'Redirect',
        },
        empty: 'No routes configured. Add routes, dividers, or redirects below.',
        missingRoutes:
          'The following pages are missing from this route configuration and will be unavailable to users: {routes}.',
        unnamed: '(unnamed)',
        dividerPlaceholder: 'Divider label (optional)',
        redirectNamePlaceholder: 'Redirect name',
        destinationPlaceholder: 'Destination URL (e.g. https://...)',
        selectRoutePlaceholder: 'Select a route...',
        button: {
          addDivider: 'Add Divider',
          addRedirect: 'Add Redirect',
        },
      },
      assetReloadNotice: {
        title: 'Updating to the latest version',
        reloading: 'A new version of the panel is available. Reloading...',
        offline: 'A new version of the panel is available. Reloading once your connection is back...',
        stalled: 'A new version of the panel is available. Reload the page to continue.',
        button: {
          reloadNow: 'Reload Now',
        },
      },
      errorBoundary: {
        message:
          'An unexpected error occurred while rendering this page. Try refreshing. If the problem persists, contact your system administrator.',
        refresh: 'Refresh Page',
        hideDetails: 'Hide Details',
        showDetails: 'Show Details',
        errorMessage: 'Error Message:',
        stackTrace: 'Stack Trace:',
        componentStack: 'Component Stack:',
      },
      copyOnClick: {
        toast: {
          copied: 'Copied to clipboard.',
          failed: 'Failed to copy to clipboard.',
          copyManual: 'Copy to clipboard: Ctrl+C or Command+C, Enter',
        },
      },
      pasteOnClick: {
        toast: {
          pasted: 'Pasted from clipboard.',
          failed: 'Failed to paste from clipboard.',
          pasteManual: 'Paste from clipboard: Ctrl+V or Command+V, Enter',
        },
      },
      estimatedTimeArrival: {
        tooltip: {
          estimating: 'Estimating completion time...',
          estimated: 'Estimated completion time: {time}',
        },
        calculating: 'ETA: Calculating...',
        calculated: 'ETA: {time}',
      },
      container: {
        alert: {
          impersonating:
            'You are currently impersonating a user. Please be aware that your actions may affect the impersonated user\'s account. To exit impersonation mode, click the "Stop Impersonating" button in the bottom left corner.',
        },
        connectedTo: 'Connected to {name}',
      },
      subNavigation: {
        more: 'More',
      },
      sidebar: {
        window: 'Window',
        button: {
          logout: 'Logout',
          stopImpersonating: 'Stop Impersonating',
          openInVirtualWindow: 'Open in Virtual Window',
          openInPopup: 'Open in Popup',
          openInNewTab: 'Open in New Tab',
          theme: 'Theme',
          themeAuto: 'Auto',
          themeDark: 'Dark',
          themeLight: 'Light',
          themeStandard: 'Standard',
          themePureBlack: 'Pure Black',
          redactAddresses: 'Hide Addresses',
          resetDeviceOverrides: 'Reset Device Overrides ({count})',
        },
        modal: {
          logout: {
            title: 'Logout',
            content: 'Are you sure you want to log out?',
          },
        },
      },
      quickActions: {
        trigger: 'Quick actions...',
        placeholder: 'Search for actions and pages...',
        category: {
          navigation: 'Navigation',
          power: 'Power',
          account: 'Account',
          servers: 'Servers',
          users: 'Users',
          page: 'This Page',
          pageNavigation: 'Page Navigation',
          math: 'Calculator',
        },
        math: {
          calculating: 'Calculating...',
          unsolvable: 'This expression cannot be solved',
          copyResult: 'Copy result',
        },
        hint: {
          navigate: 'to navigate',
          select: 'to select',
          close: 'to close',
          calculate: 'to calculate',
          pages: 'for pages only',
          servers: 'for servers only',
          users: 'for users only',
        },
      },
      permissionSelector: {
        button: {
          copyPermissions: 'Copy Permissions',
          pastePermissions: 'Paste Permissions',
        },
        selectedPermissions: 'Selected Permissions ({count})',
        noPermissions: 'No permissions selected.',
      },
      selectInput: {
        noResults: 'No Results found.',
      },
      recursiveGroupBuilder: {
        matcherType: 'Matcher Type',
        allMustMatch: 'All matchers must match:',
        anyMustMatch: 'Any matcher must match:',
        mustNotMatch: 'Matcher must not match:',
        button: {
          addMatcher: 'Add Matcher',
        },
      },
      resourceSelectModal: {
        empty: {
          mounts: 'No mounts exist yet. Create a mount first, then link it here.',
          nodes: 'No nodes exist yet. Create a node first, then link it here.',
          eggs: 'No eggs exist yet. Create or import an egg in a nest first, then link it here.',
          locations: 'No locations exist yet. Create a location first, then link it here.',
          databaseHosts: 'No database hosts exist yet. Create a database host first, then link it here.',
          databaseAgentHosts: 'No database agent hosts exist yet. Create one first, then link it here.',
          serverMounts:
            "No mounts are available for this server. A mount is only offered once it is linked to both this server's node and its egg. Link it from the mount's **Nodes** and **Eggs** tabs.",
        },
        manageMounts: 'Manage Mounts',
      },
      serverSelect: {
        showOtherUsersServers: "Show other user's servers",
      },
      allocationBar: {
        tooltip: {
          total: 'Change Total',
        },
        form: {
          total: 'Measure Against',
          customTotal: 'Custom Total',
        },
        total: {
          limit: 'Configured Limit',
          live: 'Live Capacity',
          aggregate: 'Allocated Total',
          custom: 'Custom',
        },
      },
      can: {
        tooltip: {
          cantSave: 'You do not have permission to save.',
          cantDelete: 'You do not have permission to delete.',
        },
      },
      resource: {
        tooltip: {
          created: '{resource} created.',
          updated: '{resource} updated.',
          deleted: '{resource} deleted.',
        },
      },
      formEngine: {
        advancedMode: 'Advanced mode',
        numberTags: {
          invalidMin: 'Not added: {values}. Only whole numbers of {min} or higher are allowed.',
          invalidRange: 'Not added: {values}. Only whole numbers from {min} to {max} are allowed.',
        },
      },
      activityInfoButton: {
        modal: {
          info: {
            title: 'Activity Details',
          },
        },
      },
      captcha: {
        loadFailed:
          'The captcha failed to load. A browser extension such as an ad blocker may be blocking it, disable it for this site and retry.',
      },
      reauthentication: {
        title: "Confirm It's You",
        step: {
          password: {
            any: 'Enter your password to continue.',
            full: 'Enter your password, then confirm with your second factor.',
          },
          email: "We can email you a one-time code to confirm it's you.",
          recovery: 'Enter one of your recovery codes.',
          securityKey: 'Use one of your security keys to continue.',
          oauth: 'Sign in again with your provider to continue.',
        },
        button: {
          useSecurityKey: 'Use Security Key',
          continueWith: 'Continue with {name}',
          confirm: 'Confirm',
        },
        form: {
          passwordPlaceholder: 'Your password',
          recoveryCodePlaceholder: 'Recovery code',
        },
        error: {
          notSupported: 'Your browser does not support security keys.',
          cancelled: 'The security key request was cancelled.',
          insufficient:
            'This action needs a stronger confirmation. Use a security key, or enter both your password and a code.',
          noMethods: 'Your account has no sign-in method that can confirm your identity.',
        },
        alert: {
          label: 'Confirmed for {time}',
          end: 'End Identity Confirmation',
          any: "You confirmed your identity with one factor. Actions that need one factor won't ask again until the timer runs out.",
          full: "You fully confirmed your identity. Sensitive account changes won't ask again until the timer runs out.",
        },
      },
      screenBlock: {
        permissionDenied: {
          title: 'Permission Denied',
          content: 'You do not have permission to access this page.',
        },
        notFound: {
          title: 'Not Found',
          content: 'The page you are looking for could not be found.',
        },
        suspended: {
          title: 'Account Suspended',
          content:
            'Your account has been suspended. You cannot make changes to your account. Please contact an administrator for more information.',
        },
        serverConflict: {
          title: 'Conflicting Server State',
          contentSuspended: 'This server is suspended and cannot be accessed.',
          contentNodeMaintenance:
            'This server is on a node that is currently under maintenance and cannot be accessed.',
          contentTransferring:
            'This server is currently being transferred and cannot be accessed until the transfer is complete.',
          contentInstallFailed: 'This server failed to install and cannot be accessed until acknowledged.',
          contentInstalling: 'This server is currently installing and cannot be accessed until completed.',
          contentRestoringBackup:
            'This server is currently restoring from a backup and cannot be accessed until completed.',
          contentBackupRestoreFailed:
            'This server failed to restore a backup and cannot be accessed until acknowledged. Its files may be incomplete.',
          button: {
            viewInstallLogs: 'View Installation Logs',
            acknowledgeFailure: 'Acknowledge Failure',
          },
          modal: {
            acknowledgeInstallFailure: {
              title: 'Acknowledge Installation Failure',
              content:
                'By acknowledging this installation failure, you are confirming that you are aware of the failed installation and have taken any necessary steps to resolve the issue. This will allow you to regain control over the server.',
            },
            acknowledgeBackupRestoreFailure: {
              title: 'Acknowledge Backup Restore Failure',
              content:
                'By acknowledging this backup restore failure, you are confirming that you are aware of the failed restore and that the server files may be incomplete. This will allow you to regain control over the server.',
            },
          },
        },
      },
      scheduleDynamicInput: {
        none: 'None',
        variable: 'Variable',
        enterVariable: 'Reading from a variable.',
        writeVariable: 'The result is stored in this variable.',
        useVariable: 'Use a variable instead of plain text',
        usePlainText: 'Use plain text instead of a variable',
        optionalPlaceholder: 'None (optional)',
      },
      serverWebsocket: {
        error: {
          connectionFailed: 'Unable to connect after multiple attempts. Please refresh the page.',
          connectionClosed: 'Connection to server was closed. Attempting to reconnect...',
          connectionRetry: 'Connection lost. Retrying (attempt {attempt})...',
          authFailed: 'Authentication failed. Attempting to refresh credentials... ({error})',
          authRefreshFailed: 'Failed to refresh credentials. Reconnect to try again.',
          permissionRevoked: 'Connection closed: your access to this server has been revoked.',
          tokenRefreshLoop: 'Authentication loop detected. Reconnect to try again.',
        },
        banner: {
          retrying: 'Retrying in {countdown}...',
          reconnect: 'Reconnect',
        },
        listener: {
          toast: {
            backupCompleted: 'Backup completed successfully.',
            backupFailed: 'Backup failed.',
            backupDeleteFailed: 'Backup deletion failed.',
            backupRestoreCompleted: 'Backup restore completed successfully.',
            backupRestoreFailed: 'Backup restore failed.',
            installCompleted: 'Server Installation completed successfully.',
            installFailed: 'Server Installation failed.',
            transferFailed: 'Server transfer failed, the server remains on this node.',
            operations: {
              compressing: {
                completed: 'Compressed {files} to `{path}` in {time}.',
                failed: 'Failed to compress {files} to `{path}`:\n{error}',
                aborted: 'Compression of {files} to `{path}` was cancelled.',
              },
              decompressing: {
                completed: 'Decompressed `{path}` to `{destination}` in {time}.',
                failed: 'Failed to decompress `{path}` to `{destination}`:\n{error}',
                aborted: 'Decompression of `{path}` to `{destination}` was cancelled.',
              },
              pulling: {
                completed: 'Pulled `{destination}` in {time}.',
                failed: 'Failed to pull `{destination}`:\n{error}',
                aborted: 'Pull of `{destination}` was cancelled.',
              },
              copying: {
                completed: 'Copied `{path}` to `{destination}` in {time}.',
                completedMany: 'Copied `{path}` to `{destination}` ({files}) in {time}.',
                failed: 'Failed to copy `{path}` to `{destination}`:\n{error}',
                aborted: 'Copy of `{path}` to `{destination}` was cancelled.',
              },
              copyingMany: {
                completed: 'Copied {files} in {time}.',
                failed: 'Failed to copy {files}:\n{error}',
                aborted: 'Copy of {files} was cancelled.',
              },
              copyingRemote: {
                completedFrom: 'Copied {files} from remote server in {time}.',
                completedTo: 'Copied {files} to remote server in {time}.',
                failedFrom: 'Failed to copy {files} from remote server:\n{error}',
                failedTo: 'Failed to copy {files} to remote server:\n{error}',
                abortedFrom: 'Copy of {files} from remote server was cancelled.',
                abortedTo: 'Copy of {files} to remote server was cancelled.',
              },
              exportingBackup: {
                completed: 'Exported backup to `{destination}` in {time}.',
                failed: 'Failed to export backup to `{destination}`:\n{error}',
                aborted: 'Backup export to `{destination}` was cancelled.',
              },
            },
          },
        },
      },
      importOverlay: {
        subtitle: 'Release to start importing',
      },
      uploadDropOverlay: {
        subtitle: 'Release to start uploading',
      },
      fileUpload: {
        title: 'Uploading {files}',
        adminAssets: 'Admin Assets',
        uploadingFolder: 'Uploading folder: {folder} ({files})',
        failedFolder: 'Upload failed: {folder} ({files})',
        pause: 'Pause upload',
        resume: 'Resume upload',
        cancel: 'Cancel upload',
        reselect: 'Re-select file to resume',
        uploadAnyway: 'Upload anyway',
        openTrash: 'Open trash',
        badge: {
          uploading: 'Uploading',
          uploadingPercent: 'Uploading {percent}%',
          waiting: 'Waiting',
          paused: 'Paused',
          incomplete: 'Incomplete',
        },
        rateLimited: 'Your upload has been rate limited. Waiting...',
        cancelAllUploads: 'Cancel All Uploads',
        modal: {
          cancelAllUploads: {
            content: 'Are you sure you want to cancel all active uploads? Partially uploaded files will be discarded.',
          },
          uploadConflict: {
            title: 'Resolve Upload Conflicts',
            description: 'The following {items} already exist in `{directory}`.',
            alsoUploading: '{files} without conflicts will be uploaded either way.',
            source: 'Selected',
            selectedFolder: 'Contains {files}.',
            destination: 'Existing',
            skip: 'Skip',
            overwrite: 'Overwrite',
            merge: 'Merge',
            mergeHint: 'Existing files with the same name as one of the {files} will be overwritten.',
            rename: 'Rename',
            skipAll: 'Skip all',
            overwriteAll: 'Overwrite all',
            confirm: 'Upload {files}',
          },
        },
        toast: {
          uploading: 'Started uploading {files}...',
          checkingConflicts: 'Checking {files} for existing files...',
          conflictCheckFailed: 'Could not check for existing files; uploading anyway.',
          failed: 'Upload failed: {error}',
          cancelledFile: 'Successfully cancelled upload of `{file}`.',
          cancelledFolder: 'Successfully cancelled upload of `{folder}` ({files}).',
          wrongFile: 'Selected file does not match `{file}`; pick the same file to resume.',
          uploadingInOtherTab: '`{file}` is being uploaded in another tab.',
          insufficientDisk: 'Not enough free disk space: {files} need {needed}, but only {free} is free.',
          cancelledAll: 'All uploads have been cancelled.',
          completedServer: 'Finished uploading {files} to `{server}`.',
          completedAssets: 'Finished uploading {files} to the admin assets.',
          progressServer: 'Uploading {files} to `{server}`...',
          progressAssets: 'Uploading {files} to the admin assets...',
          showFiles: 'Show files',
        },
      },
    },
    pages: {
      oobe: {
        title: 'Setting up {name}',
        steps: {
          welcome: {
            label: 'Welcome',
            description: 'Welcome to Regex',
          },
          register: {
            label: 'Register',
            description: 'Create your account',
          },
          configuration: {
            label: 'Configuration',
            description: 'General settings',
          },
          eggRepositories: {
            label: 'Egg Repositories',
            description: 'Configure egg repositories',
          },
          location: {
            label: 'Location',
            description: 'Create a place for your nodes',
          },
          node: {
            label: 'Node',
            description: 'Setting up your node',
          },
          nodeConfiguration: {
            label: 'Node Configuration',
            description: 'Verifying your node configuration',
          },
          server: {
            label: 'Server',
            description: 'Launching your first server',
          },
          finish: {
            label: 'Finish',
            description: 'Ready! Set! Enjoy!',
          },
        },
        sidebar: {
          progress: '{complete} of {total} complete',
        },
        welcome: {
          title: 'Welcome to Regex',
          subtitle: "Let's get your game server management system up and running!",
          wizardIntro: 'This setup wizard will guide you through:',
          steps: {
            account: 'Creating your administrator account',
            settings: 'Configuring essential system settings',
            location: 'Setting up your server location',
            node: 'Adding your first node',
            server: 'Deploying your first game server',
          },
          button: {
            start: 'Get Started',
          },
        },
        register: {
          title: 'Create Administrator Account',
          alert: {
            title: 'Security Notice',
            description:
              'Choose a strong password. This account will have complete administrative access to all servers and settings.',
          },
          form: {
            usernamePlaceholder: 'admin',
            email: 'Email Address',
            emailPlaceholder: 'admin@example.com',
            firstNamePlaceholder: 'Alan',
            lastNamePlaceholder: 'Turing',
            passwordPlaceholder: 'Enter a strong password',
            confirmPasswordPlaceholder: 'Re-enter your password',
          },
          button: {
            create: 'Create Account & Continue',
          },
        },
        login: {
          title: 'Log back in',
          alert: 'You got logged out during the setup process. Please log back in to continue where you left off.',
          form: {
            usernamePlaceholder: 'admin',
            passwordPlaceholder: 'Enter a strong password',
          },
          button: {
            login: 'Log in & Continue',
          },
        },
        location: {
          title: 'Location Configuration',
          form: {
            locationName: 'Location Name',
            locationNamePlaceholder: 'My home',
            locationFlag: 'Location Flag',
            locationFlagPlaceholder: 'The best country',
            backupName: 'Backup Configuration Name',
            backupNamePlaceholder: 'Unicorn Cloud',
            backupDisk: 'Backup Disk',
            backupDiskPlaceholder: 'Backup Disk',
          },
          skipHint:
            'Skipping the location also skips the node and server steps, since both need a location. You can create them later in the admin area.',
          button: {
            create: 'Create & Continue',
          },
        },
        node: {
          title: 'Node Configuration',
          allocationsTitle: 'Allocations Configuration',
          form: {
            namePlaceholder: 'My Server',
            urlDescription: 'Used for internal communication with the node.',
            publicUrlDescription: 'used for websocket/downloads',
            ip: 'IP',
          },
          error: {
            noLocations: 'Something went wrong. No locations were found.',
          },
          skipHint: 'Skipping the node also skips the server step, since a server needs a node to run on.',
          button: {
            create: 'Create & Continue',
          },
        },
        nodeConfiguration: {
          title: 'Node Configuration',
          error: {
            noNodes: 'Something went wrong. No nodes were found.',
            connectionError:
              'The panel could not reach the node. Check that wings is running and that the node URL (including the port) is correct.',
            frontendConnectionError:
              'Your browser could not reach the node. Check the (public) URL, TLS certificate and firewall. Websockets and downloads depend on this connection.',
          },
          successMessage: 'The connection to your node was successfully verified. You may now continue.',
          skipHint: 'Skipping verification goes straight to the end of the setup, so no server will be created.',
          configurationDescription: 'Place this into the configuration file at `{file}` or run:',
        },
        configuration: {
          title: 'Application Settings',
          form: {
            applicationName: 'Application Name',
            applicationNamePlaceholder: 'Regex',
            applicationUrl: 'Application URL',
            registration: 'Enable Registration',
            registrationDescription: 'Allow new users to register their own account.',
            registrationDescriptionNoCaptcha:
              'Allow new users to register their own account. No captcha is configured yet, so set one up in the admin settings after setup to keep bots out.',
            securityKeys: 'Enable Security Keys',
            securityKeysDescription:
              'Allow users to sign in with passkeys and hardware security keys, scoped to {rpId}. You can change this later in the admin settings.',
          },
          button: {
            submit: 'Update Settings & Continue',
          },
        },
        eggRepositories: {
          title: 'Egg Repositories',
          description: 'These are the source repositories of your eggs. You may change these repositories at any time.',
          repositories: {
            pterodactylGame: {
              title: 'Pterodactyl Game Eggs',
              description: 'Eggs for games like Minecraft, Terraria, and a lot more.',
              nest: 'Games',
            },
            pterodactylApplication: {
              title: 'Pterodactyl Application Eggs',
              description: 'Eggs for applications like Grafana, Meilisearch, and various databases.',
              nest: 'Applications',
            },
            pterodactylGeneral: {
              title: 'Pterodactyl Generic Eggs',
              description: 'Eggs for generic application runtimes like Node JS, Java, and Rust.',
              nest: 'Generic',
            },
          },
          skipHint:
            'Without an egg repository you can still set up a location and node, but you will not be able to create a server at the end of this setup.',
        },
        server: {
          title: 'Server',
          existingServer: 'A server has already been created. You can change the settings later in the admin menu.',
          egg: {
            title: 'Egg',
            description: "Let's get your first server up and running. What egg would you like to use?",
            nestDescription:
              'To start using this egg, you will need to create a nest, nests are collections of eggs. Give it a name:',
            form: {
              eggRepository: 'Egg Repository',
              nestName: 'Nest Name',
            },
          },
          server: {
            title: 'Server',
          },
          error: {
            noNodes: 'Something went wrong. No nodes were found.',
            noEggRepositories:
              'No egg repositories were imported, so there are no eggs to create a server from. Import one in the Egg Repositories step, or skip this step and create a server later in the admin area.',
          },
          button: {
            create: 'Create & Continue',
            importRepositories: 'Import Egg Repositories',
          },
        },
        finished: {
          title: 'Setup Complete!',
          subtitle: 'Your Regex panel is ready to use',
          setupTitle: "What We've Set Up",
          items: {
            account: 'Administrator Account',
            configuration: {
              title: 'System Configuration',
              subtitle: 'Panel settings and preferences configured',
            },
            eggRepositories: {
              title: 'Egg Repositories',
            },
            location: 'Location',
            node: 'Node',
            server: 'Server',
          },
          badge: {
            skipped: 'Skipped',
          },
          button: 'Go to Dashboard',
        },
      },
      auth: {
        button: {
          login: 'Login',
          loginWith: 'Login with {name}',
        },
        alert: {
          urlMismatch:
            'The application URL does not match the current URL. Expected: `{appUrl}`, Current: `{currentUrl}`.',
        },
        login: {
          title: 'Sign in to {name}',
          homeLabel: 'Go to {name} home',
          footer: {
            label: 'Footer',
            terms: 'Terms',
            privacy: 'Privacy',
            docs: 'Docs',
            contactSupport: 'Contact support',
          },
          error: {
            usernameRequired: 'Please enter a username',
            emailInvalid: 'Enter a valid email address.',
            passwordRequired: 'Enter your password.',
            passwordTooLong: 'Password must be 512 characters or fewer.',
            registrationDisabled: 'No matching Account could be found and registration is currently disabled.',
            userAlreadyExists:
              'An account with this username or email already exists. Sign in another way first, then connect this provider under Account → OAuth Links.',
            oauthFailed: 'Signing in with the provider failed ({code}). Please try again.',
            oauthCancelled: 'Signing in with the provider was cancelled.',
            accountPasswordLoginDisabled:
              'Password sign-in is turned off for this account, sign in with a security key or one of the options below instead.',
            securityKeyRequired:
              'This account requires two-factor authentication, sign in with a security key instead.',
            emailNotVerified:
              'Your email address is not verified with this provider. Verify it there first, then try again.',
            emailReserved: 'The provider returned a reserved email address that cannot be used for an account.',
            passwordLoginDisabled:
              'Password sign-in is turned off on this panel, use one of the options below instead.',
          },
          passkey: {
            error: {
              notSupported: 'Your browser does not support passkeys.',
              unexpected: 'An unexpected error occurred while using your passkey.',
              cancelled: 'Passkey request was cancelled.',
              dismissed:
                'You dismissed or did not interact with the passkey prompt. The used key could also be not registered.',
              invalidState: 'This passkey is not available or already registered.',
              notSupportedType: 'Your browser or device does not support this type of passkey.',
              securityError: 'Passkeys can only be used over HTTPS and with a valid domain.',
              authenticatorError: 'Something went wrong with the authenticator.',
              constraintError: 'The authenticator could not meet the required constraints.',
              noUsernamelessKey:
                'No passkey that can be used without a username was found on this device. If you have one that was set up without "Allow signing in without a username", enter your username first and it will work as usual.',
              noPasskeyRegistered: 'No passkey is registered for this email or username.',
            },
            state: {
              waiting: {
                title: 'Waiting for your passkey',
                description: "Follow your browser's prompt to verify it's you.",
              },
              verifying: {
                title: 'Verifying',
                description: 'Checking your passkey with the server.',
              },
              success: {
                title: 'Welcome back!',
                description: 'Signing you in...',
              },
              error: {
                title: 'Passkey check failed',
              },
            },
          },
          step: {
            username: {
              title: 'Login',
              subtitle: 'Enter your username or email address to continue',
              subtitleProviderOnly: 'Choose a provider to continue',
              form: {
                usernameOrEmailPlaceholder: 'Your username or email address',
              },
              link: {
                forgotPassword: 'Forgot Password',
                notRegistered: 'Not registered?',
                createAccount: 'Create account',
              },
              button: {
                passkeyLogin: 'Sign in with a Passkey',
                oauthLogin: 'OAuth Login',
              },
              passkeySubtitle: 'Pick a passkey saved on this device or a security key',
            },
            passkey: {
              title: 'Authenticate with Passkey',
              subtitle: 'We found a passkey associated with {username}',
              button: {
                usePasskey: 'Use Passkey',
              },
            },
            password: {
              title: 'Enter Password',
              subtitle: 'Please enter your password for {username}',
              form: {
                passwordPlaceholder: 'Enter your password',
              },
              button: {
                signIn: 'Sign In',
                forgotPassword: 'Forgot Password',
              },
              providerHint: 'Signed up with a provider? Use it to sign in instead.',
            },
            totp: {
              title: 'Two-Factor Authentication',
              welcomeBack: 'Welcome back {username}!',
              button: {
                verify: 'Verify Code',
              },
            },
            email: {
              subtitle: 'We can email you a one-time code to finish signing in.',
              resendPrompt: "Didn't get it?",
              resendReady: 'You can request a new code now.',
              sending: 'Sending…',
            },
            totpRecovery: {
              subtitle: 'Enter a recovery code',
              form: {
                label: 'Recovery Code',
                placeholder: 'Enter a recovery code',
              },
            },
          },
        },
        register: {
          title: 'Register',
          heading: 'Create your account',
          subtitle: 'Please enter your details to register',
          checkEmail: 'Check your email',
          emailSubtitle: 'Enter your email and we’ll send you a verification code.',
          codeSubtitle: 'Enter the 6-digit code from that email.',
          sentTo: 'We sent a 6-digit code to {email}.',
          verifiedEmail: 'Email verified',
          emailVerificationUnavailable:
            'Email delivery is not configured, so you can create your account without verification.',
          alreadyHaveAccount: 'Already have an account?',
          form: {
            usernamePlaceholder: 'Your username',
            emailPlaceholder: 'you@example.com',
            firstNamePlaceholder: 'Your first name',
            lastNamePlaceholder: 'Your last name',
            passwordPlaceholder: 'Enter a strong password',
            passwordHint: 'Use 8 or more characters with a mix of letters and numbers.',
          },
          button: {
            register: 'Register',
          },
        },
        forgotPassword: {
          title: 'Forgot Password',
          heading: 'Reset your password',
          checkEmail: 'Check your email',
          subtitle: 'Enter your email to receive instructions on how to reset your password',
          form: {
            emailPlaceholder: 'you@example.com',
          },
          button: {
            request: 'Request Password Reset',
            backToLogin: 'Back to sign in',
            resend: 'Resend link',
          },
          sentTo: 'We sent a reset link to {email}.',
          didntReceive: "Didn't get it?",
          resent: 'Sent again. Give it a minute to arrive.',
          sending: 'Sending…',
          success: 'An email has been sent to you with instructions on how to reset your password.',
        },
        verifyEmail: {
          title: 'Verify Email',
          success: 'Your email address **{email}** has been verified.',
          failed: 'This verification link is invalid or has expired. Request a new one and try again.',
          loginRequired: 'Sign in to the account this link was sent for, then open the link again.',
        },
        resetPassword: {
          title: 'Reset Password',
          subtitle: 'Please enter your new password',
          form: {
            passwordPlaceholder: 'Enter a strong password',
            confirmPasswordPlaceholder: 'Re-enter your password',
          },
          button: {
            reset: 'Reset Password',
            requestNewLink: 'Request a New Link',
          },
          toast: {
            success: 'Password has been reset.',
          },
        },
        oauth: {
          title: 'Authenticate with OAuth',
          subtitle: 'Choose any of the providers below to login',
        },
      },
      account: {
        overview: {
          title: 'Overview',
          description: 'Jump back into your instances, account, settings, and teams.',
        },
        profile: {
          title: 'Profile',
        },
        security: {
          title: 'Security',
        },
        settings: {
          title: 'Settings',
        },
        billing: {
          title: 'Billing',
          description: 'Billing is not available yet.',
        },
        explore: {
          title: 'Explore',
          description: 'Explore is not available yet.',
        },
        support: {
          title: 'Support',
          description: 'Support is not available yet.',
        },
        home: {
          empty: {
            title: 'No Instances',
            description:
              'This account has no instances yet. Instances created for it, or shared with it as a subuser, show up here.',
          },
          emptyGroup: 'This group is empty. Drag an instance here to add it.',
          title: 'Instances',
          tooltip: {
            removeFromGroup: 'Remove from Group',
            addToGroup: 'Add to Group',
            addServerToGroup: 'Add Instances to Group',
            groupActions: 'Group Actions',
            noGroups: 'No groups available to add an instance to',
            noGroup: 'This instance is not in any group',
            team: 'This instance is part of the team {team}',
            foreign: 'This instance is owned by another user, you have access to it as a subuser or administrator',
          },
          tabs: {
            groupedServers: {
              title: 'Grouped Instances',
              page: {
                empty: {
                  title: 'No Instance Groups',
                  description:
                    'Every instance is listed on its own. Create a group to sort instances into sections and reorder them by dragging.',
                  descriptionReadOnly: 'Every instance is listed on its own.',
                },
                button: {
                  createGroup: 'Create Group',
                },
                modal: {
                  createServerGroup: {
                    title: 'Create Instance Group',
                    toast: {
                      created: 'Instance group created.',
                    },
                  },
                  editServerGroup: {
                    title: 'Edit Instance Group',
                    toast: {
                      updated: 'Instance group updated.',
                    },
                  },
                  deleteServerGroup: {
                    title: 'Confirm Instance Group Deletion',
                    toast: {
                      deleted: 'Instance group deleted.',
                    },
                  },
                  addServerToGroup: {
                    title: 'Add Instances to {group}',
                    toast: {
                      added: '{servers} added to group.',
                    },
                  },
                  removeServerFromGroup: {
                    title: 'Confirm Instance Removal',
                    toast: {
                      removed: 'Instance removed from group.',
                    },
                  },
                },
                drag: {
                  blocked: {
                    alreadyInGroup: {
                      title: 'Already in this group',
                      description: 'This instance is already part of {group}.',
                    },
                    groupFull: {
                      title: 'Group is full',
                      description: 'A group cannot hold more than {items}.',
                    },
                  },
                  toast: {
                    moved: 'Instance moved to {group}.',
                  },
                },
              },
            },
            allServers: {
              title: 'All Instances',
              page: {
                modal: {
                  addToServerGroup: {
                    title: 'Add {server} to Instance Group',
                    form: {
                      serverGroup: 'Instance Group',
                    },
                  },
                },
              },
            },
            otherServers: {
              title: "Other Users' Instances",
              page: {
                empty: {
                  description: 'There are no instances owned by other users.',
                },
              },
            },
          },
          bulkActions: {
            select: 'Select instance',
            deselect: 'Deselect instance',
            groupActions: 'Group Actions',
          },
        },
        admin: {
          title: 'Admin',
        },
        account: {
          title: 'Account',
          alert: {
            requireTwoFactor: {
              title: 'Two-Factor Authentication Required',
              description:
                'Two-Factor Authentication is required on your account. Set up one of the following methods to continue using the panel: {methods}.',
              descriptionNoMethods:
                'Two-Factor Authentication is required on your account, but none of the accepted methods are currently available. Please contact an administrator.',
            },
            verifyEmail: {
              title: 'Email Verification Required',
              description:
                'Please verify **{email}** to continue using the panel. Check your inbox for the verification link.',
              descriptionCredentials:
                'Please verify **{email}** before adding security keys, API keys, SSH keys, two-factor or linked accounts. Check your inbox for the verification link.',
              sent: 'Verification email sent to {email}.',
              button: {
                resend: 'Resend Verification Email',
              },
            },
            frozen: {
              title: 'Account Frozen',
              description:
                'Your account has been frozen. You cannot make changes to your account until it is unfrozen. Please contact an administrator for more information.',
            },
          },
          containers: {
            password: {
              title: 'Password',
              button: {
                logOutOthers: 'Log Out Others',
              },
              toast: {
                updated: 'Password updated successfully.',
              },
              form: {
                newPassword: 'New Password',
                confirmNewPassword: 'Confirm New Password',
              },
              modal: {
                logOutOtherSessions: {
                  title: 'Log Out Other Sessions',
                  content:
                    'Your password has been updated. Do you want to log out every session except the one you are currently using? Any other device signed into your account will have to log in again.',
                  toast: {
                    deleted: '{sessions} deleted.',
                  },
                },
              },
            },
            email: {
              title: 'Email',
              toast: {
                updated: 'Email updated successfully.',
                pending: 'Confirmation link sent to {email}. Your address changes once you open it.',
              },
              form: {
                newEmail: 'New Email',
              },
            },
            twoFactor: {
              title: 'Two-Factor Authentication',
              toast: {
                disabled: 'Two-factor authentication disabled successfully.',
                enabled: 'Two-factor authentication enabled successfully. Please copy your recovery codes.',
              },
              modal: {
                disableTwoFactor: {
                  title: 'Disable Two-Factor Authentication',
                  description: 'Disabling two-factor authentication will make your account less secure.',
                },
                setupTwoFactor: {
                  title: 'Setup Two-Factor Authentication',
                  description:
                    "Help protect your account from unauthorized access. You'll be prompted for a verification code each time you sign in.",
                  descriptionQR:
                    'Scan the QR code above using the two-factor authentication app of your choice. Then, enter the 6-digit code generated into the field below.',
                  step: 'Step {step} of {count}',
                  scanLabel: 'Scan',
                  verifyLabel: 'Verify',
                  verifying: 'Verifying…',
                  recoveryLabel: 'Recovery codes',
                  scanTitle: 'Scan the QR code',
                  scanDescription: 'Open your authenticator app and scan the code to add your {name} account.',
                  verifyTitle: 'Enter the code',
                  verifyDescription: 'Type the 6-digit code your app shows for {name} to confirm it works.',
                  recoveryTitle: 'Save your recovery codes',
                  recoveryDescription: 'Each code works once. Use one if you lose access to your authenticator app.',
                  secretLabel: "Can't scan? Enter this key",
                  copySetupKey: 'Copy setup key',
                },
                recoveryCodes: {
                  title: 'Recovery Codes',
                  description:
                    'Below are your recovery codes. Store these in a safe place. If you lose access to your authentication device, you can use these codes to regain access to your account.',
                  savedConfirmation: "I've saved these somewhere safe",
                  copyAll: 'Copy all',
                  copyAllLabel: 'Copy all recovery codes',
                  finish: 'Finish setup',
                  shownOnce: 'Shown once only',
                },
              },
              button: {
                setupTwoFactor: 'Setup Two-Factor',
                enableEmail: 'Enable Email',
                disableEmail: 'Disable Email',
                securityKeys: 'Security Keys',
              },
              twoFactorLastUsed: 'Last used: {timestamp}',
              none: 'No second factor is set up on your account yet.',
              requirementMet: 'Your account meets the two-factor requirement.',
              requirementUnmet: 'Your account does not meet the two-factor requirement yet.',
              notAccepted: 'This method does not count towards the two-factor requirement.',
              lastAcceptedMethod:
                'This is your only method that counts towards the required two-factor authentication. Once it is removed you can only use the Account page until you set up another accepted method.',
              enum: {
                twoFactorMethod: {
                  totp: 'Authenticator App',
                  securityKey: 'Security Key',
                  email: 'Email',
                },
              },
            },
            emailTwoFactor: {
              toast: {
                disabled: 'Email two-factor disabled successfully.',
              },
              tooltip: {
                unavailable:
                  'Email two-factor is unavailable because this panel cannot send the code email right now. Please contact an administrator.',
              },
              modal: {
                enable: {
                  title: 'Enable Email Two-Factor',
                  description:
                    'A one-time code will be sent to **{email}** each time you sign in. Anyone with access to that mailbox can sign in as you.',
                },
                disable: {
                  title: 'Disable Email Two-Factor',
                  description: 'Disabling email two-factor will make your account less secure.',
                },
              },
            },
            passwordLogin: {
              title: 'Password Login',
              enabled: 'You can sign in with your password.',
              disabled: 'Password login is turned off. Only your security keys can sign you in.',
              toast: {
                updated: 'Password login updated successfully.',
              },
              tooltip: {
                needsSecurityKey: 'Add a security key before turning off password login.',
              },
              modal: {
                disable: {
                  title: 'Disable Password Login',
                  description:
                    'Your password will no longer sign you in anywhere, including SFTP. Only your security keys will work, so make sure you can use one before continuing.',
                },
                enable: {
                  title: 'Enable Password Login',
                  description: 'Your password will be able to sign you in again.',
                },
              },
            },
            account: {
              title: 'Account Details',
              toast: {
                updated: 'Account details updated successfully.',
              },
            },
            preferences: {
              title: 'Preferences',
              form: {
                toastPosition: 'Toast Position',
                defaultServersTab: 'Default Instances Tab',
                redactAddresses: 'Hide instance addresses (best effort, for screen sharing)',
                animations: 'Enable interface animations',
                adminLinksAtBottom: 'Show admin links at the bottom of the sidebar',
              },
            },
            deleteAccount: {
              title: 'Delete Account',
              description: 'Permanently delete your account and all data tied to it. This cannot be undone.',
              tooltip: {
                admin: 'Admin accounts cannot be deleted.',
              },
              modal: {
                title: 'Delete Account',
                description:
                  'This **permanently deletes** your account, including your teams, API keys, SSH keys and instance access. This cannot be undone. Instances you own must be deleted or transferred first.',
              },
            },
            avatar: {
              title: 'Avatar',
              toast: {
                updated: 'Avatar updated successfully.',
                removed: 'Avatar removed successfully.',
                loadFailed: 'Failed to load image preview. Please ensure the file is a valid image.',
              },
              form: {
                avatar: 'Avatar',
              },
            },
          },
        },
        securityKeys: {
          title: 'Security Keys',
          table: {
            columns: {
              credentialId: 'Credential ID',
            },
          },
          tooltip: {
            secureContextRequired: 'A secure context (HTTPS) is required to use security keys.',
            disabled: 'Security keys have been disabled by an administrator.',
            lastKeyPasswordLoginOff:
              'This is your last security key and password login is turned off. Re-enable password login on the Security page before removing it.',
            lastKeyPasswordLoginDisabled:
              'This is your last security key and password login is disabled on this instance. Removing it would lock you out.',
          },
          alert: {
            disabled:
              'Security keys have been disabled by an administrator. Your existing keys are listed below and can still be removed, but they cannot be used to sign in and no new keys can be created.',
          },
          modal: {
            createSecurityKey: {
              title: 'Create Security Key',
              allowUsernamelessLogin: 'Allow signing in without a username',
              allowUsernamelessLoginDescription:
                'Saves the passkey onto the device so you can pick it from a list instead of typing your username. Hardware security keys have limited storage and may refuse it - if setup fails, turn this off and try again.',
              toast: {
                created: 'Security key created successfully.',
                aborted: 'Security key creation aborted.',
              },
              state: {
                waiting: {
                  title: 'Waiting for your security key',
                  description: "Follow your browser's prompt to create the passkey.",
                },
                verifying: {
                  title: 'Registering',
                  description: 'Saving your new passkey.',
                },
                success: {
                  title: 'Passkey ready!',
                  description: 'You can now use {name} to sign in.',
                },
                error: {
                  title: 'Setup did not complete',
                  description: 'You can adjust the settings and try again.',
                },
              },
            },
            editSecurityKey: {
              title: 'Edit Security Key',
              toast: {
                updated: 'Security key updated successfully.',
              },
            },
            deleteSecurityKey: {
              title: 'Confirm Security Key Deletion',
              toast: {
                deleted: 'Security key deleted successfully.',
              },
            },
          },
        },
        sessions: {
          title: 'Sessions',
          button: {
            deleteOthers: 'Log Out Others',
          },
          tooltip: {
            noOtherSessions: 'There are no other sessions to log out.',
          },
          table: {
            columns: {
              thisDevice: 'This Device?',
              userAgent: 'User Agent',
            },
          },
          modal: {
            deleteSession: {
              title: 'Confirm Session Deletion',
              content: 'Are you sure you want to delete the session **{ip}** from your account?',
              toast: {
                deleted: 'Session deleted.',
              },
            },
            deleteOtherSessions: {
              title: 'Confirm Session Deletion',
              content:
                'Are you sure you want to log out every session except the one you are currently using? Any other device signed into your account will have to log in again.',
              toast: {
                deleted: '{sessions} deleted.',
              },
            },
          },
        },
        shortcuts: {
          title: 'Keyboard Shortcuts',
          subtitle: 'Use these keyboard shortcuts to navigate and interact with the panel more efficiently.',
          detectedMac: 'macOS detected',
          detectedWindows: 'Windows/Linux detected',
          label: {
            disabled: 'Disabled',
            modified: 'Modified',
            recording: 'Press keys...',
          },
          button: {
            rebind: 'Rebind',
            resetAll: 'Reset All',
            copy: 'Copy All',
            paste: 'Paste',
          },
          toast: {
            imported: 'Updated {shortcuts}.',
            importedNone: 'No shortcuts were changed.',
            importErrors: 'Ignored {unknown} and {invalid}.',
            resetAll: 'All shortcuts reset to defaults.',
            conflict: 'This key combination is also used by: {shortcuts}.',
          },
          general: {
            title: 'General',
            undo: 'Undo the last action',
            quickActions: 'Open quick actions',
            save: 'Save the current form',
          },
          fileManager: {
            title: 'File Manager',
            selectAll: 'Select all files',
            cutFiles: 'Cut selected files',
            copyFiles: 'Copy selected files',
            duplicateFile: 'Duplicate selected file',
            pasteFiles: 'Paste files',
            searchFiles: 'Search files',
            moveUpDirectory: 'Move Up a directory',
            moveUpSelection: 'Move Up the selection',
            moveDownSelection: 'Move Down the selection',
            renameFile: 'Rename file',
            deselectAll: 'Deselect all files',
            deleteFiles: 'Delete selected files',
            closeEditorTab: 'Close the active editor tab',
            nextEditorTab: 'Next editor tab',
            previousEditorTab: 'Previous editor tab',
            increaseEditorFontSize: 'Increase the editor font size',
            decreaseEditorFontSize: 'Decrease the editor font size',
            resetEditorFontSize: 'Reset the editor font size',
          },
          table: {
            title: 'Table Navigation',
            previousPage: 'Previous page',
            nextPage: 'Next page',
            firstPage: 'First page',
            lastPage: 'Last page',
            selectAll: 'Select all rows',
            deselectAll: 'Deselect all rows',
          },
          console: {
            title: 'Server Console',
            searchContent: 'Search in console output',
            previousCommand: 'Previous command in history',
            nextCommand: 'Next command in history',
            increaseFontSize: 'Increase the console font size',
            decreaseFontSize: 'Decrease the console font size',
            resetFontSize: 'Reset the console font size',
          },
        },
        sshKeys: {
          title: 'SSH Keys',
          table: {
            columns: {
              fingerprint: 'Fingerprint',
            },
          },
          modal: {
            createSshKey: {
              title: 'Create SSH Key',
              toast: {
                created: 'SSH key created.',
              },
              button: {
                uploadKeyFile: 'Upload Key File',
              },
              form: {
                publicKey: 'Public Key',
              },
            },
            editSshKey: {
              title: 'Edit SSH Key',
              toast: {
                updated: 'SSH Key updated.',
              },
            },
            importSshKeys: {
              title: 'Import SSH Keys',
              toast: {
                created: '{sshKeys} created.',
              },
            },
            deleteSshKeys: {
              title: 'Confirm SSH Key Deletion',
            },
            deleteSshKey: {
              title: 'Confirm SSH Key Deletion',
              toast: {
                removed: 'SSH key removed.',
              },
            },
          },
        },
        teams: {
          title: 'Teams',
          subtitle: 'Manage who can access groups of your instances in one place.',
          empty: {
            title: 'No Teams',
            description:
              'A team gives a group of people access to several of your instances at once, each through a preset of permissions. Create one to manage that access in a single place.',
            descriptionReadOnly: 'You have not been invited to any team.',
          },
          button: {
            createFirstTeam: 'Create Team',
            accept: 'Accept',
            decline: 'Decline',
            leave: 'Leave Team',
          },
          badge: {
            owner: 'Owner',
            invited: 'Invited',
          },
          table: {
            columns: {
              role: 'Role',
              members: 'Members',
              preset: 'Preset',
              management: 'Management',
              weight: 'Weight',
              joined: 'Joined',
            },
          },
          enum: {
            management: {
              members: 'Members',
              presets: 'Presets',
            },
          },
          toast: {
            inviteAccepted: 'Team invite accepted.',
            inviteDeclined: 'Team invite declined.',
          },
          modal: {
            createTeam: {
              title: 'Create Team',
              toast: {
                created: 'Team created.',
              },
            },
            deleteTeam: {
              title: 'Confirm Team Deletion',
              alert: {
                forceWarning:
                  'Force deletion removes the team together with its members and presets. Every member loses access to its instances immediately.',
              },
              toast: {
                deleted: 'Team deleted.',
              },
            },
            leaveTeam: {
              title: 'Confirm Leaving Team',
              content: 'Are you sure you want to leave **{name}**? You will lose access to its instances.',
              toast: {
                left: 'You left the team.',
              },
            },
          },
          tabs: {
            servers: {
              title: 'Instances',
              empty: {
                title: 'No Instances',
                description:
                  'Members of this team cannot reach anything yet. Add one of your instances to give them access to it.',
                descriptionReadOnly: 'This team has no instances yet.',
              },
              button: {
                attach: 'Add Instances',
              },
              modal: {
                attachServers: {
                  title: 'Add Instances to Team',
                  form: {
                    serversDescription: 'Every member of the team gets access to these instances through their preset.',
                    serversMoveDescription: 'Selected instances that are part of another team will be moved out of it.',
                  },
                },
                detachServers: {
                  title: 'Confirm Instance Removal',
                  content:
                    'Are you sure you want to remove **{servers}** from this team? Its members will lose access to them.',
                },
                detachServer: {
                  title: 'Confirm Instance Removal',
                  content:
                    'Are you sure you want to remove **{server}** from this team? Its members will lose access to it.',
                  toast: {
                    detached: 'Instance removed from team.',
                  },
                },
              },
            },
            members: {
              title: 'Members',
              empty: {
                title: 'No Members',
                description:
                  'Nobody has been invited to this team. Invite someone to give them access to its instances through a preset.',
              },
              button: {
                invite: 'Invite Member',
              },
              form: {
                management: 'Management',
                managementDescription:
                  'What the member may manage besides using the instances: members and presets ranked below their own preset. Leave empty for none.',
                preset: 'Preset',
                presetDescription:
                  'Decides what the member can do on every instance of the team. Only presets you are allowed to hand out are listed.',
              },
              modal: {
                createMember: {
                  title: 'Invite Member',
                  toast: {
                    invited: 'Member invited.',
                  },
                  form: {
                    emailDescription: 'They get access once they accept the invite.',
                  },
                },
                updateMember: {
                  title: 'Update {username}',
                  toast: {
                    updated: 'Member updated.',
                  },
                },
                removeMembers: {
                  title: 'Confirm Member Removal',
                  content: 'Are you sure you want to remove **{members}** from this team?',
                  alert: {
                    skipped: '{members} will be skipped. You can only remove members ranked below your own preset.',
                  },
                },
                removeMember: {
                  title: 'Confirm Member Removal',
                  content: 'Are you sure you want to remove **{username}** from this team?',
                  toast: {
                    removed: 'Member removed.',
                  },
                },
              },
            },
            presets: {
              title: 'Presets',
              resourceName: 'Preset',
              subtitle: 'A preset is the set of permissions a member holds on every instance of the team.',
              empty: {
                title: 'No Presets',
                description: 'Members are invited with a preset, so create one first.',
                descriptionReadOnly: 'This team has no presets yet.',
              },
              button: {
                createFirstPreset: 'Create Preset',
              },
              form: {
                weight: 'Weight',
                weightDescription:
                  'Ranks the preset. Members who manage the team can only act on members and presets with a lower weight than their own.',
                weightDescriptionLimited: 'Ranks the preset. It has to stay below your own, so {max} at most.',
                ignoredFilesDescription:
                  'Files and directories matching these patterns will be hidden from members with this preset. Uses gitignore-style glob patterns (e.g. `*.env`, `secrets/`).',
              },
              modal: {
                createPreset: {
                  title: 'Create Preset',
                  toast: {
                    created: 'Preset created.',
                  },
                },
                updatePreset: {
                  title: 'Update Preset',
                  toast: {
                    updated: 'Preset updated.',
                  },
                },
                deletePresets: {
                  title: 'Confirm Preset Deletion',
                  content:
                    'Are you sure you want to delete **{presets}**? Presets that are still assigned to members cannot be deleted this way.',
                  alert: {
                    skipped: '{presets} will be skipped. You can only delete presets ranked below your own.',
                  },
                },
                deletePreset: {
                  title: 'Confirm Preset Deletion',
                  toast: {
                    deleted: 'Preset deleted.',
                  },
                  form: {
                    replacement: 'Replacement Preset',
                    replacementDescription:
                      'Members holding the deleted preset are moved to this one. Required while the preset is still assigned.',
                  },
                },
              },
            },
            activity: {
              title: 'Activity',
            },
            general: {
              toast: {
                updated: 'Team updated.',
              },
              settings: {
                title: 'Team Settings',
              },
              membership: {
                title: 'Your Membership',
                content:
                  'This team is owned by **{owner}**. Your preset is **{preset}**, with management set to **{management}**.',
              },
            },
          },
        },
        commandSnippets: {
          title: 'Command Snippets',
          table: {
            columns: {
              appliesTo: 'Applies To',
            },
          },
          form: {
            eggsPlaceholder: 'Select Eggs',
            matcher: 'Applies To',
            matcherDescription: 'Decides on which instances this snippet is available, by their egg.',
          },
          enum: {
            matcherType: {
              never: 'Never (Available nowhere)',
              all: 'All (Available on every instance)',
              eggs: 'Eggs',
            },
          },
          modal: {
            createCommandSnippet: {
              title: 'Create Command Snippet',
              toast: {
                created: 'Command snippet created.',
              },
            },
            editCommandSnippet: {
              title: 'Edit Command Snippet',
              toast: {
                updated: 'Command snippet updated.',
              },
            },
            deleteCommandSnippets: {
              title: 'Confirm Command Snippet Deletion',
            },
            deleteCommandSnippet: {
              title: 'Confirm Command Snippet Deletion',
              toast: {
                removed: 'Command snippet removed.',
              },
            },
            duplicateCommandSnippet: {
              title: 'Duplicate Command Snippet',
              toast: {
                duplicated: 'Command snippet duplicated.',
              },
            },
          },
        },
        oauthLinks: {
          title: 'OAuth Links',
          button: {
            connect: 'Connect',
            connectTo: 'Connect to {provider}',
          },
          table: {
            columns: {
              providerName: 'Provider Name',
            },
          },
          alert: {
            lastLoginMethod: {
              title: 'OAuth Is Your Only Way to Sign In',
              description:
                'Your account has no password or security key, so at least one OAuth link has to stay. {passwordLink} to be able to remove it.',
              passwordLink: 'Set a password on your account',
            },
          },
          tooltip: {
            lastLoginMethod: 'This is your last way to sign in. Set a password on your account before removing it.',
            notManageable: 'This provider does not allow removing the connection yourself. Contact an administrator.',
            notLinkable: 'An administrator has turned off connecting to this provider from this page.',
            nothingToConnect: 'There are no other providers you can connect to.',
          },
          modal: {
            deleteOAuthLinks: {
              title: 'Confirm OAuth Link Deletion',
              alert: {
                skipped:
                  '{oauthLinks} will be skipped. Links to providers that do not allow unlinking cannot be removed.',
                keptLast:
                  'One link will be kept, it is your last way to sign in. Set a password on your account to remove it.',
              },
            },
            deleteOAuthLink: {
              title: 'Confirm OAuth Link Deletion',
              content: 'Are you sure you want to delete the **{provider}** connection from your account?',
              toast: {
                removed: 'OAuth Link removed.',
              },
            },
          },
        },
        apiKeys: {
          title: 'API Keys',
          button: {
            apiDocumentation: 'API Documentation',
            copyUuid: 'Copy UUID',
          },
          badge: {
            unrestrictedAdmin: 'Unrestricted Admin',
          },
          alert: {
            unrestrictedAdmin:
              'This API key will act as a **full administrator signed in with a session** wherever the panel normally refuses API keys. As long as your account is an administrator, anyone holding it can grant and revoke admin status, create, modify and impersonate other administrators, change the password and email of any account including your own, link any identity to any account, change how OAuth providers identify users, and change mail delivery, storage, panel URL, two-factor, password login, WebAuthn and Cap captcha API URL settings. That is enough to take over this panel entirely. The permissions you select for it still apply, so only grant the ones it needs, and only enable this for automation you fully control.',
          },
          tooltip: {
            keyStartOnly: 'Only the start of the key is shown, the full key is only visible once after (re)creation.',
          },
          table: {
            columns: {
              key: 'Key',
              permissions: 'User / Server / Admin Permissions',
              expires: 'Expires',
            },
          },
          toast: {
            enabled: 'API key enabled.',
            disabled: 'API key disabled.',
          },
          modal: {
            createApiKey: {
              title: 'Create API Key',
              toast: {
                created: 'API key created.',
              },
            },
            updateApiKey: {
              title: 'Update API Key',
              toast: {
                updated: 'API key updated.',
              },
            },
            enableUnrestrictedAdmin: {
              title: 'Confirm Enabling Unrestricted Admin',
              content: 'Are you sure you want to give this API key **unrestricted admin** access?',
            },
            duplicateApiKey: {
              title: 'Duplicate API Key',
              toast: {
                duplicated: 'API key duplicated.',
              },
            },
            recreateApiKey: {
              title: 'Recreate API Key',
              content:
                'Recreating an API key will generate a new key and invalidate the old one. Are you sure you want to recreate the API key **{name}**?',
              toast: {
                recreated: 'API key recreated.',
              },
            },
            deleteApiKeys: {
              title: 'Confirm API Key Deletion',
            },
            deleteApiKey: {
              title: 'Confirm API Key Deletion',
              toast: {
                removed: 'API key removed.',
              },
            },
            apiKeyToken: {
              titleCreated: 'API Key Created',
              titleRecreated: 'API Key Recreated',
              descriptionCreated:
                'Your new API key has been created. Make sure to copy it now, as it will not be shown again.',
              descriptionRecreated:
                'Your API key has been recreated. Make sure to copy the new key now, as it will not be shown again.',
            },
          },
          form: {
            allowedIps: 'Allowed IPs',
            userPermissions: 'User Permissions',
            serverPermissions: 'Server Permissions',
            adminPermissions: 'Admin Permissions',
            unrestrictedAdmin: 'Unrestricted Admin',
            unrestrictedAdminDescription:
              'Lets this API key pass the checks that otherwise require an administrator signed in with a session.',
          },
          create: {
            title: 'Create API Key',
            subtitle: 'An application is requesting an API key to be created for your account.',
            alert: {
              adminPermissions:
                'This API key requests **admin permissions**. Anyone in possession of this key will be able to perform administrative actions on this panel in your name. Only continue if you absolutely trust the requesting application.',
              callbackUrl: 'After creation, the new API key will be sent to **{url}**.',
              limitReached:
                'You already have the maximum of **{items}**. Delete one under API Keys before creating a new one.',
              droppedPermissions:
                'The application also asked for these permissions, which are unknown or not available to your account and will not be granted: {permissions}',
            },
            noPermissions: 'This API key will not have any permissions.',
            keyCreated: 'Your new API key has been created. Make sure to copy it now, as it will not be shown again.',
            button: {
              goToApiKeys: 'Go to API Keys',
            },
          },
          update: {
            title: 'Update API Key',
            subtitle: 'An application is requesting changes to the permissions of one of your API keys.',
            alert: {
              replaceMode:
                'This request **replaces** the permissions of this API key. Permissions marked as removed will be revoked.',
              callbackUrl: 'After updating, you will be returned to **{url}**.',
            },
            badge: {
              added: 'Added',
              existing: 'Granted',
              removed: 'Removed',
            },
            noChanges: 'This request does not change the permissions of this API key.',
            keyUpdated: 'The permissions of your API key have been updated.',
          },
        },
        activity: {
          title: 'Activity',
        },
      },
      admin: {
        categories: {
          infrastructure: 'Infrastructure',
          eggs: 'Nests & Eggs',
          databases: 'Databases',
          storage: 'Storage',
          access: 'Users & Access',
          system: 'System',
        },
        home: {
          title: 'Home',
          alert: {
            newPanelVersion:
              'A new version is available for the panel! You are currently on {current} and the latest version is {latest}. You may want to consider upgrading. [Click here]({upgradeUrl}) to view upgrade instructions.',
            extensionBuildFailed: {
              content: 'The last extension build failed.',
              link: 'View extensions',
            },
          },
          tabs: {
            overview: {
              title: 'Overview',
              page: {
                permissionDenied:
                  'You do not have permission to read the statistics that would have been here otherwise. For now, enjoy this bird.',
                card: {
                  systemOverview: 'System Overview',
                  generalStatistics: 'General Statistics',
                  backupStatistics: 'Backup Statistics',
                },
                system: {
                  memoryUsage: 'Memory Usage ({process} used by Panel)',
                  memoryValue: '{used} / {total} ({percent}%)',
                  kernelVersion: 'Kernel Version ({architecture})',
                  containerType: 'Container Type',
                  databaseVersion: 'Database Version ({size})',
                  cacheVersion: 'Cache Version',
                  cacheCalls: 'Cache Calls',
                  cacheHits: 'Cache Hits ({percent}%)',
                  cacheMisses: 'Cache Misses ({percent}%)',
                  cacheAverageLatency: 'avg. {latency}',
                  slowestCachedCall: 'Slowest Cached Call',
                  cacheBreakdown: {
                    title: 'Call Breakdown',
                    calls: 'Calls',
                    averageLatency: 'Avg. Latency',
                    localHits: 'Memory hit',
                    remoteHits: 'Redis hit',
                    coalescedWaits: 'Waited on another call',
                    misses: 'Computed',
                  },
                },
                enum: {
                  containerType: {
                    none: 'None detected',
                    official: 'Official',
                    officialAio: 'Official AIO',
                    officialHeavy: 'Official Heavy',
                    officialHeavyAio: 'Official Heavy AIO',
                  },
                },
                stats: {
                  users: 'Users',
                  servers: 'Servers',
                  locations: 'Locations',
                  nodes: 'Nodes',
                  nestEggs: 'Nest Eggs',
                  databaseHosts: 'Database Hosts',
                  backupConfigurations: 'Backup Configurations',
                  roles: 'Roles',
                },
              },
            },
            updates: {
              title: 'Updates',
              page: {
                alert: {
                  extensionUpdateErrors: 'There were errors checking for updates for some extensions.',
                },
                card: {
                  panelVersion: 'Panel Version',
                  versionHistory: 'Version History',
                  outdatedExtensions: 'Outdated Extensions',
                  outdatedNodes: 'Outdated Nodes',
                  outdatedDatabaseAgentHosts: 'Outdated Database Agent Hosts',
                },
                panelVersion:
                  'Your panel is currently running version `{current}`. The latest available version is `{latest}`.',
                button: { recheck: 'Recheck for Updates' },
                toast: { recheckComplete: 'Recheck complete.' },
                selectHistory: 'Select an update history to view.',
                historyPanel: 'Panel',
                historyExtension: 'Extension: {name}',
                extensionsUpToDate: 'All extensions are up to date.',
                extensionsOutdated: 'Some extensions are outdated or had errors when checking for updates.',
                noChangelog: 'No changelog',
                nodesUpToDate: 'Seems like all nodes are up to date. ({failed} failed to check)',
                nodesOutdatedSummary: 'Some nodes are outdated. ({outdated} outdated, {failed} failed to check)',
                databaseAgentHostsUpToDate:
                  'Seems like all database agent hosts are up to date. ({failed} failed to check)',
                databaseAgentHostsOutdatedSummary:
                  'Some database agent hosts are outdated. ({outdated} outdated, {failed} failed to check)',
                badge: { latestVersion: 'Latest {version}' },
                table: {
                  installed: 'Installed',
                  packageName: 'Package Name',
                  latestVersion: 'Latest Version',
                  changes: 'Changes',
                  error: 'Error',
                },
              },
            },
            health: {
              title: 'Health',
              page: {
                card: {
                  generalHealth: 'General Health',
                  extensionMigrationHealth: 'Extension Migration Health',
                  desyncNodes: 'Desync Nodes',
                  reverseProxy: 'Reverse Proxy',
                  debugMode: 'Debug Mode',
                },
                appliedMigrations: 'Applied Migrations ({percent}%)',
                migrationsValue: '{applied} / {total}',
                avgNtpOffset: 'Avg. NTP Offset',
                noExtensions: 'No extensions found.',
                nodesSynced:
                  'Seems like all nodes have a synced clock (within 5 seconds of panel clock). ({failed} failed to check)',
                nodesDesync:
                  "Some nodes have desync clocks (over 5 seconds off of the panel's clock). This can cause file download/console issues. ({desync} desync, {failed} failed to check)",
                alert: {
                  flagged: 'Some health checks need attention: {cards}',
                },
                proxiesOk:
                  'No IP address is shared by an unusual number of users. ({activeUsers} active users in the last 7 days)',
                proxiesSuspicious:
                  'Some IP addresses are shared by an unusual number of users. This usually means the panel sees the IP of a reverse proxy instead of the real client IP. ({activeUsers} active users in the last 7 days)',
                proxyHintUntrusted: 'Add this IP to `APP_TRUSTED_PROXIES` if it belongs to your reverse proxy.',
                proxyHintTrusted:
                  'This IP is already trusted, make sure the proxy sends an `X-Forwarded-For` or `X-Real-IP` header.',
                debugEnabled: 'Debug mode is currently enabled.',
                debugDisabled: 'Debug mode is currently disabled.',
                debugResetNote: 'This setting will be reset to the default ({default}) when the application restarts.',

                table: {
                  packageName: 'Package Name',
                  applied: 'Applied',
                  total: 'Total',
                  desync: 'Desync',
                  sessions: 'Sessions',
                  hint: 'Hint',
                  appliedValue: '{applied} ({percent}%)',
                },
                button: {
                  enableDebug: 'Enable Debug Mode',
                  disableDebug: 'Disable Debug Mode',
                },
                toast: {
                  debugEnabled: 'Debug mode enabled.',
                  debugDisabled: 'Debug mode disabled.',
                },
              },
            },
          },
        },
        settings: {
          title: 'Settings',
          tabs: {
            application: {
              title: 'Application',
              page: {
                title: 'Application Settings',
                form: {
                  additionalUrls: 'Additional URLs',
                  additionalUrlsDescription:
                    'Other addresses the panel is reachable at. Logins, OAuth and self-service emails use whichever URL the request came in on; everything else uses the main URL. Security keys only work on URLs under the WebAuthn RP ID.',
                  iconLight: 'Icon (Light Mode)',
                  banner: 'Banner',
                  bannerLight: 'Banner (Light Mode)',
                  sessionCookie: 'Session Cookie',
                  sessionDurationSeconds: 'Session Duration (seconds)',
                  reauthenticationWindowSeconds: 'Reauthentication Window (seconds)',
                  reauthenticationWindowSecondsDescription:
                    'How long a confirmed identity stays valid for sensitive account changes before the user has to confirm again. Deleting the account, disabling two-factor authentication or removing a security key always needs a fresh confirmation.',
                  twoFactorRequirement: 'Two-Factor Authentication Requirement',
                  emailTwoFactorEnabled: 'Email Two-Factor',
                  emailTwoFactorEnabledDescription:
                    'Let users receive a one-time login code by email. Requires a configured mail transport.',
                  twoFactorAcceptedMethods: 'Accepted Two-Factor Methods',
                  twoFactorAcceptedMethodsDescription:
                    'Which enrolled factors count towards the two-factor requirement. Email is off by default: password resets also go through email, so it is not independent of the password.',
                  twoFactorAcceptedMethodsNoneAvailable:
                    'At least one accepted method must be available, otherwise users who require two-factor can never satisfy it.',
                  emailVerificationRequired: 'Require Email Verification',
                  emailVerificationRequiredDescription:
                    'New users must confirm their email address before they can use the panel. Requires a configured mail transport.',
                  emailTwoFactorEnabledNoMail:
                    'No mail transport is configured, so login codes cannot be sent. Configure one on the Mail tab first.',
                  emailVerificationRequiredForCredentials: 'Require Verified Email for Credentials',
                  emailVerificationRequiredForCredentialsDescription:
                    'Users must confirm their email address before adding security keys, API keys, SSH keys, two-factor or linked accounts, and email changes always need confirmation. Also applies while Require Email Verification is on. Requires a configured mail transport.',
                  emailVerificationRequiredNoMail:
                    'No mail transport is configured, so verification emails cannot be sent. Configure one on the Mail tab first.',
                  emailRequiresMail: 'This needs a mail transport, turn it off or configure one on the Mail tab.',
                  registrationEnabledNoPasswordLogin:
                    'Local registration uses passwords, so it does not work while password login is disabled.',
                  telemetryEnabled: 'Enable Telemetry',
                  telemetryEnabledDescription:
                    'Allow Regex to collect limited and anonymous usage data to help improve the application.',
                  registrationEnabled: 'Enable Registration',
                  passwordLoginEnabled: 'Enable Password Login',
                  passwordLoginEnabledDescription:
                    'Let users sign in with a username and password. Turning this off leaves OAuth providers and security keys as the only way in, and also stops local registration, password resets and SFTP password authentication.',
                },
                alert: {
                  noMail:
                    'Email two-factor and email verification need a mail transport. Turn them off or configure one on the {link}.',
                  noMailLink: 'Mail tab',
                },
                section: {
                  general: 'General',
                  branding: 'Branding',
                  authentication: 'Authentication',
                  sessions: 'Sessions',
                  telemetry: 'Telemetry',
                },
                enum: {
                  twoFactorMethod: {
                    totp: 'Authenticator App (TOTP)',
                    securityKey: 'Security Key',
                    email: 'Email',
                  },
                  twoFactorMethodUnavailable: {
                    securityKey: 'Security Key (WebAuthn is disabled)',
                    email: 'Email (Email Two-Factor is off)',
                    emailNoMail: 'Email (no mail transport is configured)',
                  },
                  twoFactorRequirement: {
                    admins: 'Admins',
                    allUsers: 'All Users',
                    none: 'None',
                  },
                },
                button: {
                  previewTelemetry: 'Preview Telemetry',
                },
                toast: {
                  updated: 'Application settings updated.',
                },
                modal: {
                  disableTelemetry: {
                    title: 'Confirm Disabling Telemetry',
                    content:
                      'Are you sure you want to disable telemetry? Telemetry helps us improve Regex by providing anonymous usage data. Disabling telemetry will prevent any data from being sent.',
                  },
                  enableRegistration: {
                    title: 'Confirm Enabling Registration',
                    content:
                      'Are you sure you want to enable registration? Enabling registration allows anyone to create an account on this panel.',
                    noCaptcha: 'No captcha is configured, so bots can sign up freely. Configure one on the {link}.',
                    noCaptchaLink: 'Captcha tab',
                  },
                  disablePasswordLogin: {
                    title: 'Confirm Disabling Password Login',
                    content:
                      'Are you sure you want to disable password login? Everyone will need an OAuth provider or a security key to sign in, and local registration, password resets and SFTP password authentication will stop working. Make sure you can still sign in yourself before continuing.',
                    yourOptions: 'Your other ways to sign in:',
                    oauthLink: 'OAuth: {provider}',
                    securityKey: 'Security key',
                    checking: 'Checking your sign-in options...',
                    checkFailed: 'Could not check your sign-in options, make sure you can still sign in yourself.',
                    noProviders: 'No OAuth provider is enabled. Enable one before disabling password login.',
                    noOptions:
                      'You have no link to an enabled OAuth provider and no security key, so you would be locked out. Link an OAuth account or add a security key first.',
                  },
                  telemetryPreview: {
                    title: 'Telemetry Preview',
                  },
                },
              },
            },
            metadata: {
              title: 'Metadata',
              page: {
                title: 'Metadata Settings',
                form: {
                  descriptionDescription: 'Shown under the title in search results and link previews.',
                  ogImage: 'Preview Image',
                  ogImageDescription: 'Shown in link previews. Must be a PNG or JPEG, not SVG.',
                  themeColor: 'Theme Color',
                  themeColorDescription: 'Tints the browser UI on mobile and link previews.',
                  indexable: 'Allow Search Engine Indexing',
                  twitterCard: 'Twitter Card Type',
                  pwa: 'Installable App (PWA)',
                  pwaName: 'App Name',
                  pwaNameDescription: 'Shown in the install prompt and on the splash screen.',
                  pwaShortName: 'Short App Name',
                  pwaShortNameDescription: 'Shown under the home screen icon when the full name does not fit.',
                  pwaIcons: 'App Icons',
                  pwaIconsDescription:
                    'Square PNGs of 192x192 and 512x512, or an SVG. Without any, the default icons are used. Keep the logo of a maskable icon inside the middle 80%, Android crops the rest.',
                  pwaScreenshots: 'Screenshots',
                  pwaScreenshotsDescription:
                    'Shown in the install dialog. Wide screenshots are used on desktop, narrow ones on mobile.',
                  pwaShortcuts: 'Shortcuts',
                  pwaShortcutsDescription: 'Shown when long-pressing or right-clicking the installed app icon.',
                  pwaCategories: 'Categories',
                  pwaCategoriesDescription:
                    'Lowercase words that app stores use for sorting, such as utilities or games.',
                  pwaCategoriesInvalid: 'Categories may only contain lowercase letters, digits and dashes.',
                  imageUrl: 'Image URL',
                  imageSizes: 'Sizes',
                  imageSizesDescription: 'Filled in from the image once it loads.',
                  iconPurpose: 'Purpose',
                  screenshotFormFactor: 'Form Factor',
                  screenshotLabel: 'Label',
                  shortcutShortName: 'Short Name',
                  shortcutUrl: 'Path',
                  pwaDisplay: 'Display Mode',
                  pwaBackgroundColor: 'Splash Screen Color',
                  pwaBackgroundColorDescription: 'Background of the splash screen shown while the app opens.',
                },
                enum: {
                  twitterCard: {
                    summary: 'Summary',
                    summaryLargeImage: 'Summary with Large Image',
                  },
                  pwaDisplay: {
                    standalone: 'Standalone',
                    fullscreen: 'Fullscreen',
                    minimalUi: 'Minimal UI',
                    browser: 'Browser Tab',
                  },
                  iconPurpose: {
                    any: 'Any',
                    maskable: 'Maskable',
                    monochrome: 'Monochrome',
                  },
                  screenshotFormFactor: {
                    any: 'Any',
                    wide: 'Wide (desktop)',
                    narrow: 'Narrow (mobile)',
                  },
                },
                placeholder: {
                  description: 'Manage your game servers and services with {name}.',
                },
                button: {
                  autofill: 'Autofill',
                  addIcon: 'Add Icon',
                  addScreenshot: 'Add Screenshot',
                  addShortcut: 'Add Shortcut',
                },
                toast: {
                  updated: 'Metadata settings updated.',
                },
              },
            },
            storage: {
              title: 'Storage',
              page: {
                title: 'Storage Settings',
                form: {
                  driver: 'Driver',
                },
                enum: {
                  driver: {
                    filesystem: 'Filesystem',
                    s3: 'S3',
                  },
                },
                toast: {
                  updated: 'Storage settings updated.',
                },
                modal: {
                  changeStorageType: {
                    title: 'Confirm Changing Storage Type',
                    content:
                      'Are you sure you want to change the storage type? Changing the storage type will cause the application to look for assets (e.g. profile pictures) in a different location, which may result in missing assets if they are not moved to the new location manually.',
                  },
                },
                s3: {
                  alert: {
                    permissionsTitle: 'Note on Permissions',
                    permissionsIntro:
                      'To ensure that the storage backend works correctly, please make sure the following subdirectories are publicly accessible over the "Public URL" you provided:',
                    permissionsAssets: 'This is where all admin assets (e.g., icons) will be stored.',
                    permissionsAvatars: 'This is where all user avatars will be stored.',
                    permissionsPublicData: 'This is where extensions can store public data (e.g., images).',
                  },
                  form: {
                    pathStyle: 'Using path-style URLs',
                  },
                },
              },
            },
            mail: {
              title: 'Mail',
              page: {
                title: 'Email Settings',
                enum: {
                  provider: {
                    none: 'None',
                    smtp: 'SMTP',
                    sendmail: 'Sendmail Command',
                    filesystem: 'Filesystem',
                  },
                  tlsMode: {
                    none: 'None',
                    startTls: 'STARTTLS',
                    implicitTls: 'Implicit TLS',
                  },
                },
                toast: {
                  updated: 'Email settings updated.',
                },
                tooltip: {
                  noProvider: 'Save an email provider before sending a test email.',
                },
                alert: {
                  noneInUse:
                    'Email two-factor or email verification is turned on, so the provider cannot be set to None. Turn them off on the {link} first.',
                  noneInUseLink: 'Application tab',
                  credentialsCleared:
                    'Changing the host or port of the SMTP server clears its stored username and password. Enter them again below if the new server needs them.',
                },
                modal: {
                  sendTestEmail: {
                    title: 'Send Test Email',
                    toast: {
                      sent: 'Test email has been sent successfully.',
                    },
                  },
                },
                smtp: {
                  form: {
                    tlsMode: 'TLS Mode',
                    skipCertValidation: 'Skip Certificate Validation',
                    heloDomain: 'HELO/EHLO Domain',
                    heloDomainDescription:
                      'Domain sent in the HELO/EHLO greeting. Some providers, such as Google Workspace, reject the default.',
                  },
                },
              },
            },
            mailTemplates: {
              title: 'Mail Templates',
              page: {
                title: 'Email Template Settings',
                sidebar: {
                  templates: 'Templates',
                  globalVariables: 'Global Variables',
                  availableVariables: 'Available Variables',
                },
                alert: {
                  syntaxBefore: 'Templates use the',
                  syntaxLink: 'MiniJinja',
                  syntaxMiddle: 'templating syntax. Variables are referenced with',
                  syntaxAnd: 'and control structures like',
                  syntaxOr: 'and',
                  syntaxAfter: 'are supported.',
                  variablesBefore: 'Text fragments are referenced with',
                  variablesAfter:
                    'and are translated per language in the Variables section, so a template only needs one layout for every language a user can pick.',
                  disabledTwoFactor:
                    'Email two-factor is turned on. With this template disabled, users can no longer receive login codes and email stops working as a two-factor method.',
                  disabledVerification:
                    'Email verification is required. With this template disabled, new users cannot receive a verification email and stay locked out of the panel.',
                  credentialsLocked:
                    'This template contains sign-in links or codes, so only administrators can change it.',
                  globalVariablesLocked:
                    'Global variables are part of every template, so only administrators can change them.',
                },
                variables: {
                  title: 'Variables',
                  description: 'Text fragments this template references as',
                  globalDescription: 'Text fragments every template can reference as',
                  descriptionAfter:
                    'Fragments are MiniJinja snippets with access to the same variables as the template. An empty field uses the default shown in it; languages without a value fall back to the English value, then to the built-in translation.',
                  custom: 'Custom',
                  add: 'Add Variable',
                  empty: 'No variables defined.',
                  error: {
                    valueRequired: 'Custom variables need an English value.',
                  },
                  toast: {
                    saved: 'Email variable saved.',
                    created: 'Email variable created.',
                    reset: 'Email variable reset to default.',
                    deleted: 'Email variable deleted.',
                  },
                  modal: {
                    create: {
                      title: 'Create Variable',
                      nameDescription: 'Lowercase letters, digits and underscores, starting with a letter.',
                      valueDescription: 'The English value. Translations can be added after creating the variable.',
                    },
                    reset: {
                      title: 'Reset to default',
                      content:
                        'This will discard your custom values for **{name}** in every language and restore the built-in defaults. This cannot be undone.',
                    },
                    delete: {
                      title: 'Delete Variable',
                      content:
                        'This will delete the custom variable **{name}** in every language. Templates referencing it will render nothing in its place. This cannot be undone.',
                    },
                  },
                },
                form: {
                  subject: 'Subject',
                },
                preview: {
                  editor: 'Editor',
                  preview: 'Preview',
                  desktop: 'Desktop',
                  mobile: 'Mobile',
                  sampleData:
                    'Rendered with sample data and the saved variables, unsaved variable changes are not included. Secrets in settings render as true, never as their value.',
                  unavailable: 'This template does not provide preview data, so it cannot be previewed.',
                  disabled: 'This template is disabled and is not sent.',
                  error: 'Failed to render template',
                },
                toast: {
                  saved: 'Email template saved.',
                  reset: 'Email template reset to default.',
                },
                modal: {
                  reset: {
                    title: 'Reset to default',
                    content:
                      'This will discard your custom template for **{identifier}** and restore the built-in default. This cannot be undone.',
                  },
                  discard: {
                    content: 'You have unsaved changes to **{identifier}**. Switching to another entry discards them.',
                  },
                },
              },
            },
            captcha: {
              title: 'Captcha',
              page: {
                title: 'Captcha Settings',
                toast: {
                  updated: 'Captcha settings updated.',
                },
                cap: {
                  form: {
                    apiUrl: 'Instance URL',
                    apiUrlDescription: 'Public URL of your Cap Standalone instance, without the site key.',
                  },
                },
                recaptcha: {
                  form: {
                    v3: 'V3',
                    threshold: 'Score threshold',
                    thresholdDescription:
                      'Minimum score required to pass verification, from 0 to 1. Higher values are stricter. Default: 0.5.',
                  },
                },
              },
            },
            webauthn: {
              title: 'Webauthn',
              page: {
                title: 'Webauthn Settings',
                form: {
                  enabled: 'Enable Security Keys',
                  enabledDescription:
                    'Allow users to register and sign in with security keys. Existing keys are kept and remain visible, but cannot be used to sign in while this is off.',
                  enabledLocked:
                    'Security keys are the only accepted two-factor method that is available. Accept another method in the application settings before turning this off.',
                  allowDiscoverable: 'Allow Usernameless Login',
                  allowDiscoverableDescription:
                    'Let users store passkeys on their device and pick one from a list instead of typing a username.',
                  rpId: 'RP Id',
                  rpOrigin: 'RP Origin',
                  authenticationTimeoutSeconds: 'Authentication Timeout (seconds)',
                  registrationTimeoutSeconds: 'Registration Timeout (seconds)',
                },
                button: {
                  autofill: 'Autofill',
                },
                toast: {
                  updated: 'Webauthn settings updated.',
                  ipNotAllowed: 'Cannot use WebAuthn on an IP address.',
                },
                modal: {
                  changeRpId: {
                    title: 'Confirm Changing RP Id',
                    content:
                      'Are you sure you want to change the RP Id? Changing the RP Id will break all existing Webauthn credentials and require users to re-register their devices. This can have significant consequences, so please make sure you understand the implications before proceeding.',
                  },
                },
              },
            },
            server: {
              title: 'Server',
              page: {
                title: 'Server Settings',
                form: {
                  maxFileManagerViewSize: 'Max File Manager View Size',
                  maxScheduleStepCount: 'Max Schedule Steps',
                  maxFirewallRuleCount: 'Max Firewall Rules',
                  maxFirewallRuleSourceCount: 'Max Firewall Rule Sources',
                  maxTunnelConnectionCount: 'Max Private Connections per Server',
                  maxTunnelPortCount: 'Max Private Ports per Server',
                  maxFileManagerContentSearchSize: 'Max File Manager Content Search Size',
                  maxFileManagerSearchResults: 'Max File Manager Search Results',
                  maxSubuserCount: 'Max Subuser Count',
                  maxBackupGroupCount: 'Max Backup Groups per Server',
                  maxDatabaseInstanceDatabaseCount: 'Max Databases per Database Instance',
                  maxDatabaseInstanceUserCount: 'Max Users per Database Instance',
                  allowOverwritingCustomDockerImage: 'Allow Overwriting Custom Docker Image',
                  allowOverwritingCustomDockerImageDescription:
                    'If enabled, users will be able to overwrite the Docker image specified in the server configuration using the Eggs list, even if an admin has set a custom Docker image.',
                  allowViewingInstallationLogs: 'Allow Viewing Installation Logs',
                  allowViewingInstallationLogsDescription:
                    'If enabled, users with console read permissions will also be able to view installation logs via the websocket connection. If disabled, installation logs will only be available for admins.',
                  allowAcknowledgingInstallationFailure: 'Allow Acknowledging Installation Failure',
                  allowAcknowledgingInstallationFailureDescription:
                    'If enabled, users will be able to acknowledge installation failures for servers that are in the "Install Failed" state, allowing them to attempt to start the server instead of having to wait for an admin. If disabled, only admins will be able to acknowledge installation failures.',
                  allowViewingTransferProgress: 'Allow Viewing Transfer Progress',
                  allowViewingTransferProgressDescription:
                    'If enabled, users with console read permissions will also be able to view transfer progress logs via the websocket connection. If disabled, transfer progress logs will only be available for admins.',
                  trashRetention: 'Trash Retention',
                  trashRetentionDescription:
                    'How long deleted files stay in a server trash before they are removed permanently. Set to 0 to disable the trash. Files in the trash count towards the server disk limit. Each server can use its own trash settings instead.',
                  trashUsageThreshold: 'Clear Trash at Disk Usage',
                  trashUsageThresholdDescription:
                    'Clear the oldest trash entries once a server reaches this percentage of its disk limit. Set to 0 to only clear the trash when a write would exceed the limit.',
                  allowChangingTrashSettings: 'Allow Changing Trash Settings',
                  allowChangingTrashSettingsDescription:
                    'If enabled, users will be able to set custom trash settings for their servers. If disabled, only admins can change them. Custom settings already set on a server stay in effect.',
                  containerPrelude: 'Container Prelude',
                  containerPreludeDescription:
                    'The terminal prelude used for some status-related messages in the server console.',
                },
                section: {
                  fileManager: 'File Manager',
                  limits: 'Limits',
                  networking: 'Networking',
                  databaseInstances: 'Database Instances',
                  lifecycle: 'Console & Lifecycle',
                  trash: 'Trash',
                },
                toast: {
                  updated: 'Server settings updated.',
                },
              },
            },
            user: {
              title: 'User',
              page: {
                title: 'User Settings',
                form: {
                  maxServerGroupCount: 'Max Server Groups',
                  maxApiKeyCount: 'Max API Keys',
                  maxCommandSnippetCount: 'Max Command Snippets',
                  maxSecurityKeyCount: 'Max Security Keys',
                  maxSshKeyCount: 'Max SSH Keys',
                  maxSettingsCount: 'Max Synced Settings',
                  maxSettingsValueBytes: 'Max Synced Setting Size (bytes)',
                  maxTeamCount: 'Max Teams',
                  maxTeamMemberCount: 'Max Team Members',
                  maxTeamPresetCount: 'Max Team Presets',
                  allowChangingLanguage: 'Allow Changing Language',
                  allowChangingLanguageDescription:
                    'If enabled, users will be able to change their language preferences.',
                  allowChangingAvatar: 'Allow Changing Avatar',
                  allowChangingAvatarDescription: 'If enabled, users will be able to upload and remove their avatar.',
                  allowCreatingTeams: 'Allow Creating Teams',
                  allowCreatingTeamsDescription:
                    'If enabled, users who own a server will be able to create teams. Existing teams keep working either way.',
                  allowDeletingAccount: 'Allow Deleting Account',
                  allowDeletingAccountDescription:
                    'If enabled, users will be able to permanently delete their own account. Users who still own servers cannot delete their account.',
                },
                section: {
                  limits: 'Limits',
                  permissions: 'Permissions',
                },
                routeOrder: {
                  title: 'Client Route Order',
                },
                toast: {
                  updated: 'User settings updated.',
                },
              },
            },
            activity: {
              title: 'Activity',
              page: {
                title: 'Activity Settings',
                form: {
                  adminLogRetentionDays: 'Admin Activity Retention Days',
                  userLogRetentionDays: 'User Activity Retention Days',
                  teamLogRetentionDays: 'Team Activity Retention Days',
                  serverLogRetentionDays: 'Server Activity Retention Days',
                  adminLogRetentionCount: 'Admin Activity Retention Count',
                  userLogRetentionCount: 'User Activity Retention Count',
                  teamLogRetentionCount: 'Team Activity Retention Count',
                  serverLogRetentionCount: 'Server Activity Retention Count',
                  serverLogAdminActivity: 'Log Server Admin Activity',
                  serverLogAdminActivityDescription:
                    "Enable or disable logging of admin activity on servers where the admin isn't an owner or subuser.",
                  serverLogScheduleActivity: 'Log Server Schedule Activity',
                  serverLogScheduleActivityDescription:
                    'Enable or disable logging of activity done by server schedules.',
                  serverHideActivityIps: 'Hide Server Activity IPs',
                  serverHideActivityIpsDescription:
                    'Hide IP addresses in server activity logs, even from the server owner. Users always see the IP addresses of their own activity.',
                  teamHideActivityIps: 'Hide Team Activity IPs',
                  teamHideActivityIpsDescription:
                    'Hide IP addresses in team activity logs, even from the team owner. Team managers only ever see the IP addresses of their own activity.',
                },
                enum: {
                  serverHideActivityIps: {
                    admins: 'Admins',
                    allUsers: 'All Users',
                    none: 'None',
                  },
                },
                toast: {
                  updated: 'Activity settings updated.',
                },
              },
            },
            ratelimits: {
              title: 'Ratelimits',
              page: {
                title: 'Ratelimit Settings',
                form: {
                  hits: 'Hits',
                  hitsDescription: 'Maximum number of requests allowed per window.',
                  windowSeconds: 'Window',
                  windowSecondsDescription: 'Window duration in seconds.',
                },
                exemptions: {
                  title: 'Exemptions',
                  form: {
                    exemptIps: 'Exempt IPs',
                    exemptIpsDescription:
                      'IP addresses or CIDR ranges that skip the client and remote ratelimits. Login and per-server limits still apply.',
                    exemptApiKeys: 'Exempt API Keys',
                    exemptApiKeysDescription:
                      'UUIDs of API keys that skip the client ratelimit. Users can copy the UUID from the context menu of their API keys. Deleted keys are removed automatically.',
                  },
                },
                toast: {
                  updated: 'Rate limit settings updated.',
                },
              },
            },
            apiDocs: {
              title: 'API Docs',
              page: {
                title: 'API Documentation Settings',
                form: {
                  access: 'Access',
                  accessDescription: 'Who can open the API documentation.',
                  groups: 'Documented Groups',
                  groupsDescription: 'Endpoint groups to include in the documentation.',
                  hiddenPaths: 'Hidden Paths',
                  hiddenPathsDescription: 'Endpoints to leave out of the documentation. Supports * and ** wildcards.',
                  hiddenPathsInvalid: 'Every path has to start with a slash and be at most 255 characters long.',
                },
                enum: {
                  access: {
                    everyone: 'Everyone',
                    users: 'Logged-in Users',
                    admins: 'Admins',
                    disabled: 'Nobody (Disabled)',
                  },
                  group: {
                    auth: 'Authentication',
                    client: 'Client',
                    admin: 'Admin',
                    remote: 'Remote (Wings)',
                    other: 'Other',
                  },
                },
                toast: {
                  updated: 'API documentation settings updated.',
                },
              },
            },
            updates: {
              title: 'Updates',
              page: {
                title: 'Update Settings',
                alert:
                  'Release tokens are optional. They are only needed when nodes or database agent hosts upgrade from a private fork, or when the GitHub API rate limits unauthenticated downloads. Use a fine-grained token with read-only **Contents** access to the release repository and nothing else, and give it an expiry date. The token is sent to every node or database agent host you upgrade, and only when the admin starting the upgrade can also read the panel settings.',
                form: {
                  wingsReleaseToken: 'Wings Release Token',
                  dbAgentReleaseToken: 'Database Agent Release Token',
                },
                toast: {
                  updated: 'Release tokens updated.',
                },
              },
            },
          },
        },
        announcements: {
          title: 'Announcements',
          resourceName: 'Announcement',
          tabs: {
            general: {
              page: {
                modal: {
                  delete: {
                    title: 'Confirm Announcement Deletion',
                  },
                  duplicate: {
                    content: 'Are you sure you want to duplicate **{title}**?',
                  },
                },
                form: {
                  dismissibleEnd: 'Dismissible End',
                  enabledStart: 'Enabled Start',
                  enabledEnd: 'Enabled End',
                  locations: 'Locations',
                  locationsDescription: 'Leave empty to apply to all locations.',
                  nodes: 'Nodes',
                  nodesDescription: 'Leave empty to apply to all nodes.',
                  backupConfigurations: 'Backup Configurations',
                  backupConfigurationsDescription: 'Leave empty to apply to all backup configurations.',
                  eggsPlaceholder: 'Select Eggs',
                  dismissible: 'Dismissible',
                },
                titleCreate: 'Create Announcement',
                titleUpdate: 'Update Announcement',
              },
            },
          },
          enum: {
            announcementType: {
              info: 'Info',
              success: 'Success',
              warning: 'Warning',
              error: 'Error',
            },
          },
        },
        assets: {
          title: 'Assets',
          button: {
            newDirectory: 'New Directory',
            upload: 'Upload',
            copyLink: 'Copy Link',
          },
          quickAction: {
            uploadFiles: 'Upload Assets',
            parentDirectory: 'Go to Parent Directory',
            deleteSelection: 'Delete Selection',
          },
          dropzone: {
            title: 'Drop files or folders here to upload',
          },
          toast: {
            assetDeleted: 'Asset deleted.',
            assetsDeleted: '{assets} deleted.',
          },
          modal: {
            createDirectory: {
              title: 'New Directory',
              createdAs: 'Opens {path}. The directory is created once you upload a file to it.',
            },
            deleteAssets: {
              title: 'Confirm Asset Deletion',
            },
            deleteAsset: {
              title: 'Delete Asset',
              content: 'Are you sure you want to delete this asset? This action cannot be undone.',
            },
          },
        },
        extensions: {
          empty: {
            title: 'No Extensions Installed',
            description:
              'This panel runs without any extensions. Drop an extension file onto this page to install one.',
            descriptionDisabled:
              'This panel runs without any extensions. Extension management has been disabled, so none can be installed.',
          },
          title: 'Extensions',
          unknownExtension: 'Unknown Extension',
          alert: {
            heavyImageMissing:
              "You don't seem to be using the heavy image required to install extensions, see [here]({docsUrl}) on how to switch to it.",
            supervisorUnreachable: {
              title: 'The extension supervisor is not answering',
              content:
                'Extensions cannot be built until it does, and the panel is serving whichever binary it started with. Check the container logs.',
            },
            buildFailed: {
              title: 'The last extension build failed',
              content:
                'These extensions are not built again until they change, or until you retry the build explicitly.',
              failedExtensions: 'The build failed in {extensions}. Update or remove them, then retry the build.',
            },
            startFailed: {
              title: 'Some extensions failed to start',
              content:
                'They crashed while starting, or their routes or CLI commands conflict with the panel or another extension, so they are not running. Update or remove them, then restart the panel.',
            },
            pendingRestart: {
              title: 'Some extensions were enabled or disabled',
              content: 'The panel picks up the change the next time it starts.',
            },
            versionMismatch: {
              title: 'The panel is serving a build for a different version',
              content:
                'The running panel is version {runningVersion}, but extension builds target version {targetVersion}. Extensions you install need to be compatible with {targetVersion}.',
            },
          },
          button: {
            viewBuildLogs: 'View build logs',
            install: 'Install extension',
            rebuild: 'Rebuild extensions',
            retryBuild: 'Retry build',
            cancelBuild: 'Cancel build',
            configure: 'Configure',
            restart: 'Restart the panel',
            back: 'Back to Extensions',
            accept: 'Accept',
            decline: 'Decline',
          },
          tooltip: {
            building: 'The panel is currently building extension code. Please wait.',
            noPendingBuild: 'No pending extensions to build.',
            cancelling: 'The build stops once its current step ends.',
            noBackend: 'Backend extension is required to configure this extension.',
            noConfigurationPage: 'This extension does not have a configuration page defined.',
            extensionDisabled: 'This extension is disabled, its frontend is not loaded.',
            removeExtension: 'Remove extension',
            enableExtension: 'Enable extension',
            disableExtension: 'Disable extension',
          },
          phase: {
            queued: 'Queued...',
            preparing: 'Preparing...',
            clearing: 'Clearing extensions...',
            adding: 'Adding extensions ({done}/{total})...',
            resync: 'Resolving dependencies...',
            stagingTranslations: 'Staging translations...',
            compiling: 'Compiling...',
            verifying: 'Verifying...',
            installing: 'Installing...',
            restarting: 'Restarting the panel...',
          },
          badge: {
            frontendMissing: 'Frontend missing',
            backendMissing: 'Backend missing',
            pendingBuild: 'Pending build',
            buildFailed: 'Build failed',
            startFailed: 'Failed to start',
            pendingRemoval: 'Pending removal',
            pendingRestart: 'Pending restart',
            processing: 'Processing',
          },
          card: {
            version: 'Version',
            authors: 'Authors',
            panelVersion: 'Panel Version',
          },
          section: {
            pendingExtensions: 'Pending extensions',
            noPendingExtensions: 'No pending extensions.',
          },
          dropzone: {
            title: 'Drop some files here to install as Extensions',
            subtitle: 'Release to start installing',
          },
          toast: {
            buildStarted: 'Extension rebuild started successfully.',
            buildCompleted: 'Extension build completed. You may need to refresh the page.',
            buildFailed: 'Extension build failed: {reason}',
            cancelRequested: 'Cancel requested. The build stops once its current step ends.',
            added: 'Extension `{packageName}` added successfully.',
            removed: 'Extension `{packageName}` removed successfully.',
            enabled: 'Extension `{packageName}` is enabled again once the panel restarts.',
            disabled: 'Extension `{packageName}` is disabled once the panel restarts.',
            restarting: 'The panel is restarting.',
          },
          notFound: {
            title: 'Extension Not Found',
            content: 'Extension with package name "{packageName}" not found.',
          },
          configure: {
            title: 'Configure {packageName}',
            noConfigurationPage: 'This extension does not have a configuration page.',
          },
          modal: {
            buildLogs: {
              title: 'Build Logs',
              empty: 'No logs found.',
            },
            license: {
              title: 'License agreement',
              description:
                'The extension `{packageName}` requires you to accept the following license before it can be installed.',
            },
            remove: {
              title: 'Remove extension',
              content: 'Are you sure you want to remove the extension `{packageName}`? This action cannot be undone.',
              form: {
                removeMigrations: 'Do you want to remove & rollback the database migrations of this extension?',
              },
            },
          },
        },
        users: {
          title: 'Users',
          resourceName: 'User',
          lookup: {
            button: 'Look Up',
            mode: {
              externalId: 'External ID',
              oauth: 'OAuth',
            },
            form: {
              externalIdPlaceholder: 'e.g. my-user-001',
              oauthProvider: 'OAuth Provider',
              identifierPlaceholder: 'e.g. email or username',
              search: 'Search',
            },
            result: {
              title: 'User Found',
              username: 'Username',
              email: 'Email',
              role: 'Role',
              identifier: 'Identifier',
              viewUser: 'View User',
            },
            notFound: {
              externalId: 'No user found with that external ID.',
              oauth: 'No user is linked to that identifier on this provider.',
            },
          },
          tooltip: {
            admin: 'Admin',
            twoFactorEnabled: '2FA Enabled',
            twoFactorDisabled: '2FA Disabled',
          },
          table: {
            columns: {
              role: 'Role',
            },
          },
          tabs: {
            general: {
              page: {
                tooltip: {
                  cannotImpersonateSelf: 'You cannot impersonate yourself.',
                  passwordResetPasswordLoginDisabled: 'Password login is disabled, so there is no password to reset.',
                  passwordResetNoMail: 'No mail transport is configured, so the email cannot be sent.',
                  passwordResetTemplateDisabled: 'The password reset email template is disabled.',
                },
                button: {
                  sendPasswordResetEmail: 'Send Password Reset Email',
                  verifyEmail: 'Mark Email Verified',
                  impersonate: 'Impersonate',
                },
                form: {
                  admin: 'Admin',
                  adminDescription: 'Admin users have full, unrestricted access to everything on the panel.',
                  frozen: 'Frozen',
                  frozenDescription: 'Frozen users cannot make any changes to their account information.',
                  suspended: 'Suspended',
                  suspendedDescription: 'Suspended users cannot access the panel in any meaningful way.',
                  role: 'Role',
                  signOut: 'Sign Out of All Sessions',
                  signOutDescription:
                    'Signs the user out of every existing session when the new password is saved. Your own current session is kept.',
                },
                modal: {
                  delete: {
                    title: 'Confirm User Deletion',
                  },
                  grantAdmin: {
                    title: 'Confirm Admin Access',
                    content:
                      'Are you sure you want to grant **{username}** admin access? This account will have full, unrestricted access to everything on the panel.',
                  },
                  verifyEmail: {
                    title: 'Mark Email Verified',
                    content: 'Are you sure you want to mark **{email}** as verified without confirmation?',
                    toast: {
                      verified: 'Email marked as verified.',
                    },
                  },
                  disableTwoFactor: {
                    title: 'Disable User Two Factor',
                    content: 'Are you sure you want to remove the two factor of **{username}**?',
                    toast: {
                      disabled: 'User two factor disabled.',
                    },
                  },
                  sendPasswordResetEmail: {
                    title: 'Send Password Reset Email',
                    content: 'Are you sure you want to send a password reset email to **{email}**?',
                    toast: {
                      sent: 'Password reset email sent.',
                    },
                  },
                },
                titleCreate: 'Create User',
                titleUpdate: 'Update User',
              },
            },
            servers: {
              title: 'Servers',
              page: {
                title: 'User Servers',
                showOwnedOnly: "Only show users' owned servers",
              },
            },
            teams: {
              title: 'Teams',
              page: {
                title: 'User Teams',
              },
            },
            oauthLinks: {
              title: 'OAuth Links',
              page: {
                title: 'User OAuth Links',
                toast: {
                  added: 'OAuth Link added.',
                  removed: 'OAuth Link removed.',
                },
                tooltip: {
                  rootOnly: 'Only administrators can link OAuth identities to other accounts.',
                },
                modal: {
                  add: {
                    title: 'Add OAuth Link',
                    form: {
                      oauthProvider: 'OAuth Provider',
                    },
                    noProviders: 'No OAuth providers exist yet.',
                    noProvidersCreate: 'No OAuth providers exist yet. {link} first.',
                    createProvider: 'Create an OAuth provider',
                  },
                  delete: {
                    title: 'Confirm OAuth Link Deletion',
                    content: 'Are you sure you want to delete the **{provider}** connection from **{username}**?',
                  },
                },
              },
            },
            activity: {
              title: 'Activity',
              page: {
                title: 'User Activity',
              },
            },
          },
        },
        locations: {
          title: 'Locations',
          resourceName: 'Location',
          tabs: {
            general: {
              page: {
                form: {
                  flag: 'Flag',
                },
                modal: {
                  delete: {
                    title: 'Confirm Location Deletion',
                  },
                },
                tooltip: {
                  deleteBlocked: 'This location still has {items}. Move or delete them first (see the Nodes tab).',
                },
                titleCreate: 'Create Location',
                titleUpdate: 'Update Location',
              },
            },
            databaseHosts: {
              title: 'Database Hosts',
              page: {
                title: 'Location Database Hosts',
                toast: {
                  created: 'Location database host created.',
                  deleted: 'Location database host deleted.',
                },
                tooltip: {
                  noReadPermission: 'You need permission to view database hosts to add one.',
                },
                modal: {
                  create: {
                    title: 'Create Location Database Host',
                  },
                  delete: {
                    title: 'Confirm Location Database Host Deletion',
                    content: 'Are you sure you want to delete the database host **{name}** from **{location}**?',
                  },
                },
              },
            },
            databaseAgentHosts: {
              title: 'Database Agent Hosts',
              page: {
                title: 'Location Database Agent Hosts',
                toast: {
                  created: 'Location database agent host created.',
                  deleted: 'Location database agent host deleted.',
                },
                tooltip: {
                  noReadPermission: 'You need permission to view database agent hosts to add one.',
                },
                modal: {
                  create: {
                    title: 'Create Location Database Agent Host',
                  },
                  delete: {
                    title: 'Confirm Location Database Agent Host Deletion',
                    content: 'Are you sure you want to delete the database agent host **{name}** from **{location}**?',
                  },
                },
              },
            },
            nodes: {
              title: 'Nodes',
              page: {
                title: 'Location Nodes',
              },
            },
          },
        },
        nodes: {
          title: 'Nodes',
          resourceName: 'Node',
          pairing: {
            mode: {
              pair: 'Pair a Waiting Node',
              manual: 'Set Up Manually',
            },
            title: 'Pair with Wings',
            description:
              'Start wings without a configuration file and it waits to be paired. The pairing code is printed in its logs (`journalctl -u wings` or `docker compose logs wings`).',
            form: {
              address: 'Node Address',
              addressDescription: 'The address the panel uses to reach wings, including the port.',
              pairingCode: 'Pairing Code',
              pairingCodeDescription: 'Printed in the wings logs while it waits to be paired.',
              panelUrl: 'Panel URL',
              panelUrlDescription: 'Optional override, e.g. the closest region.',
            },
            section: {
              allocations: 'Allocations',
              advanced: 'Advanced',
            },
            probe: {
              title: 'Wings {version} is waiting to be paired',
              resources: '{cores}, {memory} memory, {disk} disk ({architecture})',
              dockerAvailable: 'Docker {version} is reachable.',
              dockerUnavailable: 'Docker is not reachable. Wings will not be able to start servers until it is.',
              container:
                'Wings runs in a container, so it cannot see the host network interfaces. Enter the allocation IP yourself.',
            },
            enrollment: {
              description: 'Run this on the node. The code works once and expires after 30 minutes.',
            },
            button: {
              connect: 'Connect',
              change: 'Change',
              pair: 'Pair',
              createAndPair: 'Create & Pair',
              generateCommand: 'Generate Enrollment Command',
            },
            status: {
              waiting: 'Waiting for wings to connect...',
              connected: 'Wings {version} is connected.',
              timeout: 'Wings has not come online yet. Check its logs on the node.',
            },
            toast: {
              pairFailed: 'The node was created, but pairing failed: {error}',
              allocationsFailed: 'The node was created, but adding its allocations failed: {error}',
            },
          },
          tabs: {
            overview: {
              title: 'Overview',
              page: {
                title: 'Node Overview',
                card: {
                  nodeDetails: 'Node Details',
                  systemInfo: 'System Information',
                },
                label: {
                  url: 'Internal URL',
                  sftpAddress: 'SFTP Address',
                  createdAt: 'Created',
                  inheritedFromLocation: 'Inherited from Location',
                  wingsVersion: 'Wings Version',
                  memory: 'Memory',
                  servers: 'Servers',
                  architecture: 'Architecture',
                  kernelVersion: 'Kernel Version',
                  unavailable: 'Unavailable',
                },
                badge: {
                  latestVersionUnknown: 'Latest Version Unknown',
                },
              },
            },
            general: {
              page: {
                tooltip: {
                  allInOneNode: 'All-in-One Node',
                  errorWhileFetchingVersion: 'Error while fetching version',
                  updateAvailable: '{version} (Update Available)',
                  latestVersionUnknown: '{version} (Latest Version Unknown)',
                  useWingsProxyUrl: 'Use Wings Proxy URL',
                  deleteBlocked:
                    'This node is still used by {items}. Delete or transfer them first (see the Servers tab).',
                },
                form: {
                  urlDescription: 'Used for internal communication with the node.',
                  publicUrlDescription: 'Used for websocket connections and downloads.',
                  backupConfigurationPlaceholder: 'Inherit from Location',
                  memoryDescription: 'The total memory available for servers on this node.',
                  diskDescription: 'The total disk available for servers on this node.',
                },
                section: {
                  connection: 'Connection',
                  options: 'Options',
                },
                button: {
                  resetToken: 'Reset Token',
                  updateConfig: 'Update Config',
                },
                toast: {
                  tokenReset: 'Node token reset.',
                },
                alert: {
                  noLocations:
                    'You need to create at least one location before you can create nodes. Locations help organize your nodes geographically or logically.',
                  urlMissingPort:
                    'No port specified. The panel will connect to this node on port {port}. Wings listens on port {wingsPort} by default, so add it to the URL unless a reverse proxy on port {port} forwards to wings.',
                },
                titleCreate: 'Create Node',
                titleUpdate: 'Update Node',
              },
            },
            configuration: {
              title: 'Configuration',
              page: {
                title: 'Configuration',
                section: {
                  initialSetup: 'Initial Setup',
                  liveConfiguration: 'Live Configuration',
                },
                step: {
                  settings: 'Settings',
                  install: 'Apply Configuration',
                  verify: 'Verify Connection',
                },
                description: {
                  placeFile: 'Place this into the configuration file at `/etc/pterodactyl/config.yml` or run',
                  settings: 'These values are used to generate the wings configuration below.',
                  verify: 'Checks that both the panel (backend) and your browser (frontend) can reach wings.',
                },
                tooltip: {
                  copyCommand: 'Copy command',
                },
                form: {
                  panelUrl: 'Panel URL',
                  panelUrlDescription: 'The URL wings uses to reach this panel.',
                  apiPort: 'API Port',
                  apiPortDescription: 'The port wings listens on.',
                  sftpPortDescription: 'The port the wings SFTP server listens on.',
                },
                button: {
                  save: 'Save Configuration',
                  reveal: 'Reveal Configuration',
                },
                alert: {
                  couldNotReach: 'Could not reach the node: {error}',
                  integratedNode:
                    'This node runs inside the panel. Its identity, panel URL and API bind settings are rewritten every time the panel starts, so changes to those are not kept. Everything else you change here is.',
                  tokenWarning: 'The configuration below contains the node token. Reveal it only when needed.',
                  portMismatch:
                    'The node URL points at port {connectPort}, but this configuration makes wings listen on port {apiPort}. Unless a reverse proxy forwards port {connectPort} to wings, the panel will not be able to reach the node.',
                  verifyBackend: 'Backend to Wings',
                  verifyFrontend: 'Frontend to Wings',
                  verifyNotTested: 'Not tested yet.',
                  verifySuccess: 'Connection established. Wings {version} responded.',
                  verifyFailed: 'The panel could not reach the node: {error}',
                  verifyFrontendFailed:
                    'Your browser could not reach the node: {error}. The console, downloads and uploads depend on this connection. Check the (public) URL, TLS certificate and firewall.',
                },
                toast: {
                  applied: 'Configuration applied successfully.',
                  submittedNotApplied: 'Configuration was submitted but not applied.',
                },
              },
            },
            statistics: {
              title: 'Statistics',
              page: {
                title: 'Node Statistics',
                card: {
                  graphs: 'Graphs',
                },
                toast: {
                  connectionLost: 'Lost connection to the node statistics stream.',
                },
                label: {
                  memory: 'Memory',
                  disk: 'Disk',
                  cpuThreads: '{model} ({threads})',
                  usedByWings: '{size} used by Wings',
                  available: '{size} available',
                  networkIn: 'In: {in}',
                  networkOut: 'Out: {out}',
                },
                chart: {
                  diskIo: 'Disk I/O',
                  networkTraffic: 'Network Traffic',
                  diskRead: 'Disk Read',
                  diskWrite: 'Disk Write',
                },
              },
            },
            capacity: {
              page: {
                card: {
                  resources: 'Allocated Resources',
                  breakdown: 'Allocation Breakdown',
                },
                label: {
                  memory: 'Memory',
                  disk: 'Disk',
                  memoryOverhead: 'Memory Overhead',
                  servers: 'Servers',
                  noLimit: 'No node limit',
                  free: '{size} free',
                  overhead: '+ {size} reserved overhead',
                  cores: '{cores} cores allocated',
                  other: 'Other ({servers})',
                  suspended: 'Suspended',
                  unlimitedServers: '{servers} with no limit',
                  overallocated: 'Overallocated by {size}',
                  noAllocations: 'No servers allocate this resource.',
                },
              },
            },
            logs: {
              title: 'Logs',
              page: {
                title: 'Node Logs',
                form: {
                  logFile: 'Log File',
                  follow: 'Follow',
                },
                button: {
                  download: 'Download Full Log',
                },
                toast: {
                  connectionLost: 'Lost connection to the node log stream.',
                },
                empty: {
                  title: 'No Log Files',
                  description: 'This node has not written any log files yet.',
                },
              },
            },
            allocations: {
              title: 'Allocations',
              page: {
                title: 'Node Allocations',
                tooltip: {
                  clearSelection: 'Clear Selection',
                  selectAllMatching: 'Select all {count} matching',
                },
                form: {
                  ipAlias: 'IP Alias',
                  portFrom: 'Port from',
                  portTo: 'Port to',
                  assigned: 'Assignment',
                  assignedOnly: 'Assigned only',
                  unassignedOnly: 'Unassigned only',
                },
                table: {
                  columns: {
                    ipAlias: 'IP Alias',
                  },
                },
                alert: {
                  noneAvailable: 'This node has no free allocations.',
                  noneAvailableCreate: 'This node has no free allocations. Create some to assign them here.',
                },
                button: {
                  createAllocations: 'Create Allocations',
                },
                modal: {
                  create: {
                    title: 'Create Node Allocations',
                    button: {
                      create: 'Create {count}',
                    },
                    toast: {
                      created: '{allocations} created.',
                    },
                  },
                  update: {
                    title: 'Update Node Allocations',
                    form: {
                      ipAliasUnchanged: 'Left unchanged unless you edit it.',
                    },
                    alert: {
                      ipAppliesToAll:
                        'This IP is applied to all {allocations}, including any that currently use a different IP.',
                    },
                    button: {
                      update: 'Update {count}',
                    },
                    toast: {
                      updated: '{allocations} updated.',
                      updatedPartial:
                        '{allocations} updated. {skipped} skipped, because that port is already taken on the target IP.',
                    },
                  },
                  delete: {
                    title: 'Confirm Node Allocations Deletion',
                    content: 'Are you sure you want to delete {allocations} from **{name}**?',
                    alert: {
                      forceWarning:
                        'Force deletion removes allocations that are assigned to a server, including servers being transferred. Affected servers lose the allocation immediately and will not start correctly after their next restart.',
                    },
                    toast: {
                      deleted: '{allocations} deleted.',
                      deletedPartial:
                        '{allocations} deleted. {skipped} skipped, because they are assigned to a server.',
                    },
                  },
                },
              },
            },
            mounts: {
              title: 'Mounts',
              page: {
                title: 'Node Mounts',
                toast: {
                  added: 'Node Mount added.',
                  removed: 'Node Mount removed.',
                },
                modal: {
                  add: {
                    title: 'Add Node Mount',
                  },
                  remove: {
                    title: 'Confirm Node Mount Removal',
                  },
                },
              },
            },
            devices: {
              title: 'Devices',
              page: {
                title: 'Node Devices',
                toast: {
                  added: 'Node Device added.',
                  removed: 'Node Device removed.',
                },
                modal: {
                  add: {
                    title: 'Add Node Device',
                  },
                  remove: {
                    title: 'Confirm Node Device Removal',
                  },
                },
              },
            },
            databaseHosts: {
              title: 'Database Hosts',
              page: {
                title: 'Node Database Hosts',
                toast: {
                  created: 'Node database host created.',
                  deleted: 'Node database host deleted.',
                },
                modal: {
                  create: {
                    title: 'Create Node Database Host',
                  },
                  delete: {
                    title: 'Confirm Node Database Host Deletion',
                    content: 'Are you sure you want to delete the database host **{name}** from **{node}**?',
                  },
                },
              },
            },
            databaseAgentHosts: {
              title: 'Database Agent Hosts',
              page: {
                title: 'Node Database Agent Hosts',
                toast: {
                  created: 'Node database agent host created.',
                  deleted: 'Node database agent host deleted.',
                },
                modal: {
                  create: {
                    title: 'Create Node Database Agent Host',
                  },
                  delete: {
                    title: 'Confirm Node Database Agent Host Deletion',
                    content: 'Are you sure you want to delete the database agent host **{name}** from **{node}**?',
                  },
                },
              },
            },
            backups: {
              title: 'Backups',
              page: {
                title: 'Node Backups',
                input: {
                  detachedOnly: 'Only show detached backups',
                },
                tooltip: {
                  backupNotOnSameNode:
                    'This backup is not on the same node as the server. It is not viewable from the Client API.',
                },
                toast: {
                  detached: 'Backup detached successfully.',
                  reattached: 'Reattached backup to {name} successfully.',
                  reassigned: 'Backup reassigned successfully.',
                  restoring: 'Restoring backup to {name}...',
                  exporting: 'Exporting backup to files of {name}...',
                  deletionStarted: 'Node backup deletion started.',
                },
                modal: {
                  export: {
                    title: 'Export Node Backup to Files',
                  },
                  detach: {
                    title: 'Confirm Backup Detachment',
                    content:
                      'Are you sure you want to detach this backup from its server? It will not be deleted and can be reattached later.',
                  },
                  reassign: {
                    title: 'Reassign Database Backup',
                    description:
                      'Move this backup to another {type} database instance. The instance can belong to a different server, as long as the backup is reachable from that server. Backups can only be assigned to an instance of the same database type.',
                    instancePlaceholder: 'Select a database instance',
                    serverFirst: 'Select a server first',
                    noInstances: 'No matching database instances on this server',
                  },
                  reattach: {
                    title: 'Reattach Node Backup',
                    description:
                      'Reattaching a node backup will link it to a server. This is useful if the backup is detached or you want to link it to a different server. Do note that this is not a transfer tool, unless the backup is considered remote (can be accessed by multiple nodes), the server must belong to the same node as the backup.',
                  },
                  restore: {
                    title: 'Restore Node Backup',
                    form: {
                      truncateDirectory:
                        'Do you want to empty the filesystem of this server before restoring the backup?',
                    },
                  },
                  delete: {
                    title: 'Confirm Node Backup Deletion',
                    alert: {
                      forceWarning:
                        'Force deletion removes the backup even if its configuration is missing or the remote storage cannot be reached. The backup files themselves may not be fully cleaned up, leaving orphaned data behind.',
                    },
                  },
                },
              },
            },
            servers: {
              title: 'Servers',
              page: {
                title: 'Node Servers',
                modal: {
                  transfer: {
                    title: 'Transfer Servers',
                    form: {
                      allocationMode: 'Allocation Mode',
                      transferBackups: 'Transfer backups',
                      transferBackupsDescription: 'Whether to transfer backups along with the servers.',
                    },
                    toast: {
                      started: '{servers} transfer started.',
                    },
                    tooltip: {
                      aioNotSupported: 'Transfers to the All-In-One node are not supported.',
                    },
                    alert: {
                      eggConfigRequired:
                        'Servers whose Egg has no matching configuration make the request fail. Servers handled before the failing one keep transferring, the rest are not transferred.',
                    },
                    confirm: {
                      title: 'Confirm Server Transfers',
                      content:
                        'Are you sure you want to transfer **{items}** from **{from}** to **{to}**? This action cannot be undone.',
                    },
                    enum: {
                      allocationMode: {
                        none: 'None (scrap all allocations, server will not be automatically assigned new allocations on the destination node)',
                        randomPrimary: 'Randomize primary allocation (removes additional allocations)',
                        randomAll:
                          'Randomize all allocations (recommended to avoid incompatibility issues with destination node)',
                        preservePorts:
                          'Preserve port numbers (reuses the same port numbers on the destination node where available, falls back to random allocations otherwise)',
                        eggConfigDeployment:
                          'Assign allocations based on Egg deployment configuration (only works if the Egg has a deployment configuration and the destination node has compatible allocations)',
                        eggConfigSelfAssignRange:
                          'Self-assign new allocations based on Egg port range (only works if the Egg has a port range and the destination node has compatible allocations)',
                      },
                    },
                  },
                  powerAction: {
                    title: 'Confirm Power Action',
                    content: 'Are you sure you want to **{action}** {servers}?',
                  },
                },
                tooltip: {
                  searchActive: 'Clear the search first, this action applies to every server on the node.',
                },
              },
            },
            transfers: {
              title: 'Outgoing Transfers',
              page: {
                title: 'Node Transfers',
                toast: {
                  connectionLost: 'Lost connection to the node transfers stream.',
                },
                table: {
                  columns: {
                    progress: 'Progress',
                    archiveRate: 'Archive Rate',
                    networkRate: 'Network Rate',
                  },
                },
              },
            },
            tunnel: {
              title: 'Private Network',
              page: {
                title: 'Node Private Network',
                description:
                  'Servers on this node can then be connected privately to servers on any other node that is also on the network. Traffic goes node to node over an encrypted tunnel and never touches the public internet.',
                alert: {
                  unreachable: 'The node could not be reached, so its side of the network could not be checked.',
                  notSupported:
                    'This node **cannot run the private network**. It is either turned off in the node configuration, or the node uses rootless Docker, which is unsupported.',
                  noCertificate:
                    "This node has **not reported a certificate**, so no peer can open a connection to it. Restart the node's tunnel daemon to re-enrol it.",
                },
                form: {
                  hostDescription: 'The hostname or IP other nodes dial this one on. Resolved at connection time.',
                  portDescription: 'The UDP port the node listens on for other nodes. Must be reachable from them.',
                },
                section: {
                  settings: 'Network Settings',
                },
                state: {
                  title: 'Node State',
                  daemon: 'Daemon',
                  connected: 'Connected',
                  disconnected: 'Disconnected',
                  unknown: 'Unknown',
                  epoch: 'State version',
                  certificate: 'Certificate fingerprint',
                  noCertificate: 'Not reported yet',
                },
                metrics: {
                  title: 'Live Peer Links',
                  unreachable: 'The node could not be reached, so live metrics are unavailable.',
                  stale: 'The live connection was lost. These are the last known values and may be out of date.',
                  applied: 'State version {epoch}, {snapshots} applied',
                  stat: {
                    peers: 'Peers Connected',
                    uptime: 'Daemon Uptime',
                    controlLink: 'Control Link',
                    frontends: 'Bound Frontends',
                    flowsOpen: '{flows} open',
                    localDrops: 'Same-Node Drops',
                    frozenFlows: '{flows} frozen',
                  },
                  column: {
                    peer: 'Peer',
                    role: 'Role',
                    path: 'Path',
                    loss: 'Loss',
                    transferred: 'Transferred',
                    streams: 'Streams',
                    flows: 'Flows',
                    drops: 'Drops',
                    connected: 'Connected',
                  },
                  hint: {
                    rttMtu: 'RTT / MTU',
                    packetsEvents: 'packets / congestion',
                    inOut: 'in / out',
                    openTotal: 'open / total',
                    udpOpenTotal: 'UDP open / total',
                    datagrams: 'datagrams',
                  },
                  value: {
                    path: '{rtt} ms / {mtu}',
                    tcpOpen: '{count} TCP open',
                    linkUp: 'Up',
                    linkDown: 'Down',
                  },
                  role: {
                    initiator: 'Dialled Out',
                    acceptor: 'Accepted',
                  },
                  tooltip: {
                    roleInitiator: 'This node opened the connection, dialling the peer on its host and port.',
                    roleAcceptor: 'The peer opened the connection, dialling this node on its host and port.',
                  },
                  drop: {
                    sendBufferFull: 'Send buffer full',
                    unknownFlow: 'Unknown flow',
                    fragTimeout: 'Fragment timeout',
                    fragLimit: 'Fragment limit',
                    oversize: 'Oversized',
                    malformed: 'Malformed',
                  },
                },
                button: {
                  rotate: 'Rotate Identity',
                },
                toast: {
                  connectionLost: 'Lost connection to the node tunnel metrics stream.',
                  enabled: 'Node added to the private network.',
                  updated: 'Private network settings saved.',
                  disabled: 'Node removed from the private network.',
                  rotated: 'Node identity rotated.',
                },
                modal: {
                  disable: {
                    title: 'Confirm Removal From the Private Network',
                    content:
                      'Every connection to and from the servers on this node is dropped, and those servers lose their private addresses.',
                  },
                  rotate: {
                    title: 'Confirm Identity Rotation',
                    content:
                      'Peers sever their connections to this node immediately. It re-admits itself with a fresh certificate within a minute, and connections re-establish on their own.',
                  },
                },
              },
            },
          },
          modal: {
            delete: {
              title: 'Confirm Node Deletion',
            },
            bulkConfig: {
              title: 'Update Configuration - {nodes}',
              button: {
                apply: 'Apply to {nodes}',
              },
              toast: {
                applied: 'Configuration applied to {nodes}.',
                appliedPartial: 'Configuration applied to {nodes}. {failed} could not be updated.',
              },
            },
            upgrade: {
              title: 'Upgrade Wings - {name}',
              content:
                'Wings downloads the release from `{repository}` ({provider}), replaces its binary and restarts. The node is unreachable for a few seconds while it restarts.',
              form: {
                version: 'Version',
                versionDescription: 'A release version such as 1.2.8, or latest for the newest stable release.',
              },
              toast: {
                scheduled: 'Upgrade of {name} to {version} scheduled, the node is restarting.',
                ignored:
                  '{name} ignored the upgrade, its local configuration disables upgrades started from the panel.',
              },
            },
          },
        },
        servers: {
          title: 'Servers',
          resourceName: 'Server',
          quickAction: {
            viewClient: 'View Server in Client Area',
            transfer: 'Transfer Server',
            suspend: 'Suspend Server',
            unsuspend: 'Unsuspend Server',
            clearState: 'Clear Server State',
            delete: 'Delete Server',
          },
          bulkActions: {
            verb: {
              start: 'start',
              restart: 'restart',
              stop: 'stop',
              suspend: 'suspend',
              unsuspend: 'unsuspend',
              clearState: 'clear the state of',
              delete: 'delete',
            },
            modal: {
              title: 'Confirm Bulk Action',
              content: 'Are you sure you want to {action} **{servers}**?',
              deleteContent:
                'Are you sure you want to permanently delete **{servers}** and everything on them? This cannot be undone.',
              form: {
                deleteBackups: 'Do you want to delete backups of these servers?',
              },
              alert: {
                forceWarning:
                  'Force deletion removes these servers from the panel even if their nodes cannot be reached. Their files and databases may not be fully cleaned up, leaving orphaned data behind.',
                skipped: '{servers} will be skipped because they are already in that state.',
              },
            },
            nothingToDo: 'Every selected server is already in that state.',
            transferMixedNodes: 'Only servers on the same node can be transferred together.',
          },
          lookup: {
            button: 'Look Up',
            mode: {
              externalId: 'External ID',
              database: 'Database',
              databaseInstance: 'Database Instance',
            },
            form: {
              externalIdPlaceholder: 'e.g. my-server-001',
              database: 'Database Name or Username',
              databasePlaceholder: 'e.g. u1a2b3c4d_AbCdEfGhIj',
              databaseInstance: 'Database Instance ID',
              databaseInstancePlaceholder: 'Container name on the database agent host',
              search: 'Search',
            },
            result: {
              title: 'Server Found',
              name: 'Name',
              owner: 'Owner',
              node: 'Node',
              database: 'Database',
              databaseInstance: 'Database Instance',
              viewServer: 'View Server',
            },
            notFound: {
              externalId: 'No server found with that external ID.',
              database: 'No database found with that name or username.',
              databaseInstance: 'No database instance found with that ID.',
            },
          },
          tabs: {
            overview: {
              title: 'Overview',
              page: {
                title: 'Server Overview',
                card: {
                  owner: 'Owner',
                  nodeAndLocation: 'Node & Location',
                  serverDetails: 'Server Details',
                  resourceLimits: 'Resource Limits',
                  featureLimits: 'Feature Limits',
                },
                label: {
                  user: 'User',
                  createdAt: 'Created',
                  node: 'Node',
                  memoryLimit: 'Memory Limit',
                  diskLimit: 'Disk Limit',
                  sftpAddress: 'SFTP Address',
                  none: 'None',
                  egg: 'Egg',
                  autoKill: 'Auto-Kill',
                  memory: 'Memory',
                  disk: 'Disk',
                  swap: 'Swap',
                  allocations: 'Allocations',
                  databases: 'Databases',
                  backups: 'Backups',
                  schedules: 'Schedules',
                  unlimited: 'Unlimited',
                  autoKillSeconds: '{seconds}s',
                  autoKillDisabled: 'Disabled',
                  trash: 'Trash',
                  labels: 'Labels',
                  uuid: 'UUID',
                },
                badge: {
                  suspended: 'Suspended',
                  transferring: 'Transferring',
                  admin: 'Admin',
                },
              },
            },
            general: {
              page: {
                titleCreate: 'Create Server',
                titleUpdate: 'Update Server',
                card: {
                  basicInformation: 'Basic Information',
                  serverAssignment: 'Server Assignment',
                  resourceLimits: 'Resource Limits',
                  serverConfiguration: 'Server Configuration',
                  featureLimits: 'Feature Limits',
                  allocations: 'Allocations',
                  variables: 'Variables',
                },
                alert: {
                  suspended: 'This server is suspended.',
                  selectEggForVariables: 'Please select an egg before you can configure variables.',
                  deploymentAllocations:
                    "Allocations are picked from the egg configuration of the node the server is deployed to. If that configuration doesn't define any, the server is created without allocations.",
                },
                badge: {
                  serverSuspended: 'Server Suspended',
                },
                empty: {
                  noEggs: {
                    title: 'No eggs installed yet',
                    description:
                      'Servers are created from eggs. Install one from an egg repository and it will be selected for this server right away.',
                    button: 'Install from Repository',
                  },
                },
                form: {
                  serverNamePlaceholder: 'My Game Server',
                  externalIdPlaceholder: 'Optional external identifier',
                  descriptionPlaceholder: 'Server description',
                  owner: 'Owner',
                  ownerCreateHint: "Can't find them? Create a new user",
                  eggInstallHint: "Can't find it? Install one from a repository",
                  backupConfigurationPlaceholder: 'Inherit from Node/Location',
                  cpuLimit: 'CPU Limit (%)',
                  cpuLimitDescription: 'The CPU limit in % that the server can use.',
                  cpuLimitTooltip: '1 thread = 100%. 0 will not set a limit.',
                  swap: 'Swap',
                  swapDescription: 'The amount of swap to give this server.',
                  swapTooltip: '-1 will not set a limit.',
                  memoryDescription: 'The Memory limit of the server container.',
                  memoryOverhead: 'Memory Overhead',
                  memoryOverheadDescription: 'Hidden Memory that will be added to the container.',
                  diskSpace: 'Disk Space',
                  diskSpaceDescription: 'The disk limit of the server.',
                  diskSpaceTooltip:
                    '0 will not set a limit. This is a soft-limit unless the disk limiter is configured on Wings.',
                  ioWeight: 'IO Weight',
                  ioWeightDescription: 'The relative IO Weight of the server container compared to other containers.',
                  ioWeightTooltip: '0-1000. May not work on all systems.',
                  bandwidth: {
                    upload: 'Upload Limit',
                    download: 'Download Limit',
                    unavailable: 'The node does not support bandwidth limits.',
                    disabled: 'Bandwidth limits are disabled in the node configuration.',
                  },
                  pinnedCpus: 'Pinned CPUs',
                  pinnedCpusDescription: 'The CPU cores this server is pinned to.',
                  pinnedCpusTooltip: 'By index, e.g. 0, 1, 2. Leave empty to allow all cores.',
                  predefinedDockerImages: 'Predefined Docker Images',
                  predefinedDockerImagesPlaceholder: 'No predefined image selected',
                  nodeUnreachable: 'unreachable',
                  nodeUnreachableDescription:
                    'This node could not be reached. Creating the server will fail unless the node comes back online.',
                  deploymentModeNode: 'Specific Node',
                  deploymentModeAutomatic: 'Automatic Deployment',
                  deploymentLocations: 'Locations',
                  deploymentLocationsDescription:
                    'The server is deployed to the most suitable node in these locations that has deployment enabled.',
                  deploymentAllowOverallocation: 'Allow Overallocation',
                  deploymentAllowOverallocationDescription:
                    'Also consider nodes that would exceed their memory or disk limit with this server.',
                  deploymentSuspensionPenalty: 'Suspension Penalty',
                  deploymentSuspensionPenaltyDescription:
                    'How much the resources of suspended servers count towards node usage, from 0 to 1.',
                  deploymentRandomness: 'Randomness',
                  deploymentRandomnessDescription:
                    'How much randomness is mixed into the node choice, from 0 (always the least used node) to 1.',
                  startupCommandCustom: 'Custom',
                  predefinedStartupCommands: 'Predefined Startup Commands',
                  labels: 'Container Labels',
                  labelsDescription:
                    'Docker labels put on the server container, readable in the startup command as server.labels.<key>. Applied on the next start.',
                  startOnCompletion: 'Start on Completion',
                  startOnCompletionDescription: 'Start server after installation completes.',
                  skipInstaller: 'Skip Installer',
                  skipInstallerDescription: 'Skip running the install script.',
                  hugepagesPassthroughEnabled: 'Enable Hugepages Passthrough',
                  hugepagesPassthroughEnabledDescription:
                    'Enable hugepages passthrough for the server (mounts /dev/hugepages into the container).',
                  kvmPassthroughEnabled: 'Enable KVM Passthrough',
                  kvmPassthroughEnabledDescription:
                    'Enable KVM passthrough for the server (allows access to /dev/kvm inside the container).',
                  allocationsLimit: 'Allocations',
                  databasesLimit: 'Databases',
                  backupsLimit: 'Backups',
                  schedulesLimit: 'Schedules',
                },
                modal: {
                  confirmNoAllocation: {
                    title: 'No Primary Allocation Assigned',
                    content:
                      'You are creating a server without assigning any primary allocation. Are you sure you want to continue?',
                    button: {
                      confirm: 'Create Anyway',
                    },
                  },
                },
              },
            },
            allocations: {
              title: 'Allocations',
              page: {
                title: 'Server Allocations',
                table: {
                  columns: {
                    ipAlias: 'IP Alias',
                  },
                },
                form: {
                  notesPlaceholder: 'Notes',
                },
                toast: {
                  updated: 'Allocation updated.',
                  setPrimary: 'Allocation set as primary.',
                  unsetPrimary: 'Allocation unset as primary.',
                  removed: 'Allocation removed.',
                  added: '{items} added.',
                  reassigned: 'Allocations reassigned.',
                },
                modal: {
                  reassign: {
                    title: 'Confirm Allocation Reassignment',
                    content:
                      'Are you sure you want to reassign the allocations of **{server}**? All current allocations are replaced with ones picked from the egg configuration, and variables bound to allocation ports are updated. The new ports apply on the next restart.',
                  },
                  add: {
                    title: 'Add Server Allocations',
                    form: {
                      allocations: 'Allocations',
                    },
                    button: {
                      add: 'Add {count}',
                    },
                  },
                  remove: {
                    title: 'Confirm Allocation Removal',
                    content: 'Are you sure you want to remove **{allocation}**?',
                  },
                },
              },
            },
            variables: {
              title: 'Variables',
              page: {
                title: 'Server Variables',
                toast: {
                  updated: 'Server variables updated.',
                },
              },
            },
            mounts: {
              title: 'Mounts',
              page: {
                title: 'Server Mounts',
                toast: {
                  added: 'Server Mount added.',
                  deleted: 'Server Mount deleted.',
                },
                modal: {
                  add: {
                    title: 'Add Server Mount',
                  },
                  remove: {
                    title: 'Confirm Server Mount Removal',
                  },
                },
              },
            },
            devices: {
              title: 'Devices',
              page: {
                title: 'Server Devices',
                toast: {
                  added: 'Server Device added.',
                  deleted: 'Server Device deleted.',
                },
                modal: {
                  add: {
                    title: 'Add Server Device',
                  },
                  remove: {
                    title: 'Confirm Server Device Removal',
                  },
                },
              },
            },
            backups: {
              title: 'Backups',
              page: {
                title: 'Server Backups',
                input: {
                  partiallyDetachedOnly: 'Only show partially detached backups',
                },
              },
            },
            databases: {
              title: 'Databases',
              page: {
                databases: {
                  title: 'Classic Databases',
                },
                instances: {
                  title: 'Managed Databases',
                },
              },
            },
            logs: {
              title: 'Logs',
              page: {
                title: 'Server Logs',
                form: {
                  logType: 'Log Type',
                  crash: 'Crash',
                },
                enum: {
                  logType: {
                    console: 'Console',
                    install: 'Install',
                    crash: 'Crash',
                  },
                },
                crashOption: '{timestamp} - Exit Code {exitCode}',
                crashOptionOom: '{timestamp} - Exit Code {exitCode} (Out of Memory)',
                noCrashes: 'No crashes recorded',
                crashesUnavailable: 'Crash history unavailable',
                toast: {
                  crashDeleted: 'Crash deleted.',
                },
              },
            },
            management: {
              title: 'Management',
              page: {
                title: 'Server Management',
                trash: {
                  title: 'Trash',
                  toast: {
                    updated: 'Server trash settings updated.',
                  },
                },
                transfer: {
                  title: 'Transfer',
                  content: "Transfer this server and it's data to another node within this system.",
                  toast: {
                    started: 'Server transfer started.',
                  },
                  tooltip: {
                    alreadyTransferring: 'This server is already being transferred.',
                    busy: 'This server is installing or restoring a backup and cannot be transferred right now.',
                  },
                  modal: {
                    title: 'Server Transfer',
                    form: {
                      backupsToTransfer: 'Backups to transfer',
                    },
                    tooltip: {
                      aioNotSupported: 'Transfers to the All-In-One node are not supported.',
                    },
                    confirm: {
                      title: 'Confirm Server Transfer',
                      content: 'Are you sure you want to transfer **{name}** from **{from}** to **{to}**?',
                      alert: {
                        notAllBackupsSelected:
                          'You have not selected all backups to transfer, the remaining backups will become partially detached if the transfer completes successfully.',
                        backupsNotReadable:
                          'You do not have permission to view the backups of this server, so none will be transferred. Any existing backups will become partially detached if the transfer completes successfully.',
                      },
                    },
                  },
                },
                suspend: {
                  title: 'Suspend',
                  content:
                    'This will suspend the server, stop any running processes, and immediately block the user from being able to access their files or otherwise manage the server through the panel or API.',
                  button: 'Suspend',
                  toast: {
                    suspended: 'Server suspended.',
                  },
                  modal: {
                    title: 'Confirm Server Suspension',
                    content:
                      'Are you sure you want to suspend **{name}**? This will stop the server and prevent it from starting. All running processes will be stopped and the user will not be able to access their files or otherwise manage the server through the panel or API.',
                  },
                },
                unsuspend: {
                  title: 'Unsuspend',
                  content:
                    'This will unsuspend the server, allowing it to start again. The user will be able to access their files and otherwise manage the server through the panel or API.',
                  button: 'Unsuspend',
                  toast: {
                    unsuspended: 'Server unsuspended.',
                  },
                  modal: {
                    title: 'Confirm Server Unsuspension',
                    content:
                      'Are you sure you want to unsuspend **{name}**? This will allow the server to start again. The user will be able to access their files and otherwise manage the server through the panel or API.',
                  },
                },
                clearState: {
                  title: 'Clear State',
                  content: 'This will clear the server state known by the panel.',
                  button: 'Clear State',
                  toast: {
                    cleared: 'Server state cleared.',
                  },
                  modal: {
                    title: 'Confirm Server State Clear',
                    content:
                      'Are you sure you want to clear the state of **{name}**? This will clear any known pending transfers and status failures, please make sure it is safe to do this before clicking without reason.',
                  },
                },
                delete: {
                  title: 'Delete',
                  content: 'This will delete the server and all of its data. This action cannot be undone.',
                  toast: {
                    deleted: 'Server deleted.',
                  },
                  modal: {
                    title: 'Confirm Server Deletion',
                    description: 'You are about to delete **{name}**. Are you sure?',
                    form: {
                      deleteBackups: 'Do you want to delete backups of this server?',
                      confirmServerName: 'Confirm Server Name',
                    },
                    alert: {
                      forceWarning:
                        'Force deletion skips the normal shutdown sequence. The server files on the node may not be fully cleaned up, leaving orphaned data behind.',
                    },
                  },
                },
              },
            },
            viewClient: {
              title: 'View in Client Area',
            },
          },
        },
        nests: {
          title: 'Nests',
          resourceName: 'Nest',
          tabs: {
            general: {
              page: {
                titleCreate: 'Create Nest',
                titleUpdate: 'Update Nest',
                tooltip: {
                  deleteBlocked:
                    'Eggs in this nest are still used by {items}. Delete them or change their egg first (see the Servers tab of each egg).',
                },
                modal: {
                  delete: {
                    title: 'Confirm Nest Deletion',
                    form: {
                      deleteEggs: 'Do you want to delete all eggs in this nest?',
                    },
                  },
                },
              },
            },
            eggs: {
              title: 'Eggs',
              page: {
                title: 'Eggs',
                resourceName: 'Egg',
                dropzone: {
                  title: 'Drop some files here to import as Eggs',
                },
                button: {
                  updateFromRepository: 'Update from Repository',
                  fromFile: 'from File',
                  fromUrl: 'from URL',
                  fromRepository: 'from Repository',
                },
                toast: {
                  imported: 'Egg imported.',
                  importedBulk: '{eggs} imported.',
                  importFailed: 'Failed to import {url}: {error}',
                  moved: 'Egg moved.',
                  movedBulk: '{eggs} moved.',
                  deletedBulk: '{eggs} deleted.',
                  updatedFromRepository: '{eggs} updated using their respective repository egg successfully.',
                  parseFailed: 'Failed to parse egg: {error}',
                },
                modal: {
                  importUrl: {
                    title: 'Import Eggs from URL',
                    urls: 'URLs',
                    urlsDescription: 'Direct links to exported eggs in JSON or YAML format.',
                  },
                  updateUrl: {
                    title: 'Update Egg from URL',
                    urlDescription: 'Direct link to an exported egg in JSON or YAML format.',
                  },
                  move: {
                    title: 'Move Egg',
                  },
                  moveEggs: {
                    title: 'Move Eggs',
                    confirm: 'Move {eggs}',
                  },
                  deleteEggs: {
                    title: 'Confirm Egg Deletion',
                  },
                },
                tabs: {
                  general: {
                    page: {
                      titleCreate: 'Create Egg',
                      titleUpdate: 'Update Egg',
                      tooltip: {
                        deleteBlocked:
                          'This egg is still used by {items}. Delete them or change their egg first (see the Servers tab).',
                      },
                      card: {
                        startupConfiguration: 'Startup Configuration',
                        stopConfiguration: 'Stop Configuration',
                        configFiles: 'Config Files Configuration',
                        crashDetection: 'Crash Detection',
                      },
                      form: {
                        eggRepository: 'Egg Repository',
                        eggRepositoryEgg: 'Egg Repository Egg',
                        startupDone: 'Startup Done',
                        startupDoneDescription: 'Console message indicating startup completion.',
                        stripAnsi: 'Strip ANSI from startup messages',
                        stripAnsiDescription:
                          'Removes ANSI control characters from the console output before matching startup completion.',
                        stopType: 'Stop Type',
                        stopCommand: 'Stop Command',
                        stopSignal: 'Stop Signal',
                        disableCrashDetection: 'Disable crash detection',
                        disableCrashDetectionDescription:
                          'Servers using this egg are never restarted automatically after a crash, even if the node has crash detection enabled.',
                        detectCleanExitAsCrash: 'Treat Clean Exit as Crash',
                        detectCleanExitAsCrashDescription:
                          'Whether stopping with a clean exit code, without being stopped from the panel, counts as a crash.',
                        crashTimeout: 'Restart Timeout (Seconds)',
                        crashTimeoutDescription:
                          'A server that crashes again within this time is not restarted. Leave empty to use the node default.',
                        overrideCleanExitCodes: 'Override clean exit codes',
                        overrideCleanExitCodesDescription:
                          'Exit codes that count as a clean exit. When off, the node default is used.',
                        cleanExitCodes: 'Clean Exit Codes',
                        cleanExitCodePlaceholder: 'Exit Code',
                        cleanExitCodesInvalid: 'Exit codes must be whole numbers.',
                        nodeDefault: 'Node Default',
                        parser: 'Parser',
                        createNewFile: 'Create New File',
                        createNewFileDescription:
                          'If enabled, the file will be created if it does not exist. If disabled, the file must already exist or the replacement will fail.',
                        match: 'Match',
                        ifValue: 'If Value',
                        insertNew: 'Insert New',
                        insertNewDescription:
                          'If enabled, if no existing value matches the "Match" field, the "Replace With" value will be inserted into the file. If disabled, if no match is found, no changes will be made to the file.',
                        updateExisting: 'Update Existing',
                        updateExistingDescription:
                          'If enabled, if a match is found, it will be replaced with the "Replace With" value. If disabled, the replacement will only insert new values and will fail if a match is found.',
                        startupCommands: 'Startup Commands',
                        forceOutgoingIp: 'Force Outgoing IP',
                        separatePort: 'Separate IP and Port',
                        separatePortDescription:
                          'Separates the primary IP and port on the Console page instead of joining them with ":".',
                        features: 'Features',
                        featurePlaceholder: 'Feature',
                        fileDenylist: 'File Deny List',
                        dockerImages: 'Docker Images',
                      },
                      enum: {
                        stopType: {
                          command: 'Send Command',
                          signal: 'Send Signal',
                          docker: 'Docker Stop',
                        },
                      },
                      emptyConfigFiles: 'No config files defined.',
                      emptyReplacements: 'No replacements defined.',
                      button: {
                        addReplacement: 'Add Replacement',
                        addConfigFile: 'Add Config File',
                      },
                      toast: {
                        exported: 'Egg exported.',
                        updated: 'Egg updated.',
                      },
                      modal: {
                        delete: {
                          title: 'Confirm Egg Deletion',
                        },
                      },
                    },
                  },
                  installationScript: {
                    title: 'Installation Script',
                    page: {
                      title: 'Egg Installation Script',
                      form: {
                        container: 'Installation Container',
                        entrypoint: 'Container Entrypoint',
                      },
                      toast: {
                        updated: 'Egg script updated.',
                      },
                    },
                  },
                  variables: {
                    title: 'Variables',
                    page: {
                      empty: {
                        title: 'No Variables',
                        description:
                          'Servers using this egg have nothing to set on their Startup page. Add a variable to pass a setting into the startup command and install script.',
                        descriptionReadOnly: 'Servers using this egg have nothing to set on their Startup page.',
                      },
                      title: 'Egg Variables',
                      aria: {
                        reorder: 'Reorder variable',
                      },
                      form: {
                        supportsMarkdown: 'Supports Markdown formatting.',
                        defaultValue: 'Default Value',
                        userViewable: 'User Viewable',
                        userEditable: 'User Editable',
                        secret: 'Secret',
                        rules: 'Rules',
                        rulesDescription:
                          'See https://laravel.com/docs/12.x/validation#available-validation-rules for the available validation rules.',
                      },
                      toast: {
                        created: 'Egg variable created.',
                        updated: 'Egg variable updated.',
                        deleted: 'Egg variable deleted.',
                        duplicated: 'Egg variable duplicated.',
                      },
                      modal: {
                        delete: {
                          title: 'Confirm Egg Variable Removal',
                          content: 'Are you sure you want to remove **{variable}**?',
                          emptyVariable: 'this empty variable',
                        },
                        duplicate: {
                          title: 'Duplicate Egg Variable',
                        },
                      },
                    },
                  },
                  mounts: {
                    title: 'Mounts',
                    page: {
                      title: 'Egg Mounts',
                      toast: {
                        added: 'Egg Mount added.',
                        deleted: 'Egg Mount deleted.',
                      },
                      modal: {
                        add: {
                          title: 'Add Egg Mount',
                        },
                        delete: {
                          title: 'Confirm Egg Mount Removal',
                        },
                      },
                    },
                  },
                  devices: {
                    title: 'Devices',
                    page: {
                      title: 'Egg Devices',
                      toast: {
                        added: 'Egg Device added.',
                        deleted: 'Egg Device deleted.',
                      },
                      modal: {
                        add: {
                          title: 'Add Egg Device',
                        },
                        delete: {
                          title: 'Confirm Egg Device Removal',
                        },
                      },
                    },
                  },
                  servers: {
                    title: 'Servers',
                    page: {
                      title: 'Egg Servers',
                    },
                  },
                },
              },
            },
          },
        },
        eggConfigurations: {
          title: 'Egg Configurations',
          resourceName: 'Egg Configuration',
          dropzone: {
            title: 'Drop some files here to import as Egg Configurations',
          },
          table: {
            columns: {
              order: 'Order',
              appliesTo: 'Applies To',
            },
          },
          toast: {
            imported: 'Egg Configuration imported.',
            parseFailed: 'Failed to parse egg configuration: {error}',
          },
          tabs: {
            general: {
              page: {
                titleCreate: 'Create Egg Configuration',
                titleUpdate: 'Update Egg Configuration',
                form: {
                  order: 'Order',
                  eggsPlaceholder: 'Select Eggs',
                  eggsEmpty:
                    'No eggs are configured. Matching by egg or nest has nothing to select until a nest and egg exist.',
                  nestsPlaceholder: 'Select Nests',
                  nodesPlaceholder: 'Select Nodes',
                  locationsPlaceholder: 'Select Locations',
                  matcher: 'Applies To',
                  matcherDescription:
                    'Decides which servers this configuration applies to, by their egg, nest, node or location. When several configurations apply to a server, those with a higher order override those with a lower one.',
                },
                enum: {
                  matcherType: {
                    never: 'Never (Applies to nothing)',
                    all: 'All (Always applies)',
                    eggs: 'Eggs',
                    nests: 'Nests',
                    nodes: 'Nodes',
                    locations: 'Locations',
                  },
                  featureState: {
                    inherit: 'Inherit',
                    enabled: 'Enabled',
                    disabled: 'Disabled',
                  },
                  deploymentType: {
                    random: 'Random',
                    range: 'Port Range',
                    addPrimary: 'Add to Primary',
                    subtractPrimary: 'Subtract from Primary',
                    multiplyPrimary: 'Multiply Primary',
                    dividePrimary: 'Divide Primary',
                  },
                },
                allocation: {
                  title: 'Allocation Configuration',
                  form: {
                    userSelfAssign: 'User Self Assign',
                    userSelfAssignDescription:
                      'Allow users to create their own allocations from a specified port range.',
                    requirePrimaryAllocation: 'Require Primary Allocation',
                    requirePrimaryAllocationDescription: 'Whether users must always have a primary allocation.',
                    automaticAllocationStart: 'Automatic Allocation Start',
                    automaticAllocationEnd: 'Automatic Allocation End',
                    dedicatedIp: 'Dedicated IP',
                    dedicatedIpDescription: 'Assign a dedicated ip address for servers using this egg configuration.',
                    primaryAllocation: 'Primary Allocation',
                    primaryAllocationDescription: 'Configure a primary port assignment for deployment.',
                    primaryStartPort: 'Primary Start Port',
                    primaryEndPort: 'Primary End Port',
                    assignToVariable: 'Assign to Variable',
                    assignToVariablePlaceholder: 'e.g. SERVER_PORT',
                    assignToVariableDescription: 'Optional environment variable to receive the assigned primary port.',
                  },
                  divider: {
                    deployment: 'Deployment',
                  },
                  additionalPorts: {
                    title: 'Additional Ports',
                    button: 'Add Rule',
                    empty: 'No additional port rules configured.',
                  },
                  deployment: {
                    form: {
                      startPort: 'Start Port',
                      endPort: 'End Port',
                      assignToVariable: 'Assign to Variable',
                      assignToVariableDescription:
                        'Optional environment variable to receive the assigned port from this rule.',
                      assignToVariablePlaceholder: 'e.g. SERVER_PORT',
                    },
                    removeRule: 'Remove deployment rule',
                  },
                },
                features: {
                  title: 'Feature Configuration',
                  description:
                    'Unlike other sections, each feature set to Inherit keeps the value from lower-order configurations. Features nobody sets stay enabled.',
                  form: {
                    firewall: 'Firewall',
                    firewallDescription:
                      'Lets users manage firewall rules for their servers. Disabling keeps existing rules but stops enforcing them.',
                    privateNetwork: 'Private Network',
                    privateNetworkDescription:
                      'Lets servers join the private network and connect to other servers. Disabling removes them from the network until it is enabled again.',
                  },
                },
                backups: {
                  title: 'Backups',
                  form: {
                    ignoredFilesDescription:
                      'Files and directories matching these patterns will be excluded from all backups of the server. They also apply to scheduled and system backups and cannot be included by users.',
                  },
                },
                startup: {
                  title: 'Startup Configuration',
                  form: {
                    allowCustomStartupCommand: 'Allow Custom Startup Command',
                    allowCustomStartupCommandDescription:
                      'Allow users to set their own, non-predefined startup commands.',
                  },
                },
                toast: {
                  exported: 'Egg Configuration exported.',
                },
                modal: {
                  delete: {
                    title: 'Confirm Egg Configuration Deletion',
                  },
                },
              },
            },
          },
        },
        eggLibrary: {
          title: 'Egg Library',
          tabs: {
            installed: {
              title: 'Installed',
              page: {
                title: 'Installed Eggs',
                empty: {
                  title: 'No eggs installed yet',
                  description:
                    'Eggs installed from repositories or imported by hand show up here. Browse the available eggs to install your first one.',
                  button: 'Browse Available Eggs',
                },
                toast: {
                  updated: '{egg} updated from its repository.',
                },
              },
            },
            available: {
              title: 'Available',
              page: {
                title: 'Available Eggs',
                empty: {
                  title: 'No eggs available',
                  description:
                    'Add an egg repository and it is synced automatically, the eggs you can install show up here.',
                  button: 'Go to Egg Repositories',
                },
              },
            },
          },
          card: {
            repository: 'Repository',
            path: 'Path',
            dockerImages: 'Docker Images',
            features: 'Features',
          },
          detail: {
            installations: 'Installations',
            notInstalled: 'Not installed in any nest yet.',
            upToDate: 'Up to Date',
            startupCommands: 'Startup Commands',
            noDescription: 'No description provided.',
          },
          badge: {
            manual: 'Manual',
          },
          button: {
            open: 'Open',
            readme: 'README',
          },
        },
        eggRepositories: {
          title: 'Egg Repositories',
          resourceName: 'Egg Repository',
          table: {
            columns: {
              gitRepository: 'Git Repository',
            },
          },
          tabs: {
            general: {
              page: {
                titleCreate: 'Create Egg Repository',
                titleUpdate: 'Update Egg Repository',
                form: {
                  gitRepository: 'Git Repository',
                  credentials: 'Repository Credentials',
                  credentialType: 'Credential Type',
                  password: 'Password or Access Token',
                  privateKey: 'Private Key',
                  passphrase: 'Passphrase',
                  sshHostKey: 'SSH Host Key',
                  sshHostKeyDescription: 'Syncing only connects to an ssh server presenting this public key.',
                  defaultNest: 'Default Nest',
                  defaultNestDescription:
                    'Eggs installed from this repository go into this nest unless another one is chosen.',
                  autoSync: 'Automatic Sync',
                  autoSyncDescription:
                    'Re-sync this repository once a day so new and updated eggs show up without pressing Sync.',
                },
                enum: {
                  credentialType: {
                    none: 'None',
                    password: 'Password',
                    privateKey: 'Private Key',
                  },
                },
                button: {
                  sync: 'Sync',
                  fetchSshHostKeys: 'Fetch',
                  useSshHostKey: 'Use Host Key',
                },
                toast: {
                  synced: 'Egg repository synchronised, found {eggs}.',
                },
                alert: {
                  credentialsCleared:
                    'Changing the scheme, host or port of the repository clears its stored credentials. Enter them again below if the new host needs them.',
                  sshHostKeyOriginChanged:
                    'The stored host key belongs to the previous host and was cleared. Fetch the host keys of the new host and confirm one of them.',
                },
                modal: {
                  delete: {
                    title: 'Confirm Egg Repository Deletion',
                  },
                  sshHostKeys: {
                    title: 'SSH Host Keys',
                    description: 'Compare the fingerprint with the one your git host publishes before using a key.',
                    empty: 'The ssh server did not present any host keys.',
                  },
                },
              },
            },
            eggs: {
              title: 'Eggs',
              page: {
                title: 'Egg Repository Eggs',
                table: {
                  columns: {
                    path: 'Path',
                  },
                },
                toast: {
                  installed: '{eggs} installed.',
                  alreadyInstalled: 'This egg was already installed in {nest}, the existing egg was used.',
                },
                modal: {
                  install: {
                    title: 'Install {eggs}',
                    button: 'Install {eggs}',
                  },
                  catalog: {
                    searchPlaceholder: 'Search eggs in every repository...',
                    selected: 'Selected: **{egg}**',
                    moreResults: 'Showing {shown} of {total} eggs, keep typing to narrow it down.',
                    installingInto: 'The egg will be installed into **{nest}**.',
                    noEggs:
                      'No eggs are available yet. Add an egg repository under Egg Repositories, it is synced automatically.',
                    buttonSelect: 'Install & Select',
                  },
                },
                drawer: {
                  noReadme: 'This egg does not have a README.',
                },
              },
            },
          },
        },
        databaseHosts: {
          title: 'Database Hosts',
          resourceName: 'Database Host',
          tabs: {
            general: {
              page: {
                titleCreate: 'Create Database Host',
                titleUpdate: 'Update Database Host',
                form: {
                  publicHost: 'Public Host',
                  publicPort: 'Public Port',
                  connectionCredentials: 'Connection Credentials',
                  credentialType: 'Credential Type',
                  connectionString: 'Connection String',
                },
                enum: {
                  credentialType: {
                    connectionString: 'Connection String',
                    details: 'Details',
                  },
                },
                button: {
                  testConnection: 'Test Connection',
                },
                tooltip: {
                  errorWhileFetchingVersion: 'Error while fetching version',
                },
                toast: {
                  tested: 'Test successfully completed.',
                },
                modal: {
                  delete: {
                    title: 'Confirm Database Host Deletion',
                    alert: {
                      forceWarning:
                        'Force deletion removes all databases on this host. The databases on the host itself may not be fully cleaned up, leaving orphaned data behind.',
                    },
                  },
                },
              },
            },
            overview: {
              title: 'Overview',
              page: {
                title: 'Database Host Overview',
                card: {
                  hostDetails: 'Host Details',
                  systemInfo: 'System Information',
                  sizes: 'Databases by Size',
                },
                label: {
                  address: 'Address',
                  publicAddress: 'Public Address',
                  createdAt: 'Created',
                  version: 'Version',
                  unavailable: 'Unavailable',
                  databases: 'Databases',
                  totalSize: 'Total Size',
                  share: 'Share',
                  other: 'Other ({databases})',
                  noDatabases: 'No databases on this host store any data yet.',
                },
                alert: {
                  maintenance: 'Database sizes are unavailable while the host is in maintenance mode.',
                },
              },
            },
            databases: {
              title: 'Databases',
              page: {
                title: 'Database Host Databases',
                modal: {
                  delete: {
                    title: 'Confirm Database Deletion',
                    toast: {
                      deleted: 'Database has been deleted.',
                    },
                    alert: {
                      forceWarning:
                        'Force deletion ignores the database lock and the host maintenance state. The database on the host itself may not be fully cleaned up, leaving orphaned data behind.',
                    },
                  },
                },
              },
            },
          },
        },
        databaseAgentHosts: {
          title: 'Database Agent Hosts',
          resourceName: 'Database Agent Host',
          tabs: {
            general: {
              page: {
                titleCreate: 'Create Database Agent Host',
                titleUpdate: 'Update Database Agent Host',
                tooltip: {
                  errorWhileFetchingVersion: 'Error while fetching version',
                  updateAvailable: '{version} (Update Available)',
                  latestVersionUnknown: '{version} (Latest Version Unknown)',
                },
                form: {
                  typePublicHost: 'Public Host',
                  typePublicPort: 'Public Port',
                  backupConfigurationPlaceholder: 'Inherit from Node/Location',
                  memoryDescription: 'The total memory available for database instances on this host.',
                  diskDescription: 'The total disk available for database instances on this host.',
                },
                alert: {
                  urlMissingPort:
                    'No port specified. The panel will connect to this host on port {port}. The database agent listens on port {agentPort} by default, so add it to the URL unless a reverse proxy on port {port} forwards to the agent.',
                },
                button: {
                  resetToken: 'Reset Token',
                  testConnection: 'Test Connection',
                  updateConfig: 'Update Config',
                },
                toast: {
                  tested: 'Test successfully completed.',
                  tokenReset: 'Database agent host token reset.',
                },
                modal: {
                  delete: {
                    title: 'Confirm Database Agent Host Deletion',
                    alert: {
                      forceWarning:
                        'Force deletion removes all instances on this host. Instances the agent cannot be reached for may not be fully cleaned up, leaving orphaned data behind.',
                    },
                  },
                },
              },
            },
            instances: {
              title: 'Instances',
              page: {
                title: 'Instances',
                modal: {
                  editInstance: {
                    title: 'Edit {name}',
                    toast: {
                      updated: 'Instance has been updated.',
                    },
                    form: {
                      imageDescription:
                        'Pins the instance to a specific docker image. Leave empty to follow the template image, including future template updates.',
                      env: 'Environment Overrides',
                      override: 'Override {field}',
                    },
                  },
                  deleteInstance: {
                    title: 'Confirm Managed Database Deletion',
                    toast: {
                      deleted: 'Managed database deleted.',
                    },
                    alert: {
                      forceWarning:
                        'Force deletion removes the instance even if the agent cannot be reached. The instance and its data on the host itself may not be fully cleaned up, leaving orphaned data behind.',
                    },
                  },
                },
              },
            },
            backups: {
              title: 'Backups',
              page: {
                title: 'Database Agent Host Backups',
              },
            },
            configuration: {
              title: 'Configuration',
              page: {
                title: 'Configuration',
                section: {
                  initialSetup: 'Initial Setup',
                  liveConfiguration: 'Live Configuration',
                },
                step: {
                  settings: 'Settings',
                  install: 'Apply Configuration',
                  verify: 'Verify Connection',
                },
                description: {
                  placeFile: 'Place this into the configuration file at `/etc/calagopus-db-agent/config.yml` or run',
                  settings: 'These values are used to generate the agent configuration below.',
                  verify: 'Checks that the panel can reach the database agent at the host URL.',
                },
                tooltip: {
                  copyCommand: 'Copy command',
                },
                form: {
                  apiPort: 'API Port',
                  apiPortDescription: 'The port the database agent listens on.',
                },
                button: {
                  save: 'Save Configuration',
                  reveal: 'Reveal Configuration',
                },
                alert: {
                  couldNotReach: 'Could not reach the database agent host: {error}',
                  tokenWarning: 'The configuration below contains the host token. Reveal it only when needed.',
                  portMismatch:
                    'The host URL points at port {connectPort}, but this configuration makes the agent listen on port {apiPort}. Unless a reverse proxy forwards port {connectPort} to the agent, the panel will not be able to reach the host.',
                  verifyTitle: 'Backend to DB Agent',
                  verifyNotTested: 'Not tested yet.',
                  verifySuccess: 'Connection established. The agent responded.',
                  verifyFailed: 'The panel could not reach the host: {error}',
                },
                toast: {
                  applied: 'Configuration applied successfully.',
                  submittedNotApplied: 'Configuration was submitted but not applied.',
                },
              },
            },
            overview: {
              title: 'Overview',
              page: {
                title: 'Database Agent Host Overview',
                card: {
                  hostDetails: 'Host Details',
                  systemInfo: 'System Information',
                  resources: 'Allocated Resources',
                  breakdown: 'Allocation Breakdown',
                },
                label: {
                  createdAt: 'Created',
                  version: 'Version',
                  memory: 'Memory',
                  disk: 'Disk',
                  instances: 'Instances',
                  kernelVersion: 'Kernel Version',
                  architecture: 'Architecture',
                  unavailable: 'Unavailable',
                  noLimit: 'No host limit',
                  free: '{size} free',
                  cores: '{cores} cores allocated',
                  other: 'Other ({instances})',
                  unlimitedInstances: '{instances} with no limit',
                  overallocated: 'Overallocated by {size}',
                  noAllocations: 'No instances allocate this resource.',
                },
                badge: {
                  latestVersionUnknown: 'Latest Version Unknown',
                },
              },
            },
            statistics: {
              title: 'Statistics',
              page: {
                title: 'Database Agent Host Statistics',
                card: {
                  graphs: 'Graphs',
                },
                label: {
                  cpuThreads: '{model} ({threads})',
                  memory: 'Memory',
                  usedByAgent: '{size} used by the agent',
                  available: '{size} available',
                  disk: 'Disk',
                  networkIn: 'In: {in}',
                  networkOut: 'Out: {out}',
                },
                chart: {
                  diskIo: 'Disk I/O',
                  diskRead: 'Disk Read',
                  diskWrite: 'Disk Write',
                  networkTraffic: 'Network Traffic',
                },
                toast: {
                  connectionLost: 'Connection to the database agent host was lost.',
                },
              },
            },
          },
          modal: {
            bulkConfig: {
              title: 'Update Configuration - {hosts}',
              button: {
                apply: 'Apply to {hosts}',
              },
              toast: {
                applied: 'Configuration applied to {hosts}.',
                appliedPartial: 'Configuration applied to {hosts}. {failed} could not be updated.',
              },
            },
            upgrade: {
              title: 'Upgrade Database Agent - {name}',
              content:
                'The database agent downloads the release from `{repository}` ({provider}), replaces its binary and restarts. The host is unreachable for a few seconds while it restarts.',
              form: {
                version: 'Version',
                versionDescription: 'A release version such as 1.2.3, or latest for the newest stable release.',
              },
              toast: {
                scheduled: 'Upgrade of {name} to {version} scheduled, the host is restarting.',
                ignored:
                  '{name} ignored the upgrade, its local configuration disables upgrades started from the panel.',
              },
            },
          },
        },
        databaseAgentTemplates: {
          title: 'Database Agent Templates',
          resourceName: 'Database Agent Template',
          dropzone: {
            title: 'Drop some files here to import as Database Agent Templates',
          },
          toast: {
            imported: 'Database Agent Template imported.',
            parseFailed: 'Failed to parse database agent template: {error}',
          },
          tabs: {
            general: {
              page: {
                titleCreate: 'Create Database Agent Template',
                titleUpdate: 'Update Database Agent Template',
                toast: {
                  exported: 'Database Agent Template exported.',
                },
                version: 'Version {version}',
                form: {
                  dockerImages: 'Docker Images',
                  env: 'Environment Variables',
                  volumes: 'Volumes',
                  socketPath: 'Socket Path',
                  socketPathDescription:
                    'The unix socket file path inside the database container, must match where the configured image actually creates its socket.',
                  controlSocketPath: 'Control Socket Path',
                  controlSocketPathDescription:
                    'An optional second unix socket the agent uses for administration instead of the socket path, must be in the same directory as the socket path.',
                  imageUid: 'Image UID',
                  imageGid: 'Image GID',
                  memoryDescription: 'The Memory limit of the database container.',
                  swap: 'Swap',
                  swapDescription: 'The amount of swap to give this database.',
                  swapTooltip: '-1 will not set a limit.',
                  diskDescription: 'The disk limit of the database.',
                  diskTooltip:
                    '0 will not set a limit. This is a soft-limit unless the disk limiter is configured on Wings.',
                  cpu: 'CPU Limit (%)',
                  cpuDescription: 'The CPU limit in % that the database can use.',
                  cpuTooltip: '1 thread = 100%. 0 will not set a limit.',
                  ioWeight: 'IO Weight',
                  ioWeightDescription: 'The relative IO Weight of the database container compared to other containers.',
                  ioWeightTooltip: '0-1000. May not work on all systems.',
                },
                modal: {
                  delete: {
                    title: 'Confirm Database Agent Template Deletion',
                  },
                },
              },
            },
            instances: {
              title: 'Instances',
              page: {
                title: 'Instances',
                outdated: 'Outdated',
                button: {
                  applyUpdates: 'Apply Updates',
                  applyAllUpdates: 'Update All Outdated',
                },
                toast: {
                  updated: 'Applied template updates to {instances}.',
                },
                modal: {
                  applyUpdates: {
                    title: 'Apply Template Updates',
                    content:
                      'This will push the current configuration of **{name}** to {items}. Instances will be restarted to apply the new configuration. Locked instances and instances on hosts in maintenance mode are skipped.',
                    contentAll:
                      'This will push the current configuration of **{name}** to every outdated instance, including instances not shown by the current search. Instances will be restarted to apply the new configuration. Locked instances and instances on hosts in maintenance mode are skipped.',
                  },
                },
              },
            },
          },
        },
        oAuthProviders: {
          title: 'OAuth Providers',
          resourceName: 'OAuth Provider',
          dropzone: {
            title: 'Drop some files here to import as OAuth Providers',
          },
          table: {
            columns: {
              loginOnly: 'Login Only',
              linkViewable: 'Link Viewable',
              userManageable: 'User Manageable',
            },
          },
          toast: {
            imported: 'OAuth Provider imported.',
            parseFailed: 'Failed to parse OAuth provider: {error}',
          },
          tabs: {
            general: {
              page: {
                titleCreate: 'Create OAuth Provider',
                titleUpdate: 'Update OAuth Provider',
                tooltip: {
                  rootOnly:
                    'Only administrators can change how this provider identifies users, how they sign in with it or who may link accounts to it.',
                },
                card: {
                  redirectUrl: {
                    title: 'Redirect URL',
                    unavailable: 'Available after creation',
                  },
                },
                form: {
                  clientId: 'Client Id',
                  clientSecret: 'Client Secret',
                  clientSecretDescription: 'Leave empty for public clients that authenticate with PKCE only.',
                  authUrl: 'Auth URL',
                  tokenUrl: 'Token URL',
                  infoUrl: 'Info URL',
                  infoUrls: 'Additional Info URLs',
                  infoUrlsDescription:
                    'Extra endpoints fetched with the access token on every login, usable as a source in mapping matchers. A 404 response counts as absent, any other error fails the login.',
                  basicAuth: 'Basic Auth',
                  basicAuthDescription:
                    'Uses HTTP Basic Authentication to transmit the client id and secret, not common anymore.',
                  pkce: 'PKCE',
                  pkceDescription:
                    'Sends a Proof Key for Code Exchange (S256) with every login, supported by most modern providers.',
                  scopes: 'Scopes',
                  scopesDescription:
                    'The OAuth2 scopes to request, make sure to include scopes for email and profile info when needed.',
                  identifierPath: 'Identifier Path',
                  identifierPathDescription:
                    'The path used to extract the unique user identifier from the Info URL response (https://serdejsonpath.live).',
                  emailPath: 'Email Path',
                  emailPathDescription:
                    'The path used to extract the email from the Info URL response (https://serdejsonpath.live).',
                  emailVerifiedPath: 'Email Verified Path',
                  emailVerifiedPathDescription:
                    'The path to the claim confirming the provider verified the email (https://serdejsonpath.live). New accounts whose claim is true start out verified. Otherwise the account gets a placeholder email and the user confirms the provided address by email after signing in. Leave empty if the provider does not return such a claim.',
                  usernamePath: 'Username Path',
                  usernamePathDescription:
                    'The path used to extract the username from the Info URL response (https://serdejsonpath.live).',
                  nameFirstPath: 'First Name Path',
                  nameFirstPathPlaceholder: 'First Name URL',
                  nameFirstPathDescription:
                    'The path used to extract the first name from the Info URL response (https://serdejsonpath.live).',
                  nameLastPath: 'Last Name Path',
                  nameLastPathDescription:
                    'The path used to extract the last name from the Info URL response (https://serdejsonpath.live).',
                  avatarUrlTemplate: 'Avatar URL Template',
                  avatarUrlTemplateDescription:
                    'The URL to import the avatar from, with {placeholder} placeholders filled in from the Info URL response (https://serdejsonpath.live). Leave empty to never import avatars. Providers that return a whole avatar URL only need the placeholder on its own, such as {example}.',
                  avatarOverwrite: 'Overwrite Existing Avatars',
                  avatarOverwriteDescription:
                    'Re-imports the avatar on every login, replacing one the user set themselves. Off, the avatar is only imported for users that do not have one.',
                  loginOnly: 'Only allow Login',
                  registrationRequireVerifiedEmail: 'Require Verified Email for Registration',
                  registrationRequireVerifiedEmailDescription:
                    'Refuses to create new accounts unless the Email Verified Path claim is true. Has no effect without an Email Verified Path.',
                  loginBypassTwoFactor: 'Bypass 2FA on Login',
                  loginBypassTwoFactorDescription:
                    'Allows users logging in with this provider to bypass their panel 2FA.',
                  linkViewable: 'Link Viewable to User',
                  linkViewableDescription: 'Allows the user to see the connection and its identifier in the client UI.',
                  apiLinkable: 'Linkable with API Keys',
                  apiLinkableDescription:
                    'Allows API keys holding the users.oauth-links and users.impersonate permissions to link accounts they could impersonate to this provider, such as for billing integrations. Only enable this for providers whose identifiers you trust the integration to assign.',
                  userManageable: 'Link Manageable by User',
                  userManageableDescription: 'Allows the user to connect and disconnect with this provider.',
                  loginViewable: 'Viewable on Login',
                  loginViewableDescription:
                    'Shows this provider on the login page. Turned off, the provider stays enabled, can still be connected from the account page and users can still sign in through its direct redirect URL.',
                },
                button: {
                  discover: 'Import from OpenID Discovery',
                },
                toast: {
                  exported: 'OAuth Provider exported.',
                  discovered: 'Provider settings imported. Enter the client id and secret to finish.',
                },
                modal: {
                  delete: {
                    title: 'Confirm OAuth Provider Deletion',
                  },
                  discover: {
                    title: 'Import from OpenID Discovery',
                    url: 'Issuer URL',
                    urlDescription:
                      'The issuer URL or its full /.well-known/openid-configuration URL. Providers on a private network are blocked unless APP_BLOCKED_CIDRS allows them.',
                  },
                },
              },
            },
            mappings: {
              title: 'Mappings',
              page: {
                title: 'OAuth Provider Mappings',
                table: {
                  columns: {
                    matcher: 'Matcher',
                  },
                },
                enum: {
                  mappingType: {
                    role: 'Role',
                    serverSubuser: 'Server Subuser',
                    teamMember: 'Team Member',
                  },
                  matcherType: {
                    none: 'None (Always applies)',
                    never: 'Never (Applies to nothing)',
                    scopes: 'Granted Scopes',
                    fieldExists: 'Field Exists',
                    fieldEquals: 'Field Equals',
                    fieldContains: 'Field Contains',
                    fieldStartsWith: 'Field Starts With',
                    fieldEndsWith: 'Field Ends With',
                  },
                },
                toast: {
                  created: 'OAuth provider mapping created.',
                  updated: 'OAuth provider mapping updated.',
                  deleted: 'OAuth provider mapping deleted.',
                },
                form: {
                  matcher: 'Matcher',
                  matcherDescription: 'Decides whether this mapping applies to a user logging in with this provider.',
                  scopes: 'Scopes',
                  scopesDescription: 'OAuth scopes that must all have been granted for this matcher to match.',
                  source: 'Source',
                  sourceDescription:
                    'The response the path is evaluated against. A source that responded with 404 never matches.',
                  sourceInfoUrl: 'Info URL',
                  path: 'Field Path',
                  pathDescription:
                    'The path used to extract the compared field from the source response (https://serdejsonpath.live).',
                  equals: 'Equals',
                  contains: 'Contains',
                  startsWith: 'Starts With',
                  endsWith: 'Ends With',
                  revokeUnmatched: 'Revoke when not matched',
                  revokeUnmatchedDescription:
                    'Removes the assigned role, server subuser or team membership again when the matcher no longer matches on a later login.',
                  mappingType: 'Mapping Type',
                  role: 'Role',
                  team: 'Team',
                  permissions: 'Permissions',
                },
                modal: {
                  add: {
                    title: 'Add OAuth Provider Mapping',
                  },
                  edit: {
                    title: 'Edit OAuth Provider Mapping',
                  },
                  delete: {
                    title: 'Delete OAuth Provider Mapping',
                    content: 'Are you sure you want to delete this mapping? This action cannot be undone.',
                  },
                },
              },
            },
            users: {
              title: 'Users',
              identifierLookup: {
                button: 'Find by Identifier',
                modal: {
                  title: 'Look Up by Identifier',
                  form: {
                    identifier: 'Identifier',
                    identifierPlaceholder: 'e.g. email or username',
                    search: 'Search',
                  },
                  result: {
                    title: 'User Found',
                    username: 'Username',
                    email: 'Email',
                    identifier: 'Identifier',
                    viewUser: 'View User',
                  },
                  notFound: 'No user found with that identifier.',
                },
              },
              page: {
                title: 'OAuth Provider Users',
                table: {
                  columns: {
                    user: 'User',
                  },
                },
              },
            },
          },
        },
        adminApiKeys: {
          title: 'Admin API Keys',
          button: {
            viewActivity: 'View Activity',
          },
          alert: {
            unrestrictedAdmin:
              'This API key will act as a **full administrator signed in with a session** wherever the panel normally refuses API keys. Anyone holding it can grant and revoke admin status, create, modify and impersonate other administrators, change the password and email of any account, link any identity to any account, change how OAuth providers identify users, and change mail delivery, storage, panel URL, two-factor, password login, WebAuthn and Cap captcha API URL settings. That is enough to take over this panel entirely. Unlike a personal API key, it keeps working when the administrator who created it loses their admin status or is deleted. The permissions you select for it still apply, so only grant the ones it needs, and only enable this for automation you fully control.',
          },
          table: {
            columns: {
              permissions: 'Server / Admin Permissions',
              creator: 'Creator',
            },
          },
          toast: {
            enabled: 'Admin API key enabled.',
            disabled: 'Admin API key disabled.',
          },
          modal: {
            createAdminApiKey: {
              title: 'Create Admin API Key',
              toast: {
                created: 'Admin API key created.',
              },
            },
            updateAdminApiKey: {
              title: 'Update Admin API Key',
              toast: {
                updated: 'Admin API key updated.',
              },
            },
            recreateAdminApiKey: {
              title: 'Recreate Admin API Key',
              content:
                'Recreating an admin API key will generate a new key and invalidate the old one. Are you sure you want to recreate the admin API key **{name}**?',
              toast: {
                recreated: 'Admin API key recreated.',
              },
            },
            deleteAdminApiKey: {
              title: 'Confirm Admin API Key Deletion',
              toast: {
                deleted: 'Admin API key deleted.',
              },
            },
            adminApiKeyToken: {
              titleCreated: 'Admin API Key Created',
              titleRecreated: 'Admin API Key Recreated',
              descriptionCreated:
                'The new admin API key has been created. Make sure to copy it now, as it will not be shown again.',
              descriptionRecreated:
                'The admin API key has been recreated. Make sure to copy the new key now, as it will not be shown again.',
            },
          },
        },
        backupConfigurations: {
          title: 'Backup Configurations',
          resourceName: 'Backup Configuration',
          table: {
            columns: {
              disk: 'Disk',
            },
          },
          tabs: {
            general: {
              page: {
                titleCreate: 'Create Backup Configuration',
                titleUpdate: 'Update Backup Configuration',
                alert: {
                  ddupBak:
                    'Ddup-Bak is Technology Preview software, it is technically not recommended for production use. If you acknowledge, sail ahead as you wish.',
                  btrfs:
                    'Btrfs requires additional setup on the node to work, please [see the documentation]({docsUrl}) for more details.',
                  zfs: 'ZFS requires additional setup on the node to work, please [see the documentation]({docsUrl}) for more details.',
                  pbs: 'The provided API token needs the following datastore ACLs: **DatastoreAudit** for usage and listing, **DatastoreBackup** for writing backups, and **DatastoreAdmin** (or equivalent prune/delete permissions) if backup deletion or pruning is enabled.',
                },
                form: {
                  backupDisk: 'Backup Disk',
                  maintenanceEnabledDescription:
                    'If enabled, any server using this backup configuration will not be able to create new backups, or manage existing ones.',
                  shared: 'Shared',
                  sharedDescription:
                    'If enabled, backups on this backup configuration will not be transferred between nodes, they will be assumed to be accessible by all nodes.',
                },
                modal: {
                  delete: {
                    title: 'Confirm Backup Configuration Deletion',
                    alert: {
                      detachWarning:
                        'Existing backups made with this configuration will be detached from it and can no longer be restored or downloaded. Prefer editing the configuration over deleting it.',
                    },
                  },
                  removeProvider: {
                    title: 'Confirm Provider Settings Removal',
                    content:
                      'This will remove the **{provider}** settings when saving. Any existing backups relying on these configuration options will stop working.',
                  },
                  test: {
                    title: 'Test Backup Configuration',
                    content:
                      'Checks the current form values from the selected node without saving them. For Btrfs and ZFS only the tooling and filesystem are checked, server volumes are verified once a backup runs.',
                    run: 'Run Test',
                    successful: 'The node can use this backup configuration, the test took {duration}.',
                    failed: 'The test failed after {duration}.',
                  },
                },
                s3: {
                  title: 'S3 Settings',
                  form: {
                    partSize: 'Part Size',
                    compressionType: 'Compression Type',
                    pathStyle: 'Using path-style URLs',
                  },
                },
                restic: {
                  title: 'Restic Settings',
                  form: {
                    repository: 'Repository',
                    retryLockSeconds: 'Retry Lock Seconds',
                    environmentVariables: 'Environment Variables',
                    environmentVariablesMissing:
                      'Enter these values again, stored values are not kept for a different repository: {keys}',
                    cronSchedule: 'Cron Schedule',
                    cronScheduleDescription: 'Format: second minute hour day month weekday.',
                    nodes: 'Nodes',
                    nodesPlaceholder: 'Select nodes',
                  },
                  pruneJobs: {
                    title: 'Prune Jobs',
                    description:
                      'Scheduled restic prune runs. Each job runs on the configured nodes following its cron schedule.',
                    button: {
                      add: 'Add Prune Job',
                    },
                  },
                },
                pbs: {
                  title: 'Proxmox Backup Server Settings',
                  form: {
                    url: 'Server URL',
                    datastore: 'Datastore',
                    namespace: 'Namespace',
                    tokenId: 'Token ID',
                    tokenSecret: 'Token Secret',
                    fingerprint: 'TLS Certificate Fingerprint',
                    fingerprintDescription:
                      'Pins the connection to this certificate. Leave empty to validate the certificate against the system trust store instead.',
                    backupIdPrefix: 'Backup ID Prefix',
                    encryptionKey: 'Encryption Key',
                    encryptionKeyDescription:
                      'Proxmox Backup Server key file (JSON). Backups are encrypted on the node before upload. Keep a copy somewhere safe, encrypted backups cannot be restored without it.',
                    encryptionPassword: 'Encryption Key Password',
                    encryptionPasswordDescription: 'Only needed if the key file is password protected.',
                  },
                },
                kopia: {
                  title: 'Kopia Settings',
                  form: {
                    url: 'Kopia Server URL',
                    fingerprint: 'TLS Certificate Fingerprint',
                    fingerprintDescription:
                      'Pins the connection to this certificate. Leave empty to validate the certificate against the system trust store instead.',
                    tags: 'Backup Tags',
                  },
                },
              },
            },
            stats: {
              title: 'Stats',
              page: {
                title: 'Backup Configuration Stats',
                card: {
                  title: 'Backup Statistics',
                },
                period: {
                  allTime: 'All Time',
                  today: 'Today',
                  week: 'This Week',
                  month: 'This Month',
                },
                periodLabel: {
                  allTime: 'all time',
                  today: 'today',
                  week: 'this week',
                  month: 'this month',
                },
                stat: {
                  total: 'Total backups {period}',
                  successful: 'Successful backups {period}',
                  failed: 'Failed backups {period}',
                  deleted: 'Deleted backups {period}',
                },
                metric: {
                  total: 'Total',
                  successful: 'Successful',
                  failed: 'Failed',
                  deleted: 'Deleted',
                  successfulSize: 'Successful size',
                  deletedSize: 'Deleted size',
                },
              },
            },
            backups: {
              title: 'Backups',
              page: {
                title: 'Backup Configuration Backups',
              },
            },
            locations: {
              title: 'Locations',
              page: {
                title: 'Backup Configuration Locations',
              },
            },
            nodes: {
              title: 'Nodes',
              page: {
                title: 'Backup Configuration Nodes',
              },
            },
            servers: {
              title: 'Servers',
              page: {
                title: 'Backup Configuration Servers',
              },
            },
            databaseAgentHosts: {
              title: 'Database Agent Hosts',
              page: {
                title: 'Backup Configuration Database Agent Hosts',
              },
            },
          },
        },
        systemBackupPolicies: {
          title: 'System Backup Policies',
          resourceName: 'System Backup Policy',
          table: {
            columns: {
              cron: 'Schedule',
              backups: 'Backups',
              lastRun: 'Last Run',
            },
          },
          form: {
            backupConfigurationPlaceholder: 'Inherit from Server',
            kind: 'Backup Kind',
            kindDescription:
              'Server backups archive the server files. Database backups dump the databases of a server database instance. This cannot be changed later.',
            kindLockedDescription: 'The backup kind is chosen when the policy is created and cannot be changed.',
            cron: 'Schedule',
            cronDescription: 'Cron expression (with seconds) that determines when backups are taken, in UTC.',
            parallelism: 'Parallelism',
            parallelismDescription: 'Maximum number of backups this policy runs at the same time on a single node.',
            enabledDescription: 'Disabled policies keep their backups but do not take new ones.',
          },
          tabs: {
            general: {
              page: {
                titleCreate: 'Create System Backup Policy',
                titleUpdate: 'Update System Backup Policy',
                button: {
                  runNow: 'Run Now',
                },
                toast: {
                  triggered: 'Run requested. Backups will be taken shortly.',
                },
                modal: {
                  trigger: {
                    title: 'Confirm Manual Run',
                    content:
                      'Are you sure you want to run **{name}** now? Every covered server without a backup from this run yet will be backed up.',
                  },
                  delete: {
                    title: 'Confirm System Backup Policy Deletion',
                    form: {
                      deleteBackups: 'Do you want to delete backups created by this policy?',
                    },
                    alert: {
                      deleteBackupsWarning:
                        'All backups created by this policy will be permanently deleted from their storage backends.',
                      releaseWarning:
                        'Backups created by this policy will become regular server backups. They will count towards each server backup limit and follow standard rotation.',
                    },
                  },
                },
              },
            },
            backups: {
              title: 'Backups',
              page: {
                title: 'System Backup Policy Backups',
              },
            },
            runs: {
              title: 'Runs',
              page: {
                title: 'System Backup Policy Runs',
                table: {
                  columns: {
                    started: 'Started',
                    trigger: 'Trigger',
                    progress: 'Progress',
                    completed: 'Completed',
                    reason: 'Reason',
                  },
                },
                badge: {
                  manual: 'Manual',
                  scheduled: 'Scheduled',
                },
                button: {
                  viewTargets: 'View Targets',
                  cancelRun: 'Cancel Run',
                },
                toast: {
                  cancelled: 'Run cancelled.',
                },
                progress: {
                  summary: '{done} of {total} done',
                },
                modal: {
                  targets: {
                    title: 'Run Targets',
                    allStatuses: 'All Statuses',
                  },
                  cancel: {
                    title: 'Confirm Run Cancellation',
                    content:
                      'Are you sure you want to cancel this run? Its `{pending}` pending targets will be skipped. Backups that have already started keep running until they finish.',
                  },
                },
              },
            },
            locations: {
              title: 'Locations',
              page: {
                title: 'System Backup Policy Locations',
                toast: {
                  added: 'Location added.',
                  removed: 'Location removed.',
                },
                modal: {
                  add: {
                    title: 'Add Location',
                  },
                  remove: {
                    title: 'Confirm Location Removal',
                  },
                },
              },
            },
            nodes: {
              title: 'Nodes',
              page: {
                title: 'System Backup Policy Nodes',
                toast: {
                  added: 'Node added.',
                  removed: 'Node removed.',
                },
                modal: {
                  add: {
                    title: 'Add Node',
                  },
                  remove: {
                    title: 'Confirm Node Removal',
                  },
                },
              },
            },
            databaseAgentHosts: {
              title: 'Database Agent Hosts',
              page: {
                title: 'System Backup Policy Database Agent Hosts',
                toast: {
                  added: 'Database agent host added.',
                  removed: 'Database agent host removed.',
                },
                modal: {
                  add: {
                    title: 'Add Database Agent Host',
                  },
                  remove: {
                    title: 'Confirm Database Agent Host Removal',
                  },
                },
              },
            },
            servers: {
              title: 'Servers',
              page: {
                title: 'System Backup Policy Servers',
                toast: {
                  added: 'Server added.',
                  removed: 'Server removed.',
                },
                modal: {
                  add: {
                    title: 'Add Server',
                  },
                  remove: {
                    title: 'Confirm Server Removal',
                  },
                },
              },
            },
          },
        },
        mounts: {
          title: 'Mounts',
          resourceName: 'Mount',
          tabs: {
            general: {
              page: {
                titleCreate: 'Create Mount',
                titleUpdate: 'Update Mount',
                alert:
                  'Mounts are a powerful and potentially dangerous feature. Improper use can lead to data loss or security vulnerabilities (including container escapes). Make sure you understand the implications of using mounts before creating or updating them.',
                form: {
                  userMountable: 'User Mountable',
                },
                modal: {
                  delete: {
                    title: 'Confirm Mount Deletion',
                  },
                },
              },
            },
            eggs: {
              title: 'Eggs',
              page: {
                title: 'Mount Eggs',
                toast: {
                  added: 'Mount Egg added.',
                  removed: 'Mount Egg deleted.',
                },
                modal: {
                  add: {
                    title: 'Add Mount Egg',
                  },
                  remove: {
                    title: 'Confirm Mount Egg Removal',
                  },
                },
              },
            },
            nodes: {
              title: 'Nodes',
              page: {
                title: 'Mount Nodes',
                toast: {
                  added: 'Mount Node added.',
                  removed: 'Mount Node deleted.',
                },
                modal: {
                  add: {
                    title: 'Add Mount Node',
                  },
                  remove: {
                    title: 'Confirm Mount Node Removal',
                  },
                },
              },
            },
            servers: {
              title: 'Servers',
              page: {
                title: 'Mount Servers',
              },
            },
          },
        },
        devices: {
          title: 'Devices',
          resourceName: 'Device',
          tabs: {
            general: {
              page: {
                titleCreate: 'Create Device',
                titleUpdate: 'Update Device',
                alert:
                  'Devices are a powerful and potentially dangerous feature. Improper use can lead to data loss or security vulnerabilities (including container escapes). Make sure you understand the implications of using devices before creating or updating them.',
                form: {
                  userAttachable: 'User Attachable',
                  permissions: 'Permissions',
                  permissionsDescription: 'Device access: r for read, w for write, and m for creating device nodes.',
                },
                modal: {
                  delete: {
                    title: 'Confirm Device Deletion',
                  },
                },
              },
            },
            eggs: {
              title: 'Eggs',
              page: {
                title: 'Device Eggs',
                toast: {
                  added: 'Device Egg added.',
                  removed: 'Device Egg deleted.',
                },
                modal: {
                  add: {
                    title: 'Add Device Egg',
                  },
                  remove: {
                    title: 'Confirm Device Egg Removal',
                  },
                },
                tooltip: {
                  noReadPermission: 'You need permission to view eggs to add one.',
                },
              },
            },
            nodes: {
              title: 'Nodes',
              page: {
                title: 'Device Nodes',
                toast: {
                  added: 'Device Node added.',
                  removed: 'Device Node deleted.',
                },
                modal: {
                  add: {
                    title: 'Add Device Node',
                  },
                  remove: {
                    title: 'Confirm Device Node Removal',
                  },
                },
                tooltip: {
                  noReadPermission: 'You need permission to view nodes to add one.',
                },
              },
            },
            servers: {
              title: 'Servers',
              page: {
                title: 'Device Servers',
              },
            },
          },
        },
        roles: {
          title: 'Roles',
          resourceName: 'Role',
          table: {
            columns: {
              serverPermissions: 'Server Permissions',
              adminPermissions: 'Admin Permissions',
            },
          },
          tabs: {
            general: {
              page: {
                titleCreate: 'Create Role',
                titleUpdate: 'Update Role',
                alert: {
                  impersonate:
                    'This role has the `users.impersonate` permission, which allows users with this role to impersonate any other user, including administrators. Be cautious when assigning this permission to roles with less trusted users.',
                },
                form: {
                  requireTwoFactor: 'Require Two Factor',
                  requireTwoFactorDescription: 'Require users with this role to use two factor authentication.',
                  requireTwoFactorLocked:
                    'None of the accepted two-factor methods are available, so users with this role could never satisfy it. Fix the accepted methods in the application settings first.',
                  serverPermissions: 'Server Permissions',
                  adminPermissions: 'Admin Permissions',
                },
                modal: {
                  delete: {
                    title: 'Confirm Role Deletion',
                  },
                },
              },
            },
            users: {
              title: 'Users',
              page: {
                title: 'Role Users',
              },
            },
          },
        },
        teams: {
          title: 'Teams',
          resourceName: 'Team',
          lookup: {
            button: 'Look Up',
            mode: {
              server: 'Server',
            },
            result: {
              title: 'Team Found',
              name: 'Name',
              owner: 'Owner',
              viewTeam: 'View Team',
            },
            notFound: 'This server is not part of a team.',
          },
          tabs: {
            general: {
              page: {
                titleCreate: 'Create Team',
                titleUpdate: 'Update Team',
                form: {
                  owner: 'Owner',
                },
                modal: {
                  delete: {
                    title: 'Confirm Team Deletion',
                    alert: {
                      forceWarning:
                        'Force deletion removes the team together with its members and presets. Every member loses access to its servers immediately.',
                    },
                  },
                },
              },
            },
            presets: {
              title: 'Presets',
              page: {
                title: 'Team Presets',
              },
            },
            members: {
              title: 'Members',
              page: {
                title: 'Team Members',
                toast: {
                  created: 'Team member added.',
                },
                form: {
                  user: 'User',
                },
                modal: {
                  create: {
                    title: 'Add Team Member',
                  },
                },
              },
            },
            servers: {
              title: 'Servers',
              page: {
                title: 'Team Servers',
                toast: {
                  attached: 'Server added to team.',
                },
                modal: {
                  attach: {
                    title: 'Add Team Server',
                    form: {
                      serverDescription:
                        'Every member of the team gets access to this server through their preset. A server that is part of another team is moved out of it.',
                    },
                  },
                },
              },
            },
            activity: {
              title: 'Activity',
              page: {
                title: 'Team Activity',
              },
            },
          },
        },
        activity: {
          title: 'Activity',
          button: {
            clearAdminApiKeyFilter: 'Clear Admin API Key Filter',
          },
        },
      },
      server: {
        viewAdmin: {
          title: 'View in Admin Area',
        },
        selector: {
          title: 'Select a Server',
          description: 'Choose which server you want to navigate to.',
          descriptionWithPage: 'Select a server to go to **{page}**.',
        },
        console: {
          title: 'Console',
          input: {
            placeholder: 'Type a command...',
            placeholderOffline: 'Start the server to send commands.',
            placeholderDisconnected: 'Waiting for the console connection...',
            ariaLabel: 'Console command input.',
            prefixPlaceholder: 'Prefix, e.g. "say "',
          },
          toast: {
            installCancelled: 'Server install cancelled.',
            transferCancelled: 'Server transfer cancelled.',
            restoreCancelled: 'Backup restore cancelled.',
          },
          modal: {
            abortBackupRestore: {
              title: 'Cancel Backup Restore',
              content:
                'Cancelling stops the restore where it is, leaving the server files **partially restored**. The server stays locked until you acknowledge the failed restore.',
            },
            sshDetails: {
              title: 'SSH Details',
              form: {
                command: 'SSH Command',
              },
              launch: 'Launch',
            },
          },
          notification: {
            suspended:
              'Your Server is currently suspended. No actions can be performed until the suspension is lifted.',
            suspendedAdmin:
              'This server is currently suspended. Since you are an administrator, you can still access the server, but actions are limited.',
            nodeMaintenance: 'Your Server is on a node that is currently under maintenance.',
            transferring: 'Your Server is currently being transferred to another node.',
            restoringBackup: 'Your Server is currently restoring from a backup. Please wait...',
            installing: 'Your Server is currently being installed. Please wait...',
            pendingRestart:
              'Your Server has pending changes that require a restart. Please restart your server to apply these changes.',
          },
          message: {
            serverMarkedAs: 'Server marked as {state}...',
            installFailed: 'Installation has failed.',
            installCompleted: 'Installation has completed successfully.',
            transferFailed: 'Transfer has failed.',
            transferCompleted: 'Transfer has completed successfully. Reconnecting to server...',
            pullingImage: "Your Server is currently pulling it's docker image. Please wait...",
            pulling: 'Pulling',
            extracting: 'Extracting',
          },
          tooltip: {
            search: 'Search',
            sshDetails: 'SSH Details',
            commandHistory: 'Command History',
            decreaseFontSize: 'Decrease Font Size',
            increaseFontSize: 'Increase Font Size',
            copySelection: 'Copy Selection',
            popout: 'Open in Separate Window',
            commandPrefix: 'Command Prefix',
            crashHistory: 'Crash History',
            recentCrash: 'Crashed in the Last 24 Hours',
          },
          quickAction: {
            search: 'Search Console',
            scrollToBottom: 'Scroll to Bottom',
            popout: 'Pop Out Console',
          },
          popout: {
            windowTitle: 'Console',
          },
          drawer: {
            commandHistory: {
              title: 'Command History',
              detailTitle: 'Command Details',
              noCommands: 'No commands found.',
              copyButton: 'Copy Command',
              sendButton: 'Send Command',
              commandSent: 'Command sent successfully.',
            },
          },
          feature: {
            eula: {
              title: 'Minecraft EULA Agreement',
              content:
                'The Minecraft server requires you to accept the [Minecraft End User License Agreement](https://minecraft.net/eula) before it can start.',
              contentDetails:
                'By clicking "Accept EULA", you agree to the terms of the Minecraft EULA and the **eula.txt** file will be updated to **eula=true**.',
              toast: {
                accepted: 'EULA accepted successfully.',
              },
              button: {
                accept: 'Accept EULA',
              },
            },
            javaVersion: {
              title: 'Unsupported Java Version',
              content: 'This server is currently running an unsupported version of Java and cannot be started.',
              contentDetails:
                'Please select a supported Docker image from the list below to continue starting the server.',
              contentCustomImage:
                'The Docker image for this server was set by an administrator and cannot be changed here. Contact an administrator to switch to a supported Java version.',
              toast: {
                updated: 'Docker image updated successfully.',
              },
              button: {
                update: 'Update Docker Image',
              },
            },
          },
          details: {
            address: 'Address',
            port: 'Port',
            networkDetails: '{total} total · {packets} pps',
            diskDetails: '{total} total · {ops} IOPS',
            normalizeCpuLoad: 'Normalize CPU Load (shifted to max 100%)',
            offline: 'Start the server to see live usage.',
          },
          power: {
            modal: {
              forceStop: {
                title: 'Forcibly Stop Process',
                content: 'Forcibly stopping a server can lead to data corruption.',
              },
            },
          },
          history: {
            title: 'Resource History',
            loading: 'Loading...',
            noData: 'No data recorded in this range',
            timeframeStart: 'Start',
            timeframeEnd: 'End',
            timeframeTo: 'to',
            uptime: '{percent} running',
            range: {
              hours: '{hours}h',
              days: '{days}d',
              years: '{years}y',
              custom: 'Custom',
            },
            tooltip: {
              earlier: 'Earlier',
              later: 'Later',
              latest: 'Jump to Now',
            },
            block: {
              states: 'Server State',
            },
            series: {
              average: 'Average',
              peak: 'Peak',
              limit: 'Limit',
            },
            summary: {
              running: 'Running',
              latest: 'Latest',
              total: 'Total',
              networkTraffic: 'Network Traffic',
              received: 'Received',
              sent: 'Sent',
              read: 'Read',
              written: 'Written',
            },
            unavailable: {
              title: 'Resource History Unavailable',
              description:
                "The node this server runs on doesn't record resource history, either because it is turned off or because the node needs an update.",
            },
          },
          crashes: {
            title: 'Crash History',
            button: {
              backToConsole: 'Back to Console',
            },
            sidebar: {
              title: 'Crashes',
            },
            exitCode: 'Exit Code {exitCode}',
            exitCodeSignal: 'Exit Code {exitCode} ({signal})',
            badge: {
              oomKilled: 'Out of Memory',
              truncated: 'Truncated',
            },
            tooltip: {
              truncated: 'Older output was cut off to stay within the size limit.',
            },
            empty: {
              title: 'No Crashes',
              description: 'When the server crashes, its exit code and last console output are kept here.',
            },
            missing: {
              title: 'Crash Not Found',
              description: 'This crash record has expired or was deleted.',
            },
            unavailable: {
              title: 'Crash History Unavailable',
              description:
                "The node this server runs on doesn't keep crash history, either because it is turned off or because the node needs an update.",
            },
            toast: {
              deleted: 'Crash deleted.',
            },
          },
          socketConnected: 'Connected ({ping}ms ping)',
          socketDisconnected: 'Disconnected',
        },
        files: {
          empty: {
            title: 'Empty Directory',
            description: 'There is nothing in this directory yet. Upload files or create new ones to fill it.',
            descriptionReadOnly: 'There is nothing in this directory yet.',
          },
          missing: {
            title: 'Directory Not Found',
            description: '`{directory}` does not exist. It may have been moved, renamed or deleted.',
          },
          backupUnavailable: {
            title: 'Backup Cannot Be Accessed',
            description:
              "The files in this backup can't be opened. Its archive may be missing or damaged, or the storage it lives on can't be reached right now.",
          },
          trashEntryUnavailable: {
            title: 'Trash Item Cannot Be Accessed',
            description:
              'This item is no longer in the trash. It may have been restored, deleted permanently or expired.',
          },
          title: 'Files',
          editorNotFound: {
            title: 'Not Found',
            content: 'Editor not found.',
          },
          fileNotSpecified: {
            title: 'Not Found',
            content: 'This link does not point to a valid file.',
          },
          sqlite: {
            serverRunning:
              'The server is not offline and may hold this database open. Changes can fail with "database is locked" or be overwritten by the server. Stop it before writing.',
          },
          view: {
            list: 'List',
            tree: 'Tree',
          },
          markdown: {
            edit: 'Edit',
            split: 'Split',
            preview: 'Preview',
            image: 'Image',
            loadImages: 'Load remote images',
          },
          searchPreview: {
            expand: 'Expand content preview for {file}',
            collapse: 'Collapse content preview for {file}',
            lines: 'Lines {start}-{end}',
            loading: 'Loading preview...',
            empty: 'Empty file',
            unavailable: 'Preview unavailable',
            noContext: 'Match found, preview unavailable',
            moreMatches: 'More matches not shown',
            restricted: 'Content permission required',
          },
          tree: {
            empty: 'This folder is empty',
            loadMore: 'Load more',
            retry: 'Retry',
            reload: 'Reload files',
            show: 'Show file tree',
            hide: 'Hide file tree',
            searchPlaceholder: 'Search files...',
            noSearchResults: 'No matching files',
            upload: 'Upload',
            selectItem: 'Select {name}',
            deselectItem: 'Deselect {name}',
            selectFileToOpen: 'Select a file from the tree to open it.',
            noEditorAvailable: 'No editor is available for this file type.',
            editorTabsLabel: 'Open files',
            closeEditorTab: 'Close {name}',
            revealNotFound: 'Could not find {path} in the file tree.',
            unsavedTab: '{name} has unsaved changes',
            resizeEditorPanes: 'Resize editor panes',
            resizeFileTree: 'Resize file tree',
            selectPane: 'Select editor pane',
            editorPane: 'Editor pane {number}',
            button: {
              uploadFromComputer: 'Upload from computer',
              uploadFromUrl: 'Upload from URL',
              closeOtherTabs: 'Close Others',
              closeTabsToRight: 'Close to the Right',
              closeSavedTabs: 'Close Saved',
              closeAllTabs: 'Close All',
              revealInTree: 'Reveal in Tree',
            },
          },
          titleEditorViewing: 'Viewing {file}',
          titleEditorPlaying: 'Playing {file}',
          titleEditorEditing: 'Editing {file}',
          titleEditorNew: 'New File',
          titleDiffRevisionVsCurrent: '{file} - Revision #{revision} vs Current',
          titleDiffRevisionVsRevision: '{file} - Revision #{previousRevision} vs #{revision}',
          table: {
            columns: {
              modified: 'Modified',
            },
          },
          diskUsage: {
            details: '{used} of {total} used ({percentage}%)',
            section: {
              files: 'Files',
              trash: 'Trash',
            },
          },
          button: {
            new: 'New',
            connect: 'Connect',
            connectSftp: 'via SFTP',
            connectVscode: 'via VS Code',
            open: 'Open',
            openInNewTab: 'Open in New Tab',
            openInPopup: 'Open in Popup',
            openInVirtualWindow: 'Open in Virtual Window',
            rename: 'Rename',
            copy: 'Copy',
            fingerprint: 'Fingerprint',
            permissions: 'Permissions',
            extract: 'Extract',
            applyPatch: 'Apply Patch',
            archive: 'Archive',
            more: 'More',
            moveToTrash: 'Move to Trash',
            deletePermanently: 'Delete Permanently',
            trash: 'Trash',
            emptyTrash: 'Empty Trash',
            backToFiles: 'Back to Files',
            backToTrash: 'Back to Trash',
            backToBackups: 'Back to Backups',
            parentDirectory: 'Parent Directory',
            goToRoot: 'Go to Root',
            restoreTo: 'Restore to...',
            remoteCopy: 'Remote Copy',
            search: 'Search',
            exitBackup: 'Exit Backup',
            fileFromEditor: 'File from Editor',
            directory: 'Directory',
            symlink: 'Symlink',
            fileFromPull: 'File from Pull',
            fileFromUpload: 'File from Upload',
            directoryFromUpload: 'Directory from Upload',
            viewDiff: 'View Diff',
            openInEditor: 'Open in Editor',
            editorActions: 'Editor Actions',
            loadDisk: 'Load Disk Version',
            keepEditor: 'Keep Editor Version',
          },
          quickAction: {
            newFile: 'New File',
            keepFileOpen: 'Keep File Open',
            copyFilePath: 'Copy Active File Path',
            searchTree: 'Search Tree',
            refreshTree: 'Refresh Tree',
            switchToList: 'Switch to List View',
            switchToTree: 'Switch to Tree View',
            newDirectory: 'New Directory',
            pullFile: 'Pull File from URL',
            uploadFiles: 'Upload Files',
            uploadDirectory: 'Upload Directory',
            search: 'Search Files',
            largestDirectories: 'Analyze Directory Sizes',
            incompleteUploads: 'Review Incomplete Uploads',
            parentDirectory: 'Go to Parent Directory',
            copyPath: 'Copy Current Path',
            exitBackup: 'Exit Backup Browsing',
            connectSftp: 'Connect via SFTP',
            connectVscode: 'Open in VS Code',
            cancelPaste: 'Cancel Pending Copy or Move',
            downloadSelection: 'Download Selection',
            copySelection: 'Copy Selection',
            moveSelection: 'Move Selection',
            remoteCopySelection: 'Copy Selection to another Server',
            archiveSelection: 'Archive Selection',
            extractSelection: 'Extract Archive',
            renameSelection: 'Rename Selection',
            permissionsSelection: 'Change Permissions',
            fingerprintSelection: 'Show File Fingerprint',
            deleteSelection: 'Delete Selection',
            trashSelection: 'Move Selection to Trash',
            openTrash: 'Open Trash',
            saveFile: 'Save File',
            createFile: 'Create File',
          },
          actionBar: {
            copyHere: 'Copy {files} here',
            moveHere: 'Move {files} here',
          },
          breadcrumb: {
            home: 'home',
            container: 'container',
            trash: 'trash',
          },
          searchBanner: {
            resultsTitle: 'Search Results ({files} found)',
            emptyTitle: 'No Files Matched',
            root: 'Root:',
            query: 'Query:',
            included: 'Included:',
            excluded: 'Excluded:',
            content: 'Content:',
            caseSensitive: 'Case sensitive',
            maxSearchSize: 'Files above {size} are skipped',
            oversizedIncluded: 'Files above {size} are listed without being searched',
            size: 'Size:',
            edit: 'Edit Search',
          },
          upload: {
            by: 'by {user}',
            banner: {
              title: 'Incomplete Uploads',
              content: 'Some uploads to this server never finished and their partial files are still on disk.',
              review: 'Review Uploads',
            },
          },
          operations: {
            compressing: 'Compressing {files} from {path}',
            decompressing: 'Decompressing {path}',
            pulling: 'Pulling {destination}',
            copying: 'Copying {path} to {destination}',
            copyingMany: 'Copying {files}',
            receivingRemote: 'Receiving {files} from remote server',
            receivingRemoteFrom: 'Receiving {files} from {server}',
            sendingRemote: 'Sending {files} to remote server',
            sendingRemoteTo: 'Sending {files} to {server}',
            exportingBackup: 'Exporting backup to {destination}',
            cancelAllOperations: 'Cancel All Operations',
          },
          dropzone: {
            title: 'Drop files or folders here to upload',
            readOnly: 'This directory is read-only',
            noPermission: 'You do not have permission to upload files',
            blockedSubtitle: 'Dropped files will not be uploaded',
          },
          settings: {
            clickOnce: 'Click once to open file or folder',
            preferPhysicalSize: 'Show physical size instead of logical size',
            editorMinimap: 'Show File Minimap',
            editorLineOverflow: 'Wrap Line Overflow',
            editorFontSize: 'Editor Font Size',
            editorEngine: 'Editor Engine',
            editorPreviewTabs: 'Preview files in tree tabs',
            editorPreviewTabsDescription: 'Edit or double-click a tab to keep it open.',
            alwaysOverwrite: 'Always overwrite existing files',
            alwaysOverwriteDescription: 'Skip the conflict prompt when uploading, copying or pasting.',
            vscodeUriScheme: 'VS Code URI Scheme',
            imageViewerSmoothing: 'Smoothen Image (Anti-Aliasing)',
          },
          alert: {
            collabConflictChanged: 'This file has been changed on disk outside of the editor (e.g. via SFTP).',
            collabConflictDeleted: 'This file has been deleted on disk outside of the editor.',
          },
          toast: {
            operationCancelled: 'Operation cancelled',
            allOperationsCancelled: 'All operations have been cancelled.',
            copyingStarted: '{files} started copying.',
            filesCouldNotBeMoved: 'Files could not be moved.',
            filesMoved: '{files} moved.',
            moveUndone: 'Move of {files} undone.',
            moveCouldNotBeUndone: 'Move could not be undone.',
            filesDeleted: 'Files have been deleted.',
            filesTrashed: '{files} moved to the trash.',
            filesTrashedPartiallyDeleted: '{files} moved to the trash, {deleted} deleted permanently.',
            trashUndone: '{files} restored from the trash.',
            trashCouldNotBeUndone: 'Files could not be restored from the trash.',
            archiveCreationStarted: 'Archive creation has begun.',
            decompressionStarted: 'Archive extraction has started.',
            filesPatched: '{files} patched.',
            fileCopyingStarted: 'File copying has started.',
            duplicating: 'Duplicating file...',
            fileCopyingStartedMany: 'File copying to {servers} has started.',
            fileCopyingStartedPartial: 'File copying to {successfulServers} has started. {failedServers} failed:',
            fileInfoRetrieved: 'File information retrieved successfully.',
            filePullingStarted: 'File pulling has started.',
            fileRenamed: 'File has been renamed.',
            fileCouldNotBeRenamed: 'File could not be renamed.',
            closeDestinationBeforeRename: 'Close the editor tab for the destination file before renaming.',
            closeDestinationBeforeCreate: 'Close the editor tab for the destination file before creating this file.',
            closeTabsBeforeBulkRename: 'Close affected editor tabs before renaming overlapping paths.',
            filesRenamed: '{files} renamed.',
            renameUndone: 'Rename undone.',
            renameCouldNotBeUndone: 'Rename could not be undone.',
            permissionsUpdated: 'Permissions have been updated.',
            permissionsUpdatedMany: 'Permissions have been updated for {files}.',
            permissionsCouldNotBeUpdated: 'Permissions could not be updated.',
            permissionsRestored: 'Permissions restored.',
            permissionsCouldNotBeRestored: 'Permissions could not be restored.',
            fileSaved: 'File has been saved.',
            collabSaveTimeout: 'The file could not be saved, the daemon did not respond in time.',
            collabSaveLost:
              'The file could not be saved because the editing session was rebuilt. Your version was kept as a draft.',
            fileTooLargeToOpen:
              'This file is larger than the {limit} file manager limit. Download it to view it locally.',
          },
          tooltip: {
            settings: 'Settings',
            advancedSearch: 'Advanced search',
            fileHistory: 'File History',
            revertToDisk: 'Discard changes and load the file from disk',
            collabEditing: '{user} is editing this file',
            largestDirectories: 'Analyze directory sizes',
            dragToMove: 'Drag to move',
            virtual: 'This item is virtual and does not exist on disk',
            back: 'Back {seconds} seconds',
            forward: 'Forward {seconds} seconds',
            play: 'Play',
            pause: 'Pause',
            mute: 'Mute',
            unmute: 'Unmute',
            playbackRate: 'Playback speed',
          },
          drawer: {
            revisions: {
              title: 'File History',
              noRevisions: 'No revisions found for this file.',
              restored: 'Revision restored into editor.',
              badge: {
                fullSnapshot: 'Full Snapshot',
              },
              tooltip: {
                restore: 'Restore this revision into the editor',
                viewDiff: 'View diff against current file',
                compareToPrevious: 'Compare to previous revision',
              },
            },
          },
          trash: {
            title: 'Trash',
            subtitle: 'Deleted files are kept for {retention} before they are removed permanently.',
            subtitleDisabled:
              'The trash is disabled for this server. Existing entries stay until they are restored or deleted.',
            button: {
              trashSettings: 'Trash Settings',
            },
            table: {
              columns: {
                originalLocation: 'Original Location',
                deletedAt: 'Deleted',
              },
            },
            empty: {
              title: 'The trash is empty',
              description: 'Files you delete are moved here and can be restored until they expire.',
            },
            modal: {
              deleteEntries: {
                title: 'Delete Permanently',
                content: 'Are you sure you want to permanently delete {entries} from the trash? This cannot be undone.',
              },
              deleteEntry: {
                title: 'Delete Permanently',
                content:
                  'Are you sure you want to permanently delete **{name}** from the trash? This cannot be undone.',
              },
              emptyTrash: {
                title: 'Empty Trash',
                content: 'Are you sure you want to permanently delete everything in the trash? This cannot be undone.',
              },
              restoreTo: {
                title: 'Restore to Directory',
                destination: 'Destination Directory',
                restoredAs: 'This file will be restored as {path}',
              },
              restoreConflict: {
                title: 'Resolve Restore Conflicts',
                description: 'Something already exists where the following {files} would be restored.',
                confirm: 'Restore {files}',
              },
            },
            toast: {
              restored: '{entries} restored.',
              nothingRestored: 'Nothing could be restored.',
              restoreUndone: '{files} moved back to the trash.',
              restoreCouldNotBeUndone: 'Restore could not be undone.',
              deleted: '{entries} permanently deleted.',
              emptied: 'The trash has been emptied.',
            },
          },
          modal: {
            cancelAllOperations: {
              content: 'Are you sure you want to cancel all running file operations? Their progress will be lost.',
            },
            unsavedChanges: {
              title: 'Unsaved Changes',
              content:
                'You have unsaved changes in the file editor. Are you sure you want to leave this page? If you leave, your changes will be lost.',
            },
            collabConflictDiff: {
              title: 'File Changed on Disk',
            },
            restoreRevision: {
              title: 'Restore Revision',
              content:
                'This will open the older revision in the editor. The unsaved changes you made to the current version will be discarded.',
            },
            revertToDisk: {
              title: 'Load Disk Version',
              content:
                'This will replace the editor contents with the file currently on disk. Unsaved changes will be lost.',
              contentMultiple:
                'This will replace the editor contents for all {participants} people in this session with the file currently on disk. Unsaved changes will be lost.',
            },
            draftRestore: {
              title: 'Restore Draft',
              content: 'A draft of this file was found in your browser. Would you like to restore it?',
              contentHashMismatch:
                'The file has been modified on the server since this draft was saved. Restoring the draft may overwrite those changes.',
            },
            extractFile: {
              title: 'Extract Archive',
              extractedTo: 'The contents of {file} will be extracted into {path}',
            },
            patchFile: {
              title: 'Apply Patch',
              form: {
                format: 'Format',
                directory: 'Directory',
                strip: 'Strip Path Components',
                stripDescription: 'Leading path components removed from paths in the patch, like patch -p.',
                file: 'File to Patch',
                fileDescription: 'Relative to the directory the patch is applied in.',
              },
              appliedIn: '{file} will be applied to {path}',
            },
            createArchive: {
              title: 'Create Archive',
              form: {
                format: 'Format',
              },
              createdAs: 'This archive will be created as {path}',
            },
            createDirectory: {
              title: 'Create Directory',
              createdAs: 'This directory will be created as {path}',
            },
            createSymlink: {
              title: 'Create Symlink',
              targetDescription:
                'Relative to the directory the symlink is created in, or to the server root when starting with /.',
              createdAs: 'This symlink will be created as {path}',
              pointsTo: 'It will point to {path}',
            },
            copyFile: {
              title: 'Copy File',
              createdAs: 'This file will be created as {path}',
              conflict: 'A file with that name already exists at the destination.',
            },
            copyConflict: {
              title: 'Resolve Copy Conflicts',
              description: 'The following {files} already exist at the destination.',
              source: 'Source',
              destination: 'Destination',
              skip: 'Skip',
              overwrite: 'Overwrite',
              rename: 'Rename',
              skipAll: 'Skip all',
              overwriteAll: 'Overwrite all',
              confirm: 'Copy {files}',
            },
            copyRemote: {
              title: 'Remote Copy Files',
              servers: 'Destination Servers',
              addFromGroup: 'Add servers from a group',
              browsingOn: 'Browsing {server}, the chosen path is used on every destination server.',
              noCreatePermission: 'You do not have permission to create files on {servers}.',
              unavailableServers:
                '{servers} cannot receive files right now because they are suspended, installing, restoring a backup or being transferred. Remove them to continue.',
              createdAs: 'These files will be created on {servers} under {path}',
            },
            fileFingerprints: {
              title: 'File Fingerprint',
              form: {
                algorithm: 'Algorithm',
                fingerprint: 'Fingerprint',
              },
              button: {
                calculate: 'Calculate Fingerprint',
              },
            },
            deleteFile: {
              title: 'Delete File',
              singleFileWarning: 'You will not be able to recover the contents of **{file}** once deleted.',
              multipleFilesWarning: 'You will not be able to recover the contents of the following files once deleted.',
              trashTitle: 'Move to Trash',
              singleFileTrash: '**{file}** will be moved to the trash and can be restored for {retention}.',
              multipleFilesTrash: 'The following files will be moved to the trash and can be restored for {retention}.',
              permanent: 'Delete permanently instead of moving to the trash',
            },
            createFile: {
              title: 'Create File',
              overwriteWarning: '{file} already exists. Submit again to overwrite it.',
              overwrite: 'Overwrite',
            },
            details: {
              title: 'File Details',
              path: 'Path',
              mode: 'Mode',
              logicalSize: 'Logical Size',
              physicalSize: 'Physical Size',
              mimeType: 'MIME Type',
              lastModifiedAt: 'Last Modified At',
              createdAt: 'Created At',
            },
            filePermissions: {
              title: 'File Permissions',
              form: {
                recursive: 'Apply changes recursively to all files and subdirectories within this directory',
              },
              symbolic: 'Symbolic:',
              octal: 'Octal:',
              owner: 'Owner',
              group: 'Group',
              other: 'Other',
              breakdown: 'Permission Breakdown',
              readPermission: 'Read permission (4)',
              writePermission: 'Write permission (2)',
              executePermission: 'Execute permission (1)',
            },
            renameFile: {
              title: 'Rename File',
            },
            massRename: {
              title: 'Rename Files',
              find: 'Find',
              findPlaceholder: 'Text to find',
              replacePlaceholder: 'Replacement text',
              scope: 'Apply to',
              scopeName: 'Name',
              scopeExtension: 'Extension',
              scopeFull: 'Full name',
              section: {
                matchOptions: 'Match options',
                affixes: 'Prefix & suffix',
                caseConversion: 'Case conversion',
                numbering: 'Numbering',
              },
              affix: {
                prefix: 'Prefix',
                suffix: 'Suffix',
                help: 'Both may include {token} for the number; a suffix appends a count to every name.',
              },
              option: {
                regex: 'Use regular expression',
                regexDescription: 'Treat the find text as a regex; reference groups with $1, $2 in the replacement.',
                caseSensitive: 'Case sensitive',
                allOccurrences: 'Replace all occurrences',
              },
              case: {
                label: 'Convert case',
                none: 'No change',
                lower: 'lowercase',
                upper: 'UPPERCASE',
                title: 'Title Case',
                capitalize: 'Capitalize',
              },
              numbering: {
                enable: 'Enable numbering',
                help: 'Insert {token} in the find, replace, prefix, or suffix text where the number should appear.',
                start: 'Start at',
                step: 'Step',
                padding: 'Minimum digits',
              },
              preview: {
                title: 'Preview',
                original: 'Original',
                unchanged: 'Unchanged',
                conflict: 'Name already in use',
                duplicate: 'Duplicate target',
                invalid: 'Invalid name',
                invalidRegex: 'Invalid regular expression',
                empty: 'No files selected.',
              },
              summary: '{changed} of {total} will be renamed',
              conflictWarning: 'Resolve the highlighted name conflicts before renaming.',
            },
            largestDirectories: {
              title: 'Largest Directories',
              empty: 'No directories found.',
              files: 'Files in this folder',
              smallerFolders: '{items} (smaller)',
              inaccessible: 'Inaccessible',
              openFolder: 'Open folder',
              noSubdirectories: 'This folder uses {size} and has no large subdirectories of its own.',
            },
            searchFiles: {
              title: 'Search Files',
              placeholder: 'Search for files...',
              advancedFilters: 'Advanced Filters',
              pathPatterns: 'Path Patterns',
              include: 'Include',
              includePlaceholder: 'e.g., *.js, src/**',
              exclude: 'Exclude',
              excludePlaceholder: 'e.g., node_modules/**',
              fileContent: 'File Content',
              searchText: 'Search text',
              contentPlaceholder: 'Text to find in files',
              maxFileSize: 'Max file size',
              includeOversized: 'Include oversized files',
              includeOversizedDescription: 'Includes files that match other filters but are too large to search.',
              fileSize: 'File Size',
              minimum: 'Minimum',
              maximum: 'Maximum',
            },
            pullFile: {
              title: 'Pull File',
              form: {
                fileUrl: 'File URL',
                query: 'Query',
              },
              createdAs: 'This file will be created as {path}',
              pull: 'Pull',
              insufficientDisk:
                'This file is {size}, but only {free} of disk space is free. The pull may fail part way.',
            },
            sftpDetails: {
              title: 'SFTP Details',
              launch: 'Launch',
            },
            incompleteUploads: {
              title: 'Incomplete Uploads',
              content:
                'The following {files} never finished uploading. A partial upload stays on disk but is not usable until it completes.',
              hint: 'Resume it from the uploads panel if you started it, or delete the partial file if you no longer need it.',
              empty: 'Every upload to this server has finished.',
            },
          },
        },
        databases: {
          title: 'Databases',
          empty: {
            title: 'No Databases',
            description:
              'This server has no database to store data in. Create one to get an address, a user and a password to connect with.',
            descriptionReadOnly: 'This server has no database to store data in.',
            descriptionUnavailable:
              'This server has no database to store data in. No database host has been made available to it, so none can be created yet.',
          },
          tooltip: {
            locked: 'This database is locked. Unlock it first.',
          },
          table: {
            columns: {
              locked: 'Locked?',
            },
          },
          button: {
            rotatePassword: 'Rotate Password',
            createFirstDatabase: 'Create Database',
            lock: 'Lock',
            unlock: 'Unlock',
          },
          toast: {
            locked: 'Database locked.',
            unlocked: 'Database unlocked.',
          },
          form: {
            databaseName: 'Database Name',
          },
          explorer: {
            button: {
              open: 'Explore Data',
              run: 'Run',
              previous: 'Previous',
              next: 'Next',
              hideTables: 'Hide Tables',
              showTables: 'Show Tables',
              save: 'Save {changes}',
              newRow: 'New Row',
              deleteRows: 'Delete {rows}',
              newTable: 'New Table',
              addColumn: 'Add Column',
              rename: 'Rename',
              renameTable: 'Rename Table',
              deleteTable: 'Delete Table',
            },
            form: {
              tableName: 'Table Name',
              columnsList: 'Columns',
              columnName: 'Column Name',
              nullable: 'Nullable',
              primaryKey: 'Primary Key',
              autoIncrement: 'Auto Increment',
            },
            unsupported: {
              title: 'Not Supported',
              content: 'MongoDB databases cannot be explored from the panel.',
              instanceContent: 'MongoDB, Redis and ClickHouse database instances cannot be explored from the panel.',
            },
            notFound: 'This database does not exist on the instance.',
            tabs: {
              rows: 'Rows',
              structure: 'Structure',
              query: 'Query',
            },
            modal: {
              deleteRows: {
                title: 'Confirm Row Deletion',
                content: 'Are you sure you want to delete {rows} from **{table}**? This cannot be undone.',
              },
              createTable: {
                title: 'Create Table',
                toast: {
                  created: 'Table {table} has been created.',
                },
              },
              createColumn: {
                title: 'Add Column',
                form: {
                  nullableHint: 'Adding a non-nullable column to a table that already has rows will fail.',
                },
                toast: {
                  created: 'Column {column} has been added.',
                },
              },
              renameTable: {
                title: 'Rename Table',
                toast: {
                  renamed: 'Table {table} has been renamed.',
                },
              },
              deleteTable: {
                title: 'Confirm Table Deletion',
                content:
                  'Are you sure you want to delete **{table}**? This permanently destroys all of its rows and cannot be undone.',
                toast: {
                  deleted: 'Table {table} has been deleted.',
                },
              },
              renameColumn: {
                title: 'Rename Column',
                toast: {
                  renamed: 'Column {column} has been renamed.',
                },
              },
              deleteColumn: {
                title: 'Confirm Column Deletion',
                content:
                  'Are you sure you want to delete **{column}** from **{table}**? Its data is permanently destroyed and cannot be recovered.',
                toast: {
                  deleted: 'Column {column} has been deleted.',
                },
              },
            },
            schema: {
              title: 'Tables',
              empty: 'This database has no tables yet.',
              noMatches: 'No tables match your search.',
              noMatchesTruncated:
                'No tables match your search. Only the first {tables} tables were loaded, so the rest cannot be searched.',
              truncated: 'This database has too many tables to load. Only the first {tables} are shown.',
              tableBeyondLimit: 'This table is outside the first {tables} tables, which is all this database can load.',
              rowEstimate: '~{rows}',
              badge: {
                view: 'View',
              },
            },
            rows: {
              noTable: 'Select a table to browse its rows.',
              range: 'Showing rows {start} to {end}.',
              saved: 'Applied changes to {rows}.',
              insert: {
                default: 'Database default',
              },
            },
            filter: {
              add: 'Filter',
              remove: 'Remove filter {filter}',
              column: 'Column',
              operator: 'Operator',
              value: 'Value',
              apply: 'Apply',
            },
            enum: {
              filterOperator: {
                eq: 'equals',
                ne: 'does not equal',
                lt: 'less than',
                lte: 'less than or equal',
                gt: 'greater than',
                gte: 'greater than or equal',
                contains: 'contains',
                startsWith: 'starts with',
                endsWith: 'ends with',
                isNull: 'is null',
                notNull: 'is not null',
              },
            },
            table: {
              columns: {
                nullable: 'Nullable',
                key: 'Key',
                default: 'Default',
                attributes: 'Attributes',
              },
            },
            badge: {
              primaryKey: 'Primary',
              autoIncrement: 'auto_increment',
              generated: 'Generated',
              binary: 'Binary',
            },
            query: {
              placeholder: 'Run a statement to see its results here.',
              statement: 'Statement {index}',
              form: {
                rowLimit: 'Row Limit',
                readOnlyDescription: 'Rejects statements that change data or structure.',
              },
            },
            result: {
              rowsAffected: '{rows} affected.',
              truncated:
                'This result set was truncated. Narrow the statement or lower the row limit to see everything.',
            },
            cell: {
              setNull: 'Set to NULL',
              picker: 'Pick a value',
              null: 'NULL',
              true: 'TRUE',
              false: 'FALSE',
              empty: 'empty',
              truncated: 'This value was too large to load in full and cannot be edited.',
              editorHint: '{enter} applies the value, {shiftEnter} inserts a new line.',
            },
          },
          instance: {
            title: 'Managed Databases',
            empty: {
              title: 'No Managed Databases',
              description:
                'This server is not running a database of its own. Create a managed database to get one with its own resources, users and backups.',
              descriptionReadOnly: 'This server is not running a database of its own.',
              descriptionUnavailable:
                'This server is not running a database of its own. No templates have been made available to it, so none can be created yet.',
            },
            button: {
              applyUpdate: 'Apply Update',
              createFirstInstance: 'Create Managed Database',
            },
            tooltip: {
              locked: 'This managed database is locked. Unlock it in Edit first.',
              offline: 'The managed database must be running.',
            },
            view: {
              tabs: {
                databases: 'Databases',
                users: 'Users',
                backups: 'Backups',
                logs: 'Logs',
              },
              stats: {
                offline: 'Instance is offline',
              },
              connectionLost: 'Lost connection to the database instance.',
            },
            databases: {
              title: 'Databases',
              tooltip: {
                offline: 'The instance must be running to create databases.',
                noUser: 'This database has no user attached yet. Create a user to access it.',
              },
              button: {
                remoteImport: 'Import from Remote',
              },
              modal: {
                createDatabase: {
                  title: 'Create Database',
                  content: 'Creates a new database inside this managed database instance.',
                  form: {
                    createUser: 'Create a user for this database',
                    createUserHint:
                      'Creates a user named after the database, grants it access and shows its credentials once the database is created.',
                  },
                },
                deleteDatabase: {
                  title: 'Confirm Database Deletion',
                },
                exportDatabase: {
                  title: 'Export Database',
                  content: 'Download a dump of this database. Large databases may take a while to prepare.',
                },
                importDatabase: {
                  title: 'Import Database',
                  content: 'Upload a dump to import into this database. Large imports may take a while to complete.',
                  form: {
                    file: 'Dump File',
                    sourceDb: 'Source Database',
                    sourceDbDescription: 'The name this database had when the dump was taken.',
                    wipe: 'Wipe existing data before importing',
                  },
                },
                remoteImportDatabase: {
                  title: 'Import Database from Remote',
                  content:
                    'Dumps another database server and imports the result into **{database}**. The connection string is only used to take the dump, it is never stored.',
                  form: {
                    url: 'Connection String',
                    urlDescription: 'Private and link-local addresses may be blocked by the database agent.',
                    sourceDb: 'Source Database',
                    sourceDbDescription: 'Overrides the database named in the connection string.',
                  },
                },
                recreateDatabase: {
                  title: 'Confirm Database Recreation',
                  content:
                    'Recreating a database will permanently delete all data in the **{name}** database and create a new empty one with the same name and user access.',
                },
              },
              toast: {
                created: 'Database created.',
                deleted: 'Database deleted.',
                imported: 'Database import completed.',
                remoteImportStarted: 'Remote import started.',
                passwordRotated: 'Password has been rotated.',
                recreated: 'Database recreated.',
              },
            },
            users: {
              title: 'Users',
              button: {
                permissions: 'Permissions',
              },
              tooltip: {
                offline: 'The instance must be running to create users.',
              },
              enum: {
                permission: {
                  none: 'No Access',
                  readOnly: 'Read Only',
                  readWrite: 'Read & Write',
                },
              },
              form: {
                databases: 'Database Access',
                noDatabases: 'This instance has no databases yet.',
              },
              modal: {
                createUser: {
                  title: 'Create User',
                  content:
                    'Creates a new user inside this managed database instance. The credentials will be shown in the table afterwards.',
                },
                permissions: {
                  title: 'Database Permissions',
                  content: 'Controls which databases **{username}** can access, and what it may do in them.',
                },
                deleteUser: {
                  title: 'Confirm User Deletion',
                  content: 'Are you sure you want to delete the user **{username}**? This cannot be undone.',
                },
              },
              toast: {
                created: 'User created.',
                deleted: 'User deleted.',
                permissionsUpdated: 'User permissions updated.',
              },
            },
            power: {
              toast: {
                start: 'Managed database is starting.',
                stop: 'Managed database is stopping.',
                restart: 'Managed database is restarting.',
                kill: 'Managed database has been killed.',
                startFailed: 'Managed database did not start.',
              },
              modal: {
                forceKillBulk: {
                  title: 'Forcibly Kill Databases',
                  content: 'Forcibly killing **{databaseInstances}** can lead to data corruption.',
                },
                forceKill: {
                  title: 'Forcibly Kill Database',
                  content: 'Forcibly killing a database can lead to data corruption.',
                },
              },
            },
            message: {
              databaseMarkedAs: 'Database marked as {state}...',
              pulling: 'Pulling',
              extracting: 'Extracting',
            },
            operations: {
              remoteImport: 'Importing {database} from {source}',
              cancelAllOperations: 'Cancel All Operations',
            },
            toast: {
              operationCancelled: 'Operation cancelled',
              allOperationsCancelled: 'All operations have been cancelled.',
              operationsCancelFailed: '{failed} of {total} operations could not be cancelled: {error}',
              operations: {
                remoteImport: {
                  completed: 'Imported `{database}` from `{source}` in {time}.',
                  failed: 'Failed to import `{database}` from `{source}`:\n{error}',
                  aborted: 'Import of `{database}` from `{source}` was cancelled.',
                },
              },
            },
            backups: {
              title: 'Backups',
              subtitle: '{current} of {max} created on this server, shared with server backups.',
              badge: {
                restoring: 'Restoring backup',
              },
              notification: {
                restoring: 'A backup is currently being restored into this managed database. Please wait...',
              },
              tooltip: {
                limitReached: 'This server is limited to {items}, shared between server and database backups.',
                offline: 'The managed database must be running to take a backup.',
                restoring: 'A backup is currently being restored into this managed database.',
              },
              notRunning: {
                restore: 'This managed database is {state}. It must be running to restore a backup into it.',
                backup: 'This managed database is {state}. It must be running to take a backup.',
              },
              toast: {
                restoring: 'Restoring backup into the managed database...',
                restoreCompleted: 'Managed database backup restore completed successfully.',
                restoreFailed: 'Managed database backup restore failed.',
              },
              toggle: {
                allEngineBackups: 'All {engine} backups on this server',
              },
              modal: {
                restoreBackup: {
                  title: 'Restore Database Backup',
                  content:
                    'This will import **{backup}** into **{name}**. Existing tables and collections carried by the dump are replaced, and power actions are blocked until the restore finishes.',
                  targetInstance: 'Target Managed Database',
                  noInstances: 'This server has no {engine} managed database to restore into.',
                },
              },
            },
            modal: {
              createDatabaseInstance: {
                title: 'Create Managed Database',
                toast: {
                  created: 'Managed database created.',
                },
                form: {
                  template: 'Template',
                  noTemplatesFound: 'No templates available',
                },
              },
              editDatabaseInstance: {
                title: 'Edit Managed Database',
                toast: {
                  updated: 'Managed database updated.',
                },
              },
              applyDatabaseInstanceUpdate: {
                title: 'Apply Template Update',
                content:
                  'This will update **{name}** to the latest template configuration. The database will be restarted to apply the new configuration.',
                toast: {
                  applied: 'Template update applied.',
                },
              },
              deleteDatabaseInstances: {
                title: 'Confirm Managed Database Deletion',
                content:
                  'Deleting a managed database is a permanent action, it cannot be undone. This will permanently delete **{databaseInstances}** and all data within them.',
                alert: {
                  skipped: '{databaseInstances} will be skipped. Locked managed databases cannot be deleted.',
                },
              },
              deleteDatabaseInstance: {
                title: 'Confirm Managed Database Deletion',
                content:
                  'Deleting a managed database is a permanent action, it cannot be undone. This will permanently delete the **{name}** database and remove all associated data.',
                toast: {
                  deleted: 'Managed database deleted.',
                },
              },
              credentials: {
                title: 'Database Credentials',
                form: {
                  database: 'Database',
                  databaseHint: 'The database the connection string below points at.',
                  jdbcConnectionString: 'JDBC Connection String',
                },
              },
              exportInstance: {
                title: 'Export Instance',
                content:
                  'Download a dump of this managed database instance. Large instances may take a while to prepare.',
              },
              importInstance: {
                title: 'Import Instance',
                content:
                  'Upload a dump to import into this managed database instance. Large imports may take a while to complete.',
                form: {
                  wipe: 'Wipe all existing data before importing',
                },
              },
              cancelAllOperations: {
                content:
                  'Are you sure you want to cancel all running database operations? Their progress will be lost.',
              },
            },
          },
          modal: {
            createDatabase: {
              title: 'Create Database',
              toast: {
                created: 'Database created.',
              },
              form: {
                noHostsFound: 'No hosts found',
                hostInMaintenance: 'Under Maintenance',
              },
            },
            editDatabase: {
              title: 'Edit Database',
              toast: {
                updated: 'Database updated.',
              },
            },
            databaseDetails: {
              title: 'Database connection details',
              toast: {
                passwordRotated: 'Password has been rotated.',
              },
              form: {
                jdbcConnectionString: 'JDBC Connection String',
              },
            },
            recreateDatabase: {
              title: 'Confirm Database Recreation',
              content:
                'Recreating a database will permanently delete all data in the **{name}** database and create a new one with the same connection details.',
              toast: {
                recreated: 'Database recreated.',
              },
            },
            deleteDatabases: {
              title: 'Confirm Database Deletion',
              content:
                'Deleting a database is a permanent action, it cannot be undone. This will permanently delete **{databases}** and remove all associated data.',
              alert: {
                skipped: '{databases} will be skipped. Locked databases cannot be deleted.',
              },
            },
            deleteDatabase: {
              title: 'Confirm Database Deletion',
              content:
                'Deleting a database is a permanent action, it cannot be undone. This will permanently delete the **{name}** database and remove all associated data.',
              toast: {
                deleted: 'Database deleted.',
              },
            },
          },
        },
        schedules: {
          title: 'Schedules',
          dropzone: {
            title: 'Drop some files here to import as Schedules',
          },
          empty: {
            title: 'No Schedules',
            description:
              'Nothing runs on this server automatically. Add a schedule to run commands, backups and more on a timer or in reaction to an event.',
            descriptionReadOnly: 'Nothing runs on this server automatically.',
          },
          table: {
            columns: {
              lastRun: 'Last Run',
              lastFailure: 'Last Failure',
            },
          },
          button: {
            runNow: 'Run Now',
            runNowWithConditions: 'Run now (check conditions first)',
            runNowIgnoreConditions: 'Run now (ignore conditions)',
            addTrigger: 'Add Trigger',
            addCondition: 'Add Condition',
            addStep: 'Add Step',
            addElseIf: 'Add Else If',
            addElse: 'Add Else',
            createFirstStep: 'Create First Step',
            addOutput: 'Add Output',
            addFile: 'Add File',
            addHeader: 'Add Header',
            viewCalendar: 'View Calendar',
            createFirstSchedule: 'Create Schedule',
          },
          toast: {
            imported: 'Schedule imported.',
            created: 'Schedule created.',
            updated: 'Schedule updated.',
            duplicated: 'Schedule duplicated.',
            deleted: 'Schedule deleted.',
            triggered: 'Schedule triggered.',
            exported: 'Schedule exported.',
            parseError: 'Failed to parse schedule: {error}',
            step: {
              created: 'Schedule step created.',
              updated: 'Schedule step updated.',
              duplicated: 'Schedule step duplicated.',
              deleted: 'Schedule step deleted.',
            },
          },
          enum: {
            scheduleConditionType: {
              none: 'None',
              and: 'AND (All must be true)',
              or: 'OR (Any must be true)',
              not: 'NOT (Must not be true)',
              serverState: 'Server State',
              resourceUsage: 'Resource Usage',
              fileExists: 'File Exists',
              variableExists: 'Variable Exists',
              variableContains: 'Variable Contains',
              variableEquals: 'Variable Equals',
              variableStartsWith: 'Variable Starts With',
              variableEndsWith: 'Variable Ends With',
            },
            scheduleResourceMetric: {
              cpu: 'CPU Usage',
            },
            scheduleComparator: {
              smallerThan: 'Smaller than',
              smallerThanOrEqual: 'Smaller than or equal to',
              equal: 'Equal to',
              greaterThanOrEqual: 'Greater than or equal to',
              greaterThan: 'Greater than',
            },
          },
          modal: {
            createSchedule: {
              title: 'Create Schedule',
            },
            updateSchedule: {
              title: 'Update Schedule',
            },
            duplicateSchedule: {
              title: 'Duplicate Schedule',
            },
            calendar: {
              title: 'Upcoming Runs Calendar',
              truncatedWarning: 'Some upcoming runs have been left out to keep the calendar responsive.',
            },
            deleteSchedules: {
              title: 'Confirm Schedule Deletion',
            },
            deleteSchedule: {
              title: 'Confirm Schedule Deletion',
            },
            createStep: {
              title: 'Create Schedule Step',
            },
            editStep: {
              title: 'Edit Schedule Step',
            },
            deleteStep: {
              title: 'Confirm Schedule Step Deletion',
              content: 'Are you sure you want to delete this "{step}" step?',
            },
            unsavedChanges: {
              title: 'Unsaved Changes',
              content:
                'You have unsaved changes to your schedule conditions. Are you sure you want to leave this page? If you leave, your changes will be lost.',
            },
          },
          view: {
            empty: {
              triggers: {
                title: 'No Triggers',
                description:
                  'This schedule never starts on its own and only runs when started by hand. Edit it to add a trigger.',
                descriptionReadOnly: 'This schedule never starts on its own and only runs when started by hand.',
              },
            },
            badge: {
              running: 'Running',
              waits: 'Waits',
              background: 'Background',
            },
            tooltip: {
              cannotRun: 'Cannot run a disabled schedule',
            },
            tabs: {
              actions: 'Actions',
              conditions: 'Conditions',
              triggers: 'Triggers',
            },
            sections: {
              actions: 'Schedule Actions',
              preConditions: 'Schedule Pre-Conditions',
              triggers: 'Schedule Triggers',
            },
          },
          step: {
            aria: {
              reorder: 'Reorder {step} step',
              expand: 'Show {step} details',
              collapse: 'Hide {step} details',
              actions: '{step} step actions',
            },
          },
          form: {
            scheduleName: 'Schedule Name',
            triggersList: 'Triggers',
            triggerNumber: 'Trigger {number}',
            actionType: 'Action Type',
            stepUnavailable: {
              noBackups: 'Unavailable: this server is not allowed any backups.',
              noInstances: 'Unavailable: this server has no managed databases.',
              noInstanceAccess: 'Unavailable: you cannot view managed databases.',
            },
            conditionType: 'Condition Type',
            serverState: 'Server State',
            comparator: 'Comparator',
            rootPath: 'Root Path',
            outputInto: 'Output into',
            ignoreFailure: 'Ignore Failure',
            waitForCompletion: 'Wait for Completion',
            waitForCompletionDescription:
              'The schedule waits for this step to finish before continuing, and a failure counts as a failed step. When off, it runs in the background: the next step starts right away and failures are not reported.',
            sourceDatabaseInstance: 'Only Consider Backups From',
            sourceDatabaseInstanceDescription:
              'Only pick database backups that were taken from this managed database. Leave empty to consider backups from any managed database on this server.',
            sourceDatabaseInstanceAny: 'Any managed database',
          },
          condition: {
            variable: 'Variable',
            equals: 'Equals',
            contains: 'Contains',
            startsWith: 'Starts With',
            endsWith: 'Ends With',
            metric: 'Metric',
            allMustBeTrue: 'All conditions must be true:',
            anyMustBeTrue: 'Any condition must be true:',
            mustNotBeTrue: 'Condition must not be true:',
            renderer: {
              none: 'No condition - this always matches.',
              empty: 'No conditions added yet.',
              serverState: 'Server state is {state}',
              uptime: 'Uptime {comparator} {value}',
              resourceUsage: '{metric} {comparator} {value}',
              fileExists: 'File {file} exists',
              variableExists: 'Variable {variable} is set',
              equals: 'Variable {variable} equals {value}',
              contains: 'Variable {variable} contains {value}',
              startsWith: 'Variable {variable} starts with {value}',
              endsWith: 'Variable {variable} ends with {value}',
            },
          },
          preCondition: {
            valueSeconds: 'Value (seconds)',
            percentOfLimit: '% of limit',
            percentOfLimitHint: "Relative to the server's limit, follows it when the limit changes",
            cpuPercentHint: '100% is one full CPU core, regardless of the limit',
            cpuPercentOfLimitHint: "Relative to the server's CPU limit, or all host cores when unlimited",
            percentNoLimit: 'This server has no limit for this resource, so a percentage will never match',
            valueOfLimit: '{value}% of limit',
            value: 'Value',
          },
          triggers: {
            cron: {
              title: 'Time Interval (Cron)',
              form: {
                cronSchedule: 'Cron Schedule',
                frequency: 'Runs',
                intervalMinutes: 'Every (minutes)',
                intervalHours: 'Every (hours)',
                time: 'At',
                weekday: 'On',
                dayOfMonth: 'On day',
                weekInterval: 'Every (weeks)',
                weekAnchor: 'Aligned to the week of',
                advanced: 'Edit as cron expression',
              },
              frequency: {
                everyMinutes: 'Every few minutes',
                everyHours: 'Every few hours',
                daily: 'Daily',
                weekly: 'Weekly',
                monthly: 'Monthly',
              },
              everyWeeks: 'every {weeks} weeks',
              timezoneHint: 'Times use the server timezone ({timezone}).',
              card: {
                content: 'On Cron Interval {schedule}, Next run is {timestamp} - Last run was {lastTimestamp}.',
              },
              invalidCron: 'Invalid cron expression',
            },
            powerAction: {
              title: 'Power Action',
              card: {
                content: 'When Power Action `{action}` is requested.',
              },
            },
            serverState: {
              title: 'Server State',
              card: {
                content: 'When Server State `{state}` is reached.',
              },
            },
            backupStatus: {
              title: 'Backup Status',
              form: {
                backupStatus: 'Backup Status',
              },
              card: {
                content: 'When Backup reaches Status `{status}`.',
              },
            },
            databaseBackupStatus: {
              title: 'Database Backup Status',
              form: {
                backupStatus: 'Backup Status',
              },
              card: {
                content: 'When Database Backup reaches Status `{status}`.',
              },
            },
            scheduleCompletion: {
              title: 'Schedule Completion',
              form: {
                schedule: 'Schedule',
                completionStatus: 'Completion Status',
              },
              card: {
                content: 'When Schedule `{schedule}` completes with Status `{status}`.',
              },
            },
            resourceUsage: {
              title: 'Resource Usage',
              form: {
                forSeconds: 'For (seconds)',
              },
              card: {
                content: 'When {metric} is {comparator} `{value}`.',
              },
            },
            consoleLine: {
              title: 'Console Line',
              card: {
                content: 'When Console Output reaches line that contains `{contains}`',
              },
            },
            crash: {
              title: 'Crash',
              card: {
                content: 'When Server crashes.',
              },
            },
          },
          renderer: {
            noActionSelected: 'Select an action type to configure',
            noActionDetails: 'Action details not available',
            ignoreFailure: 'Ignore Failure: {value}',
            waitsForCompletion: 'Waits for this step to finish before continuing',
            runsInBackground: 'Runs in the background, the next step starts right away and failures are not reported',
            sourceDatabaseInstance: 'Only From Managed Database: {uuid}',
            sourceDatabaseInstanceAny: 'Only From Managed Database: Any',
            backupSelector: {
              compact: 'Backup {backup}',
              compactLatest: 'The latest backup',
              compactOldest: 'The oldest backup',
            },
          },
          steps: {
            empty: {
              descriptionReadOnly: 'This schedule does nothing when it runs.',
              title: 'No Steps Configured',
              description: "This schedule doesn't have any steps yet. Add some actions to get started.",
            },
            warning: {
              unclosedIf: 'An "If" block is missing its "End If". All remaining steps run as part of the block.',
              orphanBranch: 'There is an "Else", "Else If" or "End If" step without a matching "If" before it.',
              variable: {
                never: 'The variable "{variable}" is never set by this schedule, so it will not resolve.',
                unavailable: 'The variable "{variable}" is not set by a trigger or an earlier step at this point.',
                conditional:
                  'The variable "{variable}" is only set on some runs, for example inside another branch, by one of several triggers or by a step that may fail.',
              },
            },
            groups: {
              server: 'Server',
              backups: 'Backups',
              files: 'Files',
              startup: 'Startup Settings',
              advanced: 'Advanced Logic',
            },
            renderer: {
              detail: {
                root: 'Root: {root}',
                file: 'File: {file}',
                files: 'Files: {files}',
              },
            },
            sleep: {
              title: 'Sleep',
              description: 'Wait for a set amount of time before continuing with the next action.',
              form: {
                duration: 'Duration (milliseconds)',
              },
              renderer: {
                compact: 'Sleep for {duration}',
              },
            },
            ensure: {
              title: 'Ensure',
              description: 'Stop the schedule here unless a condition is true.',
              renderer: {
                compact: 'Ensure a condition matches',
              },
            },
            if: {
              title: 'If',
              description:
                'Run the following steps only when a condition is true, until Else/End If. A matching End If is added automatically.',
              renderer: {
                compact: 'If a condition matches',
              },
            },
            elseIf: {
              title: 'Else If',
              description: 'Run the following steps when no earlier branch ran and a condition is true.',
              renderer: {
                compact: 'Else if a condition matches',
              },
            },
            else: {
              title: 'Else',
              description: 'Run the following steps when no earlier branch of the If block ran.',
              renderer: {
                compact: 'Otherwise',
              },
            },
            endIf: {
              title: 'End If',
              description: 'Close the current If block.',
              renderer: {
                compact: 'End of the If block',
              },
            },
            exit: {
              title: 'Exit',
              description: 'Stop the schedule here, marking the run as successful or failed.',
              form: {
                successful: 'Mark run as successful',
              },
              renderer: {
                compact: 'Exit the schedule ({successful})',
              },
            },
            waitForState: {
              title: 'Wait for Server State',
              description: 'Wait until the server reaches a power state.',
              form: {
                timeout: 'Timeout (milliseconds)',
              },
              renderer: {
                compact: 'Wait {timeout} for server to be {state}',
              },
            },
            format: {
              title: 'Format',
              description: 'Build a text value from variables and store it in a variable.',
              form: {
                formatString: 'Format String',
                formatStringDescription:
                  'The format string. Variables can be included by wrapping them inside {wrapper}.',
              },
              renderer: {
                compact: 'Format a string into {outputInto}',
              },
            },
            matchRegex: {
              title: 'Match Regex',
              description: 'Extract parts of a text value using a regular expression.',
              form: {
                input: 'Input',
                regex: 'Regex',
                outputs: 'Outputs',
                outputNumber: 'Output {number}',
              },
              renderer: {
                compact: 'Match {input} with regex {regex}',
              },
            },
            waitForConsoleLine: {
              title: 'Wait for Console Line',
              description: 'Wait until the server console outputs a matching line.',
              form: {
                timeout: 'Timeout (milliseconds)',
              },
              renderer: {
                compact: 'Wait {timeout} for console line containing {contains}',
                detail: {
                  lineContains: 'Line must contain: {contains}',
                  caseInsensitive: 'Case insensitive: {value}',
                  timeout: 'Timeout: {timeout}',
                },
              },
            },
            sendCommand: {
              title: 'Send Command',
              description: 'Send a command to the server console.',
              renderer: {
                compact: 'Run {command}',
                detail: {
                  command: 'Command: {command}',
                },
              },
            },
            sendPower: {
              title: 'Send Power Signal',
              description: 'Start, restart, stop or kill the server.',
              renderer: {
                compact: 'Do {action}',
                detail: {
                  powerAction: 'Power Action: {action}',
                },
              },
            },
            createBackup: {
              title: 'Create Backup',
              description: 'Create a backup of the server files.',
              form: {
                backupName: 'Backup Name',
                outputInto: 'Output Backup UUID Into',
              },
              renderer: {
                compact: 'Create {name}',
                compactAuto: 'Create a backup with an auto-generated name',
                detail: {
                  backupName: 'Backup Name: {name}',
                  backupNameAuto: 'Backup Name: Auto-generated',
                  outputInto: 'Backup UUID into: {variable}',
                  ignoredFiles: 'Ignored Files: {files}',
                  backupGroup: 'Backup Group: {uuid}',
                },
              },
            },
            createDatabaseBackup: {
              title: 'Create Database Backup',
              description: 'Create a backup of a managed database.',
              form: {
                databaseInstance: 'Managed Database',
              },
              renderer: {
                compact: 'Create database backup {name}',
                compactAuto: 'Create a database backup with an auto-generated name',
                detail: {
                  databaseInstance: 'Managed Database: {uuid}',
                },
              },
            },
            restoreBackup: {
              title: 'Restore Backup',
              description: 'Stop the server and restore a backup of the server files.',
              form: {
                backupSelector: 'Backup to Restore',
                selector: {
                  latest: 'Latest Backup',
                  oldest: 'Oldest Backup',
                  uuid: 'Specific Backup (UUID)',
                  name: 'By Name',
                  oldestFirst: 'Match the oldest backup instead of the newest',
                },
                backupUuid: 'Backup UUID',
                backupName: 'Backup Name',
                truncateDirectory: 'Delete all files before restore',
                restoreStartup: 'Restore startup settings',
                warning:
                  'Restoring stops the server and overwrites its files. The schedule waits until the restore has finished before continuing. Avoid combining this step with power or server state triggers that could re-trigger the schedule.',
              },
              renderer: {
                detail: {
                  backupLatest: 'Backup: Latest successful backup',
                  backupOldest: 'Backup: Oldest successful backup',
                  backupUuid: 'Backup UUID: {uuid}',
                  backupName: 'Backup Name: {name}',
                  truncateDirectory: 'Delete all files first: {value}',
                  restoreStartup: 'Restore startup settings: {value}',
                },
              },
            },
            deleteBackup: {
              title: 'Delete Backup',
              description: 'Delete a backup selected by the backup selector.',
              form: {
                backupSelector: 'Backup to Delete',
                warning:
                  'This permanently deletes the selected backup, including its files on the node. If the selected backup is locked, the step fails.',
              },
            },
            moveBackup: {
              title: 'Move Backup',
              description: 'Move a backup selected by the backup selector into a backup group.',
              form: {
                backupSelector: 'Backup to Move',
                targetGroup: 'Target Backup Group',
              },
              renderer: {
                detail: {
                  targetGroup: 'Target Group: {uuid}',
                  targetGroupNone: 'Target Group: None (ungrouped)',
                },
              },
            },
            restoreDatabaseBackup: {
              title: 'Restore Database Backup',
              description: 'Restore a database backup into a managed database.',
              form: {
                backupSelector: 'Database Backup to Restore',
                targetDatabaseInstance: 'Restore Into',
                targetDatabaseInstanceDescription:
                  'The managed database the backup is imported into. Leave empty to restore into the database the backup was taken from.',
                targetDatabaseInstanceSource: 'The database the backup was taken from',
                warning:
                  'Restoring overwrites the contents of the target database. The schedule does not wait for the import to finish, so later steps can run while it is still in progress. If the database the backup was taken from has been deleted, the step fails unless you pick a target here.',
              },
              renderer: {
                detail: {
                  targetDatabaseInstance: 'Restore Into: {uuid}',
                  targetDatabaseInstanceSource: 'Restore Into: The database the backup was taken from',
                },
              },
            },
            deleteDatabaseBackup: {
              title: 'Delete Database Backup',
              description: 'Delete a database backup selected by the backup selector.',
              form: {
                backupSelector: 'Database Backup to Delete',
                warning:
                  'This permanently deletes the selected database backup, including its dump on the node. Only database backups are considered, never file backups. If the selected backup is locked, the step fails.',
              },
            },
            moveDatabaseBackup: {
              title: 'Move Database Backup',
              description: 'Move a database backup selected by the backup selector into a backup group.',
              form: {
                backupSelector: 'Database Backup to Move',
              },
            },
            createDirectory: {
              title: 'Create Directory',
              description: 'Create a new folder in the server files.',
              renderer: {
                compact: 'Create {name} in {root}',
                detail: {
                  directory: 'Directory: {name}',
                },
              },
            },
            writeFile: {
              title: 'Write File',
              description: 'Write or append text to a file.',
              form: {
                appendToFile: 'Append to File',
              },
              renderer: {
                compact: 'Write to {file}',
                detail: {
                  append: 'Append: {value}',
                },
              },
            },
            copyFile: {
              title: 'Copy File',
              description: 'Copy a file to a new location.',
              form: {
                sourceFile: 'Source File',
              },
              renderer: {
                compact: 'Copy {file} to {destination}',
                detail: {
                  from: 'From: {file}',
                  to: 'To: {destination}',
                },
              },
            },
            deleteFiles: {
              title: 'Delete Files',
              description: 'Delete files or folders.',
              form: {
                filesToDelete: 'Files to Delete',
                trash: 'Move to Trash',
                trashDescription:
                  'Move the files to the trash instead of deleting them permanently. Needs the trash to be enabled for this server.',
              },
              renderer: {
                compact: 'Delete {files}',
                compactTrash: 'Move {files} to the trash',
                detail: {
                  trash: 'Move to Trash: {value}',
                },
              },
            },
            renameFiles: {
              title: 'Rename Files',
              description: 'Rename or move files.',
              form: {
                files: 'Files',
                from: 'from',
                to: 'to',
              },
              renderer: {
                compact: 'Rename {files}',
              },
            },
            compressFiles: {
              title: 'Compress Files',
              description: 'Compress files into an archive.',
              form: {
                filesToCompress: 'Files to Compress',
              },
              renderer: {
                compact: 'Compress {files} in {root} to {name}',
                detail: {
                  output: 'Output: {name}',
                  format: 'Format: {format}',
                },
              },
            },
            decompressFile: {
              title: 'Decompress File',
              description: 'Extract an archive into a folder.',
              form: {
                file: 'File',
              },
              renderer: {
                compact: 'Decompress {file} to {root}',
              },
            },
            patchFiles: {
              title: 'Patch Files',
              description: 'Apply a git diff or bsdiff patch to files in a folder.',
              form: {
                patch: 'Patch File',
              },
              renderer: {
                compact: 'Apply {patch} in {root}',
                detail: {
                  patch: 'Patch: {patch}',
                  format: 'Format: {format}',
                },
              },
            },
            pullFile: {
              title: 'Pull File',
              description: 'Download a file from a URL into a folder.',
              form: {
                useHeader: 'Use Response File Name',
                useHeaderDescription: 'Name the file after the Content-Disposition header when no file name is set.',
              },
              renderer: {
                compact: 'Pull {url} into {root}',
                detail: {
                  url: 'URL: {url}',
                  fileName: 'File Name: {fileName}',
                  useHeader: 'Use Response File Name: {value}',
                },
              },
            },
            updateStartupVariable: {
              title: 'Update Startup Variable',
              description: 'Change the value of a startup variable.',
              renderer: {
                compact: 'Set {variable} to {value}',
                detail: {
                  variable: 'Variable: {variable}',
                  value: 'Value: {value}',
                },
              },
            },
            updateStartupCommand: {
              title: 'Update Startup Command',
              description: 'Change the command used to start the server.',
              renderer: {
                compact: 'Set to {command}',
                detail: {
                  command: 'Command: {command}',
                },
              },
            },
            updateStartupDockerImage: {
              title: 'Update Docker Image',
              description: 'Change the Docker image the server runs in.',
              renderer: {
                compact: 'Set to {image}',
                detail: {
                  image: 'Image: {image}',
                },
              },
            },
            httpRequest: {
              title: 'HTTP Request',
              description: 'Send an HTTP request, for example to a webhook.',
              form: {
                method: 'Method',
                headers: 'Headers',
                headerName: 'Header Name',
                headerValue: 'Header Value',
                body: 'Body',
                timeout: 'Timeout (milliseconds)',
                ignoreErrorStatus: 'Ignore Error Status Codes',
                outputStatusInto: 'Output Status Code Into',
                outputBodyInto: 'Output Response Body Into',
              },
              renderer: {
                compact: 'Send {method} to {url}',
                detail: {
                  request: 'Request: {method} {url}',
                  headers: 'Headers: {headers}',
                  body: 'Body: {body}',
                  timeout: 'Timeout: {timeout}',
                  outputStatusInto: 'Status code into: {variable}',
                  outputBodyInto: 'Response body into: {variable}',
                  ignoreErrorStatus: 'Ignore error status codes: {value}',
                },
              },
            },
          },
        },
        subusers: {
          title: 'Subusers',
          empty: {
            title: 'No Subusers',
            description:
              'Nobody else has been given access to this server. Add a subuser to share it, with only the permissions you choose.',
            descriptionReadOnly: 'Nobody else has been given access to this server.',
          },
          button: {
            createFirstSubuser: 'Create Subuser',
          },
          team: {
            title: 'Team Members',
            subtitle:
              'These users reach this server through its team. A subuser entry of their own replaces what the team grants them here.',
          },
          table: {
            columns: {
              twoFactorEnabled: '2FA Enabled',
              permissions: 'Permissions',
              ignoredFiles: 'Ignored Files',
            },
          },
          modal: {
            createSubuser: {
              title: 'Create Subuser',
              toast: {
                created: 'Subuser created.',
                userMustSignIn:
                  'No account uses this email. They need to sign in to the panel once first, using an account with this exact email, then you can add them.',
                userMustBeCreatedByAdmin:
                  'No account uses this email. Ask an administrator to create their account first, then you can add them.',
              },
              alert: {
                existingAccountRequired:
                  'New accounts are not created automatically on this panel. The email must belong to an existing account, so the person needs to sign in once (or have an administrator create their account) before you can add them.',
              },
              form: {
                emailPlaceholder: 'Enter the email that this subuser should be saved as.',
                permissions: 'Permissions',
                ignoredFilesDescription:
                  'Files and directories matching these patterns will be hidden from this subuser. Uses gitignore-style glob patterns (e.g. `*.env`, `secrets/`). Prefix a pattern with `!` to un-hide a path that a broader pattern would otherwise exclude.',
                ignoredFilesInherited:
                  'The paths hidden from you are always applied on top of these, and cannot be granted away.',
              },
            },
            updateSubuser: {
              title: 'Update Subuser',
              toast: {
                updated: 'Subuser updated.',
              },
            },
            removeSubusers: {
              title: 'Confirm Subuser Removal',
            },
            removeSubuser: {
              title: 'Confirm Subuser Removal',
              toast: {
                removed: 'Subuser removed.',
              },
            },
          },
        },
        backups: {
          title: 'Backups',
          subtitleWithDatabase: '{current} of {max} created ({server} server, {database} database).',
          empty: {
            title: 'No Backups',
            description:
              'Nothing on this server can be restored if something goes wrong. Create a backup to keep a copy you can return to later.',
            descriptionReadOnly: 'Nothing on this server can be restored if something goes wrong.',
          },
          tooltip: {
            evicts: 'This server is at its limit of {items}. Creating one deletes {name} to make room.',
          },
          forcedIgnoredFiles: 'Always excluded from backups of this server:',
          table: {
            columns: {
              kind: 'Kind',
              retention: 'Retention',
              locked: 'Locked?',
            },
          },
          badge: {
            deleting: 'Deleting...',
            deleteFailed: 'Deletion failed',
            sourceDeleted: '{name} (deleted)',
          },
          button: {
            abort: 'Abort',
            browse: 'Browse',
            exportToFiles: 'Export to Files',
            createBackup: 'Create Backup',
            createGroup: 'Create Backup Group',
            moveToGroup: 'Move to Group',
            removeFromGroup: 'Remove from Group',
            lock: 'Lock',
            unlock: 'Unlock',
            viewMetadata: 'View Metadata',
          },
          toast: {
            restoringBackup: 'Restoring backup...',
            exportStarted: 'Backup export started.',
            locked: 'Backup locked.',
            unlocked: 'Backup unlocked.',
          },
          modal: {
            createBackup: {
              title: 'Create Backup',
              noGroup: 'No group',
              source: 'Source',
              sourceFiles: 'Server Files',
              sourceDatabase: 'Managed Database',
              sourceInstance: 'Managed Database',
              toast: {
                created: 'Backup created.',
              },
            },
            editBackup: {
              title: 'Edit Backup',
              toast: {
                updated: 'Backup updated.',
              },
            },
            restoreBackup: {
              title: 'Restore Backup',
              noStartupMetadata: 'This backup has no saved startup configuration.',
            },
            exportBackup: {
              title: 'Export Backup to Files',
            },
            abortBackup: {
              title: 'Abort Backup',
              content: 'Abort creating **{name}**? The backup is marked as failed.',
              toast: {
                aborted: 'Backup aborted.',
              },
            },
            deleteBackups: {
              title: 'Confirm Backup Deletion',
              alert: {
                skipped:
                  '{backups} will be skipped. Locked backups, backups that have not finished, and backups already being deleted cannot be deleted.',
              },
            },
            deleteBackup: {
              title: 'Confirm Backup Deletion',
              toast: {
                started: 'Backup deletion started.',
                deleted: 'Backup deleted.',
              },
            },
            viewMetadata: {
              title: 'Backup Metadata',
            },
          },
        },
        backupGroups: {
          group: 'Backup Group',
          ungrouped: 'Ungrouped',
          noBackups: 'This group has no backups yet.',
          button: {
            createInGroup: 'Create backup in this group',
          },
          badge: {
            allLocked: 'All locked',
          },
          form: {
            noRetentionDescription:
              'With no retention set, this group is just a label and never deletes successful backups automatically.',
          },
          modal: {
            createGroup: {
              title: 'Create Backup Group',
            },
            updateGroup: {
              title: 'Edit Backup Group',
            },
            deleteGroup: {
              title: 'Confirm Backup Group Deletion',
              content:
                'Are you sure you want to delete **{name}**? {backups} in this group will become ungrouped and follow standard rotation.',
              lockBackups: 'Lock backups',
              lockBackupsDescription:
                'Locks all backups in this group before deletion so they cannot be rotated out automatically.',
              nameMismatch: 'Name does not match',
            },
          },
          toast: {
            created: 'Backup group created.',
            updated: 'Backup group updated.',
            deleted: 'Backup group deleted.',
          },
        },
        systemBackups: {
          title: 'System Backups',
          subtitle: 'Backups taken automatically by the panel. They cannot be modified or deleted.',
        },
        network: {
          title: 'Network',
          allocations: {
            title: 'Allocations',
          },
          empty: {
            title: 'No Allocations',
            description:
              'This server has no allocations yet. Add one to get an address and port players can connect to.',
            descriptionAdminOnly:
              'This server has no allocations. Allocations on this server are assigned by an administrator, so ask them if you need one.',
          },
          tooltip: {
            selfAssignDisabled: 'Allocations on this server are assigned by an administrator.',
            primaryLocked: 'This server needs a primary allocation. Set another allocation as primary first.',
          },
          table: {
            columns: {
              hostname: 'Hostname',
              port: 'Port',
            },
          },
          toast: {
            created: 'Allocation created.',
            updated: 'Allocation updated.',
            removed: 'Allocation removed.',
            setPrimary: 'Allocation set as primary.',
            unsetPrimary: 'Allocation unset as primary.',
          },
          modal: {
            removeAllocations: {
              title: 'Confirm Allocation Removal',
              alert: {
                skipped: '{allocations} will be skipped. The primary allocation cannot be removed.',
              },
            },
            removeAllocation: {
              title: 'Confirm Allocation Removal',
            },
          },
        },
        firewall: {
          title: 'Firewall',
          subtitle: 'Rules are checked from top to bottom, the first one that matches decides.',
          dropzone: {
            title: 'Drop some files here to import as Firewall Rules',
          },
          empty: {
            title: 'No Firewall Rules',
            description:
              "Every connection to this server's allocations is allowed. Add a rule to start restricting who can reach it.",
            descriptionReadOnly: "Every connection to this server's allocations is allowed.",
          },
          button: {
            createFirstRule: 'Create Rule',
            addRule: 'Add Rule',
            addDenyAll: 'Deny Everything Else',
          },
          rule: {
            anySource: 'any source',
            anyProtocol: 'TCP & UDP',
            allAllocations: 'all allocations',
            sourceFile: 'file {file}',
            summary: '{protocols} from {sources} to {ports}',
            moreSources: '+{count} more',
            position: '#{position}',
            badge: {
              shadowed: 'Never matches',
            },
            aria: {
              reorder: 'Reorder firewall rule {position}',
              actions: 'Firewall rule {position} actions',
            },
          },
          alert: {
            fallthrough:
              'Traffic that matches none of these rules is **allowed**. Add a deny rule at the bottom that matches everything to turn this into a default deny firewall.',
            notEnforced:
              'This node will not enforce firewall rules. Rules are saved but have no effect, and **this server may refuse to start while any are configured.**',
            unallocatedPorts:
              'These rules reference ports that are not allocated to this server: **{ports}**. The node ignores them until matching allocations exist.',
            limitations:
              'Rules cover traffic reaching this server from elsewhere, both through its published ports and directly on its container address. Connections opened by the node itself are not filtered.',
            shadowed: 'Rule {position} can never match, an earlier rule already covers everything it does.',
            shadowedMany: 'Rules {positions} can never match, earlier rules already cover everything they do.',
            unknownEnforcement:
              'The node could not be reached, so it is unknown whether it currently enforces firewall rules.',
            unsaved: 'You have unsaved changes. Nothing is applied until you save.',
          },
          form: {
            action: 'Action',
            protocols: 'Protocols',
            protocolsDescription: 'Leave empty to match both TCP and UDP.',
            anyProtocol: 'TCP & UDP',
            sources: 'Sources',
            sourcesDescription:
              'IP addresses or networks such as 10.0.0.0/8. A network must have its host bits zeroed. Leave empty to match any source.',
            sourcesPlaceholder: 'e.g. 203.0.113.4 or 10.0.0.0/8',
            sourceFile: 'Source File',
            sourceFileDescription:
              'Path of a file in the server directory with one IP address or network per line, lines starting with # are ignored. Its entries are added to the sources above, and the node picks up edits to the file on its own.',
            sourceFilePlaceholder: 'e.g. firewall/allowed.txt',
            ports: 'Ports',
            portsDescription:
              'Allocation ports this rule applies to, as single ports or ranges like 25565-25570. Leave empty to match every allocation of the server.',
            portsPlaceholder: 'e.g. 25565 or 25565-25570',
            preview: 'Preview',
            sourcesCount: '{count} of {max} used',
            invalidSource: '{source} is not a valid IP address or network.',
            tooManySources: 'A rule can have at most {max} sources.',
            invalidPort: '{port} is not a valid port or port range.',
            tooManyPorts: 'A rule can cover at most {max} ports.',
          },
          toast: {
            saved: 'Firewall rules saved.',
            exported: 'Firewall rules exported.',
            imported: 'Firewall rules imported. Review them and save to apply them.',
            importCancelled: 'Import cancelled, your unsaved rules were kept.',
            parseFailed: 'Failed to parse that firewall rule file: {error}',
          },
          modal: {
            unsavedChanges: {
              title: 'Unsaved Changes',
              content: 'You have unsaved firewall rules. Leaving this page now discards them.',
            },
            importReplace: {
              title: 'Replace Unsaved Rules',
              content:
                'You have unsaved firewall rules. Importing replaces every rule with the ones from the file, and your unsaved changes are lost.',
            },
            createRule: {
              title: 'Create Firewall Rule',
            },
            editRule: {
              title: 'Edit Firewall Rule',
            },
            removeRule: {
              title: 'Confirm Rule Removal',
              content: 'Are you sure you want to remove this firewall rule?',
            },
          },
        },
        tunnel: {
          title: 'Connections',
          subtitle: 'Reach other servers directly, without going over the public internet.',
          empty: {
            title: 'Not on the Private Network',
            description:
              'Join to give this server a private address that the servers you connect it to can reach it on.',
            descriptionReadOnly: 'This server has no private address, so no other server can reach it privately.',
          },
          ports: {
            empty: 'No ports offered yet, so nothing can be reached on this server.',
          },
          outgoing: {
            empty: 'This server cannot reach any other server yet. Connect one to start the graph.',
          },
          button: {
            join: 'Join Private Network',
            leave: 'Leave Private Network',
            connect: 'Connect a Server',
            addPort: 'Add Port',
            offeredPorts: 'Offered Ports',
            rename: 'Change Hostname',
            editPorts: 'Edit Offered Ports',
            removeOutgoing: 'Stop Reaching This Server',
            removeIncoming: 'Stop This Server Reaching Us',
            grantOutgoing: 'Let This Server Reach It',
            grantIncoming: 'Let It Reach This Server',
          },
          canvas: {
            hint: 'Click a connection to turn that direction on or off. Drag to move around, hold Ctrl and scroll to zoom, or pinch on a touchscreen.',
            legend: {
              outbound: 'Outbound',
              inbound: 'Inbound',
            },
            edge: {
              outboundActive: 'This server reaches {server}. Click to stop it.',
              outboundInactive: 'This server cannot reach {server}. Click to allow it.',
              inboundActive: '{server} reaches this server. Click to stop it.',
              inboundInactive: '{server} cannot reach this server. Click to allow it.',
            },
            zoomIn: 'Zoom in',
            zoomOut: 'Zoom out',
            fit: 'Recentre',
          },
          node: {
            actions: 'Server actions',
            noPorts: 'Offers no ports, so nothing on it can be reached.',
            noPortsSelf: 'You offer no ports, so nothing on this server can be reached.',
            inboundOnly: 'Reaches this server. Nothing on it can be reached from here.',
            caption: {
              self: 'Other servers reach this one at',
              peer: 'This server reaches it at',
            },
          },
          tooltip: {
            nodeNotOnNetwork: 'The node this server runs on is not on the private network.',
          },
          alert: {
            nodeNotOnNetwork:
              'The node this server runs on is **not on the private network**, so it cannot join. Ask an administrator to enable it for the node.',
            nodeLeftNetwork:
              'The node this server runs on was **taken off the private network**, so none of its connections work. Ask an administrator to put the node back on.',
            bypassesFirewall:
              "Private connections do not pass through this server's firewall rules: the connection itself is the access grant. Every connection works in one direction only, so a server this one reaches cannot reach back unless that is granted separately.",
          },
          form: {
            name: 'Hostname',
            nameDescription:
              'Lowercase letters, digits and dashes, up to 63 characters. A server cannot reach two servers with the same hostname.',
            namePlaceholder: 'Leave empty to derive one from the server name',
            protocols: 'Protocols',
            serverDescription: 'Only servers already on the private network are listed.',
          },
          toast: {
            joined: 'Joined the private network.',
            left: 'Left the private network.',
            renamed: 'Hostname changed.',
            portsSaved: 'Offered ports saved.',
            connected: 'Server connected.',
            disconnected: 'Connection removed.',
          },
          modal: {
            join: {
              title: 'Join the Private Network',
              description:
                'Pick the hostname other servers will reach this one on. Other servers can use the same hostname as long as no server connects to both. You can change it later.',
            },
            rename: {
              title: 'Change Hostname',
              warning:
                'Connected servers pick the new hostname up within a minute, and nothing is disconnected. Anything still using the old one stops resolving, so update it there too - or use **{alias}.tunnel**, which never changes.',
            },
            ports: {
              title: 'Offered Ports',
              description: 'The ports connected servers may reach. Not limited to your allocations.',
              fromAllocations: "Add from this server's allocations",
              count: '{count} of {max} used',
              duplicate: 'The same port is listed more than once.',
            },
            connect: {
              title: 'Connect a Server',
              empty: 'No servers available. A server has to be on the private network before it can be connected.',
              outbound: 'This server reaches {server}',
              inbound: '{server} reaches this server',
              alreadyOn: 'Already connected in this direction.',
              collision: 'This server uses port {port} for its own allocations, so it can never reach {server} on it.',
              collisionReverse:
                '{server} uses port {port} for its own allocations, so it can never reach this server on it.',
              noPermission: 'You are not allowed to grant this from {server}.',
              noPermissionTo: 'You are not allowed to connect to {server}.',
              offersNothing: '{server} offers no ports yet, so there would be nothing to reach.',
              youOfferNothing: 'This server offers no ports yet, so there would be nothing for it to reach.',
              addPortTo: 'Offer on {server}',
              offersNothingAlert:
                '**{server}** offers no ports. Connecting would give you a hostname that resolves but refuses every connection. Someone with access to {server} has to offer a port first.',
            },
            disconnect: {
              title: 'Confirm Connection Removal',
              content: 'Are you sure you want to stop this server from reaching **{server}**?',
              contentIncoming: 'Are you sure you want to stop **{server}** from reaching this server?',
            },
            leave: {
              title: 'Confirm Leaving the Private Network',
              content:
                'This server loses its private address, its offered ports and every connection in both directions. Rejoining assigns a new address.',
            },
          },
        },
        startup: {
          empty: {
            title: 'No Startup Variables',
            description:
              'The egg this server runs on has no settings to change here, so the startup command runs as it is.',
          },
          title: 'Startup',
          variables: 'Variables',
          dockerImageDescription:
            'The Docker image used to run this server. This can be changed to use a different image.',
          dockerImageDescriptionCustom:
            'The Docker image used to run this server. This has been set by an administrator and cannot be changed.',
          startupCommandNoPermission: 'You do not have permission to change the startup command.',
          startupCommandLocked:
            'Custom startup commands are not allowed for this egg. Pick one of the predefined commands, or contact an administrator.',
          toast: {
            startupCommandUpdated: 'Startup command updated.',
            dockerImageUpdated: 'Docker image updated.',
            variablesUpdated: 'Variables updated.',
          },
          validation: {
            required: 'This variable is required.',
          },
          modal: {
            unsavedChanges: {
              title: 'Unsaved Changes',
              content:
                'You have unsaved changes to your startup variables. Are you sure you want to leave this page? If you leave, your changes will be lost.',
            },
          },
          predefinedStartupCommands: 'Predefined Startup Commands',
        },
        mounts: {
          title: 'Mounts',
          empty: {
            title: 'No Mounts',
            description:
              'No mounts are available for this server. Mounts are set up by an administrator, so ask them if you need access to one.',
          },
          table: {
            columns: {
              mounted: 'Mounted',
            },
          },
          button: {
            attach: 'Attach',
            detach: 'Detach',
          },
          modal: {
            attachMount: {
              title: 'Attach Mount',
              content: 'Do you want to attach **{name}** to `{target}`?',
              toast: {
                attached: '{name} has been mounted to your server.',
              },
            },
            detachMounts: {
              title: 'Detach Mounts',
              content: 'Do you want to detach **{mounts}** from this server?',
              alert: {
                skipped: '{mounts} will be skipped. Mounts that are not attached cannot be detached.',
              },
            },
            detachMount: {
              title: 'Detach Mount',
              content: 'Do you want to detach **{name}** from `{target}`?',
              toast: {
                detached: '{name} has been removed from your server.',
              },
            },
          },
        },
        devices: {
          title: 'Devices',
          empty: {
            title: 'No Devices',
            description:
              'No devices are available for this server. Devices are set up by an administrator, so ask them if you need access to one.',
          },
          table: {
            columns: {
              attached: 'Attached',
            },
          },
          button: {
            attach: 'Attach',
            detach: 'Detach',
          },
          modal: {
            attachDevice: {
              title: 'Attach Device',
              content: 'Do you want to attach **{name}** to `{target}`?',
              toast: {
                attached: '{name} has been attached to your server.',
              },
            },
            detachDevices: {
              title: 'Detach Devices',
              content: 'Do you want to detach **{devices}** from this server?',
              alert: {
                skipped: '{devices} will be skipped. Devices that are not attached cannot be detached.',
              },
            },
            detachDevice: {
              title: 'Detach Device',
              content: 'Do you want to detach **{name}** from `{target}`?',
              toast: {
                detached: '{name} has been removed from your server.',
              },
            },
          },
        },
        settings: {
          title: 'Settings',
          debugInformation: {
            title: 'Debug Information',
            form: {
              nodeName: 'Node (UUID)',
              locationName: 'Location (UUID)',
              serverUuid: 'Server UUID',
            },
          },
          rename: {
            title: 'Rename Server',
            toast: {
              renamed: 'Server renamed.',
            },
          },
          timezone: {
            title: 'Timezone',
            toast: {
              updated: 'Server timezone updated.',
            },
          },
          autokill: {
            title: 'Auto-Kill',
            form: {
              secondsUntilAutoKill: 'Seconds until auto-kill',
            },
            toast: {
              updated: 'Server auto-kill updated.',
            },
          },
          trash: {
            title: 'Trash',
            toast: {
              updated: 'Server trash settings updated.',
            },
          },
          autostart: {
            title: 'Auto-Start',
            form: {
              behavior: 'Behavior',
            },
            toast: {
              updated: 'Server auto-start behavior updated.',
            },
          },
          reinstall: {
            title: 'Reinstall Server',
            button: 'Reinstall Server',
            content:
              'Reinstalling your server will stop it, and then re-run the installation script that initially set it up. **Some files may be deleted or modified during this process, please back up your data before continuing.**',
            modal: {
              title: 'Reinstall Server',
              button: 'Reinstall',
              startOnCompletion: 'Start the server after the reinstall has finished',
              latestBackup: 'Latest backup:',
              noBackups: 'This server has no backups yet.',
              backupFirst: 'Create a backup first',
              backupFirstDescription: 'The reinstall starts once the backup has finished.',
              waitingForBackup: 'Waiting for the backup to finish...',
              backupFailed: 'The backup failed, so the server was not reinstalled.',
              truncateWarning:
                'Every file of this server is deleted before the installation script runs. This cannot be undone.',
              toast: {
                reinstalling: 'Reinstalling server...',
              },
            },
          },
        },
        activity: {
          title: 'Activity',
        },
      },
    },
  },
});

for (const [path, translations] of Object.entries(extensionTranslations ?? {})) {
  const identifier = path.split('/')[2];
  if (identifier === 'shared') continue;

  if (
    typeof translations === 'object' &&
    translations &&
    'default' in translations &&
    translations.default instanceof DefinedTranslations
  ) {
    translations.default.namespace = identifier.replaceAll('_', '.');
    baseTranslations.mergeFrom(translations.default);
  } else {
    console.error('Invalid frontend translations', identifier, translations);
  }
}

if (import.meta.env?.DEV) {
  console.debug('Initialized base translations', baseTranslations);
}

export default baseTranslations;
