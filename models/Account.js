
const mongoose = require("mongoose");

const accountSchema = new mongoose.Schema({

    customer_id: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Customer",
        required: true,
        index: true
    },

    account_number: {
        type: String,
        required: true,
        unique: true,
        uppercase: true,
        trim: true
    },

    account_type: {
        type: String,
        enum: ["Savings", "Current"],
        default: "Savings"
    },

    balance: {
        type: Number,
        default: 0,
        required: true,
        min: 0,
        validate: {
            validator: Number.isSafeInteger,
            message: "Balance must be integer paise"
        }
    },

    status: {
        type: String,
        enum: ["Active", "Inactive"],
        default: "Active"
    }

}, {
    timestamps: {
        createdAt: "created_at",
        updatedAt: "updated_at"
    },
    collection: "accounts"
});

module.exports = mongoose.model(
    "Account",
    accountSchema
);
