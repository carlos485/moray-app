use std::fmt;
use std::fs;
use std::io;
use std::path::{Path, PathBuf};

use serde::{Serialize, Serializer};
use tauri::Manager;

const LEGACY_DATABASE_FILE: &str = "moray.db";
const SQLITE_COMPANION_SUFFIXES: [&str; 2] = ["-wal", "-shm"];
const USER_DATABASE_PREFIX: &str = "moray-";
const USER_DATABASE_EXTENSION: &str = ".db";
const USER_ID_LENGTH: usize = 36;

#[derive(Debug)]
pub enum LocalFilesError {
    InvalidFileName(String),
    Io(String),
}

impl fmt::Display for LocalFilesError {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::InvalidFileName(name) => {
                write!(formatter, "`{name}` is not a valid user database file name")
            }
            Self::Io(message) => write!(formatter, "local data operation failed: {message}"),
        }
    }
}

impl From<io::Error> for LocalFilesError {
    fn from(error: io::Error) -> Self {
        Self::Io(error.to_string())
    }
}

impl Serialize for LocalFilesError {
    fn serialize<S: Serializer>(&self, serializer: S) -> Result<S::Ok, S::Error> {
        serializer.serialize_str(&self.to_string())
    }
}

/// Accepts only `moray-<uuid>.db`, so a file name received from the webview can never
/// point outside the app data folder.
fn validate_user_database_name(name: &str) -> Result<(), LocalFilesError> {
    let identifier = name
        .strip_prefix(USER_DATABASE_PREFIX)
        .and_then(|rest| rest.strip_suffix(USER_DATABASE_EXTENSION));
    let is_valid = identifier.is_some_and(|id| {
        id.len() == USER_ID_LENGTH && id.chars().all(|c| c.is_ascii_hexdigit() || c == '-')
    });
    if is_valid {
        Ok(())
    } else {
        Err(LocalFilesError::InvalidFileName(name.to_owned()))
    }
}

fn with_suffix(path: &Path, suffix: &str) -> PathBuf {
    let mut raw = path.as_os_str().to_owned();
    raw.push(suffix);
    PathBuf::from(raw)
}

fn remove_if_exists(path: &Path) -> io::Result<()> {
    match fs::remove_file(path) {
        Err(error) if error.kind() != io::ErrorKind::NotFound => Err(error),
        _ => Ok(()),
    }
}

/// Moves the pre-login database to the first user that signs in, so data created before
/// accounts existed is not lost. Does nothing when the user already has a database.
pub fn adopt_legacy_database(directory: &Path, user_file: &str) -> Result<bool, LocalFilesError> {
    validate_user_database_name(user_file)?;
    let legacy = directory.join(LEGACY_DATABASE_FILE);
    let target = directory.join(user_file);
    if !legacy.exists() || target.exists() {
        return Ok(false);
    }
    fs::rename(&legacy, &target)?;
    for suffix in SQLITE_COMPANION_SUFFIXES {
        let companion = with_suffix(&legacy, suffix);
        if companion.exists() {
            fs::rename(&companion, with_suffix(&target, suffix))?;
        }
    }
    Ok(true)
}

pub fn delete_user_database(directory: &Path, user_file: &str) -> Result<(), LocalFilesError> {
    validate_user_database_name(user_file)?;
    let database = directory.join(user_file);
    for suffix in SQLITE_COMPANION_SUFFIXES {
        remove_if_exists(&with_suffix(&database, suffix))?;
    }
    remove_if_exists(&database)?;
    Ok(())
}

fn data_directory(app: &tauri::AppHandle) -> Result<PathBuf, LocalFilesError> {
    app.path()
        .app_config_dir()
        .map_err(|error| LocalFilesError::Io(error.to_string()))
}

#[tauri::command]
pub fn adopt_legacy_database_command(
    app: tauri::AppHandle,
    user_file: String,
) -> Result<bool, LocalFilesError> {
    adopt_legacy_database(&data_directory(&app)?, &user_file)
}

#[tauri::command]
pub fn delete_user_database_command(
    app: tauri::AppHandle,
    user_file: String,
) -> Result<(), LocalFilesError> {
    delete_user_database(&data_directory(&app)?, &user_file)
}

#[cfg(test)]
mod tests {
    use std::sync::atomic::{AtomicUsize, Ordering};

    use super::*;

    const USER_FILE: &str = "moray-8f14e45f-ceea-4672-9b1a-0c6f2e0a1d3b.db";
    static SCRATCH_COUNTER: AtomicUsize = AtomicUsize::new(0);

    fn scratch_directory() -> PathBuf {
        let id = SCRATCH_COUNTER.fetch_add(1, Ordering::SeqCst);
        let directory =
            std::env::temp_dir().join(format!("moray-local-files-{}-{id}", std::process::id()));
        let _ = fs::remove_dir_all(&directory);
        fs::create_dir_all(&directory).unwrap();
        directory
    }

    #[test]
    fn should_move_the_legacy_database_and_its_companions_to_the_user_file() {
        let directory = scratch_directory();
        fs::write(directory.join("moray.db"), "data").unwrap();
        fs::write(directory.join("moray.db-wal"), "wal").unwrap();

        let adopted = adopt_legacy_database(&directory, USER_FILE).unwrap();

        assert!(adopted);
        assert_eq!(
            fs::read_to_string(directory.join(USER_FILE)).unwrap(),
            "data"
        );
        assert_eq!(
            fs::read_to_string(directory.join(format!("{USER_FILE}-wal"))).unwrap(),
            "wal"
        );
        assert!(!directory.join("moray.db").exists());
    }

    #[test]
    fn should_not_overwrite_an_existing_user_database() {
        let directory = scratch_directory();
        fs::write(directory.join("moray.db"), "legacy").unwrap();
        fs::write(directory.join(USER_FILE), "mine").unwrap();

        let adopted = adopt_legacy_database(&directory, USER_FILE).unwrap();

        assert!(!adopted);
        assert_eq!(
            fs::read_to_string(directory.join(USER_FILE)).unwrap(),
            "mine"
        );
        assert!(directory.join("moray.db").exists());
    }

    #[test]
    fn should_do_nothing_when_there_is_no_legacy_database() {
        let directory = scratch_directory();

        assert!(!adopt_legacy_database(&directory, USER_FILE).unwrap());
    }

    #[test]
    fn should_delete_the_user_database_with_its_companions() {
        let directory = scratch_directory();
        fs::write(directory.join(USER_FILE), "data").unwrap();
        fs::write(directory.join(format!("{USER_FILE}-shm")), "shm").unwrap();
        fs::write(directory.join("moray.db"), "other").unwrap();

        delete_user_database(&directory, USER_FILE).unwrap();

        assert!(!directory.join(USER_FILE).exists());
        assert!(!directory.join(format!("{USER_FILE}-shm")).exists());
        assert!(directory.join("moray.db").exists());
    }

    #[test]
    fn should_succeed_when_deleting_a_database_that_does_not_exist() {
        let directory = scratch_directory();

        assert!(delete_user_database(&directory, USER_FILE).is_ok());
    }

    #[test]
    fn should_reject_names_that_could_escape_the_data_folder() {
        let directory = scratch_directory();

        for name in [
            "../moray.db",
            "moray.db",
            "moray-..\\x.db",
            "moray-short.db",
            "",
        ] {
            assert!(matches!(
                delete_user_database(&directory, name),
                Err(LocalFilesError::InvalidFileName(_))
            ));
            assert!(matches!(
                adopt_legacy_database(&directory, name),
                Err(LocalFilesError::InvalidFileName(_))
            ));
        }
    }
}
