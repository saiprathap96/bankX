
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const crypto = require("node:crypto");

const User = require("../models/User");
const Customer = require("../models/Customer");
const Account = require("../models/Account");

// CUSTOMER REGISTRATION

const register = async (req, res) => {

    try {

        const { name, email, password, phone } = req.body || {};

        if (
            typeof name !== "string" ||
            typeof email !== "string" ||
            typeof password !== "string" ||
            typeof phone !== "string" ||
            !name.trim() ||
            !email.trim()
        ) {
            return res.status(400).json({
                message: "All fields are required"
            });
        }

        const normalizedEmail = email.trim().toLowerCase();

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
            return res.status(400).json({
                message: "Invalid email address"
            });
        }

        if (!/^\d{10}$/.test(phone)) {
            return res.status(400).json({
                message: "Phone must contain 10 digits"
            });
        }

        if (
            password.length < 8 ||
            Buffer.byteLength(password, "utf8") > 72
        ) {
            return res.status(400).json({
                message: "Invalid password length"
            });
        }

        const hashedPassword = await bcrypt.hash(password, 12);

        const accountNumber =
            "BANKX" + crypto.randomBytes(8)
                .toString("hex").toUpperCase();

        let userId;

        // ATOMIC REGISTRATION

        await mongoose.connection.transaction(async session => {

            const [user] = await User.create([{
                name: name.trim(),
                email: normalizedEmail,
                password: hashedPassword,
                role: "customer"
            }], { session });

            const [customer] = await Customer.create([{
                user_id: user._id,
                name: user.name,
                email: user.email,
                phone: phone
            }], { session });

            await Account.create([{
                customer_id: customer._id,
                account_number: accountNumber,
                account_type: "Savings",
                balance: 0,
                status: "Active"
            }], { session });

            userId = user._id;

        });

        return res.status(201).json({
            message: "Registration successful",
            userId: userId,
            account_number: accountNumber,
            role: "customer"
        });

    } catch (error) {

        if (error.code === 11000) {
            return res.status(409).json({
                message: "Duplicate email or account number"
            });
        }

        console.error("Registration error:", error.name, error.code);

        return res.status(500).json({
            message: "Registration failed"
        });
    }
};

// CUSTOMER AND ADMIN LOGIN

const login = async (req, res) => {

    try {

        const { email, password } = req.body || {};

        if (
            typeof email !== "string" ||
            typeof password !== "string" ||
            !email.trim() ||
            !password ||
            Buffer.byteLength(password, "utf8") > 72
        ) {
            return res.status(400).json({
                message: "Valid email and password are required"
            });
        }

        const user = await User.findOne({
            email: email.trim().toLowerCase()
        }).select("+password");

        if (!user || !(await bcrypt.compare(password, user.password))) {

            return res.status(401).json({
                message: "Invalid email or password"
            });
        }

        if (!process.env.JWT_SECRET) {
            return res.status(500).json({
                message: "JWT configuration missing"
            });
        }

        const token = jwt.sign(
            {
                userId: user._id.toString(),
                role: user.role
            },
            process.env.JWT_SECRET,
            {
                algorithm: "HS256",
                expiresIn: process.env.JWT_EXPIRES_IN || "1h"
            }
        );

        return res.status(200).json({
            message: "Login successful",
            token: token,
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                role: user.role
            }
        });

    } catch (error) {

        console.error("Login error:", error.name);

        return res.status(500).json({
            message: "Internal server error"
        });
    }
};

module.exports = { register, login };
