
require("dotenv").config();

const mongoose = require("mongoose");
const { DatabaseSync } = require("node:sqlite");
const path = require("node:path");
const fs = require("node:fs");
const crypto = require("node:crypto");

const connectDB = require("./database");

const User = require("../models/User");
const Customer = require("../models/Customer");
const Account = require("../models/Account");
const Transaction = require("../models/Transaction");

const APPLY = process.argv.includes("--apply");

const dbPath = path.join(__dirname, "bankx.db");

const userMap = new Map();
const customerMap = new Map();
const accountMap = new Map();

const stats = {
    users: 0,
    customers: 0,
    accounts: 0,
    transactions: 0,
    existing: 0
};

// Generate consistent MongoDB IDs from SQLite IDs

function mongoId(table, id) {

    if (!Number.isSafeInteger(id) || id <= 0) {
        throw new Error("Invalid SQLite ID");
    }

    const prefix = crypto
        .createHash("sha256")
        .update("BankX-SQLite-v1:" + table)
        .digest("hex")
        .slice(0, 8);

    return new mongoose.Types.ObjectId(
        prefix + id.toString(16).padStart(16, "0")
    );

}

// Convert SQLite timestamps to UTC dates

function parseDate(value) {

    if (!value) {
        throw new Error("Missing original timestamp");
    }

    let text = String(value).replace(" ", "T");

    if (!/(Z|[+-]\d{2}:\d{2})$/i.test(text)) {
        text += "Z";
    }

    const date = new Date(text);

    if (Number.isNaN(date.getTime())) {
        throw new Error("Invalid SQLite timestamp");
    }

    return date;

}

// Validate money values

function validateMoney(value, minimum = 0) {

    if (!Number.isSafeInteger(value) || value < minimum) {
        throw new Error("Invalid monetary value");
    }

    return value;

}

// Find required relationship

function getLinkedId(map, id, table) {

    if (!map.has(id)) {
        throw new Error(
            "Missing relationship in " + table +
            ", SQLite ID: " + id
        );
    }

    return map.get(id);

}

// Insert records without overwriting existing data

async function insertRecord(
    Model, data, session, table
) {

    const document = new Model(data);

    await document.validate();

    const existing = await Model.findById(data._id)
        .select("+password")
        .session(session);

    if (existing) {

        for (const key of Object.keys(data)) {

            if (String(existing.get(key)) !== String(data[key])) {
                throw new Error(
                    "Existing record differs in " + table +
                    ". Migration stopped to prevent overwriting."
                );
            }

        }

        stats.existing++;

        return existing;

    }

    await document.save({
        session,
        timestamps: false
    });

    stats[table]++;

    return document;

}

// MAIN MIGRATION

