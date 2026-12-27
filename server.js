
require("dotenv").config();

const express = require("express");
const path = require("node:path");
const mongoose = require("mongoose");

const connectDB = require("./database/database");

// IMPORT ROUTES

const authRoutes = require("./routes/authRoutes");
const customerRoutes = require("./routes/customerRoutes");
const accountRoutes = require("./routes/accountRoutes");
const transactionRoutes = require("./routes/transactionRoutes");
const passbookRoutes = require("./routes/passbookRoutes");
const statementRoutes = require("./routes/statementRoutes");
const statementPdfRoutes = require("./routes/statementPdfRoutes");
const adminRoutes = require("./routes/adminRoutes");

// CREATE EXPRESS APPLICATION

const app = express();

app.disable("x-powered-by");

app.use(express.json({ limit: "100kb" }));

app.use(express.urlencoded({
    extended: true,
    limit: "100kb"
}));

// SECURITY HEADERS

app.use((req, res, next) => {

    res.setHeader(
        "X-Content-Type-Options",
        "nosniff"
    );

    res.setHeader(
        "X-Frame-Options",
        "DENY"
    );

    next();

});

// FRONTEND

const frontendPath = path.join(
    __dirname,
    "frontend"
);

app.use(express.static(frontendPath));

// HOME PAGE

app.get("/", (req, res) => {

    res.sendFile(
        path.join(frontendPath, "index.html")
    );

});

// DATABASE MIDDLEWARE

app.use(async (req, res, next) => {

    try {

        if (!process.env.JWT_SECRET) {
            throw new Error("JWT_SECRET is missing");
        }

        await connectDB();

        next();

    } catch (error) {

        console.error(
            "Database initialization failed:",
            error.name
        );

        res.status(503).json({
            message: "Database service unavailable"
        });

    }

});

// HEALTH CHECK

app.get("/health", (req, res) => {

    const connected =
        mongoose.connection.readyState === 1;

    res.status(connected ? 200 : 503).json({
        message: "BankX Server",
        database: connected
            ? "Connected"
            : "Disconnected"
    });

});

// REGISTER API ROUTES

app.use("/auth", authRoutes);

app.use("/customers", customerRoutes);

app.use("/accounts", accountRoutes);

app.use("/transactions", transactionRoutes);

app.use("/passbook", passbookRoutes);

app.use("/statements/pdf", statementPdfRoutes);

app.use("/statements", statementRoutes);

app.use("/admin", adminRoutes);

// INVALID ROUTES

app.use((req, res) => {

    res.status(404).json({
        message: "Route not found",
        method: req.method,
        path: req.path
    });

});

// GLOBAL ERROR HANDLER

app.use((error, req, res, next) => {

    console.error(
        "Server error:",
        error.name
    );

    if (res.headersSent) {
        return next(error);
    }

    res.status(error.status || 500).json({
        message: "Request failed"
    });

});

// LOCAL SERVER

const PORT = process.env.PORT || 3000;

async function startServer() {

    try {

        if (!process.env.JWT_SECRET) {
            throw new Error("JWT_SECRET is missing");
        }

        await connectDB();

        const server = app.listen(
            PORT,
            "0.0.0.0",
            () => {

                console.log("==============================");
                console.log("BANKX DIGITAL BANKING SERVER");
                console.log("==============================");
                console.log("MongoDB connected");
                console.log("Authentication APIs loaded");
                console.log("Banking APIs loaded");
                console.log("Admin APIs loaded");
                console.log("Frontend connected");
                console.log(`Website: http://localhost:${PORT}`);
                console.log("==============================");

            }
        );

        server.on("error", async (error) => {

            console.error(
                "Server startup error:",
                error.name
            );

            await mongoose.disconnect();

            process.exitCode = 1;

        });

    } catch (error) {

        console.error(
            "Startup failed:",
            error.message
        );

        await mongoose.disconnect();

        process.exitCode = 1;

    }

}

// START SERVER LOCALLY

if (require.main === module && !process.env.VERCEL) {

    startServer();

}

// EXPORT FOR VERCEL

module.exports = app;
