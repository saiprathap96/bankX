
const express = require("express");

const Customer = require("../models/Customer");
const Account = require("../models/Account");

const authenticate = require("../middleware/authMiddleware");

const router = express.Router();

// Admin authorization
router.use(authenticate);

router.use((req, res, next) => {
    if (req.user.role !== "admin") {
        return res.status(403).json({
            message: "Admin access required"
        });
    }

    next();
});

// Input validation
function validateCustomer(name, email, phone) {
    if (
        typeof name !== "string" ||
        typeof email !== "string" ||
        typeof phone !== "string" ||
        !name.trim() ||
        !email.trim()
    ) {
        return "All fields are required";
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return "Invalid email address";
    }

    if (!/^\d{10}$/.test(phone)) {
        return "Phone must contain 10 digits";
    }

    return null;
}

function handleError(res, error) {
    console.error("Customer error:", error.message);

    if (error.name === "CastError") {
        return res.status(400).json({
            message: "Invalid customer ID"
        });
    }

    if (error.code === 11000) {
        return res.status(409).json({
            message: "Customer already exists"
        });
    }

    res.status(500).json({
        message: "Internal server error"
    });
}

// GET all customers
router.get("/", async (req, res) => {
    try {
        const customers = await Customer.find()
            .sort({ created_at: -1 });

        res.status(200).json(customers);

    } catch (error) {
        handleError(res, error);
    }
});

// GET customer by ID
router.get("/:id", async (req, res) => {
    try {
        const customer = await Customer.findById(
            req.params.id
        );

        if (!customer) {
            return res.status(404).json({
                message: "Customer not found"
            });
        }

        res.status(200).json(customer);

    } catch (error) {
        handleError(res, error);
    }
});

// POST create customer
router.post("/", async (req, res) => {
    try {
        const { name, email, phone } = req.body || {};

        const validation = validateCustomer(
            name, email, phone
        );

        if (validation) {
            return res.status(400).json({
                message: validation
            });
        }

        const existing = await Customer.findOne({
            email: email.trim().toLowerCase()
        });

        if (existing) {
            return res.status(409).json({
                message: "Email already exists"
            });
        }

        const customer = await Customer.create({
            name: name.trim(),
            email: email.trim().toLowerCase(),
            phone
        });

        res.status(201).json({
            message: "Customer created successfully",
            customerId: customer._id,
            customer
        });

    } catch (error) {
        handleError(res, error);
    }
});

// PUT update customer
router.put("/:id", async (req, res) => {
    try {
        const { name, email, phone } = req.body || {};

        const validation = validateCustomer(
            name, email, phone
        );

        if (validation) {
            return res.status(400).json({
                message: validation
            });
        }

        const customer = await Customer.findById(
            req.params.id
        );

        if (!customer) {
            return res.status(404).json({
                message: "Customer not found"
            });
        }

        // Linked login identities must remain consistent
        if (customer.user_id) {
            return res.status(409).json({
                message: "Update linked customers through the user profile service"
            });
        }

        const updated = await Customer.findByIdAndUpdate(
            req.params.id,
            {
                name: name.trim(),
                email: email.trim().toLowerCase(),
                phone
            },
            {
                new: true,
                runValidators: true
            }
        );

        res.status(200).json({
            message: "Customer updated successfully",
            customer: updated
        });

    } catch (error) {
        handleError(res, error);
    }
});

// DELETE customer
router.delete("/:id", async (req, res) => {
    try {
        const customer = await Customer.findById(
            req.params.id
        );

        if (!customer) {
            return res.status(404).json({
                message: "Customer not found"
            });
        }

        const account = await Account.exists({
            customer_id: customer._id
        });

        if (account || customer.user_id) {
            return res.status(409).json({
                message: "Cannot delete a linked banking customer"
            });
        }

        // Disable hard deletion to protect banking records
        return res.status(409).json({
            message: "Customer deletion is disabled. Use account deactivation."
        });

    } catch (error) {
        handleError(res, error);
    }
});

module.exports = router;
