
const db = require("./database");

db.exec("PRAGMA foreign_keys = ON");

// Create a temporary customer
const result = db.prepare(`
    INSERT INTO customers (name, email, phone)
    VALUES (?, ?, ?)
`).run("Test User", "test@example.com", "9000000000");

console.log("Temporary customer created");

// Delete the temporary customer
const deleted = db.prepare(`
    DELETE FROM customers
    WHERE id = ?
`).run(result.lastInsertRowid);

console.log("Customer records deleted:", deleted.changes);

// Display remaining customers
console.table(
    db.prepare("SELECT * FROM customers").all()
);

db.close();
