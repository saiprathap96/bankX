
require("dotenv").config();

const mongoose = require("mongoose");
const connectDB = require("./database");

const User = require("../models/User");
const Customer = require("../models/Customer");
const Account = require("../models/Account");
const Transaction = require("../models/Transaction");

async function testDatabase() {
    try {

        console.log("Connecting to MongoDB...");

        await connectDB();

        await Promise.all([
            User.init(),
            Customer.init(),
            Account.init(),
            Transaction.init()
        ]);

        const collections = await mongoose.connection.db
            .listCollections()
            .toArray();

        console.log("==============================");
        console.log("BANKX MONGODB DATABASE");
        console.log("==============================");

        console.log("Database:", mongoose.connection.name);

        console.log("Available collections:");

        collections.forEach(collection => {
            console.log(" -", collection.name);
        });

        console.log("==============================");
        console.log("MongoDB setup successful");
        console.log("==============================");

    } catch (error) {

        console.error("MongoDB Error:", error.message);
        process.exitCode = 1;

    } finally {

        await mongoose.disconnect();

    }
}

testDatabase();
