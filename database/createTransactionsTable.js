const db = require("./database");

db.exec(`
    CREATE TABLE IF NOT EXISTS transactions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        account_id INTEGER NOT NULL,
        transaction_type TEXT NOT NULL
            CHECK(transaction_type IN (
                'Deposit',
                'Withdrawal',
                'Transfer In',
                'Transfer Out'
            )),
        amount INTEGER NOT NULL CHECK(amount > 0),
        balance_after INTEGER NOT NULL
            CHECK(balance_after >= 0),
        description TEXT,
        reference_number TEXT NOT NULL UNIQUE,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (account_id) REFERENCES accounts(id)
    );

    CREATE INDEX IF NOT EXISTS idx_transactions_account
    ON transactions(account_id, id);
`);

console.log("Transactions table created successfully");

db.close();