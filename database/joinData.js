
const db = require("./database");

// Combine customers and accounts
const records = db.prepare(`
    SELECT
        customers.id AS customer_id,
        customers.name,
        customers.email,
        customers.phone,
        accounts.account_number,
        accounts.account_type,
        accounts.balance / 100.0 AS balance_rupees,
        accounts.status
    FROM customers
    INNER JOIN accounts
    ON customers.id = accounts.customer_id
`).all();

console.log("Customer and Bank Account Details:");

console.table(records);

db.close();
