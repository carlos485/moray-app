use std::fmt;

use serde::{Serialize, Serializer};

/// Windows Credential Manager rejects blobs above 2560 bytes (stored as UTF-16), so a session
/// token set does not fit in one entry. Values are split into chunks well under that limit.
const CHUNK_CHARS: usize = 500;
const COUNT_SUFFIX: &str = "#count";

#[derive(Debug)]
pub enum KeychainError {
    Store(String),
    CorruptValue(String),
}

impl fmt::Display for KeychainError {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::Store(message) => write!(formatter, "system keychain failed: {message}"),
            Self::CorruptValue(key) => {
                write!(formatter, "keychain value `{key}` is incomplete or corrupt")
            }
        }
    }
}

impl Serialize for KeychainError {
    fn serialize<S: Serializer>(&self, serializer: S) -> Result<S::Ok, S::Error> {
        serializer.serialize_str(&self.to_string())
    }
}

/// One credential slot per name. The real implementation is the OS keychain.
pub trait SecretStore {
    fn get(&self, name: &str) -> Result<Option<String>, KeychainError>;
    fn set(&self, name: &str, value: &str) -> Result<(), KeychainError>;
    fn delete(&self, name: &str) -> Result<(), KeychainError>;
}

fn chunk_name(key: &str, index: usize) -> String {
    format!("{key}#{index}")
}

fn count_name(key: &str) -> String {
    format!("{key}{COUNT_SUFFIX}")
}

fn stored_chunk_count(store: &dyn SecretStore, key: &str) -> Result<Option<usize>, KeychainError> {
    let Some(raw) = store.get(&count_name(key))? else {
        return Ok(None);
    };
    raw.parse()
        .map(Some)
        .map_err(|_| KeychainError::CorruptValue(key.to_owned()))
}

fn split_into_chunks(value: &str) -> Vec<String> {
    let characters: Vec<char> = value.chars().collect();
    characters
        .chunks(CHUNK_CHARS)
        .map(|chunk| chunk.iter().collect())
        .collect()
}

pub fn read_value(store: &dyn SecretStore, key: &str) -> Result<Option<String>, KeychainError> {
    let Some(count) = stored_chunk_count(store, key)? else {
        return Ok(None);
    };
    let mut value = String::new();
    for index in 0..count {
        let chunk = store
            .get(&chunk_name(key, index))?
            .ok_or_else(|| KeychainError::CorruptValue(key.to_owned()))?;
        value.push_str(&chunk);
    }
    Ok(Some(value))
}

pub fn write_value(store: &dyn SecretStore, key: &str, value: &str) -> Result<(), KeychainError> {
    // A corrupt counter only means there is nothing trustworthy to clean up afterwards.
    let previous_count = stored_chunk_count(store, key).unwrap_or(None).unwrap_or(0);
    let chunks = split_into_chunks(value);

    for (index, chunk) in chunks.iter().enumerate() {
        store.set(&chunk_name(key, index), chunk)?;
    }
    store.set(&count_name(key), &chunks.len().to_string())?;

    for stale_index in chunks.len()..previous_count {
        store.delete(&chunk_name(key, stale_index))?;
    }
    Ok(())
}

pub fn delete_value(store: &dyn SecretStore, key: &str) -> Result<(), KeychainError> {
    let count = stored_chunk_count(store, key).unwrap_or(None).unwrap_or(0);
    store.delete(&count_name(key))?;
    for index in 0..count {
        store.delete(&chunk_name(key, index))?;
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use std::collections::HashMap;
    use std::sync::Mutex;

    use super::*;

    #[derive(Default)]
    struct MemoryStore(Mutex<HashMap<String, String>>);

    impl MemoryStore {
        fn len(&self) -> usize {
            self.0.lock().unwrap().len()
        }
    }

    impl SecretStore for MemoryStore {
        fn get(&self, name: &str) -> Result<Option<String>, KeychainError> {
            Ok(self.0.lock().unwrap().get(name).cloned())
        }

        fn set(&self, name: &str, value: &str) -> Result<(), KeychainError> {
            self.0
                .lock()
                .unwrap()
                .insert(name.to_owned(), value.to_owned());
            Ok(())
        }

        fn delete(&self, name: &str) -> Result<(), KeychainError> {
            self.0.lock().unwrap().remove(name);
            Ok(())
        }
    }

    #[test]
    fn should_return_none_when_key_was_never_written() {
        let store = MemoryStore::default();

        assert_eq!(read_value(&store, "session").unwrap(), None);
    }

    #[test]
    fn should_round_trip_a_value_larger_than_one_chunk() {
        let store = MemoryStore::default();
        let value = "ñ".repeat(CHUNK_CHARS * 3 + 7);

        write_value(&store, "session", &value).unwrap();

        assert_eq!(read_value(&store, "session").unwrap(), Some(value));
    }

    #[test]
    fn should_round_trip_an_empty_value() {
        let store = MemoryStore::default();

        write_value(&store, "session", "").unwrap();

        assert_eq!(read_value(&store, "session").unwrap(), Some(String::new()));
    }

    #[test]
    fn should_remove_stale_chunks_when_a_shorter_value_overwrites() {
        let store = MemoryStore::default();
        write_value(&store, "session", &"a".repeat(CHUNK_CHARS * 4)).unwrap();

        write_value(&store, "session", "short").unwrap();

        assert_eq!(
            read_value(&store, "session").unwrap(),
            Some("short".to_owned())
        );
        assert_eq!(store.len(), 2);
    }

    #[test]
    fn should_delete_every_chunk_and_the_counter() {
        let store = MemoryStore::default();
        write_value(&store, "session", &"a".repeat(CHUNK_CHARS * 2)).unwrap();

        delete_value(&store, "session").unwrap();

        assert_eq!(read_value(&store, "session").unwrap(), None);
        assert_eq!(store.len(), 0);
    }

    #[test]
    fn should_report_corruption_when_a_chunk_is_missing() {
        let store = MemoryStore::default();
        write_value(&store, "session", &"a".repeat(CHUNK_CHARS * 2)).unwrap();
        store.delete(&chunk_name("session", 1)).unwrap();

        let result = read_value(&store, "session");

        assert!(matches!(result, Err(KeychainError::CorruptValue(_))));
    }

    #[test]
    fn should_keep_keys_independent() {
        let store = MemoryStore::default();
        write_value(&store, "a", "first").unwrap();
        write_value(&store, "b", "second").unwrap();

        delete_value(&store, "a").unwrap();

        assert_eq!(read_value(&store, "b").unwrap(), Some("second".to_owned()));
    }
}
