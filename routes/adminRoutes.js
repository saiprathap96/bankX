
const express = require("express");

const User = require("../models/User");
const Customer = require("../models/Customer");
const Account = require("../models/Account");
const Transaction = require("../models/Transaction");

const authenticate = require("../middleware/authMiddleware");
const adminOnly = require("../middleware/adminMiddleware");

const router = express.Router();

router.use(authenticate);
router.use(adminOnly);

function handleError(res, error) {
    console.error("Admin API error:", error.message);

    res.status(500).json({
        message: "Internal server error"
    });
}

// Dashboard statistics
async function dashboard(req, res) {
    try {
        const [
            totalUsers,
            totalCustomers,
            totalAccounts,
            activeAccounts,
            totalTransactions,
            balances
        ] = await Promise.all([

            User.countDocuments(),

            Customer.countDocuments(),

            Account.countDocuments(),

            Account.countDocuments({
                status: "Active"
            }),

            Transaction.countDocuments(),

            Account.aggregate([
                {
                    $group: {
                        _id: null,
                        total: { $sum: "$balance" }
                    }
                }
            ])

        ]);

        res.status(200).json({
            totalUsers,
            totalCustomers,
            totalAccounts,
            activeAccounts,
            totalTransactions,
            totalBalance: balances[0]?.total || 0
        });

    } catch (error) {
        handleError(res, error);
    }
}

router.get("/", dashboard);
router.get("/dashboard", dashboard);
router.get("/stats", dashboard);

// All registered users
router.get("/users", async (req, res) => {
    try {
        const users = await User.find()
            .select("name email role created_at")
            .sort({ created_at: -1 })
            .limit(500)
            .lean();

        res.json(users);

    } catch (error) {
        handleError(res, error);
    }
});

// All customers
router.get("/customers", async (req, res) => {
    try {
        const customers = await Customer.find()
            .sort({ created_at: -1 })
            .limit(500)
            .lean();

        res.json(customers);

    } catch (error) {
        handleError(res, error);
    }
});

// All bank accounts
router.get("/accounts", async (req, res) => {
    try {
        const accounts = await Account.find()
            .populate("customer_id", "name email")
            .sort({ created_at: -1 })
            .limit(500)
            .lean();

        res.json(accounts);

    } catch (error) {
        handleError(res, error);
    }
});

// Recent transactions
router.get("/transactions", async (req, res) => {
    try {
        const transactions = await Transaction.find()
            .populate("account_id", "account_number")
            .sort({ created_at: -1, _id: -1 })
            .limit(500)
            .lean();

        res.json(transactions);

    } catch (error) {
        handleError(res, error);
    }
});

// Activate or deactivate account
router.put("/accounts/:account_number/status",
    async (req, res) => {

        try {
            const { status } = req.body || {};

            if (!["Active", "Inactive"].includes(status)) {
                return res.status(400).json({
                    message: "Invalid account status"
                });
            }

            const account = await Account.findOneAndUpdate(
                {
                    account_number:
                        req.params.account_number.toUpperCase()
                },
                { $set: { status } },
                {
                    new: true,
                    runValidators: true
                }
            );

            if (!account) {
                return res.status(404).json({
                    message: "Account not found"
                });
            }

            res.json({
                message: "Account status updated successfully",
                account
            });

        } catch (error) {
            handleError(res, error);
        }
    }
);

module.exports = router;
