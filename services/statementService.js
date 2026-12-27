
const Account = require("../models/Account");
const Customer = require("../models/Customer");
const Transaction = require("../models/Transaction");

function bankError(message, status = 400) {

    const error = new Error(message);

    error.status = status;

    return error;

}

async function getAuthorizedAccount(user, accountNumber) {

    const filter = {
        account_number: accountNumber.trim().toUpperCase()
    };

    if (user.role !== "admin") {

        const customer = await Customer.findOne({
            user_id: user.userId
        });

        if (!customer) {
            throw bankError("Customer not found", 404);
        }

        filter.customer_id = customer._id;

    }

    const account = await Account.findOne(filter).lean();

    if (!account) {
        throw bankError("Account not found", 404);
    }

    return account;

}

function parseDate(value) {

    if (
        typeof value !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(value)
    ) {
        throw bankError("Use YYYY-MM-DD date format");
    }

    const date = new Date(value + "T00:00:00.000Z");

    if (
        Number.isNaN(date.getTime()) ||
        date.toISOString().slice(0, 10) !== value
    ) {
        throw bankError("Invalid date");
    }

    return date;

}

function formatTransaction(record, accountNumber) {

    const isCredit = [
        "Deposit",
        "Transfer In"
    ].includes(record.transaction_type);

    const isDebit = [
        "Withdrawal",
        "Transfer Out"
    ].includes(record.transaction_type);

    return {
        ...record,
        id: record._id,
        account_number: accountNumber,
        credit: isCredit ? record.amount : 0,
        debit: isDebit ? record.amount : 0,
        balance: record.balance_after
    };

}

async function getPassbook(user, accountNumber) {

    const account = await getAuthorizedAccount(
        user, accountNumber
    );

    const records = await Transaction.find({
        account_id: account._id
    })
        .sort({ created_at: -1, _id: -1 })
        .lean();

    const transactions = records.map(record =>
        formatTransaction(record, account.account_number)
    );

    return {
        message: "Passbook retrieved successfully",
        account,
        account_number: account.account_number,
        account_type: account.account_type,
        balance: account.balance,
        current_balance: account.balance,
        count: transactions.length,
        transactions
    };

}

async function getStatement(
    user, accountNumber, startDate, endDate
) {

    const start = parseDate(startDate);
    const end = parseDate(endDate);

    if (start > end) {
        throw bankError(
            "Start date must be before or equal to end date"
        );
    }

    const endExclusive = new Date(end);

    endExclusive.setUTCDate(
        endExclusive.getUTCDate() + 1
    );

    const account = await getAuthorizedAccount(
        user, accountNumber
    );

    const records = await Transaction.find({
        account_id: account._id,
        created_at: {
            $gte: start,
            $lt: endExclusive
        }
    })
        .sort({ created_at: 1, _id: 1 })
        .lean();

    const transactions = records.map(record =>
        formatTransaction(record, account.account_number)
    );

    const previous = await Transaction.findOne({
        account_id: account._id,
        created_at: { $lt: start }
    })
        .sort({ created_at: -1, _id: -1 })
        .lean();

    let openingBalance = null;

    if (previous) {

        openingBalance = previous.balance_after;

    } else if (transactions.length > 0) {

        const first = transactions[0];

        openingBalance =
            first.balance_after -
            first.credit +
            first.debit;

    } else {

        const next = await Transaction.findOne({
            account_id: account._id,
            created_at: { $gte: endExclusive }
        })
            .sort({ created_at: 1, _id: 1 })
            .lean();

        if (next) {

            const entry = formatTransaction(
                next, account.account_number
            );

            openingBalance =
                entry.balance_after -
                entry.credit +
                entry.debit;

        }

    }

    const totalCredit = transactions.reduce(
        (sum, entry) => sum + entry.credit, 0
    );

    const totalDebit = transactions.reduce(
        (sum, entry) => sum + entry.debit, 0
    );

    const closingBalance = transactions.length
        ? transactions[transactions.length - 1].balance_after
        : openingBalance;

    return {
        message: "Statement generated successfully",
        account,
        account_number: account.account_number,
        start_date: startDate,
        end_date: endDate,
        opening_balance: openingBalance,
        closing_balance: closingBalance,
        total_credit: totalCredit,
        total_debit: totalDebit,
        total_transactions: transactions.length,
        transactions
    };

}

module.exports = {
    getAuthorizedAccount,
    getPassbook,
    getStatement
};
