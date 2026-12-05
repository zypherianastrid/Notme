use std::ops::{Deref, DerefMut};
use std::path::Path;
use std::sync::{Arc, Condvar, Mutex};

use rusqlite::Connection;

use crate::error::{NotmeError, NotmeResult};

struct PoolInner {
    connections: Mutex<Vec<Connection>>,
    available: Condvar,
}

/// Thread-safe bounded SQLite connection pool.
#[derive(Clone)]
pub struct DbPool {
    inner: Arc<PoolInner>,
}

pub struct PooledConnection {
    conn: Option<Connection>,
    inner: Arc<PoolInner>,
}

impl Deref for PooledConnection {
    type Target = Connection;

    fn deref(&self) -> &Self::Target {
        self.conn
            .as_ref()
            .expect("pooled connection accessed after drop")
    }
}

impl DerefMut for PooledConnection {
    fn deref_mut(&mut self) -> &mut Self::Target {
        self.conn
            .as_mut()
            .expect("pooled connection accessed after drop")
    }
}

impl Drop for PooledConnection {
    fn drop(&mut self) {
        if let Some(conn) = self.conn.take() {
            if let Ok(mut guard) = self.inner.connections.lock() {
                guard.push(conn);
                self.inner.available.notify_one();
            }
        }
    }
}

fn configure_connection(conn: &Connection, wal_mode: bool) -> NotmeResult<()> {
    conn.execute_batch(
        "PRAGMA foreign_keys = ON;
         PRAGMA synchronous = NORMAL;
         PRAGMA busy_timeout = 5000;",
    )?;
    if wal_mode {
        conn.pragma_update(None, "journal_mode", "WAL")?;
    }
    Ok(())
}

impl DbPool {
    /// Opens a file-backed SQLite pool with WAL mode and `pool_size` connections.
    pub fn open_file(path: &Path, pool_size: usize) -> NotmeResult<Self> {
        if let Some(parent) = path.parent() {
            std::fs::create_dir_all(parent)?;
        }
        let size = pool_size.max(1);
        let mut connections = Vec::with_capacity(size);
        for idx in 0..size {
            let conn = Connection::open(path)?;
            configure_connection(&conn, idx == 0)?;
            connections.push(conn);
        }
        Ok(Self {
            inner: Arc::new(PoolInner {
                connections: Mutex::new(connections),
                available: Condvar::new(),
            }),
        })
    }

    /// Opens a single shared in-memory SQLite connection (ideal for unit tests).
    pub fn new_in_memory() -> NotmeResult<Self> {
        let conn = Connection::open_in_memory()?;
        configure_connection(&conn, false)?;
        Ok(Self {
            inner: Arc::new(PoolInner {
                connections: Mutex::new(vec![conn]),
                available: Condvar::new(),
            }),
        })
    }

    /// Acquires a pooled SQLite connection, blocking until one is returned.
    pub fn acquire(&self) -> NotmeResult<PooledConnection> {
        let mut guard = self
            .inner
            .connections
            .lock()
            .map_err(|_| NotmeError::Pool("database pool mutex poisoned".to_string()))?;
        while guard.is_empty() {
            guard = self
                .inner
                .available
                .wait(guard)
                .map_err(|_| NotmeError::Pool("database pool wait poisoned".to_string()))?;
        }
        let conn = guard.pop().ok_or_else(|| {
            NotmeError::Pool("pool reported available connection but was empty".to_string())
        })?;
        Ok(PooledConnection {
            conn: Some(conn),
            inner: Arc::clone(&self.inner),
        })
    }
}
