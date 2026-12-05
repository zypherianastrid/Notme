pub mod migrations;
pub mod pool;
pub mod repository;

use std::path::Path;

use crate::error::NotmeResult;
use pool::DbPool;

pub fn init_database(path: &Path) -> NotmeResult<DbPool> {
    let pool = DbPool::open_file(path, 4)?;
    {
        let mut conn = pool.acquire()?;
        migrations::run_migrations(&mut conn)?;
        let _ = repository::purge_expired_trash(&mut conn, 30);
    }
    Ok(pool)
}
