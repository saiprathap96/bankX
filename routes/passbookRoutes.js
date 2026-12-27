
const express = require("express");

const authenticate = require("../middleware/authMiddleware");

const {
    getPassbook
} = require("../services/statementService");

const router = express.Router();

router.get("/:account_number", authenticate, async (req, res) => {

    try {

        const result = await getPassbook(
            req.user,
            req.params.account_number
        );

        res.status(200).json(result);

    } catch (error) {

        console.error("Passbook error:", error.message);

        res.status(error.status || 500).json({
            message: error.status
                ? error.message
                : "Internal server error"
        });

    }

});

module.exports = router;
