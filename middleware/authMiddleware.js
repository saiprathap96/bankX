
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const User = require("../models/User");

const authenticate = async (req, res, next) => {

    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return res.status(401).json({
            message: "Access token required"
        });
    }

    let decoded;

    try {

        decoded = jwt.verify(
            authHeader.slice(7),
            process.env.JWT_SECRET,
            { algorithms: ["HS256"] }
        );

        if (!mongoose.isObjectIdOrHexString(decoded.userId)) {
            throw new Error("Invalid user ID");
        }

    } catch (error) {

        return res.status(401).json({
            message: "Invalid or expired token"
        });
    }

    try {

        const user = await User.findById(decoded.userId);

        if (!user) {
            return res.status(401).json({
                message: "User not found"
            });
        }

        req.user = {
            userId: user._id.toString(),
            role: user.role
        };

        next();

    } catch (error) {

        return res.status(500).json({
            message: "Authentication failed"
        });
    }
};

module.exports = authenticate;
