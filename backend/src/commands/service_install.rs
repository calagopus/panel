use clap::{Args, FromArgMatches, ValueEnum};
use colored::Colorize;
use std::path::Path;
use tokio::process::Command;

#[derive(ValueEnum, Clone, Default, PartialEq, Debug)]
pub enum InitSystem {
    #[default]
    Auto,
    Systemd,
    Openrc,
    Rcd,
}

#[derive(Args)]
pub struct ServiceInstallArgs {
    #[arg(
        short = 'o',
        long = "override",
        help = "set to true to override an existing service file"
    )]
    r#override: bool,

    #[arg(
        short = 'i',
        long = "init",
        help = "specify the init system to install for (systemd, openrc, rcd, or auto)",
        default_value = "auto"
    )]
    init: InitSystem,
}

fn generate_systemd_service(binary_path: &Path) -> String {
    format!(
        r#"[Unit]
Description=Calagopus Panel Daemon

[Service]
User=root
WorkingDirectory=/etc/calagopus
LimitNOFILE=4096
PIDFile=/run/calagopus-panel/daemon.pid
ExecStart={}
Restart=on-failure
StartLimitInterval=180
StartLimitBurst=30
RestartSec=5s

[Install]
WantedBy=multi-user.target
"#,
        binary_path.display()
    )
}

fn generate_openrc_service(binary_path: &Path) -> String {
    format!(
        r#"#!/sbin/openrc-run

description="Calagopus Panel Daemon"

command="{}"
supervisor="supervise-daemon"
pidfile="/run/calagopus-panel.pid"
directory="/etc/calagopus"
rc_ulimit="-n 4096"

respawn_delay=5
respawn_max=30
respawn_period=180

depend() {{
    need net
}}
"#,
        binary_path.display()
    )
}

fn generate_rcd_service(binary_path: &Path) -> String {
    format!(
        r#"#!/bin/sh

# PROVIDE: calagopus_panel
# REQUIRE: LOGIN NETWORKING
# KEYWORD: shutdown

. /etc/rc.subr

name="calagopus_panel"
desc="Calagopus Panel Daemon"
rcvar="calagopus_panel_enable"

load_rc_config $name

: ${{calagopus_panel_enable:="NO"}}
: ${{calagopus_panel_chdir:="/usr/local/etc/calagopus"}}

pidfile="/var/run/${{name}}.pid"
procname="/usr/sbin/daemon"
command="/usr/sbin/daemon"
command_args="-f -R 5 -S -T ${{name}} -P ${{pidfile}} {}"

run_rc_command "$1"
"#,
        binary_path.display()
    )
}

async fn run_command(args: &[&str]) -> Result<(), String> {
    let output = Command::new(args[0])
        .args(&args[1..])
        .output()
        .await
        .map_err(|err| err.to_string())?;

    if output.status.success() {
        Ok(())
    } else {
        Err(format!(
            "{} {}",
            output.status,
            String::from_utf8_lossy(&output.stderr).trim()
        ))
    }
}

pub struct ServiceInstallCommand;

impl shared::extensions::commands::CliCommand<ServiceInstallArgs> for ServiceInstallCommand {
    fn get_command(&self, command: clap::Command) -> clap::Command {
        command
    }

