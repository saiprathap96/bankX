
const express = require("express");

const Account = require("../models/Account");
const Customer = require("../models/Customer");
const Transaction = require("../models/Transaction");

const authenticate = require("../middleware/authMiddleware");

const router = express.Router();

router.use(authenticate);

async function getTransactions(req, res) {

    try {

        const { type, account_number } = req.query;

        const accountFilter = {};

        if (req.user.role !== "admin") {

            const customer = await Customer.findOne({
                user_id: req.user.userId
            });

            if (!customer) {
                return res.status(404).json({
                    message: "Customer not found"
                });
            }

            accountFilter.customer_id = customer._id;

        }

        if (account_number) {

            if (typeof account_number !== "string") {
                return res.status(400).json({
                    message: "Invalid account number"
                });
            }

            accountFilter.account_number =
                account_number.trim().toUpperCase();

        }

        const accounts = await Account.find(
            accountFilter
        ).lean();

        const accountIds = accounts.map(
            account => account._id
        );

        const filter = {
            account_id: { $in: accountIds }
        };

        if (type) {

            const allowedTypes = [
                "Deposit",
                "Withdrawal",
                "Transfer Out",
                "Transfer In"
            ];

            if (!allowedTypes.includes(type)) {
                return res.status(400).json({
                    message: "Invalid transaction type"
                });
            }

            filter.transaction_type = type;

        }

        const records = await Transaction.find(filter)
            .sort({ created_at: -1, _id: -1 })
            .lean();

        const accountMap = new Map(
            accounts.map(account => [
                String(account._id),
                account.account_number
            ])
        );

        const transactions = records.map(record => ({
            ...record,
            id: record._id,
            account_number: accountMap.get(
                String(record.account_id)
            )
        }));

        res.status(200).json({
            message: "Transactions retrieved successfully",
            count: transactions.length,
            transactions
        });

    } catch (error) {

        console.error("Transaction error:", error.message);

        res.status(500).json({
            message: "Internal server error"
        });

    }

}

router.get("/", getTransactions);

router.get("/filter", getTransactions);

module.exports = router;
