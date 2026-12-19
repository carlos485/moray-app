use std::fmt;

use serde::{Deserialize, Serialize, Serializer};
use serde_json::Value as JsonValue;
use sqlx::SqlitePool;
use tauri::State;
use tauri_plugin_sql::{DbInstances, DbPool};

#[derive(Debug, Deserialize)]
pub struct Statement {
    query: String,
    #[serde(default)]
    values: Vec<JsonValue>,
}

#[derive(Debug)]
pub enum TransactionError {
    DatabaseNotLoaded(String),
    Sql(String),
}

impl fmt::Display for TransactionError {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::DatabaseNotLoaded(name) => write!(formatter, "database `{name}` is not loaded"),
            Self::Sql(message) => write!(
                formatter,
                "transaction failed and was rolled back: {message}"
            ),
        }
    }
}

impl From<sqlx::Error> for TransactionError {
    fn from(error: sqlx::Error) -> Self {
        Self::Sql(error.to_string())
    }
}

impl Serialize for TransactionError {
    fn serialize<S: Serializer>(&self, serializer: S) -> Result<S::Ok, S::Error> {
        serializer.serialize_str(&self.to_string())
    }
}

/// Runs every statement on one connection inside a single transaction: either all apply or none.
/// The SQL plugin pools connections, so BEGIN/COMMIT sent statement by statement is not safe.
pub async fn run_transaction(
    pool: &SqlitePool,
    statements: Vec<Statement>,
) -> Result<Vec<u64>, TransactionError> {
    let mut transaction = pool.begin().await?;
    let mut rows_affected = Vec::with_capacity(statements.len());

    for statement in statements {
        let mut query = sqlx::query(sqlx::AssertSqlSafe(statement.query));
        for value in statement.values {
            query = match value {
                JsonValue::Null => query.bind(None::<String>),
                JsonValue::Bool(flag) => query.bind(i64::from(flag)),
                JsonValue::String(text) => query.bind(text),
                JsonValue::Number(number) => match number.as_i64() {
                    Some(integer) => query.bind(integer),
                    None => query.bind(number.as_f64().unwrap_or_default()),
                },
                other => query.bind(other.to_string()),
            };
        }
        rows_affected.push(query.execute(&mut *transaction).await?.rows_affected());
    }

    transaction.commit().await?;
    Ok(rows_affected)
}

#[tauri::command]
pub async fn db_transaction(
    instances: State<'_, DbInstances>,
    db: String,
    statements: Vec<Statement>,
) -> Result<Vec<u64>, TransactionError> {
    let instances = instances.0.read().await;
    match instances.get(&db) {
        Some(DbPool::Sqlite(pool)) => run_transaction(pool, statements).await,
        None => Err(TransactionError::DatabaseNotLoaded(db)),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;
    use sqlx::{Row, sqlite::SqlitePoolOptions};

    async fn memory_pool() -> SqlitePool {
        let pool = SqlitePoolOptions::new()
            .max_connections(1)
            .connect("sqlite::memory:")
            .await
            .expect("in-memory database opens");
        sqlx::query(sqlx::AssertSqlSafe(
            "CREATE TABLE items (id TEXT PRIMARY KEY, rev INTEGER, note TEXT)".to_string(),
        ))
        .execute(&pool)
        .await
        .expect("table is created");
        pool
    }

    fn insert(id: &str, rev: JsonValue, note: JsonValue) -> Statement {
        Statement {
            query: "INSERT INTO items (id, rev, note) VALUES (?, ?, ?)".to_string(),
            values: vec![json!(id), rev, note],
        }
    }

    async fn count(pool: &SqlitePool) -> i64 {
        sqlx::query(sqlx::AssertSqlSafe(
            "SELECT COUNT(*) AS total FROM items".to_string(),
        ))
        .fetch_one(pool)
        .await
        .expect("count runs")
        .get("total")
    }

    #[tokio::test]
    async fn should_apply_all_statements_when_every_one_succeeds() {
        let pool = memory_pool().await;

        let result = run_transaction(
            &pool,
            vec![
                insert("a", json!(1), json!("x")),
                insert("b", json!(2), JsonValue::Null),
            ],
        )
        .await;

        assert_eq!(result.expect("transaction commits"), vec![1, 1]);
        assert_eq!(count(&pool).await, 2);
    }

    #[tokio::test]
    async fn should_roll_back_everything_when_a_later_statement_fails() {
        let pool = memory_pool().await;
        let failing = Statement {
            query: "INSERT INTO missing_table VALUES (1)".to_string(),
            values: vec![],
        };

        let result = run_transaction(&pool, vec![insert("a", json!(1), json!("x")), failing]).await;

        assert!(result.is_err());
        assert_eq!(count(&pool).await, 0);
    }

    #[tokio::test]
    async fn should_roll_back_when_a_constraint_is_violated() {
        let pool = memory_pool().await;

        let result = run_transaction(
            &pool,
            vec![
                insert("a", json!(1), json!("x")),
                insert("a", json!(2), json!("y")),
            ],
        )
        .await;

        assert!(result.is_err());
        assert_eq!(count(&pool).await, 0);
    }

    #[tokio::test]
    async fn should_store_integers_as_integers_and_booleans_as_numbers() {
        let pool = memory_pool().await;

        run_transaction(&pool, vec![insert("a", json!(7), json!(true))])
            .await
            .expect("transaction commits");

        let row = sqlx::query(sqlx::AssertSqlSafe(
            "SELECT typeof(rev) AS rev_type, note FROM items".to_string(),
        ))
        .fetch_one(&pool)
        .await
        .expect("row exists");
        assert_eq!(row.get::<String, _>("rev_type"), "integer");
        assert_eq!(row.get::<String, _>("note"), "1");
    }
}
