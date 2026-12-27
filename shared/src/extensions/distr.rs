use anyhow::Context;
use ignore::gitignore::GitignoreBuilder;
use serde::{Deserialize, Serialize};
use std::{
    collections::BTreeMap,
    io::{Read, Write},
    path::Path,
    sync::Arc,
};
use utoipa::ToSchema;
use zip::write::FileOptions;

pub const MINIMUM_PANEL_VERSION: semver::Version = semver::Version::new(1, 1, 0);

#[derive(Debug)]
pub enum PanelVersionError {
    Incompatible {
        required: semver::VersionReq,
        target: semver::Version,
    },
    AllowsOutdated {
        required: semver::VersionReq,
    },
}

impl std::fmt::Display for PanelVersionError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            Self::Incompatible { required, target } => write!(
                f,
                "requires panel version {required} but panel version {target} is incompatible"
            ),
            Self::AllowsOutdated { required } => write!(
                f,
                "declares panel version requirement {required} which allows panel versions older than {MINIMUM_PANEL_VERSION}"
            ),
        }
    }
}

impl std::error::Error for PanelVersionError {}

#[derive(Clone, ToSchema, Deserialize, Serialize)]
pub struct MetadataToml {
    pub package_name: String,
    pub name: String,
    #[schema(value_type = String)]
    pub panel_version: semver::VersionReq,

    pub license_text: Option<String>,
}

impl MetadataToml {
    /// Get the package identifier for this extension.
    /// This is derived from the package name by replacing `.` with `_`.
    ///
    /// Example: `com.example.myextension` becomes `com_example_myextension`.
    #[inline]
    pub fn get_package_identifier(&self) -> String {
        Self::convert_package_name_to_identifier(&self.package_name)
    }

    /// Convert a package name to an identifier by replacing `.` with `_`.
    ///
    /// Example: `com.example.myextension` becomes `com_example_myextension`.
    #[inline]
    pub fn convert_package_name_to_identifier(package_name: &str) -> String {
        package_name.replace('.', "_")
    }

    /// Validate that a package identifier matches the same constraints as the package name
    /// validation in `ExtensionDistrFile::validate`, but with `_` instead of `.` as the separator.
    #[inline]
    pub fn is_valid_package_identifier(identifier: &str) -> bool {
        let mut segments = identifier.split('_');
        let tld = segments.next();
        let author = segments.next();
        let ident = segments.next();

        if segments.next().is_some() {
            return false;
        }

        let Some(tld) = tld else { return false };
        let Some(author) = author else { return false };
        let Some(ident) = ident else { return false };

        if !(2..=6).contains(&tld.len()) {
            return false;
        }
        if !(3..=30).contains(&author.len()) {
            return false;
        }
        if !(4..=30).contains(&ident.len()) {
            return false;
        }

        if !tld.chars().all(|c| c.is_ascii_lowercase()) {
            return false;
        }
        if !author
            .chars()
            .all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == '-')
        {
            return false;
        }
        if !ident
            .chars()
            .all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == '-')
        {
            return false;
        }

        true
    }

    /// Convert an identifier to a package name by replacing `_` with `.`.
    ///
    /// Example: `com_example_myextension` becomes `com.example.myextension`.
    #[inline]
    pub fn convert_identifier_to_package_name(identifier: &str) -> String {
        identifier.replace('_', ".")
    }

    /// Check the extension's `panel_version` requirement. Extensions whose requirement
    /// admits panel versions older than [`MINIMUM_PANEL_VERSION`] are always declined;
    /// compatibility with `target` (the panel version the extension is built into,
    /// which is not necessarily the running one) is checked when it is given.
    pub fn check_panel_version(
        &self,
        target: Option<&semver::Version>,
    ) -> Result<(), PanelVersionError> {
        let excludes_outdated = self.panel_version.comparators.iter().any(|comparator| {
            let lower_bound = match comparator.op {
                semver::Op::Exact
                | semver::Op::Greater
                | semver::Op::GreaterEq
                | semver::Op::Tilde
                | semver::Op::Caret
                | semver::Op::Wildcard => semver::Version {
                    major: comparator.major,
                    minor: comparator.minor.unwrap_or(0),
                    patch: comparator.patch.unwrap_or(0),
                    pre: comparator.pre.clone(),
                    build: semver::BuildMetadata::EMPTY,
                },
                _ => return false,
            };

            lower_bound >= MINIMUM_PANEL_VERSION
        });

        if !excludes_outdated {
            return Err(PanelVersionError::AllowsOutdated {
                required: self.panel_version.clone(),
            });
        }

        if let Some(target) = target
            && !self.panel_version.matches(target)
        {
            return Err(PanelVersionError::Incompatible {
                required: self.panel_version.clone(),
                target: target.clone(),
            });
        }

        Ok(())
    }
}

