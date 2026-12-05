use serde::Serialize;
use thiserror::Error;

#[derive(Debug, Error)]
pub enum NotmeError {
    #[error("Database error: {0}")]
    Database(#[from] rusqlite::Error),
    #[error("IO error: {0}")]
    Io(#[from] std::io::Error),
    #[error("Not found: {0}")]
    NotFound(String),
    #[error("Invalid input: {0}")]
    InvalidInput(String),
    #[error("Pool error: {0}")]
    Pool(String),
}

impl Serialize for NotmeError {
    fn serialize<S>(&self, serializer: S) -> Result<S::Ok, S::Error>
    where
        S: serde::Serializer,
    {
        serializer.serialize_str(self.to_string().as_ref())
    }
}

pub type NotmeResult<T> = Result<T, NotmeError>;
