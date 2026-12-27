
const db = require("./database");

db.exec(`
    CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        email TEXT NOT NULL COLLATE NOCASE UNIQUE,
        password TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'customer'
            CHECK(role IN ('customer', 'admin')),
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
`);

console.log("Users table created successfully");

db.close();