pub fn running_panel_version() -> semver::Version {
    crate::VERSION
        .parse()
        .expect("CARGO_PKG_VERSION is valid semver")
}

#[derive(Clone, Deserialize, Serialize)]
pub struct CargoPackage {
    pub description: String,
    pub authors: Vec<String>,
    pub version: semver::Version,
}

#[derive(Clone, Deserialize, Serialize)]
pub struct CargoToml {
    pub package: CargoPackage,
    pub dependencies: BTreeMap<String, toml::Value>,
}

#[derive(Clone, Deserialize, Serialize)]
pub struct PackageJson {
    pub dependencies: BTreeMap<String, String>,
}

#[derive(Clone)]
pub struct ExtensionMigration {
    pub id: uuid::Uuid,
    pub name: String,
    pub date: chrono::DateTime<chrono::Utc>,
    pub sql: String,
    pub sql_down: String,
}

impl ExtensionMigration {
    pub fn from_directory_raw(
        path: &Path,
        extension_identifier: &str,
        mut content_up_raw: impl std::io::Read,
        mut content_down_raw: impl std::io::Read,
    ) -> Result<Self, std::io::Error> {
        let mut content_up = String::new();
        content_up_raw.read_to_string(&mut content_up)?;

        let mut content_down = String::new();
        content_down_raw.read_to_string(&mut content_down)?;

        let name = path
            .file_name()
            .ok_or_else(|| {
                std::io::Error::new(
                    std::io::ErrorKind::InvalidData,
                    format!(
                        "invalid migration directory name `{}`: unable to extract directory name.",
                        path.display()
                    ),
                )
            })?
            .to_string_lossy()
            .to_string();

        if !name.chars().all(|c| c.is_ascii_alphanumeric() || c == '_') {
            return Err(std::io::Error::new(
                std::io::ErrorKind::InvalidData,
                format!(
                    "invalid migration directory name `{}`: must be ASCII and contain only alphanumeric characters or underscores.",
                    path.display()
                ),
            ));
        }

        let date = name
            .split('_')
            .next()
            .and_then(|date_str| {
                chrono::NaiveDateTime::parse_from_str(date_str, "%Y%m%d%H%M%S")
                    .ok()
                    .map(|ndt| ndt.and_utc())
            })
            .ok_or_else(|| {
                std::io::Error::new(
                    std::io::ErrorKind::InvalidData,
                    format!(
                        "invalid migration directory name `{}`: unable to parse date from directory name. expected format `yyyymmddhhmmss_description/`.",
                        path.display()
                    ),
                )
            })?;

        let xxh3 = xxhash_rust::xxh3::xxh3_128(
            format!(
                "{}:{}:{}",
                extension_identifier,
                name,
                date.timestamp_millis()
            )
            .as_bytes(),
        );
        let id = uuid::Builder::from_u128(xxh3)
            .with_variant(uuid::Variant::RFC4122)
            .with_version(uuid::Version::Custom)
            .into_uuid();

        Ok(Self {
            id,
            name,
            date,
            sql: content_up,
            sql_down: content_down,
        })
    }
}

#[derive(Clone)]
pub struct ExtensionDistrFile {
    zip: zip::ZipArchive<Arc<std::fs::File>>,

    pub metadata_toml: MetadataToml,
    pub cargo_toml: CargoToml,
    pub package_json: PackageJson,
}

