
const mongoose = require("mongoose");
const crypto = require("node:crypto");

const Account = require("../models/Account");
const Customer = require("../models/Customer");
const Transaction = require("../models/Transaction");

// Custom error
function bankError(message, status = 400) {
    const error = new Error(message);
    error.status = status;
    return error;
}

// Validate amount in paise
function validateAmount(amount) {
    if (!Number.isSafeInteger(amount) || amount <= 0) {
        throw bankError(
            "Amount must be a positive integer in paise"
        );
    }
}

// Validate account number
function normalizeAccount(number) {
    if (typeof number !== "string" || !number.trim()) {
        throw bankError("Account number is required");
    }

    return number.trim().toUpperCase();
}

// Generate transaction reference
function generateReference() {
    return "TXN" + crypto.randomUUID()
        .replace(/-/g, "")
        .toUpperCase();
}

// Run atomic MongoDB transaction
async function atomicOperation(operation) {
    const session = await mongoose.startSession();

    try {
        let result;

        await session.withTransaction(async () => {
            result = await operation(session);
        });

        return result;

    } finally {
        await session.endSession();
    }
}

// Find account belonging to logged-in customer
async function findOwnedAccount(
    userId, accountNumber, session
) {
    const customer = await Customer.findOne({
        user_id: userId
    }).session(session);

    if (!customer) {
        throw bankError("Customer profile not found", 404);
    }

    const account = await Account.findOne({
        account_number: accountNumber,
        customer_id: customer._id
    }).session(session);

    if (!account) {
        throw bankError("Account not found", 404);
    }

    if (account.status !== "Active") {
        throw bankError("Account is not active", 403);
    }

    return account;
}

// Record transaction
async function recordTransaction(
    account,
    type,
    amount,
    reference,
    description,
    session,
    relatedAccount = null
) {
    const entry = {
        account_id: account._id,
        transaction_type: type,
        amount,
        balance_after: account.balance,
        reference_number: reference,
        description
    };

    if (relatedAccount !== null) {
        entry.related_account = relatedAccount;
    }

    await Transaction.create([entry], { session });
}

// DEPOSIT
async function deposit(userId, accountNumber, amount) {
    validateAmount(amount);

    accountNumber = normalizeAccount(accountNumber);

    return atomicOperation(async (session) => {

        const account = await findOwnedAccount(
            userId, accountNumber, session
        );

        if (!Number.isSafeInteger(account.balance + amount)) {
            throw bankError("Balance limit exceeded");
        }

        account.balance += amount;

        await account.save({ session });

        const reference = generateReference();

        await recordTransaction(
            account,
            "Deposit",
            amount,
            reference,
            "Money deposited",
            session
        );

        return {
            message: "Deposit successful",
            account_number: account.account_number,
            amount,
            balance: account.balance,
            new_balance: account.balance,
            reference_number: reference
        };
    });
}

// WITHDRAWAL
async function withdraw(userId, accountNumber, amount) {
    validateAmount(amount);

    accountNumber = normalizeAccount(accountNumber);

    return atomicOperation(async (session) => {

        const account = await findOwnedAccount(
            userId, accountNumber, session
        );

        if (account.balance < amount) {
            throw bankError("Insufficient balance");
        }

        account.balance -= amount;

        await account.save({ session });

        const reference = generateReference();

        await recordTransaction(
            account,
            "Withdrawal",
            amount,
            reference,
            "Money withdrawn",
            session
        );

        return {
            message: "Withdrawal successful",
            account_number: account.account_number,
            amount,
            balance: account.balance,
            new_balance: account.balance,
            reference_number: reference
        };
    });
}

// MONEY TRANSFER
async function transfer(
    userId, fromAccount, toAccount, amount
) {
    validateAmount(amount);

    fromAccount = normalizeAccount(fromAccount);
    toAccount = normalizeAccount(toAccount);

    if (fromAccount === toAccount) {
        throw bankError(
            "Cannot transfer to the same account"
        );
    }

    return atomicOperation(async (session) => {

        const sender = await findOwnedAccount(
            userId, fromAccount, session
        );

        const receiver = await Account.findOne({
            account_number: toAccount
        }).session(session);

        if (!receiver) {
            throw bankError(
                "Receiver account not found", 404
            );
        }

        if (receiver.status !== "Active") {
            throw bankError(
                "Receiver account is inactive"
            );
        }

        if (sender.balance < amount) {
            throw bankError("Insufficient balance");
        }

        if (!Number.isSafeInteger(receiver.balance + amount)) {
            throw bankError("Receiver balance limit exceeded");
        }

        sender.balance -= amount;
        receiver.balance += amount;

        await sender.save({ session });
        await receiver.save({ session });

        const reference = generateReference();

        await recordTransaction(
            sender,
            "Transfer Out",
            amount,
            reference + "-OUT",
            "Transfer to " + toAccount,
            session,
            receiver.account_number
        );

        await recordTransaction(
            receiver,
            "Transfer In",
            amount,
            reference + "-IN",
            "Transfer from " + fromAccount,
            session,
            sender.account_number
        );

        return {
            message: "Transfer successful",
            from_account: fromAccount,
            to_account: toAccount,
            amount,
            balance: sender.balance,
            new_balance: sender.balance,
            sender_balance: sender.balance,
            reference_number: reference
        };
    });
}

module.exports = {
    deposit,
    withdraw,
    transfer
};
