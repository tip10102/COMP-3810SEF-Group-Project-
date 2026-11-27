const mongoose = require('mongoose');

const stockSchema = new mongoose.Schema(
    {
        stockid: {
            type: String,
            required: true,
            trim: true
        },
        name: {
            type: String,
            required: true,
            trim: true,
            unique: true
        },
        price: {
            type: Number,
            required: true,
            min: 0
        },
        quantity: {
            type: Number,
            required: true,
            min: 0
        }
    },

    {
        collection: 'stocks',
        timestamps: true
    }
);

module.exports = mongoose.model('Stock', stockSchema);