impl ExtensionDistrFile {
    pub fn parse_from_reader(file: std::fs::File) -> Result<Self, anyhow::Error> {
        let mut zip = zip::ZipArchive::new(Arc::new(file)).map_err(|_| {
            anyhow::anyhow!(
                "the uploaded file is not a zip archive. Regex extensions are installed from `.c7s.zip` files."
            )
        })?;

        if zip.index_for_name("Metadata.toml").is_none() {
            return Err(Self::missing_metadata_error(&zip));
        }

        let metadata_toml: MetadataToml = toml::from_slice(&Self::read_archive_file(
            &mut zip,
            "Metadata.toml",
        )?)
        .map_err(|err| {
            anyhow::anyhow!("unable to parse `Metadata.toml` in Regex extension archive: {err}")
        })?;

        let cargo_toml: CargoToml =
            toml::from_slice(&Self::read_archive_file(&mut zip, "backend/Cargo.toml")?).map_err(
                |err| {
                    anyhow::anyhow!(
                        "unable to parse `backend/Cargo.toml` in Regex extension archive: {err}"
                    )
                },
            )?;

        let package_json: PackageJson =
            serde_json::from_slice(&Self::read_archive_file(&mut zip, "frontend/package.json")?)
                .map_err(|err| {
                    anyhow::anyhow!(
                        "unable to parse `frontend/package.json` in Regex extension archive: {err}"
                    )
                })?;

        let mut this = Self {
            zip,
            metadata_toml,
            cargo_toml,
            package_json,
        };
        this.validate()?;

        Ok(this)
    }

    fn read_archive_file(
        zip: &mut zip::ZipArchive<Arc<std::fs::File>>,
        name: &str,
    ) -> Result<Vec<u8>, anyhow::Error> {
        let mut file = zip.by_name(name).map_err(|_| {
            anyhow::anyhow!("unable to find file `{name}` in Regex extension archive.")
        })?;
        let mut bytes = vec![0; file.size() as usize];
        file.read_exact(&mut bytes)?;

        Ok(bytes)
    }

    fn missing_metadata_error(zip: &zip::ZipArchive<Arc<std::fs::File>>) -> anyhow::Error {
        let names = zip.file_names().flatten().collect::<Vec<_>>();

        if let Some(inner) = names
            .iter()
            .find(|name| name.to_ascii_lowercase().ends_with(".zip"))
        {
            return anyhow::anyhow!(
                "this archive contains `{inner}` instead of the extension itself. extensions are often downloaded as a zip inside a zip, so extract the downloaded file first and upload `{inner}` from inside it."
            );
        }

        if let Some(folder) = names
            .iter()
            .find_map(|name| name.strip_suffix("/Metadata.toml"))
        {
            return anyhow::anyhow!(
                "the extension files are inside the `{folder}/` folder of this archive, but `Metadata.toml` must be at the top level. upload the original `.c7s.zip` file instead of a re-packed one."
            );
        }

        anyhow::anyhow!(
            "unable to find `Metadata.toml` in the uploaded archive, so it is not a Regex extension. if you downloaded a zip that contains another zip, extract it first and upload the `.c7s.zip` file from inside it."
        )
    }

    pub fn extract_backend(&mut self, path: impl AsRef<Path>) -> Result<(), anyhow::Error> {
        let filesystem = crate::cap::CapFilesystem::new_sync(path.as_ref())?;

        let mut i = 0;
        while let Ok(mut entry) = self.zip.by_index(i) {
            i += 1;

            if !entry.name()?.starts_with("backend/") {
                continue;
            }

            let clean_path = match entry.enclosed_name() {
                Some(clean_path) => clean_path,
                None => continue,
            };
            let clean_path = match clean_path.strip_prefix("backend/") {
                Ok(clean_path) => clean_path,
                Err(_) => continue,
            };

            if entry.is_dir() {
                filesystem.create_dir_all(clean_path)?;
            } else if entry.is_file() {
                let mut file = filesystem.create(clean_path)?;

                std::io::copy(&mut entry, &mut file)?;
                file.flush()?;
                file.sync_all()?;
            }
        }

        filesystem.write(
            "Metadata.toml",
            toml::to_string_pretty(&self.metadata_toml)?.into_bytes(),
        )?;

        Ok(())
    }

