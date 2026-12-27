
const db = require("./database");
const crypto = require("node:crypto");

let bcrypt;

try {
    bcrypt = require("bcryptjs");
} catch {
    bcrypt = require("bcrypt");
}

async function resetPassword() {
    try {
        const email = "john@example.com";

        // Generate a secure new password
        const newPassword =
            crypto.randomBytes(12).toString("hex");

        // Check if user exists
        const user = db.prepare(`
            SELECT id, name, email
            FROM users
            WHERE email = ?
        `).get(email);

        if (!user) {
            console.log("User not found");
            return;
        }

        // Hash the new password
        const hashedPassword = await bcrypt.hash(
            newPassword, 10
        );

        // Update password only
        const result = db.prepare(`
            UPDATE users
            SET password = ?
            WHERE id = ?
        `).run(hashedPassword, user.id);

        if (result.changes === 1) {
            console.log("============================");
            console.log("Password reset successfully");
            console.log("Name:", user.name);
            console.log("Email:", email);
            console.log("New Password:", newPassword);
            console.log("============================");
        } else {
            console.log("Password reset failed");
        }

    } catch (error) {
        console.error("Reset Error:", error.message);
        process.exitCode = 1;
    }
}

resetPassword();
