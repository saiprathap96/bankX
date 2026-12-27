
const express = require("express");
const crypto = require("node:crypto");

const Account = require("../models/Account");
const Customer = require("../models/Customer");

const authenticate = require("../middleware/authMiddleware");

const {
    deposit,
    withdraw,
    transfer
} = require("../services/transactionService");

const router = express.Router();

router.use(authenticate);

// Admin authorization
function adminOnly(req, res, next) {
    if (req.user.role !== "admin") {
        return res.status(403).json({
            message: "Admin access required"
        });
    }

    next();
}

// Error handler
function handleError(res, error) {
    console.error("Account error:", error.message);

    if (error.name === "CastError") {
        return res.status(400).json({
            message: "Invalid account or customer ID"
        });
    }

    if (error.code === 11000) {
        return res.status(409).json({
            message: "Account already exists"
        });
    }

    res.status(error.status || 500).json({
        message: error.status
            ? error.message
            : "Internal server error"
    });
}

// GET all accounts - Admin only
router.get("/", adminOnly, async (req, res) => {
    try {
        const accounts = await Account.find()
            .populate("customer_id", "name email phone")
            .sort({ created_at: -1 });

        res.status(200).json(accounts);

    } catch (error) {
        handleError(res, error);
    }
});

// GET logged-in customer's accounts
router.get("/my-accounts", async (req, res) => {
    try {
        const customer = await Customer.findOne({
            user_id: req.user.userId
        });

        if (!customer) {
            return res.status(404).json({
                message: "Customer profile not found"
            });
        }

        const accounts = await Account.find({
            customer_id: customer._id
        });

        res.status(200).json({
            message: "Accounts retrieved successfully",
            accounts
        });

    } catch (error) {
        handleError(res, error);
    }
});

// POST create account - Admin only
router.post("/", adminOnly, async (req, res) => {
    try {
        const {
            customer_id,
            account_type = "Savings"
        } = req.body || {};

        if (!["Savings", "Current"].includes(account_type)) {
            return res.status(400).json({
                message: "Invalid account type"
            });
        }

        const customer = await Customer.findById(
            customer_id
        );

        if (!customer) {
            return res.status(404).json({
                message: "Customer not found"
            });
        }

        const accountNumber =
            "BANKX" + crypto.randomBytes(6)
                .toString("hex")
                .toUpperCase();

        const account = await Account.create({
            customer_id: customer._id,
            account_number: accountNumber,
            account_type,
            balance: 0,
            status: "Active"
        });

        res.status(201).json({
            message: "Bank account created successfully",
            account_number: account.account_number,
            account
        });

    } catch (error) {
        handleError(res, error);
    }
});

// POST deposit
router.post("/deposit", async (req, res) => {
    try {
        const { account_number, amount } = req.body || {};

        const result = await deposit(
            req.user.userId,
            account_number,
            amount
        );

        res.status(200).json(result);

    } catch (error) {
        handleError(res, error);
    }
});

// POST withdraw
router.post("/withdraw", async (req, res) => {
    try {
        const { account_number, amount } = req.body || {};

        const result = await withdraw(
            req.user.userId,
            account_number,
            amount
        );

        res.status(200).json(result);

    } catch (error) {
        handleError(res, error);
    }
});

// POST transfer
router.post("/transfer", async (req, res) => {
    try {
        const {
            from_account,
            to_account,
            amount
        } = req.body || {};

        const result = await transfer(
            req.user.userId,
            from_account,
            to_account,
            amount
        );

        res.status(200).json(result);

    } catch (error) {
        handleError(res, error);
    }
});

// GET account details
router.get("/:account_number", async (req, res) => {
    try {
        const filter = {
            account_number:
                req.params.account_number.toUpperCase()
        };

        if (req.user.role !== "admin") {

            const customer = await Customer.findOne({
                user_id: req.user.userId
            });

            if (!customer) {
                return res.status(404).json({
                    message: "Customer not found"
                });
            }

            filter.customer_id = customer._id;
        }

        const account = await Account.findOne(filter);

        if (!account) {
            return res.status(404).json({
                message: "Account not found"
            });
        }

        res.status(200).json(account);

    } catch (error) {
        handleError(res, error);
    }
});

// PUT account status - Admin only
router.put(
    "/:account_number/status",
    adminOnly,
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
                { status },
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

            res.status(200).json({
                message: "Account status updated",
                account
            });

        } catch (error) {
            handleError(res, error);
        }
    }
);

module.exports = router;
