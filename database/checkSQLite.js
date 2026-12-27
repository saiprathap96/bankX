
const { DatabaseSync } = require("node:sqlite");
const path = require("node:path");
const fs = require("node:fs");

const dbPath = path.join(__dirname, "bankx.db");

if (!fs.existsSync(dbPath)) {
    console.error("SQLite database not found:", dbPath);
    process.exit(1);
}

const db = new DatabaseSync(dbPath, {
    readOnly: true
});

try {

    console.log("==============================");
    console.log("BANKX SQLITE DATABASE CHECK");
    console.log("==============================");

    const tables = [
        "users",
        "customers",
        "accounts",
        "transactions"
    ];

    for (const table of tables) {

        const exists = db.prepare(
            "SELECT name FROM sqlite_master " +
            "WHERE type = 'table' AND name = ?"
        ).get(table);

        console.log("\nTABLE:", table);

        if (!exists) {
            console.log("Table not found");
            continue;
        }

        const columns = db.prepare(
            `PRAGMA table_info(${table})`
        ).all();

        console.table(
            columns.map(column => ({
                name: column.name,
                type: column.type,
                required: column.notnull
            }))
        );

        const result = db.prepare(
            `SELECT COUNT(*) AS total FROM ${table}`
        ).get();

        console.log("Total records:", result.total);

    }

    console.log("\nDATABASE INTEGRITY CHECK:");

    console.table(
        db.prepare("PRAGMA integrity_check").all()
    );

    console.log("\nSQLite inspection completed");

} catch (error) {

    console.error("Database check failed:", error.message);

    process.exitCode = 1;

} finally {

    db.close();

}