    pub fn extract_frontend(&mut self, path: impl AsRef<Path>) -> Result<(), anyhow::Error> {
        let filesystem = crate::cap::CapFilesystem::new_sync(path.as_ref())?;

        let mut i = 0;
        while let Ok(mut entry) = self.zip.by_index(i) {
            i += 1;

            if !entry.name()?.starts_with("frontend/") {
                continue;
            }

            let clean_path = match entry.enclosed_name() {
                Some(clean_path) => clean_path,
                None => continue,
            };
            let clean_path = match clean_path.strip_prefix("frontend/") {
                Ok(clean_path) => clean_path,
                Err(_) => continue,
            };

            if entry.is_dir() {
                filesystem.create_dir_all(clean_path)?;
            } else if entry.is_file() {
                let mut file = filesystem.create(clean_path)?;

                std::io::copy(&mut entry, &mut file)?;
                file.flush()?;
                file.sync_all()?;
            }
        }

        Ok(())
    }

    pub fn has_migrations(&mut self) -> bool {
        self.zip.by_name("migrations/").is_ok()
    }

    pub fn extract_migrations(&mut self, path: impl AsRef<Path>) -> Result<(), anyhow::Error> {
        let filesystem = crate::cap::CapFilesystem::new_sync(path.as_ref())?;

        let mut i = 0;
        while let Ok(mut entry) = self.zip.by_index(i) {
            i += 1;

            if !entry.name()?.starts_with("migrations/") {
                continue;
            }

            let clean_path = match entry.enclosed_name() {
                Some(clean_path) => clean_path,
                None => continue,
            };
            let clean_path = match clean_path.strip_prefix("migrations/") {
                Ok(clean_path) => clean_path,
                Err(_) => continue,
            };

            if entry.is_dir() {
                filesystem.create_dir_all(clean_path)?;
            } else if entry.is_file() {
                let mut file = filesystem.create(clean_path)?;

                std::io::copy(&mut entry, &mut file)?;
                file.flush()?;
                file.sync_all()?;
            }
        }

        Ok(())
    }

    pub fn get_migrations(&mut self) -> Result<Vec<ExtensionMigration>, anyhow::Error> {
        let mut migrations = Vec::new();

        let mut migration_dirs = Vec::new();
        let mut i = 0;
        while let Ok(entry) = self.zip.by_index(i) {
            i += 1;

            let entry_name = entry.name()?.to_string();
            if entry_name.starts_with("migrations/")
                && entry_name.ends_with("/up.sql")
                && !entry.is_dir()
                && let Some(dir_name) = entry_name
                    .strip_prefix("migrations/")
                    .and_then(|s| s.strip_suffix("/up.sql"))
            {
                migration_dirs.push(dir_name.to_string());
            }
        }

        for dir_name in migration_dirs {
            let up_path = Path::new("migrations").join(&dir_name).join("up.sql");
            let down_path = Path::new("migrations").join(&dir_name).join("down.sql");

            let mut up_entry = self.zip.by_path(&up_path)?;
            let mut up_bytes = vec![0; up_entry.size() as usize];
            up_entry.read_exact(&mut up_bytes)?;
            drop(up_entry);

            let mut down_entry = self.zip.by_path(&down_path)?;
            let mut down_bytes = vec![0; down_entry.size() as usize];
            down_entry.read_exact(&mut down_bytes)?;
            drop(down_entry);

            let dir_path = Path::new(&dir_name);

            migrations.push(ExtensionMigration::from_directory_raw(
                dir_path,
                &self.metadata_toml.get_package_identifier(),
                &up_bytes[..],
                &down_bytes[..],
            )?);
        }

        Ok(migrations)
    }