async function migrate() {

    let sqlite;
    let session;

    try {

        if (!fs.existsSync(dbPath)) {
            throw new Error("SQLite database not found");
        }

        sqlite = new DatabaseSync(dbPath, {
            readOnly: true
        });

        const integrity = sqlite.prepare(
            "PRAGMA integrity_check"
        ).get();

        if (integrity.integrity_check !== "ok") {
            throw new Error("SQLite integrity check failed");
        }

        const users = sqlite.prepare(
            "SELECT * FROM users ORDER BY id"
        ).all();

        const customers = sqlite.prepare(
            "SELECT * FROM customers ORDER BY id"
        ).all();

        const accounts = sqlite.prepare(
            "SELECT * FROM accounts ORDER BY id"
        ).all();

        const transactions = sqlite.prepare(
            "SELECT * FROM transactions ORDER BY id"
        ).all();

        console.log("==============================");
        console.log("BANKX DATABASE MIGRATION");
        console.log("==============================");

        console.table({
            users: users.length,
            customers: customers.length,
            accounts: accounts.length,
            transactions: transactions.length
        });

        await connectDB();

        // Ensure unique indexes are ready

        await Promise.all([
            User.init(),
            Customer.init(),
            Account.init(),
            Transaction.init()
        ]);

        session = await mongoose.startSession();

        session.startTransaction();

        // ==============================
        // MIGRATE USERS
        // ==============================

        console.log("\nChecking users...");

        for (const row of users) {

            if (!["admin", "customer"].includes(row.role)) {
                throw new Error("Invalid user role");
            }

            if (
                typeof row.password !== "string" ||
                !/^\$2[ab]\$\d{2}\$[./A-Za-z0-9]{53}$/
                    .test(row.password)
            ) {
                throw new Error(
                    "Unsupported password hash for user ID: " +
                    row.id
                );
            }

            const email = row.email.trim().toLowerCase();

            const existing = await User.findOne({
                email
            }).session(session);

            // Preserve the newly created MongoDB admin
            // and its current password.

            if (
                existing &&
                email === "admin@bankx.com" &&
                row.role === "admin" &&
                existing.role === "admin"
            ) {

                userMap.set(row.id, existing._id);

                stats.existing++;

                continue;

            }

            const id = mongoId("users", row.id);

            if (
                existing &&
                String(existing._id) !== String(id)
            ) {
                throw new Error(
                    "Conflicting existing user. SQLite ID: " +
                    row.id
                );
            }

            const user = await insertRecord(
                User,
                {
                    _id: id,
                    name: row.name.trim(),
                    email,
                    password: row.password,
                    role: row.role,
                    created_at: parseDate(row.created_at),
                    updated_at: parseDate(row.created_at)
                },
                session,
                "users"
            );

            userMap.set(row.id, user._id);

        }

        // ==============================
        // MIGRATE CUSTOMERS
        // ==============================

        console.log("Checking customers...");

        for (const row of customers) {

            const userId = getLinkedId(
                userMap,
                row.user_id,
                "users"
            );

            const linkedUser = await User.findById(
                userId
            ).session(session);

            if (!linkedUser || linkedUser.role !== "customer") {
                throw new Error(
                    "Invalid customer-user relationship"
                );
            }

            const customer = await insertRecord(
                Customer,
                {
                    _id: mongoId("customers", row.id),
                    user_id: userId,
                    name: row.name.trim(),
                    email: row.email.trim().toLowerCase(),
                    phone: String(row.phone).trim(),
                    created_at: parseDate(row.created_at),
                    updated_at: parseDate(row.created_at)
                },
                session,
                "customers"
            );

            customerMap.set(row.id, customer._id);

        }

        // ==============================
        // MIGRATE BANK ACCOUNTS
        // ==============================

        console.log("Checking bank accounts...");

        for (const row of accounts) {

            const customerId = getLinkedId(
                customerMap,
                row.customer_id,
                "customers"
            );

            const account = await insertRecord(
                Account,
                {
                    _id: mongoId("accounts", row.id),
                    customer_id: customerId,
                    account_number:
                        row.account_number.trim().toUpperCase(),
                    account_type: row.account_type,
                    balance: validateMoney(row.balance),
                    status: row.status,
                    created_at: parseDate(row.created_at),
                    updated_at: parseDate(row.created_at)
                },
                session,
                "accounts"
            );

            accountMap.set(row.id, account._id);

        }

        // ==============================
        // MIGRATE TRANSACTIONS
        // ==============================

        console.log("Checking transactions...");

        for (const row of transactions) {

            const accountId = getLinkedId(
                accountMap,
                row.account_id,
                "accounts"
            );

            await insertRecord(
                Transaction,
                {
                    _id: mongoId("transactions", row.id),
                    account_id: accountId,
                    transaction_type: row.transaction_type,
                    amount: validateMoney(row.amount, 1),
                    balance_after:
                        validateMoney(row.balance_after),
                    description: row.description || "",
                    reference_number: row.reference_number,
                    related_account: null,
                    created_at: parseDate(row.created_at),
                    updated_at: parseDate(row.created_at)
                },
                session,
                "transactions"
            );

        }

        // ==============================
        // VERIFY MIGRATED BALANCES
        // ==============================

        console.log("Verifying account balances...");

        let sqliteTotal = 0n;
        let mongoTotal = 0n;

        for (const row of accounts) {

            const account = await Account.findById(
                accountMap.get(row.id)
            ).session(session);

            if (!account || account.balance !== row.balance) {
                throw new Error("Account balance mismatch");
            }

            sqliteTotal += BigInt(row.balance);
            mongoTotal += BigInt(account.balance);

        }

        if (sqliteTotal !== mongoTotal) {
            throw new Error("Total balance mismatch");
        }

        console.log(
            "SQLite total balance (paise):",
            sqliteTotal.toString()
        );

        console.log(
            "MongoDB imported balance (paise):",
            mongoTotal.toString()
        );

        console.table(stats);

        // ==============================
        // COMMIT OR DRY RUN
        // ==============================

        if (APPLY) {

            await session.commitTransaction();

            console.log("==============================");
            console.log("MIGRATION SUCCESSFUL");
            console.log("All imported records committed");
            console.log("==============================");

        } else {

            await session.abortTransaction();

            console.log("==============================");
            console.log("DRY RUN SUCCESSFUL");
            console.log("No imported records saved");
            console.log("Ready for actual migration");
            console.log("==============================");

        }

    } catch (error) {

        if (session && session.inTransaction()) {
            await session.abortTransaction();
        }

        console.error("==============================");
        console.error("MIGRATION FAILED");

        if (error.code === 11000) {
            console.error("Duplicate record conflict");
        } else if (error.name === "ValidationError") {
            console.error(
                "Invalid model fields:",
                Object.keys(error.errors).join(", ")
            );
        } else {
            console.error(error.message);
        }

        console.error("==============================");

        process.exitCode = 1;

    } finally {

        if (session) {
            await session.endSession();
        }

        if (sqlite) {
            sqlite.close();
        }

        await mongoose.disconnect();

    }

}

migrate();
