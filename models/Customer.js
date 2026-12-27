
const mongoose = require("mongoose");

const customerSchema = new mongoose.Schema({

    user_id: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
        unique: true
    },

    name: {
        type: String,
        required: true,
        trim: true
    },

    email: {
        type: String,
        required: true,
        unique: true,
        lowercase: true,
        trim: true
    },

    phone: {
        type: String,
        required: true,
        match: /^\d{10}$/
    }

}, {
    timestamps: {
        createdAt: "created_at",
        updatedAt: "updated_at"
    },
    collection: "customers"
});

module.exports = mongoose.model(
    "Customer",
    customerSchema
);