    fn get_executor(self) -> Box<shared::extensions::commands::ExecutorFunc> {
        Box::new(|env, arg_matches| {
            Box::pin(async move {
                let args = ServiceInstallArgs::from_arg_matches(&arg_matches)?;

                if !matches!(std::env::consts::OS, "linux" | "freebsd") {
                    eprintln!(
                        "{}",
                        "this command is only available on Linux and FreeBSD".red()
                    );
                    return Ok(1);
                }

                let binary = match std::env::current_exe() {
                    Ok(path) => path,
                    Err(_) => {
                        eprintln!("{}", "failed to get current executable path".red());
                        return Ok(1);
                    }
                };

                let mut init_system = args.init.clone();
                if init_system == InitSystem::Auto {
                    if Path::new("/run/systemd/system").exists() {
                        init_system = InitSystem::Systemd;
                    } else if Path::new("/run/openrc").exists()
                        || Path::new("/sbin/openrc-run").exists()
                    {
                        init_system = InitSystem::Openrc;
                    } else if std::env::consts::OS == "freebsd" {
                        init_system = InitSystem::Rcd;
                    } else {
                        eprintln!("{}", "could not auto-detect init system, please specify explicitly via --init".red());
                        return Ok(1);
                    }
                }

                match init_system {
                    InitSystem::Systemd => {
                        if tokio::fs::metadata("/etc/systemd/system").await.is_err() {
                            eprintln!("{}", "systemd directory does not exist".red());
                            return Ok(1);
                        }

                        let service_path = Path::new("/etc/systemd/system/calagopus-panel.service");
                        if tokio::fs::metadata(service_path).await.is_ok() && !args.r#override {
                            eprintln!("{}", "service file already exists".red());
                            return Ok(1);
                        }

                        let service_content = generate_systemd_service(&binary);

                        match tokio::fs::write(service_path, service_content).await {
                            Ok(_) => {
                                println!("systemd service file created successfully");

                                if let Err(err) = run_command(&["systemctl", "daemon-reload"]).await
                                {
                                    eprintln!("{}: {err}", "failed to reload systemd".red());
                                    return Ok(1);
                                }

                                println!("systemd reloaded successfully");

                                let enable_command: &[&str] = if env.is_some() {
                                    &["systemctl", "enable", "--now", "calagopus-panel.service"]
                                } else {
                                    &["systemctl", "enable", "calagopus-panel.service"]
                                };
                                if let Err(err) = run_command(enable_command).await {
                                    eprintln!("{}: {err}", "failed to enable service".red());
                                    return Ok(1);
                                }

                                if env.is_some() {
                                    println!("service enabled on startup and started");
                                } else {
                                    println!("service enabled on startup");
                                }
                            }
                            Err(err) => {
                                eprintln!("{}: {err}", "failed to write service file".red());
                                return Ok(1);
                            }
                        }
                    }
                    InitSystem::Openrc | InitSystem::Rcd => {
                        let (
                            service_dir,
                            service_name,
                            service_content,
                            enable_command,
                            start_command,
                        ): (_, _, _, &[&str], &[&str]) = if init_system == InitSystem::Openrc {
                            (
                                "/etc/init.d",
                                "calagopus-panel",
                                generate_openrc_service(&binary),
                                &["rc-update", "add", "calagopus-panel", "default"],
                                &["rc-service", "calagopus-panel", "start"],
                            )
                        } else {
                            (
                                "/usr/local/etc/rc.d",
                                "calagopus-panel",
                                generate_rcd_service(&binary),
                                &["sysrc", "calagopus_panel_enable=YES"],
                                &["service", "calagopus-panel", "restart"],
                            )
                        };

                        if tokio::fs::metadata(service_dir).await.is_err() {
                            eprintln!(
                                "{}",
                                format!("{service_dir} directory does not exist").red()
                            );
                            return Ok(1);
                        }

                        let service_path = Path::new(service_dir).join(service_name);
                        if tokio::fs::metadata(&service_path).await.is_ok() && !args.r#override {
                            eprintln!("{}", "service file already exists".red());
                            return Ok(1);
                        }

                        match tokio::fs::write(&service_path, service_content).await {
                            Ok(_) => {
                                println!(
                                    "service file {} created successfully",
                                    service_path.display()
                                );

                                #[cfg(unix)]
                                if let Ok(meta) = tokio::fs::metadata(&service_path).await {
                                    let mut perms = meta.permissions();
                                    std::os::unix::fs::PermissionsExt::set_mode(&mut perms, 0o755);

                                    if let Err(err) =
                                        tokio::fs::set_permissions(&service_path, perms).await
                                    {
                                        eprintln!(
                                            "{}: {err}",
                                            "failed to make service script executable".red()
                                        );
                                        return Ok(1);
                                    }
                                }

                                if let Err(err) = run_command(enable_command).await {
                                    eprintln!("{}: {err}", "failed to enable service".red());
                                    return Ok(1);
                                }

                                if env.is_some() {
                                    if let Err(err) = run_command(start_command).await {
                                        eprintln!("{}: {err}", "failed to start service".red());
                                        return Ok(1);
                                    }
                                    println!("service enabled on startup and started");
                                } else {
                                    println!("service enabled on startup");
                                }
                            }
                            Err(err) => {
                                eprintln!("{}: {err}", "failed to write service file".red());
                                return Ok(1);
                            }
                        }
                    }
                    InitSystem::Auto => unreachable!(),
                }

                Ok(0)
            })
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rcd_service_keeps_shell_variables() {
        let script = generate_rcd_service(Path::new("/usr/local/bin/calagopus-panel"));

        assert!(script.contains(r#": ${calagopus_panel_chdir:="/usr/local/etc/calagopus"}"#));
        assert!(script.contains(
            r#"command_args="-f -R 5 -S -T ${name} -P ${pidfile} /usr/local/bin/calagopus-panel""#
        ));
    }
}