    pub fn validate(&mut self) -> Result<(), anyhow::Error> {
        const MUST_EXIST_DIRECTORIES: &[&str] =
            &["backend/", "backend/src/", "frontend/", "frontend/src/"];
        const MUST_EXIST_FILES: &[&str] = &[
            "Metadata.toml",
            "backend/Cargo.toml",
            "backend/src/lib.rs",
            "frontend/package.json",
        ];

        let mut package_segments = self.metadata_toml.package_name.split('.');
        let tld_segment = package_segments.next().ok_or_else(|| {
            anyhow::anyhow!(
                "invalid package name in Regex extension archive. (too few segments, expected 3)"
            )
        })?;
        let author_segment = package_segments.next().ok_or_else(|| {
            anyhow::anyhow!(
                "invalid package name in Regex extension archive. (too few segments, expected 3)"
            )
        })?;
        let identifier_segment = package_segments.next().ok_or_else(|| {
            anyhow::anyhow!(
                "invalid package name in Regex extension archive. (too few segments, expected 3)"
            )
        })?;

        if package_segments.next().is_some() {
            return Err(anyhow::anyhow!(
                "invalid package name in Regex extension archive. (too many segments, expected 3)"
            ));
        }

        if tld_segment.len() < 2 || tld_segment.len() > 6 {
            return Err(anyhow::anyhow!(
                "invalid tld segment `{}` in Regex extension archive package name.",
                tld_segment
            ));
        }

        if author_segment.len() < 3 || author_segment.len() > 30 {
            return Err(anyhow::anyhow!(
                "invalid author segment `{}` in Regex extension archive package name.",
                author_segment
            ));
        }

        if identifier_segment.len() < 4 || identifier_segment.len() > 30 {
            return Err(anyhow::anyhow!(
                "invalid identifier segment `{}` in Regex extension archive package name.",
                identifier_segment
            ));
        }

        for c in tld_segment.chars() {
            if !c.is_ascii_lowercase() {
                return Err(anyhow::anyhow!(
                    "invalid character `{c}` in tld segment of Regex extension archive package name."
                ));
            }
        }

        for c in author_segment.chars() {
            if !c.is_ascii_lowercase() && !c.is_ascii_digit() && c != '-' {
                return Err(anyhow::anyhow!(
                    "invalid character `{c}` in author segment of Regex extension archive package name."
                ));
            }
        }

        for c in identifier_segment.chars() {
            if !c.is_ascii_lowercase() && !c.is_ascii_digit() && c != '-' {
                return Err(anyhow::anyhow!(
                    "invalid character `{c}` in identifier segment of Regex extension archive package name."
                ));
            }
        }

        for dir in MUST_EXIST_DIRECTORIES {
            if self.zip.by_name(dir).ok().is_none_or(|e| !e.is_dir()) {
                return Err(anyhow::anyhow!(
                    "unable to find directory `{dir}` in Regex extension archive."
                ));
            }
        }

        for file in MUST_EXIST_FILES {
            if self.zip.by_name(file).ok().is_none_or(|e| !e.is_file()) {
                return Err(anyhow::anyhow!(
                    "unable to find file `{file}` in Regex extension archive."
                ));
            }
        }

        if self.zip.by_name("frontend/src/index.ts").is_err()
            && self.zip.by_name("frontend/src/index.tsx").is_err()
        {
            return Err(anyhow::anyhow!(
                "unable to find file `frontend/src/index.ts` or `frontend/src/index.tsx` in Regex extension archive."
            ));
        }

        {
            let mut lib = self.zip.by_name("backend/src/lib.rs")?;
            let mut lib_string = String::new();
            lib_string.reserve_exact(lib.size() as usize);
            lib.read_to_string(&mut lib_string)?;
            drop(lib);

            if !lib_string.contains("pub struct ExtensionStruct") {
                return Err(anyhow::anyhow!(
                    "unable to find `pub struct ExtensionStruct` in Regex extension archive backend/src/lib.rs."
                ));
            }
        }

        {
            let mut index = if let Ok(index) = self.zip.by_name("frontend/src/index.ts") {
                index
            } else {
                self.zip.by_name("frontend/src/index.tsx")?
            };
            let mut index_string = String::new();
            index_string.reserve_exact(index.size() as usize);
            index.read_to_string(&mut index_string)?;
            drop(index);

            if !index_string.contains("export default ") {
                return Err(anyhow::anyhow!(
                    "unable to find `export default ` in Regex extension archive frontend/src/index.ts."
                ));
            }
        }

        if self.has_migrations()
            && let Err(err) = self.get_migrations()
        {
            return Err(anyhow::anyhow!(
                "unable to parse migrations in Regex extension archive. make sure they are formatted as directories `20260125115245_xxx_xxx/` containing `up.sql` and `down.sql`. {err}"
            ));
        }

        Ok(())
    }

    #[inline]
    pub fn total_size(&self) -> u128 {
        self.zip.decompressed_size().unwrap_or_default()
    }
}

