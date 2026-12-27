
const express = require("express");

const authenticate = require("../middleware/authMiddleware");

const {
    getStatement
} = require("../services/statementService");

const router = express.Router();

router.get("/:account_number", authenticate, async (req, res) => {

    try {

        const { start_date, end_date } = req.query;

        const result = await getStatement(
            req.user,
            req.params.account_number,
            start_date,
            end_date
        );

        res.status(200).json(result);

    } catch (error) {

        console.error("Statement error:", error.message);

        res.status(error.status || 500).json({
            message: error.status
                ? error.message
                : "Internal server error"
        });

    }

});

module.exports = router;
