
const express = require("express");

const User = require("../models/User");

const authenticate = require("../middleware/authMiddleware");

const {
    register,
    login
} = require("../controllers/authController");

const router = express.Router();

// PUBLIC ROUTES

router.post("/register", register);

router.post("/login", login);

// PROTECTED PROFILE ROUTE

router.get("/profile", authenticate, async (req, res) => {

    try {

        const user = await User.findById(req.user.userId)
            .select("name email role created_at");

        if (!user) {
            return res.status(404).json({
                message: "User not found"
            });
        }

        return res.status(200).json({
            message: "Profile retrieved successfully",
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                role: user.role,
                created_at: user.created_at
            }
        });

    } catch (error) {

        return res.status(500).json({
            message: "Internal server error"
        });
    }
});

module.exports = router;
