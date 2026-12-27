
const express = require("express");
const PDFDocument = require("pdfkit");

const authenticate = require("../middleware/authMiddleware");

const {
    getStatement
} = require("../services/statementService");

const router = express.Router();

function money(amount) {

    if (amount === null || amount === undefined) {
        return "N/A";
    }

    return "Rs. " + (amount / 100).toFixed(2);

}

router.get("/:account_number", authenticate, async (req, res) => {

    try {

        const { start_date, end_date } = req.query;

        const statement = await getStatement(
            req.user,
            req.params.account_number,
            start_date,
            end_date
        );

        const doc = new PDFDocument({
            size: "A4",
            margin: 40
        });

        const filename = "BankX-Statement-" +
            statement.account_number.replace(
                /[^a-zA-Z0-9_-]/g, ""
            ) + ".pdf";

        res.setHeader(
            "Content-Type",
            "application/pdf"
        );

        res.setHeader(
            "Content-Disposition",
            `attachment; filename="${filename}"`
        );

        res.setHeader(
            "Cache-Control",
            "no-store"
        );

        doc.on("error", error => {
            console.error("PDF error:", error.message);
            res.destroy();
        });

        doc.pipe(res);

        // HEADER

        doc.fontSize(30)
            .fillColor("#2563eb")
            .text("BankX", {
                align: "center"
            });

        doc.moveDown(0.4);

        doc.fontSize(18)
            .fillColor("#111827")
            .text("BANK ACCOUNT STATEMENT", {
                align: "center"
            });

        doc.moveDown();

        // ACCOUNT DETAILS

        doc.fontSize(11)
            .fillColor("#111827");

        doc.text(
            "Account Number: " +
            statement.account_number
        );

        doc.text(
            "Account Type: " +
            statement.account.account_type
        );

        doc.text(
            "Statement Period: " +
            start_date + " to " + end_date
        );

        doc.text(
            "Generated: " +
            new Date().toISOString()
        );

        doc.moveDown();

        // BALANCE SUMMARY

        doc.fontSize(14)
            .fillColor("#2563eb")
            .text("Account Summary");

        doc.moveDown(0.5);

        doc.fontSize(11)
            .fillColor("#111827");

        doc.text(
            "Opening Balance: " +
            money(statement.opening_balance)
        );

        doc.text(
            "Total Credit: " +
            money(statement.total_credit)
        );

        doc.text(
            "Total Debit: " +
            money(statement.total_debit)
        );

        doc.text(
            "Closing Balance: " +
            money(statement.closing_balance)
        );

        doc.moveDown();

        // TABLE HEADER

        function drawTableHeader() {

            const y = doc.y;

            doc.rect(40, y, 515, 25)
                .fill("#2563eb");

            doc.fillColor("#ffffff")
                .fontSize(9);

            doc.text("Date (UTC)", 46, y + 8, {
                width: 78
            });

            doc.text("Type", 126, y + 8, {
                width: 100
            });

            doc.text("Debit", 228, y + 8, {
                width: 100
            });

            doc.text("Credit", 330, y + 8, {
                width: 100
            });

            doc.text("Balance", 432, y + 8, {
                width: 115
            });

            doc.y = y + 30;

        }

        drawTableHeader();

        // TRANSACTION ROWS

        for (const entry of statement.transactions) {

            if (doc.y > 740) {

                doc.addPage();

                drawTableHeader();

            }

            const y = doc.y;

            const date = new Date(
                entry.created_at
            ).toISOString().slice(0, 10);

            doc.fontSize(9)
                .fillColor("#111827");

            doc.text(date, 46, y, {
                width: 78
            });

            doc.text(
                entry.transaction_type,
                126, y,
                { width: 100 }
            );

            doc.text(
                entry.debit ? money(entry.debit) : "-",
                228, y,
                { width: 100 }
            );

            doc.text(
                entry.credit ? money(entry.credit) : "-",
                330, y,
                { width: 100 }
            );

            doc.text(
                money(entry.balance_after),
                432, y,
                { width: 115 }
            );

            doc.moveTo(40, y + 24)
                .lineTo(555, y + 24)
                .strokeColor("#e2e8f0")
                .stroke();

            doc.y = y + 30;

        }

        if (statement.transactions.length === 0) {

            doc.fontSize(11)
                .text(
                    "No transactions found for this period.",
                    40, doc.y
                );

        }

        doc.moveDown(2);

        // FOOTER

        doc.fontSize(10)
            .fillColor("#64748b")
            .text(
                "This is a computer-generated statement.",
                40, doc.y,
                { align: "center" }
            );

        doc.moveDown();

        doc.text(
            "BankX - Digital Banking Student Project",
            { align: "center" }
        );

        doc.end();

    } catch (error) {

        console.error("PDF statement error:", error.message);

        if (res.headersSent) {
            return res.destroy();
        }

        res.status(error.status || 500).json({
            message: error.status
                ? error.message
                : "PDF generation failed"
        });

    }

});

module.exports = router;
