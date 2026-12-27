
const mongoose = require("mongoose");
const bcrypt = require("bcrypt");
const crypto = require("node:crypto");

const connectDB = require("./database");
const User = require("../models/User");

async function resetAdminPassword() {

    try {

        await connectDB();

        const email = "admin@bankx.com";

        const password = crypto.randomBytes(18)
            .toString("base64url");

        const hashedPassword = await bcrypt.hash(
            password, 12
        );

        const result = await User.updateOne(
            {
                email: email,
                role: "admin"
            },
            {
                $set: {
                    password: hashedPassword
                }
            }
        );

        if (result.matchedCount === 0) {
            console.log("Admin account not found");
            return;
        }

        console.log("==============================");
        console.log("ADMIN PASSWORD RESET SUCCESSFUL");
        console.log("==============================");
        console.log("Email:", email);
        console.log("New Password:", password);
        console.log("==============================");

    } catch (error) {

        console.error("Password reset failed:", error.message);
        process.exitCode = 1;

    } finally {

        await mongoose.disconnect();

    }
}

resetAdminPassword();
