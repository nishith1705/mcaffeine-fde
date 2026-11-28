
require("dotenv").config();

const bcrypt = require("bcryptjs");
const connectDB = require("../config/db");
const User = require("../models/User");

// Four mandatory test accounts
const users = [
    {
        username: "creator1",
        password: "Creator@123",
        roles: ["CREATOR"]
    },
    {
        username: "creator2",
        password: "Creator@456",
        roles: ["CREATOR"]
    },
    {
        username: "approver1",
        password: "Approver@123",
        roles: ["APPROVER"]
    },
    {
        username: "lead1",
        password: "Lead@123",
        roles: ["CREATOR", "APPROVER"]
    }
];

const seedUsers = async () => {
    try {
        // Connect to MongoDB
        await connectDB();

        for (const user of users) {

            // Hash the password
            const passwordHash = await bcrypt.hash(
                user.password,
                10
            );

            // Insert or update the user
            await User.updateOne(
                { username: user.username },
                {
                    $set: {
                        passwordHash: passwordHash,
                        roles: user.roles
                    }
                },
                {
                    upsert: true,
                    runValidators: true
                }
            );

            console.log(`User ${user.username} seeded successfully`);
        }

        console.log("All test users seeded successfully!");

    } catch (error) {
        console.error("Seeding failed:", error.message);
        process.exitCode = 1;

    } finally {
        // Close database connection
        const mongoose = require("mongoose");
        await mongoose.connection.close();
    }
};

seedUsers();