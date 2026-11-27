const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
    {
        username: {
            type: String,
            unique: true,
            sparse: true,
            trim: true
        },
        password: {
            type: String
        },
        googleId: {
            type: String,
            unique: true,
            sparse: true
        },
        displayName: {
            type: String,
            trim: true
        },
        email: {
            type: String,
            trim: true,
            lowercase: true
        },
        avatar: {
            type: String
        },
        role: {
            type: String,
            enum: ['staff', 'admin'],
            default: 'staff'
        }
    },
    {
        timestamps: true,
        collection: 'users'
    }
);

module.exports = mongoose.model('User', userSchema);