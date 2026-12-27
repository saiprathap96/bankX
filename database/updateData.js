
const db = require("./database");

// Update customer phone number
const customer = db.prepare(`
    UPDATE customers
    SET phone = ?
    WHERE email = ?
`).run("9876543210", "john@example.com");

console.log("Customer records updated:", customer.changes);

// Update sample account balance
const account = db.prepare(`
    UPDATE accounts
    SET balance = balance + ?
    WHERE account_number = ?
    AND status = 'Active'
`).run(200000, "BANKX1001");

console.log("Account records updated:", account.changes);

// Display updated records
console.table(db.prepare("SELECT * FROM customers").all());
console.table(db.prepare("SELECT * FROM accounts").all());

db.close();
