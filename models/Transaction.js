
const mongoose = require("mongoose");

const transactionSchema = new mongoose.Schema({

    account_id: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Account",
        required: true,
        index: true
    },

    transaction_type: {
        type: String,
        enum: [
            "Deposit",
            "Withdrawal",
            "Transfer In",
            "Transfer Out"
        ],
        required: true
    },

    amount: {
        type: Number,
        required: true,
        min: 1,
        validate: {
            validator: Number.isSafeInteger,
            message: "Amount must be integer paise"
        }
    },

    balance_after: {
        type: Number,
        required: true,
        min: 0,
        validate: {
            validator: Number.isSafeInteger,
            message: "Balance must be integer paise"
        }
    },

    reference_number: {
        type: String,
        required: true,
        index: true
    },

    description: {
        type: String,
        default: ""
    },

    related_account: {
        type: String,
        default: null
    }

}, {
    timestamps: {
        createdAt: "created_at",
        updatedAt: "updated_at"
    },
    collection: "transactions"
});

transactionSchema.index({
    account_id: 1,
    created_at: -1
});

module.exports = mongoose.model(
    "Transaction",
    transactionSchema
);
