
const db = require("./database");

// Retrieve all customers
const customers = db.prepare(`
    SELECT * FROM customers
`).all();

console.log("Customer Details:");
console.table(customers);

// Retrieve all bank accounts
const accounts = db.prepare(`
    SELECT * FROM accounts
`).all();

console.log("Bank Account Details:");
console.table(accounts);

db.close();
