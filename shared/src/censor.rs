use std::collections::HashMap;

fn walk_path(
    value: &mut serde_json::Value,
    segments: &[&str],
    prefix: &mut Vec<String>,
    leaf: &mut impl FnMut(&mut serde_json::Map<String, serde_json::Value>, &str, &[String]),
) {
    let serde_json::Value::Object(map) = value else {
        return;
    };
    let Some((segment, rest)) = segments.split_first() else {
        return;
    };

    let keys: Vec<String> = if *segment == "*" {
        map.keys().cloned().collect()
    } else if map.contains_key(*segment) {
        vec![segment.to_string()]
    } else {
        return;
    };

    for key in keys {
        prefix.push(key.clone());
        if rest.is_empty() {
            leaf(map, &key, prefix);
        } else if let Some(next) = map.get_mut(&key) {
            walk_path(next, rest, prefix, leaf);
        }
        prefix.pop();
    }
}

fn for_each_set(
    value: &mut serde_json::Value,
    paths: &[&str],
    mut leaf: impl FnMut(&mut serde_json::Map<String, serde_json::Value>, &str, &[String]),
) {
    for path in paths {
        let segments: Vec<&str> = path.split('.').collect();
        walk_path(
            value,
            &segments,
            &mut Vec::new(),
            &mut |map, key, concrete| {
                if map.get(key).is_some_and(|entry| !entry.is_null()) {
                    leaf(map, key, concrete);
                }
            },
        );
    }
}

/// Remove every non-null value at `paths` (dot separated, `*` matching every key of a map) and
/// return the concrete paths removed. A config sent back without them keeps them, since the daemons
/// apply updates as a JSON merge patch.
pub fn remove_paths(value: &mut serde_json::Value, paths: &[&str]) -> Vec<String> {
    let mut removed = Vec::new();
    for_each_set(value, paths, |map, key, concrete| {
        map.remove(key);
        removed.push(concrete.join("."));
    });

    removed
}

/// Replace every non-null value at `paths` with `true`, the way a set secret shows anywhere else.
pub fn redact_paths(value: &mut serde_json::Value, paths: &[&str]) {
    for_each_set(value, paths, |map, key, _| {
        map.insert(key.to_string(), serde_json::Value::Bool(true));
    });
}

/// The loggable form of submitted egg variables, where every value `is_visible` does not allow by
/// its environment variable shows as `true`, the way a set secret shows anywhere else.
pub fn redact_variables<'a>(
    variables: impl IntoIterator<Item = (&'a str, &'a str)>,
    is_visible: impl Fn(&str) -> bool,
) -> serde_json::Value {
    variables
        .into_iter()
        .map(|(env_variable, value)| {
            serde_json::json!({
                "env_variable": env_variable,
                "value": if is_visible(env_variable) {
                    serde_json::Value::from(value)
                } else {
                    serde_json::Value::Bool(true)
                },
            })
        })
        .collect()
}

/// Drop every variable missing from `viewable_variables` and show the ones it marks as secret as
/// `true`.
pub fn redact_variable_map(
    variables: &mut serde_json::Map<String, serde_json::Value>,
    viewable_variables: &HashMap<compact_str::CompactString, bool>,
) {
    variables.retain(
        |env_variable, value| match viewable_variables.get(env_variable.as_str()) {
            Some(secret) => {
                if *secret {
                    *value = serde_json::Value::Bool(true);
                }

                true
            }
            None => false,
        },
    );
}

