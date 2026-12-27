
require("dotenv").config();

const mongoose = require("mongoose");
const dns = require("node:dns");

// DNS FIX FOR LOCAL DEVELOPMENT

if (!process.env.VERCEL) {
    dns.setServers([
        "8.8.8.8",
        "8.8.4.4",
        "1.1.1.1"
    ]);
}

let connectionPromise = null;

// CONNECT MONGODB

async function connectDB() {

    if (mongoose.connection.readyState === 1) {
        return mongoose.connection;
    }

    const uri = process.env.MONGODB_URI;

    if (!uri) {
        throw new Error("MONGODB_URI is missing");
    }

    if (!connectionPromise) {

        connectionPromise = mongoose.connect(uri, {

            dbName: "bankx",

            serverSelectionTimeoutMS: 15000,

            connectTimeoutMS: 15000,

            maxPoolSize: 10

        }).then((instance) => {

            console.log("==============================");
            console.log("MongoDB connected successfully");
            console.log("Database:", instance.connection.name);
            console.log("==============================");

            return instance.connection;

        }).finally(() => {

            connectionPromise = null;

        });

    }

    return connectionPromise;

}

module.exports = connectDB;
