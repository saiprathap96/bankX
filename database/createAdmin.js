
const mongoose = require("mongoose");
const bcrypt = require("bcrypt");
const crypto = require("node:crypto");

const connectDB = require("./database");
const User = require("../models/User");

async function createAdmin() {

    try {

        await connectDB();
        await User.init();

        const email = "admin@bankx.com";

        const existing = await User.findOne({ email });

        if (existing) {
            console.log("Email already registered.");
            console.log("Existing role:", existing.role);
            return;
        }

        const password = crypto.randomBytes(18)
            .toString("base64url");

        const hashedPassword = await bcrypt.hash(
            password, 12
        );

        await User.create({
            name: "BankX Administrator",
            email: email,
            password: hashedPassword,
            role: "admin"
        });

        console.log("==============================");
        console.log("ADMIN CREATED SUCCESSFULLY");
        console.log("==============================");
        console.log("Email:", email);
        console.log("Password:", password);
        console.log("Role: admin");
        console.log("==============================");

    } catch (error) {

        console.error("Admin creation failed:", error.message);
        process.exitCode = 1;

    } finally {

        await mongoose.disconnect();

    }
}

createAdmin();