pub struct SlimExtensionDistrFile {
    pub metadata_toml: MetadataToml,
    pub cargo_toml: CargoToml,
    pub package_json: PackageJson,
}

impl SlimExtensionDistrFile {
    pub fn parse_from_directory(path: impl AsRef<Path>) -> Result<Vec<Self>, anyhow::Error> {
        let filesystem = crate::cap::CapFilesystem::new_sync(path.as_ref())?;
        let mut results = Vec::new();

        let mut dir = filesystem.read_dir("backend-extensions")?;
        while let Some(Ok((file_type, name))) = dir.next_entry() {
            if !file_type.is_dir() || name == "internal-list" {
                continue;
            }

            let metadata_toml = filesystem.read_to_string(
                Path::new("backend-extensions")
                    .join(&name)
                    .join("Metadata.toml"),
                usize::MAX,
            )?;
            let metadata_toml: MetadataToml = toml::from_str(&metadata_toml)?;

            let cargo_toml = filesystem.read_to_string(
                Path::new("backend-extensions")
                    .join(&name)
                    .join("Cargo.toml"),
                usize::MAX,
            )?;
            let cargo_toml: CargoToml = toml::from_str(&cargo_toml)?;

            let package_json = filesystem.read_to_string(
                Path::new("frontend/extensions")
                    .join(&name)
                    .join("package.json"),
                usize::MAX,
            )?;
            let package_json: PackageJson = serde_json::from_str(&package_json)?;

            results.push(Self {
                metadata_toml,
                cargo_toml,
                package_json,
            });
        }

        Ok(results)
    }
}

pub struct ExtensionDistrFileBuilder {
    zip: zip::ZipWriter<std::fs::File>,
    wrote_backend: bool,
    wrote_frontend: bool,
    wrote_migrations: bool,
}

impl ExtensionDistrFileBuilder {
    pub fn new(file: std::fs::File) -> Self {
        Self {
            zip: zip::ZipWriter::new(file),
            wrote_backend: false,
            wrote_frontend: false,
            wrote_migrations: false,
        }
    }

    pub fn add_backend(mut self, path: impl AsRef<Path>) -> Result<Self, anyhow::Error> {
        if self.wrote_backend {
            return Err(anyhow::anyhow!(
                "Cannot write backend, it has already been written."
            ));
        }

        let filesystem = crate::cap::CapFilesystem::new_sync(path.as_ref())?;

        let metadata_toml = filesystem
            .read_to_string("Metadata.toml", usize::MAX)
            .context("Failed to read Metadata.toml from backend extension directory.")?;
        self.zip
            .start_file("Metadata.toml", FileOptions::<()>::default())?;
        self.zip.write_all(metadata_toml.as_bytes())?;

        self.zip.add_directory(
            "backend",
            FileOptions::<()>::default().compression_level(Some(9)),
        )?;

        // Respect the extension's own `.gitignore` and never bundle the git
        // directory, the generated `Metadata.toml`, or the co-located frontend
        // code and database migrations (exported separately).
        let mut ignore_builder = GitignoreBuilder::new(path.as_ref());
        ignore_builder.add(path.as_ref().join(".gitignore"));
        ignore_builder
            .add_line(None, ".git/")?
            .add_line(None, "Metadata.toml")?
            .add_line(None, "/frontend/")?
            .add_line(None, "/migrations/")?;
        let ignored = &[ignore_builder.build()?];

        let mut walker = filesystem.walk_dir(path)?.with_ignored(ignored);
        while let Some(Ok(entry)) = walker.next_entry() {
            let metadata = filesystem.metadata(&entry.path)?;
            let virtual_path = Path::new("backend").join(&entry.path);
            let virtual_path = virtual_path.to_string_lossy();
            // zip entry names use forward slashes, but Windows joins with `\`
            #[cfg(windows)]
            let virtual_path = virtual_path.replace('\\', "/");

            let options: FileOptions<()> = FileOptions::default().compression_level(Some(9));

            if metadata.is_dir() {
                self.zip.add_directory(&*virtual_path, options)?;
            } else if metadata.is_file() {
                self.zip.start_file(&*virtual_path, options)?;

                let mut reader = filesystem.open(&entry.path)?;
                std::io::copy(&mut reader, &mut self.zip)?;
            }
        }

        self.wrote_backend = true;

        Ok(self)
    }

