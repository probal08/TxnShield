const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const dbPath = path.join(__dirname, 'txnshield.db');

// Database initialization
console.log('📡 Initializing SQLite database...');

let db = new sqlite3.Database(dbPath, (err) => {
    if (err) {
        console.error(err.message);
    } else {
        console.log('✅ Connected to SQLite database.');

        db.serialize(() => {
            // Create tables if they don't exist
            db.run(`CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT,
                balance REAL DEFAULT 10000
            )`);

            db.run(`CREATE TABLE IF NOT EXISTS transactions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                txn_id TEXT UNIQUE,
                user_id INTEGER,
                amount REAL,
                bank TEXT,
                channel TEXT,
                receiver_name TEXT DEFAULT 'Unknown',
                status TEXT,
                timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
            )`);

            db.run(`CREATE TABLE IF NOT EXISTS disputes (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                txn_id TEXT,
                user_id INTEGER,
                status TEXT,
                amount REAL,
                bank TEXT,
                reason TEXT,
                penalty_amount REAL DEFAULT 0,
                timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
                resolved_at DATETIME
            )`);

            // ---- MIGRATIONS: safely add new columns to existing DBs ----
            // SQLite will throw SQLITE_ERROR if column exists — we suppress it
            db.run(`ALTER TABLE disputes ADD COLUMN user_id INTEGER`, () => { });
            db.run(`ALTER TABLE disputes ADD COLUMN penalty_amount REAL DEFAULT 0`, () => { });
            db.run(`ALTER TABLE disputes ADD COLUMN resolved_at DATETIME`, () => { });
            console.log('📐 Schema migrations applied.');
        });
    }
});

module.exports = db;
