
const db = require("./database");

db.exec("PRAGMA foreign_keys = ON");

// Insert customer
const customer = db.prepare(`
    INSERT INTO customers (name, email, phone)
    VALUES (?, ?, ?)
`);

const result = customer.run(
    "John",
    "john@example.com",
    "9999999999"
);

console.log("Customer inserted successfully");

// Insert bank account
const account = db.prepare(`
    INSERT INTO accounts
    (customer_id, account_number, account_type, balance)
    VALUES (?, ?, ?, ?)
`);

account.run(
    result.lastInsertRowid,
    "BANKX1001",
    "Savings",
    500000
);

console.log("Bank account created successfully");

db.close();
