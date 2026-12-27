
const User = require("../models/User");

async function adminOnly(req, res, next) {
    try {
        if (!req.user || !req.user.userId) {
            return res.status(401).json({
                message: "Authentication required"
            });
        }

        const user = await User.findById(
            req.user.userId
        ).select("role");

        if (!user || user.role !== "admin") {
            return res.status(403).json({
                message: "Admin access required"
            });
        }

        next();

    } catch (error) {
        console.error("Admin error:", error.message);

        res.status(500).json({
            message: "Authorization failed"
        });
    }
}

module.exports = adminOnly;
