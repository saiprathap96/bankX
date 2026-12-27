const db = require("./database");

db.exec("PRAGMA foreign_keys = ON");

const user = db.prepare(`
    SELECT id, email FROM users
    WHERE email = ? AND role = 'customer'
`).get("john@example.com");

const customer = db.prepare(`
    SELECT id, user_id FROM customers
    WHERE email = ?
`).get("john@example.com");

if (!user || !customer) {
    console.log("User or customer not found");
} else {
    const result = db.prepare(`
        UPDATE customers
        SET user_id = ?
        WHERE id = ? AND user_id IS NULL
    `).run(user.id, customer.id);

    console.log("Customer records linked:", result.changes);
}

db.close();