/// The loggable form of a schedule action, where a literal startup variable value shows as `true`
/// unless its variable is known to be viewable and not secret.
pub fn redact_schedule_action(
    action: &wings_api::ScheduleActionInner,
    viewable_variables: &HashMap<compact_str::CompactString, bool>,
) -> Result<serde_json::Value, serde_json::Error> {
    let mut redacted = serde_json::to_value(action)?;

    if let wings_api::ScheduleActionInner::UpdateStartupVariable {
        env_variable,
        value: wings_api::ScheduleDynamicParameter::Raw(_),
        ..
    } = action
        && !matches!(
            env_variable,
            wings_api::ScheduleDynamicParameter::Raw(env_variable)
                if viewable_variables.get(env_variable) == Some(&false)
        )
    {
        redact_paths(&mut redacted, &["value"]);
    }

    Ok(redacted)
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    // remove_paths
    #[test]
    fn remove_paths_drops_set_values_at_wildcard_paths_and_reports_them() {
        let mut value = json!({
            "token": "abc",
            "registries": {
                "ghcr.io": { "username": "alice", "password": "p1" },
                "docker.io": { "username": "bob", "password": "p2" },
            },
            "headers": { "X-A": "1" },
            "name": "node",
        });

        let removed = remove_paths(&mut value, &["token", "registries.*.password", "headers.*"]);

        assert_eq!(
            value,
            json!({
                "registries": {
                    "ghcr.io": { "username": "alice" },
                    "docker.io": { "username": "bob" },
                },
                "headers": {},
                "name": "node",
            })
        );
        assert_eq!(
            removed,
            [
                "token",
                "registries.ghcr.io.password",
                "registries.docker.io.password",
                "headers.X-A",
            ]
        );
    }

    #[test]
    fn remove_paths_keeps_nulls_and_ignores_missing_or_non_object_paths() {
        let mut value = json!({
            "token": null,
            "registries": "not an object",
            "headers": { "X-A": null },
        });
        let expected = value.clone();

        let removed = remove_paths(
            &mut value,
            &[
                "token",
                "registries.*.password",
                "headers.*",
                "missing.deep.path",
            ],
        );

        assert_eq!(value, expected);
        assert!(removed.is_empty());
    }

    // redact_paths
    #[test]
    fn redact_paths_marks_set_values_true_and_leaves_nulls() {
        let mut value = json!({
            "token": "abc",
            "token_id": null,
            "remote_headers": { "Authorization": "Bearer x" },
            "debug": true,
        });

        redact_paths(&mut value, &["token", "token_id", "remote_headers.*"]);

        assert_eq!(
            value,
            json!({
                "token": true,
                "token_id": null,
                "remote_headers": { "Authorization": true },
                "debug": true,
            })
        );
    }

    // wings_api::SECRET_CONFIG_PATHS
    #[test]
    fn wings_secret_paths_cover_every_secret_and_keep_the_rest() {
        let mut config = json!({
            "token_id": "id",
            "token": "secret",
            "remote": "https://panel.example",
            "remote_headers": { "X-Auth": "h" },
            "docker": {
                "network": { "name": "pterodactyl_nw" },
                "registries": { "ghcr.io": { "username": "alice", "password": "p" } },
                "log_config": { "type": "local", "config": { "max-size": "5m" } },
            },
            "system": {
                "data": "/var/lib/pterodactyl/volumes",
                "backups": { "restic": { "repository": "/repo", "environment": { "RESTIC_PASSWORD": "r" } } },
            },
        });

        remove_paths(&mut config, wings_api::SECRET_CONFIG_PATHS);

        assert_eq!(
            config,
            json!({
                "remote": "https://panel.example",
                "remote_headers": {},
                "docker": {
                    "network": { "name": "pterodactyl_nw" },
                    "registries": { "ghcr.io": { "username": "alice" } },
                    "log_config": { "type": "local", "config": {} },
                },
                "system": {
                    "data": "/var/lib/pterodactyl/volumes",
                    "backups": { "restic": { "repository": "/repo", "environment": {} } },
                },
            })
        );
    }

    // db_agent_api::SECRET_CONFIG_PATHS
    #[test]
    fn db_agent_secret_paths_cover_every_secret_and_keep_the_rest() {
        let mut config = json!({
            "api": { "host": "0.0.0.0", "port": 8080, "token": "secret" },
            "database": { "url": "postgres://u:p@localhost/db", "max_connections": 5 },
            "docker": {
                "registries": { "ghcr.io": { "username": "alice", "password": "p" } },
                "log_config": { "type": "local", "config": { "max-size": "5m" } },
            },
        });

        remove_paths(&mut config, db_agent_api::SECRET_CONFIG_PATHS);

        assert_eq!(
            config,
            json!({
                "api": { "host": "0.0.0.0", "port": 8080 },
                "database": { "max_connections": 5 },
                "docker": {
                    "registries": { "ghcr.io": { "username": "alice" } },
                    "log_config": { "type": "local", "config": {} },
                },
            })
        );
    }

    // redact_variables
    #[test]
    fn redact_variables_keeps_visible_values_and_marks_the_rest_true() {
        let redacted = redact_variables(
            [
                ("RCON_PASSWORD", "hunter2"),
                ("VERSION", "1.21.4"),
                ("API_KEY", ""),
                ("MOTD", ""),
            ],
            |env_variable| matches!(env_variable, "VERSION" | "MOTD"),
        );

        assert_eq!(
            redacted,
            json!([
                { "env_variable": "RCON_PASSWORD", "value": true },
                { "env_variable": "VERSION", "value": "1.21.4" },
                { "env_variable": "API_KEY", "value": true },
                { "env_variable": "MOTD", "value": "" },
            ])
        );
    }

    fn viewable_variables() -> HashMap<compact_str::CompactString, bool> {
        HashMap::from([("VERSION".into(), false), ("RCON_PASSWORD".into(), true)])
    }

    // redact_variable_map
    #[test]
    fn redact_variable_map_hides_secrets_and_drops_non_viewable_variables() {
        let mut value = json!({
            "VERSION": "1.21.4",
            "RCON_PASSWORD": "hunter2",
            "HIDDEN": "internal",
        });

        redact_variable_map(value.as_object_mut().unwrap(), &viewable_variables());

        assert_eq!(value, json!({ "VERSION": "1.21.4", "RCON_PASSWORD": true }));
    }

    fn redacted_action(action: serde_json::Value) -> serde_json::Value {
        redact_schedule_action(
            &serde_json::from_value(action).unwrap(),
            &viewable_variables(),
        )
        .unwrap()
    }

    fn update_startup_variable(
        env_variable: serde_json::Value,
        value: serde_json::Value,
    ) -> serde_json::Value {
        json!({
            "type": "update_startup_variable",
            "ignore_failure": false,
            "env_variable": env_variable,
            "value": value,
        })
    }

    // redact_schedule_action
    #[test]
    fn redact_schedule_action_hides_literals_unless_the_target_is_known_to_be_public() {
        for env_variable in [
            json!("RCON_PASSWORD"),
            json!("HIDDEN"),
            json!({ "variable": "target" }),
        ] {
            assert_eq!(
                redacted_action(update_startup_variable(
                    env_variable.clone(),
                    json!("hunter2")
                )),
                update_startup_variable(env_variable, json!(true))
            );
        }
    }

    #[test]
    fn redact_schedule_action_keeps_public_literals_references_and_other_actions() {
        for action in [
            update_startup_variable(json!("VERSION"), json!("1.21.4")),
            update_startup_variable(json!("RCON_PASSWORD"), json!({ "variable": "generated" })),
            json!({ "type": "send_command", "ignore_failure": false, "command": "say hi" }),
        ] {
            assert_eq!(redacted_action(action.clone()), action);
        }
    }
}