    pub fn add_frontend(mut self, path: impl AsRef<Path>) -> Result<Self, anyhow::Error> {
        if self.wrote_frontend {
            return Err(anyhow::anyhow!(
                "Cannot write frontend, it has already been written."
            ));
        }

        let filesystem = crate::cap::CapFilesystem::new_sync(path.as_ref())?;

        self.zip.add_directory(
            "frontend",
            FileOptions::<()>::default().compression_level(Some(9)),
        )?;

        // Respect the extension's own `.gitignore` and never bundle the git
        // directory, node_modules, or the `tsconfig.json` generated on install
        // to make editors resolve the panel's TypeScript config.
        let mut ignore_builder = GitignoreBuilder::new(path.as_ref());
        ignore_builder.add(path.as_ref().join(".gitignore"));
        // `node_modules` is matched without a trailing slash so a leftover
        // symlink from an older install (reported as a non-directory) is
        // excluded too, not just the directory pnpm creates.
        ignore_builder
            .add_line(None, ".git/")?
            .add_line(None, "node_modules")?
            .add_line(None, "/tsconfig.json")?;
        let ignored = &[ignore_builder.build()?];

        let mut walker = filesystem.walk_dir(path)?.with_ignored(ignored);
        while let Some(Ok(entry)) = walker.next_entry() {
            let metadata = filesystem.metadata(&entry.path)?;
            let virtual_path = Path::new("frontend").join(&entry.path);
            let virtual_path = virtual_path.to_string_lossy();
            // zip entry names use forward slashes, but Windows joins with `\`
            #[cfg(windows)]
            let virtual_path = virtual_path.replace('\\', "/");

            let options: FileOptions<()> = FileOptions::default().compression_level(Some(9));

            if metadata.is_dir() {
                self.zip.add_directory(&*virtual_path, options)?;
            } else if metadata.is_file() {
                self.zip.start_file(&*virtual_path, options)?;

                let mut reader = filesystem.open(&entry.path)?;
                std::io::copy(&mut reader, &mut self.zip)?;
            }
        }

        self.wrote_frontend = true;

        Ok(self)
    }

    pub fn add_migrations(mut self, path: impl AsRef<Path>) -> Result<Self, anyhow::Error> {
        if self.wrote_migrations {
            return Err(anyhow::anyhow!(
                "Cannot write migrations, they have already been written."
            ));
        }

        let filesystem = crate::cap::CapFilesystem::new_sync(path.as_ref())?;

        self.zip.add_directory(
            "migrations",
            FileOptions::<()>::default().compression_level(Some(9)),
        )?;

        // Respect the extension's own `.gitignore` and never bundle the git directory.
        let mut ignore_builder = GitignoreBuilder::new(path.as_ref());
        ignore_builder.add(path.as_ref().join(".gitignore"));
        ignore_builder.add_line(None, ".git/")?;
        let ignored = &[ignore_builder.build()?];

        let mut walker = filesystem.walk_dir(path)?.with_ignored(ignored);
        while let Some(Ok(entry)) = walker.next_entry() {
            let metadata = filesystem.metadata(&entry.path)?;
            let virtual_path = Path::new("migrations").join(&entry.path);
            let virtual_path = virtual_path.to_string_lossy();
            // zip entry names use forward slashes, but Windows joins with `\`
            #[cfg(windows)]
            let virtual_path = virtual_path.replace('\\', "/");

            let options: FileOptions<()> = FileOptions::default().compression_level(Some(9));

            if metadata.is_dir() {
                self.zip.add_directory(&*virtual_path, options)?;
            } else if metadata.is_file() {
                self.zip.start_file(&*virtual_path, options)?;

                let mut reader = filesystem.open(&entry.path)?;
                std::io::copy(&mut reader, &mut self.zip)?;
            }
        }

        self.wrote_migrations = true;

        Ok(self)
    }

