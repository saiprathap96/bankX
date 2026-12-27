const db = require("./database");

db.exec("PRAGMA foreign_keys = ON");

const columns = db.prepare(
    "PRAGMA table_info(customers)"
).all();

const exists = columns.some(
    column => column.name === "user_id"
);

if (!exists) {
    db.exec(`
        ALTER TABLE customers
        ADD COLUMN user_id INTEGER
        REFERENCES users(id);
    `);

    console.log("user_id column added successfully");
}

db.exec(`
    CREATE UNIQUE INDEX IF NOT EXISTS
    idx_customers_user_id
    ON customers(user_id);
`);

console.log("User-customer relationship created successfully");

console.table(
    db.prepare("PRAGMA table_info(customers)").all()
);

db.close();