    pub fn write(mut self) -> std::io::Result<std::fs::File> {
        if !self.wrote_backend {
            return Err(std::io::Error::new(
                std::io::ErrorKind::InvalidData,
                "Cannot finish writing extension archive: backend files not written.",
            ));
        }

        if !self.wrote_frontend {
            return Err(std::io::Error::new(
                std::io::ErrorKind::InvalidData,
                "Cannot finish writing extension archive: frontend files not written.",
            ));
        }

        self.zip.set_comment(format!(
            "this .c7s.zip extension archive has been generated by calagopus@{}",
            crate::VERSION
        ))?;
        let writer = self.zip.finish()?;

        Ok(writer)
    }
}

pub fn resync_extension_list() -> Result<(), anyhow::Error> {
    let internal_list_extension = Path::new("backend-extensions/internal-list");
    let extensions_path = Path::new("backend-extensions");

    let mut packages = Vec::new();

    for dir in std::fs::read_dir(extensions_path).unwrap().flatten() {
        if !dir.file_type().unwrap().is_dir() || dir.file_name() == "internal-list" {
            continue;
        }

        let metadata_toml = match std::fs::read_to_string(dir.path().join("Metadata.toml")) {
            Ok(file) => file,
            Err(_) => continue,
        };

        let cargo_toml = match std::fs::read_to_string(dir.path().join("Cargo.toml")) {
            Ok(file) => file,
            Err(_) => continue,
        };

        #[derive(Deserialize)]
        struct MetadataToml {
            package_name: String,
            name: String,
            panel_version: semver::VersionReq,
        }

        #[derive(Deserialize)]
        struct CargoToml {
            package: CargoPackage,
        }

        #[derive(Deserialize)]
        struct CargoPackage {
            description: Option<String>,
            authors: Option<Vec<String>>,
            version: semver::Version,
        }

        let metadata_toml: MetadataToml = toml::from_str(&metadata_toml).unwrap();
        let cargo_toml: CargoToml = toml::from_str(&cargo_toml).unwrap();
        packages.push((dir.file_name(), metadata_toml, cargo_toml.package));
    }

    packages.sort_by(|(_, a, _), (_, b, _)| a.package_name.cmp(&b.package_name));

    std::fs::create_dir_all(internal_list_extension).unwrap();
    std::fs::create_dir_all(internal_list_extension.join("src")).unwrap();

    let mut deps = String::new();

    for (path, metadata, _) in packages.iter() {
        deps.push_str(&metadata.package_name.replace('.', "_"));
        deps.push_str(" = { path = \"../");
        deps.push_str(&path.to_string_lossy());
        deps.push_str("\" }\n");
    }

    const CARGO_TEMPLATE_TOML: &str =
        include_str!("../../../backend-extensions/internal-list/Cargo.template.toml");

    std::fs::write(
        internal_list_extension.join("Cargo.toml"),
        format!("{CARGO_TEMPLATE_TOML}{}", deps),
    )?;

    let mut exts = String::new();

    for (_, metadata, package) in packages {
        exts.push_str(&format!(
            r#"
        ConstructedExtension {{
            metadata_toml: MetadataToml {{
                package_name: {:?}.to_string(),
                name: {:?}.to_string(),
                panel_version: semver::VersionReq::parse({:?}).unwrap(),
                license_text: None,
            }},
            package_name: {:?},
            description: {:?},
            authors: &{:?},
            version: semver::Version::parse({:?}).unwrap(),
            extension: Arc::new({}::ExtensionStruct::default()),
        }},"#,
            metadata.package_name,
            metadata.name,
            metadata.panel_version.to_string(),
            metadata.package_name,
            package.description.unwrap_or_default(),
            package.authors.unwrap_or_default(),
            package.version.to_string(),
            metadata.package_name.replace('.', "_"),
        ));
    }

    let exts_vec = if exts.is_empty() {
        "vec![]".to_string()
    } else {
        format!("vec![{}\n    ]", exts)
    };

    std::fs::write(
        internal_list_extension.join("src/lib.rs"),
        format!(
            r#"#![allow(clippy::default_constructed_unit_structs)]
#![allow(unused_imports)]

use shared::extensions::{{ConstructedExtension, distr::MetadataToml}};
use std::sync::Arc;

pub fn list() -> Vec<ConstructedExtension> {{
    {}
}}
"#,
            exts_vec,
        ),
    )?;

    Ok(())
}
